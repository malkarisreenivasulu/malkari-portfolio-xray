/** All holdings, weights, values, index levels and cash flows here are synthetic. */
const issuers = {
  HDFCBANK: ["HDFC Bank", "Financials"],
  ICICIBANK: ["ICICI Bank", "Financials"],
  RELIANCE: ["Reliance Industries", "Energy"],
  INFY: ["Infosys", "Technology"],
  TCS: ["Tata Consultancy Services", "Technology"],
  BHARTIARTL: ["Bharti Airtel", "Communication"],
  LT: ["Larsen & Toubro", "Industrials"],
  ITC: ["ITC", "Consumer staples"],
  ASIANPAINT: ["Asian Paints", "Consumer discretionary"],
  MARUTI: ["Maruti Suzuki", "Consumer discretionary"],
  SUNPHARMA: ["Sun Pharma", "Healthcare"],
  CIPLA: ["Cipla", "Healthcare"],
  DRREDDY: ["Dr. Reddy’s Laboratories", "Healthcare"],
  SIEMENS: ["Siemens", "Industrials"],
  BHARATFORG: ["Bharat Forge", "Industrials"],
  CASH: ["Cash (INR)", "Cash"],
};
export const scenarios = [
  {
    id: "overlap",
    name: "The hidden overlap",
    description: "Eight holdings. Several routes to the same issuers.",
  },
  {
    id: "balanced",
    name: "A different allocation",
    description: "A broader sector mix with full synthetic snapshots.",
  },
  {
    id: "incomplete",
    name: "The honest unknowns",
    description: "Missing holdings, a stale snapshot and an unvalued flow.",
  },
];
export function demoDataset(id = "overlap") {
  const asOf = "2026-11-30",
    balanced = id === "balanced",
    incomplete = id === "incomplete";
  const fundSpecs = balanced
    ? [
        [
          "F:FIN",
          "Northstar Financial Basket · demo",
          0.18,
          { HDFCBANK: 0.48, ICICIBANK: 0.47, CASH: 0.05 },
        ],
        [
          "F:IND",
          "Orion Industrial Basket · demo",
          0.17,
          { LT: 0.4, SIEMENS: 0.3, BHARATFORG: 0.25, CASH: 0.05 },
        ],
        [
          "F:HEALTH",
          "Helix Healthcare Basket · demo",
          0.16,
          { SUNPHARMA: 0.4, CIPLA: 0.3, DRREDDY: 0.25, CASH: 0.05 },
        ],
        [
          "F:BROAD",
          "Malkari Broad Market ETF · demo",
          0.2,
          {
            HDFCBANK: 0.1,
            ICICIBANK: 0.1,
            RELIANCE: 0.1,
            INFY: 0.1,
            TCS: 0.1,
            LT: 0.1,
            SUNPHARMA: 0.1,
            ITC: 0.1,
            BHARTIARTL: 0.1,
            CASH: 0.1,
          },
        ],
      ]
    : [
        [
          "F:ATLAS",
          "Atlas Flexicap · demo",
          0.24,
          {
            HDFCBANK: 0.18,
            ICICIBANK: 0.14,
            RELIANCE: 0.13,
            INFY: 0.1,
            TCS: 0.08,
            BHARTIARTL: 0.08,
            LT: 0.06,
            ITC: 0.05,
            CASH: 0.04,
          },
        ],
        [
          "F:CEDAR",
          "Cedar Largecap · demo",
          0.2,
          {
            HDFCBANK: 0.2,
            ICICIBANK: 0.18,
            RELIANCE: 0.16,
            TCS: 0.1,
            INFY: 0.08,
            LT: 0.06,
            ITC: 0.06,
            CASH: 0.04,
          },
        ],
        [
          "F:INDEX",
          "Malkari Index Basket · demo",
          0.18,
          {
            HDFCBANK: 0.15,
            RELIANCE: 0.12,
            ICICIBANK: 0.1,
            INFY: 0.08,
            TCS: 0.07,
            BHARTIARTL: 0.07,
            LT: 0.06,
            ITC: 0.05,
            ASIANPAINT: 0.05,
            MARUTI: 0.04,
            SUNPHARMA: 0.03,
            CASH: 0.04,
          },
        ],
        [
          "F:QUALITY",
          "Meridian Quality ETF · demo",
          0.11,
          {
            HDFCBANK: 0.18,
            ICICIBANK: 0.13,
            INFY: 0.18,
            TCS: 0.14,
            LT: 0.11,
            ITC: 0.1,
            CASH: 0.05,
          },
        ],
      ];
  const dates = [];
  for (
    let ts = Date.UTC(2025, 0, 2);
    ts <= Date.UTC(2026, 10, 30);
    ts += 86400000
  ) {
    const d = new Date(ts);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6)
      dates.push(d.toISOString().slice(0, 10));
  }
  const events = [
    { i: 46, type: "deposit", amount: 45000 },
    { i: 105, type: "deposit", amount: 30000 },
    { i: 180, type: "deposit", amount: 50000 },
    { i: 240, type: "withdrawal", amount: 25000 },
    { i: 295, type: "deposit", amount: 35000 },
    { i: 360, type: "deposit", amount: 45000 },
    { i: 420, type: "deposit", amount: 40000 },
    { i: 465, type: "deposit", amount: 30000 },
    { i: 110, type: "dividend", amount: 6500 },
    { i: 190, type: "fee", amount: 4200 },
    { i: 265, type: "dividend", amount: 9000 },
    { i: 385, type: "fee", amount: 5100 },
    { i: 435, type: "dividend", amount: 7500 },
  ];
  const cashFlows = events
    .filter((e) => e.i < dates.length)
    .map((e, j) => ({
      id: "CF-" + String(j + 1).padStart(3, "0"),
      date: dates[e.i],
      type: e.type,
      amount: e.amount,
      description:
        e.type === "fee"
          ? "Recorded fee, already reflected in closing value"
          : e.type === "dividend"
            ? "Recorded dividend, retained inside portfolio"
            : "Synthetic external " + e.type,
    }));
  let value = 1600000,
    index = 100;
  const valuations = dates.map((date, i) => {
    if (i) {
      const r =
        0.00038 +
        Math.sin(i / 19) * 0.0023 +
        Math.cos(i / 7) * 0.0014 +
        (i > 200 && i < 255 ? -0.0011 : 0);
      value *= 1 + (balanced ? r * 0.77 : r);
      index *=
        1 + 0.0003 + Math.sin(i / 26) * 0.0018 + Math.cos(i / 8) * 0.0012;
      for (const flow of cashFlows.filter((f) => f.date === date)) {
        if (flow.type === "deposit") value += flow.amount;
        else if (flow.type === "withdrawal" || flow.type === "fee")
          value -= flow.amount;
        else value += flow.amount;
      }
    }
    return {
      date,
      value: Number(value.toFixed(2)),
      benchmarkIndex: Number(index.toFixed(6)),
    };
  });
  const total = valuations.at(-1).value * (incomplete ? 1.025 : 1),
    positions = fundSpecs.map(([instrumentId, name, weight], i) => ({
      positionId: "P-" + (i + 1),
      instrumentId,
      name,
      kind:
        String(instrumentId).includes("ETF") || String(name).includes("ETF")
          ? "etf"
          : "fund",
      value: Number((total * weight).toFixed(2)),
      account: i % 2 ? "Investment account B" : "Investment account A",
      asOf,
    }));
  const direct = balanced
    ? [
        ["ITC", 0.05],
        ["CASH", 0.24],
      ]
    : [
        ["HDFCBANK", 0.08],
        ["RELIANCE", 0.06],
        ["INFY", 0.04],
        ["CASH", 0.09],
      ];
  for (const [symbol, weight] of direct) {
    const [name, sector] = issuers[symbol];
    positions.push({
      positionId: "P-" + (positions.length + 1),
      instrumentId: symbol === "CASH" ? "CASH:INR" : "NSE:" + symbol,
      name: symbol === "CASH" ? "Cash balance" : name,
      kind: symbol === "CASH" ? "cash" : "stock",
      value: Number((total * weight).toFixed(2)),
      sector,
      account: "Investment account A",
      asOf,
    });
  }
  // Keep the snapshot exactly reconciled after independent monetary rounding.
  positions.at(-1).value = Number(
    (total - positions.slice(0, -1).reduce((s, p) => s + p.value, 0)).toFixed(
      2,
    ),
  );
  const fundHoldings = [];
  for (const [fundId, , , weights] of fundSpecs) {
    if (incomplete && fundId === "F:QUALITY") continue;
    for (const [symbol, weight] of Object.entries(weights)) {
      const [name, sector] = issuers[symbol];
      fundHoldings.push({
        fundId,
        underlyingId: symbol === "CASH" ? "CASH:INR" : "NSE:" + symbol,
        name,
        sector,
        assetClass: symbol === "CASH" ? "cash" : "equity",
        weight,
        asOf: incomplete && fundId === "F:CEDAR" ? "2026-08-31" : "2026-11-15",
      });
    }
  }
  return {
    version: 1,
    name: scenarios.find((s) => s.id === id)?.name ?? scenarios[0].name,
    currency: "INR",
    benchmarkLabel: "Illustrative market index",
    benchmarkKind: incomplete ? "price-only" : "illustrative",
    synthetic: true,
    positions,
    fundHoldings,
    valuations: incomplete
      ? valuations.filter((v) => v.date !== dates[180])
      : valuations,
    cashFlows,
  };
}
