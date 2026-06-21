/**
 * Strategic Consequence Lab — Segment Ownership Engine (Stage 6)
 *
 * Computes per-segment ownership depth for participant and competitors.
 * Enables threshold-based competitive responses and dynamic segment growth.
 *
 * DESIGN PRINCIPLES:
 * 1. Ownership is inferred, not declared. Firms earn share within segments
 *    by positioning and investment — no one "owns" a segment.
 * 2. Competitors observe TRENDS, not exact percentages. They can see
 *    a player is growing in health but not their precise share.
 * 3. Dynamic growth ties market evolution to firm activity. When multiple
 *    firms invest in health, the health consumer pool expands category-wide.
 * 4. Thresholds trigger defensive reactions when a competitor sees sustained
 *    pressure on their natural home turf.
 * 5. All computation is deterministic. No Math.random.
 */

import { SEGMENT_MAP_DATA } from './market-map'
import type { CompetitorState } from './competitor-ai'

// ============================================================================
// TYPES
// ============================================================================

export interface SegmentOwnershipRecord {
  segmentKey: string
  participantShare: number                      // 0-60: participant's share within segment
  competitorShares: Record<string, number>      // competitorId → share within segment
  trend: 'growing' | 'stable' | 'declining'
  consecutiveGrowthRounds: number               // resets on any non-growth round
  dominanceLevel: 'none' | 'low' | 'moderate' | 'strong' | 'dominant'
}

export interface ObservableOwnershipSignal {
  trend: 'growing' | 'stable' | 'declining'
  dominanceSignal: 'none' | 'strong_player_present'
  isContested: boolean
  consecutiveGrowthRounds: number
}

// ============================================================================
// COMPETITOR SEGMENT AFFINITY
// ============================================================================
// Each competitor has a natural advantage in certain segments, reflecting
// their historical positioning, distribution, and brand heritage.

const COMPETITOR_SEGMENT_AFFINITY: Record<string, Record<string, number>> = {
  noodleking: {
    budgetFamilies: 1.3,   // volume leader, strong in mainstream affordable
    ruralLoyalists: 1.2,   // deep rural distribution built over decades
    urbanYouth: 0.9,       // present but not preferred
    healthConscious: 0.7,  // trying to enter but not credible yet
    premiumFoodies: 0.8,   // some premium pull from brand equity
  },
  zapbites: {
    budgetFamilies: 0.5,   // premium pricing limits budget penetration
    ruralLoyalists: 0.4,   // minimal rural presence
    urbanYouth: 1.2,       // strong digital-first resonance
    healthConscious: 1.8,  // natural home territory
    premiumFoodies: 1.3,   // premium credentials translate
  },
  deshimeal: {
    budgetFamilies: 1.6,   // this is their core segment
    ruralLoyalists: 1.5,   // deep rural sachets = loyal rural base
    urbanYouth: 0.7,       // some urban presence via price
    healthConscious: 0.3,  // no health credibility at all
    premiumFoodies: 0.3,   // cannot compete in premium
  },
}

// ============================================================================
// COMPETITOR SEGMENT SHARE COMPUTATION
// ============================================================================

/**
 * Compute a competitor's estimated share within a segment.
 * Uses Gaussian proximity (closer positioning = higher engagement)
 * weighted by competitor market share and segment affinity.
 */
function computeCompetitorSegmentShare(
  cs: CompetitorState,
  segKey: string,
  segX: number,
  segY: number,
): number {
  const dx = cs.perceptualX - segX
  const dy = cs.perceptualY - segY
  const distSq = dx * dx + dy * dy
  // sigma=28: influence radius covers roughly ±28 units on the 0-100 map
  const proximity = Math.exp(-distSq / (2 * 28 * 28))
  const affinity = COMPETITOR_SEGMENT_AFFINITY[cs.id]?.[segKey] ?? 1.0
  // Market share * proximity * affinity gives engagement strength
  return Math.min(60, Math.round(cs.marketShare * proximity * affinity * 10) / 10)
}

// ============================================================================
// DOMINANCE CLASSIFICATION
// ============================================================================

function classifyDominance(share: number): SegmentOwnershipRecord['dominanceLevel'] {
  if (share < 5) return 'none'
  if (share < 15) return 'low'
  if (share < 25) return 'moderate'
  if (share < 40) return 'strong'
  return 'dominant'
}

// ============================================================================
// MAIN: COMPUTE SEGMENT OWNERSHIP
// ============================================================================

/**
 * Compute full segment ownership for the current round.
 *
 * @param participantSegmentShares - from calculateSegmentShares() in simulation-engine
 * @param competitorStates - from computeCompetitorStates() in competitor-ai
 * @param segmentPositions - from getSegmentPositions() in market-map
 * @param priorOwnership - prior round's ownership for trend computation (undefined = round 1)
 */
export function computeSegmentOwnership(
  participantSegmentShares: Record<string, number>,
  competitorStates: CompetitorState[],
  segmentPositions: { key: string; x: number; y: number; size: number }[],
  priorOwnership?: Record<string, SegmentOwnershipRecord>,
): Record<string, SegmentOwnershipRecord> {
  const result: Record<string, SegmentOwnershipRecord> = {}

  for (const seg of segmentPositions) {
    // Participant share (segment share values from engine: 0-∞, cap at 60)
    const participantShare = Math.min(60, Math.round((participantSegmentShares[seg.key] ?? 0) * 10) / 10)

    // Competitor shares
    const competitorShares: Record<string, number> = {}
    for (const cs of competitorStates) {
      competitorShares[cs.id] = computeCompetitorSegmentShare(cs, seg.key, seg.x, seg.y)
    }

    // Trend vs prior round
    const priorShare = priorOwnership?.[seg.key]?.participantShare ?? null
    let trend: SegmentOwnershipRecord['trend'] = 'stable'
    if (priorShare !== null) {
      if (participantShare > priorShare + 1.5) trend = 'growing'
      else if (participantShare < priorShare - 1.5) trend = 'declining'
    }

    // Consecutive growth rounds (for threshold detection)
    const priorConsecutive = priorOwnership?.[seg.key]?.consecutiveGrowthRounds ?? 0
    const consecutiveGrowthRounds = trend === 'growing' ? priorConsecutive + 1 : 0

    result[seg.key] = {
      segmentKey: seg.key,
      participantShare,
      competitorShares,
      trend,
      consecutiveGrowthRounds,
      dominanceLevel: classifyDominance(participantShare),
    }
  }

  return result
}

// ============================================================================
// DYNAMIC SEGMENT GROWTH MODIFIER
// ============================================================================

/**
 * Compute a dynamic growth modifier for a segment, based on:
 * - Prior segment momentum (category-events.ts computes and stores this)
 * - Number of competitors positioned near this segment
 *
 * Returns a value in [-4, +4] added to the base segment value in
 * calculateSegmentShares() in simulation-engine.ts.
 *
 * When multiple firms invest in health (high momentum), the health consumer
 * pool expands — this is the "rising tide" effect of category advertising.
 *
 * @param segmentKey - canonical segment key
 * @param round - current round number
 * @param priorSegmentMomentum - segment momentum from prior round's outcome
 * @param competitorStates - current competitor states for proximity check
 */
export function computeDynamicSegmentGrowthModifier(
  segmentKey: string,
  round: number,
  priorSegmentMomentum: Record<string, number>,
  competitorStates: CompetitorState[],
): number {
  if (round <= 1) return 0  // no market evolution signal in round 1

  const momentum = priorSegmentMomentum[segmentKey] ?? 0
  const segData = SEGMENT_MAP_DATA.find(s => s.key === segmentKey)
  if (!segData) return 0

  // Count competitor proximity as secondary amplification
  let firmAmplification = 0
  for (const cs of competitorStates) {
    const dx = cs.perceptualX - segData.position.x
    const dy = cs.perceptualY - segData.position.y
    const dist = Math.sqrt(dx * dx + dy * dy)
    if (dist < 30) {
      firmAmplification += (30 - dist) / 30 * 0.8
    }
  }
  firmAmplification = Math.min(2, firmAmplification)

  // Momentum (±5) → primary modifier; firm amplification adds up to ±1
  const modifier = momentum * 0.5 + firmAmplification * 0.4

  return Math.max(-4, Math.min(4, Math.round(modifier * 10) / 10))
}

// ============================================================================
// OBSERVABLE OWNERSHIP SIGNALS
// ============================================================================
// What competitors can observe about participant segment ownership.
// They see TRENDS and obvious dominance, not exact percentages.

/**
 * Extract publicly observable signals from ownership data.
 * Used to populate ObservableSignals.segmentOwnershipSignals in competitor-ai.ts.
 */
export function extractObservableOwnershipSignals(
  ownership: Record<string, SegmentOwnershipRecord>,
): Record<string, ObservableOwnershipSignal> {
  const result: Record<string, ObservableOwnershipSignal> = {}

  for (const [key, record] of Object.entries(ownership)) {
    const competitorEngagements = Object.values(record.competitorShares)
    // "Contested" means multiple competitors have meaningful segment presence
    const highEngagementCount = competitorEngagements.filter(s => s > 12).length

    result[key] = {
      trend: record.trend,
      // Strong/dominant ownership is visible in market behavior (shelf presence,
      // repeat purchase, word of mouth). Moderate and below is not obvious.
      dominanceSignal: (record.dominanceLevel === 'strong' || record.dominanceLevel === 'dominant')
        ? 'strong_player_present'
        : 'none',
      isContested: highEngagementCount >= 2,
      consecutiveGrowthRounds: record.consecutiveGrowthRounds,
    }
  }

  return result
}
