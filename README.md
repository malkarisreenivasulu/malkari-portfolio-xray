<div align="center">
<img src="demo/mark.svg" width="64" alt="Malkari Portfolio X-Ray logo">

# Malkari Portfolio X-Ray

**See the portfolio beneath your portfolio.**

A local-first investment research workspace and original TypeScript calculation engine.<br>
Fund look-through · Known overlap · Explainable returns · Source traces · Private share cards

[**Open the workspace**](https://malkarisreenivasulu.github.io/malkari-portfolio-xray/) · [**Developer guide**](https://malkarisreenivasulu.github.io/malkari-portfolio-xray/guide.html) · [Methodology](docs/METHODOLOGY.md) · [Download](https://github.com/malkarisreenivasulu/malkari-portfolio-xray/releases)

![Actual light-theme portfolio workspace](demo/shots/overview-light.png)
</div>

## Why another portfolio tool?

A holding count does not reveal the companies repeated across funds, ETFs and direct equities. A balance chart also mixes investment performance with the money you contributed. Portfolio X-Ray makes those relationships inspectable, with source paths and visible assumptions instead of a hidden portfolio score.

The first release is an **INR, long-only, browser-local research preview**. It is a foundation for richer portfolio/PMS reporting—not a complete PMS platform, broker integration, tax engine or compliance-certified statement generator. No accounts, server-side uploads, analytics trackers or trade execution are included.

All public examples contain **synthetic values, weights, fund names, cash flows and index levels**. Named companies identify illustrative underlyings, not actual fund disclosures or recommendations.

## What works today

| Feature | Behavior |
|---|---|
| Look-through exposure | One-layer expansion of dated fund/ETF holdings into mapped issuer, sector and asset-class exposure |
| Honest coverage | Partial/missing snapshots leave an explicit unreported remainder; weights are never inflated to fill gaps |
| Fund overlap | Pairwise shared equity weights with coverage dates and contributing issuers |
| Source drill-down | Trace each mapped amount to source instruments, position rows and snapshot dates; duplicate accounts do not become extra sources |
| Explainable performance | Cumulative TWR, annualized XIRR, investment gain and a recorded-fee/dividend value bridge |
| Fairer benchmark mechanics | Hypothetical index units with the same opening capital and end-of-day external flows; missing inputs disable the comparison |
| Quality register | Missing/stale holdings, conflicting classifications, missing valuation dates, benchmark limitations and snapshot reconciliation |
| Local imports | Documented CSV templates and version 1 JSON; validate the whole dataset before replacing current state |
| Share cards | Default percentage/count-only PNG excludes portfolio name, accounts, issuer names and amounts; sector mix is opt-in |
| Research report | Printable source-dated summary with exceptions; browser print / Save as PDF |
| Developer package | Pure ESM/CommonJS calculation exports, browser bundle and TypeScript declarations; no runtime dependencies |

The workspace includes three deterministic demos: **The hidden overlap**, **A different allocation**, and **The honest unknowns**. The last deliberately contains incomplete data so unavailable calculations and warnings can be inspected.

## Explore or install

```sh
git clone https://github.com/malkarisreenivasulu/malkari-portfolio-xray.git
cd malkari-portfolio-xray
npm ci
npm run site
python3 -m http.server 4173 --directory site-dist
```

Open <http://localhost:4173>. Node 22 or 24 is recommended for development. Stop the server with Ctrl+C. The release also provides a prebuilt website ZIP: extract it, enter `malkari-portfolio-xray`, and serve that directory with `python3 -m http.server 4173`; no build step needed.

Install the reusable engine into your application:

```sh
npm install https://github.com/malkarisreenivasulu/malkari-portfolio-xray/releases/download/v0.1.0/malkari-portfolio-xray-0.1.0.tgz
```

This release is distributed through GitHub downloads, **not published to the npm registry**. Do not assume a registry package of the same name belongs to this project.

```ts
import { analyzePortfolio, parseDatasetJSON } from 'malkari-portfolio-xray';

const dataset = parseDatasetJSON(yourJSON);
const result = analyzePortfolio(dataset);

console.log(result.lookThrough.exposures); // amounts, weights and source paths
console.log(result.lookThrough.overlaps);  // known equity overlap, not a score
console.log(result.performance.twr);       // cumulative; null if unavailable
console.log(result.performance.irr);       // annualized root search + status
console.log(result.issues);                // meaningful input exceptions
```

[API reference](docs/API.md) · [CSV/JSON contracts](docs/DATA_FORMAT.md) · [Synthetic sample files](examples/) · [Methodology](docs/METHODOLOGY.md).

## Captures from the running application

| Known fund overlap | Source-level trace |
|---|---|
| ![Actual overlap matrix](demo/shots/fund-overlap.png) | ![Actual source drill-down](demo/shots/source-trace.png) |

| Performance explanation | Percentage-only share card |
|---|---|
| ![Actual return and cash-flow view](demo/shots/performance.png) | ![Actual privacy-conscious share dialog](demo/shots/share-card.png) |

[Dark workspace](demo/shots/overview-dark.png) · [Mobile layout](demo/shots/mobile.png) · [Import workflow](demo/shots/local-import.png) · [Printable report](demo/shots/research-report.png) · [Synthetic example PDF](demo/shots/synthetic-research-report.pdf).

Screenshots and the PDF are generated from the actual application using synthetic inputs. They are not design mockups or client data.

## Correctness is a product feature

- Position values use one currency (INR), one snapshot date and finite nonnegative values. This is not a short-position, derivatives or multi-currency ledger.
- Fund weights are decimal fractions. The newest eligible dated snapshot is used; future-dated rows are ignored. Coverage is relative to the entire portfolio, including the unreported remainder.
- Overlap is `sum(min(weightA, weightB))` over shared equity identifiers. Missing snapshots produce **unknown**, not zero. Partial coverage yields known overlap, not proof of complete diversification.
- TWR assumes external flows at day-end and closing values after those flows. A flow without its own closing valuation disables TWR; it is not interpolated.
- Fees and retained dividends are metadata **already reflected in the valuation series**. They are not deducted/added again as external cash flows. The bridge's residual is price/other gain, not security-level performance attribution.
- XIRR uses ACT/365 with a declared bracketed numerical search. Multiple discovered roots are reported without choosing one. A single found root is not proof that all possible roots were found.
- The matched benchmark is frictionless and requires index values at every valuation/flow date. A price-only designation is flagged. The ending-value gap is not factor-adjusted alpha or proof of skill.
- Returns depend on the completeness and accuracy of the supplied ledger. Passing schema checks is not provider verification, a fee audit, investment advice or GIPS/PMS certification.

See [the exact formulas, conventions and numerical limits](docs/METHODOLOGY.md). The original engine has hand-computed fixtures, negative-path checks and browser integration tests. No performance or accounting certification is claimed.

## Privacy and portability

Imports are processed in browser memory. Reloading discards them; only the chosen color theme is stored automatically. Dataset JSON/CSV/report exports contain financial data and require an explicit click. The share card omits amounts and identifying labels by default, but its counts/date/percentages still convey portfolio information: review it before sharing. No automatic posting occurs.

Never commit real statements, PANs, account identifiers, broker keys or personal snapshots to the public repository. [Security and data boundaries](SECURITY.md).

## Verify and contribute

```sh
npm run typecheck
npm test
npm run site
npx playwright install chromium webkit
npm run test:browser
PLAYWRIGHT_BROWSER=webkit npm run test:browser
npm run test:package
npm run scan
```

The browser checks exercise source traces, overlap, performance windows, incomplete inputs, rejected imports, text escaping, share-card privacy, downloads and portrait/landscape mobile emulation. Chromium additionally produces a printable PDF. CI checks the SDK on Linux, macOS and Windows and the UI in Chromium and WebKit. Physical-device certification is not claimed.

Read [CONTRIBUTING.md](CONTRIBUTING.md), [verification details](docs/TESTING.md) and [the roadmap](docs/ROADMAP.md). Improve a concrete fixture or adapter before expanding the product into an opaque all-in-one platform.

MIT © 2026 Sreenivasulu Malkari. This is original code, independent of Ghostfolio, Portfolio Performance, Folioman, brokers and fund houses. Data-provider and exchange licenses are separate from this software license.
