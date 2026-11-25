"""Adapt captured Observatory URLs when the preview is mounted below a path."""

import json
import re

HTML_LINK = re.compile(rb'((?:href|src|srcset|action|poster)=")(/(?!/))')
FLIGHT_LINK = re.compile(rb'(\\"(?:href|src|srcset|action|poster)\\":\\")(/(?!/))')
ASSET_URL = re.compile(rb'''(?<=[\s"'\x60(,])/(?=(?:_next|analytics|shared|home)/)''')
PROJECTS_API_URL = b'"/api/v1/'
ROUTER = "_next/static/chunks/117-37e66007a6f0a3c0.js"
STATIC_DIRECTORIES = {"_next", "en", "analytics", "shared", "home"}
STATIC_EXTENSIONS = {".css", ".geojson", ".html", ".ico", ".jpg", ".js", ".json", ".png", ".svg", ".webp", ".woff", ".woff2"}
ROOT_ASSETS = {"favicon.ico", "favicon.svg", "favicon-48.png", "apple-touch-icon.png", "manifest.json"}


def is_public_file(path):
    parts = path.parts
    return (
        len(parts) == 1 and path.name in ROOT_ASSETS
        or len(parts) > 1
        and parts[0] in STATIC_DIRECTORIES
        and all(not part.startswith(".") for part in parts)
        and path.suffix in STATIC_EXTENSIONS
    )


def rewrite_asset(data, content_type, path, prefix):
    if content_type.split(";", 1)[0] not in {
        "text/html", "text/css", "text/javascript", "application/javascript"
    }:
        return data

    mount = prefix.encode("ascii")
    if content_type.startswith("text/html"):
        for links in (HTML_LINK, FLIGHT_LINK):
            data = links.sub(lambda match: match[1] + mount + match[2], data)
    data = ASSET_URL.sub(mount + b"/", data)

    if path == "analytics/analytics.js":
        data = data.replace(PROJECTS_API_URL, b'"' + mount + PROJECTS_API_URL[1:])
    if path == ROUTER:
        # These three Next.js exports were built with an empty base path.
        literal = json.dumps(prefix).encode("ascii")
        data = data.replace(
            b'(0,r.addPathPrefix)(e,"")',
            b'(0,r.addPathPrefix)(e,(0,n(580).pathHasPrefix)(e,' + literal + b')?"":' + literal + b')',
            1,
        ).replace(
            b'(0,r.pathHasPrefix)(e,"")',
            b'(0,r.pathHasPrefix)(e,' + literal + b')',
            1,
        ).replace(
            b'5076:function(e,t,n){"use strict";function r(e){return e}',
            b'5076:function(e,t,n){"use strict";function r(e){return (0,n(580).pathHasPrefix)(e,'
            + literal + b')?"/"+e.slice(' + str(len(prefix)).encode() + b').replace(/^\\//,""):e}',
            1,
        )
    return data
