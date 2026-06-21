'use client'

import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { BarChart3, ArrowRight, TrendingUp, TrendingDown, Minus, Users, MessageCircle, Zap, Info, Eye, HelpCircle, Search, Microscope } from 'lucide-react'
import ResearchReportsDisplay from './research-reports-display'
import PerceptualMap, { PerceptualMapLegend } from '@/components/perceptual-map'
import { getResearchedSegments, SEGMENT_KEY_TO_NAME } from '@/lib/market-map'

interface Props {
  roundNumber: number
  participantId: string
  onContinue: () => void
}

// Metric explanations for tooltips
// Policy: explain what the metric means and why it matters.
// Do NOT reveal what inputs drive it — that is what participants must infer.
const METRIC_TOOLTIPS: Record<string, { title: string; explain: string; link: string }> = {
  revenue: {
    title: 'Revenue',
    explain: 'Total sales income from your noodle brand this round, in rupees.',
    link: 'Growing revenue means more consumers are choosing your product at your chosen price point.',
  },
  marketShare: {
    title: 'Market Share',
    explain: 'Your brand\'s share of all instant noodle sales in the market.',
    link: 'A higher share means more consumers are choosing your brand over competitors. This is the primary measure of competitive position.',
  },
  awareness: {
    title: 'Awareness',
    explain: 'What percentage of consumers in the market know your brand exists.',
    link: 'Without awareness, consumers cannot choose your product regardless of how good it is. Awareness is a prerequisite for trial.',
  },
  profitability: {
    title: 'Profitability',
    explain: 'Net profit as a percentage of revenue. Positive means you earn more than you spend.',
    link: 'Reflects whether today\'s investment level is sustainable and how efficiently your brand generates returns.',
  },
  distributionReach: {
    title: 'Distribution Reach',
    explain: 'Percentage of retail outlets where your product is available for purchase.',
    link: 'If your brand is not on the shelf, consumers cannot buy it regardless of awareness.',
  },
  urbanPenetration: {
    title: 'Urban Reach',
    explain: 'Your availability in urban and city-based retail channels, including stores, e-commerce, and delivery apps.',
    link: 'Urban consumers have more brand alternatives available and compare options more actively.',
  },
  ruralPenetration: {
    title: 'Rural Reach',
    explain: 'Your availability in rural and small-town retail channels, primarily through traditional shops.',
    link: 'Once established in rural areas, consumers tend to develop strong brand habits.',
  },
}

// Market baselines for reference (industry context only — no formula disclosure)
const BASELINES: Record<string, { low: string; avg: string; strong: string }> = {
  revenue: { low: 'Below Rs 5L', avg: 'Rs 5L to 30L', strong: 'Above Rs 30L' },
  marketShare: { low: 'Below 5%', avg: '5% to 15%', strong: 'Above 15%' },
  awareness: { low: 'Below 20%', avg: '20% to 50%', strong: 'Above 50%' },
  profitability: { low: 'Below 5%', avg: '5% to 15%', strong: 'Above 15%' },
}

// Segment explanation tooltips for hover — canonical camelCase keys
// Describes who the customer is, not how to target them
const SEGMENT_TOOLTIPS: Record<string, string> = {
  budgetFamilies: 'Price-sensitive households who prioritise value over brand. Represent high volume at lower margins.',
  urbanYouth: 'Convenience-driven young adults in cities who discover products through social media and quick commerce.',
  healthConscious: 'Consumers who actively seek healthier food choices and read ingredient labels before buying.',
  ruralLoyalists: 'Trust-driven buyers in smaller towns who rely on shopkeeper recommendations and word-of-mouth.',
  premiumFoodies: 'Aspirational urban consumers who associate brand choice with identity and pay attention to packaging and story.',
}

// Observational observations — describe what happened, never why.
// Policy: state the metric, state the change, state the comparison.
// NEVER: name a cause, suggest a fix, name an input that drove an output.
function generateCausalNudges(outcomes: any, prevOutcomes: any, roundNumber: number): string[] {
  if (!outcomes) return []
  const nudges: string[] = []
  const fmt = (v: number) => v.toFixed(1)
  const fmtRev = (v: number) => v >= 10000000 ? `Rs ${(v / 10000000).toFixed(1)}Cr` : v >= 100000 ? `Rs ${(v / 100000).toFixed(1)}L` : `Rs ${v.toLocaleString()}`

  if (prevOutcomes) {
    const shareDiff = outcomes.marketShare - prevOutcomes.marketShare
    const revDiff = outcomes.revenue - prevOutcomes.revenue
    const awarenessDiff = outcomes.awareness - prevOutcomes.awareness

    // Market share — observe the movement
    if (shareDiff < -3) nudges.push(`Market share fell ${fmt(Math.abs(shareDiff))} points. It is now ${fmt(outcomes.marketShare)}%.`)
    else if (shareDiff < -1) nudges.push(`Market share declined ${fmt(Math.abs(shareDiff))} point${Math.abs(shareDiff) >= 2 ? 's' : ''}, from ${fmt(prevOutcomes.marketShare)}% to ${fmt(outcomes.marketShare)}%.`)
    else if (shareDiff > 5) nudges.push(`Market share grew ${fmt(shareDiff)} points — from ${fmt(prevOutcomes.marketShare)}% to ${fmt(outcomes.marketShare)}%.`)
    else if (shareDiff > 2) nudges.push(`Market share grew ${fmt(shareDiff)} points, from ${fmt(prevOutcomes.marketShare)}% to ${fmt(outcomes.marketShare)}%.`)

    // Awareness + revenue — juxtapose without naming the relationship
    if (awarenessDiff < -5 && revDiff < 0) {
      nudges.push(`Both awareness and revenue declined this round — awareness by ${fmt(Math.abs(awarenessDiff))} points, revenue by ${fmtRev(Math.abs(revDiff))}.`)
    } else if (awarenessDiff < -3 && revDiff > 0) {
      nudges.push(`Revenue grew ${fmtRev(revDiff)} while awareness fell ${fmt(Math.abs(awarenessDiff))} points. Distribution Reach is currently ${fmt(outcomes.distributionReach)}%.`)
    } else if (awarenessDiff > 8) {
      nudges.push(`Awareness rose ${fmt(awarenessDiff)} points and is now ${fmt(outcomes.awareness)}%. Distribution Reach is ${fmt(outcomes.distributionReach)}%.`)
    }

    // Profitability — state the number and trend
    if (outcomes.profitability < -25) nudges.push(`Profitability is ${fmt(outcomes.profitability)}%. Costs exceeded revenue by more than 25% this round.`)
    else if (outcomes.profitability < -10) nudges.push(`Profitability is ${fmt(outcomes.profitability)}%. This is round ${roundNumber} with negative margins.`)
    else if (outcomes.profitability < 0 && prevOutcomes.profitability < 0) nudges.push(`Profitability is ${fmt(outcomes.profitability)}% — close to breakeven. It was ${fmt(prevOutcomes.profitability)}% last round.`)
    else if (outcomes.profitability > 25 && prevOutcomes.profitability < 20) nudges.push(`Profitability reached ${fmt(outcomes.profitability)}%, up from ${fmt(prevOutcomes.profitability)}% last round.`)

    // Round 4 — factual context only
    if (roundNumber === 4) nudges.push('This is Round 4. The market briefing describes the current economic conditions in detail.')
  } else {
    // First round — state the opening numbers only
    nudges.push(`Opening market share: ${fmt(outcomes.marketShare)}%.`)
    if (outcomes.awareness < 15) nudges.push(`Awareness: ${fmt(outcomes.awareness)}%. This is the percentage of consumers who know your brand exists.`)
    if (outcomes.profitability < 0) nudges.push(`Profitability is ${fmt(outcomes.profitability)}% in Round 1. Revenue is ${fmtRev(outcomes.revenue)}.`)
  }

  return nudges.slice(0, 4)
}

// Tooltip component
function MetricTooltip({ metricKey, children }: { metricKey: string; children: React.ReactNode }) {
  const [show, setShow] = useState(false)
  const tip = METRIC_TOOLTIPS[metricKey]
  if (!tip) return <>{children}</>
  return (
    <div className="relative" onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)}>
      {children}
      {show && (
        <div className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 bg-slate-900 text-white rounded-xl p-4 shadow-xl text-left pointer-events-none">
          <div className="text-sm font-bold mb-1">{tip.title}</div>
          <div className="text-xs text-slate-300 mb-2">{tip.explain}</div>
          <div className="text-xs text-blue-300 flex items-start gap-1">
            <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
            <span>{tip.link}</span>
          </div>
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-l-8 border-r-8 border-t-8 border-transparent border-t-slate-900" />
        </div>
      )}
    </div>
  )
}

// Segment tooltip for customer voices on hover
function SegmentBar({ name, value, voiceQuotes }: { name: string; value: number; voiceQuotes: string[] }) {
  const [showVoice, setShowVoice] = useState(false)
  const barColor = value > 15 ? 'bg-green-500' : value > 8 ? 'bg-blue-500' : value > 3 ? 'bg-amber-500' : 'bg-red-400'
  const segTip = SEGMENT_TOOLTIPS[name]
  const displayName = SEGMENT_KEY_TO_NAME[name] || name
  const voice = voiceQuotes.length > 0 ? voiceQuotes[0] : null

  return (
    <div className="relative group" onMouseEnter={() => setShowVoice(true)} onMouseLeave={() => setShowVoice(false)}>
      <div className="flex items-center gap-3 cursor-help">
        <span className="text-sm text-slate-700 w-40 flex-shrink-0 font-medium">{displayName}</span>
        <div className="flex-1 h-5 bg-slate-200 rounded-full overflow-hidden">
          <div className={`h-full ${barColor} rounded-full transition-all`} style={{ width: `${Math.min(value, 100)}%` }} />
        </div>
        <span className="text-sm font-mono font-bold text-slate-700 w-14 text-right">{value}%</span>
      </div>
      {showVoice && (segTip || voice) && (
        <div className="absolute z-40 left-40 -top-2 ml-4 w-80 bg-slate-900 text-white rounded-xl p-4 shadow-xl pointer-events-none">
          {segTip && <div className="text-xs text-slate-300 mb-2">{segTip}</div>}
          {voice && (
            <div className="text-xs text-amber-300 italic flex items-start gap-1">
              <MessageCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
              <span>{voice}</span>
            </div>
          )}
          <div className="absolute top-4 -left-2 w-0 h-0 border-t-8 border-b-8 border-r-8 border-transparent border-r-slate-900" />
        </div>
      )}
    </div>
  )
}

export default function Dashboard({ roundNumber, participantId, onContinue }: Props) {
  const [outcomes, setOutcomes] = useState<any>(null)
  const [prevOutcomes, setPrevOutcomes] = useState<any>(null)
  const [allRoundOutcomes, setAllRoundOutcomes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showBaselines, setShowBaselines] = useState(false)
  const dashboardMountRef = useRef<number>(0)

  useEffect(() => {
    dashboardMountRef.current = Date.now()
    loadOutcomes()
  }, [roundNumber])

  const handleContinue = () => {
    const dashboardViewMs = Date.now() - dashboardMountRef.current
    if (dashboardViewMs > 0 && participantId) {
      fetch(`/api/participants/${participantId}/timing`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roundNumber, screen: 'dashboard', durationMs: dashboardViewMs }),
      }).catch(() => {})
    }
    onContinue()
  }

  const loadOutcomes = async () => {
    try {
      const res = await fetch(`/api/participants/${participantId}/outcomes?round=${roundNumber}`)
      const data = await res.json()
      if (res.ok) {
        setOutcomes(data.currentOutcomes)
        setPrevOutcomes(data.previousOutcomes)
        // Collect all round outcomes for perceptual map trail
        if (data.allOutcomes) {
          setAllRoundOutcomes(data.allOutcomes)
        }
      }
    } catch {}
    setLoading(false)
  }

  const formatRevenue = (v: number) => {
    if (v >= 10000000) return `Rs ${(v / 10000000).toFixed(1)}Cr`
    if (v >= 100000) return `Rs ${(v / 100000).toFixed(1)}L`
    return `Rs ${v.toLocaleString()}`
  }

  const ChangeIndicator = ({ current, prev, suffix, isRevenue }: { current: number; prev: number | null; suffix?: string; isRevenue?: boolean }) => {
    const diff = prev != null ? current - prev : null
    if (diff == null) return <span className="text-xs text-slate-400">Baseline</span>
    const formatted = isRevenue ? formatRevenue(Math.abs(diff)) : `${Math.abs(diff).toFixed(1)}${suffix || ''}`
    if (diff > 0) return <span className="text-sm text-green-600 flex items-center gap-0.5 font-semibold"><TrendingUp className="w-3.5 h-3.5" />+{formatted}</span>
    if (diff < 0) return <span className="text-sm text-red-600 flex items-center gap-0.5 font-semibold"><TrendingDown className="w-3.5 h-3.5" />-{formatted}</span>
    return <span className="text-sm text-slate-400 flex items-center gap-0.5"><Minus className="w-3.5 h-3.5" />No change</span>
  }

  // Health indicator — only for visible metrics
  const getHealthColor = (metric: string, value: number) => {
    const thresholds: Record<string, [number, number]> = {
      marketShare: [5, 15], awareness: [20, 50],
      profitability: [5, 15],
    }
    const t = thresholds[metric]
    if (!t) return 'text-slate-800'
    if (value < t[0]) return 'text-red-600'
    if (value < t[1]) return 'text-amber-600'
    return 'text-green-600'
  }

  if (loading) {
    return <div className="flex justify-center py-20"><div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>
  }

  // Null-safe outcome values with defaults
  const safeOutcomes = outcomes ? {
    ...outcomes,
    revenue: outcomes.revenue ?? 0,
    marketShare: outcomes.marketShare ?? 0,
    brandEquity: outcomes.brandEquity ?? 0,
    awareness: outcomes.awareness ?? 0,
    profitability: outcomes.profitability ?? 0,
    customerRetention: outcomes.customerRetention ?? 0,
    distributionReach: outcomes.distributionReach ?? 0,
    urbanPenetration: outcomes.urbanPenetration ?? 0,
    ruralPenetration: outcomes.ruralPenetration ?? 0,
    segmentShares: outcomes.segmentShares ?? {},
    customerFeedback: outcomes.customerFeedback ?? [],
    perceptualPosition: outcomes.perceptualPosition ?? null,
    competitorPositions: outcomes.competitorPositions ?? [],
    researchReport: outcomes.researchReport ?? null,
    purchasedReports: outcomes.purchasedReports ?? [],
  } : null

  // Round 1 with no prior outcomes
  if (!safeOutcomes) {
    return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-4xl mx-auto">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden mb-6 shadow-md">
          <div className="relative aspect-[3/1] bg-slate-100">
            <img src="/strategy-visual.jpg" alt="Strategic analysis" className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-white/90 via-white/30 to-transparent" />
            <div className="absolute bottom-4 left-6 right-6">
              <h2 className="text-2xl font-display font-bold text-slate-900 flex items-center gap-2">
                <Zap className="w-6 h-6 text-blue-600" /> Welcome to Round {roundNumber}
              </h2>
            </div>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-center">
                <div className="text-2xl font-bold text-blue-700">Rs 0</div>
                <div className="text-sm text-blue-600 mt-1">Starting Revenue</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                <div className="text-2xl font-bold text-slate-700">0%</div>
                <div className="text-sm text-slate-500 mt-1">Market Share</div>
              </div>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">Your dashboard will populate with real metrics after your first decisions. Use the market briefing to inform your strategy across all 6 decision categories.</p>
          </div>
        </div>
        <div className="flex justify-end">
          <button onClick={handleContinue} className="flex items-center gap-2 px-8 py-4 bg-blue-600 text-white text-base font-bold rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200">
            Continue to Decisions <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </motion.div>
    )
  }

  const causalNudges = generateCausalNudges(safeOutcomes, prevOutcomes, roundNumber)

  // Generate segment-specific customer voice mapping
  const segmentVoices: Record<string, string[]> = {}
  const allFeedback = safeOutcomes.customerFeedback || []
  // Map some feedback to segments heuristically
  const segNames = Object.keys(safeOutcomes.segmentShares || {})
  segNames.forEach((seg, i) => {
    segmentVoices[seg] = allFeedback.filter((_: string, fi: number) => fi % segNames.length === i)
  })

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-5xl mx-auto">
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden mb-6 shadow-md">
        {/* Header */}
        <div className="relative h-24 bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600">
          <div className="absolute inset-0 flex items-center px-6 justify-between">
            <div className="flex items-center gap-3">
              <BarChart3 className="w-7 h-7 text-white" />
              <div>
                <h2 className="text-xl font-display font-bold text-white">Your Brand Dashboard</h2>
                <span className="text-sm text-blue-100">Results from Round {roundNumber - 1}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setShowBaselines(!showBaselines)}
                className="flex items-center gap-1.5 text-sm text-white/90 hover:text-white bg-white/15 px-4 py-2 rounded-lg transition-all font-medium">
                <Info className="w-4 h-4" /> {showBaselines ? 'Hide' : 'Show'} Baselines
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {/* Hover instruction */}
          <div className="flex items-center gap-2 text-sm text-slate-400 mb-4" title="Hover any metric to see what it measures">
            <HelpCircle className="w-4 h-4" />
            <span>Hover over any metric card to understand what it measures</span>
          </div>

          {/* Baselines Panel */}
          {showBaselines && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
              className="mb-5 bg-indigo-50 border border-indigo-200 rounded-xl p-5">
              <h4 className="text-sm font-bold text-indigo-800 mb-3">Market Baselines (Industry Reference)</h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {Object.entries(BASELINES).map(([key, b]) => (
                  <div key={key} className="text-sm bg-white rounded-lg p-3 border border-indigo-100">
                    <div className="font-bold text-indigo-900 capitalize mb-2">{key.replace(/([A-Z])/g, ' $1')}</div>
                    <div className="flex items-center gap-1.5 text-xs mb-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500 flex-shrink-0" /><span className="font-semibold text-red-700">Weak:</span> <span className="text-slate-600">{b.low}</span></div>
                    <div className="flex items-center gap-1.5 text-xs mb-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500 flex-shrink-0" /><span className="font-semibold text-amber-700">Average:</span> <span className="text-slate-600">{b.avg}</span></div>
                    <div className="flex items-center gap-1.5 text-xs"><span className="w-2.5 h-2.5 rounded-full bg-green-500 flex-shrink-0" /><span className="font-semibold text-green-700">Strong:</span> <span className="text-slate-600">{b.strong}</span></div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Causal Nudges */}
          {causalNudges.length > 0 && (
            <div className="mb-6 space-y-2">
              {causalNudges.map((nudge, i) => (
                <div key={i} className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <Eye className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                  <span className="text-sm text-amber-900 leading-relaxed">{nudge}</span>
                </div>
              ))}
            </div>
          )}

          {/* Key Metrics Grid — Brand Equity and Customer Retention are intentionally hidden */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[
              { label: 'Revenue', key: 'revenue', value: formatRevenue(safeOutcomes.revenue), raw: safeOutcomes.revenue, prevRaw: prevOutcomes?.revenue, isRevenue: true, bg: 'bg-green-50 border-green-200' },
              { label: 'Market Share', key: 'marketShare', value: `${safeOutcomes.marketShare}%`, raw: safeOutcomes.marketShare, prevRaw: prevOutcomes?.marketShare, suffix: '%', bg: 'bg-blue-50 border-blue-200' },
              { label: 'Awareness', key: 'awareness', value: `${safeOutcomes.awareness}%`, raw: safeOutcomes.awareness, prevRaw: prevOutcomes?.awareness, suffix: '%', bg: 'bg-amber-50 border-amber-200' },
              { label: 'Profitability', key: 'profitability', value: `${safeOutcomes.profitability}%`, raw: safeOutcomes.profitability, prevRaw: prevOutcomes?.profitability, suffix: '%', bg: 'bg-emerald-50 border-emerald-200' },
            ].map((m, i) => (
              <MetricTooltip key={i} metricKey={m.key}>
                <div className={`${m.bg} border rounded-xl p-4 cursor-help transition-shadow hover:shadow-md`}>
                  <div className="text-sm text-slate-500 mb-1 flex items-center gap-1">
                    {m.label}
                    <HelpCircle className="w-3 h-3 text-slate-300" />
                  </div>
                  <div className={`text-2xl font-bold ${getHealthColor(m.key, m.raw)} mb-1`}>{m.value}</div>
                  <ChangeIndicator current={m.raw} prev={m.prevRaw ?? null} suffix={m.suffix} isRevenue={m.isRevenue} />
                </div>
              </MetricTooltip>
            ))}
          </div>

          {/* Profitability Explainer (if negative) */}
          {safeOutcomes.profitability < 0 && (
            <div className="mb-6 bg-blue-50 border border-blue-200 rounded-xl p-5">
              <h4 className="text-sm font-bold text-blue-900 mb-2 flex items-center gap-2">
                <Info className="w-4 h-4" /> Understanding Negative Profitability
              </h4>
              <p className="text-sm text-blue-800 leading-relaxed mb-2">
                Your profitability is <strong>{safeOutcomes.profitability}%</strong>, meaning you are spending more than you earn. This is not necessarily bad:
              </p>
              <ul className="text-sm text-blue-700 space-y-1 ml-5 list-disc">
                <li><strong>Normal for new brands:</strong> Startups invest heavily in awareness, distribution, and trial before becoming profitable.</li>
                <li><strong>Intentional investment:</strong> Spending on marketing or distribution now can build future revenue.</li>
                <li><strong>Warning sign if persistent:</strong> If losses continue for 3+ rounds without growth, revisit your cost structure.</li>
              </ul>
            </div>
          )}

          {/* Secondary Metrics — Customer Retention hidden intentionally */}
          <div className="grid grid-cols-3 gap-4 mb-8">
            {[
              { label: 'Distribution', key: 'distributionReach', value: `${safeOutcomes.distributionReach}%`, icon: '\uD83D\uDE9A', health: 'text-slate-900' },
              { label: 'Urban Reach', key: 'urbanPenetration', value: `${safeOutcomes.urbanPenetration}%`, icon: '\uD83C\uDFD9\uFE0F', health: 'text-slate-900' },
              { label: 'Rural Reach', key: 'ruralPenetration', value: `${safeOutcomes.ruralPenetration}%`, icon: '\uD83C\uDF3E', health: 'text-slate-900' },
            ].map((m, i) => (
              <MetricTooltip key={i} metricKey={m.key}>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 flex items-center gap-3 cursor-help hover:shadow-md transition-shadow">
                  <span className="text-2xl">{m.icon}</span>
                  <div>
                    <div className="text-sm text-slate-500 flex items-center gap-1">{m.label} <HelpCircle className="w-3 h-3 text-slate-300" /></div>
                    <div className={`text-lg font-bold ${m.health}`}>{m.value}</div>
                  </div>
                </div>
              </MetricTooltip>
            ))}
          </div>

          {/* Perceptual Map (Stage 3: reusable component with segments + opportunity density) */}
          {safeOutcomes.perceptualPosition && (() => {
            // Build brand trail from historical outcomes
            const brandTrail = allRoundOutcomes
              .slice(0, -1) // exclude current round
              .filter((ro: any) => ro?.perceptualPosition)
              .map((ro: any, i: number) => ({ x: ro.perceptualPosition.x, y: ro.perceptualPosition.y, round: i + 1 }))

            // Determine which segments have been researched via Segment Deep Dive
            const researchedSegments = getResearchedSegments(allRoundOutcomes)

            return (
              <div className="mb-8">
                <h3 className="text-base font-bold text-slate-700 mb-3">Perceptual Map</h3>
                <PerceptualMap
                  brand={{ name: 'Your Brand', x: safeOutcomes.perceptualPosition.x, y: safeOutcomes.perceptualPosition.y, isSelf: true }}
                  brandTrail={brandTrail}
                  competitors={safeOutcomes.competitorPositions || []}
                  roundNumber={roundNumber}
                  researchedSegments={researchedSegments}
                  showOpportunityDensity={true}
                  height={340}
                />
                <PerceptualMapLegend hasResearchedSegments={researchedSegments.size > 0} />
                <p className="text-xs text-slate-400 mt-1">Faded dots = previous rounds. Solid = current.</p>
              </div>
            )
          })()}

          {/* Segment Shares with hover customer voices */}
          {safeOutcomes.segmentShares && Object.keys(safeOutcomes.segmentShares).length > 0 && (
            <div className="mb-8">
              <h3 className="text-base font-bold text-slate-700 mb-1 flex items-center gap-2"><Users className="w-5 h-5 text-blue-600" /> Segment Penetration</h3>
              <p className="text-sm text-slate-400 mb-4">Hover over each segment to learn about the customer type and hear their voice</p>
              <div className="space-y-3">
                {Object.entries(safeOutcomes.segmentShares).map(([seg, val]: [string, any]) => (
                  <SegmentBar key={seg} name={seg} value={val} voiceQuotes={segmentVoices[seg] || []} />
                ))}
              </div>
            </div>
          )}

          {/* Market Intelligence Reports (Stage 2) */}
          {safeOutcomes.purchasedReports && safeOutcomes.purchasedReports.length > 0 && (
            <ResearchReportsDisplay reports={safeOutcomes.purchasedReports} />
          )}

          {/* Legacy research report fallback for old data */}
          {(!safeOutcomes.purchasedReports || safeOutcomes.purchasedReports.length === 0) &&
           safeOutcomes.researchReport && safeOutcomes.researchReport.dataQuality !== 'none' && (
            <div className="mb-8">
              <h3 className="text-base font-bold text-slate-700 mb-3 flex items-center gap-2">
                <Microscope className="w-5 h-5 text-indigo-600" /> Research Intelligence Report
                <span className={`ml-2 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide ${
                  safeOutcomes.researchReport.dataQuality === 'premium' ? 'bg-indigo-100 text-indigo-700' :
                  safeOutcomes.researchReport.dataQuality === 'high' ? 'bg-emerald-100 text-emerald-700' :
                  safeOutcomes.researchReport.dataQuality === 'moderate' ? 'bg-amber-100 text-amber-700' :
                  'bg-slate-100 text-slate-500'
                }`}>
                  {safeOutcomes.researchReport.dataQuality} quality
                </span>
              </h3>
              {safeOutcomes.researchReport.surveyFindings?.length > 0 && (
                <div className="space-y-2 mb-3">
                  {safeOutcomes.researchReport.surveyFindings.map((finding: string, i: number) => (
                    <div key={i} className="bg-indigo-50/70 border border-indigo-100 rounded-xl px-4 py-2.5 text-sm text-indigo-900">{finding}</div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* No research data available message */}
          {(!safeOutcomes.purchasedReports || safeOutcomes.purchasedReports.length === 0) &&
           (!safeOutcomes.researchReport || safeOutcomes.researchReport.dataQuality === 'none') &&
           roundNumber > 1 && (
            <div className="mb-8 flex items-center gap-3 bg-slate-50 border border-dashed border-slate-300 rounded-xl px-5 py-4">
              <Search className="w-5 h-5 text-slate-400 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-slate-600">No Market Intelligence Purchased</p>
                <p className="text-xs text-slate-400 mt-0.5">Visit the Research Marketplace next round to purchase intelligence reports that can inform your strategic decisions.</p>
              </div>
            </div>
          )}

          {/* Customer Feedback (if any remaining) */}
          {allFeedback.length > 0 && (
            <div>
              <h3 className="text-base font-bold text-slate-700 mb-3 flex items-center gap-2"><MessageCircle className="w-5 h-5 text-blue-600" /> Customer Voices</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {allFeedback.map((fb: string, i: number) => (
                  <div key={i} className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3 text-sm text-amber-900 italic flex items-start gap-2">
                    <span className="text-amber-500 mt-0.5 text-lg">{"\u201C"}</span>
                    <span>{fb}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end">
        <button onClick={onContinue} className="flex items-center gap-2 px-8 py-4 bg-blue-600 text-white text-base font-bold rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200">
          Continue to Decisions <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </motion.div>
  )
}