'use client'

import { useState, useEffect, useCallback } from 'react'
import { Settings, Upload as UploadIcon, Users, Wrench, ChevronDown, X } from 'lucide-react'
import type { AllModels, Thresholds } from '@/lib/types'
import { DEFAULT_THRESHOLDS, PROFILE_META } from '@/lib/types'
import { normalizePrebaked } from '@/lib/parseXlsx'
import CustomerView from '@/components/CustomerView'
import EngineerView from '@/components/EngineerView'
import FileUpload from '@/components/FileUpload'
import type { ProfileData } from '@/lib/types'

type Tab = 'customer' | 'engineer'

export default function Home() {
  const [models, setModels] = useState<AllModels>({})
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('customer')
  const [selectedModels, setSelectedModels] = useState<string[]>([])
  const [selectedProfile, setSelectedProfile] = useState('1')
  const [thresholds, setThresholds] = useState<Thresholds>(DEFAULT_THRESHOLDS)
  const [showSettings, setShowSettings] = useState(false)
  const [showUpload, setShowUpload] = useState(false)

  // Load pre-baked data
  useEffect(() => {
    fetch('/perf_data.json')
      .then((r) => r.json())
      .then((raw) => {
        const normalized = normalizePrebaked(raw)
        setModels(normalized)
        // Select all models by default
        setSelectedModels(Object.keys(normalized).sort())
        // Auto-select first available profile
        const firstProfile = getAvailableProfiles(normalized, Object.keys(normalized).sort())
        if (firstProfile.length > 0) setSelectedProfile(firstProfile[0])
      })
      .finally(() => setLoading(false))
  }, [])

  function getAvailableProfiles(m: AllModels, mods: string[]): string[] {
    const profileSet = new Set<string>()
    for (const model of mods) {
      for (const profile of Object.keys(m[model] ?? {})) {
        profileSet.add(profile)
      }
    }
    return Array.from(profileSet).sort((a, b) => parseInt(a) - parseInt(b))
  }

  const availableModels = Object.keys(models).sort()
  const availableProfiles = getAvailableProfiles(models, availableModels)

  const handleUpload = useCallback((model: string, profile: string, data: ProfileData) => {
    setModels((prev) => ({
      ...prev,
      [model]: {
        ...(prev[model] ?? {}),
        [profile]: data,
      },
    }))
    // Auto-select newly uploaded model
    setSelectedModels((prev) => prev.includes(model) ? prev : [...prev, model].sort())
  }, [])

  const toggleModel = (model: string) => {
    setSelectedModels((prev) =>
      prev.includes(model) ? prev.filter((m) => m !== model) : [...prev, model].sort()
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">Loading performance data…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top nav */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 bg-orange-500 rounded-lg flex items-center justify-center">
                <span className="text-white text-xs font-bold">C</span>
              </div>
              <span className="font-semibold text-gray-900 text-sm">Cerebras Performance Dashboard</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowUpload(!showUpload)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600
                           hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
              >
                <UploadIcon size={14} />
                Add Model
              </button>
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600
                           hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
              >
                <Settings size={14} />
                Settings
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Upload panel */}
      {showUpload && (
        <div className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-700">Upload Additional Perf Sweeps</h2>
              <button onClick={() => setShowUpload(false)} className="text-gray-400 hover:text-gray-600">
                <X size={16} />
              </button>
            </div>
            <FileUpload onLoad={handleUpload} />
          </div>
        </div>
      )}

      {/* Settings panel */}
      {showSettings && (
        <div className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-700">Go/No-Go Thresholds</h2>
              <button onClick={() => setShowSettings(false)} className="text-gray-400 hover:text-gray-600">
                <X size={16} />
              </button>
            </div>
            <div className="flex flex-wrap gap-6">
              <ThresholdInput
                label="Max TTFT (ms)"
                value={thresholds.ttftMs}
                onChange={(v) => setThresholds((t) => ({ ...t, ttftMs: v }))}
              />
              <ThresholdInput
                label="Min Gen Speed (tok/s/user)"
                value={thresholds.genSpeedTps}
                onChange={(v) => setThresholds((t) => ({ ...t, genSpeedTps: v }))}
              />
              <ThresholdInput
                label="Min RPM"
                value={thresholds.rpmMin}
                onChange={(v) => setThresholds((t) => ({ ...t, rpmMin: v }))}
              />
              <button
                className="self-end px-3 py-1.5 text-xs text-gray-500 hover:text-gray-700 border border-gray-200 rounded-lg"
                onClick={() => setThresholds(DEFAULT_THRESHOLDS)}
              >
                Reset to defaults
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex gap-6">
          {/* Sidebar */}
          <aside className="w-56 shrink-0">
            {/* Models */}
            <div className="bg-white border border-gray-200 rounded-xl p-4 mb-4">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Models</h3>
              <div className="space-y-1">
                {availableModels.map((model) => (
                  <button
                    key={model}
                    onClick={() => toggleModel(model)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors
                      ${selectedModels.includes(model)
                        ? 'bg-orange-50 text-orange-700 font-medium'
                        : 'text-gray-600 hover:bg-gray-50'}`}
                  >
                    <span>Model {model}</span>
                    {selectedModels.includes(model) && (
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                    )}
                  </button>
                ))}
                {availableModels.length === 0 && (
                  <p className="text-xs text-gray-400 text-center py-2">No models loaded</p>
                )}
              </div>
            </div>

            {/* Traffic Profiles */}
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Traffic Profile</h3>
              <div className="space-y-1">
                {availableProfiles.map((profile) => {
                  const meta = PROFILE_META[parseInt(profile)]
                  const hasData = selectedModels.some((m) => models[m]?.[profile])
                  return (
                    <button
                      key={profile}
                      onClick={() => setSelectedProfile(profile)}
                      disabled={!hasData}
                      className={`w-full flex items-start gap-2 px-3 py-2.5 rounded-lg text-left transition-colors
                        ${selectedProfile === profile
                          ? 'bg-orange-50 text-orange-700'
                          : hasData
                          ? 'text-gray-600 hover:bg-gray-50'
                          : 'text-gray-300 cursor-not-allowed'}`}
                    >
                      <span className="text-xs font-semibold mt-0.5 shrink-0">P{profile}</span>
                      <div>
                        <div className="text-xs font-medium leading-tight">
                          {meta?.name ?? `Profile ${profile}`}
                        </div>
                        {meta && (
                          <div className="text-xs opacity-60 leading-tight mt-0.5 truncate">
                            {meta.description.split('—')[0].trim()}
                          </div>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </aside>

          {/* Main content */}
          <main className="flex-1 min-w-0">
            {/* Audience tabs */}
            <div className="flex gap-1 bg-white border border-gray-200 rounded-xl p-1 mb-5 w-fit">
              <TabButton active={tab === 'customer'} onClick={() => setTab('customer')}>
                <Users size={14} />
                Customer View
              </TabButton>
              <TabButton active={tab === 'engineer'} onClick={() => setTab('engineer')}>
                <Wrench size={14} />
                Engineer View
              </TabButton>
            </div>

            {tab === 'customer' ? (
              <CustomerView
                models={models}
                selectedModels={selectedModels}
                selectedProfile={selectedProfile}
                thresholds={thresholds}
              />
            ) : (
              <EngineerView
                models={models}
                selectedModels={selectedModels}
                selectedProfile={selectedProfile}
              />
            )}
          </main>
        </div>
      </div>
    </div>
  )
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors
        ${active ? 'bg-orange-500 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
    >
      {children}
    </button>
  )
}

function ThresholdInput({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-32 px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-300"
      />
    </div>
  )
}
