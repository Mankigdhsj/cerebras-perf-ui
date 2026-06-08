'use client'

import { useMemo } from 'react'
import { CheckCircle2, XCircle, AlertCircle, Zap, Clock, Activity, BarChart3 } from 'lucide-react'
import type { AllModels, Thresholds } from '@/lib/types'
import { PROFILE_META } from '@/lib/types'
import { bestRow, minBatchRow, goNoGo, fmt, fmtMs, GONOGO_COLOR, GONOGO_LABEL, buildModelSummary } from '@/lib/utils'

interface Props {
  models: AllModels
  selectedModels: string[]
  selectedProfile: string
  thresholds: Thresholds
}

const GoIcon = ({ verdict }: { verdict: string }) => {
  if (verdict === 'go') return <CheckCircle2 size={20} className="text-green-500" />
  if (verdict === 'no-go') return <XCircle size={20} className="text-red-500" />
  return <AlertCircle size={20} className="text-yellow-500" />
}

export default function CustomerView({ models, selectedModels, selectedProfile, thresholds }: Props) {
  const summaries = useMemo(() => {
    return selectedModels.flatMap((model) => {
      const profileData = models[model]?.[selectedProfile]
      if (!profileData) return []
      return [buildModelSummary(model, selectedProfile, profileData.rows, thresholds)]
    })
  }, [models, selectedModels, selectedProfile, thresholds])

  const profileMeta = PROFILE_META[parseInt(selectedProfile)]
  const profileInfo = useMemo(() => {
    // Get actual params from first available model
    for (const model of selectedModels) {
      const pd = models[model]?.[selectedProfile]
      if (pd) return pd
    }
    return null
  }, [models, selectedModels, selectedProfile])

  if (summaries.length === 0) {
    return (
      <div className="text-center py-16 text-gray-400">
        <Activity size={40} className="mx-auto mb-3 opacity-40" />
        <p className="text-sm">No data for the selected model(s) + profile combination.</p>
        <p className="text-xs mt-1">Select a different profile or upload the corresponding xlsx file.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Profile context */}
      {profileMeta && (
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-start gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-semibold text-orange-500 uppercase tracking-wider">
                  Profile {selectedProfile}
                </span>
              </div>
              <h2 className="text-lg font-semibold text-gray-900">{profileMeta.name}</h2>
              <p className="text-sm text-gray-500 mt-0.5">{profileMeta.description}</p>
            </div>
            {profileInfo && (
              <div className="flex gap-4 text-xs text-gray-500 shrink-0">
                <div className="text-right">
                  <div className="font-mono text-gray-900 font-semibold">
                    {(profileInfo.inputLength / 1000).toFixed(0)}K
                  </div>
                  <div>input tokens</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-gray-900 font-semibold">
                    {(profileInfo.outputLength / 1000).toFixed(1)}K
                  </div>
                  <div>output tokens</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-gray-900 font-semibold">
                    {(profileInfo.cachePercent * 100).toFixed(0)}%
                  </div>
                  <div>cached</div>
                </div>
              </div>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {profileMeta.useCases.map((uc) => (
              <span key={uc} className="text-xs bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full">
                {uc}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Go/No-Go cards */}
      <div className={`grid gap-4 ${summaries.length === 1 ? 'grid-cols-1' : summaries.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
        {summaries.map((s) => {
          const colorCls = GONOGO_COLOR[s.goNoGo]
          return (
            <div key={s.model} className={`rounded-xl border-2 p-5 ${colorCls}`}>
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-widest opacity-70">
                    Model {s.model}
                  </span>
                  <div className="flex items-center gap-2 mt-1">
                    <GoIcon verdict={s.goNoGo} />
                    <span className="text-2xl font-bold tracking-tight">
                      {GONOGO_LABEL[s.goNoGo]}
                    </span>
                  </div>
                </div>
              </div>

              {/* Key metrics */}
              <div className="space-y-3">
                <MetricRow
                  icon={<Clock size={14} />}
                  label="Time to first token"
                  value={fmtMs(s.ttftMs)}
                  sub={s.ttftMs <= thresholds.ttftMs ? 'Within target' : `Exceeds ${thresholds.ttftMs}ms target`}
                  ok={s.ttftMs <= thresholds.ttftMs}
                />
                <MetricRow
                  icon={<Zap size={14} />}
                  label="Generation speed"
                  value={`${fmt(s.genSpeedTps)} tok/s`}
                  sub={s.genSpeedTps >= thresholds.genSpeedTps ? 'Within target' : `Below ${thresholds.genSpeedTps} tok/s target`}
                  ok={s.genSpeedTps >= thresholds.genSpeedTps}
                />
                <MetricRow
                  icon={<BarChart3 size={14} />}
                  label="Requests per minute"
                  value={fmt(s.rpm)}
                  sub={s.rpm >= thresholds.rpmMin ? 'Sufficient capacity' : 'May need more hardware'}
                  ok={s.rpm >= thresholds.rpmMin}
                />
              </div>
            </div>
          )
        })}
      </div>

      {/* Side-by-side comparison table (when >1 model selected) */}
      {summaries.length > 1 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-700">Model Comparison</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider py-2.5 px-5">
                    Metric
                  </th>
                  {summaries.map((s) => (
                    <th key={s.model} className="text-right text-xs font-semibold text-gray-700 uppercase py-2.5 px-5">
                      Model {s.model}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {[
                  { label: 'Verdict', render: (s: typeof summaries[0]) => (
                    <span className={`inline-block px-2 py-0.5 rounded text-xs font-bold ${GONOGO_COLOR[s.goNoGo]}`}>
                      {GONOGO_LABEL[s.goNoGo]}
                    </span>
                  )},
                  { label: 'TTFT', render: (s: typeof summaries[0]) => fmtMs(s.ttftMs) },
                  { label: 'Gen Speed (tok/s/user)', render: (s: typeof summaries[0]) => fmt(s.genSpeedTps, 1) },
                  { label: 'RPM', render: (s: typeof summaries[0]) => fmt(s.rpm, 0) },
                  { label: 'Throughput (t/s)', render: (s: typeof summaries[0]) => fmt(s.throughputTps, 0) },
                  { label: 'Throughput / box', render: (s: typeof summaries[0]) => fmt(s.throughputPerBox, 0) },
                ].map(({ label, render }) => (
                  <tr key={label} className="hover:bg-gray-50">
                    <td className="py-2.5 px-5 text-sm text-gray-600">{label}</td>
                    {summaries.map((s) => (
                      <td key={s.model} className="py-2.5 px-5 text-right text-sm font-mono">
                        {typeof render(s) === 'string' ? render(s) : render(s)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Threshold footnote */}
      <p className="text-xs text-gray-400 text-center">
        Go/No-Go thresholds: TTFT ≤ {thresholds.ttftMs}ms · Gen speed ≥ {thresholds.genSpeedTps} tok/s/user · RPM ≥ {thresholds.rpmMin}.
        {' '}Adjust in Settings.
      </p>
    </div>
  )
}

function MetricRow({
  icon, label, value, sub, ok
}: {
  icon: React.ReactNode
  label: string
  value: string
  sub: string
  ok: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 text-xs opacity-80">
        {icon}
        <span>{label}</span>
      </div>
      <div className="text-right">
        <div className="text-sm font-semibold font-mono">{value}</div>
        <div className={`text-xs ${ok ? 'opacity-60' : 'font-medium'}`}>{sub}</div>
      </div>
    </div>
  )
}
