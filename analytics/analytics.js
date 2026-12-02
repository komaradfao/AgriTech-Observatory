(() => {
  const page = document.getElementById("analytics");
  const { Fragment: ReactFragment } = registryModule(2265);
  const siteStyle = (token) => getComputedStyle(page).getPropertyValue(token).trim();
  const filters = [
    ["type", "Type", "type"],
    ["country_or_territory", "Country or territory", "country"],
    ["use_case", "Use case", "use_case"],
    ["theme", "Theme", "theme"],
    ["technology", "Technology", "technology"],
    ["business_model", "Business model", "business_model"],
    ["maturity", "Implementation stage", "maturity"],
    ["food_value_chain_stage", "Food value chain stage", "fvc"],
    ["users", "Target", "users"],
    ["organization_type", "Organization type", "organization_type"],
    ["country_of_origin", "Origin (country or territory)", "origin_country"],
    ["sdgs", "Sustainable Development Goals", "sdg"],
    ["four_betters", "Four betters", "four_betters"]
  ];
  // Registry filter order, with Use case second; charts without a filter come last.
  const charts = [
    { key: "type", label: "Type", view: "Donut" },
    { key: "use_case", label: "Use case" },
    { key: "country_or_territory", label: "Countries and territories", view: "Coloured countries", wide: true, description: "Entries by the country or territory where they are applied. An entry can have several values." },
    { key: "theme", label: "Theme", wide: true, split: true, description: "An entry can have several themes." },
    { key: "technology", label: "Technology", wide: true, split: true, description: "An entry can use several technologies." },
    { key: "business_model", label: "Business model", scoped: true },
    { key: "maturity", label: "Maturity", order: ["Early stages", "Market adoption", "Scale-up", "Discontinued", "Not specified"] },
    { key: "food_value_chain_stage", label: "Food value chain stage", scoped: true, order: ["Production", "Post-harvest handling and aggregation", "Processing", "Distribution", "Consumption"] },
    { key: "users", label: "Target" },
    { key: "organization_type", label: "Organization type", view: "Table" },
    { key: "country_of_origin", label: "Country of origin", top: 15 },
    { key: "sdgs", label: "Sustainable Development Goals", wide: true, split: true, order: "sdg", description: "An entry can contribute to several Sustainable Development Goals." },
    { key: "four_betters", label: "Four betters", order: ["Better production", "Better nutrition", "Better environment", "Better life"] },
    { key: "year", label: "Entries by year", view: "Line", note: "Uses the first year in the Registry’s implementation timeframe. Entries with no year are excluded." }
  ];
  const results = page.querySelector("#analytics-results");
  const retry = page.querySelector("#analytics-retry");
  const filterBar = page.querySelector(".analytics-filter-bar");
  const filterContent = filterBar.firstElementChild;
  const appHeader = document.getElementById("observatory-application-header");
  const shown = new Set(charts.map(({ key }) => key));
  const cards = [];
  // FAOSTYLE numbers: non-breaking spaces between thousands (1 031) and a decimal point.
  const grouped = new Intl.NumberFormat("en");
  const number = { format: (value) => grouped.format(value).replace(/,/g, "\u00a0") };
  Highcharts.setOptions({ lang: { thousandsSep: "\u00a0", decimalPoint: "." } });
  const labelSort = new Intl.Collator("en", { numeric: true });
  // Ordered so neighbouring donut slices differ in lightness as well as hue,
  // which keeps them apart for protanopia, deuteranopia and tritanopia.
  const colors = ["#30649c", "#bdd2a6", "#678db5", "#22445e", "#79a64f", "#a7bdd3"];
  let records = [];
  let selectedFilters = {};
  let filterRoot;
  const filterControl = {};

  function updateStickyState() {
    const headerHeight = appHeader?.offsetHeight ?? 0;
    filterBar.toggleAttribute("data-stuck", Math.abs(filterBar.getBoundingClientRect().top - headerHeight) < 1);
  }

  function updateStickyFilters() {
    const headerHeight = appHeader?.offsetHeight ?? 0;
    const maxHeight = Math.max(128, Math.floor(window.innerHeight * 0.75 - headerHeight));
    filterBar.style.setProperty("--analytics-header-height", `${headerHeight}px`);
    filterBar.style.setProperty("--analytics-filter-max-height", `${maxHeight}px`);
    filterBar.toggleAttribute("data-scroll", filterContent.offsetHeight > maxHeight);
    updateStickyState();
  }

  const layoutObserver = new ResizeObserver(updateStickyFilters);
  layoutObserver.observe(filterContent);
  if (appHeader) layoutObserver.observe(appHeader);
  window.addEventListener("resize", updateStickyFilters);
  window.addEventListener("scroll", updateStickyState, { passive: true });
  updateStickyFilters();

  function values(value) {
    if (Array.isArray(value)) return value.filter(Boolean);
    return value ? [value] : [];
  }

  function create(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function ChartDropdown({ id, title, label, children }) {
    return h(ObservatoryDropdown, null,
      h(ObservatoryDropdown.Toggle, { id, variant: "secondary", size: "sm", "aria-label": label }, title),
      h(ObservatoryDropdown.Menu, {
        className: "agrid-dropdown__menu",
        role: "menu",
        "aria-labelledby": id
      }, children)
    );
  }

  function choiceItem(label, checked, onClick) {
    return h(ObservatoryDropdown.Item, {
      key: label,
      as: "button",
      type: "button",
      role: "menuitemradio",
      "aria-checked": checked,
      className: "agrid-dropdown__option",
      onClick
    }, h("i", { className: checked ? "bi bi-check2" : "bi bi-check2 invisible", "aria-hidden": true }), label);
  }

  function ChartControls({ card }) {
    const { config, view, top } = card;
    const variations = config.view === "Line" ? ["Line", "Columns"]
      : mapViews.includes(config.view) ? mapViews
        : config.view === "Donut" ? ["Donut"] : [];
    const viewChoices = [...variations, "Bar", "Table"].map((type) =>
      choiceItem(type, view === type, () => {
        card.view = type;
        render(card, filteredRecords());
      })
    );
    const topLabel = (limit) => Number.isFinite(limit) ? `Show top ${limit}` : "Show all";
    return h(ReactFragment, null,
      h(ChartDropdown, { id: `chart-type-${config.key}`, title: "Chart type", label: `Chart type for ${config.label}` }, viewChoices),
      config.top && h(ChartDropdown, { id: `chart-top-${config.key}`, title: topLabel(top) },
        [5, 10, 15, Infinity].map((limit) => choiceItem(topLabel(limit), top === limit, () => {
          card.top = limit;
          render(card, filteredRecords());
        }))
      ),
      h(ChartDropdown, { id: `chart-download-${config.key}`, title: "Download", label: `Download ${config.label}` },
        [["CSV", () => downloadCsv(card)], ["PNG", () => downloadImage(card, "png")], ["JPEG", () => downloadImage(card, "jpeg")]]
          .map(([format, download]) => h(ObservatoryDropdown.Item, {
            key: format,
            as: "button",
            type: "button",
            role: "menuitem",
            className: "agrid-dropdown__option",
            disabled: card.points.length === 0,
            onClick: download
          }, `Download ${format}`))
      )
    );
  }

  function ChartDimensions() {
    const [open, setOpen] = useState(false);
    const [visible, setVisible] = useState(() => new Set(shown));
    return h(RegistryFilterList, {
      filters: [{
        id: "analytics-dimensions-menu",
        label: "Charts shown",
        options: charts.map(({ label }) => label),
        selectedOptions: charts.filter(({ key }) => visible.has(key)).map(({ label }) => label)
      }],
      activeDropdownId: open ? "analytics-dimensions-menu" : null,
      onToggleDropdown: () => setOpen((value) => !value),
      onFilterChange: (_, labels) => {
        const next = new Set(labels);
        for (const card of cards) {
          const { key, label } = card.config;
          const checked = next.has(label);
          if (checked === shown.has(key)) continue;
          card.root.hidden = !checked;
          if (checked) {
            shown.add(key);
            render(card, filteredRecords());
          } else {
            shown.delete(key);
          }
        }
        setVisible(new Set(shown));
      }
    });
  }

  function renderFilters(entries) {
    filterRoot ??= createRoot(page.querySelector("#analytics-registry-filters"));
    const options = filters.map(([key, label, id]) => ({
      id,
      label,
      options: entries[id] ?? [...new Set(records.flatMap((record) => values(record[key])))].sort(labelSort.compare)
    }));
    filterRoot.render(h(RegistryFilters, {
      filters: options,
      control: filterControl,
      onChange: (selected) => {
        selectedFilters = selected;
        update();
      }
    }));
  }

  function filteredRecords() {
    return records.filter((record) => filters.every(([key, , id]) => {
      const selected = selectedFilters[id];
      return !selected?.length || values(record[key]).some((value) => selected.includes(value));
    }));
  }

  function aggregate(config, matching) {
    if (config.scoped) matching = matching.filter((entry) => ["Solution", "Good practice"].includes(entry.type));
    const counts = new Map();
    for (const record of matching) {
      let labels = values(record[config.key]);
      if (config.key === "year") {
        const year = record.implemented_since?.match(/\b(?:19|20)\d{2}\b/)?.[0];
        labels = year ? [Number(year) <= 2014 ? "≤2014" : year] : [];
      }
      if (!labels.length && ["maturity", "country_of_origin", "organization_type", "type"].includes(config.key)) {
        labels = ["Not specified"];
      }
      for (const label of new Set(labels)) counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    const points = [...counts].map(([name, y]) => ({ name, y }));
    if (config.key === "year" || config.order === "sdg") {
      return points.sort((a, b) => labelSort.compare(a.name.replace("≤", ""), b.name.replace("≤", "")));
    }
    if (Array.isArray(config.order)) {
      return points.sort((a, b) => {
        const order = (label) => {
          const index = config.order.indexOf(label);
          return index === -1 ? config.order.length : index;
        };
        return order(a.name) - order(b.name);
      });
    }
    return points.sort((a, b) => b.y - a.y || labelSort.compare(a.name, b.name));
  }

  function displayedPoints(card, points) {
    if (!Number.isFinite(card.top)) return points;
    const specified = points.filter(({ name }) => name !== "Not specified");
    const visible = specified.slice(0, card.top);
    const remainder = specified.slice(card.top);
    if (remainder.length) visible.push({ name: "Other", y: remainder.reduce((sum, point) => sum + point.y, 0) });
    return [...visible, ...points.filter(({ name }) => name === "Not specified")];
  }

  function drawTable(card, points, total) {
    const container = create("div", "table-responsive");
    const table = create("table", "table table-sm align-middle mb-0");
    const header = table.createTHead().insertRow();
    for (const label of [card.config.label, "Entries", "Share", ""]) {
      const heading = create("th", "", label);
      heading.scope = "col";
      header.append(heading);
    }
    const max = Math.max(...points.map(({ y }) => y), 1);
    const body = table.createTBody();
    for (const { name, y } of points) {
      const row = body.insertRow();
      const label = create("th", "fw-normal", name);
      label.scope = "row";
      row.append(label);
      row.insertCell().textContent = number.format(y);
      row.insertCell().textContent = `${(100 * y / total).toFixed(1)}%`;
      const track = create("div", "progress");
      track.setAttribute("aria-hidden", "true");
      const bar = create("div", "progress-bar");
      bar.style.width = `${100 * y / max}%`;
      track.append(bar);
      row.insertCell().append(track);
    }
    if (["type", "organization_type"].includes(card.config.key)) {
      const row = table.createTFoot().insertRow();
      const label = create("th", "", "Total");
      label.scope = "row";
      row.append(label);
      row.insertCell().textContent = number.format(total);
      row.insertCell().textContent = "100%";
      row.insertCell();
    }
    container.append(table);
    card.plot.append(container);
  }

  function chartOptions(card, height) {
    return {
      chart: { height, backgroundColor: "transparent", animation: false, style: { fontFamily: "inherit" } },
      title: { text: undefined },
      credits: { enabled: false },
      legend: { enabled: false, itemStyle: { color: siteStyle("--on-background") } },
      xAxis: { labels: { style: { color: siteStyle("--on-background") } } },
      yAxis: { labels: { style: { color: siteStyle("--on-background") } }, gridLineColor: siteStyle("--line") },
      accessibility: { description: card.title },
      plotOptions: { series: { animation: false } },
      tooltip: {
        valueSuffix: " entries",
        backgroundColor: siteStyle("--surface"),
        borderColor: siteStyle("--border"),
        style: { color: siteStyle("--on-background") }
      }
    };
  }

  const BAR_ROW = 28;

  function drawBars(card, points, parent, maximum) {
    const target = create("div", "");
    parent.append(target);
    const type = card.view === "Line" ? "line" : card.view === "Columns" ? "column" : "bar";
    const horizontal = type === "bar";
    // Highcharts truncates left-hand category labels to about a third of the chart width.
    // A fixed width lets long names wrap; fitBarRows then makes room for the wrapped lines.
    const labelWidth = Math.round(Math.min(180, Math.max(110, target.clientWidth * 0.4)));
    const chart = Highcharts.chart(target, Highcharts.merge(chartOptions(card, horizontal ? barChartHeight(BAR_ROW, points.length) : 250), {
      chart: { type, spacing: [6, 42, 5, 3] },
      xAxis: {
        categories: points.map(({ name }) => name),
        lineWidth: horizontal ? 0 : 1,
        tickLength: 0,
        labels: { style: horizontal ? { fontSize: "12px", width: `${labelWidth}px`, textOverflow: "none" } : { fontSize: "12px" } }
      },
      yAxis: { min: 0, softMax: maximum, visible: !horizontal, title: { text: null } },
      plotOptions: {
        series: { pointWidth: horizontal ? 14 : undefined, borderWidth: 0, borderRadius: 0, dataLabels: { enabled: true, crop: false, overflow: "allow", style: { color: siteStyle("--on-background"), fontWeight: "normal", textOutline: "none" } } },
        line: { marker: { radius: 4, lineWidth: 2, lineColor: colors[0], fillColor: siteStyle("--surface") } }
      },
      series: [{
        name: "Entries",
        color: colors[0],
        data: points.map(({ name, y }) => ({ y, color: ["Other", "Not specified"].includes(name) ? siteStyle("--on-background-secondary") : colors[0] }))
      }]
    }));
    card.instances.push(chart);
    return chart;
  }

  function barChartHeight(row, count) {
    return Math.max(90, row * count + 14);
  }

  // Give every bar chart in a card the same row height, tall enough for its longest wrapped label.
  function fitBarRows(barCharts) {
    const labels = barCharts.flatMap((chart) => Object.values(chart.xAxis[0].ticks).map((tick) => tick.label));
    const tallest = Math.max(0, ...labels.map((label) => label?.getBBox().height ?? 0));
    const row = Math.max(BAR_ROW, Math.ceil(tallest) + 8);
    if (row === BAR_ROW) return;
    for (const chart of barCharts) chart.setSize(null, barChartHeight(row, chart.xAxis[0].categories.length), false);
  }

  function drawDonut(card, points, total) {
    const target = create("div", "");
    card.plot.append(target);
    card.instances.push(Highcharts.chart(target, Highcharts.merge(chartOptions(card, 209), {
      chart: {
        type: "pie",
        events: {
          render() {
            if (!this.series.length) return;
            const [left, top] = this.series[0].center;
            this.totalLabel ??= this.renderer.text("", 0, 0).css({ fontSize: "23px", fontWeight: "700", color: colors[0] }).add();
            this.totalLabel.attr({ text: number.format(total) });
            const x = this.plotLeft + left;
            const y = this.plotTop + top;
            this.totalLabel.attr({ x: x - this.totalLabel.getBBox().width / 2, y: y + 2 });
            this.countLabel ??= this.renderer.text("entries", 0, 0).css({ fontSize: "11px", color: siteStyle("--on-background") }).add();
            this.countLabel.attr({ x: x - this.countLabel.getBBox().width / 2, y: y + 17 });
          }
        }
      },
      colors,
      legend: { enabled: true, layout: "vertical", align: "right", verticalAlign: "middle", labelFormat: "{name}  {y} · {percentage:.1f}%" },
      plotOptions: { pie: { innerSize: "68%", showInLegend: true, borderWidth: 2, borderColor: siteStyle("--surface"), dataLabels: { enabled: false } } },
      responsive: { rules: [{ condition: { maxWidth: 420 }, chartOptions: { chart: { height: 340 }, legend: { align: "center", verticalAlign: "bottom" } } }] },
      series: [{ name: "Entries", data: points }]
    })));
  }

  // The map follows the Registry map: Leaflet on the UN Clear Map basemap. Country areas (for the colours)
  // and border lines come from the same UN service each time. The UN publishes them as separate layers:
  // the areas are drawn without outlines and the UN's border lines go on top, in the UN's style per border type.
  const mapViews = ["Coloured countries", "Dots sized by count", "Registry dots"];
  const UN_TILES = "https://pro-ags1.dfs.un.org/arcgis/rest/services/basemaps/clearmap_webtopo_nolabel_cvw/MapServer/tile/{z}/{y}/{x}";
  const UN_COUNTRY_AREAS = "https://pro-ags1.dfs.un.org/arcgis/rest/services/ClearMap_WebTopo/MapServer/109/query?where=1%3D1&outFields=iso3cd,romnam&returnGeometry=true&maxAllowableOffset=0.02&geometryPrecision=3&outSR=4326&f=geojson";
  // Global Boundaries L04, the detail level of the country areas. Types 1–4 are the lines the UN draws.
  const UN_BORDERS = "https://pro-ags1.dfs.un.org/arcgis/rest/services/ClearMap_WebTopo/MapServer/92/query?where=bdytyp+IN+%281%2C2%2C3%2C4%29&outFields=bdytyp&returnGeometry=true&maxAllowableOffset=0.02&geometryPrecision=3&outSR=4326&f=geojson";
  // The UN's line style per border type (layer 92 renderer): 1 international boundary, 2 special boundary line,
  // 3 armistice or international administrative line (dashed), 4 other line of separation: the Line of Control
  // in Jammu and Kashmir, dotted as FAO's map disclaimers describe it.
  const unBorderStyle = {
    1: { weight: .8 },
    2: { weight: 1 },
    3: { weight: 1, dashArray: "4 3" },
    4: { weight: 1.6, dashArray: "1 3", lineCap: "round" }
  };
  // As on FAO Data Lab dashboards, each map links to the map disclaimers instead of repeating them.
  // They are kept once, in a collapsed section at the bottom of the page.
  function openMapDisclaimers(event) {
    // The shared data notes (shared/data-notes.js) hold the FAO Disclaimers section.
    const panel = document.getElementById("data-notes-disclaimers");
    const section = panel?.closest(".accordion-item");
    if (!panel || !section) return;
    event.preventDefault();
    window.bootstrap?.Collapse.getOrCreateInstance(panel, { toggle: false }).show();
    // Land below the sticky site header and filter bar.
    const offset = (appHeader?.offsetHeight ?? 0) + filterBar.offsetHeight + 16;
    window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY - offset, behavior: "smooth" });
    section.querySelector(".accordion-button")?.focus({ preventScroll: true });
  }
  // Registry names that differ from the UN layer's names.
  const unCodes = {
    "united kingdom of great britain and northern ireland": "GBR",
    "venezuela bolivarian republic of": "VEN",
    "palestine": "PSE",
    "taiwan province of china": "TWN",
    "china, hong kong sar": "HKG",
    "china, macao sar": "MAC"
  };
  // The Registry map's own name matching (captured chunk 286).
  const registryAliases = { brunei: "Brunei Darussalam", czechia: "Czech Republic", iran: "Iran  (Islamic Republic of)", laos: "Lao People's Democratic Republic", moldova: "Moldova, Republic of", "north korea": "Dem People's Rep of Korea", "north macedonia": "The former Yugoslav Republic of Macedonia", russia: "Russian Federation", "south korea": "Republic of Korea", syria: "Syrian Arab Republic", tanzania: "United Republic of Tanzania", turkey: "Turkey", turkiye: "Turkey", uk: "U.K. of Great Britain and Northern Ireland", "united kingdom": "U.K. of Great Britain and Northern Ireland", usa: "United States of America", "united states": "United States of America", vietnam: "Viet Nam" };
  const normalizeName = (name) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[()]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
  let leafletReady;
  let countryAreas;
  let countryBorders;
  let registryPoints;

  function loadLeaflet() {
    leafletReady ??= new Promise((resolve, reject) => {
      const style = create("link", "");
      style.rel = "stylesheet";
      style.href = "/analytics/vendor/leaflet/leaflet.css";
      const script = create("script", "");
      script.src = "/analytics/vendor/leaflet/leaflet.js";
      script.onload = () => resolve(window.L);
      script.onerror = () => {
        leafletReady = undefined;
        reject(new Error("Leaflet could not be loaded"));
      };
      document.head.append(style, script);
    });
    return leafletReady;
  }

  function loadCountryAreas() {
    countryAreas ??= requestJson(UN_COUNTRY_AREAS).then((data) => {
      if (!data.features?.length) throw new Error("UN country areas are empty");
      return data;
    }).catch((error) => {
      countryAreas = undefined;
      throw error;
    });
    return countryAreas;
  }

  function loadCountryBorders() {
    countryBorders ??= requestJson(UN_BORDERS).then((data) => {
      if (!data.features?.length) throw new Error("UN borders are empty");
      return data;
    }).catch((error) => {
      countryBorders = undefined;
      throw error;
    });
    return countryBorders;
  }

  // The Registry's dot positions, from the captured Registry map chunk.
  function loadRegistryPoints() {
    registryPoints ??= registryModule.e(286).then(() => registryModule(4338)).catch((error) => {
      registryPoints = undefined;
      throw error;
    });
    return registryPoints;
  }

  function registryPoint(table, name) {
    const key = normalizeName(name);
    const alias = registryAliases[key] ?? Object.keys(table).find((entry) => normalizeName(entry) === key);
    return alias && table[alias];
  }

  function shadeScale(points) {
    // The lowest shade must stand apart from the sea and from countries with no entries.
    const max = Math.max(100, ...points.map(({ y }) => y));
    const low = Highcharts.color("#a7bdd3");
    return { max, color: (value) => low.tweenTo(Highcharts.color("#22445e"), Math.min(1, Math.max(0, (value - 1) / (max - 1)))) };
  }

  function tooltipContent(name, y) {
    const content = create("span", "", `${name}: `);
    content.append(create("b", "", number.format(y)), ` ${y === 1 ? "entry" : "entries"}`);
    return content;
  }

  function mapLegend(L, scale) {
    const legend = L.control({ position: "bottomleft" });
    legend.onAdd = () => {
      const box = create("div", "analytics-map-legend");
      box.setAttribute("aria-hidden", "true");
      const bar = create("span", "analytics-map-legend__bar");
      bar.style.background = `linear-gradient(90deg, ${scale.color(1)}, ${scale.color(scale.max)})`;
      const labels = create("span", "analytics-map-legend__labels");
      labels.append(create("span", "", "1"), create("span", "", number.format(scale.max)));
      box.append(create("span", "analytics-map-legend__title", "Entries"), bar, labels);
      return box;
    };
    return legend;
  }

  async function drawMap(card, points) {
    const draw = card.draw;
    const wrapper = create("div", "analytics-map mb-2");
    const target = create("div", "agrid-leaflet-container");
    const expand = create("button", "btn btn-secondary btn-icon btn-round");
    expand.type = "button";
    expand.setAttribute("aria-label", "Full-screen map");
    const icon = create("i", "bi bi-arrows-fullscreen");
    icon.setAttribute("aria-hidden", "true");
    expand.append(icon);
    wrapper.append(target, expand);
    const notes = create("p", "analytics-map-notes mb-0");
    const disclaimers = create("a", "", "FAO Disclaimers");
    disclaimers.href = "#data-notes-disclaimers";
    disclaimers.addEventListener("click", openMapDisclaimers);
    notes.append(disclaimers);
    const status = create("p", "mb-0 text-muted", "Loading map…");
    card.plot.append(status);

    let L;
    let layerData;
    let borders;
    try {
      [L, layerData, borders] = await Promise.all([
        loadLeaflet(),
        card.view === "Coloured countries" ? loadCountryAreas() : loadRegistryPoints(),
        card.view === "Coloured countries" ? loadCountryBorders() : null
      ]);
    } catch (error) {
      if (draw !== card.draw) return;
      console.error(error);
      status.textContent = "The map could not be loaded. The table shows the same figures.";
      drawTable(card, points, points.reduce((sum, { y }) => sum + y, 0));
      return;
    }
    if (draw !== card.draw) return;
    status.replaceWith(wrapper, notes);

    const sizeMap = () => {
      target.style.height = `${document.fullscreenElement === wrapper ? window.innerHeight - 24 : Math.min(650, Math.max(325, wrapper.clientWidth * 0.61))}px`;
      map.invalidateSize();
    };
    const map = L.map(target, { attributionControl: true, zoomControl: false, scrollWheelZoom: false, minZoom: 2, maxZoom: 7 });
    L.tileLayer(UN_TILES, { maxZoom: 7, minZoom: 2, opacity: .8, crossOrigin: "anonymous" }).addTo(map);
    map.attributionControl.setPrefix("Leaflet");
    L.control.zoom({ position: "topright" }).addTo(map);
    card.leaflet = map;
    sizeMap();
    map.fitBounds(L.latLngBounds([35, -14], [67, 91]), { animate: false });

    const selected = new Set(selectedFilters.country ?? []);
    const toggle = (name) => filterControl.toggle?.("country", name);
    const surface = siteStyle("--surface");
    const primary = siteStyle("--primary");
    const orange = siteStyle("--agrid-accent-orange");

    if (card.view === "Coloured countries") {
      const scale = shadeScale(points);
      const names = new Map(layerData.features.map(({ properties }) => [normalizeName(properties.romnam), properties.iso3cd]));
      const byCode = new Map();
      for (const point of points) {
        const key = normalizeName(point.name);
        const code = unCodes[key] ?? names.get(key);
        if (code) byCode.set(code, point);
      }
      L.geoJSON(layerData, {
        filter: ({ properties }) => byCode.has(properties.iso3cd),
        style: ({ properties }) => ({ stroke: false, fillColor: scale.color(byCode.get(properties.iso3cd).y), fillOpacity: 1 }),
        onEachFeature: ({ properties }, layer) => {
          const { name, y } = byCode.get(properties.iso3cd);
          layer.bindTooltip(tooltipContent(name, y), { sticky: true });
          layer.on("click", () => toggle(name));
        }
      }).addTo(map);
      // The colours hide the basemap's borders, so the UN border lines are drawn again on top.
      L.geoJSON(borders, {
        interactive: false,
        style: ({ properties }) => ({ color: "rgb(115, 124, 128)", lineCap: "butt", lineJoin: "round", ...unBorderStyle[properties.bdytyp] })
      }).addTo(map);
      mapLegend(L, scale).addTo(map);
      card.mapLegend = scale;
    } else {
      const max = Math.max(...points.map(({ y }) => y));
      const sized = card.view === "Dots sized by count";
      const dots = points
        .map((point) => ({ ...point, at: registryPoint(layerData, point.name), selected: selected.has(point.name) }))
        .filter(({ at }) => at)
        .sort((a, b) => b.y - a.y);
      for (const { name, y, at, selected: isSelected } of dots) {
        // Registry dots: blue with a white outline, larger and orange when the country is selected.
        const radius = sized ? 4 + 16 * Math.sqrt(y / max) : isSelected ? 8 : 6;
        L.circleMarker(at, {
          color: isSelected ? orange : surface,
          fillColor: isSelected ? orange : primary,
          fillOpacity: sized ? .85 : 1,
          radius,
          weight: isSelected ? 3 : sized ? 1 : 2
        }).bindTooltip(tooltipContent(name, y), { direction: "top", offset: [0, -2] })
          .on("click", () => toggle(name))
          .addTo(map);
      }
      card.mapLegend = null;
    }

    const resize = new ResizeObserver(sizeMap);
    resize.observe(wrapper);
    card.resize = resize;
    expand.hidden = !wrapper.requestFullscreen;
    expand.addEventListener("click", async () => {
      if (document.fullscreenElement === wrapper) await document.exitFullscreen();
      else await wrapper.requestFullscreen();
    });
  }

  function saveDownload(name, blob) {
    const url = URL.createObjectURL(blob);
    const anchor = create("a", "");
    anchor.href = url;
    anchor.download = name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function reportDownload(card, message, error = false) {
    const status = card.root.querySelector("[data-download-status]");
    status.classList.toggle("visually-hidden", !error);
    status.hidden = false;
    status.textContent = message;
  }

  function downloadCsv(card) {
    const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
    const rows = [[card.config.label, "Entries"], ...card.points.map(({ name, y }) => [name, y])];
    const csv = rows.map((row) => row.map(quote).join(",")).join("\r\n");
    saveDownload(`observatory-${card.config.key}.csv`, new Blob([csv], { type: "text/csv;charset=utf-8" }));
    reportDownload(card, "CSV download started.");
  }

  async function drawChartImage(context, chart, plotBounds) {
    const svg = chart.container.querySelector("svg.highcharts-root");
    const imageBounds = svg.getBoundingClientRect();
    const copy = svg.cloneNode(true);
    copy.style.fontFamily = getComputedStyle(svg).fontFamily;
    copy.setAttribute("width", imageBounds.width);
    copy.setAttribute("height", imageBounds.height);
    for (const control of copy.querySelectorAll(".highcharts-map-navigation, .highcharts-tooltip")) {
      control.remove();
    }
    const markup = new XMLSerializer().serializeToString(copy)
      .replace(/url\(["']?[^#)]+#([^)"']+)["']?\)/g, "url(#$1)");
    const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml;charset=utf-8" }));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      context.drawImage(image, imageBounds.left - plotBounds.left, imageBounds.top - plotBounds.top);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // Leaflet draws the basemap as tile images and the data as SVG, so the image is assembled from both.
  async function drawLeafletImage(context, card, plotBounds) {
    const container = card.leaflet.getContainer();
    const area = container.getBoundingClientRect();
    const place = (rect) => [rect.left - plotBounds.left, rect.top - plotBounds.top, rect.width, rect.height];
    context.save();
    context.beginPath();
    context.rect(...place(area));
    context.clip();
    context.fillStyle = getComputedStyle(container).backgroundColor;
    context.fillRect(...place(area));
    for (const tile of container.querySelectorAll(".leaflet-tile-pane img.leaflet-tile-loaded")) {
      context.globalAlpha = Number(getComputedStyle(tile.closest(".leaflet-layer")).opacity);
      context.drawImage(tile, ...place(tile.getBoundingClientRect()));
    }
    context.globalAlpha = 1;
    const svg = container.querySelector(".leaflet-overlay-pane svg");
    if (svg) {
      const rect = svg.getBoundingClientRect();
      const copy = svg.cloneNode(true);
      copy.setAttribute("width", rect.width);
      copy.setAttribute("height", rect.height);
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml;charset=utf-8" }));
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        context.drawImage(image, ...place(rect));
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    const legend = container.querySelector(".analytics-map-legend");
    if (legend && card.mapLegend) {
      const style = getComputedStyle(legend);
      context.fillStyle = style.backgroundColor;
      context.fillRect(...place(legend.getBoundingClientRect()));
      const bar = place(legend.querySelector(".analytics-map-legend__bar").getBoundingClientRect());
      const gradient = context.createLinearGradient(bar[0], 0, bar[0] + bar[2], 0);
      gradient.addColorStop(0, card.mapLegend.color(1));
      gradient.addColorStop(1, card.mapLegend.color(card.mapLegend.max));
      context.fillStyle = gradient;
      context.fillRect(...bar);
      context.fillStyle = style.color;
      context.font = `${style.fontSize} ${style.fontFamily}`;
      for (const text of legend.querySelectorAll(".analytics-map-legend__title, .analytics-map-legend__labels span")) {
        const [x, y, , h] = place(text.getBoundingClientRect());
        context.fillText(text.textContent, x, y + h / 2);
      }
    }
    const attribution = container.querySelector(".leaflet-control-attribution");
    if (attribution) {
      const style = getComputedStyle(attribution);
      const [x, y, w, h] = place(attribution.getBoundingClientRect());
      context.fillStyle = style.backgroundColor;
      context.fillRect(x, y, w, h);
      context.fillStyle = style.color;
      context.font = `${style.fontSize} ${style.fontFamily}`;
      context.fillText(attribution.textContent.trim(), x + parseFloat(style.paddingLeft), y + h / 2);
    }
    context.restore();
  }

  function drawTableImage(context, table, bounds) {
    for (const cell of table.querySelectorAll("th, td")) {
      const rect = cell.getBoundingClientRect();
      const left = rect.left - bounds.left;
      const top = rect.top - bounds.top;
      const style = getComputedStyle(cell);
      const inset = parseFloat(style.paddingLeft);
      context.fillStyle = style.color;
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      context.fillText(cell.textContent.trim(), left + inset, top + rect.height / 2, rect.width - 2 * inset);
      context.fillStyle = style.borderBottomColor;
      context.fillRect(left, top + rect.height - 1, rect.width, 1);
      const bar = cell.querySelector(".progress-bar");
      if (bar) {
        const track = bar.getBoundingClientRect();
        context.fillStyle = getComputedStyle(bar).backgroundColor;
        context.fillRect(track.left - bounds.left, track.top - bounds.top, track.width, track.height);
      }
    }
  }

  async function downloadImage(card, extension) {
    const format = extension.toUpperCase();
    reportDownload(card, `Preparing ${format}…`);
    const table = card.plot.querySelector("table");
    const bounds = (table ?? card.plot).getBoundingClientRect();
    const width = Math.ceil(bounds.width);
    const height = Math.ceil(bounds.height);
    const scale = Math.min(2, Math.sqrt(16_000_000 / (width * height)));
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const type = `image/${extension}`;

    try {
      const context = canvas.getContext("2d");
      context.scale(scale, scale);
      context.fillStyle = siteStyle("--surface");
      context.fillRect(0, 0, width, height);
      context.textBaseline = "middle";
      if (table) {
        drawTableImage(context, table, bounds);
      } else if (card.leaflet) {
        await drawLeafletImage(context, card, bounds);
      } else {
        await Promise.all(card.instances.map((chart) => drawChartImage(context, chart, bounds)));
      }
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.92));
      if (!blob?.size || blob.type !== type) throw new Error("Image encoding failed");
      saveDownload(`observatory-${card.config.key}.${extension}`, blob);
      reportDownload(card, `${format} download started.`);
    } catch (error) {
      reportDownload(card, `The ${format} image could not be downloaded.`, true);
      console.error(error);
    }
  }

  function render(card, matching) {
    card.resize?.disconnect();
    card.instances.forEach((chart) => chart.destroy());
    card.instances = [];
    card.leaflet?.remove();
    card.leaflet = null;
    card.draw = (card.draw ?? 0) + 1;
    card.plot.replaceChildren();

    const points = aggregate(card.config, matching);
    card.points = displayedPoints(card, points);
    if (!card.points.length) {
      card.plot.append(create("p", "mb-0 text-muted", "No data for the selected filters."));
    } else if (card.view === "Table") {
      drawTable(card, card.points, matching.length);
    } else if (mapViews.includes(card.view)) {
      drawMap(card, card.points);
    } else if (card.view === "Donut") {
      drawDonut(card, card.points, matching.length);
    } else if (card.config.split && card.points.length > 8 && card.view === "Bar") {
      const row = create("div", "row g-3");
      card.plot.append(row);
      const midpoint = Math.ceil(card.points.length / 2);
      const maximum = Math.max(...card.points.map(({ y }) => y));
      const columns = [card.points.slice(0, midpoint), card.points.slice(midpoint)].map((group) => {
        const col = create("div", "col-12 col-md-6");
        row.append(col);
        return drawBars(card, group, col, maximum);
      });
      fitBarRows(columns);
    } else {
      const chart = drawBars(card, card.points, card.plot);
      if (chart.inverted) fitBarRows([chart]);
    }
    card.controls.render(h(ChartControls, { card }));
  }

  function update() {
    const matching = filteredRecords();
    const countries = new Set(matching.flatMap((record) => record.country_or_territory ?? []));
    results.replaceChildren(
      "Showing ", create("strong", "text-color-primary", number.format(matching.length)),
      matching.length === 1 ? " initiative in " : " initiatives in ",
      create("strong", "text-color-primary", number.format(countries.size)),
      countries.size === 1 ? " country or territory" : " countries or territories"
    );
    for (const card of cards) {
      card.root.hidden = !shown.has(card.config.key);
      if (!card.root.hidden) render(card, matching);
    }
  }

  function mountCharts() {
    const parent = page.querySelector("#analytics-charts");
    createRoot(page.querySelector("#analytics-dimensions")).render(h(ChartDimensions));
    for (const config of charts) {
      const root = page.querySelector("#analytics-card").content.firstElementChild.cloneNode(true);
      if (config.wide) root.classList.replace("col-lg-6", "col-lg-12");
      const plot = root.querySelector("[data-plot]");
      const heading = root.querySelector("h2");
      heading.id = `analytics-${config.key}`;
      heading.append(config.key === "year" ? "Number of " : "Entries grouped by ", create("strong", "", config.label));
      heading.closest("section").setAttribute("aria-labelledby", heading.id);
      root.querySelector("[data-taxonomy]").setAttribute("aria-label", `View taxonomy for ${config.label}`);
      const description = config.scoped ? "Applicable to solutions and good practices only." : config.description ?? config.note;
      if (description) {
        const paragraph = root.querySelector("[data-description]");
        paragraph.textContent = description;
        paragraph.hidden = false;
      }
      const card = {
        root, config, plot, title: heading.textContent, view: config.view ?? "Bar",
        top: config.top, instances: [], points: [], controls: createRoot(root.querySelector("[data-actions]"))
      };
      const citation = root.querySelector("[data-citation]");
      citation.addEventListener("click", async () => {
        const url = new URL(location.pathname, "https://agritechobservatory.review.fao.org");
        url.hash = heading.id;
        try {
          await navigator.clipboard.writeText(`FAO AgriTech Observatory. ${card.title}. AgriTech Observatory registry. ${url}`);
          citation.textContent = "Citation copied";
        } catch {
          citation.textContent = "Could not copy citation";
        }
        window.setTimeout(() => { citation.textContent = "Copy citation"; }, 2000);
      });
      cards.push(card);
      parent.append(root);
    }
  }

  async function requestJson(url, options) {
    const response = await fetch(url, options);
    if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
    return response.json();
  }

  async function load() {
    retry.hidden = true;
    results.textContent = "Loading Observatory data…";
    try {
      const [data, options] = await Promise.all([
        requestJson("/api/v1/projects/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ export: true, numberItems: 12, page: 1, locale: "en" })
        }),
        requestJson("/api/v1/projects/filters").catch(() => ({}))
      ]);
      records = data.data;
      renderFilters(options.filters ?? {});
      if (!cards.length) mountCharts();
      update();
    } catch (error) {
      results.textContent = "Could not load Observatory analytics.";
      retry.hidden = false;
      console.error(error);
    }
  }

  createRoot(page.querySelector("#analytics-observatory-actions")).render(h(ObservatoryActions));
  createRoot(page.querySelector("#analytics-scroll-to-top")).render(h(ScrollToTop));
  retry.addEventListener("click", load);
  load();
})();
