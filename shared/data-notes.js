// Adds the data notes (data-notes.html) to the bottom of Registry, Taxonomy, Analytics and initiative pages.
// These pages are rendered by React, so the notes are added after the page has loaded and are
// put back, or removed, when the visitor moves between pages without a full reload.
(() => {
  const source = "/shared/data-notes.html";
  let notes;
  let loading;

  // Registry, Taxonomy and Analytics by address; initiative pages by their breadcrumb back to the Registry.
  function isDataPage() {
    const page = location.pathname.replace(/\/$/, "").split("/").pop();
    return ["registry", "taxonomy", "analytics"].includes(page)
      || !!document.querySelector('main header nav[aria-label="Breadcrumb"] a[href$="/registry"]');
  }

  // After the page's own content: after the Analytics charts, before the grey Taxonomy band where there is one,
  // else at the end of the page.
  function placement(main) {
    const charts = main.querySelector("#analytics-charts");
    if (charts) return [charts.parentNode, charts.nextSibling];
    const band = [...main.querySelectorAll('div[style*="100vw"]')].find((node) => node.querySelector('a[href$="/taxonomy"]'));
    if (band) return [band.parentNode, band];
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

  function update() {
    const main = document.querySelector("main");
    if (!main || !isDataPage()) {
      notes?.remove();
      return;
    }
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
