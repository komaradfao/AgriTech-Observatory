// Registry and initiative pages: the Analytics teaser shows two of the Analytics charts, Entries grouped by Type (donut) and
// Number of Entries by year (line), drawn as on the Analytics page (analytics.js). The captured teaser's own
// two charts stay in the page but are hidden, and these cards take their place.
(() => {
  const colors = ["#30649c", "#bdd2a6", "#678db5", "#22445e", "#79a64f", "#a7bdd3"];
  const grouped = new Intl.NumberFormat("en");
  const number = (value) => grouped.format(value).replace(/,/g, "\u00a0");
  const labelSort = new Intl.Collator("en", { numeric: true });
  const charts = [
    { key: "type", heading: ["Entries grouped by ", "Type"], label: "Type", view: "Donut" },
    {
      key: "year", heading: ["Number of ", "Entries by year"], label: "Entries by year", view: "Line",
      note: "Uses the first year in the Registry’s implementation timeframe. Entries with no year are excluded."
    }
  ];
  let row;
  let drawn;

  function create(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function loadOnce(tag, attributes) {
    const selector = tag === "link" ? `link[href="${attributes.href}"]` : `script[src="${attributes.src}"]`;
    const existing = document.querySelector(selector);
    if (existing) return existing.ready ?? Promise.resolve();
    const node = Object.assign(document.createElement(tag), attributes);
    node.ready = new Promise((resolve, reject) => {
      node.onload = resolve;
      node.onerror = reject;
    });
    document.head.append(node);
    return node.ready;
  }

  function aggregate(key, records) {
    const counts = new Map();
    for (const record of records) {
      let labels;
      if (key === "year") {
        const year = record.implemented_since?.match(/\b(?:19|20)\d{2}\b/)?.[0];
        labels = year ? [Number(year) <= 2014 ? "≤2014" : year] : [];
      } else {
        labels = [record.type || "Not specified"];
      }
      for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    const points = [...counts].map(([name, y]) => ({ name, y }));
    return key === "year"
      ? points.sort((a, b) => labelSort.compare(a.name.replace("≤", ""), b.name.replace("≤", "")))
      : points.sort((a, b) => b.y - a.y || labelSort.compare(a.name, b.name));
  }

  function card(config) {
    const column = create("div", "col-12 col-xl-6");
    const section = create("section", "analytics-card border rounded bg-white p-3 h-100");
    const caption = create("p", "analytics-caption text-uppercase text-muted fw-bold mb-0", "Analytics dimension");
    const title = create("div", "d-flex align-items-center gap-2");
    const heading = create("h3", "h5 fw-normal text-color-primary mb-0");
    heading.id = `registry-analytics-${config.key}`;
    heading.append(config.heading[0], create("strong", "", config.heading[1]));
    const taxonomy = create("a", "btn btn-link p-0");
    taxonomy.href = "/en/taxonomy";
    taxonomy.setAttribute("aria-label", `View taxonomy for ${config.label}`);
    taxonomy.append(create("i", "bi bi-info-circle"));
    taxonomy.firstChild.setAttribute("aria-hidden", "true");
    title.append(heading, taxonomy);
    section.setAttribute("aria-labelledby", heading.id);
    section.append(caption, title);
    if (config.note) section.append(create("p", "mb-0", config.note));
    const plot = create("div", "analytics-plot");
    const source = create("div", "analytics-source text-muted d-flex flex-wrap gap-2 align-items-center border-top pt-2");
    source.append(create("span", "", "Source: AgriTech Observatory registry"));
    section.append(plot, source);
    column.append(section);
    return { column, plot, title: heading.textContent };
  }

  function chartOptions(title, height) {
    const style = (token) => getComputedStyle(document.body).getPropertyValue(token).trim();
    return {
      chart: { height, backgroundColor: "transparent", animation: false, style: { fontFamily: "inherit" } },
      title: { text: undefined },
      credits: { enabled: false },
      legend: { enabled: false, itemStyle: { color: style("--on-background") } },
      xAxis: { labels: { style: { color: style("--on-background") } } },
      yAxis: { labels: { style: { color: style("--on-background") } }, gridLineColor: style("--line") },
      accessibility: { description: title },
      plotOptions: { series: { animation: false } },
      tooltip: {
        valueSuffix: " entries",
        backgroundColor: style("--surface"),
        borderColor: style("--border"),
        style: { color: style("--on-background") }
      }
    };
  }

  function drawDonut(target, title, points, total) {
    const surface = getComputedStyle(document.body).getPropertyValue("--surface").trim();
    const text = getComputedStyle(document.body).getPropertyValue("--on-background").trim();
    Highcharts.chart(target, Highcharts.merge(chartOptions(title, 209), {
      chart: {
        type: "pie",
        events: {
          render() {
            if (!this.series.length) return;
            const [left, top] = this.series[0].center;
            this.totalLabel ??= this.renderer.text("", 0, 0).css({ fontSize: "23px", fontWeight: "700", color: colors[0] }).add();
            this.totalLabel.attr({ text: number(total) });
            const x = this.plotLeft + left;
            const y = this.plotTop + top;
            this.totalLabel.attr({ x: x - this.totalLabel.getBBox().width / 2, y: y + 2 });
            this.countLabel ??= this.renderer.text("entries", 0, 0).css({ fontSize: "11px", color: text }).add();
            this.countLabel.attr({ x: x - this.countLabel.getBBox().width / 2, y: y + 17 });
          }
        }
      },
      colors,
      legend: { enabled: true, layout: "vertical", align: "right", verticalAlign: "middle", labelFormat: "{name}  {y} · {percentage:.1f}%" },
      plotOptions: { pie: { innerSize: "68%", showInLegend: true, borderWidth: 2, borderColor: surface, dataLabels: { enabled: false } } },
      responsive: { rules: [{ condition: { maxWidth: 420 }, chartOptions: { chart: { height: 340 }, legend: { align: "center", verticalAlign: "bottom" } } }] },
      series: [{ name: "Entries", data: points }]
    }));
  }

  function drawLine(target, title, points) {
    const style = (token) => getComputedStyle(document.body).getPropertyValue(token).trim();
    Highcharts.chart(target, Highcharts.merge(chartOptions(title, 250), {
      chart: { type: "line", spacing: [6, 42, 5, 3] },
      xAxis: { categories: points.map(({ name }) => name), lineWidth: 1, tickLength: 0, labels: { style: { fontSize: "12px" } } },
      yAxis: { min: 0, title: { text: null } },
      plotOptions: {
        series: { borderWidth: 0, dataLabels: { enabled: true, crop: false, overflow: "allow", style: { color: style("--on-background"), fontWeight: "normal", textOutline: "none" } } },
        line: { marker: { radius: 4, lineWidth: 2, lineColor: colors[0], fillColor: style("--surface") } }
      },
      series: [{ name: "Entries", color: colors[0], data: points.map(({ y }) => y) }]
    }));
  }

  // Highcharts, the Analytics card styles and the Registry data start loading as soon as the script runs.
  let ready;
  function prepare() {
    loadOnce("link", { rel: "stylesheet", href: "/analytics/analytics.css" });
    ready ??= Promise.all([
      loadOnce("script", { src: "/analytics/vendor/highmaps.js" }),
      fetch("/api/v1/projects/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ export: true, numberItems: 12, page: 1, locale: "en" })
      }).then((response) => {
        if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
        return response.json();
      })
    ]).then(([, data]) => data.data);
    return ready;
  }

  // The cards go in straight away, each keeping its chart's height while the data loads.
  async function draw() {
    row = create("div", "row g-4");
    row.id = "registry-analytics";
    const cards = charts.map((config) => ({ config, ...card(config) }));
    for (const { config, plot } of cards) {
      plot.style.minHeight = config.view === "Donut" ? "209px" : "250px";
      plot.append(create("p", "mb-0 text-muted", "Loading chart…"));
    }
    row.append(...cards.map(({ column }) => column));
    place();
    let records;
    try {
      records = await prepare();
    } catch (error) {
      for (const { plot } of cards) plot.replaceChildren(create("p", "mb-0 text-muted", "The chart could not be loaded."));
      throw error;
    }
    Highcharts.setOptions({ lang: { thousandsSep: "\u00a0", decimalPoint: "." } });
    for (const { config, plot, title } of cards) {
      const target = create("div", "");
      plot.replaceChildren(target);
      plot.style.minHeight = "";
      const points = aggregate(config.key, records);
      if (config.view === "Donut") drawDonut(target, title, points, records.length);
      else drawLine(target, title, points);
    }
  }

  // The captured teaser: the section whose "Explore all analytics" link goes to Analytics (on initiative pages it
  // follows <main>). Its chart row is hidden and ours follows it.
  function findTeaser() {
    for (const link of document.querySelectorAll('a[href$="/analytics"]')) {
      const teaser = link.closest("section")?.querySelector(".row.g-4:not(#registry-analytics)");
      if (teaser) return teaser;
    }
    return null;
  }

  // Registry by address; initiative pages by their breadcrumb back to the Registry.
  function isTeaserPage() {
    return /\/registry\/?$/.test(location.pathname)
      || !!document.querySelector('main header nav[aria-label="Breadcrumb"] a[href$="/registry"]');
  }

  function place() {
    const teaser = findTeaser();
    if (!teaser || !row) return;
    teaser.hidden = true;
    if (teaser.nextSibling !== row) teaser.after(row);
  }

  function update() {
    if (!isTeaserPage()) {
      row?.remove();
      return;
    }
    if (!findTeaser()) return;
    if (!drawn) {
      drawn = draw().catch((error) => console.error(error));
    }
    place();
  }

  if (isTeaserPage()) prepare().catch(() => {});

  let queued = false;
  window.addEventListener("load", () => {
    update();
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        update();
      });
    }).observe(document.body, { childList: true, subtree: true });
  });
})();
