# AgriTech Observatory review-site baseline

Run from the repository root:

```sh
python3 -B serve.py --port 4174
```

Open [the preview](http://127.0.0.1:4174/en). This uses the review site’s exported HTML, styles and browser scripts. The English home page, Registry, Taxonomy, Insights, About Us, editorial categories, article details, and initiative index are saved locally. Additional public initiative and localized pages are fetched from the review site when opened.

[shared/application-header.html](shared/application-header.html) defines the FAO Application Header inserted by the preview server across Observatory pages.

[en/analytics.html](en/analytics.html) contains the Analytics dashboard. It uses the existing Registry export endpoint and Highcharts 13.0.0. The country map uses [UN Geospatial boundaries](https://www.un.org/geospatial/en/mapsgeo/webservices).

The preview uses the review site’s media, external fonts, and public Registry and Insights API. The captured JavaScript and CSS files are stored byte for byte. When serving the API client bundle, the localhost server rewrites its API base URL so read-only search and data requests can reach the review API through the preview. The review API does not grant CORS access to localhost. Internet access is needed for those requests and for pages and media fetched on demand.

## GitHub Pages prototype

[.github/workflows/pages.yml](.github/workflows/pages.yml) publishes a static copy of the preview to GitHub Pages on every push to `main`. It runs [build_static.py](build_static.py), which applies the preview server's page changes once, saves a snapshot of the public Registry data in `data/api/`, and adds [shared/static-site.js](shared/static-site.js). That script answers the pages' Registry requests from the snapshot in the browser, because a static host cannot relay them and the Registry API does not grant CORS access to `github.io`. Search there matches words in the saved records rather than using the API's semantic search. Pages the preview fetches from the review site on demand, such as most initiative pages, show a page that links to the review site instead.

To build and check the static copy locally:

```sh
python3 -B build_static.py --out _site --url-prefix /AgriTech-Observatory
```
