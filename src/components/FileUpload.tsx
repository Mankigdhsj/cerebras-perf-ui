'use client'

import { useRef, useState } from 'react'
import { Upload, X, CheckCircle, AlertCircle } from 'lucide-react'
import { parseUploadedFile } from '@/lib/parseXlsx'
import type { ProfileData } from '@/lib/types'

interface UploadResult {
  file: string
  model: string
  profile: string
  ok: boolean
  error?: string
}

interface Props {
  onLoad: (model: string, profile: string, data: ProfileData) => void
}

export default function FileUpload({ onLoad }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [results, setResults] = useState<UploadResult[]>([])

  async function handleFiles(files: FileList | File[]) {
    const arr = Array.from(files).filter((f) => f.name.endsWith('.xlsx'))
    const newResults: UploadResult[] = []
    for (const file of arr) {
      const parsed = await parseUploadedFile(file)
      if (!parsed) {
        newResults.push({ file: file.name, model: '?', profile: '?', ok: false, error: 'Could not parse — check filename format: Model_X_profile_N.xlsx' })
      } else {
        onLoad(parsed.model, parsed.profile, parsed.data)
        newResults.push({ file: file.name, model: parsed.model, profile: parsed.profile, ok: true })
      }
    }
    setResults((r) => [...r, ...newResults])
  }

  return (
    <div className="space-y-3">
      <div
        className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors
          ${dragging ? 'border-orange-400 bg-orange-50' : 'border-gray-300 hover:border-orange-300 hover:bg-orange-50/40'}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files) }}
      >
        <Upload className="mx-auto mb-2 text-gray-400" size={24} />
        <p className="text-sm font-medium text-gray-700">Drop xlsx files here or click to browse</p>
        <p className="text-xs text-gray-400 mt-1">
          Filename must match: <code className="font-mono">Model_X_profile_N.xlsx</code>
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx"
          multiple
          className="hidden"
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />
      </div>

      {results.length > 0 && (
        <div className="space-y-1.5 max-h-40 overflow-y-auto">
          {results.map((r, i) => (
            <div key={i} className={`flex items-start gap-2 text-xs rounded-lg px-3 py-2
              ${r.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
              {r.ok
                ? <CheckCircle size={14} className="mt-0.5 shrink-0" />
                : <AlertCircle size={14} className="mt-0.5 shrink-0" />}
              <span className="font-mono">{r.file}</span>
              {r.ok
                ? <span className="ml-auto text-green-600">→ Model {r.model} P{r.profile}</span>
                : <span className="ml-auto">{r.error}</span>}
            </div>
          ))}
          <button
            className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1 ml-auto"
            onClick={() => setResults([])}
          >
            <X size={12} /> Clear log
          </button>
        </div>
      )}
    </div>
  )
}
