# Scope and roadmap

## The first milestone

v0.1 is a professional local research workspace plus an original reusable TypeScript engine: single-layer portfolio exposure/known overlap, source traces, supplied-ledger returns, matched-index mechanics, visible input exceptions, explicit local exports, a share card and printable research report. It starts with normalized INR CSV/JSON and synthetic examples.

The public demo has no broker accounts, real clients, auto-trading, server-side portfolio storage, external AI provider or hidden execution hooks. It is not a complete multi-client PMS operations/compliance platform.

## Next useful milestones

1. **Stronger independent fixtures:** additional reference results, adverse cash-flow patterns and broader browser/accessibility coverage.
2. **Reviewed import normalizers:** specific broker CSV and CAS formats, with source mappings, reconciliation and privacy tests. Existing parsers need license and coverage review before reuse.
3. **Identity/corporate-action adapters:** reviewed canonical instrument mapping, splits/bonuses/dividends, historical metadata and snapshot provenance.
4. **Historical exposure and attribution:** only when dated transactions and holdings allow it; do not backfill current holdings into history.
5. **Portfolio/PMS report engine:** configurable report templates, explicit fee-contract inputs, reconciled ledger controls and independent professional review before compliance claims.
6. **Multi-currency/recursive look-through:** explicit FX dates, reference data, nested funds and conservative failure modes, separate from the current contract.

These are directions, not delivery dates or implemented promises. Concentrate on one trustworthy workflow before adding accounts, cloud workspaces, pricing subscriptions or a generic enterprise layer.

## Positioning and provenance

The proposal was informed by existing open-source portfolio tools including [Ghostfolio](https://github.com/ghostfolio/ghostfolio), [Portfolio Performance](https://www.portfolio-performance.info/en/) and [Folioman](https://github.com/codereverser/folioman). This project's engine and UI are original; none of those codebases or CAS parser implementations were copied or added as dependencies. It makes no first/only/best or viral-success claim. Competing tools may offer much broader accounting/import functionality.

The focus here is an inspectable local workflow: trace the mapped value, preserve unknowns, explain the return calculation and export deliberately. Community feedback should determine which adapters and professional-reporting features come next.
