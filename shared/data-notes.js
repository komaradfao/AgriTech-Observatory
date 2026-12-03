// Adds the data notes (data-notes.html) to the bottom of Registry, Taxonomy, Analytics and initiative pages.
// These pages are rendered by React, so the notes are added after the page has loaded and are
// put back, or removed, when the visitor moves between pages without a full reload.
(() => {
  const source = "/shared/data-notes.html";
  const styles = "/shared/data-notes.css";
  let notes;
  let loading;

  // Registry, Taxonomy and Analytics by address; initiative pages by their breadcrumb back to the Registry.
  function isDataPage() {
    const page = location.pathname.replace(/\/$/, "").split("/").pop();
    return ["registry", "taxonomy", "analytics"].includes(page)
      || !!document.querySelector('main header nav[aria-label="Breadcrumb"] a[href$="/registry"]');
  }

  // After the page's own content: after the grey Analytics charts band, after the grey Taxonomy band where there
  // is one, else at the end of the page.
  function placement(main) {
    const charts = main.querySelector(".analytics-charts-band, #analytics-charts");
    if (charts) return [charts.parentNode, charts.nextSibling];
    // Initiative pages put the band after <main>, so look through the whole page.
    const band = [...document.querySelectorAll('div[style*="100vw"]')].find((node) => node.querySelector('a[href$="/taxonomy"]'));
    if (band) return [band.parentNode, band.nextSibling];
    const container = main.querySelector(":scope > .container, :scope > div > .container") || main.lastElementChild || main;
    return [container, null];
  }

  function fillCitation(root) {
    const today = new Date();
    root.querySelectorAll("[data-cite-year]").forEach((node) => { node.textContent = today.getFullYear(); });
    root.querySelectorAll("[data-cite-date]").forEach((node) => {
      node.textContent = today.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    });
  }

  function load() {
    if (!loading) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = styles;
      document.head.append(link);
    }
    loading ??= fetch(source)
      .then((response) => (response.ok ? response.text() : Promise.reject(response.status)))
      .then((html) => {
        const template = document.createElement("template");
        template.innerHTML = html;
        notes = template.content.querySelector("#observatory-data-notes");
        fillCitation(notes);
        return notes;
      });
    return loading;
  }

  // As on Analytics, the Registry and initiative maps link to the FAO Disclaimers section instead of repeating it.
  function openDisclaimers(event) {
    event.preventDefault();
    load().then(() => {
      const panel = document.getElementById("data-notes-disclaimers");
      const item = panel?.closest(".accordion-item");
      if (!item) return;
      window.bootstrap?.Collapse.getOrCreateInstance(panel, { toggle: false }).show();
      // Land below the sticky site header.
      const offset = (document.getElementById("observatory-application-header")?.offsetHeight ?? 0) + 16;
      window.scrollTo({ top: item.getBoundingClientRect().top + window.scrollY - offset, behavior: "smooth" });
      item.querySelector(".accordion-button")?.focus({ preventScroll: true });
    });
  }

  // Under the Registry map, and under the map in an initiative page's header.
  function addMapLink() {
    const viewport = /\/registry\/?$/.test(location.pathname)
      ? document.querySelector("main .agrid-map-card__viewport")
      : document.querySelector("main header .leaflet-container")?.parentElement;
    if (!viewport || viewport.nextElementSibling?.classList.contains("data-notes-map-link")) return;
    const paragraph = document.createElement("p");
    paragraph.className = "data-notes-map-link mt-2 mb-0";
    const link = document.createElement("a");
    link.href = "#data-notes-disclaimers";
    link.textContent = "FAO Disclaimers";
    link.addEventListener("click", openDisclaimers);
    paragraph.append(link);
    viewport.after(paragraph);
  }

  function update() {
    const main = document.querySelector("main");
    if (!main || !isDataPage()) {
      notes?.remove();
      return;
    }
    addMapLink();
    load().then((element) => {
      const [parent, before] = placement(main);
      const inPlace = element.parentNode === parent && (element === before || element.nextSibling === before);
      if (!inPlace) parent.insertBefore(element, before);
    }).catch(() => {});
  }

  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  }

  // Wait for React to take over the server-rendered page, then follow page changes.
  window.addEventListener("load", () => {
    update();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  });
})();
