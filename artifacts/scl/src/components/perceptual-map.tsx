'use client'

import { useMemo, useRef, useEffect } from 'react'
import {
  getSegmentPositions,
  getSegmentGrowthRate,
  SEGMENT_KEY_TO_NAME,
  computeOpportunityDensity,
} from '@/lib/market-map'

// ==============================
// TYPES
// ==============================

interface BrandPosition {
  name: string
  x: number
  y: number
  isSelf?: boolean
}

interface CompetitorPosition {
  name: string
  x: number
  y: number
  history?: { x: number; y: number; round: number }[]
}

interface Props {
  // Brand (participant) position
  brand?: BrandPosition | null
  // Historical brand positions (for trail rendering)
  brandTrail?: { x: number; y: number; round: number }[]
  // Competitor positions
  competitors: CompetitorPosition[]
  // Current round number (0 = Year-0 pre-decision)
  roundNumber: number
  // Which segments have been revealed through Segment Deep Dive research
  researchedSegments?: Set<string>
  // Whether to show opportunity density layer
  showOpportunityDensity?: boolean
  // Map height in pixels
  height?: number
  // Whether this is the Year-0 view (slightly different styling)
  isYearZero?: boolean
}

// ==============================
// COLORS
// ==============================

const COMPETITOR_COLORS = [
  { dot: 'bg-red-500', text: 'text-red-700', trail: 'rgba(239, 68, 68, 0.3)' },
  { dot: 'bg-amber-500', text: 'text-amber-700', trail: 'rgba(245, 158, 11, 0.3)' },
  { dot: 'bg-green-600', text: 'text-green-700', trail: 'rgba(22, 163, 74, 0.3)' },
]

const SEGMENT_COLORS_ANON = 'rgba(148, 163, 184, 0.12)' // slate-400 very low opacity
const SEGMENT_BORDER_ANON = 'rgba(148, 163, 184, 0.25)'
const SEGMENT_COLORS_REVEALED: Record<string, { fill: string; border: string; text: string }> = {
  budgetFamilies: { fill: 'rgba(34, 197, 94, 0.14)', border: 'rgba(34, 197, 94, 0.35)', text: 'text-green-700' },
  urbanYouth: { fill: 'rgba(59, 130, 246, 0.14)', border: 'rgba(59, 130, 246, 0.35)', text: 'text-blue-700' },
  healthConscious: { fill: 'rgba(168, 85, 247, 0.14)', border: 'rgba(168, 85, 247, 0.35)', text: 'text-purple-700' },
  ruralLoyalists: { fill: 'rgba(245, 158, 11, 0.14)', border: 'rgba(245, 158, 11, 0.35)', text: 'text-amber-700' },
  premiumFoodies: { fill: 'rgba(236, 72, 153, 0.14)', border: 'rgba(236, 72, 153, 0.35)', text: 'text-pink-700' },
}

// ==============================
// OPPORTUNITY DENSITY CANVAS
// ==============================

function OpportunityDensityLayer({
  segments,
  competitors,
  roundNumber,
}: {
  segments: ReturnType<typeof getSegmentPositions>
  competitors: CompetitorPosition[]
  roundNumber: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = canvas.width
    const h = canvas.height

    // Prepare segment data for density computation
    const segData = segments.map(s => ({
      x: s.x,
      y: s.y,
      size: s.size,
      growth: getSegmentGrowthRate(s.key, roundNumber),
    }))

    const compData = competitors.map(c => ({ x: c.x, y: c.y }))
    const grid = computeOpportunityDensity(segData, compData, 25, 18)
    const gridSize = grid.length

    ctx.clearRect(0, 0, w, h)

    const cellW = w / gridSize
    const cellH = h / gridSize

    for (let row = 0; row < gridSize; row++) {
      for (let col = 0; col < gridSize; col++) {
        const val = grid[row][col]
        if (val < 0.15) continue // Skip very low density

        // Warm amber/gold glow, max opacity ~18%
        const alpha = Math.min(val * 0.18, 0.18)
        // Blend from transparent to warm amber
        const r = 217 + Math.round((255 - 217) * val * 0.3)
        const g = 160 + Math.round((200 - 160) * val * 0.2)
        const b = 60

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`
        // Render bottom-up (y=0 is bottom/affordable on map)
        ctx.fillRect(
          col * cellW,
          (gridSize - 1 - row) * cellH,
          cellW + 1,
          cellH + 1
        )
      }
    }
  }, [segments, competitors, roundNumber])

  return (
    <canvas
      ref={canvasRef}
      width={400}
      height={400}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ borderRadius: 'inherit' }}
    />
  )
}

// ==============================
// MAIN COMPONENT
// ==============================

export default function PerceptualMap({
  brand,
  brandTrail = [],
  competitors,
  roundNumber,
  researchedSegments = new Set(),
  showOpportunityDensity = true,
  height = 340,
  isYearZero = false,
}: Props) {
  const segments = useMemo(() => getSegmentPositions(roundNumber), [roundNumber])

  return (
    <div className="relative bg-gradient-to-br from-slate-50 to-blue-50/50 border border-slate-200 rounded-2xl p-4 overflow-hidden" style={{ height }}>
      {/* Opportunity density background layer */}
      {showOpportunityDensity && (
        <OpportunityDensityLayer
          segments={segments}
          competitors={competitors}
          roundNumber={roundNumber}
        />
      )}

      {/* Grid lines */}
      <div className="absolute left-1/2 top-4 bottom-4 w-px bg-slate-200/60" />
      <div className="absolute top-1/2 left-4 right-4 h-px bg-slate-200/60" />

      {/* Axis labels */}
      <div className="absolute left-5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 -rotate-90 origin-center font-medium tracking-wide">Traditional</div>
      <div className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 -rotate-90 origin-center font-medium tracking-wide">Modern / Healthy</div>
      <div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[10px] text-slate-400 font-medium tracking-wide">Affordable</div>
      <div className="absolute top-1 left-1/2 -translate-x-1/2 text-[10px] text-slate-400 font-medium tracking-wide">Premium</div>

      {/* Segment clusters */}
      {segments.map(seg => {
        const isRevealed = researchedSegments.has(seg.key)
        const revealedColor = SEGMENT_COLORS_REVEALED[seg.key]
        const radius = Math.max(18, seg.size * 1.1)

        const fillColor = isRevealed && revealedColor ? revealedColor.fill : SEGMENT_COLORS_ANON
        const borderColor = isRevealed && revealedColor ? revealedColor.border : SEGMENT_BORDER_ANON
        const textClass = isRevealed && revealedColor ? revealedColor.text : 'text-slate-400'
        const label = isRevealed ? (SEGMENT_KEY_TO_NAME[seg.key] || seg.anonymousLabel) : seg.anonymousLabel

        const growthRate = getSegmentGrowthRate(seg.key, roundNumber)
        const growthArrow = growthRate > 0 ? '\u2191' : growthRate < 0 ? '\u2193' : ''

        return (
          <div
            key={seg.key}
            className="absolute rounded-full transition-all duration-700"
            style={{
              left: `${seg.x}%`,
              bottom: `${seg.y}%`,
              transform: 'translate(-50%, 50%)',
              width: `${radius * 2}px`,
              height: `${radius * 2}px`,
              backgroundColor: fillColor,
              border: `1.5px dashed ${borderColor}`,
            }}
          >
            {/* Label */}
            <div className={`absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] ${textClass} whitespace-nowrap font-semibold`}>
              {label}
            </div>

            {/* Revealed enrichment: size + growth */}
            {isRevealed && (
              <div className={`absolute -bottom-4 left-1/2 -translate-x-1/2 text-[8px] ${textClass} whitespace-nowrap font-medium opacity-80`}>
                {seg.size}%{growthArrow ? ` ${growthArrow}` : ''}
              </div>
            )}
          </div>
        )
      })}

      {/* Competitor trails */}
      {competitors.map((c, i) => {
        const colors = COMPETITOR_COLORS[i] || COMPETITOR_COLORS[0]
        if (!c.history || c.history.length === 0) return null
        return (
          <svg key={`trail-${c.name}`} className="absolute inset-0 w-full h-full pointer-events-none" style={{ overflow: 'visible' }}>
            {c.history.map((h, j) => {
              const next = j < c.history!.length - 1 ? c.history![j + 1] : { x: c.x, y: c.y }
              return (
                <line key={`${c.name}-trail-${j}`}
                  x1={`${h.x}%`} y1={`${100 - h.y}%`}
                  x2={`${next.x}%`} y2={`${100 - next.y}%`}
                  stroke={colors.trail} strokeWidth="1.5" strokeDasharray="3 3" />
              )
            })}
          </svg>
        )
      })}

      {/* Competitor dots */}
      {competitors.map((c, i) => {
        const colors = COMPETITOR_COLORS[i] || COMPETITOR_COLORS[0]
        return (
          <div key={c.name}
            className={`absolute w-4 h-4 rounded-full ${colors.dot} border-2 border-white shadow-sm z-[5]`}
            style={{ left: `${c.x}%`, bottom: `${c.y}%`, transform: 'translate(-50%, 50%)' }}
          >
            <div className={`absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] ${colors.text} whitespace-nowrap font-semibold`}>
              {c.name.split(' (')[0]}
            </div>
          </div>
        )
      })}

      {/* Brand historical trail */}
      {brandTrail.length > 0 && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ overflow: 'visible' }}>
          {brandTrail.map((pos, i) => {
            const next = i < brandTrail.length - 1 ? brandTrail[i + 1] : (brand ? { x: brand.x, y: brand.y } : null)
            if (!next) return null
            return (
              <line key={`brand-trail-${i}`}
                x1={`${pos.x}%`} y1={`${100 - pos.y}%`}
                x2={`${next.x}%`} y2={`${100 - next.y}%`}
                stroke="rgba(59, 130, 246, 0.25)" strokeWidth="2" strokeDasharray="4 4" />
            )
          })}
        </svg>
      )}

      {/* Brand trail dots (faded previous positions) */}
      {brandTrail.map((pos, i) => {
        const opacity = 0.15 + (i / Math.max(brandTrail.length, 1)) * 0.35
        return (
          <div key={`brand-trail-dot-${i}`}
            className="absolute w-3.5 h-3.5 rounded-full border-2 border-blue-300"
            style={{
              left: `${pos.x}%`,
              bottom: `${pos.y}%`,
              transform: 'translate(-50%, 50%)',
              backgroundColor: `rgba(59, 130, 246, ${opacity})`,
            }}
          >
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 text-[8px] text-blue-400 whitespace-nowrap">R{pos.round}</div>
          </div>
        )
      })}

      {/* Brand position (current, solid) */}
      {brand && (
        <div
          className="absolute w-6 h-6 rounded-full bg-blue-600 border-2 border-white shadow-lg z-10 animate-pulse"
          style={{ left: `${brand.x}%`, bottom: `${brand.y}%`, transform: 'translate(-50%, 50%)' }}
        >
          <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs text-blue-700 whitespace-nowrap font-bold">
            {brand.name || 'Your Brand'}
          </div>
        </div>
      )}

      {/* Year-0 watermark */}
      {isYearZero && (
        <div className="absolute bottom-2 right-3 text-[10px] text-slate-300 font-medium pointer-events-none">
          Market at Year 0
        </div>
      )}
    </div>
  )
}

// ==============================
// LEGEND (exported separately for flexibility)
// ==============================

export function PerceptualMapLegend({
  hasResearchedSegments,
}: {
  hasResearchedSegments: boolean
}) {
  return (
    <div className="flex flex-wrap items-center gap-4 mt-3">
      <div className="flex items-center gap-1.5">
        <div className="w-3.5 h-3.5 rounded-full bg-blue-600 border-2 border-white shadow" />
        <span className="text-xs text-slate-500">Your Brand</span>
      </div>
      <div className="flex items-center gap-1.5">
        <div className="w-3 h-3 rounded-full bg-red-500" />
        <span className="text-xs text-slate-500">Competitors</span>
      </div>
      <div className="flex items-center gap-1.5">
        <div className="w-4 h-4 rounded-full border-2 border-dashed border-slate-300 bg-slate-100/50" />
        <span className="text-xs text-slate-500">
          {hasResearchedSegments ? 'Consumer Clusters' : 'Unknown Clusters'}
        </span>
      </div>
    </div>
  )
}
