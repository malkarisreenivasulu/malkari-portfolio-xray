import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyzePortfolio,
  lookThrough,
  performance,
  xirr,
  validateDataset,
  parseCSV,
  toCSV,
  parseDatasetJSON,
  day,
} from "../src/index";
import type { Dataset } from "../src/index";
const near = (a: number | null, b: number, epsilon = 1e-8) =>
  assert.ok(a !== null && Math.abs(a - b) < epsilon, `${a} != ${b}`);
const fixture = (): Dataset => ({
  version: 1,
  name: "Fixture",
  currency: "INR",
  benchmarkLabel: "Test TRI",
  benchmarkKind: "total-return",
  synthetic: true,
  positions: [
    {
      positionId: "p1",
      instrumentId: "F1",
      name: "Fund 1",
      kind: "fund",
      value: 600,
      asOf: "2026-01-01",
    },
    {
      positionId: "p2",
      instrumentId: "F2",
      name: "Fund 2",
      kind: "fund",
      value: 300,
      asOf: "2026-01-01",
    },
    {
      positionId: "p3",
      instrumentId: "A",
      name: "A",
      kind: "stock",
      value: 100,
      sector: "Tech",
      asOf: "2026-01-01",
    },
  ],
  fundHoldings: [
    {
      fundId: "F1",
      underlyingId: "A",
      name: "A",
      sector: "Tech",
      assetClass: "equity",
      weight: 0.5,
      asOf: "2025-12-31",
    },
    {
      fundId: "F1",
      underlyingId: "B",
      name: "B",
      sector: "Bank",
      assetClass: "equity",
      weight: 0.3,
      asOf: "2025-12-31",
    },
    {
      fundId: "F2",
      underlyingId: "A",
      name: "A",
      sector: "Tech",
      assetClass: "equity",
      weight: 0.2,
      asOf: "2025-12-31",
    },
    {
      fundId: "F2",
      underlyingId: "C",
      name: "C",
      sector: "Health",
      assetClass: "equity",
      weight: 0.8,
      asOf: "2025-12-31",
    },
  ],
  valuations: [],
  cashFlows: [],
});
test("look-through conserves total value and never rescales incomplete snapshots", () => {
  const r = lookThrough(fixture());
  near(r.total, 1000);
  near(r.unreportedValue, 120);
  near(r.coverage, 0.88);
  near(r.exposures.find((e) => e.id === "A")!.value, 460);
  near(r.knownValue + r.unreportedValue, r.total);
  near(r.repeatedValue, 460);
  near(r.overlaps[0].knownOverlap, 0.2);
  assert.equal(r.exposures.find((e) => e.id === "A")!.paths.length, 3);
  near(
    r.sectors.reduce((s, x) => s + x.weight, 0),
    1,
  );
});
test("duplicated accounts consolidate one source, while duplicate positions reject", () => {
  const f = fixture();
  f.positions.push({
    ...f.positions[0],
    positionId: "another-account",
    value: 100,
  });
  const r = lookThrough(f);
  assert.equal(
    r.exposures
      .find((e) => e.id === "A")!
      .paths.filter((p) => p.sourceId === "F1").length,
    1,
  );
  assert.throws(() =>
    validateDataset({ ...f, positions: [...f.positions, f.positions[0]] }),
  );
});
test("latest eligible fund date wins; future snapshots and missing holdings stay unknown", () => {
  const f = fixture();
  f.fundHoldings.push({ ...f.fundHoldings[0], weight: 1, asOf: "2026-02-01" });
  near(lookThrough(f).exposures.find((e) => e.id === "A")!.value, 460);
  f.fundHoldings = f.fundHoldings.filter((h) => h.fundId !== "F2");
  assert.equal(lookThrough(f).overlaps[0].knownOverlap, null);
  near(lookThrough(f).unreportedValue, 420);
});
test("stale and conflicting classifications produce explicit issues", () => {
  const f = fixture();
  f.fundHoldings = f.fundHoldings.map((h) => ({ ...h, asOf: "2025-08-01" }));
  f.fundHoldings[2].sector = "Different";
  const r = lookThrough(f);
  assert.ok(r.issues.some((i) => i.code === "stale-holdings"));
  assert.ok(r.issues.some((i) => i.code === "classification-conflict"));
  assert.equal(r.exposures.find((e) => e.id === "A")!.sector, "Unclassified");
  assert.equal(r.exposures.find((e) => e.id === "A")!.assetClass, "equity");
});
test("cash and other assets count as mapped but not repeated equity overlap", () => {
  const f = fixture();
  f.fundHoldings[0].assetClass = "cash";
  const r = lookThrough(f);
  assert.ok(r.issues.some((i) => i.code === "classification-conflict"));
  near(r.overlaps[0].knownOverlap, 0);
});
test("same-date end-of-day deposits are excluded from period returns and matched into benchmark units", () => {
  const f = fixture();
  f.valuations = [
    { date: "2025-01-01", value: 100, benchmarkIndex: 100 },
    { date: "2025-01-02", value: 160, benchmarkIndex: 110 },
    { date: "2025-01-03", value: 176, benchmarkIndex: 121 },
  ];
  f.cashFlows = [{ id: "d", date: "2025-01-02", type: "deposit", amount: 50 }];
  const r = performance(f);
  near(r.twr, 0.21);
  near(r.netGain, 26);
  near(r.benchmarkEnding, 176);
  near(r.benchmarkGap, 0);
  near(r.points.at(-1)!.netCapital, 150);
});
test("fees and retained dividends explain the bridge without double-counting external flows", () => {
  const f = fixture();
  f.valuations = [
    { date: "2025-01-01", value: 100, benchmarkIndex: 100 },
    { date: "2026-01-01", value: 112, benchmarkIndex: 110 },
  ];
  f.cashFlows = [
    { id: "f", date: "2025-06-01", type: "fee", amount: 3 },
    { id: "d", date: "2025-06-02", type: "dividend", amount: 5 },
  ];
  const r = performance(f);
  near(r.netGain, 12);
  near(r.residualGain, 10);
  near(r.twr, 0.12);
  near(r.irr.rate, 0.12);
});
test("missing a flow-date valuation disables TWR and benchmark but still tracks known capital", () => {
  const f = fixture();
  f.valuations = [
    { date: "2025-01-01", value: 100, benchmarkIndex: 100 },
    { date: "2026-01-01", value: 170, benchmarkIndex: 110 },
  ];
  f.cashFlows = [{ id: "d", date: "2025-06-01", type: "deposit", amount: 50 }];
  const r = performance(f);
  assert.equal(r.twr, null);
  assert.equal(r.benchmarkEnding, null);
  near(r.netGain, 20);
  near(r.points.at(-1)!.netCapital, 150);
  assert.ok(r.issues.some((i) => i.code === "unvalued-flow"));
});
test("opening-date transactions are already absorbed; window dates are explicit", () => {
  const f = fixture();
  f.valuations = [
    { date: "2025-01-01", value: 100 },
    { date: "2025-06-01", value: 110 },
    { date: "2026-01-01", value: 121 },
  ];
  f.cashFlows = [{ id: "d", date: "2025-06-01", type: "deposit", amount: 10 }];
  const r = performance(f, "2025-06-01");
  near(r.twr, 0.1);
  assert.equal(r.deposits, 0);
  assert.equal(r.from, "2025-06-01");
});
test("zero opening values and impossible end-of-day adjustments never manufacture returns", () => {
  const f = fixture();
  f.valuations = [
    { date: "2025-01-01", value: 0 },
    { date: "2026-01-01", value: 100 },
  ];
  assert.equal(performance(f).twr, null);
  f.valuations[0].value = 100;
  f.cashFlows = [{ id: "d", date: "2026-01-01", type: "deposit", amount: 200 }];
  assert.equal(performance(f).twr, null);
});
test("XIRR matches a one-year reference and reports multiple annual roots", () => {
  near(
    xirr([
      { date: "2025-01-01", amount: -100 },
      { date: "2026-01-01", amount: 110 },
    ]).rate,
    0.1,
  );
  const multiple = xirr([
    { date: "2023-01-01", amount: -100 },
    { date: "2024-01-01", amount: 230 },
    { date: "2024-12-31", amount: -132 },
  ]);
  assert.equal(multiple.status, "multiple");
  near(multiple.candidates[0], 0.1);
  near(multiple.candidates[1], 0.2);
  assert.equal(multiple.rate, null);
  assert.equal(
    xirr([{ date: "2025-01-01", amount: 100 }]).status,
    "insufficient",
  );
  near(
    xirr([
      { date: "2025-01-01", amount: -1e-200 },
      { date: "2026-01-01", amount: 1.1e-200 },
    ]).rate,
    0.1,
  );
});
test("XIRR handles same-date cancellation and rejects invalid dates/amounts", () => {
  assert.equal(
    xirr([
      { date: "2025-01-01", amount: -100 },
      { date: "2025-01-01", amount: 100 },
    ]).status,
    "insufficient",
  );
  assert.throws(() => xirr([{ date: "2025-02-30", amount: -100 }]));
  assert.throws(() => xirr([{ date: "2025-01-01", amount: Infinity }]));
});
test("invalid schema, weights, dates, currency and mixed snapshot dates reject transactionally", () => {
  const f = fixture();
  assert.throws(() => validateDataset({ ...f, currency: "USD" } as any));
  assert.throws(() =>
    validateDataset({
      ...f,
      positions: f.positions.map((p, i) =>
        i ? { ...p, asOf: "2026-01-02" } : p,
      ),
    }),
  );
  assert.throws(() =>
    validateDataset({
      ...f,
      fundHoldings: f.fundHoldings.map((h) => ({ ...h, weight: 0.9 })),
    }),
  );
  assert.throws(() => day("2026-02-29"));
  assert.throws(() =>
    validateDataset({ ...f, positions: [{ ...f.positions[0], value: -1 }] }),
  );
  const copy = validateDataset(f);
  copy.positions[0].value = 1;
  assert.equal(f.positions[0].value, 600);
});
test("CSV supports quotes/commas and preserves unknown fields as absent", () => {
  const f = fixture();
  f.positions[0].name = 'A, "quoted" name';
  const csv = toCSV("positions", f.positions);
  assert.deepEqual(parseCSV("positions", csv), f.positions);
  assert.throws(() =>
    parseCSV(
      "positions",
      "positionId,instrumentId,name,kind,value,asOf\np,x,X,stock,=1+1,2026-01-01",
    ),
  );
  assert.throws(() => parseCSV("valuations", 'date,value\n2025-01-01,"100'));
  assert.throws(() =>
    parseCSV("valuations", "date,date,value\n2025-01-01,2025-01-01,100"),
  );
});
test("CSV exports neutralize formula-prefixed text; JSON strips arbitrary credential fields", () => {
  const f = fixture();
  f.positions[0].name = '=HYPERLINK("bad")';
  assert.match(toCSV("positions", f.positions), /'=HYPERLINK/);
  const raw = JSON.stringify({
    ...f,
    apiKey: "NEVER_EXPORT",
    positions: f.positions.map((p) => ({ ...p, secret: "NEVER_EXPORT" })),
  });
  assert.equal(
    JSON.stringify(parseDatasetJSON(raw)).includes("NEVER_EXPORT"),
    false,
  );
});
test("snapshot reconciliation and missing-ledger assumptions remain visible", () => {
  const f = fixture();
  f.valuations = [
    { date: "2025-01-01", value: 100 },
    { date: "2026-01-01", value: 110 },
  ];
  const r = analyzePortfolio(f);
  assert.ok(r.issues.some((i) => i.code === "snapshot-reconciliation"));
  assert.ok(r.issues.some((i) => i.code === "ledger-confirmation"));
});

test("all three public scenarios are valid, deterministic and transparently incomplete where intended", async () => {
  const { demoDataset } = await import("../demo/data.js");
  for (const id of ["overlap", "balanced", "incomplete"]) {
    const data = demoDataset(id),
      result = analyzePortfolio(data);
    assert.deepEqual(data, demoDataset(id));
    near(
      result.lookThrough.knownValue + result.lookThrough.unreportedValue,
      result.lookThrough.total,
      1e-6,
    );
    if (id === "balanced") near(result.lookThrough.coverage, 1);
    if (id === "incomplete") {
      assert.equal(result.performance.twr, null);
      assert.equal(result.performance.benchmarkEnding, null);
      assert.ok(
        result.issues.some((i) => i.code === "snapshot-reconciliation"),
      );
    } else near(result.lookThrough.total, data.valuations.at(-1).value, 0.02);
  }
});
test("a withdrawal beyond hypothetical benchmark wealth disables the matched comparison", () => {
  const f = fixture();
  f.valuations = [
    { date: "2025-01-01", value: 100, benchmarkIndex: 100 },
    { date: "2026-01-01", value: 150, benchmarkIndex: 10 },
  ];
  f.cashFlows = [
    { id: "w", date: "2026-01-01", type: "withdrawal", amount: 200 },
  ];
  assert.equal(performance(f).benchmarkEnding, null);
});
