"""Serve the captured Observatory pages with access to the public review data."""

import argparse
import mimetypes
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote, unquote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from application_header import LAYOUT_BUNDLE, replace_header, use_application_header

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


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


upstream = build_opener(NoRedirect())


class PreviewHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.serve_preview()

    def do_HEAD(self):
        self.serve_preview()

    def do_POST(self):
        self.serve_preview()

    def serve_preview(self):
        url = urlsplit(self.path)
        path = unquote(url.path).rstrip("/") or "/"
        if url.netloc or url.scheme or "\\" in path or any(part in (".", "..") for part in path.split("/")):
            self.send_error(400)
            return

        if path in API_GET and self.command in ("GET", "HEAD"):
            self.relay(REGISTRY_API + url.path + ("?" + url.query if url.query else ""))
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
            self.relay(REGISTRY_API + url.path, self.rfile.read(length))
            return

        if self.command == "POST":
            self.send_error(405)
            return

        if path in ("/", "/index.html", "/analytics.html"):
            target = "/en/analytics" if path == "/analytics.html" else "/en"
            self.send_response(302)
            self.send_header("Location", target)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return

        relative = path.lstrip("/")
        if REVIEW_PAGE.fullmatch(path) and not path.endswith(".html"):
            relative = "en/index.html" if path == "/en" else relative + ".html"
        file = ROOT / relative
        if file.is_file():
            data = file.read_bytes()
            if relative == API_BUNDLE:
                # The review API does not grant CORS access to localhost.
                data = data.replace(ORIGINAL_API, b"/")
            if relative == LAYOUT_BUNDLE:
                data = use_application_header(data)
            if file.suffix == ".html" and REVIEW_PAGE.fullmatch(path):
                data = replace_header(data, path.removesuffix(".html"), url.query)
            self.respond(200, mimetypes.guess_type(file)[0] or "application/octet-stream", data)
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
                self.respond(response.status, content_type, data)
        except HTTPError as error:
            self.respond(error.code, error.headers.get("Content-Type"), error.read())
        except (OSError, URLError):
            self.send_error(502, "Review site could not be reached")

    def respond(self, status, content_type, data):
        self.send_response(status)
        self.send_header("Content-Type", content_type or "application/octet-stream")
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
    options = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", options.port), PreviewHandler) as server:
        print(f"Observatory preview at http://127.0.0.1:{options.port}/en", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
