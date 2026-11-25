// Client-side search for the static Insights overview: filters cards by text and by section.
const overviewForm = document.querySelector("main form.input-group");
const overviewInput = overviewForm?.querySelector("input[type=search]");
const overviewCount = overviewForm?.parentElement.querySelector(".fw-semibold.text-primary");
const allBox = document.getElementById("insights-filter-all");
const sectionBoxes = {
  "insight-section-link-agritech-observer": document.getElementById("insights-filter-AgriTechObserver"),
  "insight-section-link-news": document.getElementById("insights-filter-News"),
  "insight-section-link-reports-and-publications": document.getElementById("insights-filter-Publications"),
};

function filterOverview() {
  const query = overviewInput.value.trim().toLowerCase();
  let count = 0;
  for (const [linkId, box] of Object.entries(sectionBoxes)) {
    const section = document.getElementById(linkId)?.closest("section");
    if (!section || !box) continue;
    for (const card of section.querySelectorAll(".row.g-4 > div")) {
      const text = card.querySelector(".card-body")?.textContent.toLowerCase() ?? "";
      const match = box.checked && (!query || text.includes(query));
      card.hidden = !match;
      card.classList.toggle("d-flex", match);
      if (match) count += 1;
    }
  }
  if (overviewCount) overviewCount.textContent = String(count);
}

overviewForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  filterOverview();
});
overviewInput?.addEventListener("input", filterOverview);
allBox?.addEventListener("change", () => {
  Object.values(sectionBoxes).forEach((box) => { if (box) box.checked = allBox.checked; });
  filterOverview();
});
Object.values(sectionBoxes).forEach((box) => box?.addEventListener("change", () => {
  if (allBox) allBox.checked = Object.values(sectionBoxes).every((item) => item?.checked);
  filterOverview();
}));
