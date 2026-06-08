# Cerebras Performance Dashboard

*Live URL: https://cerebras-perf-ui-rosy.vercel.app*

A Next.js dashboard for visualising model inference performance across traffic profiles.  
Pre-loaded with 11 models (A–K) × 7 profiles. Supports live upload of additional xlsx sweeps — no code changes required.

---

## Quick start (local)

```bash
# 1. Install dependencies (do this once)
cd cerebras-perf-ui
npm install

# 2. (Optional) Regenerate data from xlsx files
#    Place xlsx files in data/perf_sweeps/ then run:
node scripts/bake-data.js

# 3. Start the dev server
npm run dev
# → http://localhost:3000
```

---

## Adding new model data

Drop any number of `Model_X_profile_N.xlsx` files into `data/perf_sweeps/` and run `npm run build` — the prebuild step regenerates `public/perf_data.json` automatically.

You can also **upload files directly in the UI** (top-right "Upload" panel) without rebuilding. Uploaded data is parsed client-side with SheetJS and merged into the running session.

Expected filename format: `Model A profile 1.xlsx`, `Model K profile 7.xlsx`, etc.

---

## Views

### Customer view
Go / Marginal / No-Go verdict per model, based on configurable thresholds:

| Metric | Default threshold |
|--------|------------------|
| TTFT | ≤ 200 ms |
| Generation speed | ≥ 200 t/s/user |
| RPM | ≥ 100 |

Thresholds are editable in the Settings panel (gear icon).

### Engineer view
- Anomaly detection (throughput drop > 15%, TTFT spike > 3×, gen speed < 50 t/s/user)
- 4 charts: TTFT, Gen Speed, Throughput/box, RPM vs Batch Size
- Full 15-column metric table

---

## Build for production

```bash
npm run build
# Output: ./out/ (static HTML — ready for any CDN)
```

The build script:
1. Runs `bake-data.js` — reads `data/perf_sweeps/*.xlsx` via Python/openpyxl, writes `public/perf_data.json`
2. Runs `next build` — produces a fully static export in `./out/`

If `data/perf_sweeps/` is absent, the committed `public/perf_data.json` (all 11 models) is used as-is.

---

## Deploy to Vercel

```bash
# One-time: push the repo to GitHub, then connect it to Vercel.
# Build command (in Vercel settings):
npm run build

# Output directory:
out

# Install command:
npm install
```

Vercel will automatically install Python 3 (needed by bake-data.js) in the build environment.

---

## Tech stack

| Concern | Choice |
|---------|--------|
| Framework | Next.js 14 (App Router, static export) |
| Charts | Recharts |
| xlsx parsing (server) | Python openpyxl (prebuild) |
| xlsx parsing (client) | SheetJS |
| Styling | Tailwind CSS (Cerebras orange theme) |
| Language | TypeScript |

