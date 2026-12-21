# sentinel

[![CI](https://github.com/sreecharan-desu/sentinel/actions/workflows/ci.yml/badge.svg)](https://github.com/sreecharan-desu/sentinel/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Self-healing pipeline for Bright Data Scraper Studio collectors: detect empty fields, heal the same collector in place, re-run, and diff.

**Live:** [sentinel-five-eosin.vercel.app](https://sentinel-five-eosin.vercel.app)

## What it does

- Runs a pinned collector (`c_*`) and snapshots the rows.
- Scores the snapshot. No rows is broken. A field that is empty on every row is degraded.
- Builds a heal prompt from only the failed fields.
- Heals that collector in place, so the ID does not change.
- Re-runs, snapshots again, and diffs before vs after.
- Serves a read-only dashboard of sources, heal timeline, and recovered fields.

Sample drift heal: [`examples/earbuds-before-heal.json`](examples/earbuds-before-heal.json) → [`examples/earbuds-after-heal.json`](examples/earbuds-after-heal.json). Matching snapshots live under [`data/snapshots/`](data/snapshots/).

## Architecture

```mermaid
flowchart LR
  CLI["CLI / GitHub watch"] --> Pipeline["pipeline/sentinel.ts"]
  Pipeline --> BData["Bright Data CLI"]
  BData --> Target["Public page"]
  Pipeline --> Score["health.ts"]
  Score -->|issues| Heal["scraper heal, same c_*"]
  Heal --> Pipeline
  Pipeline --> Store["data/collectors, snapshots, heals"]
  Store --> API["GET /api/state"]
  API --> UI["Dashboard"]
```

Watch loop: run → detect → heal → re-run. Create is a one-time step that mints the collector ID.

## Stack

Next.js 15, React 19, TypeScript, Bright Data CLI, Playwright, Zod, Tailwind CSS 4.

## Local setup

```bash
cp .env.example .env   # set BRIGHTDATA_API_KEY, or: npx -p @brightdata/cli bdata login
npm install
npm run dev            # http://localhost:3000
```

Useful commands:

```bash
npm run sentinel:run -- shopalto-pdp
npm run sentinel:heal -- shopalto-pdp --auto
npm run sentinel:watch -- shopalto-drift
npm run sentinel:watch -- shopalto-pdp --url https://example.com/other-page
```

`BRIGHTDATA_API_KEY` is only required for live collector runs. The dashboard reads committed snapshots from `data/`.

Optional overrides: `SENTINEL_REGISTRY`, `SENTINEL_DATA_DIR`.

## Tests

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

`npm run check` runs that full sequence. `npm run smoke` hits a running dashboard with Playwright.

## License

MIT © SreeCharan Desu
