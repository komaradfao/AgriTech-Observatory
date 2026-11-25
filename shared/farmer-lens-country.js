// Farmer lens country page: data-table toggles, survey filters and section jump links.
document.querySelectorAll("[data-table-toggle]").forEach((button) => {
  button.addEventListener("click", () => {
    const table = document.getElementById(button.dataset.tableToggle);
    const open = table.hidden;
    table.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    button.textContent = open ? "Hide data table" : "Show data table";
  });
});

// The preview has the survey totals only, so filters record the chosen group but charts keep showing all farmers.
const showing = document.querySelector("[data-showing]");
const notice = document.querySelector("[data-filter-notice]");
const filters = [...document.querySelectorAll("[data-filter]")];

function updateShowing() {
  const chosen = filters.map((filter) => filter.dataset.value).filter(Boolean);
  showing.textContent = chosen.length ? `Farmers who are: ${chosen.join(" · ")}` : "All 800 farmers surveyed";
  notice.hidden = chosen.length === 0;
}

filters.forEach((filter) => {
  const toggle = filter.querySelector(".dropdown-toggle");
  filter.querySelectorAll(".dropdown-item").forEach((item) => {
    item.addEventListener("click", () => {
      filter.dataset.value = item.dataset.value;
      filter.querySelectorAll(".dropdown-item").forEach((other) => other.classList.toggle("active", other === item));
      toggle.textContent = `${filter.dataset.label}: ${item.dataset.value || "All"}`;
      toggle.classList.toggle("active", Boolean(item.dataset.value));
      updateShowing();
    });
  });
});

// Jump links and "See the chart" open the target section before scrolling to it.
document.querySelectorAll("[data-open-section]").forEach((link) => {
  link.addEventListener("click", (event) => {
    const panel = document.getElementById(`${link.dataset.openSection}-body`);
    const heading = document.getElementById(link.dataset.openSection);
    if (!panel || !heading) return;
    event.preventDefault();
    if (!panel.classList.contains("show")) window.bootstrap?.Collapse.getOrCreateInstance(panel).show();
    // Land below the sticky site header and, where it sticks, the filter bar.
    const filterBar = document.querySelector(".farmer-filter-bar");
    const barHeight = getComputedStyle(filterBar).position === "sticky" ? filterBar.offsetHeight : 0;
    const offset = (siteHeader?.offsetHeight ?? 0) + barHeight + 16;
    window.scrollTo({ top: heading.getBoundingClientRect().top + window.scrollY - offset, behavior: "smooth" });
    history.replaceState(null, "", `#${link.dataset.openSection}`);
  });
});

// Keep the sticky filter bar just below the sticky site header.
const siteHeader = document.querySelector('div[style*="position:sticky"]');
function updateFilterOffset() {
  document.documentElement.style.setProperty("--farmer-filter-offset", `${siteHeader?.offsetHeight ?? 0}px`);
}
updateFilterOffset();
window.addEventListener("resize", updateFilterOffset);
