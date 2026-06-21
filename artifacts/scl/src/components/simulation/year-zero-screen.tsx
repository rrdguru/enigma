'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Eye, ArrowRight } from 'lucide-react'
import PerceptualMap, { PerceptualMapLegend } from '@/components/perceptual-map'

const ROLE_BRAND: Record<string, string> = {
  startup: 'TazzMaggi',
  leader: 'MasalaPop',
  declining: 'DesiCrunch',
}

const ROLE_DESC: Record<string, string> = {
  startup: 'New entrant, 2% market share',
  leader: 'Market leader, 38% market share',
  declining: 'Declining brand, 14% market share',
}

// Starting positions (matching getInitialState in simulation-engine.ts)
// Coordinate convention: x=Traditional(0)->Modern(100), y=Affordable(0)->Premium(100)
const ROLE_POSITIONS: Record<string, { x: number; y: number }> = {
  startup: { x: 65, y: 35 },
  leader: { x: 40, y: 55 },
  declining: { x: 30, y: 40 },
}

// Competitor Year-0 positions (from COMPETITOR_TRAJECTORIES index 0)
const YEAR_ZERO_COMPETITORS = [
  { name: 'NoodleKing (Leader)', x: 38, y: 58, history: [] },
  { name: 'ZapBites (Challenger)', x: 65, y: 68, history: [] },
  { name: 'DeshiMeal (Budget)', x: 22, y: 18, history: [] },
]

interface Props {
  participantId: string
  role: string
  onComplete: (data?: any) => void
}

export default function YearZeroScreen({ participantId, role, onComplete }: Props) {
  const [entered] = useState(() => Date.now())
  // No forced delay: participants can proceed immediately.
  // Observation duration is still logged as valuable research data.

  const handleContinue = async () => {
    const duration = Math.round((Date.now() - entered) / 1000)
    // Log year-0 observation time
    try {
      await fetch('/api/rounds/update-phase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participantId,
          roundNumber: 0,
          phase: 'year_zero',
          duration,
        }),
      })
    } catch {}
    onComplete({ year0Duration: duration })
  }

  const brandName = ROLE_BRAND[role] || 'Your Brand'
  const brandDesc = ROLE_DESC[role] || 'Your brand'
  const brandPos = ROLE_POSITIONS[role] || { x: 50, y: 50 }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto"
    >
      {/* Header */}
      <div className="text-center mb-6">
        <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-full px-4 py-1.5 mb-4">
          <Eye className="w-4 h-4 text-blue-600" />
          <span className="text-sm font-semibold text-blue-700">Market Observation</span>
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">The Market You Are Entering</h2>
        <p className="text-sm text-slate-500 max-w-lg mx-auto">
          Study this map carefully. It shows the competitive landscape of the Indian instant noodles market today.
          Each dot is a brand. Each cloud is a consumer cluster.
        </p>
      </div>

      {/* Map container */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm mb-5">
        <PerceptualMap
          brand={{ name: brandName, x: brandPos.x, y: brandPos.y, isSelf: true }}
          competitors={YEAR_ZERO_COMPETITORS}
          roundNumber={0}
          researchedSegments={new Set()} // No research at Year-0: all segments anonymous
          showOpportunityDensity={true}
          height={380}
          isYearZero={true}
        />
        <PerceptualMapLegend hasResearchedSegments={false} />
      </div>

      {/* Context panel */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center shadow">
            <span className="text-white text-xs font-bold">{brandName[0]}</span>
          </div>
          <div>
            <div className="text-sm font-bold text-slate-800">{brandName}</div>
            <div className="text-xs text-slate-500">{brandDesc}</div>
          </div>
        </div>
        <div className="mt-3 text-xs text-slate-500 leading-relaxed">
          Category value: Rs 14,000 Cr. Five consumer clusters exist in this market, but you do not yet know who they are or what they want.
          Research will reveal their identities and preferences over time.
        </div>
      </div>

      {/* Continue button */}
      <div className="text-center">
        <button
          onClick={handleContinue}
          className="inline-flex items-center gap-2 px-8 py-3 rounded-xl font-semibold text-sm transition-all bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-200"
        >
          Continue to Round 1
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  )
}
