# Calculation methodology and limitations

This is an original transparent research engine, not an audited accounting system, suitability engine, PMS statement generator or GIPS-compliant performance service. Formulas alone do not establish regulatory compliance. Inputs and conventions matter.

## Look-through

For each fund/ETF position, select its newest snapshot whose `asOf` is at/before the common position date. Map each underlying amount as position value × disclosed fraction. Direct stocks and cash map directly. Sum by canonical underlying ID. Missing weights stay in an explicit unreported remainder and are never normalized upward.

Mapped value plus unreported value conserves the total up to ordinary floating-point rounding. Coverage includes mapped equity, cash and explicitly classified other assets; it is not proof of ultimate recursive issuer coverage. Sector conflicts are flagged and grouped as unclassified. A common supplied asset class is preserved; conflicting asset classes are grouped as other. No nested fund expansion, short-netting, derivative exposure, currency conversion or corporate-action adjustment is inferred.

An underlying's source paths aggregate distinct source instrument IDs, not account count. Two accounts holding one fund therefore create one source with multiple position-row references. `repeatedValue` sums the mapped equity value of underlyings reached through more than one source. It does **not** calculate wasted capital, a diversification score, avoidable fees or a recommendation to sell.

## Known fund overlap

For two selected fund snapshots, match equity identifiers. For every shared equity take `min(weightA, weightB)`, then sum. Cash and other asset classes do not contribute. The denominator is each entire fund, not only its known equity subset. Missing snapshots return null, not zero. Partial snapshots reveal only known overlap; undisclosed holdings could increase it. Snapshot-date differences remain visible. Portfolio allocation amounts do not alter this pairwise weight comparison.

## Performance window and investment gain

A selected window starts at the first closing observation at/after its cutoff and ends at the last available observation. Opening-date ledger entries are already in opening value. Period entries satisfy `openingDate < entryDate <= closingDate`.

`netGain = ending − opening − externalDeposits + externalWithdrawals`.

The bridge presents opening value, external deposits, external withdrawals, recorded retained dividends, recorded fees, residual price/other gain and ending value. `residualGain = netGain − recordedDividends + recordedFees`. This is an arithmetic explanation, not holdings-level attribution or gross-return certification. Unrecorded costs/income remain in residual gain. Fees/dividends are not applied again to the NAV series.

## Time-weighted return

External flows are assumed at **the end of their date**, with closing valuations after the flow. Each interval's factor is:

`factor_i = (closingValue_i − netExternalFlow_i) / priorClosingValue`.

TWR is the product of factors minus1. It is cumulative, not annualized. Values can be less frequent than daily only when no external flow is hidden between observations. Every external-flow date needs its own closing valuation; otherwise TWR is null. A zero prior value, negative flow-adjusted closing value or arithmetic overflow also makes it unavailable. No Modified Dietz substitute or interpolation is silently used.

An empty ledger is an assumption of no external flows and receives an explicit confirmation warning. A nonempty ledger is still assumed complete; software cannot determine whether a contribution was omitted. Source statements need independent review.

Methodological background: [GIPS handbook discussion of geometrically linked subperiod returns and flow-date valuations](https://www.gipsstandards.org/standards/gips-standards-for-firms/gips-standards-handbook-for-firms/). This reference does not confer compliance on this implementation or a user's report.

## Money-weighted return / XIRR

Investor-perspective cash flows use negative opening wealth, negative deposits, positive withdrawals and positive terminal wealth. Fees and retained dividends are excluded from that external sequence because they are already in closing wealth.

Solve `sum(amount_j / (1+r)^((date_j − firstDate)/365)) = 0`. Dates use UTC calendar days and ACT/365, including across leap years. It reports an **annualized** rate. General formula reference: [Microsoft XIRR](https://support.microsoft.com/en-us/excel/functions/xirr-function?nochrome=true).

The solver aggregates same-date amounts, removes exact zero flows, scans512 equally spaced log-rate intervals over annual rates `[-0.9999, 10000]`, and bisects sign-changing brackets for up to90 steps. NPV terms are exponentially scaled to avoid unnecessary overflow. Discovered roots are deduplicated to a relative tolerance. Status is `ok` for one found root, `multiple` for several, `not-found` for none or `insufficient` for an unsuitable sequence.

**This search is not proof that every mathematical root was found.** Tangent roots, very close roots or roots outside the declared domain can be missed. Multiple sign changes in flows may yield several IRRs. A single returned candidate is labeled as one bracketed root found in the domain, not a guaranteed unique economic rate. TWR and XIRR differ in purpose and units; neither should be presented as the other.

## Cash-flow-matched benchmark

Start with units = opening wealth / first supplied index level. At each external flow, add signed flow / that date's level. Hypothetical ending value = units × terminal level. The input designation is illustrative, total-return or price-only; price-only comparisons are flagged because reinvested portfolio income may not be comparable.

Every valuation and external-flow date needs an index level. No levels are interpolated. If a withdrawal would require negative hypothetical units, the comparison becomes unavailable. The model has no transaction costs, index-fund fees, tax, tracking difference or liquidity constraints. The ending-value gap is not factor-adjusted alpha or evidence of manager skill.

## Numerical and reporting boundaries

Calculations use JavaScript IEEE-754 numbers, not an exact-decimal bookkeeping ledger. Large amounts, rounding, missing rows and provider conventions require reconciliation before professional use. The snapshot/last-valuation comparison tolerates the larger of1 INR or `snapshotTotal × 10^-8`; it is a consistency check, not a cash-account audit.

The report includes configured exceptions and source dates, but cannot certify source accuracy, cost completeness, benchmark labeling, legal suitability, tax treatment, corporate actions or regulatory reporting. No AI-generated financial advice or execution path is included.
