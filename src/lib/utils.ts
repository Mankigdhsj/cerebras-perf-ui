import type { PerfRow, Thresholds, GoNoGo, ModelSummary } from './types'

export function fmt(n: number | undefined | null, decimals = 0): string {
  if (n === null || n === undefined || isNaN(n)) return '—'
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export function fmtMs(n: number): string {
  if (n < 1) return `${(n * 1000).toFixed(0)} µs`
  if (n >= 1000) return `${(n / 1000).toFixed(1)} s`
  return `${n.toFixed(1)} ms`
}

/** Pick the best batch row: highest RPM while TTFT stays reasonable */
export function bestRow(rows: PerfRow[]): PerfRow {
  if (rows.length === 1) return rows[0]
  // Sort by RPM descending, but penalize if TTFT > 500ms
  const scored = rows.map((r) => ({
    row: r,
    score: r.RPM * (r['TTFT (ms)'] > 500 ? 0.5 : 1),
  }))
  scored.sort((a, b) => b.score - a.score)
  return scored[0].row
}

/** Lowest batch (batch=10) row — conservative/single-user view */
export function minBatchRow(rows: PerfRow[]): PerfRow {
  return rows.reduce((a, b) =>
    (a['Batch Size'] ?? Infinity) < (b['Batch Size'] ?? Infinity) ? a : b
  )
}

export function goNoGo(row: PerfRow, thresholds: Thresholds): GoNoGo {
  const ttft = row['TTFT (ms)']
  const gen = row['Gen Speed (t/s/user)']
  const rpm = row['RPM']

  if (ttft === undefined || gen === undefined) return 'unknown'

  const ttftOk = ttft <= thresholds.ttftMs
  const genOk = gen >= thresholds.genSpeedTps
  const rpmOk = rpm >= thresholds.rpmMin

  if (ttftOk && genOk && rpmOk) return 'go'
  if (!ttftOk && !genOk) return 'no-go'
  return 'marginal'
}

export const GONOGO_COLOR: Record<GoNoGo, string> = {
  go: 'text-green-700 bg-green-50 border-green-200',
  marginal: 'text-yellow-700 bg-yellow-50 border-yellow-200',
  'no-go': 'text-red-700 bg-red-50 border-red-200',
  unknown: 'text-gray-500 bg-gray-50 border-gray-200',
}

export const GONOGO_DOT: Record<GoNoGo, string> = {
  go: 'bg-green-500',
  marginal: 'bg-yellow-400',
  'no-go': 'bg-red-500',
  unknown: 'bg-gray-400',
}

export const GONOGO_LABEL: Record<GoNoGo, string> = {
  go: 'GO',
  marginal: 'MARGINAL',
  'no-go': 'NO-GO',
  unknown: 'N/A',
}

/** Detect anomalies in engineer view */
export function detectAnomalies(rows: PerfRow[]): string[] {
  const issues: string[] = []
  if (rows.length < 2) return issues

  // Check if throughput/box drops as batch increases (unexpected)
  const sorted = [...rows].sort((a, b) => a['Batch Size'] - b['Batch Size'])
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]
    const curr = sorted[i]
    const tpDrop =
      (prev['Throughput / box (t/s/hardware)'] - curr['Throughput / box (t/s/hardware)']) /
      prev['Throughput / box (t/s/hardware)']
    if (tpDrop > 0.15) {
      issues.push(
        `Throughput/box drops ${(tpDrop * 100).toFixed(0)}% from batch ${prev['Batch Size']} → ${curr['Batch Size']}`
      )
    }
    // Check TTFT spike
    const ttftRatio = curr['TTFT (ms)'] / prev['TTFT (ms)']
    if (ttftRatio > 3) {
      issues.push(
        `TTFT spikes ${ttftRatio.toFixed(1)}× from batch ${prev['Batch Size']} → ${curr['Batch Size']}`
      )
    }
  }

  // Check if gen speed is surprisingly low vs prompt throughput
  const r0 = sorted[0]
  if (r0['Gen Speed (t/s/user)'] < 50) {
    issues.push(`Gen speed < 50 t/s/user — may feel slow for interactive use`)
  }
  if (r0['TTFT (ms)'] > 1000) {
    issues.push(`TTFT > 1s at min batch — high latency for single requests`)
  }

  return issues
}

export function buildModelSummary(
  model: string,
  profile: string,
  rows: PerfRow[],
  thresholds: Thresholds
): ModelSummary {
  const row = bestRow(rows)
  return {
    model,
    profile,
    goNoGo: goNoGo(minBatchRow(rows), thresholds),
    ttftMs: minBatchRow(rows)['TTFT (ms)'],
    genSpeedTps: minBatchRow(rows)['Gen Speed (t/s/user)'],
    throughputTps: row['Throughput (t/s)'],
    throughputPerBox: row['Throughput / box (t/s/hardware)'],
    rpm: row['RPM'],
    batchSize: row['Batch Size'],
  }
}
