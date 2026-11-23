# AgriTech Observatory review-site baseline

Run from the repository root:

```sh
python3 observatory-html/serve.py --port 4174
```

Open [the preview](http://127.0.0.1:4174/en). This uses the review site’s exported HTML, styles and browser scripts. The English home page, Registry, Taxonomy, Insights, About Us, editorial categories, article details, and initiative index are saved locally. Additional public initiative and localized pages are fetched from the review site when opened.

[en/analytics.html](en/analytics.html) is the editable local Analytics placeholder. It retains the captured FAO layout and navigation.

The preview uses the review site’s media, external fonts, and public Registry and Insights API. The captured JavaScript and CSS files are stored byte for byte. When serving the API client bundle, the localhost server rewrites its API base URL so read-only search and data requests can reach the review API through the preview. The review API does not grant CORS access to localhost. Internet access is needed for those requests and for pages and media fetched on demand.
