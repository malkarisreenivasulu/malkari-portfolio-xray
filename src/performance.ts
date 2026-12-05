import type {
  IRRCashFlow,
  IRRResult,
  Dataset,
  Performance,
  Issue,
} from "./types.js";
import { day, validateDataset } from "./validate.js";
const RANGE: [number, number] = [-0.9999, 10000];
/** Bracketed log-rate search; reports multiple discovered roots instead of choosing one. ACT/365. */
export function xirr(input: readonly IRRCashFlow[]): IRRResult {
  if (!Array.isArray(input) || input.length > 10002)
    throw new RangeError("At most 10,002 IRR cash flows.");
  const sums = new Map<string, number>();
  for (const f of input) {
    day(f.date);
    if (!Number.isFinite(f.amount) || Math.abs(f.amount) > 1e15)
      throw new TypeError("Invalid IRR amount.");
    sums.set(f.date, (sums.get(f.date) ?? 0) + f.amount);
  }
  const flows = [...sums]
    .filter(([, a]) => a !== 0)
    .sort((a, b) => a[0].localeCompare(b[0]));
  const base = {
    candidates: [] as number[],
    rate: null,
    status: "insufficient" as IRRResult["status"],
    reason: "Need positive and negative flows on distinct dates.",
    searchRange: [...RANGE] as [number, number],
  };
  if (
    flows.length < 2 ||
    !flows.some(([, a]) => a < 0) ||
    !flows.some(([, a]) => a > 0)
  )
    return base;
  const origin = day(flows[0][0]),
    terms = flows.map(([date, a]) => ({ a, t: (day(date) - origin) / 365 }));
  const npv = (y: number) => {
    const shift = Math.max(...terms.map((f) => -y * f.t));
    let sum = 0;
    for (const f of terms) sum += f.a * Math.exp(-y * f.t - shift);
    return sum;
  };
  const low = Math.log1p(RANGE[0]),
    high = Math.log1p(RANGE[1]),
    steps = 512,
    roots: number[] = [];
  let prevY = low,
    prev = npv(low);
  const add = (y: number) => {
    const r = Math.expm1(y);
    if (
      !roots.some((old) => Math.abs(old - r) < 1e-7 * Math.max(1, Math.abs(r)))
    )
      roots.push(r);
  };
  for (let i = 1; i <= steps; i++) {
    const y = low + ((high - low) * i) / steps,
      value = npv(y);
    if (prev === 0) add(prevY);
    if (value === 0) add(y);
    if (prev !== 0 && value !== 0 && Math.sign(prev) !== Math.sign(value)) {
      let a = prevY,
        b = y,
        fa = prev;
      for (let n = 0; n < 90; n++) {
        const m = (a + b) / 2,
          fm = npv(m);
        if (fm === 0) {
          a = b = m;
          break;
        }
        if (Math.sign(fm) === Math.sign(fa)) {
          a = m;
          fa = fm;
        } else b = m;
      }
      add((a + b) / 2);
    }
    prevY = y;
    prev = value;
  }
  roots.sort((a, b) => a - b);
  return {
    rate: roots.length === 1 ? roots[0] : null,
    candidates: roots,
    status:
      roots.length === 1 ? "ok" : roots.length > 1 ? "multiple" : "not-found",
    reason:
      roots.length === 1
        ? "One bracketed annualized root found in the declared search range."
        : roots.length > 1
          ? "Multiple roots found; no single XIRR is reported."
          : "No bracketed root found in the declared search range.",
    searchRange: [...RANGE],
  };
}
export function performance(input: Dataset, from?: string): Performance {
  return performanceFromValidated(validateDataset(input), from);
}
export function performanceFromValidated(
  data: Dataset,
  from?: string,
): Performance {
  if (from !== undefined) day(from);
  const valuations = data.valuations.filter((v) => !from || v.date >= from),
    issues: Issue[] = [];
  const empty: Performance = {
    from: valuations[0]?.date ?? null,
    to: valuations.at(-1)?.date ?? null,
    opening: valuations[0]?.value ?? null,
    ending: valuations.at(-1)?.value ?? null,
    deposits: 0,
    withdrawals: 0,
    dividends: 0,
    fees: 0,
    netGain: null,
    residualGain: null,
    twr: null,
    twrReason: "Need at least two closing valuations.",
    irr: xirr([]),
    benchmarkEnding: null,
    benchmarkGap: null,
    points: [],
    issues,
  };
  if (valuations.length < 2) {
    issues.push({
      code: "missing-valuations",
      severity: "warning",
      title: "Performance history is incomplete",
      detail:
        "At least two closing valuations and a complete cash-flow ledger are required. No return is invented.",
      source: "valuations",
    });
    return empty;
  }
  const first = valuations[0],
    last = valuations.at(-1)!,
    inPeriod = data.cashFlows.filter(
      (f) => f.date > first.date && f.date <= last.date,
    ),
    external = inPeriod.filter(
      (f) => f.type === "deposit" || f.type === "withdrawal",
    ),
    byDate = new Map<string, number>(),
    dates = new Set(valuations.map((v) => v.date));
  for (const f of external)
    byDate.set(
      f.date,
      (byDate.get(f.date) ?? 0) + (f.type === "deposit" ? f.amount : -f.amount),
    );
  for (const f of inPeriod) {
    if (f.type === "deposit") empty.deposits += f.amount;
    else if (f.type === "withdrawal") empty.withdrawals += f.amount;
    else if (f.type === "fee") empty.fees += f.amount;
    else empty.dividends += f.amount;
  }
  if (data.cashFlows.some((f) => f.date === first.date))
    issues.push({
      code: "opening-flows",
      severity: "info",
      title: "Opening-date entries are already in opening value",
      detail: `Entries on ${first.date} are not counted again in the selected period.`,
      source: "cashFlows",
    });
  let validTWR = true,
    reason = "",
    growth = 1;
  for (const f of external)
    if (!dates.has(f.date)) {
      validTWR = false;
      reason = "An external flow has no same-date closing valuation.";
    }
  if (!validTWR)
    issues.push({
      code: "unvalued-flow",
      severity: "warning",
      title: "A flow date has no closing valuation",
      detail:
        "Time-weighted return is unavailable under the end-of-day convention. Missing valuations are not interpolated.",
      source: "valuations/cashFlows",
    });
  let benchmarkValid =
      valuations.every((v) => v.benchmarkIndex !== undefined) &&
      external.every((f) => dates.has(f.date)),
    units = benchmarkValid ? first.value / first.benchmarkIndex! : 0,
    capital = first.value,
    externalIndex = 0;
  for (let i = 0; i < valuations.length; i++) {
    const v = valuations[i],
      flow = i ? (byDate.get(v.date) ?? 0) : 0;
    if (i) {
      const previous = valuations[i - 1].value,
        adjusted = v.value - flow;
      if (previous <= 0 || adjusted < 0) {
        validTWR = false;
        reason =
          previous <= 0
            ? "A return period starts from zero value."
            : "A closing value is smaller than its end-of-day net deposit.";
      } else if (validTWR) growth *= adjusted / previous;
      if (!Number.isFinite(growth)) {
        validTWR = false;
        reason = "Return arithmetic overflow.";
      }
      while (
        externalIndex < external.length &&
        external[externalIndex].date <= v.date
      ) {
        const f = external[externalIndex++];
        capital += f.type === "deposit" ? f.amount : -f.amount;
      }
      if (benchmarkValid) {
        units += flow / v.benchmarkIndex!;
        if (units < 0) {
          benchmarkValid = false;
          units = 0;
        }
      }
    }
    empty.points.push({
      date: v.date,
      value: v.value,
      netCapital: capital,
      benchmarkValue: benchmarkValid ? units * v.benchmarkIndex! : null,
      growth: validTWR ? growth - 1 : null,
      benchmarkGrowth: benchmarkValid
        ? v.benchmarkIndex! / first.benchmarkIndex! - 1
        : null,
    });
  }
  if (!validTWR) {
    for (const point of empty.points) point.growth = null;
    if (!issues.some((i) => i.code === "unvalued-flow"))
      issues.push({
        code: "invalid-return-period",
        severity: "warning",
        title: "TWR cannot be calculated for this ledger",
        detail: reason,
        source: "valuations/cashFlows",
      });
  }
  if (!benchmarkValid) {
    for (const point of empty.points) {
      point.benchmarkValue = null;
      point.benchmarkGrowth = null;
    }
    issues.push({
      code: "benchmark-unavailable",
      severity: "warning",
      title: "Benchmark comparison is unavailable",
      detail:
        "Provide an index on every valuation/flow date and enough hypothetical benchmark wealth for withdrawals. No missing index values are guessed.",
      source: "valuations",
    });
  }
  if (data.benchmarkKind === "price-only")
    issues.push({
      code: "price-benchmark",
      severity: "warning",
      title: "Benchmark excludes reinvested distributions",
      detail:
        "The supplied benchmark is labeled price-only. Comparing it with a portfolio including income is not like-for-like.",
      source: "benchmarkKind",
    });
  const irrFlows = [
      { date: first.date, amount: -first.value },
      ...external.map((f) => ({
        date: f.date,
        amount: f.type === "deposit" ? -f.amount : f.amount,
      })),
      { date: last.date, amount: last.value },
    ],
    irr = xirr(irrFlows);
  if (irr.status !== "ok")
    issues.push({
      code: "irr-unavailable",
      severity: "warning",
      title: "No single XIRR is reported",
      detail: irr.reason,
      source: "valuations/cashFlows",
    });
  const netGain = last.value - first.value - empty.deposits + empty.withdrawals,
    benchmarkEnding = benchmarkValid
      ? empty.points.at(-1)!.benchmarkValue
      : null;
  return {
    ...empty,
    netGain,
    residualGain: netGain - empty.dividends + empty.fees,
    twr: validTWR ? growth - 1 : null,
    twrReason: validTWR
      ? "Geometrically linked closing returns; external flows are at end of day."
      : reason,
    irr,
    benchmarkEnding,
    benchmarkGap:
      benchmarkEnding === null ? null : last.value - benchmarkEnding,
    issues,
  };
}
