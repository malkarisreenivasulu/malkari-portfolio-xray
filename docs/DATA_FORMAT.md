# Data contracts · schema 1

The workspace accepts normalized CSV or JSON. No native broker export, CAS PDF, demat statement, PAN lookup, account aggregation or real-time quote API is bundled. Provide reliable, licensed source data and normalize it explicitly. Every dataset is single-currency INR and long-only.

## Dataset JSON

```json
{
  "version": 1,
  "name": "My portfolio",
  "currency": "INR",
  "benchmarkLabel": "My supplied total-return index",
  "benchmarkKind": "total-return",
  "synthetic": false,
  "positions": [],
  "fundHoldings": [],
  "valuations": [],
  "cashFlows": []
}
```

At least one positive-value position is required. `benchmarkKind` is `illustrative`, `total-return` or `price-only`, declared by the provider, not independently verified. CSV imports default to `price-only` to avoid silently claiming reinvested distributions; use a reviewed JSON declaration for another designation. `synthetic: false` means local input, not a live or verified feed.

Unknown object properties are dropped by validation. That does not anonymize text fields: portfolio names, account labels, descriptions and instrument names remain user content. Do not put credentials in them.

## Positions CSV

Required: `positionId,instrumentId,name,kind,value,asOf`. Optional: `sector,account`.

```csv
positionId,instrumentId,name,kind,value,sector,account,asOf
p1,F:DEMO,Demo Equity Fund,fund,600000,,Account A,2026-11-30
p2,NSE:HDFCBANK,HDFC Bank,stock,100000,Financials,Account A,2026-11-30
p3,CASH:INR,Cash balance,cash,50000,Cash,Account A,2026-11-30
```

- `positionId` uniquely identifies a position row, including its account if needed. `instrumentId` identifies the investment consistently across accounts.
- Kind is `stock`, `fund`, `etf` or `cash`. One instrument ID cannot have conflicting kinds.
- Values are nonnegative snapshot market values, not quantities, cost basis or daily P&L. Maximum row/portfolio value is 10^15 INR. The engine uses JavaScript numbers, not an exact-decimal accounting ledger.
- All positions share one valid YYYY-MM-DD valuation date. The engine does not silently combine stale position dates.
- Missing stock sectors are `Unclassified`; sectors are not fetched/inferred. Multiple positions holding one fund consolidate into one investment source for issuer traces.

## Fund holdings CSV

Required: `fundId,underlyingId,name,sector,assetClass,weight,asOf`.

```csv
fundId,underlyingId,name,sector,assetClass,weight,asOf
F:DEMO,NSE:HDFCBANK,HDFC Bank,Financials,equity,0.18,2026-11-15
F:DEMO,CASH:INR,Cash inside fund,Cash,cash,0.04,2026-11-15
```

`weight` is a decimal fraction from0 to1. Rows for one fund/date must not exceed100%, apart from a small floating-point validation tolerance. Unreported weight remains unknown. Asset class is `equity`, `cash` or `other`; sector is provider-supplied. A known opaque fund-of-fund position can be labeled other; the engine does not recursively expand it.

Fund/date/underlying combinations must be unique. Multiple dated snapshots are allowed; the latest at/before the portfolio date is selected as a complete group. Do not submit duplicate partial files for one fund/date and expect automatic deduplication or merging. Future snapshots are not used. A selected snapshot older than45 days is flagged relative to the portfolio date, not the current clock.

Use one canonical underlying identifier across files. Ticker aliases, renamed companies, corporate actions and ISIN mapping are adapter responsibilities. Names are never fuzzy-matched. Conflicting sector metadata becomes unclassified; conflicting asset classes become other. A common asset class is retained when only sectors conflict. Each case produces an explicit issue rather than guessed metadata.

## Valuations CSV

Required: `date,value`. Optional: `benchmarkIndex`.

```csv
date,value,benchmarkIndex
2025-01-01,100000,100
2025-01-02,160000,110
2025-01-03,176000,121
```

Dates are unique and ascending. Values are nonnegative closing portfolio values **after** any end-of-day external flows. No intermediate flow may be hidden between two observations if TWR is expected. Benchmark index values are positive and must be supplied on every valuation and external-flow date for the matched comparison. Missing entries are not forward-filled.

A current holdings snapshot does not imply a valuation history. The engine does not backfill today's holdings into the past. If the last valuation and position snapshot differ in date or total, the exception register states that returns describe an unreconciled supplied series.

## Cash-flow CSV

Required: `id,date,type,amount`. Optional: `description`.

```csv
id,date,type,amount,description
d1,2025-01-02,deposit,50000,End-of-day contribution
f1,2025-01-03,fee,100,Recorded fee already in closing value
```

Amounts are positive. Types:

| Type | Performance treatment |
|---|---|
| deposit | External money added at day-end |
| withdrawal | External money removed at day-end |
| fee | Informational recorded cost already reflected in closing values |
| dividend | Informational retained dividend already reflected in closing values |

If a dividend is paid out of the portfolio, model its external payout as a withdrawal and its retained/received-income metadata as appropriate for your source ledger. Do not treat a fee both as a valuation deduction and an external withdrawal. This engine does not infer contractual fees, high-water marks, taxes, unsettled balances or distributions from ambiguous statements.

IDs must be unique. The validator sorts by date and ID. Opening-date entries are already absorbed by opening value and are not counted twice. Selected-window calculations begin at the first available closing observation at/after the chosen cutoff.

## Limits and parsing

500 positions; 10,000 fund-holding rows; 5,000 valuations; 5,000 cash-flow rows. Dates are calendar dates, without intraday times. CSV input is limited to5 million characters; JSON to8 million. UI limits selected files by byte size before reading. Quoted commas, escaped double quotes and newlines are supported. Numeric cells must be plain numbers with optional decimal/exponent notation: no currency signs, grouping separators, formulas or percent symbols. Required unknown/duplicate headers and malformed quoting are rejected.

CSV exports prefix formula-like text cells (`=`, `+`, `-`, `@`, including leading whitespace) with an apostrophe to reduce spreadsheet-formula interpretation. This means text is intentionally not perfectly round-trippable in those cases. Use JSON for a faithful private backup. No automatic browser persistence of financial data occurs.
