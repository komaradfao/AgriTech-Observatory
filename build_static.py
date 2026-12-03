"""Export the Observatory preview as a static site for GitHub Pages.

The preview server adds the shared header and relays Registry requests on every request.
This script applies the same page changes once, saves a snapshot of the public Registry data,
and adds shared/static-site.js, which answers the pages' API requests from that snapshot.
"""

import argparse
import json
import re
import shutil
from html import escape
from pathlib import Path
from urllib.parse import quote, unquote
from urllib.request import Request, urlopen

from deployment_prefix import ROOT_ASSETS, STATIC_DIRECTORIES, is_public_file, rewrite_asset
from serve import REGISTRY_API, REVIEW, ROOT, render_file

CONTENT_TYPES = {
    ".css": "text/css",
    ".html": "text/html",
    ".js": "text/javascript",
}
DATA_DIRECTORY = "data/api"
# Snapshot files, named by API path. The search snapshot holds every Registry record.
SNAPSHOTS = {
    "projects-filters.json": ("GET", "/api/v1/projects/filters", None),
    "projects-entry-type-distribution.json": ("GET", "/api/v1/projects/entry-type-distribution", None),
    "projects-technology-prevalence.json": ("GET", "/api/v1/projects/technology-prevalence", None),
    "insights.json": ("GET", "/api/v1/insights?locale=en", None),
    "insights-summary.json": ("GET", "/api/v1/insights/summary", None),
    "projects.json": (
        "POST",
        "/api/v1/projects/search",
        {"export": True, "numberItems": 12, "page": 1, "sort": "newest", "locale": "en"},
    ),
}
STATIC_SCRIPT = '<script src="/shared/static-site.js"></script>'
# The prototype is shared by link only; ask search engines not to list or follow its pages.
NOINDEX = '<meta name="robots" content="noindex, nofollow">'
HERO_VALUES = ("photo", "title", "no-photo", "no-graphic", "graphic", "narrow", "wide")
STYLESHEET = re.compile(rb'<link rel="stylesheet" href="(/[^"]+)">')
NEXT_ASSET = re.compile(r'/_next/static/[A-Za-z0-9_\-./\[\]%]+?\.(?:js|css|woff2?|png|svg|jpg|webp)')


def fetch(url, payload=None):
    headers = {"Accept": "application/json, */*", "User-Agent": "observatory-static-export"}
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload).encode()
    with urlopen(Request(url, data=data, headers=headers), timeout=120) as response:
        return response.read()


def save_snapshots(out, data_from):
    target = out / DATA_DIRECTORY
    target.mkdir(parents=True, exist_ok=True)
    for name, (method, path, payload) in SNAPSHOTS.items():
        if data_from:
            shutil.copyfile(Path(data_from) / name, target / name)
            continue
        body = fetch(REGISTRY_API + path, payload if method == "POST" else None)
        json.loads(body)  # Stop the build on an error page.
        (target / name).write_bytes(body)
        print(f"saved {name} ({len(body) // 1024} KB)")


def hero_variants(relative, path):
    """Stylesheets each ?hero= value adds or removes, applied in the browser by static-site.js."""
    base = set(STYLESHEET.findall(render_file(relative, path)))
    variants = {}
    for hero in HERO_VALUES:
        sheets = set(STYLESHEET.findall(render_file(relative, path, f"hero={hero}")))
        if sheets != base:
            variants[hero] = {
                "add": sorted(href.decode() for href in sheets - base),
                "remove": sorted(href.decode() for href in base - sheets),
            }
    return variants


def page_route(relative):
    route = "/" + relative.removesuffix(".html")
    return "/en" if route == "/en/index" else route


def write(out, relative, data, prefix):
    suffix = Path(relative).suffix
    content_type = CONTENT_TYPES.get(suffix, "application/octet-stream")
    data = rewrite_asset(data, content_type, relative, prefix)
    target = out / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    return data


def export_page(out, relative, prefix):
    route = page_route(relative)
    data = render_file(relative, route)
    variants = hero_variants(relative, route)
    attributes = f' data-hero-variants="{escape(json.dumps(variants), quote=True)}"' if variants else ""
    script = STATIC_SCRIPT.replace("></script>", f"{attributes}></script>", 1)
    # Where the preview server adds its assets: React reports a hydration error for elements earlier in <head>.
    # The pages request Registry data only after hydration, so the script is in place by then.
    data = data.replace(b"</head>", (NOINDEX + script).encode() + b"</head>", 1)
    target = write(out, relative, data, prefix)
    # Pages that are also folders (en/insights/...) are requested with a trailing slash as well.
    if (ROOT / relative.removesuffix(".html")).is_dir():
        write(out, relative.removesuffix(".html") + "/index.html", data, prefix)
    return target


def redirect_page(target):
    """A static stand-in for the server's redirects, keeping the query string and hash."""
    target_json = json.dumps(target)
    return (
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">" + NOINDEX +
        f"<meta http-equiv=\"refresh\" content=\"0; url={escape(target, quote=True)}\">"
        f"<script>location.replace({target_json} + location.search + location.hash)</script>"
        f"<title>AgriTech Observatory</title></head><body><a href=\"{escape(target, quote=True)}\">"
        "Open the AgriTech Observatory</a></body></html>"
    ).encode()


def not_found_page(prefix):
    """Pages that the preview relays from the review site are not part of the static export."""
    prefix_json = json.dumps(prefix)
    review_json = json.dumps(REVIEW)
    return (
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">"
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">" + NOINDEX +
        "<title>Page not in the prototype | AgriTech Observatory</title>"
        "<style>body{font-family:system-ui,sans-serif;max-width:40rem;margin:4rem auto;padding:0 1rem;"
        "line-height:1.5;color:#212529;background:#fff}a{color:#116aab}</style></head><body>"
        "<h1>This page is not in the prototype</h1>"
        "<p>The prototype includes the saved Observatory pages. Other pages are on the review site.</p>"
        "<p><a id=\"review\" href=\"" + REVIEW + "/en\">Open this page on the review site</a></p>"
        f"<p><a href=\"{escape(prefix, quote=True)}/en\">Back to the prototype</a></p>"
        f"<script>var p={prefix_json},r={review_json},l=location.pathname;"
        "if(p&&l.indexOf(p)===0)l=l.slice(p.length)||'/';"
        "document.getElementById('review').href=r+l+location.search+location.hash</script>"
        "</body></html>"
    ).encode()


def fetch_missing_next_assets(out, prefix):
    """Download the Next.js files that the preview server would relay from the review site."""
    pending = set()
    for file in out.rglob("*"):
        if file.suffix in (".html", ".js", ".css"):
            text = file.read_text(encoding="utf-8", errors="ignore")
            pending.update(NEXT_ASSET.findall(text))
    for url_path in sorted(pending):
        relative = unquote(url_path).lstrip("/")
        if (out / relative).exists():
            continue
        try:
            data = fetch(REVIEW + quote(unquote(url_path), safe="/"))
        except OSError as error:
            print(f"could not fetch {url_path}: {error}")
            continue
        write(out, relative, data, prefix)
        print(f"fetched {relative}")


def build(out, prefix, data_from):
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    for directory in sorted(STATIC_DIRECTORIES):
        for file in sorted((ROOT / directory).rglob("*")):
            relative = file.relative_to(ROOT)
            if not file.is_file() or not is_public_file(relative):
                continue
            relative = relative.as_posix()
            if relative.startswith("en/") and relative.endswith(".html"):
                export_page(out, relative, prefix)
            else:
                write(out, relative, render_file(relative, "/" + relative, url_prefix=prefix), prefix)
    for name in sorted(ROOT_ASSETS):
        shutil.copyfile(ROOT / name, out / name)
    for relative, target in {
        "index.html": "/en",
        "registry.html": "/en/registry",
        "analytics.html": "/en/analytics",
        "v2/index.html": "/en",
    }.items():
        (out / relative).parent.mkdir(parents=True, exist_ok=True)
        (out / relative).write_bytes(redirect_page(prefix + target))
    (out / "404.html").write_bytes(not_found_page(prefix))
    # The _next folder must be published as is.
    (out / ".nojekyll").write_bytes(b"")
    fetch_missing_next_assets(out, prefix)
    save_snapshots(out, data_from)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", default="_site", help="Output folder (replaced on every build)")
    parser.add_argument("--url-prefix", default="", help="Public URL path such as /AgriTech-Observatory")
    parser.add_argument("--data-from", help="Folder with saved snapshot files instead of the live API")
    options = parser.parse_args()
    if options.url_prefix and not re.fullmatch(r"(?:/[A-Za-z0-9_.-]+)+", options.url_prefix):
        parser.error("--url-prefix must contain slash-separated path segments")
    build(ROOT / options.out, options.url_prefix, options.data_from)
    print(f"Static site written to {options.out}/")
