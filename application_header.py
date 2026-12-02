"""Compose the FAO Application Header for the captured Observatory pages."""

from html import escape
from pathlib import Path
import re
from string import Template

HEADER_TEMPLATE = Path(__file__).resolve().parent / "shared" / "application-header.html"
HEADER_BLOCK = re.compile(
    r'(<div style="position:sticky;top:0;z-index:20;background:var\(--surface, #fff\)">)'
    r'<header>.*?</header></div><div class="subheader\b[^"]*">.*?</nav></div></div></div></div>',
    re.DOTALL,
)
HEADER_ASSETS = (
    '<link rel="stylesheet" href="/shared/application-header.css">'
    '<script src="/shared/bootstrap.bundle.min.js" defer></script>'
    # Data notes for Registry, Taxonomy and initiative pages; the script checks the page itself.
    '<script src="/shared/data-notes.js" defer></script>'
    # The Analytics teaser on Registry and initiative pages; the script checks the page itself.
    '<link rel="stylesheet" href="/analytics/registry-analytics.css">'
    '<script src="/analytics/registry-analytics.js" defer></script>'
)
BREADCRUMB_PAGES = {
    "registry": ("Registry", ""),
    "taxonomy": ("Taxonomy", "registry"),
    "insights": ("Insights", ""),
    "insights/category/agritech-observer": ("AgriTech Observer", "insights"),
    "insights/category/news": ("News", "insights"),
    "insights/category/reports-and-publications": ("Reports and Publications", "insights"),
    "about": ("About Us", ""),
    "farmer-lens/albania": ("Digital inclusion of farmers in Albania", "farmer-lens"),
}
# Parents that appear in breadcrumbs without a breadcrumb of their own.
BREADCRUMB_PARENTS = {"farmer-lens": "Farmer Lens"}
TITLE_ARTWORK_ROUTES = {"registry", "taxonomy", "analytics"}
SEARCH_COPY = (b"Ask the Observatory", b"Search the Observatory")
# The Analytics teaser on the Registry describes the search; initiative pages keep "this entry".
ANALYTICS_COPY = b'analyticsSectionDescription:"Explore analytics related to this entry"'
REGISTRY_ANALYTICS_COPY = (
    b'get analyticsSectionDescription(){return/\\/registry\\/?$/.test(location.pathname)'
    b'?"Explore analytics related to your search":"Explore analytics related to this entry"}'
)
LANGUAGES = {
    "en": "English",
    "ar": "العربية",
    "zh": "中文",
    "fr": "Français",
    "ru": "Русский",
    "es": "Español",
}
REGISTRY_LINKS = (
    ("/registry", "Registry"),
    ("/taxonomy", "Taxonomy"),
    ("/analytics", "Analytics"),
)
INSIGHTS_LINKS = (
    ("/insights", "All insights"),
    ("/insights/category/agritech-observer", "AgriTech Observer"),
    ("/insights/category/news", "News"),
    ("/insights/category/reports-and-publications", "Reports and Publications"),
)
LAYOUT_BUNDLE = "_next/static/chunks/940-518ffdb8c0313097.js"


def render_header(path, query):
    locale, _, section = path.lstrip("/").partition("/")
    locale = locale if locale in LANGUAGES else "en"
    section = f"/{section}" if section and section != "index" else ""
    home = f"/{locale}"

    def link_items(links):
        items = []
        for href, label in links:
            current = ' aria-current="page"' if section == href else ""
            active = " active" if current else ""
            items.append(
                f'<li><a class="dropdown-item{active}" href="{home}{href}"{current}>{label}</a></li>'
            )
        return "".join(items)

    language_items = "".join(
        f'<li><a class="dropdown-item" lang="{code}" href="{escape(f"/{code}{section}{query}", quote=True)}">{name}</a></li>'
        for code, name in LANGUAGES.items()
        if code != locale
    )
    insights = section == "/insights" or section.startswith("/insights/")
    farmer_lens = section == "/farmer-lens" or section.startswith("/farmer-lens/")
    about = section == "/about"
    registry = section and not insights and not farmer_lens and not about
    return Template(HEADER_TEMPLATE.read_text(encoding="utf-8")).substitute(
        home=home,
        site_title="AgriTech Observatory",
        language=LANGUAGES[locale],
        language_items=language_items,
        registry_items=link_items(REGISTRY_LINKS),
        insights_items=link_items(INSIGHTS_LINKS),
        registry_active=" active" if registry else "",
        insights_active=" active" if insights else "",
        about=f"{home}/about",
        about_active=" active" if about else "",
        about_current=' aria-current="page"' if about else "",
        farmer_lens=f"{home}/farmer-lens",
        farmer_lens_active=" active" if farmer_lens else "",
        farmer_lens_current=' aria-current="page"' if section == "/farmer-lens" else "",
    ).strip()


def replace_header(data, path, query=""):
    data = data.replace(*SEARCH_COPY)
    document = data.decode("utf-8")
    if not HEADER_BLOCK.search(document):
        return data
    header = render_header(path, f"?{query}" if query else "")
    locale, _, section = path.strip("/").partition("/")
    breadcrumb = ""
    if locale == "en" and section in BREADCRUMB_PAGES:
        label, parent_route = BREADCRUMB_PAGES[section]
        parent = ""
        if parent_route:
            parent_label = BREADCRUMB_PARENTS.get(parent_route) or BREADCRUMB_PAGES[parent_route][0]
            parent = f'<li class="breadcrumb-item"><a href="/en/{parent_route}">{parent_label}</a></li>'
        breadcrumb = (
            '<nav id="observatory-registry-breadcrumb" class="container registry-breadcrumb" '
            f'data-page="{section}" aria-label="Breadcrumb">'
            '<ol class="breadcrumb mb-0">'
            '<li class="breadcrumb-item"><a href="/en">AgriTech Observatory</a></li>'
            f'{parent}<li class="breadcrumb-item active text-color-gray-dark" aria-current="page">'
            f'{label}</li></ol></nav>'
        )
    document = HEADER_BLOCK.sub(
        lambda match: f'{match[1]}<div id="observatory-application-header">{header}</div></div>{breadcrumb}',
        document,
        count=1,
    )
    assets = HEADER_ASSETS
    if breadcrumb or section in TITLE_ARTWORK_ROUTES:
        assets += '<link rel="stylesheet" href="/shared/registry-title.css">'
    document = document.replace('</head>', assets + '</head>', 1)
    document = document.replace('<script src="/analytics-navigation.js" defer></script>', '', 1)
    return document.encode("utf-8")


def use_application_header(data):
    """Keep the captured Next.js layout in sync with the header sent in the HTML."""
    header = b'2014:function(e,a,t){'
    subheader = b'1515:function(e,a,t){'
    replacement = (
        b'let markup;a.default=function(){'
        b'markup??=document.getElementById("observatory-application-header")?.innerHTML??"";'
        b'return t(7437).jsx("div",{id:"observatory-application-header",'
        b'dangerouslySetInnerHTML:{__html:markup}})};return;'
    )
    breadcrumb = (
        b'let markup,page;a.default=function(){'
        b'let nav=document.getElementById("observatory-registry-breadcrumb");'
        b'markup??=nav?.innerHTML??"";page??=nav?.dataset.page;'
        b'return markup?t(7437).jsx("nav",{id:"observatory-registry-breadcrumb",'
        b'className:"container registry-breadcrumb","aria-label":"Breadcrumb",'
        b'"data-page":page,dangerouslySetInnerHTML:{__html:markup}}):null};return;'
    )
    return data.replace(*SEARCH_COPY).replace(ANALYTICS_COPY, REGISTRY_ANALYTICS_COPY, 1).replace(
        header, header + replacement, 1
    ).replace(subheader, subheader + breadcrumb, 1)
