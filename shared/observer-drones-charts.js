// FAOSTYLE numbers: non-breaking spaces between thousands and a decimal point.
Highcharts.setOptions({ lang: { thousandsSep: "\u00a0", decimalPoint: "." } });

// Counts from the article's three figures, in the order used by the design.
const observerCharts = [
  {
    id: "observer-origins",
    title: "Country of origin",
    units: "Number of initiatives",
    type: "bar",
    height: 405,
    points: [
      ["Türkiye", 8], ["Italy", 8], ["United States of America", 7],
      ["Russian Federation", 6], ["Armenia", 5], ["Bosnia and Herzegovina", 5],
      ["North Macedonia", 5], ["European Union", 5], ["Ukraine", 4],
      ["Greece", 3], ["Belarus", 3], ["Hungary", 3], ["Poland", 3],
      ["Cyprus", 3], ["France", 3], ["22 other countries (2 or fewer each)", 31]
    ]
  },
  {
    id: "observer-themes",
    title: "Theme",
    units: "Number of initiatives",
    type: "column",
    height: 445,
    points: [
      ["Plant production and protection", 85], ["Soil management", 53],
      ["Weather and climate change", 50], ["Agricultural inputs", 48],
      ["Water management", 47], ["Rural development", 40], ["Land management", 39],
      ["Animal production and health", 34], ["Statistics", 22],
      ["Food safety and quality", 20], ["Forest management", 19],
      ["Disaster risk management", 17], ["Trade", 14], ["Social protection", 13],
      ["Fisheries and aquaculture", 10], ["Food loss and waste", 9],
      ["Beekeeping", 5], ["Agritourism", 4], ["Food services", 1], ["Other", 2]
    ],
    responsive: {
      rules: [{
        condition: { maxWidth: 575 },
        chartOptions: {
          chart: { type: "bar", height: 590 },
          xAxis: { labels: { rotation: 0, style: { width: "130px" } } }
        }
      }]
    }
  },
  {
    id: "observer-stages",
    title: "Implementation stage",
    units: "Number of solutions",
    type: "bar",
    height: 245,
    points: [["Early stages", 3], ["Market adoption", 1], ["Scale-up", 16], ["Discontinued", 0]],
    showShares: true
  }
];

const articleStyle = getComputedStyle(document.querySelector(".observer-hero"));
const articleColor = (token) => articleStyle.getPropertyValue(token).trim();

for (const { id, title, units, type, height, points, responsive, showShares } of observerCharts) {
  const total = points.reduce((sum, [, count]) => sum + count, 0);
  const valueFormat = showShares ? "{point.y} ({point.custom.share}%)" : "{point.y}";
  Highcharts.chart(id, {
    chart: { type, height, backgroundColor: "transparent", spacing: [16, 24, 12, 12], style: { fontFamily: "inherit" } },
    title: { text: title, align: "left", style: { fontSize: "1rem", color: articleColor("--on-background") } },
    credits: { enabled: false },
    legend: { enabled: false },
    xAxis: {
      categories: points.map(([label]) => label),
      tickLength: 0,
      labels: { rotation: type === "column" ? -90 : 0, style: { color: articleColor("--on-background"), fontSize: "11px" } }
    },
    yAxis: {
      min: 0,
      allowDecimals: false,
      title: { text: units },
      gridLineColor: articleColor("--line")
    },
    tooltip: { pointFormat: `<b>${valueFormat}</b>` },
    plotOptions: {
      series: {
        animation: false,
        borderWidth: 0,
        borderRadius: 0,
        dataLabels: {
          enabled: true,
          format: valueFormat,
          crop: false,
          overflow: "allow",
          style: { color: articleColor("--on-background"), fontWeight: "normal", textOutline: "none" }
        }
      }
    },
    series: [{
      name: units,
      color: articleColor("--primary"),
      data: points.map(([name, y]) => ({
        y,
        color: name.startsWith("22 other") ? articleColor("--on-background-secondary") : undefined,
        custom: { share: Math.round(100 * y / total) }
      }))
    }],
    responsive
  });
}
