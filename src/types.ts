export type PositionKind = "stock" | "fund" | "etf" | "cash";
export type AssetClass = "equity" | "cash" | "other";
export interface Position {
  positionId: string;
  instrumentId: string;
  name: string;
  kind: PositionKind;
  value: number;
  sector?: string;
  account?: string;
  asOf: string;
}
export interface FundHolding {
  fundId: string;
  underlyingId: string;
  name: string;
  sector: string;
  assetClass: AssetClass;
  weight: number;
  asOf: string;
}
/** Closing valuation AFTER external flows, all of which are assumed at the end of that date. */
export interface Valuation {
  date: string;
  value: number;
  benchmarkIndex?: number;
}
/** Positive amounts. Fees/dividends are recorded metadata already included in closing valuations. */
export interface CashFlow {
  id: string;
  date: string;
  type: "deposit" | "withdrawal" | "fee" | "dividend";
  amount: number;
  description?: string;
}
export interface Dataset {
  version: 1;
  name: string;
  currency: "INR";
  benchmarkLabel: string;
  benchmarkKind: "illustrative" | "total-return" | "price-only";
  synthetic: boolean;
  positions: Position[];
  fundHoldings: FundHolding[];
  valuations: Valuation[];
  cashFlows: CashFlow[];
}
export interface Issue {
  code: string;
  severity: "info" | "warning";
  title: string;
  detail: string;
  source: string;
}
export interface ExposurePath {
  sourceId: string;
  sourceName: string;
  value: number;
  positionIds: string[];
  snapshotDate: string | null;
}
export interface Exposure {
  id: string;
  name: string;
  sector: string;
  assetClass: AssetClass;
  value: number;
  weight: number;
  paths: ExposurePath[];
}
export interface FundView {
  id: string;
  name: string;
  value: number;
  snapshotDate: string | null;
  coverage: number;
  equityCoverage: number;
  holdings: FundHolding[];
}
export interface OverlapPair {
  left: string;
  right: string;
  knownOverlap: number | null;
  leftCoverage: number;
  rightCoverage: number;
  shared: {
    id: string;
    name: string;
    leftWeight: number;
    rightWeight: number;
    overlap: number;
  }[];
}
export interface LookThrough {
  asOf: string;
  total: number;
  knownValue: number;
  unreportedValue: number;
  coverage: number;
  exposures: Exposure[];
  funds: FundView[];
  overlaps: OverlapPair[];
  sectors: { name: string; value: number; weight: number }[];
  assetMix: { name: string; value: number; weight: number }[];
  repeatedValue: number;
  issues: Issue[];
}
export interface IRRCashFlow {
  date: string;
  amount: number;
}
export interface IRRResult {
  rate: number | null;
  candidates: number[];
  status: "ok" | "multiple" | "not-found" | "insufficient";
  reason: string;
  searchRange: [number, number];
}
export interface PerformancePoint {
  date: string;
  value: number;
  netCapital: number;
  benchmarkValue: number | null;
  growth: number | null;
  benchmarkGrowth: number | null;
}
export interface Performance {
  from: string | null;
  to: string | null;
  opening: number | null;
  ending: number | null;
  deposits: number;
  withdrawals: number;
  dividends: number;
  fees: number;
  netGain: number | null;
  residualGain: number | null;
  twr: number | null;
  twrReason: string;
  irr: IRRResult;
  benchmarkEnding: number | null;
  benchmarkGap: number | null;
  points: PerformancePoint[];
  issues: Issue[];
}
export interface Analysis {
  lookThrough: LookThrough;
  performance: Performance;
  issues: Issue[];
}
