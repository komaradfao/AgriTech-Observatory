"""Serve the captured Observatory pages with access to the public review data."""

import argparse
import json
import mimetypes
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, quote, unquote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from application_header import LAYOUT_BUNDLE, replace_header, use_application_header
from deployment_prefix import is_public_file, rewrite_asset

ROOT = Path(__file__).resolve().parent
REVIEW = "https://agritechobservatory.review.fao.org"
REGISTRY_API = "https://agrid-api-249816866746.europe-west1.run.app"
API_GET = {
    "/api/v1/insights",
    "/api/v1/insights/summary",
    "/api/v1/projects/entry-type-distribution",
    "/api/v1/projects/filters",
    "/api/v1/projects/technology-prevalence",
}
API_SEARCH = {"/api/v1/projects/search", "/api/v1/projects/search/countries"}
REVIEW_PAGE = re.compile(r"/(?:en|ar|es|fr|ru|zh)(?:/[^/]+)*")
ORIGINAL_API = REGISTRY_API.encode()
API_BUNDLE = "_next/static/chunks/229-d85d0b9f21fcef7d.js"
# Pages with a ?hero=narrow option; the Farmer lens country page swaps its own header stylesheet instead.
NARROW_HERO_PAGES = {
    "en/index.html",
    "en/insights.html",
    "en/insights/category/agritech-observer.html",
    "en/farmer-lens.html",
    "en/insights/how-farmers-learn-in-the-digital-age-international-day-special.html",
    "en/insights/drones-for-smallholders.html",
}
# Insights and the AgriTech Observer pages show the narrow hero by default; ?hero=wide shows the full-width one.
NARROW_BY_DEFAULT = {
    "en/insights.html",
    "en/insights/category/agritech-observer.html",
    "en/insights/how-farmers-learn-in-the-digital-age-international-day-special.html",
    "en/insights/drones-for-smallholders.html",
}


def set_registry_search(data, query):
    term = parse_qs(query).get("q", [""])[0].strip()
    if not term:
        return data
    # The captured Registry gets its initial search from JSON inside a script string.
    encoded_term = json.dumps(json.dumps(term))[1:-1].replace("<", r"\u003c").encode()
    search_prop = rb'\"initialSearchTerm\":'
    return data.replace(search_prop + rb'\"\"', search_prop + encoded_term, 1)


def render_file(relative, path, query="", url_prefix=""):
    """Return a saved file with the preview's header, API and hero adjustments applied."""
    data = (ROOT / relative).read_bytes()
    if relative == API_BUNDLE:
        # The review API does not grant CORS access to localhost.
        data = data.replace(ORIGINAL_API, url_prefix.encode("ascii") or b"/")
    if relative == LAYOUT_BUNDLE:
        data = use_application_header(data)
    if relative.endswith(".html") and REVIEW_PAGE.fullmatch(path):
        data = replace_header(data, path.removesuffix(".html"), query)
    hero = parse_qs(query).get("hero", [""])[0]
    if relative == "en/index.html" and hero == "photo":
        data = data.replace(
            b"</head>", b'<link rel="stylesheet" href="/shared/home-hero-photo.css"></head>', 1
        )
    # The home hero shows no Observatory logo artwork by default; ?hero=graphic brings the artwork back.
    if relative == "en/index.html" and hero != "graphic":
        data = data.replace(
            b"</head>", b'<link rel="stylesheet" href="/home/home-hero-no-graphic.css"></head>', 1
        )
    # Farmer lens country pages show the narrow hero by default; ?hero=photo (or ?hero=wide) shows the full-width
    # photo header, and ?hero=title or ?hero=no-photo swaps it for those headers.
    if relative == "en/farmer-lens/albania.html":
        if hero not in ("photo", "wide"):
            data = data.replace(
                b"/shared/farmer-lens-hero-photo.css",
                f"/shared/farmer-lens-hero-{hero}.css".encode()
                if hero in ("title", "no-photo")
                else b"/shared/hero-narrow.css",
                1,
            )
    # ?hero=narrow: the narrow Hero from the FAO Design System Figma (shared/hero-narrow.css).
    elif relative in NARROW_HERO_PAGES and (
        hero == "narrow" or (relative in NARROW_BY_DEFAULT and hero != "wide")
    ):
        data = data.replace(
            b"</head>", b'<link rel="stylesheet" href="/shared/hero-narrow.css"></head>', 1
        )
    if relative == "en/registry.html":
        data = set_registry_search(data, query)
    return data


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


upstream = build_opener(NoRedirect())


class PreviewHandler(BaseHTTPRequestHandler):
    url_prefix = ""

    def do_GET(self):
        self.serve_preview()

    def do_HEAD(self):
        self.serve_preview()

    def do_POST(self):
        self.serve_preview()

    def serve_preview(self):
        url = urlsplit(self.path)
        raw_path = url.path
        if self.url_prefix:
            if raw_path != self.url_prefix and not raw_path.startswith(self.url_prefix + "/"):
                self.send_error(404)
                return
            raw_path = raw_path[len(self.url_prefix):]
        path = unquote(raw_path).rstrip("/") or "/"
        if url.netloc or url.scheme or "\\" in path or any(part in (".", "..") for part in path.split("/")):
            self.send_error(400)
            return

        if path in API_GET and self.command in ("GET", "HEAD"):
            self.relay(REGISTRY_API + path + ("?" + url.query if url.query else ""))
            return

        if path in API_SEARCH and self.command == "POST":
            try:
                length = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                self.send_error(400)
                return
            if not 0 < length <= 65536:
                self.send_error(400)
                return
            self.relay(REGISTRY_API + path, self.rfile.read(length))
            return

        if self.command == "POST":
            self.send_error(405)
            return

        redirects = {
            "/": "/en",
            "/index.html": "/en",
            "/analytics.html": "/en/analytics",
            "/v2": "/en",
            "/v2/index.html": "/en",
            # The captured home search submits to the unlocalized Registry URL.
            "/registry": "/en/registry" + ("?" + url.query if url.query else ""),
        }
        if path in redirects:
            self.send_response(302)
            self.send_header("Location", self.url_prefix + redirects[path])
            self.send_header("Content-Length", "0")
            self.end_headers()
            return

        relative = path.lstrip("/")
        if REVIEW_PAGE.fullmatch(path) and not path.endswith(".html"):
            relative = "en/index.html" if path == "/en" else relative + ".html"
        file = ROOT / relative
        if file.is_file() and (
            not self.url_prefix or (
                is_public_file(Path(relative)) and file.resolve().is_relative_to(ROOT)
            )
        ):
            data = render_file(relative, path, url.query, self.url_prefix)
            self.respond(200, mimetypes.guess_type(file)[0] or "application/octet-stream", data, relative)
            return

        if REVIEW_PAGE.fullmatch(path) or path.startswith("/_next/static/"):
            self.relay(REVIEW + quote(path, safe="/"), page=(path, url.query) if REVIEW_PAGE.fullmatch(path) else None)
            return

        self.send_error(404)

    def relay(self, url, payload=None, page=None):
        headers = {"Accept": "*/*"}
        if payload is not None:
            headers["Content-Type"] = "application/json"
        request = Request(url, data=payload, headers=headers, method=self.command)
        try:
            with upstream.open(request, timeout=20) as response:
                content_type = response.headers.get("Content-Type")
                data = response.read()
                if page and content_type and content_type.startswith("text/html") and self.command == "GET":
                    data = replace_header(data, *page)
                self.respond(response.status, content_type, data, page[0] if page else "")
        except HTTPError as error:
            self.respond(error.code, error.headers.get("Content-Type"), error.read())
        except (OSError, URLError):
            self.send_error(502, "Review site could not be reached")

    def respond(self, status, content_type, data, path=""):
        content_type = content_type or "application/octet-stream"
        if self.url_prefix:
            data = rewrite_asset(data, content_type, path, self.url_prefix)
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if self.command != "HEAD":
            try:
                self.wfile.write(data)
            except (BrokenPipeError, ConnectionResetError):
                pass


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4174)
    parser.add_argument("--url-prefix", default="", help="Public URL path such as /fao/agritech")
    options = parser.parse_args()
    if options.url_prefix and not re.fullmatch(r"(?:/[A-Za-z0-9_-]+)+", options.url_prefix):
        parser.error("--url-prefix must contain slash-separated path segments")
    PreviewHandler.url_prefix = options.url_prefix
    with ThreadingHTTPServer(("127.0.0.1", options.port), PreviewHandler) as server:
        print(f"Observatory preview at http://127.0.0.1:{options.port}{options.url_prefix}/en", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
