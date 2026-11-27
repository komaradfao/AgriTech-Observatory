// Farmer lens country page: survey filters and section jump links. Charts are in farmer-lens-charts.js.
// Survey filters use the Registry filter component from Analytics (analytics/registry-filters.js).
// The preview has the survey totals only, so filters record the chosen groups but charts keep showing all farmers.
const surveyFilters = [
  { id: "gender", label: "Farmer: Gender", options: ["Women", "Men"] },
  { id: "age", label: "Farmer: Age", options: ["18–29", "30–64", "65 and over"] },
  { id: "education", label: "Farmer: Education", options: ["Primary", "Lower secondary", "Upper secondary (gymnasium, socio-cultural or vocational)", "Post-secondary, non-tertiary", "Higher education (bachelor’s or equivalent)", "Postgraduate"] },
  { id: "zone", label: "Agroclimatic zone", options: ["Lowlands", "Intermediate", "Northern and Central Mountains", "Southern Mountains"] },
  { id: "farm", label: "Farm type", options: ["Commercial", "Subsistence"] }
];
const notice = document.querySelector("[data-filter-notice]");

createRoot(document.getElementById("farmer-lens-filters")).render(h(RegistryFilters, {
  filters: surveyFilters,
  onChange: (selected) => {
    notice.hidden = !Object.values(selected).some((values) => values.length);
  }
}));

// Jump links and "See the chart" open the target section before scrolling to it.
document.querySelectorAll("[data-open-section]").forEach((link) => {
  link.addEventListener("click", (event) => {
    const panel = document.getElementById(`${link.dataset.openSection}-body`);
    const heading = document.getElementById(link.dataset.openSection);
    if (!panel || !heading) return;
    event.preventDefault();
    if (!panel.classList.contains("show")) window.bootstrap?.Collapse.getOrCreateInstance(panel).show();
    // Land below the sticky site header and, where it sticks, the filter bar.
    const barHeight = getComputedStyle(filterBar).position === "sticky" ? filterBar.offsetHeight : 0;
    const offset = (siteHeader?.offsetHeight ?? 0) + barHeight + 16;
    window.scrollTo({ top: heading.getBoundingClientRect().top + window.scrollY - offset, behavior: "smooth" });
    history.replaceState(null, "", `#${link.dataset.openSection}`);
  });
});

// Keep the sticky filter bar just below the sticky site header.
const siteHeader = document.querySelector('div[style*="position:sticky"]');
const filterBar = document.querySelector(".farmer-filter-bar");
function updateFilterOffset() {
  document.documentElement.style.setProperty("--farmer-filter-offset", `${siteHeader?.offsetHeight ?? 0}px`);
  updateStuck();
}
// As on Analytics, the bar gets a bottom border while it sticks under the header.
function updateStuck() {
  const stuck = getComputedStyle(filterBar).position === "sticky"
    && Math.abs(filterBar.getBoundingClientRect().top - (siteHeader?.offsetHeight ?? 0)) < 1;
  filterBar.toggleAttribute("data-stuck", stuck);
}
updateFilterOffset();
window.addEventListener("resize", updateFilterOffset);
window.addEventListener("scroll", updateStuck, { passive: true });
