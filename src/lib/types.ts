// One row from the xlsx Summary sheet
export interface PerfRow {
  'Input Length': number
  'Output Length': number
  'Cache %': number
  'Batch Size': number
  'Max number of milliseconds': number
  'Target Max number of milliseconds': number
  'Prompt only Throughput (t/s)': number
  'Gen only Throughput (t/s)': number
  'Throughput (t/s)': number
  'Throughput / box (t/s/hardware)': number
  'Uncached Throughput (t/s)': number
  'Uncached Throughput / box (t/s/hardware)': number
  'Cached Throughput (t/s)': number
  'Cached Throughput / box (t/s/hardware)': number
  'TTFT (ms)': number
  'Real Prompt Speed (t/s/user)': number
  'Prompt Speed with Queueing (t/s/user)': number
  'Gen Speed (t/s/user)': number
  RPM: number
}

// All rows for one model × profile combination
export interface ProfileData {
  rows: PerfRow[]
  inputLength: number
  outputLength: number
  cachePercent: number
}

// One model: map of profile number → ProfileData
export type ModelData = Record<string, ProfileData>

// All models: map of model letter → ModelData
export type AllModels = Record<string, ModelData>

// Thresholds for customer go/no-go
export interface Thresholds {
  ttftMs: number          // TTFT must be below this
  genSpeedTps: number     // gen speed must be above this
  rpmMin: number          // minimum requests per minute
}

export const DEFAULT_THRESHOLDS: Thresholds = {
  ttftMs: 200,
  genSpeedTps: 200,
  rpmMin: 100,
}

// Traffic profile metadata
export interface ProfileMeta {
  id: number
  name: string
  description: string
  useCases: string[]
  inputLength: number
  outputLength: number
  cachePercent: number
}

export const PROFILE_META: Record<number, Omit<ProfileMeta, 'inputLength' | 'outputLength' | 'cachePercent'>> = {
  1: {
    id: 1,
    name: 'Conversational API',
    description: 'Standard chat / API use-case with moderate context and caching',
    useCases: ['Customer support bots', 'Coding assistants', 'Copilot products'],
  },
  2: {
    id: 2,
    name: 'Long Generation',
    description: 'Long-form output with no caching — code, reports, documents',
    useCases: ['Document drafting', 'Code generation', 'Report synthesis'],
  },
  3: {
    id: 3,
    name: 'Short Q&A',
    description: 'Short context + short output — fast turnaround Q&A or classification',
    useCases: ['FAQ bots', 'Classification', 'Structured extraction'],
  },
  4: {
    id: 4,
    name: 'Balanced Chat',
    description: 'Equal input/output, moderate caching — typical multi-turn chat',
    useCases: ['Multi-turn conversation', 'Interactive assistants'],
  },
  5: {
    id: 5,
    name: 'Document Analysis',
    description: 'Long input, moderate output — reading / analyzing documents',
    useCases: ['Document QA', 'Summarization', 'Contract review'],
  },
  6: {
    id: 6,
    name: 'Extreme Long Context',
    description: 'Very long input (60K tokens), high cache ratio — book-length RAG',
    useCases: ['Full-book Q&A', 'Legal discovery', 'Codebase analysis'],
  },
  7: {
    id: 7,
    name: 'Long Context + Generation',
    description: 'Long context with substantial generation output and high caching',
    useCases: ['Research synthesis', 'Multi-doc reasoning', 'Agentic pipelines'],
  },
}

export type GoNoGo = 'go' | 'marginal' | 'no-go' | 'unknown'

export interface ModelSummary {
  model: string
  profile: string
  goNoGo: GoNoGo
  ttftMs: number
  genSpeedTps: number
  throughputTps: number
  throughputPerBox: number
  rpm: number
  batchSize: number
}
