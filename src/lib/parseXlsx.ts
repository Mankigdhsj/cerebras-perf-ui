import * as XLSX from 'xlsx'
import type { PerfRow, ProfileData, ModelData } from './types'

const HEADERS: (keyof PerfRow)[] = [
  'Input Length',
  'Output Length',
  'Cache %',
  'Batch Size',
  'Max number of milliseconds',
  'Target Max number of milliseconds',
  'Prompt only Throughput (t/s)',
  'Gen only Throughput (t/s)',
  'Throughput (t/s)',
  'Throughput / box (t/s/hardware)',
  'Uncached Throughput (t/s)',
  'Uncached Throughput / box (t/s/hardware)',
  'Cached Throughput (t/s)',
  'Cached Throughput / box (t/s/hardware)',
  'TTFT (ms)',
  'Real Prompt Speed (t/s/user)',
  'Prompt Speed with Queueing (t/s/user)',
  'Gen Speed (t/s/user)',
  'RPM',
]

/**
 * Parse a single xlsx file buffer into ProfileData rows.
 * Handles the shape: row 1 blank, row 2 headers, row 3+ data.
 * Subsequent rows may have null for fixed columns (Input Length, etc.)
 * — we carry forward from the first row.
 */
export function parseXlsxBuffer(buffer: ArrayBuffer): ProfileData | null {
  try {
    const wb = XLSX.read(buffer, { type: 'array' })
    const ws = wb.Sheets[wb.SheetNames[0]]
    const raw = (XLSX.utils.sheet_to_json(ws, {
      header: 1,
      defval: null,
    }) as unknown) as unknown[][]

    // Find the header row (contains 'Input Length')
    let headerRowIdx = -1
    for (let i = 0; i < Math.min(raw.length, 5); i++) {
      if (Array.isArray(raw[i]) && raw[i].includes('Input Length')) {
        headerRowIdx = i
        break
      }
    }
    if (headerRowIdx === -1) return null

    const headerRow = raw[headerRowIdx] as (string | null)[]
    const colIndices: Record<string, number> = {}
    headerRow.forEach((h, idx) => {
      if (h) colIndices[h] = idx
    })

    const dataRows = raw.slice(headerRowIdx + 1)
    if (dataRows.length === 0) return null

    // Carry-forward fixed values
    const fixedKeys = ['Input Length', 'Output Length', 'Cache %']
    const fixedValues: Record<string, number> = {}

    const rows: PerfRow[] = []
    for (const rawRow of dataRows) {
      if (!Array.isArray(rawRow) || rawRow.every((v) => v === null)) continue
      const row: Partial<PerfRow> = {}
      for (const key of HEADERS) {
        const idx = colIndices[key]
        if (idx === undefined) continue
        const val = rawRow[idx]
        if (val !== null && val !== undefined && val !== '') {
          row[key] = Number(val)
          if (fixedKeys.includes(key)) fixedValues[key] = Number(val)
        } else if (fixedKeys.includes(key) && fixedValues[key] !== undefined) {
          row[key] = fixedValues[key]
        }
      }
      rows.push(row as PerfRow)
    }

    if (rows.length === 0) return null

    return {
      rows,
      inputLength: rows[0]['Input Length'],
      outputLength: rows[0]['Output Length'],
      cachePercent: rows[0]['Cache %'],
    }
  } catch {
    return null
  }
}

/**
 * Given a File from a drag-drop or input upload, parse it and return
 * { model, profile, data } if the filename matches Model_X_profile_N pattern.
 */
export async function parseUploadedFile(
  file: File
): Promise<{ model: string; profile: string; data: ProfileData } | null> {
  // Accept: "Model A profile 2.xlsx", "Model_A_profile_2.xlsx", "Model A Profile 2.xlsx"
  const nameNoExt = file.name.replace(/\.xlsx$/i, '')
  const match = nameNoExt.match(/Model[_ ]([A-Za-z0-9]+)[_ ]profile[_ ](\d+)/i)
  if (!match) return null

  const model = match[1].toUpperCase()
  const profile = match[2]

  const buffer = await file.arrayBuffer()
  const data = parseXlsxBuffer(buffer)
  if (!data) return null

  return { model, profile, data }
}

/**
 * Load the pre-baked JSON (from /perf_data.json) and normalize into AllModels shape.
 * The JSON was produced by the Python bake script.
 */
export function normalizePrebaked(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  raw: Record<string, Record<string, any>>
): Record<string, ModelData> {
  const result: Record<string, ModelData> = {}
  for (const [model, profiles] of Object.entries(raw)) {
    result[model] = {}
    for (const [profile, profileData] of Object.entries(profiles)) {
      // Python bake produces {rows: [...]}; accept both shapes
      const rowArr = Array.isArray(profileData)
        ? profileData
        : (profileData as { rows: unknown[] }).rows ?? []
      const typedRows = rowArr as unknown as PerfRow[]
      if (typedRows.length === 0) continue
      result[model][profile] = {
        rows: typedRows,
        inputLength: typedRows[0]['Input Length'],
        outputLength: typedRows[0]['Output Length'],
        cachePercent: typedRows[0]['Cache %'],
      }
    }
  }
  return result
}
