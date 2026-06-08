'use client'

import { useMemo } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, BarChart, Bar
} from 'recharts'
import { AlertTriangle, TrendingUp, Cpu, Clock } from 'lucide-react'
import type { AllModels, PerfRow } from '@/lib/types'
import { detectAnomalies, fmt, fmtMs } from '@/lib/utils'

const MODEL_COLORS = [
  '#f97316','#3b82f6','#10b981','#8b5cf6','#ec4899',
  '#14b8a6','#f59e0b','#6366f1','#ef4444','#84cc16','#06b6d4'
]

interface Props {
  models: AllModels
  selectedModels: string[]
  selectedProfile: string
}

const COLS: { key: keyof PerfRow; label: string; unit: string }[] = [
  { key: 'Batch Size',                          label: 'Batch',           unit: '' },
  { key: 'TTFT (ms)',                           label: 'TTFT',            unit: 'ms' },
  { key: 'Gen Speed (t/s/user)',                label: 'Gen Speed',       unit: 't/s/user' },
  { key: 'Throughput (t/s)',                    label: 'Throughput',      unit: 't/s' },
  { key: 'Throughput / box (t/s/hardware)',     label: 'TP/box',          unit: 't/s/hw' },
  { key: 'Uncached Throughput (t/s)',           label: 'Uncached TP',     unit: 't/s' },
  { key: 'Cached Throughput (t/s)',             label: 'Cached TP',       unit: 't/s' },
  { key: 'Prompt only Throughput (t/s)',        label: 'Prompt TP',       unit: 't/s' },
  { key: 'Gen only Throughput (t/s)',           label: 'Gen TP',          unit: 't/s' },
  { key: 'Real Prompt Speed (t/s/user)',        label: 'Real Prompt Spd', unit: 't/s/user' },
  { key: 'Prompt Speed with Queueing (t/s/user)', label: 'Prompt+Queue Spd', unit: 't/s/user' },
  { key: 'RPM',                                label: 'RPM',             unit: '' },
  { key: 'Input Length',                       label: 'Input Len',       unit: 'tok' },
  { key: 'Output Length',                      label: 'Output Len',      unit: 'tok' },
  { key: 'Cache %',                            label: 'Cache',           unit: '%' },
]

export default function EngineerView({ models, selectedModels, selectedProfile }: Props) {
  const modelRows = useMemo(() => {
    return selectedModels.flatMap((model) => {
      const pd = models[model]?.[selectedProfile]
      if (!pd) return []
      return [{ model, rows: pd.rows }]
    })
  }, [models, selectedModels, selectedProfile])

  const allAnomalies = useMemo(() => {
    return modelRows.map(({ model, rows }) => ({
      model,
      issues: detectAnomalies(rows),
    })).filter((a) => a.issues.length > 0)
  }, [modelRows])

  // Build chart data: x = batch size, y = metric per model
  const chartData = useMemo(() => {
    const batchSizes = new Set<number>()
    for (const { rows } of modelRows) {
      for (const row of rows) batchSizes.add(row['Batch Size'])
    }
    return Array.from(batchSizes).sort((a, b) => a - b).map((bs) => {
      const point: Record<string, number | string> = { batch: bs }
      for (const { model, rows } of modelRows) {
        const row = rows.find((r) => r['Batch Size'] === bs)
        if (row) {
          point[`${model}_ttft`] = row['TTFT (ms)']
          point[`${model}_gen`] = row['Gen Speed (t/s/user)']
          point[`${model}_tp`] = row['Throughput / box (t/s/hardware)']
          point[`${model}_rpm`] = row['RPM']
        }
      }
      return point
    })
  }, [modelRows])

  if (modelRows.length === 0) {
    return (
      <div className="text-center py-16 text-gray-400">
        <Cpu size={40} className="mx-auto mb-3 opacity-40" />
        <p className="text-sm">No data for the selected model(s) + profile.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Anomaly alerts */}
      {allAnomalies.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle size={16} className="text-amber-500" />
            <span className="text-sm font-semibold text-amber-800">Projection anomalies detected</span>
          </div>
          {allAnomalies.map(({ model, issues }) => (
            <div key={model} className="mt-2">
              <span className="text-xs font-semibold text-amber-700 uppercase">Model {model}</span>
              <ul className="mt-1 space-y-0.5">
                {issues.map((iss, i) => (
                  <li key={i} className="text-xs text-amber-700 flex gap-2">
                    <span className="opacity-50">→</span>
                    <span>{iss}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Charts */}
      {chartData.length > 1 && (
        <div className="grid grid-cols-2 gap-4">
          <ChartCard title="TTFT vs Batch Size" subtitle="Lower is better">
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="batch" tick={{ fontSize: 11 }} label={{ value: 'Batch', position: 'insideBottomRight', offset: -5, fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}ms`} />
                <Tooltip formatter={(v: number) => `${v.toFixed(1)}ms`} />
                {chartData.length > 0 && modelRows.length > 0 && <Legend />}
                {modelRows.map(({ model }, i) => (
                  <Line key={model} dataKey={`${model}_ttft`} name={`Model ${model}`}
                    stroke={MODEL_COLORS[i % MODEL_COLORS.length]} strokeWidth={2} dot={{ r: 3 }} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Gen Speed vs Batch Size" subtitle="Higher is better">
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="batch" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}`} />
                <Tooltip formatter={(v: number) => `${v.toFixed(1)} t/s`} />
                {modelRows.length > 0 && <Legend />}
                {modelRows.map(({ model }, i) => (
                  <Line key={model} dataKey={`${model}_gen`} name={`Model ${model}`}
                    stroke={MODEL_COLORS[i % MODEL_COLORS.length]} strokeWidth={2} dot={{ r: 3 }} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Throughput / Box vs Batch Size" subtitle="Hardware efficiency">
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="batch" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: number) => v.toFixed(0)} />
                {modelRows.length > 0 && <Legend />}
                {modelRows.map(({ model }, i) => (
                  <Line key={model} dataKey={`${model}_tp`} name={`Model ${model}`}
                    stroke={MODEL_COLORS[i % MODEL_COLORS.length]} strokeWidth={2} dot={{ r: 3 }} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="RPM vs Batch Size" subtitle="Requests per minute capacity">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="batch" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: number) => v.toFixed(0)} />
                {modelRows.length > 0 && <Legend />}
                {modelRows.map(({ model }, i) => (
                  <Bar key={model} dataKey={`${model}_rpm`} name={`Model ${model}`}
                    fill={MODEL_COLORS[i % MODEL_COLORS.length]} opacity={0.85} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      )}

      {/* Full data tables per model */}
      {modelRows.map(({ model, rows }) => (
        <div key={model} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-800">Model {model} — Full Metrics</h3>
            <div className="flex gap-3 text-xs text-gray-500">
              <span>Input: <strong>{(rows[0]?.['Input Length'] / 1000).toFixed(0)}K</strong> tok</span>
              <span>Output: <strong>{(rows[0]?.['Output Length'] / 1000).toFixed(1)}K</strong> tok</span>
              <span>Cache: <strong>{((rows[0]?.['Cache %'] ?? 0) * 100).toFixed(0)}%</strong></span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full data-table">
              <thead>
                <tr>
                  {COLS.map((col) => (
                    <th key={col.key} className="first:text-left">
                      <div>{col.label}</div>
                      {col.unit && <div className="font-normal normal-case tracking-normal opacity-60">{col.unit}</div>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {rows.map((row, ri) => (
                  <tr key={ri}>
                    {COLS.map((col) => {
                      const v = row[col.key]
                      const isFixed = ['Input Length', 'Output Length', 'Cache %'].includes(col.key)
                      return (
                        <td key={col.key} className={`first:text-left ${isFixed && ri > 0 ? 'text-gray-300' : ''}`}>
                          {col.key === 'Cache %'
                            ? `${((v as number) * 100).toFixed(0)}%`
                            : col.key === 'TTFT (ms)'
                            ? fmtMs(v as number)
                            : fmt(v as number, col.key.includes('(ms)') ? 1 : 0)}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  )
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4">
      <div className="mb-3">
        <h4 className="text-sm font-semibold text-gray-800">{title}</h4>
        <p className="text-xs text-gray-400">{subtitle}</p>
      </div>
      {children}
    </div>
  )
}
