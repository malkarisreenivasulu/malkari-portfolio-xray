# Privacy and security boundaries

This is a browser-local research application and pure calculation package, not a broker gateway, secret vault, authenticated service or investment-execution tool. Do not put broker credentials, PANs, personal statements or real client snapshots into the public repository or demo fixtures.

The app performs no portfolio uploads or analytics requests. Static assets are fetched from its hosting origin; external links open only when followed. CSV/JSON contents are read locally into memory. Reloading discards the imported dataset. Only the selected color theme is automatically saved under `malkari-xray-theme` in localStorage. No third-party fonts, script CDNs or tracking pixels are required.

Explicit JSON, CSV and report exports contain financial details and input labels. They are not anonymized. The default share-card model excludes portfolio name, accounts, issuer names and amounts, but includes counts, percentages and snapshot date; these can still be sensitive. Sector names/weights are opt-in. Inspect any export before sharing. No automatic social posting occurs.

Validation bounds input size/row counts and rejects unsupported schemas, malformed numbers, duplicate IDs, inconsistent snapshot dates and impossible fund-weight totals. Unknown object fields are dropped, but arbitrary text labels are not a general secret detector. Imported names are escaped in the UI. CSV exports neutralize formula-like text; use JSON when exact text round-trip is required. This is not a sandbox for arbitrary adapters or JavaScript.

Input checks do not certify financial accuracy. Review the source ledger, valuation convention, benchmark designation and numerical limits before relying on results. No regulatory compliance, margin, tax, order placement or suitability judgment is provided.

For a security issue, use GitHub private vulnerability reporting if available. Do not publish working credentials or client data in an issue. A heuristic source secret scan is included, but it is not proof that every possible secret is absent. Review all release contents before publishing.
