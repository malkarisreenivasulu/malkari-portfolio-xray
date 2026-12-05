# API reference · v0.1.0

Import from the GitHub-release package `malkari-portfolio-xray`; see the README for installation. Browser IIFE: `window.MalkariPortfolio`. ESM and CommonJS imports support pure calculations in Node without a DOM.

| Export | Contract |
|---|---|
| `validateDataset(dataset)` | Validate schema/limits, copy known fields and return a normalized version1 Dataset. Throws on malformed input; does not mutate source. |
| `validatePositions(rows)` | One-date INR long-only position rows, stable unique position IDs. |
| `validateFundHoldings(rows)` | Decimal weights, unique fund/date/underlying combinations, bounded snapshot totals. |
| `validateValuations(rows)` | Unique ascending valid dates, nonnegative closing values and optional positive benchmark levels. |
| `validateCashFlows(rows)` | Unique IDs and positive amounts; returns date/ID-sorted copies. |
| `day(date)` | Strict YYYY-MM-DD validation and UTC epoch day. |
| `analyzePortfolio(dataset, from?)` | Validates once; returns `{lookThrough, performance, issues}` including cross-file reconciliation and empty-ledger confirmation issues. |
| `lookThrough(dataset)` | Validated single-layer exposures, sources, sectors, coverage, overlaps and snapshot issues. |
| `performance(dataset, from?)` | Validated returns/value bridge, matched index and time series for the available window beginning at/after optional from date. |
| `xirr([{date,amount},...])` | Signed investor-perspective amounts; returns `{rate,candidates,status,reason,searchRange}`. At most10,002 flows. |
| `readCSV(text)` | Bounded-size quoted CSV reader; string cells only, no evaluation. |
| `parseCSV(kind,text)` | Parse and validate positions, fundHoldings, valuations or cashFlows using the public contract. |
| `toCSV(kind,rows)` | Public column order, quoted strings and formula-prefix neutralization for text. Caller supplies appropriately typed rows. |
| `csvHeaders` | Headers for each of the four CSV kinds. |
| `datasetJSON(dataset)` | Validated, normalized JSON string for an explicit private backup. |
| `parseDatasetJSON(text)` | Bounded JSON parse plus full validation. |
| `version` | `0.1.0` |

`exposureFromValidated` and `performanceFromValidated` are orchestration helpers for callers that already validated immutable inputs. Public interfaces are exported from `types.ts`; generated `.d.ts`/`.d.cts` files are the package's type contract.

## Result fields

`LookThrough`: `asOf`, `total`, `knownValue`, `unreportedValue`, `coverage`, `exposures`, `funds`, `overlaps`, `sectors`, `assetMix`, `repeatedValue`, `issues`.

An exposure has canonical ID, name, sector, assetClass, value, full-portfolio weight and source paths. Each path has source ID/name, value, position IDs and nullable fund snapshot date. Fund views disclose selected dates and coverage. An overlap pair has source IDs, nullable knownOverlap, both coverages and shared-equity weights.

`Performance`: actual `from`/`to`, opening/ending values, deposits, withdrawals, recorded dividends/fees, netGain, residualGain, nullable TWR and its reason, structured IRR result, nullable benchmarkEnding/gap, points and issues. Points contain date, actual value, cumulative net capital, nullable matched benchmark value, nullable cumulative TWR growth and nullable index growth.

Unavailable calculations use `null`, not zero. `Issue` fields are `code`, severity (`info`/`warning`), title, detail and source reference. Validation exceptions reject malformed inputs; input-quality issues describe valid-but-incomplete or inconsistent data. Both need handling by a host UI.

## Browser application

The workspace is a separate vanilla JavaScript client of the engine. It uses CSV/JSON file inputs, DOM/SVG charts, an explicit share-card Canvas and browser print. It does not expose a backend API or a broker session. Its `window.xray` handle is a documented demo/test integration surface containing local in-memory data and helpers; it is not an authenticated API or secret vault.

[Exact financial conventions](METHODOLOGY.md) · [Data contracts](DATA_FORMAT.md) · [Tests](TESTING.md).
