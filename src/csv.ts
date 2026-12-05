import type {
  Dataset,
  Position,
  FundHolding,
  Valuation,
  CashFlow,
} from "./types.js";
import {
  validatePositions,
  validateFundHoldings,
  validateValuations,
  validateCashFlows,
  validateDataset,
} from "./validate.js";
export type CSVKind = "positions" | "fundHoldings" | "valuations" | "cashFlows";
export const csvHeaders: Record<CSVKind, readonly string[]> = {
  positions: [
    "positionId",
    "instrumentId",
    "name",
    "kind",
    "value",
    "sector",
    "account",
    "asOf",
  ],
  fundHoldings: [
    "fundId",
    "underlyingId",
    "name",
    "sector",
    "assetClass",
    "weight",
    "asOf",
  ],
  valuations: ["date", "value", "benchmarkIndex"],
  cashFlows: ["id", "date", "type", "amount", "description"],
};
/** Restricted-size RFC-style CSV reader with quoted commas, quotes and newlines. No spreadsheet evaluation. */
export function readCSV(text: string): string[][] {
  if (typeof text !== "string" || text.length > 5_000_000)
    throw new RangeError("CSV input is limited to 5 million characters.");
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false,
    closed = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else cell += c;
    } else if (c === '"') {
      if (cell || closed) throw new TypeError("Malformed CSV quoting.");
      quoted = true;
    } else if (c === ",") {
      row.push(cell);
      cell = "";
      closed = false;
    } else if (c === "\r" || c === "\n") {
      if (c === "\r" && source[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((s) => s.trim())) rows.push(row);
      row = [];
      cell = "";
      closed = false;
    } else {
      if (closed && !/\s/.test(c))
        throw new TypeError("Characters after a quoted CSV cell.");
      if (!closed) cell += c;
    }
    if (rows.length > 10001) throw new RangeError("CSV row limit exceeded.");
  }
  if (quoted) throw new TypeError("Unclosed CSV quote.");
  row.push(cell);
  if (row.some((s) => s.trim())) rows.push(row);
  return rows;
}
function number(text: string, label: string): number {
  if (
    !text.trim() ||
    !/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(text.trim())
  )
    throw new TypeError(
      `Invalid numeric ${label}. Use plain numbers without currency/grouping symbols.`,
    );
  const value = Number(text);
  if (!Number.isFinite(value)) throw new TypeError(`Nonfinite ${label}.`);
  return value;
}
export function parseCSV(kind: "positions", text: string): Position[];
export function parseCSV(kind: "fundHoldings", text: string): FundHolding[];
export function parseCSV(kind: "valuations", text: string): Valuation[];
export function parseCSV(kind: "cashFlows", text: string): CashFlow[];
export function parseCSV(
  kind: CSVKind,
  text: string,
): Position[] | FundHolding[] | Valuation[] | CashFlow[] {
  const rows = readCSV(text),
    headers = rows.shift()?.map((s) => s.trim()) ?? [],
    supported = csvHeaders[kind];
  if (
    !supported ||
    !headers.length ||
    new Set(headers).size !== headers.length ||
    headers.some((h) => !supported.includes(h))
  )
    throw new TypeError("Unsupported or duplicate CSV headers.");
  const optional =
    kind === "positions"
      ? ["sector", "account"]
      : kind === "valuations"
        ? ["benchmarkIndex"]
        : kind === "cashFlows"
          ? ["description"]
          : [];
  if (supported.some((h) => !optional.includes(h) && !headers.includes(h)))
    throw new TypeError(`Missing required ${kind} CSV headers.`);
  const result = rows.map((cells) => {
    if (cells.length !== headers.length)
      throw new TypeError("CSV row width does not match headers.");
    const row: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      const v = cells[i].trim();
      if (!v && optional.includes(h)) return;
      row[h] = ["value", "weight", "benchmarkIndex", "amount"].includes(h)
        ? number(v, h)
        : v;
    });
    return row;
  });
  switch (kind) {
    case "positions":
      return validatePositions(result as unknown as Position[]);
    case "fundHoldings":
      return validateFundHoldings(result as unknown as FundHolding[]);
    case "valuations":
      return validateValuations(result as unknown as Valuation[]);
    case "cashFlows":
      return validateCashFlows(result as unknown as CashFlow[]);
  }
}
function escape(value: unknown): string {
  let s = String(value ?? "");
  if (/^[\s]*[=+@\-]/.test(s) && typeof value === "string") s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export function toCSV(kind: CSVKind, rows: readonly object[]): string {
  const headers = csvHeaders[kind];
  return [
    headers.join(","),
    ...rows.map((row) =>
      headers.map((h) => escape((row as Record<string, unknown>)[h])).join(","),
    ),
  ].join("\r\n");
}
export function datasetJSON(input: Dataset): string {
  return JSON.stringify(validateDataset(input), null, 2);
}
export function parseDatasetJSON(text: string): Dataset {
  if (text.length > 8_000_000)
    throw new RangeError("Dataset JSON is limited to 8 million characters.");
  return validateDataset(JSON.parse(text));
}
