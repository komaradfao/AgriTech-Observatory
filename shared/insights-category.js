// Client-side search for the static Insights category pages.
const searchForm = document.querySelector("main form.input-group");
const searchInput = searchForm?.querySelector("input[type=search]");
const articles = [...document.querySelectorAll("[data-articles] > article")];
const shown = document.querySelector("[data-shown]");
const fieldBoxes = [...document.querySelectorAll("main .form-check-input")];

function filterArticles() {
  const query = searchInput.value.trim().toLowerCase();
  const fields = fieldBoxes
    .filter((box) => box.checked)
    .map((box) => box.id.split("-search-").pop())
    .flatMap((field) => (field === "subtitle" ? ["excerpt"] : [field]));
  let count = 0;
  for (const article of articles) {
    const match = !query || fields.some((field) => (article.dataset[field] ?? "").toLowerCase().includes(query));
    article.hidden = !match;
    if (match) count += 1;
  }
  shown.textContent = String(count);
}

searchForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  filterArticles();
});
searchInput?.addEventListener("input", filterArticles);
fieldBoxes.forEach((box) => box.addEventListener("change", filterArticles));
