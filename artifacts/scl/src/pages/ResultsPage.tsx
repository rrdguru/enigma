import { useState, useEffect } from 'react'
import { useLocation } from 'wouter'
import { motion } from 'framer-motion'
import { ArrowLeft, TrendingUp, DollarSign, Users, Megaphone, Target } from 'lucide-react'

function formatRevenue(v: number) {
  if (v >= 10000000) return `Rs ${(v / 10000000).toFixed(1)}Cr`
  if (v >= 100000) return `Rs ${(v / 100000).toFixed(1)}L`
  return `Rs ${v.toLocaleString()}`
}

function getPositioningLabel(decisions: any): string {
  if (!decisions) return 'Not recorded'
  // v2 format
  if (decisions.version === 2 && decisions.decisions?.positioning) {
    const pos = decisions.decisions.positioning
    if (typeof pos === 'string') return pos
    if (pos?.primary) return pos.primary + (pos.secondary ? ` + ${pos.secondary}` : '')
  }
  // flat format
  if (decisions.positioning) {
    const pos = decisions.positioning
    if (typeof pos === 'string') return pos
    if (pos?.primary) return pos.primary + (pos.secondary ? ` + ${pos.secondary}` : '')
  }
  return 'Not recorded'
}

function getPriceLabel(decisions: any): string | null {
  let priceLevel: number | null = null
  if (decisions?.version === 2 && decisions.decisions?.pricing?.priceLevel != null) {
    priceLevel = decisions.decisions.pricing.priceLevel
  } else if (decisions?.pricing?.priceLevel != null) {
    priceLevel = decisions.pricing.priceLevel
  }
  if (priceLevel == null) return null
  const rs = Math.round(5 + (priceLevel / 100) * 45)
  return `~Rs ${rs}`
}

export default function ResultsPage() {
  const [, navigate] = useLocation()
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const id = localStorage.getItem('scl_participant_id')
    if (!id) { navigate('/'); return }
    loadResults(id)
  }, [])

  const loadResults = async (id: string) => {
    try {
      const res = await fetch(`/api/participants/${id}/results`)
      const d = await res.json()
      if (res.ok) setData(d)
    } catch {}
    setLoading(false)
  }

  if (loading) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
    </div>
  }

  if (!data) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="text-center">
        <p className="text-slate-600 mb-4">No results found.</p>
        <button onClick={() => navigate('/')} className="text-blue-600 hover:underline">Go Home</button>
      </div>
    </div>
  }

  const finalMetrics = data.finalOutcomes ? [
    { label: 'Revenue', value: formatRevenue(data.finalOutcomes.revenue), icon: DollarSign, color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
    { label: 'Market Share', value: `${data.finalOutcomes.marketShare}%`, icon: Users, color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
    { label: 'Profitability', value: `${data.finalOutcomes.profitability}%`, icon: TrendingUp, color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200' },
    { label: 'Brand Equity', value: `${data.finalOutcomes.brandEquity}`, icon: Target, color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
    { label: 'Awareness', value: `${data.finalOutcomes.awareness}%`, icon: Megaphone, color: 'text-rose-700', bg: 'bg-rose-50 border-rose-200' },
  ] : []

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-center gap-4 mb-8">
          <button onClick={() => navigate('/')} className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50">
            <ArrowLeft className="w-4 h-4 text-slate-600" />
          </button>
          <div>
            <h1 className="text-2xl font-display font-bold text-slate-900">Your Simulation Results</h1>
            <p className="text-sm text-slate-500">{data.email} · {data.startingRole}</p>
          </div>
        </div>

        {/* Final Performance Metrics */}
        {finalMetrics.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-white border border-slate-200 rounded-xl p-6 mb-6 shadow-sm">
            <h2 className="text-lg font-display font-bold text-slate-900 mb-4">Final Performance (End of Round 6)</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {finalMetrics.map((m, i) => (
                <div key={i} className={`border rounded-xl p-4 text-center ${m.bg}`}>
                  <m.icon className={`w-5 h-5 mx-auto mb-1.5 ${m.color}`} />
                  <div className={`text-xl font-bold ${m.color}`}>{m.value}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{m.label}</div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Round-by-round journey */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white border border-slate-200 rounded-xl p-6 mb-6 shadow-sm">
          <h2 className="text-lg font-display font-bold text-slate-900 mb-4">Round-by-Round Journey</h2>
          <div className="space-y-4">
            {data.rounds?.map((r: any) => {
              const positioning = getPositioningLabel(r.decisions)
              const priceLabel = getPriceLabel(r.decisions)
              const outcomes = r.outcomes as any
              return (
                <div key={r.roundNumber} className="border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition-colors">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">
                        {r.roundNumber}
                      </div>
                      <div>
                        <span className="text-sm font-bold text-slate-900">Round {r.roundNumber}</span>
                        <span className="text-xs text-slate-400 ml-2">Months {(r.roundNumber - 1) * 6 + 1}–{r.roundNumber * 6}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-500">Positioning</div>
                      <div className="text-sm font-semibold text-slate-800">{positioning}</div>
                    </div>
                  </div>

                  {outcomes && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
                      {[
                        { label: 'Revenue', value: formatRevenue(outcomes.revenue) },
                        { label: 'Market Share', value: `${outcomes.marketShare}%` },
                        { label: 'Profitability', value: `${outcomes.profitability}%` },
                        { label: 'Awareness', value: `${outcomes.awareness}%` },
                      ].map((metric, mi) => (
                        <div key={mi} className="bg-slate-50 rounded-lg p-2.5 text-center">
                          <div className="text-[10px] text-slate-400 mb-0.5">{metric.label}</div>
                          <div className="text-sm font-bold text-slate-800">{metric.value}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-4 text-xs text-slate-500">
                    {priceLabel && <span>Price: <span className="font-medium text-slate-700">{priceLabel}</span></span>}
                    {outcomes?.brandEquity && <span>Brand Equity: <span className="font-medium text-slate-700">{outcomes.brandEquity}</span></span>}
                  </div>

                  {r.reflectionText && (
                    <div className="mt-3 text-xs text-slate-600 italic border-t border-slate-100 pt-3">
                      "{r.reflectionText.substring(0, 250)}{r.reflectionText.length > 250 ? '...' : ''}"
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </motion.div>

        <div className="text-center text-sm text-slate-400 pb-8">
          Thank you for completing the Strategic Consequence Lab simulation.
        </div>
      </div>
    </div>
  )
}
