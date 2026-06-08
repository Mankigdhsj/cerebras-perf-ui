/**
 * prebuild script: reads all Model_X_profile_N.xlsx files from data/perf_sweeps/
 * and writes public/perf_data.json.
 *
 * If the directory doesn't exist or is empty, it reads from an existing
 * public/perf_data.json (committed baseline). Safe to run with no xlsx files present.
 */
const fs = require('fs')
const path = require('path')

const SWEEPS_DIR = path.join(__dirname, '..', 'data', 'perf_sweeps')
const OUT_FILE = path.join(__dirname, '..', 'public', 'perf_data.json')

// If no sweeps dir, keep existing public/perf_data.json untouched
if (!fs.existsSync(SWEEPS_DIR)) {
  console.log('[bake-data] No data/perf_sweeps/ directory found — using committed perf_data.json')
  process.exit(0)
}

const files = fs.readdirSync(SWEEPS_DIR).filter((f) => f.endsWith('.xlsx'))
if (files.length === 0) {
  console.log('[bake-data] No xlsx files in data/perf_sweeps/ — using committed perf_data.json')
  process.exit(0)
}

// Use Python to parse xlsx (Node xlsx is available too but Python is already used elsewhere)
const { execSync } = require('child_process')
try {
  execSync(
    `python3 -c "
import openpyxl, glob, json, re, sys
files = glob.glob('${SWEEPS_DIR.replace(/\\/g, '/')}/Model*.xlsx')
data = {}
for fpath in sorted(files):
    fname = fpath.split('/')[-1].replace('.xlsx','')
    m = re.match(r'Model ([A-K]) profile (\\d+)', fname, re.IGNORECASE)
    if not m: continue
    letter, num = m.group(1).upper(), str(int(m.group(2)))
    wb = openpyxl.load_workbook(fpath)
    ws = wb.active
    headers = [c.value for c in ws[2]]
    rows, fixed = [], {}
    for row in ws.iter_rows(min_row=3, max_row=ws.max_row, values_only=True):
        if all(v is None for v in row): continue
        d = {h: v for h, v in zip(headers, row) if h}
        for k in ['Input Length','Output Length','Cache %']:
            if d.get(k) is not None: fixed[k] = d[k]
            elif k in fixed: d[k] = fixed[k]
        rows.append(d)
    data.setdefault(letter, {})[num] = rows
with open('${OUT_FILE.replace(/\\/g, '/')}', 'w') as f:
    json.dump(data, f)
print('[bake-data] Wrote perf_data.json with models:', sorted(data.keys()))
"`,
    { stdio: 'inherit' }
  )
} catch (e) {
  console.warn('[bake-data] Python parse failed — keeping existing perf_data.json')
}
