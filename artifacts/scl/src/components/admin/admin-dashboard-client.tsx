'use client'

import { useState, useEffect, useCallback } from 'react'
import { useLocation } from 'wouter'
import { getAdminSession, clearAdminSession, getAuthHeaders } from '@/lib/auth'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users, Eye, Download, RotateCcw, LogOut,
  CheckCircle, Clock, AlertTriangle, Loader2,
  Sparkles, Trophy, BarChart3, FileText, Beaker, Activity
} from 'lucide-react'
import { toast } from 'sonner'

export default function AdminDashboardClient() {
  const [, navigate] = useLocation()
  const session = getAdminSession()
  const [participants, setParticipants] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [resetting, setResetting] = useState(false)
  const [activeTab, setActiveTab] = useState<'monitor' | 'rounds' | 'research' | 'export'>('monitor')
  const [selectedParticipant, setSelectedParticipant] = useState<string | null>(null)
  const [participantDetail, setParticipantDetail] = useState<any>(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    if (!session) navigate('/admin/login')
  }, [])

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/participants', { headers: getAuthHeaders() })
      const data = await res.json()
      if (res.ok) setParticipants(data)
      setLoading(false)
    } catch { setLoading(false) }
  }, [])

  useEffect(() => {
    if (session) {
      fetchData()
      const interval = setInterval(fetchData, 8000)
      return () => clearInterval(interval)
    }
  }, [])

  const handleReset = async () => {
    if (!confirm('Reset ALL simulation data? This deletes all participants, rounds, intervention views, and legacy data. This CANNOT be undone.')) return
    if (!confirm('Are you absolutely sure? All research data will be permanently lost.')) return
    setResetting(true)
    try {
      await fetch('/api/admin/reset', { method: 'POST', headers: getAuthHeaders() })
      toast.success('All simulation data cleared.')
      setParticipants([])
      setSelectedParticipant(null)
      setParticipantDetail(null)
      fetchData()
    } catch { toast.error('Reset failed') }
    setResetting(false)
  }

  const handleExportJSON = async () => {
    setExporting(true)
    try {
      const res = await fetch('/api/admin/export-research', { headers: getAuthHeaders() })
      const data = await res.json()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `scl-research-export-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Research data exported!')
    } catch { toast.error('Export failed') }
    setExporting(false)
  }

  const handleExportCSV = async () => {
    setExporting(true)
    try {
      const res = await fetch('/api/admin/export-csv', { headers: getAuthHeaders() })
      const text = await res.text()
      const blob = new Blob([text], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `scl-research-data-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success('CSV exported!')
    } catch { toast.error('CSV export failed') }
    setExporting(false)
  }

  const loadParticipantDetail = async (id: string) => {
    setSelectedParticipant(id)
    try {
      const res = await fetch(`/api/participants/${id}/results`)
      const data = await res.json()
      if (res.ok) setParticipantDetail(data)
    } catch { toast.error('Failed to load participant detail') }
  }

  if (!session) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div>
  }

  const totalParticipants = participants.length
  const completedParticipants = participants.filter((p: any) => p.currentRound >= 6).length
  const researchParticipants = participants.filter((p: any) => p.simulationMode === 'research').length
  const conditionCounts = participants.reduce((acc: any, p: any) => {
    acc[p.experimentalCondition || 'control'] = (acc[p.experimentalCondition || 'control'] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  const formatRevenue = (v: number) => {
    if (v >= 10000000) return `Rs ${(v / 10000000).toFixed(1)}Cr`
    if (v >= 100000) return `Rs ${(v / 100000).toFixed(1)}L`
    return `Rs ${v?.toLocaleString() || 0}`
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-display font-bold text-slate-900">Research Dashboard</h1>
            <p className="text-xs text-slate-500">Strategic Consequence Lab - Facilitator Panel</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleReset} disabled={resetting}
              className="flex items-center gap-1.5 px-3 py-2 text-xs bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50">
              <RotateCcw className="w-3.5 h-3.5" /> {resetting ? 'Resetting...' : 'Reset All'}
            </button>
            <button onClick={() => { clearAdminSession(); navigate('/admin/login') }}
              className="flex items-center gap-1.5 px-3 py-2 text-xs bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200">
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500 mb-1">Total Participants</div>
            <div className="text-2xl font-bold text-slate-900">{totalParticipants}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500 mb-1">Completed (6 rounds)</div>
            <div className="text-2xl font-bold text-green-600">{completedParticipants}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500 mb-1">Research Mode</div>
            <div className="text-2xl font-bold text-blue-600">{researchParticipants}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500 mb-1">Conditions</div>
            <div className="flex gap-2 mt-1">
              {Object.entries(conditionCounts).map(([k, v]) => (
                <span key={k} className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded font-medium">{k}: {v as number}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6">
          {[
            { id: 'monitor', label: 'Live Monitor', icon: Activity },
            { id: 'rounds', label: 'Round Data', icon: BarChart3 },
            { id: 'research', label: 'Research View', icon: Beaker },
            { id: 'export', label: 'Export Data', icon: Download },
          ].map((t) => {
            const Icon = t.icon
            return (
              <button key={t.id} onClick={() => setActiveTab(t.id as any)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === t.id ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}>
                <Icon className="w-4 h-4" />{t.label}
              </button>
            )
          })}
        </div>

        {/* Tab Content */}
        {activeTab === 'monitor' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-display font-bold text-slate-900 mb-4">Live Participant Progress</h2>
            {participants.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No participants yet. They will appear here once they join.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="text-left py-2 text-xs text-slate-500 font-medium">Email</th>
                      <th className="text-left py-2 text-xs text-slate-500 font-medium">Role</th>
                      <th className="text-left py-2 text-xs text-slate-500 font-medium">Mode</th>
                      <th className="text-left py-2 text-xs text-slate-500 font-medium">Condition</th>
                      <th className="text-center py-2 text-xs text-slate-500 font-medium">Round</th>
                      <th className="text-left py-2 text-xs text-slate-500 font-medium">Status</th>
                      <th className="text-left py-2 text-xs text-slate-500 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {participants.map((p: any) => (
                      <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="py-2.5 text-slate-900 font-medium text-xs">{p.email}</td>
                        <td className="py-2.5"><span className="text-xs bg-slate-100 px-2 py-0.5 rounded">{p.startingRole || 'N/A'}</span></td>
                        <td className="py-2.5"><span className={`text-xs px-2 py-0.5 rounded ${p.simulationMode === 'research' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>{p.simulationMode}</span></td>
                        <td className="py-2.5"><span className="text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">{p.experimentalCondition || 'control'}</span></td>
                        <td className="py-2.5 text-center">
                          <div className="flex gap-0.5 justify-center">
                            {[1,2,3,4,5,6].map(r => (
                              <div key={r} className={`w-4 h-4 rounded text-[9px] flex items-center justify-center font-bold ${
                                r <= (p.currentRound || 0) ? 'bg-green-500 text-white' : 'bg-slate-200 text-slate-400'
                              }`}>{r}</div>
                            ))}
                          </div>
                        </td>
                        <td className="py-2.5">
                          {p.completedAt ? (
                            <span className="text-xs text-green-600 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Complete</span>
                          ) : p.currentRound > 0 ? (
                            <span className="text-xs text-blue-600 flex items-center gap-1"><Clock className="w-3 h-3" /> In progress</span>
                          ) : (
                            <span className="text-xs text-slate-400">Not started</span>
                          )}
                        </td>
                        <td className="py-2.5">
                          <button onClick={() => loadParticipantDetail(p.id)} className="text-xs text-blue-600 hover:underline">View Details</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'rounds' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-display font-bold text-slate-900 mb-4">Round-Level Data</h2>
            <p className="text-sm text-slate-500 mb-4">Select a participant to view their round-by-round decisions and outcomes.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="border border-slate-200 rounded-lg p-3 max-h-96 overflow-y-auto">
                <div className="text-xs font-semibold text-slate-500 mb-2">Participants</div>
                {participants.map((p: any) => (
                  <button key={p.id} onClick={() => loadParticipantDetail(p.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs mb-1 transition-all ${
                      selectedParticipant === p.id ? 'bg-blue-50 border border-blue-300 text-blue-900' : 'hover:bg-slate-50 text-slate-700'
                    }`}>
                    <div className="font-medium">{p.email}</div>
                    <div className="text-[10px] text-slate-400">{p.startingRole} - Round {p.currentRound || 0}/6</div>
                  </button>
                ))}
              </div>
              <div className="md:col-span-2">
                {participantDetail ? (
                  <div className="space-y-3">
                    <div className="text-sm font-semibold text-slate-900 mb-2">{participantDetail.email} ({participantDetail.startingRole})</div>
                    {participantDetail.rounds?.map((r: any) => (
                      <div key={r.roundNumber} className="border border-slate-200 rounded-lg p-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold text-slate-700">Round {r.roundNumber}</span>
                          <span className="text-[10px] text-slate-400">Positioning: {r.decisions?.positioning || 'N/A'}</span>
                        </div>
                        {r.outcomes && (
                          <div className="grid grid-cols-4 gap-2 text-[11px] mb-2">
                            <div><span className="text-slate-500">Share:</span> <span className="font-semibold">{r.outcomes.marketShare}%</span></div>
                            <div><span className="text-slate-500">Equity:</span> <span className="font-semibold">{r.outcomes.brandEquity}</span></div>
                            <div><span className="text-slate-500">Revenue:</span> <span className="font-semibold">{formatRevenue(r.outcomes.revenue)}</span></div>
                            <div><span className="text-slate-500">Profit:</span> <span className="font-semibold">{r.outcomes.profitability}%</span></div>
                          </div>
                        )}
                        {r.reflectionText && (
                          <div className="text-[11px] text-slate-600 italic bg-slate-50 rounded p-2 mt-1">
                            "{r.reflectionText.substring(0, 300)}{r.reflectionText.length > 300 ? '...' : ''}"
                          </div>
                        )}
                      </div>
                    ))}
                    {(!participantDetail.rounds || participantDetail.rounds.length === 0) && (
                      <p className="text-sm text-slate-400 py-4">No rounds completed yet.</p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 py-8 text-center">Select a participant to view round data.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'research' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-display font-bold text-slate-900 mb-4">Research Analytics</h2>

            {/* Condition Distribution */}
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Experimental Condition Distribution</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {['control', 'framework', 'case', 'narrative'].map((cond) => {
                  const count = conditionCounts[cond] || 0
                  const researchCount = participants.filter((p: any) => p.experimentalCondition === cond && p.simulationMode === 'research').length
                  return (
                    <div key={cond} className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                      <div className="text-xs text-slate-500 capitalize mb-1">{cond}</div>
                      <div className="text-xl font-bold text-slate-900">{count}</div>
                      <div className="text-[10px] text-blue-600">{researchCount} in research mode</div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Role Distribution */}
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Starting Role Distribution</h3>
              <div className="grid grid-cols-3 gap-3">
                {['startup', 'leader', 'declining'].map((role) => {
                  const count = participants.filter((p: any) => p.startingRole === role).length
                  return (
                    <div key={role} className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                      <div className="text-xs text-slate-500 capitalize mb-1">{role}</div>
                      <div className="text-xl font-bold text-slate-900">{count}</div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Metadata Summary */}
            <div>
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Participant Demographics</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div className="text-xs text-slate-500 mb-1">Avg Age</div>
                  <div className="text-lg font-bold text-slate-900">
                    {participants.filter((p: any) => p.age).length > 0
                      ? Math.round(participants.filter((p: any) => p.age).reduce((sum: number, p: any) => sum + p.age, 0) / participants.filter((p: any) => p.age).length)
                      : 'N/A'}
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div className="text-xs text-slate-500 mb-1">Avg Work Exp (years)</div>
                  <div className="text-lg font-bold text-slate-900">
                    {participants.filter((p: any) => p.workExperience != null).length > 0
                      ? Math.round(participants.filter((p: any) => p.workExperience != null).reduce((sum: number, p: any) => sum + (p.workExperience || 0), 0) / participants.filter((p: any) => p.workExperience != null).length * 10) / 10
                      : 'N/A'}
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div className="text-xs text-slate-500 mb-1">Institutions</div>
                  <div className="text-lg font-bold text-slate-900">
                    {new Set(participants.filter((p: any) => p.institution).map((p: any) => p.institution)).size || 'N/A'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'export' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-display font-bold text-slate-900 mb-4">Export Research Data</h2>
            <p className="text-sm text-slate-500 mb-6">Export all participant data, decisions, outcomes, reflections, timing data, and intervention exposure for analysis.</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
              <div className="border border-slate-200 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-3">
                  <FileText className="w-5 h-5 text-blue-600" />
                  <h3 className="text-sm font-semibold text-slate-900">JSON Export (Full)</h3>
                </div>
                <p className="text-xs text-slate-500 mb-4">Complete nested data structure with all fields. Best for custom analysis scripts (Python, R).</p>
                <button onClick={handleExportJSON} disabled={exporting}
                  className="w-full px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50">
                  {exporting ? 'Exporting...' : 'Download JSON'}
                </button>
              </div>
              <div className="border border-slate-200 rounded-xl p-5">
                <div className="flex items-center gap-2 mb-3">
                  <BarChart3 className="w-5 h-5 text-green-600" />
                  <h3 className="text-sm font-semibold text-slate-900">CSV Export (Flat)</h3>
                </div>
                <p className="text-xs text-slate-500 mb-4">Flattened round-level data. One row per participant per round. Ready for Excel, SPSS, Stata.</p>
                <button onClick={handleExportCSV} disabled={exporting}
                  className="w-full px-4 py-2.5 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700 disabled:opacity-50">
                  {exporting ? 'Exporting...' : 'Download CSV'}
                </button>
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h4 className="text-sm font-semibold text-blue-900 mb-2">Data Fields Included</h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 text-xs text-blue-800">
                <span>Participant ID</span><span>Email</span><span>Age, Gender</span>
                <span>Institution</span><span>MBA Stage</span><span>Work Experience</span>
                <span>Starting Role</span><span>Experimental Condition</span><span>Simulation Mode</span>
                <span>Round Number</span><span>All Decision Variables</span><span>All Outcome Metrics</span>
                <span>Reflection Text</span><span>AI Debrief Text</span><span>Phase Timestamps</span>
                <span>Phase Durations (sec)</span><span>Intervention Exposure</span><span>View Duration</span>
              </div>
            </div>
          </div>
        )}

        {/* Participant Detail Modal */}
        <AnimatePresence>
          {selectedParticipant && participantDetail && activeTab === 'monitor' && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
              onClick={() => { setSelectedParticipant(null); setParticipantDetail(null) }}
            >
              <motion.div
                initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
                className="bg-white rounded-2xl max-w-2xl w-full max-h-[80vh] overflow-y-auto p-6 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-display font-bold text-slate-900">{participantDetail.email}</h3>
                    <p className="text-xs text-slate-500">Role: {participantDetail.startingRole}</p>
                  </div>
                  <button onClick={() => { setSelectedParticipant(null); setParticipantDetail(null) }}
                    className="text-slate-400 hover:text-slate-600 text-xl">&times;</button>
                </div>

                {participantDetail.finalOutcomes && (
                  <div className="grid grid-cols-4 gap-2 mb-4">
                    {[
                      { label: 'Final Revenue', value: formatRevenue(participantDetail.finalOutcomes.revenue) },
                      { label: 'Market Share', value: `${participantDetail.finalOutcomes.marketShare}%` },
                      { label: 'Brand Equity', value: participantDetail.finalOutcomes.brandEquity },
                      { label: 'Profitability', value: `${participantDetail.finalOutcomes.profitability}%` },
                    ].map((m, i) => (
                      <div key={i} className="bg-blue-50 rounded-lg p-2 text-center">
                        <div className="text-[10px] text-blue-600">{m.label}</div>
                        <div className="text-sm font-bold text-slate-900">{m.value}</div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-3">
                  {participantDetail.rounds?.map((r: any) => (
                    <div key={r.roundNumber} className="border border-slate-200 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold">Round {r.roundNumber}</span>
                        <span className="text-[10px] text-slate-400">{r.decisions?.positioning || 'N/A'}</span>
                      </div>
                      {r.outcomes && (
                        <div className="grid grid-cols-3 gap-1 text-[11px]">
                          <span>Share: {r.outcomes.marketShare}%</span>
                          <span>Equity: {r.outcomes.brandEquity}</span>
                          <span>Revenue: {formatRevenue(r.outcomes.revenue)}</span>
                        </div>
                      )}
                      {r.reflectionText && <p className="text-[10px] text-slate-500 mt-1 italic">"{r.reflectionText.substring(0, 200)}"</p>}
                    </div>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
