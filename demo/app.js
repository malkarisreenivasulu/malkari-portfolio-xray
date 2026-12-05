import { demoDataset, scenarios } from "./data.js";
const {
  analyzePortfolio,
  validateDataset,
  parseCSV,
  toCSV,
  csvHeaders,
  datasetJSON,
  parseDatasetJSON,
  day,
} = window.MalkariPortfolio;
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const number = (v, d = 0) =>
  v === null || v === undefined
    ? "—"
    : Number(v).toLocaleString("en-IN", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      });
const money = (v, d = 0) =>
  v === null || v === undefined
    ? "—"
    : (v < 0 ? "−" : "") + "₹" + number(Math.abs(v), d);
const compact = (v) =>
  v === null || v === undefined
    ? "—"
    : (v < 0 ? "−" : "") +
      "₹" +
      (Math.abs(v) >= 1e7
        ? (Math.abs(v) / 1e7).toFixed(2) + "Cr"
        : Math.abs(v) >= 1e5
          ? (Math.abs(v) / 1e5).toFixed(2) + "L"
          : number(Math.abs(v)));
const percent = (v, d = 1) =>
  v === null || v === undefined ? "—" : (v * 100).toFixed(d) + "%";
const dateLabel = (date) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date + "T00:00:00Z"));
const paths = {
  overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  exposure: "M12 3v18M3 12h18M5 5l14 14M5 19L19 5",
  overlap:
    "M15 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM21 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z",
  performance: "M3 19h18M4 15l5-5 4 3 7-9",
  quality: "M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3ZM8 12l3 3 5-6",
  data: "M4 5h16v14H4zM4 9h16M9 9v10",
  report: "M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7",
};
const nav = [
  ["overview", "Overview"],
  ["exposure", "Look-through"],
  ["overlap", "Fund overlap"],
  ["performance", "Performance"],
  ["quality", "Data quality"],
  ["data", "Data workspace"],
  ["report", "Research report"],
];
const palette = [
  "#4468e8",
  "#7c93ef",
  "#4fae9c",
  "#ac8bd2",
  "#efbc6a",
  "#7fb6d7",
  "#d491aa",
  "#afbbc9",
];
let dataset = demoDataset(),
  analysis,
  route = "overview",
  period = "all",
  mode = "balance",
  selectedPair = null,
  search = "",
  assetFilter = "all",
  toastTimer,
  chartPoints = [];
try {
  document.body.classList.toggle(
    "dark",
    localStorage.getItem("malkari-xray-theme") === "dark",
  );
} catch {}
function recompute() {
  const last = dataset.valuations.at(-1)?.date,
    days =
      period === "1y"
        ? 365
        : period === "6m"
          ? 183
          : period === "3m"
            ? 92
            : null,
    from =
      last && days
        ? new Date((day(last) - days) * 86400000).toISOString().slice(0, 10)
        : undefined;
  analysis = analyzePortfolio(dataset, from);
}
function toast(message) {
  $("#toast").textContent = message;
  $("#toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("show"), 3500);
}
function saveFile(name, text, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function header(title, description, kicker = "YOUR PORTFOLIO, EXPLAINED") {
  return `<div class="page-heading"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(description)}</p></div><div class="heading-note"><b>Private by default.</b> Open by design.</div></div>`;
}
function metric(label, value, note, symbol = "◈", cls = "") {
  return `<article class="metric"><div class="metric-top"><span class="metric-label">${esc(label)}</span><span class="metric-symbol">${esc(symbol)}</span></div><div class="metric-value ${cls}">${esc(value)}</div><p>${esc(note)}</p></article>`;
}
function cardHead(title, description, action = "") {
  return `<div class="card-head"><div><h2>${esc(title)}</h2>${description ? `<p>${esc(description)}</p>` : ""}</div>${action}</div>`;
}
function disclosure() {
  return `<div class="disclosure"><span>◈</span><div><strong>${dataset.synthetic ? "Synthetic data. Real calculations." : "Local inputs. Explicit assumptions."}</strong> ${dataset.synthetic ? "All fund weights, values and index levels are illustrative—not actual fund disclosures." : "Inputs remain in this browser session; nothing was sent to a portfolio server."} Unreported exposure stays unreported. This is research support, not investment advice.</div></div>`;
}
function periodControls() {
  return `<div class="segmented" aria-label="Performance period">${[
    ["3m", "3M"],
    ["6m", "6M"],
    ["1y", "1Y"],
    ["all", "ALL"],
  ]
    .map(
      ([id, label]) =>
        `<button data-period="${id}" class="${period === id ? "active" : ""}" aria-pressed="${period === id}">${label}</button>`,
    )
    .join("")}</div>`;
}
function chart() {
  const p = analysis.performance;
  chartPoints = p.points;
  const points = p.points;
  if (!points.length)
    return '<div class="empty">Import closing valuations to see a performance history. No price or return history is inferred from current holdings.</div>';
  const primary = points.map((p) =>
      mode === "balance"
        ? p.value
        : p.growth === null
          ? null
          : 100 * (1 + p.growth),
    ),
    benchmark = points.map((p) =>
      mode === "balance"
        ? p.benchmarkValue
        : p.benchmarkGrowth === null
          ? null
          : 100 * (1 + p.benchmarkGrowth),
    ),
    capital = mode === "balance" ? points.map((p) => p.netCapital) : [];
  const all = [...primary, ...benchmark, ...capital].filter((v) => v !== null),
    min = all.length ? Math.min(...all) : 0,
    max = all.length ? Math.max(...all) : 100,
    pad = Math.max((max - min) * 0.12, Math.abs(max) * 0.015, 1),
    lo = min - pad,
    hi = max + pad,
    W = 1000,
    H = 290,
    left = 62,
    right = 974,
    top = 15,
    bottom = 245,
    x = (i) => left + (i / Math.max(1, points.length - 1)) * (right - left),
    y = (v) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
  const line = (values) => {
    let active = false;
    return values
      .map((v, i) => {
        if (v === null) {
          active = false;
          return "";
        }
        const d = `${active ? "L" : "M"}${x(i).toFixed(2)},${y(v).toFixed(2)}`;
        active = true;
        return d;
      })
      .join(" ");
  };
  const valid = primary.every((v) => v !== null),
    area = valid
      ? line(primary) + ` L${right},${bottom} L${left},${bottom} Z`
      : "";
  let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${mode === "balance" ? "Closing portfolio values and cash-flow-matched benchmark" : "Unitized time-weighted growth, starting at 100"}"><defs><linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b7ce9" stop-opacity=".16"/><stop offset="1" stop-color="#5b7ce9" stop-opacity=".005"/></linearGradient></defs>`;
  for (let i = 0; i < 5; i++) {
    const value = lo + ((hi - lo) * i) / 4,
      yy = y(value);
    svg += `<line x1="${left}" x2="${right}" y1="${yy}" y2="${yy}" class="chart-grid"/><text x="${left - 10}" y="${yy + 3}" text-anchor="end" class="chart-axis">${esc(mode === "balance" ? (value / 1e5).toFixed(1) + "L" : value.toFixed(0))}</text>`;
  }
  for (let i = 0; i < 5; i++) {
    const index = Math.round(((points.length - 1) * i) / 4),
      label = new Intl.DateTimeFormat("en-GB", {
        month: "short",
        year: "2-digit",
        timeZone: "UTC",
      }).format(new Date(points[index].date + "T00:00:00Z"));
    svg += `<text x="${x(index)}" y="275" text-anchor="${i === 0 ? "start" : i === 4 ? "end" : "middle"}" class="chart-axis">${esc(label)}</text>`;
  }
  svg += `${area ? `<path d="${area}" fill="url(#chart-fill)"/>` : ""}<path d="${line(benchmark)}" class="benchmark-line"/>${capital.length ? `<path d="${line(capital)}" class="capital-line"/>` : ""}<path d="${line(primary)}" class="chart-line"/><line id="chart-crosshair" x1="0" x2="0" y1="${top}" y2="${bottom}" stroke="#8a9dbf" stroke-dasharray="3 4" visibility="hidden"/></svg>`;
  return `<div class="chart-toolbar"><div class="chart-legend"><span><i></i>Portfolio</span><span><i class="benchmark"></i>${mode === "balance" ? "Matched benchmark" : "Index growth"}</span>${mode === "balance" ? '<span><i class="capital"></i>Net capital</span>' : ""}</div>${periodControls()}</div><div class="main-chart" data-chart="true">${svg}<div id="chart-tooltip" class="chart-tooltip" hidden></div></div><div class="chart-bottom"><span>${esc(dateLabel(points[0].date))} – ${esc(dateLabel(points.at(-1).date))}</span><span>${mode === "balance" ? "Closing INR values · external flows at day-end" : "Cumulative TWR · not annualized"} · <b>${points.length} observations</b></span></div>`;
}
function allocation() {
  const mix = analysis.lookThrough.sectors,
    total = analysis.lookThrough.total,
    top = mix.slice(0, 5),
    rest = mix.slice(5).reduce((s, x) => s + x.value, 0),
    rows = [
      ...top,
      ...(rest
        ? [{ name: "Other sectors", value: rest, weight: rest / total }]
        : []),
    ];
  let offset = 0;
  const circles = rows
    .map((r, i) => {
      const dash = r.weight * 100,
        svg = `<circle cx="100" cy="100" r="76" fill="none" stroke="${r.name === "Unreported" ? "#b4becf" : palette[i]}" stroke-width="18" pathLength="100" stroke-dasharray="${Math.max(0, dash - 0.6)} ${100 - Math.max(0, dash - 0.6)}" stroke-dashoffset="${-offset}"/>`;
      offset += dash;
      return svg;
    })
    .join("");
  return `<article class="card allocation-card">${cardHead("Under the surface", "Mapped sector exposure, plus unreported value")}<div class="donut-wrap"><svg viewBox="0 0 200 200" role="img" aria-label="Portfolio sector allocation"><circle cx="100" cy="100" r="76" fill="none" stroke="var(--line)" stroke-width="18"/>${circles}</svg><div class="donut-center"><b>${percent(analysis.lookThrough.coverage)}</b><span>mapped exposure</span></div></div><div class="allocation-legend">${rows.map((r, i) => `<div class="allocation-row"><i style="background:${r.name === "Unreported" ? "#b4becf" : palette[i]}"></i><span>${esc(r.name)}</span><b>${percent(r.weight)}</b></div>`).join("")}</div><div class="mini-note">The gray remainder is not redistributed. <a href="#quality">See the data notes.</a></div></article>`;
}
function issuerRows(exposures, full = false) {
  return exposures
    .map(
      (e) =>
        `<tr class="clickable" data-trace="${esc(e.id)}" tabindex="0" role="button" aria-label="Trace ${esc(e.name)}"><td><div class="issuer"><span class="issuer-icon">${esc(
          e.name
            .split(/\s+/)
            .map((s) => s[0])
            .join("")
            .slice(0, 2),
        )}</span><span><strong>${esc(e.name)}</strong><small>${esc(e.sector)}</small></span></div></td>${full ? `<td>${esc(e.assetClass)}</td><td class="amount">${money(e.value)}</td>` : ""}<td><div class="weight-cell"><span class="weight-track"><i style="width:${Math.min(100, e.weight * 300)}%"></i></span>${percent(e.weight)}</div></td><td><span class="source-count">${e.paths.length} source${e.paths.length === 1 ? "" : "s"}</span></td></tr>`,
    )
    .join("");
}
function overview() {
  const l = analysis.lookThrough,
    equities = l.exposures.filter((e) => e.assetClass === "equity"),
    largest = equities[0],
    repeat = equities.filter((e) => e.paths.length > 1),
    warnings = analysis.issues.filter((i) => i.severity === "warning");
  return (
    header(
      "Know what you really own.",
      "Your fund names are only the beginning. See the exposures underneath.",
    ) +
    `<section class="metrics">${metric("Portfolio snapshot", compact(l.total), dataset.positions.length + " positions · one INR snapshot", "₹")}${metric("Look-through coverage", percent(l.coverage), compact(l.unreportedValue) + " stays unreported", "◈")}${metric("Largest equity exposure", largest ? percent(largest.weight) : "—", largest?.name ?? "No mapped equity issuer", "◎")}${metric("Known repeated exposure", percent(l.repeatedValue / l.total), repeat.length + " issuers reached through multiple sources", "≋")}</section><div class="content-grid"><article class="card">${cardHead("Wealth, explained", "Valuations and a benchmark with matching external cash flows", '<a class="text-button" href="#performance">Explore performance</a>')}${chart()}</article>${allocation()}</div><div class="bottom-grid"><article class="card">${cardHead("The names you own more than once", "Known equity exposure across funds and direct holdings", '<a class="text-button" href="#exposure">View all</a>')}<div class="table-wrap"><table><thead><tr><th>UNDERLYING</th><th>PORTFOLIO WEIGHT</th><th>TRACE</th></tr></thead><tbody>${issuerRows(repeat.slice(0, 5)) || '<tr><td colspan="3">No repeated mapped equity exposures.</td></tr>'}</tbody></table></div></article><article class="card">${cardHead("Clarity before conviction", "A transparent view, not a portfolio score", `<a class="text-button" href="#quality">${warnings.length} input notes</a>`)}<div class="insight"><span>LOOK THROUGH THE LABELS</span><h3>${largest ? `${percent(largest.weight)} in one issuer.` : "Unknown is an honest answer."}</h3><p>${largest ? `${esc(largest.name)} appears through ${largest.paths.length} investment source${largest.paths.length === 1 ? "" : "s"}. A larger holding count does not automatically mean less concentration.` : "Add dated holdings snapshots to reveal the mapped underlyings."}</p></div><div class="review-list"><div class="review-item"><span class="review-icon">!</span><div><b>${percent(1 - l.coverage)} remains unreported.</b><br>Incomplete snapshots stay visible. We never scale known weights up to 100%.</div></div><div class="review-item"><span class="review-icon good">✓</span><div><b>Every mapped amount has a source.</b><br>Click an underlying to inspect its contributing positions and snapshot dates.</div></div></div></article></div>${disclosure()}`
  );
}
function exposurePage() {
  const l = analysis.lookThrough,
    items = l.exposures.filter(
      (e) =>
        (assetFilter === "all" || e.assetClass === assetFilter) &&
        [e.name, e.id, e.sector]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
    );
  return (
    header(
      "Follow every exposure.",
      "One layer beneath your funds and ETFs, with source-level amounts and explicit unknowns.",
      "LOOK-THROUGH EXPLORER",
    ) +
    `<div class="banner ${l.unreportedValue < 0.01 ? "good" : ""}">${l.unreportedValue > 0.01 ? `${money(l.unreportedValue)} (${percent(1 - l.coverage)}) is unreported. Known exposures below are not rescaled.` : "All supplied snapshot weights are mapped. This is an input check, not a verification of provider accuracy."}</div><div class="page-tools"><input id="exposure-search" type="search" placeholder="Search issuer, symbol or sector…" aria-label="Search exposures" value="${esc(search)}"><select id="asset-filter" aria-label="Asset class"><option value="all">All mapped classes</option><option value="equity" ${assetFilter === "equity" ? "selected" : ""}>Equity</option><option value="cash" ${assetFilter === "cash" ? "selected" : ""}>Cash</option><option value="other" ${assetFilter === "other" ? "selected" : ""}>Other</option></select><button data-action="export-exposures">Export exposures</button><span class="count">${items.length} mapped underlyings</span></div><article class="card"><div class="table-wrap"><table class="full-table"><thead><tr><th>UNDERLYING / SECTOR</th><th>CLASS</th><th>MAPPED VALUE</th><th>PORTFOLIO WEIGHT</th><th>SOURCES</th></tr></thead><tbody>${issuerRows(items, true) || '<tr><td colspan="5">No mapped exposures match this filter.</td></tr>'}</tbody></table></div><div class="table-note">Weight denominator: the full ${money(l.total)} snapshot, including unreported value. Multiple accounts holding the same fund count as one investment source. Fund-of-fund nesting is not recursively expanded.</div></article>${disclosure()}`
  );
}
function overlapPage() {
  const l = analysis.lookThrough,
    funds = l.funds;
  if (funds.length < 2)
    return (
      header(
        "Overlap, without the guesswork.",
        "Compare the disclosed equity weights of two funds.",
        "FUND OVERLAP",
      ) +
      '<article class="card empty">At least two fund or ETF positions are needed. Import their dated holdings snapshots; the tool will not infer them from fund names.</article>'
    );
  if (
    !selectedPair ||
    !l.overlaps.some(
      (p) => p.left === selectedPair[0] && p.right === selectedPair[1],
    )
  ) {
    const best = [...l.overlaps].sort(
      (a, b) => (b.knownOverlap ?? -1) - (a.knownOverlap ?? -1),
    )[0];
    selectedPair = [best.left, best.right];
  }
  const pair = l.overlaps.find(
      (p) => p.left === selectedPair[0] && p.right === selectedPair[1],
    ),
    left = funds.find((f) => f.id === pair.left),
    right = funds.find((f) => f.id === pair.right),
    short = (f) =>
      f.name.replace(" · demo", "").split(" ").slice(0, 2).join(" ");
  const matrix = `<table class="overlap-matrix"><thead><tr><th>KNOWN EQUITY<br>OVERLAP</th>${funds.map((f) => `<th>${esc(short(f))}</th>`).join("")}</tr></thead><tbody>${funds
    .map(
      (f, i) =>
        `<tr><th>${esc(short(f))}<br><small>${percent(f.coverage)} disclosed</small></th>${funds
          .map((g, j) => {
            if (i === j) return '<td class="diagonal">—</td>';
            const p = l.overlaps.find(
                (p) =>
                  (p.left === f.id && p.right === g.id) ||
                  (p.left === g.id && p.right === f.id),
              ),
              sel = p.left === pair.left && p.right === pair.right;
            return `<td><button data-pair="${esc(JSON.stringify([p.left, p.right]))}" class="${sel ? "selected" : ""}" style="background:rgba(83,118,235,${p.knownOverlap === null ? 0.02 : 0.06 + p.knownOverlap * 0.9})" aria-label="Compare ${esc(f.name)} and ${esc(g.name)}">${p.knownOverlap === null ? "?" : percent(p.knownOverlap, 0)}</button></td>`;
          })
          .join("")}</tr>`,
    )
    .join("")}</tbody></table>`;
  return (
    header(
      "Overlap, without the guesswork.",
      "Two differently named funds can lead back to the same underlying companies.",
      "FUND OVERLAP",
    ) +
    `<div class="matrix-layout"><article class="card">${cardHead("The overlap map", "Click a pair to inspect the shared equity weights")}<div class="matrix-scroll">${matrix}</div><div class="matrix-key"><span>Less known overlap</span><span class="matrix-gradient"></span><span>More</span></div><div class="table-note">For each shared equity issuer, take the smaller of its two fund weights; sum those values. This is known overlap on supplied dates—not a diversification score. Cash is excluded and missing weights are never normalized.</div></article><article class="card"><div class="pair-head"><span class="eyebrow">SELECTED COMPARISON</span><div class="pair-names">${esc(short(left))}<br><span style="color:var(--muted)">and</span> ${esc(short(right))}</div><div class="pair-number">${percent(pair.knownOverlap)}</div><p>${pair.knownOverlap === null ? "A usable snapshot is missing. A zero would be misleading." : "Known shared equity weight. Unreported holdings could add further overlap."}</p></div><div class="pair-source">${esc(short(left))}: ${esc(left.snapshotDate ?? "missing")} · ${percent(left.coverage)} mapped<br>${esc(short(right))}: ${esc(right.snapshotDate ?? "missing")} · ${percent(right.coverage)} mapped</div>${pair.shared
      .slice(0, 7)
      .map(
        (h) =>
          `<div class="shared-row"><span>${esc(h.name)}</span><b>${percent(h.overlap)}</b></div>`,
      )
      .join(
        "",
      )}<div class="mini-note">${pair.shared.length} shared mapped equity issuers. Portfolio allocations do not alter this fund-to-fund weight comparison.</div></article></div>${disclosure()}`
  );
}
function bridge() {
  const p = analysis.performance;
  return `<div class="bridge">${[
    ["Opening value", p.opening],
    ["External deposits", p.deposits],
    ["External withdrawals", -p.withdrawals],
    ["Recorded dividends", p.dividends],
    ["Recorded fees", -p.fees],
    ["Residual price / other gain", p.residualGain],
  ]
    .map(
      ([label, value]) =>
        `<div class="bridge-row"><span>${label}</span><b class="${value < 0 ? "negative" : ""}">${money(value)}</b></div>`,
    )
    .join(
      "",
    )}<div class="bridge-row total"><span>Closing value</span><b>${money(p.ending)}</b></div></div>`;
}
function performancePage() {
  const p = analysis.performance;
  return (
    header(
      "Returns, with the working shown.",
      "Cash flows are not investment gains. Fees are already reflected in closing values.",
      "PERFORMANCE LAB",
    ) +
    `<section class="metrics">${metric("Investment gain", compact(p.netGain), "Closing − opening − deposits + withdrawals", "₹")}${metric("Time-weighted return", percent(p.twr, 2), "Cumulative for the selected window", "%")}${metric("Money-weighted return", percent(p.irr.rate, 2), "Annualized XIRR · ACT/365", "↻")}${metric("Recorded fees", money(p.fees), "Metadata already reflected in valuations", "≡")}</section>${p.twr === null ? `<div class="banner">TWR unavailable: ${esc(p.twrReason)} No replacement estimate is shown.</div>` : ""}<div class="content-grid"><article class="card">${cardHead("Separate the market move from the money move", mode === "balance" ? "Matched benchmark starts with the same wealth and receives the same external flows." : "Growth rebased to 100. TWR and benchmark growth are cumulative, not annualized.", `<div class="segmented"><button data-mode="balance" class="${mode === "balance" ? "active" : ""}">Balance</button><button data-mode="growth" class="${mode === "growth" ? "active" : ""}">Growth</button></div>`)}${chart()}</article><article class="card">${cardHead("The value bridge", "An arithmetic explanation, not security attribution")}${bridge()}<div class="mini-note">Residual gain includes price movement and any unrecorded income/cost components. Recorded fees are not a guarantee that all fees were captured.</div></article></div><div class="bottom-grid"><article class="card">${cardHead("A benchmark that follows your cash flows", dataset.benchmarkLabel)}<div class="bridge"><div class="bridge-row"><span>Hypothetical matched ending value</span><b>${money(p.benchmarkEnding)}</b></div><div class="bridge-row"><span>Portfolio minus matched value</span><b class="${p.benchmarkGap >= 0 ? "positive" : "negative"}">${money(p.benchmarkGap)}</b></div><div class="bridge-row"><span>Benchmark designation</span><b>${esc(dataset.benchmarkKind)}</b></div></div><div class="mini-note">This difference is not proof of skill or factor-adjusted alpha. The simulation assumes frictionless index units, no benchmark fees and an index observation on every flow date.</div></article><article class="card">${cardHead("Calculation conventions", "Visible assumptions are part of the result")}<div class="review-list"><div class="review-item"><span class="review-icon good">✓</span><div>External flows occur at <b>day-end</b>. Valuations are closing values after those flows.</div></div><div class="review-item"><span class="review-icon">!</span><div>XIRR uses a numerical bracket search. <b>${esc(p.irr.reason)}</b></div></div><div class="review-item"><span class="review-icon">!</span><div>A supplied ledger is assumed complete. Fees and retained dividends are not counted again as external contributions.</div></div></div></article></div>${disclosure()}`
  );
}
function qualityPage() {
  const l = analysis.lookThrough,
    warnings = analysis.issues.filter((i) => i.severity === "warning"),
    dates = l.funds.map((f) =>
      f.snapshotDate ? day(l.asOf) - day(f.snapshotDate) : null,
    ),
    age = dates.some((d) => d !== null)
      ? Math.max(...dates.filter((d) => d !== null))
      : null;
  return (
    header(
      "Unknowns belong in the picture.",
      "Input checks tell you what can be calculated—not whether an investment is good.",
      "DATA QUALITY",
    ) +
    `<section class="quality-grid"><article class="quality-metric"><span>Mapped snapshot value</span><b>${percent(l.coverage)}</b><p>${money(l.unreportedValue)} remains unreported.</p></article><article class="quality-metric"><span>Items needing review</span><b>${warnings.length}</b><p>Source-linked exceptions, not an opaque score.</p></article><article class="quality-metric"><span>Oldest eligible fund snapshot</span><b>${age === null ? "Unknown" : age + " days"}</b><p>Measured against ${dateLabel(l.asOf)}, not today.</p></article></section><article class="card">${cardHead("The input exception register", "No exception is silently repaired or replaced with a guessed value")}${analysis.issues.length ? analysis.issues.map((issue) => `<div class="issue ${issue.severity}"><span class="review-icon">${issue.severity === "warning" ? "!" : "i"}</span><div><h3>${esc(issue.title)}</h3><p>${esc(issue.detail)}</p><span class="source">${esc(issue.code)} · source: ${esc(issue.source)}</span></div></div>`).join("") : '<div class="issue"><span class="review-icon good">✓</span><div><h3>No configured input exceptions were found</h3><p>This does not verify the provider, benchmark designation or completeness of the supplied ledger. Review source statements independently.</p></div></div>'}<div class="table-note">Parsing errors reject a dataset before it replaces the current one. Successful parsing does not certify financial accuracy, fee completeness or regulatory compliance.</div></article>${disclosure()}`
  );
}
function dataPage() {
  return (
    header(
      "Open inputs. Explainable outputs.",
      "Use the public schema to adapt your own files. Everything stays in this browser session.",
      "DATA WORKSPACE",
    ) +
    `<div class="data-panels"><article class="card data-panel"><h2>Your four building blocks.</h2><p>Start with an INR positions snapshot. Add dated fund weights for look-through, then a closing valuation series and cash-flow ledger for performance.</p>${[
      ["positions", "Positions", dataset.positions],
      ["fundHoldings", "Fund holdings", dataset.fundHoldings],
      ["valuations", "Closing valuations", dataset.valuations],
      ["cashFlows", "Cash-flow ledger", dataset.cashFlows],
    ]
      .map(
        ([id, label, rows]) =>
          `<div class="contract-row"><span>${label}<small>${rows.length} rows currently loaded</small></span><button data-csv="${id}">Download CSV</button></div>`,
      )
      .join(
        "",
      )}</article><article class="card data-panel"><h2>A portable research snapshot.</h2><p>The JSON backup includes all supplied financial values and labels. It is intended for your own local backup. For public sharing, use the percentage-only share card.</p><div class="schema">version: 1<br>currency: INR<br>positions + fundHoldings<br>valuations + cashFlows<br>benchmarkLabel + benchmarkKind</div><button data-action="backup" class="primary">Export dataset JSON</button> <button data-action="export-analysis" class="subtle">Export analysis</button><div class="contract-row"><span>CSV contracts<small>Required headers, units and examples</small></span><a class="text-button" href="./guide.html#import">Read the guide</a></div></article><article class="card data-panel"><h2>The ledger, not a guessed history.</h2><p>Current holdings do not contain historical returns. Valuations and dated external cash flows must be supplied separately. Unknown fund weights are never scaled up.</p><div class="schema">Fund weight: 0.12 means 12%<br>Dates: YYYY-MM-DD<br>Cash-flow amounts: positive<br>Deposits / withdrawals: external<br>Fees / retained dividends: embedded in NAV</div><button data-action="import" class="subtle">Import a dataset</button></article><article class="card data-panel"><h2>Built to be inspected.</h2><p>The original TypeScript calculation package exports pure validation, look-through, overlap, cash-flow-matched benchmarking and return functions. No runtime dependencies or hidden execution hooks.</p><div class="schema">import { analyzePortfolio } from 'malkari-portfolio-xray';<br><br>const result = analyzePortfolio(dataset);</div><a class="text-button" href="https://github.com/malkarisreenivasulu/malkari-portfolio-xray">Browse source and tests</a></article></div>${disclosure()}`
  );
}
function reportPage() {
  const l = analysis.lookThrough,
    p = analysis.performance;
  return (
    header(
      "A report with a paper trail.",
      "A printable research snapshot. Review all source data and limitations before use.",
      "RESEARCH REPORT",
    ) +
    `<div class="report-actions"><button data-action="export-analysis" class="subtle">Export underlying analysis</button><button data-action="print" class="primary">Print / save PDF</button></div><article class="report" id="print-report"><div class="report-header"><div><span class="report-brand">malkari</span><small>PORTFOLIO X-RAY / RESEARCH NOTE</small></div><div>Snapshot: ${dateLabel(l.asOf)}<br>INR · ${dataset.synthetic ? "SYNTHETIC DEMONSTRATION" : "LOCAL INPUT DATA"}<br>Schema 1 · Engine 0.1.0</div></div><span class="eyebrow">KNOW WHAT YOU REALLY OWN</span><h2>${esc(dataset.name)}</h2><p>Single-layer mapped exposure and supplied-ledger performance. This report is not a PMS regulatory statement, fee audit or investment recommendation.</p><div class="report-summary"><div><span>Snapshot value</span><b>${money(l.total)}</b></div><div><span>Mapped exposure</span><b>${percent(l.coverage)}</b></div><div><span>Unreported value</span><b>${money(l.unreportedValue)}</b></div></div><h3>Largest mapped exposures</h3><table><thead><tr><th>Underlying</th><th>Sector</th><th>Value</th><th>Weight</th><th>Sources</th></tr></thead><tbody>${l.exposures
      .slice(0, 8)
      .map(
        (e) =>
          `<tr><td>${esc(e.name)}</td><td>${esc(e.sector)}</td><td>${money(e.value)}</td><td>${percent(e.weight)}</td><td>${e.paths.length}</td></tr>`,
      )
      .join(
        "",
      )}</tbody></table><div class="report-columns"><section><h3>Selected performance window</h3><p>${p.from ? dateLabel(p.from) : "Unavailable"} – ${p.to ? dateLabel(p.to) : "Unavailable"}</p><table><tbody>${[
      ["Investment gain", money(p.netGain)],
      ["Cumulative TWR", percent(p.twr, 2)],
      ["Annualized XIRR", percent(p.irr.rate, 2)],
      ["Recorded fees", money(p.fees)],
      ["Matched benchmark ending", money(p.benchmarkEnding)],
      ["Matched ending-value gap", money(p.benchmarkGap)],
    ]
      .map(([label, value]) => `<tr><td>${label}</td><td>${value}</td></tr>`)
      .join(
        "",
      )}</tbody></table><p>External flows at day-end. Fees and retained dividends already in closing values. XIRR: ${esc(p.irr.reason)}</p></section><section><h3>Fund snapshot register</h3><table><thead><tr><th>Source</th><th>Date</th><th>Mapped</th></tr></thead><tbody>${l.funds.map((f) => `<tr><td>${esc(f.name.replace(" · demo", ""))}</td><td>${esc(f.snapshotDate ?? "Missing")}</td><td>${percent(f.coverage)}</td></tr>`).join("")}</tbody></table><p>Residual weights stay unknown. Known overlap may understate complete overlap. ${esc(dataset.benchmarkLabel)} is designated ${esc(dataset.benchmarkKind)} by the input provider.</p></section></div><h3>Exceptions and assumptions</h3>${analysis.issues.length ? analysis.issues.map((i) => `<div class="issue"><span class="review-icon">${i.severity === "warning" ? "!" : "i"}</span><div><h3>${esc(i.title)}</h3><p>${esc(i.detail)}</p></div></div>`).join("") : "<p>No configured input exceptions. Provider accuracy and ledger completeness are not independently verified.</p>"}<p class="report-foot">Original open-source analytics by Sreenivasulu Malkari. ${dataset.synthetic ? "All displayed market values, weights and index levels are synthetic." : ""} No live feed, execution, CAS parsing, tax computation, recursive fund-of-fund expansion or GIPS/PMS certification is included. Calculation conventions and test fixtures are public in the project documentation.</p></article>`
  );
}
function render() {
  route = nav.some(([id]) => id === location.hash.slice(1))
    ? location.hash.slice(1)
    : "overview";
  $("#breadcrumb").textContent = nav.find(([id]) => id === route)[1];
  $("#navigation").innerHTML = nav
    .map(
      ([id, name]) =>
        `<a href="#${id}" class="nav-link ${route === id ? "active" : ""}" ${route === id ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[id]}"/></svg>${name}</a>`,
    )
    .join("");
  $("#app").innerHTML = {
    overview,
    exposure: exposurePage,
    overlap: overlapPage,
    performance: performancePage,
    quality: qualityPage,
    data: dataPage,
    report: reportPage,
  }[route]();
  $("#asof").textContent = "Snapshot " + dateLabel(analysis.lookThrough.asOf);
  $("#data-badge").textContent = dataset.synthetic
    ? "SYNTHETIC DEMO"
    : "LOCAL INPUT";
  $("#data-badge").classList.toggle("user-data", !dataset.synthetic);
  $("#app").dataset.route = route;
}
function loadDataset(input) {
  const next = validateDataset(input),
    nextAnalysis = analyzePortfolio(next);
  dataset = next;
  analysis = nextAnalysis;
  period = "all";
  mode = "balance";
  selectedPair = null;
  search = "";
  assetFilter = "all";
  if (!dataset.synthetic) {
    let option = $('#scenario option[value="local"]');
    if (!option) {
      option = document.createElement("option");
      option.value = "local";
      $("#scenario").append(option);
    }
    option.textContent = dataset.name;
    $("#scenario").value = "local";
  }
  render();
}
$("#scenario").replaceChildren(
  ...scenarios.map((s) => {
    const option = document.createElement("option");
    option.value = s.id;
    option.textContent = s.name;
    return option;
  }),
);
$("#scenario").onchange = (e) => {
  if (e.target.value === "local") return;
  loadDataset(demoDataset(e.target.value));
  toast("Synthetic scenario loaded. No market connection.");
};
window.addEventListener("hashchange", () => {
  render();
  $(".sidebar").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "auto" });
});
$("#mobile-menu").onclick = () => $(".sidebar").classList.toggle("open");
document.addEventListener("pointerdown", (e) => {
  if (
    $(".sidebar").classList.contains("open") &&
    !e.target.closest(".sidebar") &&
    !e.target.closest("#mobile-menu")
  )
    $(".sidebar").classList.remove("open");
});
$("#theme").onclick = () => {
  document.body.classList.toggle("dark");
  try {
    localStorage.setItem(
      "malkari-xray-theme",
      document.body.classList.contains("dark") ? "dark" : "light",
    );
  } catch {}
};
function openImport() {
  $("#import-error").textContent = "";
  $("#import-dialog").showModal();
}
$("#import-open").onclick = openImport;
$("#import-close").onclick = () => $("#import-dialog").close();
$("#sample-download").onclick = () =>
  saveFile(
    "malkari-xray-synthetic-sample.json",
    datasetJSON(demoDataset()),
    "application/json",
  );
async function readFile(input, max = 5_000_000) {
  const file = input.files[0];
  if (!file) return null;
  if (file.size > max)
    throw new Error("This file exceeds the import size limit.");
  return file.text();
}
$("#import-form").onsubmit = async (event) => {
  event.preventDefault();
  const button = $("#import-submit");
  button.disabled = true;
  try {
    const json = await readFile($("#file-json"), 8_000_000);
    let next;
    if (json !== null) next = parseDatasetJSON(json);
    else {
      const positions = await readFile($("#file-positions"));
      if (positions === null)
        throw new Error("Choose a positions CSV or a JSON backup.");
      next = {
        version: 1,
        name: $("#import-name").value,
        currency: "INR",
        benchmarkLabel: "User-supplied benchmark",
        benchmarkKind: "price-only",
        synthetic: false,
        positions: parseCSV("positions", positions),
        fundHoldings: [],
        valuations: [],
        cashFlows: [],
      };
      for (const key of ["fundHoldings", "valuations", "cashFlows"]) {
        const text = await readFile($("#file-" + key));
        if (text !== null) next[key] = parseCSV(key, text);
      }
    }
    loadDataset(next);
    $("#import-dialog").close();
    toast("Analyzed locally. Nothing was uploaded.");
  } catch (error) {
    $("#import-error").textContent = error.message;
  } finally {
    button.disabled = false;
  }
};
function trace(id) {
  const e = analysis.lookThrough.exposures.find((e) => e.id === id);
  if (!e) return;
  $("#trace-title").textContent = e.name;
  $("#trace-content").innerHTML =
    `<div class="trace-total"><span>${percent(e.weight)} of the full snapshot</span><b>${money(e.value)}</b></div><p class="dialog-intro">${e.paths.length} distinct investment sources contribute to this mapped exposure. Source account labels are not part of a share card.</p>${e.paths.map((p) => `<div class="trace-path"><div><strong>${esc(p.sourceName)}</strong><b>${money(p.value)}</b></div><small>${p.snapshotDate ? "Fund snapshot: " + esc(p.snapshotDate) : "Direct position at the portfolio snapshot"} · ${p.positionIds.length} position row${p.positionIds.length === 1 ? "" : "s"}<br>Source ID: ${esc(p.sourceId)} · ${percent(p.value / e.value)} of this exposure</small><div class="trace-bar"><span style="width:${(p.value / e.value) * 100}%"></span></div></div>`).join("")}<p class="fine-print">No current fund holding is backfilled into historical portfolio returns. This breakdown applies only to the selected position snapshot.</p>`;
  $("#trace-dialog").showModal();
}
$("#trace-close").onclick = () => $("#trace-dialog").close();
$("#app").onclick = (event) => {
  const target = event.target.closest("button,a,[data-trace]");
  if (!target) return;
  if (target.dataset.trace) {
    trace(target.dataset.trace);
    return;
  }
  if (target.dataset.period) {
    period = target.dataset.period;
    recompute();
    render();
    return;
  }
  if (target.dataset.mode) {
    mode = target.dataset.mode;
    render();
    return;
  }
  if (target.dataset.pair) {
    selectedPair = JSON.parse(target.dataset.pair);
    render();
    return;
  }
  if (target.dataset.csv) {
    saveFile(
      "malkari-" + target.dataset.csv + ".csv",
      toCSV(target.dataset.csv, dataset[target.dataset.csv]),
      "text/csv",
    );
    return;
  }
  switch (target.dataset.action) {
    case "import":
      openImport();
      break;
    case "print":
      window.print();
      break;
    case "backup":
      saveFile(
        "malkari-portfolio-private-backup.json",
        datasetJSON(dataset),
        "application/json",
      );
      toast("Backup includes your supplied financial values.");
      break;
    case "export-analysis":
      saveFile(
        "malkari-portfolio-analysis.json",
        JSON.stringify(analysis, null, 2),
        "application/json",
      );
      break;
    case "export-exposures": {
      const rows = analysis.lookThrough.exposures.map((e) => ({
        positionId: e.id,
        instrumentId: e.id,
        name: e.name,
        kind: e.assetClass === "cash" ? "cash" : "stock",
        value: e.value,
        sector: e.sector,
        asOf: analysis.lookThrough.asOf,
      }));
      saveFile(
        "malkari-mapped-exposures.csv",
        toCSV("positions", rows),
        "text/csv",
      );
      break;
    }
  }
};
$("#app").onkeydown = (event) => {
  if (
    (event.key === "Enter" || event.key === " ") &&
    event.target.dataset.trace
  ) {
    event.preventDefault();
    trace(event.target.dataset.trace);
  }
};
$("#app").oninput = (event) => {
  if (event.target.id === "exposure-search") {
    const start = event.target.selectionStart;
    search = event.target.value;
    render();
    const input = $("#exposure-search");
    input.focus();
    input.setSelectionRange(start, start);
  }
};
$("#app").onchange = (event) => {
  if (event.target.id === "asset-filter") {
    assetFilter = event.target.value;
    render();
  }
};
function chartHover(event) {
  const chart = event.target.closest("[data-chart]");
  if (!chart || !chartPoints.length) return;
  const rect = chart.getBoundingClientRect(),
    relative = (event.clientX - rect.left) / rect.width,
    index = Math.max(
      0,
      Math.min(
        chartPoints.length - 1,
        Math.round(
          ((relative * 1000 - 62) / (974 - 62)) * (chartPoints.length - 1),
        ),
      ),
    ),
    point = chartPoints[index],
    tooltip = $("#chart-tooltip"),
    line = $("#chart-crosshair");
  if (!tooltip) return;
  const x = 62 + (index / Math.max(1, chartPoints.length - 1)) * (974 - 62);
  line.setAttribute("x1", x);
  line.setAttribute("x2", x);
  line.setAttribute("visibility", "visible");
  tooltip.innerHTML = `<strong>${esc(dateLabel(point.date))}</strong><span>Portfolio <b>${mode === "balance" ? money(point.value) : point.growth === null ? "Unknown" : number(100 * (1 + point.growth), 2)}</b></span><span>Benchmark <b>${mode === "balance" ? money(point.benchmarkValue) : point.benchmarkGrowth === null ? "Unknown" : number(100 * (1 + point.benchmarkGrowth), 2)}</b></span>`;
  tooltip.hidden = false;
  tooltip.style.left =
    Math.max(10, Math.min(rect.width - 195, event.clientX - rect.left + 12)) +
    "px";
}
$("#app").onpointermove = chartHover;
$("#app").onpointerdown = chartHover;
$("#app").addEventListener("pointerleave", () => {
  if ($("#chart-tooltip")) $("#chart-tooltip").hidden = true;
  if ($("#chart-crosshair"))
    $("#chart-crosshair").setAttribute("visibility", "hidden");
});
export function shareCardModel(includeSectors = false) {
  const l = analysis.lookThrough;
  return {
    coverage: l.coverage,
    positions: dataset.positions.length,
    issuers: l.exposures.filter((e) => e.assetClass === "equity").length,
    repeatedWeight: l.repeatedValue / l.total,
    synthetic: dataset.synthetic,
    asOf: l.asOf,
    ...(includeSectors
      ? {
          sectors: l.sectors
            .slice(0, 4)
            .map((s) => ({ name: s.name, weight: s.weight })),
        }
      : {}),
  };
}
function renderShare() {
  const model = shareCardModel($("#share-sectors").checked),
    canvas = $("#share-canvas"),
    c = canvas.getContext("2d");
  c.clearRect(0, 0, 1200, 630);
  c.fillStyle = "#0f1f39";
  c.fillRect(0, 0, 1200, 630);
  const g = c.createLinearGradient(700, 0, 1200, 630);
  g.addColorStop(0, "#203b76");
  g.addColorStop(1, "#132442");
  c.fillStyle = g;
  c.fillRect(705, 0, 495, 630);
  c.fillStyle = "#8da8e9";
  c.font = "14px ui-monospace,monospace";
  c.fillText("MALKARI / PORTFOLIO X-RAY", 58, 59);
  c.fillStyle = "#f2f6ff";
  c.font = "500 47px -apple-system, sans-serif";
  c.fillText("Diversification starts", 58, 134);
  c.fillText("beneath the surface.", 58, 190);
  c.fillStyle = "#9eafcc";
  c.font = "17px -apple-system,sans-serif";
  c.fillText("A percentage-only snapshot. No portfolio amounts.", 60, 233);
  const blocks = [
    ["MAPPED EXPOSURE", percent(model.coverage)],
    ["EQUITY ISSUERS", String(model.issuers)],
    ["POSITIONS", String(model.positions)],
  ];
  blocks.forEach(([label, value], i) => {
    const x = 60 + i * 205;
    c.fillStyle = "#89a0c3";
    c.font = "11px ui-monospace,monospace";
    c.fillText(label, x, 325);
    c.fillStyle = "#eaf0ff";
    c.font = "500 40px -apple-system,sans-serif";
    c.fillText(value, x, 378);
  });
  c.strokeStyle = "#354a6a";
  c.beginPath();
  c.moveTo(60, 425);
  c.lineTo(645, 425);
  c.stroke();
  c.fillStyle = "#9eb1cf";
  c.font = "15px -apple-system,sans-serif";
  c.fillText(
    "Known repeated equity exposure: " + percent(model.repeatedWeight),
    60,
    466,
  );
  c.font = "12px ui-monospace,monospace";
  c.fillStyle = "#7891b6";
  c.fillText(
    model.asOf +
      " · " +
      (model.synthetic ? "SYNTHETIC DEMONSTRATION" : "LOCAL RESEARCH SNAPSHOT"),
    60,
    559,
  );
  c.fillText(
    "Open source · github.com/malkarisreenivasulu/malkari-portfolio-xray",
    60,
    588,
  );
  const cx = 945,
    cy = 285,
    r = 137;
  c.lineWidth = 21;
  c.strokeStyle = "#30496f";
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = "#83dbc3";
  c.beginPath();
  c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * model.coverage);
  c.stroke();
  c.fillStyle = "#e8f1ff";
  c.textAlign = "center";
  c.font = "500 55px -apple-system,sans-serif";
  c.fillText(percent(model.coverage), cx, cy + 5);
  c.font = "15px -apple-system,sans-serif";
  c.fillStyle = "#9eb4d5";
  c.fillText("of value mapped", cx, cy + 38);
  if (model.sectors) {
    c.font = "14px -apple-system,sans-serif";
    model.sectors.forEach((s, i) =>
      c.fillText(
        s.name.slice(0, 25) + "  " + percent(s.weight),
        cx,
        465 + i * 27,
      ),
    );
  } else {
    c.font = "15px -apple-system,sans-serif";
    c.fillText("Unknown weights stay unknown.", cx, 484);
    c.fillText("No rescaling. No invented precision.", cx, 511);
  }
  c.textAlign = "left";
  return model;
}
$("#share-open").onclick = () => {
  $("#share-sectors").checked = false;
  renderShare();
  $("#share-dialog").showModal();
};
$("#share-close").onclick = () => $("#share-dialog").close();
$("#share-sectors").onchange = renderShare;
$("#share-download").onclick = () => {
  renderShare();
  const a = document.createElement("a");
  a.href = $("#share-canvas").toDataURL("image/png");
  a.download = "malkari-portfolio-xray-share.png";
  a.click();
};
window.xray = {
  get dataset() {
    return structuredClone(dataset);
  },
  get analysis() {
    return structuredClone(analysis);
  },
  loadDataset,
  shareCardModel,
  renderShare,
  get period() {
    return period;
  },
};
recompute();
render();
