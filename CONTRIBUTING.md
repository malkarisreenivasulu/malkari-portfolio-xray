# Contributing

Open a focused issue with synthetic reproducible input before changing accounting or performance semantics. Do not attach real statements, account identifiers, client portfolios or private credentials.

Run `npm ci`, `npm run typecheck`, `npm test`, `npm run site`, browser checks in Chromium/WebKit, `npm run test:package` and `npm run scan`. Format with `npx prettier --write src tests scripts demo/*.js demo/*.html demo/*.css`.

New financial logic needs an independent or hand-computed fixture, missing-data/negative-path checks, explicit units and conventions, and documentation of limitations. Do not introduce an opaque score, rescale partial holdings, infer missing cash flows or silently substitute approximate performance. Show unknown values and source exceptions instead.

Keep changes small and preserve the public schema unless a versioned migration is provided. Live-data adapters require license/privacy review and must remain optional. Professional-reporting claims need appropriate independent review; a correct-looking dashboard is not certification.

Contributions should be respectful and constructive. This is original MIT-licensed code; respect separately licensed data and third-party dependencies. Roadmap entries are suggestions, not commitments.
