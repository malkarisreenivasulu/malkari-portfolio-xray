export * from "./types.js";
export * from "./validate.js";
export * from "./exposure.js";
export * from "./performance.js";
export * from "./csv.js";
import type { Dataset, Analysis, Issue } from "./types.js";
import { validateDataset } from "./validate.js";
import { exposureFromValidated } from "./exposure.js";
import { performanceFromValidated } from "./performance.js";
export const version = "0.1.0";
export function analyzePortfolio(input: Dataset, from?: string): Analysis {
  const data = validateDataset(input),
    lookThrough = exposureFromValidated(data),
    performance = performanceFromValidated(data, from),
    issues: Issue[] = [...lookThrough.issues, ...performance.issues],
    last = data.valuations.at(-1);
  if (
    last &&
    (last.date !== lookThrough.asOf ||
      Math.abs(last.value - lookThrough.total) >
        Math.max(1, lookThrough.total * 1e-8))
  )
    issues.push({
      code: "snapshot-reconciliation",
      severity: "warning",
      title: "Positions and the closing valuation do not reconcile",
      detail: `Positions total ${lookThrough.total.toFixed(2)} on ${lookThrough.asOf}; last valuation is ${last.value.toFixed(2)} on ${last.date}. Returns describe the supplied valuation series, not a reconciled holdings history.`,
      source: "positions/valuations",
    });
  if (!data.cashFlows.length)
    issues.push({
      code: "ledger-confirmation",
      severity: "warning",
      title: "No cash-flow ledger was supplied",
      detail:
        "Returns assume no external flows. Confirm this assumption before relying on them.",
      source: "cashFlows",
    });
  return { lookThrough, performance, issues };
}
