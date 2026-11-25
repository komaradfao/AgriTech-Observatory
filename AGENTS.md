# AgriTech Observatory

This standalone repository is a working HTML preview of the FAO AgriTech Observatory, which documents digital agriculture initiatives across Europe and Central Asia. Visitors use the Registry to find solutions, projects, policies, resources, and good practices. Taxonomy explains how those initiatives are classified, Insights publishes editorial content, and Analytics visualizes the Registry data.

The preview was built from the FAO review site's exported pages so design and interaction work could proceed while access to the production frontend source was pending. The English pages are saved locally. The Python preview server fetches additional public pages, assets, and data from the review environment as needed.

## Run locally

From the repository root, run `python3 -B serve.py --port 4174` and open [the Observatory preview](http://127.0.0.1:4174/en). Use the served URLs to verify changes because the server composes the shared header and relays public Registry and Insights requests. Live data and externally hosted assets require internet access.

## Where to work

- `en/` contains the saved English pages. Start with `en/analytics.html` for the Analytics page markup.
- `analytics/` contains the dashboard styles, JavaScript, Registry filter integration, Highcharts assets, and map boundaries.
- `shared/application-header.html` and `shared/registry-title.css` define reusable navigation and page-header treatments. `application_header.py` applies the shared header, breadcrumbs, and related assets when serving the captured pages.
- `_next/` contains captured review-site CSS and JavaScript. Prefer changes to the authored files or the existing server transforms so the captured assets remain available as a baseline.

## Working conventions

- Reuse existing Observatory markup, CSS, and controls first. Follow the [FAO Design System](https://design-system.fao.org/components/headers/) for shared components, and keep page-specific HTML and CSS small. Analytics uses the Registry filter pattern and Highcharts.
- Verify changed pages in the running preview. For visible changes, check desktop and mobile layout and exercise the affected controls.
- Use a GitHub noreply email address for both the Git author and committer when making commits.
