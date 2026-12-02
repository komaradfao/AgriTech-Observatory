// Farmer lens survey charts, drawn like the Analytics cards (analytics/analytics.js): Highcharts donuts and bars,
// a Chart type menu, CSV/PNG/JPEG downloads and Copy citation. Each card's data table is the data source and
// the fallback when scripts do not run.
(() => {
  // FAOSTYLE numbers: non-breaking spaces between thousands and a decimal point.
  Highcharts.setOptions({ lang: { thousandsSep: "\u00a0", decimalPoint: "." } });
  const page = document.getElementById("farmer-lens");
  const siteStyle = (token) => getComputedStyle(page).getPropertyValue(token).trim();
  // Same palette as the Analytics charts.
  const colors = ["#30649c", "#bdd2a6", "#678db5", "#22445e", "#79a64f", "#a7bdd3"];
  const BAR_ROW = 28;
  const total = 800;

  function create(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // "43%" → 43; "<1%" keeps its label and is drawn as 0.5.
  function readPoints(table) {
    return [...table.tBodies[0].rows].map((row) => {
      const label = row.cells[1].textContent.trim();
      const value = label.startsWith("<") ? 0.5 : parseFloat(label);
      return { name: row.cells[0].textContent.trim(), y: value, label };
    });
  }

  function ChartDropdown({ id, title, label, children }) {
    return h(ObservatoryDropdown, null,
      h(ObservatoryDropdown.Toggle, { id, variant: "secondary", size: "sm", "aria-label": label }, title),
      h(ObservatoryDropdown.Menu, { className: "agrid-dropdown__menu", role: "menu", "aria-labelledby": id }, children)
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
    const views = [...(card.defaultView === "Donut" ? ["Donut"] : []), "Bar", "Table"];
    return h(ReactFragment, null,
      h(ChartDropdown, { id: `chart-type-${card.id}`, title: "Chart type", label: `Chart type for ${card.title}` },
        views.map((view) => choiceItem(view, card.view === view, () => {
          card.view = view;
          render(card);
        }))
      ),
      h(ChartDropdown, { id: `chart-download-${card.id}`, title: "Download", label: `Download ${card.title}` },
        [["CSV", () => downloadCsv(card)], ["PNG", () => downloadImage(card, "png")], ["JPEG", () => downloadImage(card, "jpeg")]]
          .map(([format, download]) => h(ObservatoryDropdown.Item, {
            key: format,
            as: "button",
            type: "button",
            role: "menuitem",
            className: "agrid-dropdown__option",
            onClick: download
          }, `Download ${format}`))
      )
    );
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
        pointFormat: "<b>{point.label}</b> of farmers",
        backgroundColor: siteStyle("--surface"),
        borderColor: siteStyle("--border"),
        style: { color: siteStyle("--on-background") }
      }
    };
  }

  function drawTable(card) {
    const container = create("div", "table-responsive");
    const table = create("table", "table table-sm align-middle mb-0");
    const caption = create("caption", "visually-hidden", card.title);
    table.append(caption);
    const header = table.createTHead().insertRow();
    for (const label of ["Answer", "Share of farmers", ""]) {
      const heading = create("th", "", label);
      heading.scope = "col";
      header.append(heading);
    }
    const max = Math.max(...card.points.map(({ y }) => y), 1);
    const body = table.createTBody();
    for (const { name, y, label } of card.points) {
      const row = body.insertRow();
      const cell = create("th", "fw-normal", name);
      cell.scope = "row";
      row.append(cell);
      row.insertCell().textContent = label;
      const track = create("div", "progress");
      track.setAttribute("aria-hidden", "true");
      const bar = create("div", "progress-bar");
      bar.style.width = `${100 * y / max}%`;
      track.append(bar);
      row.insertCell().append(track);
    }
    container.append(table);
    card.plot.append(container);
  }

  function drawBars(card) {
    const target = create("div", "");
    card.plot.append(target);
    const labelWidth = Math.round(Math.min(180, Math.max(110, target.clientWidth * 0.4)));
    const chart = Highcharts.chart(target, Highcharts.merge(chartOptions(card, Math.max(90, BAR_ROW * card.points.length + 14)), {
      chart: { type: "bar", spacing: [6, 42, 5, 3] },
      xAxis: {
        categories: card.points.map(({ name }) => name),
        lineWidth: 0,
        tickLength: 0,
        labels: { style: { fontSize: "12px", width: `${labelWidth}px`, textOverflow: "none" } }
      },
      yAxis: { min: 0, softMax: Math.max(...card.points.map(({ y }) => y)), visible: false, title: { text: null } },
      plotOptions: {
        series: {
          pointWidth: 14,
          borderWidth: 0,
          borderRadius: 0,
          dataLabels: { enabled: true, crop: false, overflow: "allow", format: "{point.label}", style: { color: siteStyle("--on-background"), fontWeight: "normal", textOutline: "none" } }
        }
      },
      series: [{ name: "Share of farmers", color: colors[0], data: card.points.map(({ y, label }) => ({ y, label })) }]
    }));
    card.instances.push(chart);
    // Give rows room for the longest wrapped label, as Analytics does.
    const tallest = Math.max(0, ...Object.values(chart.xAxis[0].ticks).map((tick) => tick.label?.getBBox().height ?? 0));
    const row = Math.max(BAR_ROW, Math.ceil(tallest) + 8);
    if (row > BAR_ROW) chart.setSize(null, Math.max(90, row * card.points.length + 14), false);
  }

  function drawDonut(card) {
    const target = create("div", "");
    card.plot.append(target);
    card.instances.push(Highcharts.chart(target, Highcharts.merge(chartOptions(card, 209), {
      chart: {
        type: "pie",
        events: {
          render() {
            if (!this.series.length) return;
            const [left, top] = this.series[0].center;
            this.totalLabel ??= this.renderer.text(String(total), 0, 0).css({ fontSize: "23px", fontWeight: "700", color: colors[0] }).add();
            const x = this.plotLeft + left;
            const y = this.plotTop + top;
            this.totalLabel.attr({ x: x - this.totalLabel.getBBox().width / 2, y: y + 2 });
            this.countLabel ??= this.renderer.text("farmers", 0, 0).css({ fontSize: "11px", color: siteStyle("--on-background") }).add();
            this.countLabel.attr({ x: x - this.countLabel.getBBox().width / 2, y: y + 17 });
          }
        }
      },
      colors,
      legend: { enabled: true, layout: "vertical", align: "right", verticalAlign: "middle", labelFormat: "{name}  {label}" },
      plotOptions: { pie: { innerSize: "68%", showInLegend: true, borderWidth: 2, borderColor: siteStyle("--surface"), dataLabels: { enabled: false } } },
      responsive: { rules: [{ condition: { maxWidth: 420 }, chartOptions: { chart: { height: 340 }, legend: { align: "center", verticalAlign: "bottom" } } }] },
      series: [{ name: "Share of farmers", data: card.points.map(({ name, y, label }) => ({ name, y, label })) }]
    })));
  }

  function render(card) {
    card.instances.forEach((chart) => chart.destroy());
    card.instances = [];
    card.plot.replaceChildren();
    if (card.view === "Table") drawTable(card);
    else if (card.view === "Donut") drawDonut(card);
    else drawBars(card);
    card.controls.render(h(ChartControls, { card }));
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
    card.status.classList.toggle("visually-hidden", !error);
    card.status.hidden = false;
    card.status.textContent = message;
  }

  function downloadCsv(card) {
    const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
    const rows = [["Answer", "Share of farmers"], ...card.points.map(({ name, label }) => [name, label])];
    saveDownload(`farmer-lens-albania-${card.id}.csv`, new Blob([rows.map((row) => row.map(quote).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    reportDownload(card, "CSV download started.");
  }

  async function drawChartImage(context, chart, plotBounds) {
    const svg = chart.container.querySelector("svg.highcharts-root");
    const imageBounds = svg.getBoundingClientRect();
    const copy = svg.cloneNode(true);
    copy.style.fontFamily = getComputedStyle(svg).fontFamily;
    copy.setAttribute("width", imageBounds.width);
    copy.setAttribute("height", imageBounds.height);
    copy.querySelectorAll(".highcharts-tooltip").forEach((tooltip) => tooltip.remove());
    const markup = new XMLSerializer().serializeToString(copy).replace(/url\(["']?[^#)]+#([^)"']+)["']?\)/g, "url(#$1)");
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
      if (table) drawTableImage(context, table, bounds);
      else await Promise.all(card.instances.map((chart) => drawChartImage(context, chart, bounds)));
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.92));
      if (!blob?.size || blob.type !== type) throw new Error("Image encoding failed");
      saveDownload(`farmer-lens-albania-${card.id}.${extension}`, blob);
      reportDownload(card, `${format} download started.`);
    } catch (error) {
      reportDownload(card, `The ${format} image could not be downloaded.`, true);
      console.error(error);
    }
  }

  const { Fragment: ReactFragment } = registryModule(2265);
  for (const root of page.querySelectorAll("[data-survey-chart]")) {
    const heading = root.querySelector("h4");
    const card = {
      root,
      id: heading.id.replace(/^chart-|-title$/g, ""),
      title: heading.textContent,
      view: root.dataset.view,
      defaultView: root.dataset.view,
      plot: root.querySelector("[data-plot]"),
      status: root.querySelector("[data-download-status]"),
      instances: [],
      controls: createRoot(root.querySelector("[data-actions]"))
    };
    card.points = readPoints(card.plot.querySelector("table"));
    const citation = root.querySelector("[data-citation]");
    citation.addEventListener("click", async () => {
      const url = new URL(location.pathname, "https://agritechobservatory.review.fao.org");
      url.hash = heading.id;
      try {
        await navigator.clipboard.writeText(`FAO AgriTech Observatory. ${card.title}. Farmer lens: Digital inclusion of farmers in Albania. ${url}`);
        citation.textContent = "Citation copied";
      } catch {
        citation.textContent = "Could not copy citation";
      }
      window.setTimeout(() => { citation.textContent = "Copy citation"; }, 2000);
    });
    // Charts in closed accordion sections are drawn when the section opens, so Highcharts can measure them.
    const panel = root.closest(".accordion-collapse");
    if (panel && !panel.classList.contains("show")) panel.addEventListener("shown.bs.collapse", () => render(card), { once: true });
    else render(card);
  }
})();
