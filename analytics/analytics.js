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
  const charts = [
    { key: "type", label: "Type", view: "Donut" },
    { key: "organization_type", label: "Organization type", view: "Table" },
    { key: "country_or_territory", label: "Countries and territories", view: "Map", wide: true, description: "Entries by the country or territory where they are applied. An entry can have several values." },
    { key: "year", label: "Entries by year", view: "Line", note: "Uses the first year in the Registry’s implementation timeframe. Entries with no year are excluded." },
    { key: "country_of_origin", label: "Country of origin", top: 15 },
    { key: "maturity", label: "Maturity", order: ["Early stages", "Market adoption", "Scale-up", "Discontinued", "Not specified"] },
    { key: "use_case", label: "Use case" },
    { key: "food_value_chain_stage", label: "Food value chain stage", scoped: true, order: ["Production", "Post-harvest handling and aggregation", "Processing", "Distribution", "Consumption"] },
    { key: "users", label: "Target" },
    { key: "business_model", label: "Business model", scoped: true },
    { key: "four_betters", label: "Four betters", order: ["Better production", "Better nutrition", "Better environment", "Better life"] },
    { key: "sdgs", label: "Sustainable Development Goals", wide: true, split: true, order: "sdg", description: "An entry can contribute to several Sustainable Development Goals." },
    { key: "theme", label: "Theme", wide: true, split: true, description: "An entry can have several themes." },
    { key: "technology", label: "Technology", wide: true, split: true, description: "An entry can use several technologies." }
  ];
  const results = page.querySelector("#analytics-results");
  const retry = page.querySelector("#analytics-retry");
  const filterBar = page.querySelector(".analytics-filter-bar");
  const filterContent = filterBar.firstElementChild;
  const appHeader = document.getElementById("observatory-application-header");
  const shown = new Set(charts.map(({ key }) => key));
  const cards = [];
  const number = new Intl.NumberFormat("en");
  const labelSort = new Intl.Collator("en", { numeric: true });
  const mapNames = { "Netherlands (Kingdom of the)": "Netherlands" };
  const colors = ["#30649c", "#79a64f", "#678db5", "#22445e", "#a7bdd3", "#bdd2a6"];
  let records = [];
  let selectedFilters = {};
  let filterRoot;
  let bounds;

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
      : ["Map", "Donut"].includes(config.view) ? [config.view] : [];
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
      plotOptions: { pie: { innerSize: "68%", showInLegend: true, dataLabels: { enabled: false } } },
      responsive: { rules: [{ condition: { maxWidth: 420 }, chartOptions: { chart: { height: 340 }, legend: { align: "center", verticalAlign: "bottom" } } }] },
      series: [{ name: "Entries", data: points }]
    })));
  }

  function drawMap(card, points) {
    const wrapper = create("div", "analytics-map mb-2");
    const target = create("div", "");
    const expand = create("button", "btn btn-secondary btn-icon btn-round");
    expand.type = "button";
    expand.setAttribute("aria-label", "Full-screen map");
    const icon = create("i", "bi bi-arrows-fullscreen");
    icon.setAttribute("aria-hidden", "true");
    expand.append(icon);
    wrapper.append(target, expand);
    const notes = create("p", "analytics-map-notes mb-0");
    const credit = create("a", "", "UN Geospatial");
    credit.href = "https://www.un.org/geospatial/en/mapsgeo/webservices";
    notes.append("Boundaries: ", credit, document.createTextNode(" · The boundaries and names shown and the designations used on this map do not imply official endorsement or acceptance by FAO. References to Kosovo should be understood in the context of United Nations Security Council resolution 1244 (1999)."));
    card.plot.append(wrapper, notes);
    const map = Highcharts.mapChart(target, Highcharts.merge(chartOptions(card, null), {
      chart: { backgroundColor: siteStyle("--primary-light") },
      mapView: { projection: { name: "WebMercator" }, fitToGeometry: { type: "MultiPoint", coordinates: [[-14, 35], [91, 67]] }, padding: 0 },
      legend: { enabled: true },
      colorAxis: { min: 1, max: Math.max(100, ...points.map(({ y }) => y)), minColor: siteStyle("--primary-light"), maxColor: colors[0] },
      mapNavigation: { enabled: true, enableMouseWheelZoom: false, buttonOptions: { align: "right", verticalAlign: "top", y: 40 } },
      plotOptions: { map: { borderColor: siteStyle("--border"), borderWidth: 0.6, nullColor: siteStyle("--surface") } },
      tooltip: { pointFormat: "{point.name}: <b>{point.value}</b> entries" },
      series: [{
        mapData: bounds,
        data: points.map(({ name, y }) => ({ name, nam_en: mapNames[name] ?? name, value: y })),
        joinBy: "nam_en",
        name: "Entries",
        nullInteraction: true
      }]
    }));
    card.instances.push(map);
    const sizeMap = () => map.setSize(null, document.fullscreenElement === wrapper ? window.innerHeight - 24 : Math.min(650, Math.max(325, wrapper.clientWidth * 0.61)), false);
    sizeMap();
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
    card.plot.replaceChildren();

    const points = aggregate(card.config, matching);
    card.points = displayedPoints(card, points);
    if (!card.points.length) {
      card.plot.append(create("p", "mb-0 text-muted", "No data for the selected filters."));
    } else if (card.view === "Table" || (card.view === "Map" && !bounds)) {
      drawTable(card, card.points, matching.length);
    } else if (card.view === "Map") {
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
      const [data, options, geometry] = await Promise.all([
        requestJson("/api/v1/projects/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ export: true, numberItems: 12, page: 1, locale: "en" })
        }),
        requestJson("/api/v1/projects/filters").catch(() => ({})),
        requestJson("/analytics/un-country-boundaries.geojson").catch(() => undefined)
      ]);
      records = data.data;
      bounds = geometry;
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
