# sentinel

[![CI](https://github.com/sreecharan-desu/sentinel/actions/workflows/ci.yml/badge.svg)](https://github.com/sreecharan-desu/sentinel/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Watches Bright Data Scraper Studio collectors and heals them in place when a run comes back with empty fields.

**Live:** [sentinel-five-eosin.vercel.app](https://sentinel-five-eosin.vercel.app)

## How a heal run works

1. Run the collector and snapshot the rows.
2. Score the snapshot: no rows → broken; a field null/empty on every row → degraded.
3. Build a heal prompt from only the failed fields (`healPromptFor` in `src/lib/health.ts`).
4. Heal the same collector id in place (the `c_*` does not change).
5. Re-run, snapshot again, and diff before vs after.

Sample before/after from a real drift heal: [`examples/earbuds-before-heal.json`](examples/earbuds-before-heal.json) → [`examples/earbuds-after-heal.json`](examples/earbuds-after-heal.json). Matching snapshots live under [`data/snapshots/`](data/snapshots/).

## Run locally

```bash
cp .env.example .env   # set BRIGHTDATA_API_KEY, or: npx -p @brightdata/cli bdata login
npm install
npm run sentinel:run -- shopalto-pdp
npm run sentinel:watch -- shopalto-drift
npm run dev            # http://localhost:3000
```

## Stack

Next.js 15, React 19, TypeScript, Bright Data CLI, Playwright, Zod, Tailwind CSS 4.

## Tests

```bash
npm test          # heal-prompt builder + thin-run detector in src/lib/health.test.ts
npm run typecheck
```

## License

MIT
