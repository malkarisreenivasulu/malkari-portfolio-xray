import type {
  Dataset,
  Position,
  FundHolding,
  Valuation,
  CashFlow,
} from "./types.js";
export function day(date: string): number {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    throw new TypeError("Dates must be YYYY-MM-DD.");
  const value = Date.parse(date + "T00:00:00Z");
  if (
    !Number.isFinite(value) ||
    new Date(value).toISOString().slice(0, 10) !== date
  )
    throw new TypeError("Invalid calendar date.");
  return value / 86400000;
}
function text(v: unknown, label: string, max = 120): string {
  if (typeof v !== "string" || !v.trim() || v.length > max)
    throw new TypeError(`${label} must contain 1–${max} characters.`);
  return v.trim();
}
function amount(v: unknown, label: string, allowZero = true): number {
  if (
    typeof v !== "number" ||
    !Number.isFinite(v) ||
    v < 0 ||
    (!allowZero && v === 0) ||
    v > 1e15
  )
    throw new RangeError(
      `${label} must be finite, nonnegative and at most 10^15.`,
    );
  return v;
}
function rows<T>(v: readonly T[], max: number, label: string): readonly T[] {
  if (!Array.isArray(v) || v.length > max)
    throw new RangeError(`${label} must be an array with at most ${max} rows.`);
  return v;
}
function unique(ids: string[], label: string) {
  if (new Set(ids).size !== ids.length)
    throw new TypeError(`${label} must be unique.`);
}
export function validatePositions(input: readonly Position[]): Position[] {
  const result = rows(input, 500, "Positions").map((p) => {
    if (!p || !["stock", "fund", "etf", "cash"].includes(p.kind))
      throw new TypeError("Invalid position kind.");
    day(p.asOf);
    return {
      positionId: text(p.positionId, "Position ID", 80),
      instrumentId: text(p.instrumentId, "Instrument ID", 80),
      name: text(p.name, "Position name"),
      kind: p.kind,
      value: amount(p.value, "Position value"),
      asOf: p.asOf,
      ...(p.sector === undefined
        ? {}
        : { sector: text(p.sector, "Sector", 80) }),
      ...(p.account === undefined
        ? {}
        : { account: text(p.account, "Account", 80) }),
    };
  });
  unique(
    result.map((p) => p.positionId),
    "Position IDs",
  );
  if (result.length && new Set(result.map((p) => p.asOf)).size !== 1)
    throw new TypeError("Positions must share one valuation date.");
  const kind = new Map<string, string>();
  for (const p of result) {
    if (kind.has(p.instrumentId) && kind.get(p.instrumentId) !== p.kind)
      throw new TypeError("One instrument cannot have conflicting kinds.");
    kind.set(p.instrumentId, p.kind);
  }
  if (result.reduce((s, p) => s + p.value, 0) > 1e15)
    throw new RangeError("Portfolio value exceeds supported range.");
  return result;
}
export function validateFundHoldings(
  input: readonly FundHolding[],
): FundHolding[] {
  const sums = new Map<string, number>();
  const result = rows(input, 10000, "Fund holdings").map((h) => {
    if (!h || !["equity", "cash", "other"].includes(h.assetClass))
      throw new TypeError("Invalid underlying asset class.");
    day(h.asOf);
    const weight = amount(h.weight, "Fund weight");
    if (weight > 1)
      throw new RangeError(
        "Fund weights are decimals from 0 to 1, not percentages.",
      );
    const fundId = text(h.fundId, "Fund ID", 80),
      key = fundId + "\u0000" + h.asOf;
    sums.set(key, (sums.get(key) ?? 0) + weight);
    return {
      fundId,
      underlyingId: text(h.underlyingId, "Underlying ID", 80),
      name: text(h.name, "Underlying name"),
      sector: text(h.sector, "Sector", 80),
      assetClass: h.assetClass,
      weight,
      asOf: h.asOf,
    };
  });
  unique(
    result.map((h) => JSON.stringify([h.fundId, h.asOf, h.underlyingId])),
    "Fund/date/underlying rows",
  );
  for (const sum of sums.values())
    if (sum > 1 + 1e-10)
      throw new RangeError("A fund snapshot cannot exceed 100% weight.");
  return result;
}
export function validateValuations(input: readonly Valuation[]): Valuation[] {
  const result = rows(input, 5000, "Valuations").map((v) => {
    if (!v) throw new TypeError("Invalid valuation.");
    day(v.date);
    return {
      date: v.date,
      value: amount(v.value, "Closing valuation"),
      ...(v.benchmarkIndex === undefined
        ? {}
        : {
            benchmarkIndex: amount(v.benchmarkIndex, "Benchmark index", false),
          }),
    };
  });
  for (let i = 1; i < result.length; i++)
    if (result[i].date <= result[i - 1].date)
      throw new TypeError("Valuation dates must be unique and ascending.");
  return result;
}
export function validateCashFlows(input: readonly CashFlow[]): CashFlow[] {
  const result = rows(input, 5000, "Cash flows").map((f) => {
    if (!f || !["deposit", "withdrawal", "fee", "dividend"].includes(f.type))
      throw new TypeError("Invalid cash-flow type.");
    day(f.date);
    return {
      id: text(f.id, "Cash-flow ID", 80),
      date: f.date,
      type: f.type,
      amount: amount(f.amount, "Cash-flow amount", false),
      ...(f.description === undefined
        ? {}
        : { description: text(f.description, "Description", 200) }),
    };
  });
  unique(
    result.map((f) => f.id),
    "Cash-flow IDs",
  );
  return result.sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  );
}
export function validateDataset(input: Dataset): Dataset {
  if (
    !input ||
    input.version !== 1 ||
    input.currency !== "INR" ||
    !["illustrative", "total-return", "price-only"].includes(
      input.benchmarkKind,
    ) ||
    typeof input.synthetic !== "boolean"
  )
    throw new TypeError(
      "Unsupported dataset schema. Version 1 supports INR only.",
    );
  const positions = validatePositions(input.positions);
  if (!positions.length || positions.every((p) => !p.value))
    throw new TypeError("Provide at least one positive-value position.");
  return {
    version: 1,
    name: text(input.name, "Portfolio name"),
    currency: "INR",
    benchmarkLabel: text(input.benchmarkLabel, "Benchmark label"),
    benchmarkKind: input.benchmarkKind,
    synthetic: input.synthetic,
    positions,
    fundHoldings: validateFundHoldings(input.fundHoldings),
    valuations: validateValuations(input.valuations),
    cashFlows: validateCashFlows(input.cashFlows),
  };
}
