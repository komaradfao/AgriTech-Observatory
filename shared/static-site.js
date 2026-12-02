// Static hosting support for the GitHub Pages export (build_static.py).
// The preview server relays Registry API requests and adjusts pages per request; on a static host this
// script answers the API requests from the saved data snapshot and applies ?q= and ?hero= in the browser.
(() => {
  const script = document.currentScript;
  const base = new URL(script.src).pathname.replace(/\/shared\/static-site\.js$/, "");
  const nativeFetch = window.fetch.bind(window);
  const params = new URLSearchParams(location.search);

  const snapshots = {};
  function snapshot(name) {
    snapshots[name] ??= nativeFetch(`${base}/data/api/${name}`).then((response) => {
      if (!response.ok) throw new Error(`Snapshot ${name} returned ${response.status}`);
      return response.json();
    });
    return snapshots[name];
  }

  const GET_SNAPSHOTS = {
    "/api/v1/projects/filters": "projects-filters.json",
    "/api/v1/projects/entry-type-distribution": "projects-entry-type-distribution.json",
    "/api/v1/projects/technology-prevalence": "projects-technology-prevalence.json",
    "/api/v1/insights/summary": "insights-summary.json"
  };
  // Search request fields and the record fields they filter.
  const FILTERS = {
    type: "type",
    countries: "country_or_territory",
    useCase: "use_case",
    technology: "technology",
    theme: "theme",
    users: "users",
    businessModel: "business_model",
    fvc: "food_value_chain_stage",
    maturity: "maturity",
    organizationType: "organization_type",
    fourBetters: "four_betters",
    sdg: "sdgs",
    countryOfOrigin: "country_of_origin"
  };
  // The fields the API returns for a page of Registry results.
  const SUMMARY_FIELDS = [
    "id", "name", "sub_name", "country_of_origin", "description", "maturity", "type",
    "website", "display_type", "last_updated", "technology"
  ];
  const SEARCH_FIELDS = [
    "name", "sub_name", "description", "organization", "country_of_origin", "country_or_territory",
    "technology", "use_case", "theme", "users", "type", "maturity"
  ];
  const SORTS = {
    newest: (a, b) => String(b.date).localeCompare(String(a.date)) || b.id - a.id,
    oldest: (a, b) => String(a.date).localeCompare(String(b.date)) || a.id - b.id,
    az: (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
    za: (a, b) => b.name.localeCompare(a.name, "en", { sensitivity: "base" })
  };

  const searchText = new WeakMap();
  function matchesText(record, terms) {
    if (!searchText.has(record)) {
      searchText.set(record, SEARCH_FIELDS.flatMap((field) => record[field] ?? []).join(" ").toLowerCase());
    }
    const text = searchText.get(record);
    return terms.every((term) => text.includes(term));
  }

  function search(records, query) {
    const terms = String(query.search ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    const rows = records.filter((record) => Object.entries(FILTERS).every(([key, field]) => {
      const wanted = query[key];
      if (!Array.isArray(wanted) || !wanted.length) return true;
      const values = Array.isArray(record[field]) ? record[field] : [record[field]];
      return values.some((value) => wanted.includes(value));
    }) && (!terms.length || matchesText(record, terms)));
    rows.sort(SORTS[query.sort] ?? SORTS.newest);
    const countries = [...new Set(rows.flatMap((record) => record.country_or_territory ?? []))]
      .sort((a, b) => a.localeCompare(b));
    const summary = { number_initiatives: rows.length, number_country_of_territory: countries.length, countries };
    if (query.export) return { data: rows, pages: 1, ...summary };
    const size = Math.max(1, Number(query.numberItems) || 12);
    const page = Math.max(1, Number(query.page) || 1);
    const data = rows.slice((page - 1) * size, page * size)
      .map((record) => Object.fromEntries(SUMMARY_FIELDS.filter((field) => field in record).map((field) => [field, record[field]])));
    return { data, pages: Math.ceil(rows.length / size), ...summary };
  }

  async function answer(path, method, body, url) {
    if (method === "GET" && GET_SNAPSHOTS[path]) return snapshot(GET_SNAPSHOTS[path]);
    if (method === "GET" && path === "/api/v1/insights") {
      let items = await snapshot("insights.json");
      const term = url.searchParams.get("search")?.trim().toLowerCase();
      if (term) items = items.filter((item) => `${item.title} ${item.subtitle} ${item.excerpt}`.toLowerCase().includes(term));
      const limit = Number(url.searchParams.get("limit"));
      return limit > 0 ? items.slice(0, limit) : items;
    }
    if (method === "POST" && (path === "/api/v1/projects/search" || path === "/api/v1/projects/search/countries")) {
      const { data } = await snapshot("projects.json");
      const result = search(data, JSON.parse(body || "{}"));
      return path.endsWith("/countries") ? { countries: result.countries } : result;
    }
    return null;
  }

  window.fetch = function staticFetch(input, init = {}) {
    const request = input instanceof Request ? input : null;
    const url = new URL(request ? request.url : String(input), location.href);
    const index = url.pathname.indexOf("/api/v1/");
    if (url.origin !== location.origin || index < 0) return nativeFetch(input, init);
    const path = url.pathname.slice(index).replace(/\/$/, "");
    const method = String(init.method ?? request?.method ?? "GET").toUpperCase();
    const signal = init.signal ?? request?.signal;
    const body = init.body !== undefined ? Promise.resolve(init.body) : request ? request.text() : Promise.resolve("");
    return body.then((text) => answer(path, method, text, url)).then((json) => {
      if (signal?.aborted) throw new DOMException("The request was aborted.", "AbortError");
      if (json === null) {
        console.warn(`The static prototype has no data for ${method} ${path}`);
        return new Response(JSON.stringify({ error: "Not available in the static prototype" }), {
          status: 404,
          headers: { "Content-Type": "application/json" }
        });
      }
      return new Response(JSON.stringify(json), { status: 200, headers: { "Content-Type": "application/json" } });
    });
  };

  // ?q= from the home page search: the Registry reads its first search term from the page's Next.js data.
  const term = /\/en\/registry(?:\.html)?\/?$/.test(location.pathname) && params.get("q")?.trim();
  if (term) {
    const empty = '"initialSearchTerm":""';
    const filled = `"initialSearchTerm":${JSON.stringify(term)}`;
    let replaced = false;
    const fill = (chunk) => {
      if (replaced || !Array.isArray(chunk) || typeof chunk[1] !== "string" || !chunk[1].includes(empty)) return chunk;
      replaced = true;
      return [chunk[0], chunk[1].replace(empty, filled), ...chunk.slice(2)];
    };
    const queue = (self.__next_f = self.__next_f || []);
    // Next.js replaces push with its own handler once it loads (possibly before this script); keep filling the term.
    let handler = queue.push;
    Object.defineProperty(queue, "push", {
      configurable: true,
      get: () => function push(...chunks) { return handler.apply(this, chunks.map(fill)); },
      set: (next) => { handler = next; }
    });
  }

  // ?hero= header variants, worked out per page by build_static.py.
  const variant = JSON.parse(script.dataset.heroVariants || "{}")[params.get("hero")];
  if (variant) {
    const removed = new Set(variant.remove.map((href) => base + href));
    const removeLinks = (root) => root.querySelectorAll?.('link[rel="stylesheet"]').forEach((link) => {
      if (removed.has(link.getAttribute("href"))) link.remove();
    });
    const observer = new MutationObserver((mutations) => mutations.forEach((mutation) => mutation.addedNodes.forEach((node) => {
      if (node.matches?.('link[rel="stylesheet"]') && removed.has(node.getAttribute("href"))) node.remove();
      else removeLinks(node);
    })));
    observer.observe(document.documentElement, { childList: true, subtree: true });
    const added = variant.add.map((href) => Object.assign(document.createElement("link"), { rel: "stylesheet", href: base + href }));
    document.head.append(...added);
    document.addEventListener("DOMContentLoaded", () => {
      observer.disconnect();
      removeLinks(document);
      // The preview server adds these last in the head; keep them after the page's own stylesheets.
      document.head.append(...added);
    }, { once: true });
  }
})();
