'use client'

import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { TrendingUp, AlertCircle, ArrowRight, Swords, Hash, Zap, ChevronDown, CheckSquare, Square, BookOpen } from 'lucide-react'
import { generateMarketBriefing } from '@/lib/simulation-engine'

interface Props {
  roundNumber: number
  participantId: string
  onComplete: (data: any) => void
  experimentalCondition?: string
  priorOutcomes?: any[]
  researchedSegments?: Set<string>
  playerRole?: 'startup' | 'leader' | 'declining'
}

const roundImages = [
  '/noodles-hero.jpg',
  '/retail-shelf.jpg',
  '/market-store.jpg',
  '/strategy-visual.jpg',
  '/noodles-hero.jpg',
  '/retail-shelf.jpg',
]

export default function MarketBriefing({ roundNumber, participantId, onComplete, experimentalCondition, priorOutcomes = [], researchedSegments = new Set(), playerRole = 'startup' }: Props) {
  const [briefing, setBriefing] = useState<any>(null)
  const [startTime] = useState<number>(Date.now())
  const [elapsed, setElapsed] = useState(0)
  const [acknowledged, setAcknowledged] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const marketBriefing = generateMarketBriefing(roundNumber, priorOutcomes, researchedSegments, playerRole)
    setBriefing(marketBriefing)
  }, [roundNumber])

  useEffect(() => {
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - startTime) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [startTime])

  const handleContinue = async () => {
    if (!acknowledged || submitting) return
    setSubmitting(true)
    const duration = Math.floor((Date.now() - startTime) / 1000)
    await fetch('/api/rounds/update-phase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ participantId, roundNumber, phase: 'briefing', duration }),
    }).catch(() => {})
    onComplete({ briefingDuration: duration })
  }

  const formatElapsed = (s: number) => {
    const mins = Math.floor(s / 60)
    const secs = s % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  if (!briefing) return null

  const climateColors: Record<string, { bg: string; text: string; label: string; emoji: string }> = {
    stable: { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Stable', emoji: '⚖️' },
    growth: { bg: 'bg-green-100', text: 'text-green-700', label: 'Growth', emoji: '🚀' },
    downturn: { bg: 'bg-red-100', text: 'text-red-700', label: 'Downturn', emoji: '⚠️' },
  }
  const climate = climateColors[briefing.economicClimate] || climateColors.stable

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-4xl mx-auto">
      {/* Reading time tracker — informational only, non-blocking */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 mb-5 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-slate-400" />
          <span className="text-sm text-slate-500">Reading time</span>
        </div>
        <span className="text-sm font-mono text-slate-400">{formatElapsed(elapsed)}</span>
      </div>

      {/* Main Briefing Card */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden mb-6 shadow-md">
        {/* Hero Header */}
        <div className="relative h-44 sm:h-56">
          <img src={roundImages[roundNumber - 1]} alt="Market scene" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/50 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6">
            <div className="flex items-center gap-2 mb-2">
              <span className={`text-sm px-3 py-1 rounded-full font-bold ${climate.bg} ${climate.text}`}>
                {climate.emoji} {climate.label} Economy
              </span>
              <span className="text-sm text-white/80 font-medium">Months {(roundNumber - 1) * 6 + 1} to {roundNumber * 6}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-display font-black text-white leading-tight">{briefing.headline}</h2>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-8">
          {/* Key Market Facts */}
          <div>
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Zap className="w-4 h-4 text-blue-500" /> Key Facts
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {briefing.conditions.map((condition: string, i: number) => (
                <div key={i} className="flex items-start gap-3 bg-gradient-to-r from-slate-50 to-blue-50/30 border border-slate-100 rounded-xl p-4">
                  <span className="w-7 h-7 bg-blue-100 text-blue-700 font-bold rounded-full flex items-center justify-center flex-shrink-0 text-sm">{i + 1}</span>
                  <span className="text-sm text-slate-700 leading-relaxed">{condition}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Competitor Moves */}
          <div>
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Swords className="w-4 h-4 text-red-500" /> Competitor Moves
            </h3>
            <div className="space-y-3">
              {briefing.competitorActions.map((comp: any, i: number) => {
                const colors = ['border-l-red-500 bg-red-50/30', 'border-l-amber-500 bg-amber-50/30', 'border-l-emerald-500 bg-emerald-50/30']
                return (
                  <div key={i} className={`border-l-4 ${colors[i] || 'border-l-slate-300'} rounded-r-xl p-4`}>
                    <div className="font-bold text-sm text-slate-900 mb-1">{comp.brand}</div>
                    <div className="text-sm text-slate-600 leading-relaxed">{comp.action}</div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Social Trends */}
          <div>
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Hash className="w-4 h-4 text-amber-500" /> Trending Now
            </h3>
            <div className="space-y-3">
              {briefing.socialTrends.map((trend: string, i: number) => (
                <div key={i} className="flex items-start gap-3 bg-amber-50/50 border border-amber-100 rounded-xl p-4">
                  <span className="text-amber-500 text-xl leading-none flex-shrink-0">⚡</span>
                  <span className="text-sm text-slate-700 leading-relaxed">{trend}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Strategic Nudge */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-5">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-blue-900 leading-relaxed">
                <span className="font-bold">Think about:</span> How do these market shifts connect to each other? Your decisions in the next phase will create consequences that unfold over multiple rounds.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Acknowledgement + Continue */}
      <div className="bg-white border-2 border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <button
          onClick={() => setAcknowledged(!acknowledged)}
          className="w-full flex items-center gap-3 text-left group"
        >
          <div className={`flex-shrink-0 transition-colors ${acknowledged ? 'text-blue-600' : 'text-slate-300 group-hover:text-slate-400'}`}>
            {acknowledged ? <CheckSquare className="w-6 h-6" /> : <Square className="w-6 h-6" />}
          </div>
          <span className={`text-sm font-medium transition-colors ${acknowledged ? 'text-slate-900' : 'text-slate-500'}`}>
            I have read this market briefing and am ready to make my decisions
          </span>
        </button>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <ChevronDown className="w-4 h-4 animate-bounce" />
            <span>Scroll up to review anything you may have missed</span>
          </div>
          <button
            onClick={handleContinue}
            disabled={!acknowledged || submitting}
            className={`flex items-center gap-2 px-8 py-4 text-base font-bold rounded-xl transition-all shadow-lg ${
              acknowledged
                ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
            }`}
          >
            Continue to Dashboard <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </motion.div>
  )
}
