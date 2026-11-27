// Mount the original Registry components from the captured review-site build.
// These module IDs belong to the exact chunks loaded on the Analytics page.
let registryModule;
self.webpackChunk_N_E.push([[1_000_000_000], {}, (require) => {
  registryModule = require;
}]);

const { createElement: h, useState } = registryModule(2265);
const { createRoot } = registryModule(4040);
const { Z: RegistryFilterList } = registryModule(4149);
const { Z: RegistrySearchPanel } = registryModule(2783);
const { j: searchableFilters } = registryModule(7385);
const { Z: CloseIcon } = registryModule(3466);
const { Z: ObservatoryDropdown } = registryModule(8067);
const { default: ObservatoryActions } = registryModule(1866);
const { UT: ScrollToTop } = registryModule(9131);

const registryLanguage = registryModule(6550).ZP.createInstance();
registryLanguage.use(registryModule(3949).Db).init({
  lng: "en",
  resources: {
    en: {
      translation: {
        common: { noResults: "No results found" },
        observatoryActions: {
          title: "Let's build the Observatory together",
          ariaLabel: "Observatory actions",
          submitInitiative: "Submit your initiative",
          getInTouch: "Get in touch",
          subscribeNewsletter: "Subscribe to our newsletter",
          joinUxSession: "Join a UX session",
          upcomingEvents: "Join upcoming events"
        }
      }
    }
  }
});

function RegistryFilters({ filters, onChange, control }) {
  const [selected, setSelected] = useState({});
  const [activeDropdownId, setActiveDropdownId] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  function change(next) {
    setSelected(next);
    onChange(next);
  }

  // Lets the Analytics map toggle a country the way the Registry map does.
  if (control) {
    control.toggle = (id, value) => {
      const current = selected[id] ?? [];
      change({ ...selected, [id]: current.includes(value) ? current.filter((item) => item !== value) : [...current, value] });
    };
  }

  const configured = filters.map(({ id, label, options }) => ({
    id,
    label,
    options,
    placeholder: `Search ${label.toLowerCase()}`,
    selectedOptions: selected[id] ?? [],
    enableSearch: searchableFilters.has(id)
  }));
  const list = (items) => h(RegistryFilterList, {
    filters: items,
    onFilterChange: (id, options) => change({ ...selected, [id]: options }),
    activeDropdownId,
    onToggleDropdown: (id) => setActiveDropdownId((open) => open === id ? null : id)
  });
  const chips = configured.flatMap(({ id, selectedOptions }) => selectedOptions.map((value) =>
    h("span", { className: "agrid-chip", key: `${id}-${value}` },
      h("span", { className: "agrid-chip__label" }, value),
      h("button", {
        type: "button",
        className: "btn border-0 bg-transparent text-white p-0 d-inline-flex align-items-center justify-content-center",
        "aria-label": `Remove ${value}`,
        onClick: () => change({ ...selected, [id]: selectedOptions.filter((item) => item !== value) })
      }, h(CloseIcon, { size: 16 }))
    )
  ));

  return h(RegistrySearchPanel, {
    value: "",
    persistentFiltersLabel: "Filters:",
    persistentFiltersContent: list(configured.slice(0, 5)),
    filtersLabel: "Additional Filters",
    filtersOpen,
    onToggleFilters: () => {
      setFiltersOpen(!filtersOpen);
      setActiveDropdownId(null);
    },
    filtersContent: list(configured.slice(5)),
    persistentFooterContent: chips.length > 0
      ? h("div", { className: "analytics-selected-filters d-flex flex-column gap-2 w-100" },
        h("span", { className: "fw-semibold" }, "Selected filters:"),
        h("div", { className: "d-flex flex-wrap align-items-center gap-2" },
          chips,
          h("button", {
            type: "button",
            className: "btn btn-link fw-normal fs-6 p-0 text-nowrap",
            onClick: () => change({})
          }, "Clear all")
        )
      ) : null
  });
}
