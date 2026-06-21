/**
 * Strategic Consequence Lab - Category Event System (Stage 5)
 *
 * DESIGN PRINCIPLES:
 * 1. The market leads. Firms respond. Segment momentum is primarily
 *    autonomous market evolution, not firm activity.
 * 2. Category momentum reflects category-level conditions, never
 *    participant-specific profitability.
 * 3. Events are state-derived, not calendar-fixed. The same round
 *    number with different market states produces different events.
 * 4. All computation is seeded-deterministic. Same inputs always
 *    produce identical outputs.
 * 5. No crisis/tension events here. Those belong to Stage 7.
 * 6. All outputs are stored for Stage 6/7/9/12 consumption.
 *
 * MOMENTUM FORMULAS (per user refinements):
 *
 * segmentMomentum = 0.6 * prior + 0.4 * (
 *   autonomousBaseline      (weight 0.70)  -- secular trends
 *   + firmAmplification     (weight 0.30)  -- firms near segment
 * )
 *
 * categoryMomentum = 0.7 * prior + 0.3 * (
 *   aggregateInnovation     (weight 0.25)
 *   + competitorActivity    (weight 0.25)
 *   + channelEvolution      (weight 0.20)
 *   + competitiveIntensity  (weight 0.15, inverted: high intensity = drag)
 *   + externalConditions    (weight 0.15)  -- derived from segment baselines
 * )
 *
 * NO participant profitability in categoryMomentum.
 */

import { SEGMENT_MAP_DATA, SEGMENT_KEY_TO_NAME } from './market-map'
import { SEGMENT_PROFILES, type SegmentKey } from './research-products'
import {
  computeCompetitorStates,
  getCompetitorActionLogs,
  type CompetitorState,
  type CompetitorAction,
  COMPETITOR_IDS,
  COMPETITOR_DISPLAY_NAMES,
  ACTION_TEMPLATES,
  mulberry32,
  makeSeed,
} from './competitor-ai'

// ============================================================================
// MARKET STATE
// ============================================================================

export interface MarketMomentum {
  categoryMomentum: number              // -10 to +10
  segmentMomentum: Record<string, number>  // per segment, -5 to +5
  channelMomentum: Record<string, number>  // per channel, -5 to +5
  competitiveIntensity: number          // 0 to 10
}

export interface CompetitivePattern {
  type: 'health_arms_race' | 'premium_battle' | 'price_war' | 'channel_competition' | 'niche_stability'
  participants: string[]   // competitor IDs + 'player' if involved
  intensity: number        // 0-10
}

export interface NarrativeTrend {
  tag: string
  label: string
  strength: number            // 0-10
  firstSeen: number           // round when first appeared
  lastReinforced: number      // most recent round reinforced
  trajectory: 'emerging' | 'strengthening' | 'plateauing' | 'weakening'
}

export interface MarketState {
  round: number
  playerMarketShare: number
  playerPosition: { x: number; y: number }
  playerRole: 'startup' | 'leader' | 'declining'
  playerDistribution: number
  playerAwareness: number

  competitorStates: CompetitorState[]
  competitorActionLogs: Record<string, CompetitorAction[]>

  segmentPositions: { key: string; x: number; y: number; size: number }[]
  segmentGrowthRates: Record<string, number>

  momentum: MarketMomentum
  competitivePatterns: CompetitivePattern[]
  narrativeMemory: NarrativeTrend[]
}

// ============================================================================
// MARKET STATE HISTORY (for Stage 6/9/12)
// ============================================================================

export interface MarketStateHistory {
  round: number
  momentum: MarketMomentum
  narrativeMemory: NarrativeTrend[]
  competitivePatterns: CompetitivePattern[]
  surfacedObservations: string[]
  hiddenObservations: string[]
  salienceScores: { observation: string; score: number; factors: Record<string, number> }[]
}

// ============================================================================
// CHANNEL DEFINITIONS
// ============================================================================

const CHANNELS = ['quickCommerce', 'eCommerce', 'urbanRetail', 'ruralRetail'] as const
type Channel = typeof CHANNELS[number]

// Secular baseline drift per round (autonomous market evolution)
const CHANNEL_BASELINES: Record<Channel, number> = {
  quickCommerce: 0.4,    // quick-commerce is growing secularly
  eCommerce: 0.2,        // e-commerce growing moderately
  urbanRetail: -0.05,    // urban retail slowly losing share to digital
  ruralRetail: -0.1,     // rural retail slowly declining
}

// ============================================================================
// AUTONOMOUS SEGMENT BASELINES
// ============================================================================
// These represent secular market trends independent of any firm.
// They are the PRIMARY driver of segment momentum (70% weight).

function getAutonomousSegmentBaseline(segKey: string, round: number): number {
  // Pull from SEGMENT_PROFILES.roundGrowth as the core autonomous trend
  const profile = SEGMENT_PROFILES[segKey as SegmentKey]
  if (!profile) return 0
  const growth = profile.roundGrowth[round] ?? 0
  // Normalize: roundGrowth values range -2 to +3, scale to -2 to +3
  // This IS the autonomous baseline. Health grows because broader
  // health awareness increases. Budget grows because of macro pressure.
  return growth
}

// ============================================================================
// MOMENTUM COMPUTATION
// ============================================================================

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val))
}

/**
 * Compute firm amplification for a segment.
 * This is the MINOR component (30% weight).
 * Measures how many firms are positioning near a segment.
 */
function computeFirmAmplification(
  segKey: string,
  segX: number,
  segY: number,
  playerPos: { x: number; y: number },
  competitorStates: CompetitorState[],
  competitorActionLogs: Record<string, CompetitorAction[]>,
  round: number,
): number {
  let amplification = 0
  const radius = 25

  // Player proximity
  const playerDist = Math.sqrt((playerPos.x - segX) ** 2 + (playerPos.y - segY) ** 2)
  if (playerDist < radius) {
    amplification += (radius - playerDist) / radius * 0.5
  }

  // Competitor proximity
  for (const cs of competitorStates) {
    const dist = Math.sqrt((cs.perceptualX - segX) ** 2 + (cs.perceptualY - segY) ** 2)
    if (dist < radius) {
      amplification += (radius - dist) / radius * 0.5
    }
  }

  // Health-specific amplification: LAUNCH_HEALTH_VARIANT actions near health segment
  if (segKey === 'healthConscious') {
    for (const id of COMPETITOR_IDS) {
      const logs = competitorActionLogs[id] || []
      const roundActions = logs.filter(a => a.round === round)
      for (const a of roundActions) {
        if (a.actionType === 'LAUNCH_HEALTH_VARIANT' || a.actionType === 'QUALITY_INVESTMENT') {
          amplification += 0.3
        }
      }
    }
  }

  // Budget-specific: CUT_PRICE actions amplify budget segment awareness
  if (segKey === 'budgetFamilies' || segKey === 'ruralLoyalists') {
    for (const id of COMPETITOR_IDS) {
      const logs = competitorActionLogs[id] || []
      const roundActions = logs.filter(a => a.round === round)
      for (const a of roundActions) {
        if (a.actionType === 'CUT_PRICE' || a.actionType === 'RURAL_EXPANSION') {
          amplification += 0.25
        }
      }
    }
  }

  // Cap firm amplification at 3.0
  return Math.min(3.0, amplification)
}

/**
 * Compute segmentMomentum for all segments.
 *
 * Formula: newSM = 0.6 * priorSM + 0.4 * (
 *   autonomousBaseline * 0.70 + firmAmplification * 0.30
 * )
 */
function computeSegmentMomentum(
  round: number,
  priorMomentum: Record<string, number>,
  playerPos: { x: number; y: number },
  competitorStates: CompetitorState[],
  competitorActionLogs: Record<string, CompetitorAction[]>,
  segmentPositions: { key: string; x: number; y: number }[],
): Record<string, number> {
  const result: Record<string, number> = {}

  for (const seg of segmentPositions) {
    const autonomous = getAutonomousSegmentBaseline(seg.key, round)
    const firmAmp = computeFirmAmplification(
      seg.key, seg.x, seg.y,
      playerPos, competitorStates, competitorActionLogs, round,
    )

    const roundSignal = autonomous * 0.70 + firmAmp * 0.30
    const prior = priorMomentum[seg.key] ?? 0
    const newVal = 0.6 * prior + 0.4 * roundSignal

    result[seg.key] = clamp(Math.round(newVal * 100) / 100, -5, 5)
  }

  return result
}

/**
 * Compute channelMomentum for all channels.
 */
function computeChannelMomentum(
  round: number,
  priorMomentum: Record<string, number>,
  competitorStates: CompetitorState[],
  competitorActionLogs: Record<string, CompetitorAction[]>,
  playerDistribution: number,
): Record<string, number> {
  const result: Record<string, number> = {}

  for (const ch of CHANNELS) {
    const baseline = CHANNEL_BASELINES[ch]
    let firmSignal = 0

    // Competitor actions that affect channels
    for (const id of COMPETITOR_IDS) {
      const logs = competitorActionLogs[id] || []
      const roundActions = logs.filter(a => a.round === round)
      for (const a of roundActions) {
        if (ch === 'ruralRetail' && (a.actionType === 'RURAL_EXPANSION' || a.actionType === 'EXPAND_DISTRIBUTION')) {
          firmSignal += 0.4
        }
        if (ch === 'quickCommerce' && a.actionType === 'DIGITAL_CAMPAIGN') {
          firmSignal += 0.3
        }
        if (ch === 'urbanRetail' && (a.actionType === 'DEFEND_SHELF_SPACE' || a.actionType === 'EXPAND_DISTRIBUTION')) {
          firmSignal += 0.3
        }
        if (ch === 'eCommerce' && a.actionType === 'DIGITAL_CAMPAIGN') {
          firmSignal += 0.2
        }
      }
    }

    // Player distribution contribution
    if (ch === 'urbanRetail' && playerDistribution > 50) firmSignal += 0.15
    if (ch === 'ruralRetail' && playerDistribution > 60) firmSignal += 0.15

    const roundSignal = baseline + firmSignal * 0.3 // firm contribution is secondary
    const prior = priorMomentum[ch] ?? 0
    const newVal = 0.6 * prior + 0.4 * roundSignal

    result[ch] = clamp(Math.round(newVal * 100) / 100, -5, 5)
  }

  return result
}

/**
 * Compute competitiveIntensity from positioning overlap, action similarity,
 * pricing pressure, and distribution competition.
 */
function computeCompetitiveIntensity(
  playerPos: { x: number; y: number },
  playerShare: number,
  competitorStates: CompetitorState[],
  competitorActionLogs: Record<string, CompetitorAction[]>,
  round: number,
): number {
  // 1. Positioning overlap
  let positioningOverlap = 0
  const allPositions = [
    { x: playerPos.x, y: playerPos.y },
    ...competitorStates.map(c => ({ x: c.perceptualX, y: c.perceptualY })),
  ]
  for (let i = 0; i < allPositions.length; i++) {
    for (let j = i + 1; j < allPositions.length; j++) {
      const dist = Math.sqrt(
        (allPositions[i].x - allPositions[j].x) ** 2 +
        (allPositions[i].y - allPositions[j].y) ** 2
      )
      if (dist < 20) {
        positioningOverlap += (20 - dist) / 2
      }
    }
  }
  positioningOverlap = Math.min(10, positioningOverlap)

  // 2. Action similarity
  const actionCategories: Record<string, string> = {
    INCREASE_PROMOTION: 'offensive', DIGITAL_CAMPAIGN: 'offensive',
    LAUNCH_HEALTH_VARIANT: 'offensive',
    DEFEND_SHELF_SPACE: 'defensive', HOLD_POSITION: 'defensive',
    CONSERVE_RESOURCES: 'defensive',
    EXPAND_DISTRIBUTION: 'expansion', RURAL_EXPANSION: 'expansion',
    PREMIUM_REPOSITIONING: 'repositioning', CUT_PRICE: 'repositioning',
    HERITAGE_CAMPAIGN: 'defensive', QUALITY_INVESTMENT: 'offensive',
  }
  const catCounts: Record<string, number> = {}
  for (const id of COMPETITOR_IDS) {
    const logs = competitorActionLogs[id] || []
    const roundActions = logs.filter(a => a.round === round)
    for (const a of roundActions) {
      const cat = actionCategories[a.actionType] ?? 'other'
      catCounts[cat] = (catCounts[cat] || 0) + 1
    }
  }
  let actionSimilarity = 0
  for (const cat of Object.keys(catCounts)) {
    if (catCounts[cat] >= 3) actionSimilarity = Math.max(actionSimilarity, 8)
    else if (catCounts[cat] >= 2) actionSimilarity = Math.max(actionSimilarity, 4)
  }

  // 3. Pricing pressure
  let pricingPressure = 0
  for (const id of COMPETITOR_IDS) {
    const logs = competitorActionLogs[id] || []
    const roundActions = logs.filter(a => a.round === round)
    for (const a of roundActions) {
      if (a.actionType === 'CUT_PRICE') pricingPressure += 3
    }
  }
  pricingPressure = Math.min(10, pricingPressure)

  // 4. Distribution competition
  let distComp = 0
  for (const id of COMPETITOR_IDS) {
    const logs = competitorActionLogs[id] || []
    const roundActions = logs.filter(a => a.round === round)
    for (const a of roundActions) {
      if (['EXPAND_DISTRIBUTION', 'DEFEND_SHELF_SPACE', 'RURAL_EXPANSION'].includes(a.actionType)) {
        distComp += 2
      }
    }
  }
  distComp = Math.min(10, distComp)

  const intensity = (
    positioningOverlap * 0.35 +
    actionSimilarity * 0.25 +
    pricingPressure * 0.25 +
    distComp * 0.15
  )

  return clamp(Math.round(intensity * 100) / 100, 0, 10)
}

/**
 * Detect competitive patterns (hooks for Stage 7/8).
 */
function detectCompetitivePatterns(
  playerPos: { x: number; y: number },
  competitorStates: CompetitorState[],
  competitorActionLogs: Record<string, CompetitorAction[]>,
  round: number,
): CompetitivePattern[] {
  const patterns: CompetitivePattern[] = []

  // Health arms race: multiple firms launching health variants or near health segment
  const healthActors: string[] = []
  for (const cs of competitorStates) {
    if (cs.perceptualX > 60 && cs.perceptualY > 50) {
      const logs = competitorActionLogs[cs.id] || []
      const hasHealth = logs.some(a => a.round === round &&
        (a.actionType === 'LAUNCH_HEALTH_VARIANT' || a.actionType === 'QUALITY_INVESTMENT'))
      if (hasHealth || (cs.perceptualX > 65 && cs.perceptualY > 55)) {
        healthActors.push(cs.id)
      }
    }
  }
  if (playerPos.x > 60 && playerPos.y > 50) healthActors.push('player')
  if (healthActors.length >= 2) {
    patterns.push({
      type: 'health_arms_race',
      participants: healthActors,
      intensity: Math.min(10, healthActors.length * 3),
    })
  }

  // Price war: multiple firms cutting prices
  const priceActors: string[] = []
  for (const id of COMPETITOR_IDS) {
    const logs = competitorActionLogs[id] || []
    if (logs.some(a => a.round === round && a.actionType === 'CUT_PRICE')) {
      priceActors.push(id)
    }
  }
  if (playerPos.y < 35) priceActors.push('player') // player in affordable zone
  if (priceActors.length >= 2) {
    patterns.push({
      type: 'price_war',
      participants: priceActors,
      intensity: Math.min(10, priceActors.length * 3),
    })
  }

  // Premium battle
  const premiumActors: string[] = []
  for (const cs of competitorStates) {
    if (cs.perceptualY > 65) premiumActors.push(cs.id)
  }
  if (playerPos.y > 65) premiumActors.push('player')
  if (premiumActors.length >= 2) {
    patterns.push({
      type: 'premium_battle',
      participants: premiumActors,
      intensity: Math.min(10, premiumActors.length * 2.5),
    })
  }

  // Niche stability: low competitive intensity overall
  if (patterns.length === 0) {
    patterns.push({
      type: 'niche_stability',
      participants: [],
      intensity: 2,
    })
  }

  return patterns
}

/**
 * Compute categoryMomentum.
 *
 * REFINEMENT: NO participant profitability. Market-level only.
 *
 * Formula: newCM = 0.7 * prior + 0.3 * (
 *   aggregateInnovation    * 0.25
 *   + competitorActivity   * 0.25
 *   + channelEvolution     * 0.20
 *   + intensityDrag        * 0.15  (high intensity = drag on category)
 *   + externalConditions   * 0.15  (from autonomous segment baselines)
 * )
 */
function computeCategoryMomentum(
  round: number,
  priorCM: number,
  competitorStates: CompetitorState[],
  competitorActionLogs: Record<string, CompetitorAction[]>,
  channelMomentum: Record<string, number>,
  competitiveIntensity: number,
): number {
  // 1. Aggregate innovation: count innovation-type actions across competitors
  let innovationScore = 0
  for (const id of COMPETITOR_IDS) {
    const logs = competitorActionLogs[id] || []
    const roundActions = logs.filter(a => a.round === round)
    for (const a of roundActions) {
      if (['LAUNCH_HEALTH_VARIANT', 'QUALITY_INVESTMENT', 'PREMIUM_REPOSITIONING'].includes(a.actionType)) {
        innovationScore += 1.5
      }
      if (a.actionType === 'DIGITAL_CAMPAIGN') innovationScore += 0.5
    }
  }
  // Normalize to -5 to +5 range
  const innovationSignal = clamp(innovationScore - 2, -5, 5) // baseline expectation of ~2 innovations

  // 2. Competitor activity: are competitors expanding or contracting?
  let activitySignal = 0
  for (const cs of competitorStates) {
    if (cs.marketShare > 15) activitySignal += 0.5
    if (cs.resourcePool > 40) activitySignal += 0.3
    if (cs.resourcePool < 20) activitySignal -= 0.5
  }
  // Price cuts drag category down
  for (const id of COMPETITOR_IDS) {
    const logs = competitorActionLogs[id] || []
    const roundActions = logs.filter(a => a.round === round)
    for (const a of roundActions) {
      if (a.actionType === 'CUT_PRICE') activitySignal -= 1.0
      if (a.actionType === 'CONSERVE_RESOURCES') activitySignal -= 0.5
    }
  }
  activitySignal = clamp(activitySignal, -5, 5)

  // 3. Channel evolution: overall channel health
  const channelValues = Object.values(channelMomentum)
  const avgChannel = channelValues.length > 0
    ? channelValues.reduce((a, b) => a + b, 0) / channelValues.length
    : 0
  const channelSignal = clamp(avgChannel * 2, -5, 5)

  // 4. Competitive intensity drag: high intensity compresses category
  // intensity > 5 = drag, intensity < 3 = slightly positive (stable competition)
  const intensityDrag = clamp((3 - competitiveIntensity) * 0.8, -5, 5)

  // 5. External conditions: derived from autonomous segment growth baselines
  let externalSignal = 0
  for (const seg of SEGMENT_MAP_DATA) {
    externalSignal += getAutonomousSegmentBaseline(seg.key, round) * (seg.baseSize / 100)
  }
  externalSignal = clamp(externalSignal * 3, -5, 5)

  const composite = (
    innovationSignal * 0.25 +
    activitySignal * 0.25 +
    channelSignal * 0.20 +
    intensityDrag * 0.15 +
    externalSignal * 0.15
  )

  const newCM = 0.7 * priorCM + 0.3 * composite
  return clamp(Math.round(newCM * 100) / 100, -10, 10)
}

// ============================================================================
// NARRATIVE MEMORY
// ============================================================================

/**
 * Update narrative memory with fired event tags.
 * Decay trends that were not reinforced.
 */
function updateNarrativeMemory(
  priorMemory: NarrativeTrend[],
  firedTags: { tag: string; label: string }[],
  round: number,
): NarrativeTrend[] {
  const updated: NarrativeTrend[] = []
  const firedTagSet = new Set(firedTags.map(t => t.tag))
  const firedTagLabels: Record<string, string> = {}
  for (const t of firedTags) firedTagLabels[t.tag] = t.label

  // Update existing trends
  for (const trend of priorMemory) {
    if (firedTagSet.has(trend.tag)) {
      // Reinforced
      const newStrength = Math.min(10, trend.strength + 1.5)
      updated.push({
        ...trend,
        strength: Math.round(newStrength * 10) / 10,
        lastReinforced: round,
        trajectory: newStrength > trend.strength + 0.5 ? 'strengthening' : 'plateauing',
      })
      firedTagSet.delete(trend.tag)
    } else {
      // Not reinforced: decay
      const roundsSinceReinforced = round - trend.lastReinforced
      const decayRate = roundsSinceReinforced >= 2 ? 1.5 : 0.5
      const newStrength = Math.max(0, trend.strength - decayRate)
      if (newStrength > 0) {
        updated.push({
          ...trend,
          strength: Math.round(newStrength * 10) / 10,
          trajectory: newStrength < trend.strength - 0.3 ? 'weakening' : 'plateauing',
        })
      }
      // If strength hits 0, trend is removed
    }
  }

  // Add new trends
  for (const tag of Array.from(firedTagSet)) {
    updated.push({
      tag,
      label: firedTagLabels[tag] || tag,
      strength: 2.0,
      firstSeen: round,
      lastReinforced: round,
      trajectory: 'emerging',
    })
  }

  return updated
}

// ============================================================================
// CATEGORY EVENT LIBRARY
// ============================================================================

export interface CategoryEvent {
  id: string
  category: 'segment_shift' | 'cost_margin' | 'channel' | 'consumer_behavior' | 'category_dynamics'
  trigger: (state: MarketState) => boolean
  cooldown: number        // cannot fire again for N rounds
  priority: number        // higher = selected first when multiple qualify
  narrativeTag: string    // for narrative memory
  narrativeLabel: string  // human-readable label for trend
  // Segment-specific events reference these keys
  relatedSegments: string[]
  // Observation templates (observational, not explanatory)
  conditions: string[]    // 1-3 condition strings
  socialTrends: string[]  // 0-1 social trend strings
  // Named vs masked variants for segment references
  conditionsNamed?: Record<string, string>  // segKey -> named version of specific conditions
  conditionsMasked?: Record<string, string> // segKey -> masked version
}

// Observational segment descriptors for masking
const SEGMENT_MASKS: Record<string, string> = {
  budgetFamilies: 'price-sensitive households in traditional retail channels',
  urbanYouth: 'younger buyers in metro quick-commerce channels',
  healthConscious: 'consumers who prioritize nutritional labeling',
  ruralLoyalists: 'small-town and village-level repeat buyers',
  premiumFoodies: 'high-spend consumers in specialty and premium retail',
}

const EVENT_LIBRARY: CategoryEvent[] = [
  // ---- SEGMENT SHIFTS (7 events) ----
  {
    id: 'health_shelf_expansion',
    category: 'segment_shift',
    trigger: (s) => (s.momentum.segmentMomentum['healthConscious'] ?? 0) > 1.5 && s.round >= 2,
    cooldown: 2, priority: 5,
    narrativeTag: 'health_momentum', narrativeLabel: 'Health positioning traction',
    relatedSegments: ['healthConscious'],
    conditions: [
      'Urban supermarkets allocated additional shelf-facing to products displaying nutritional certifications',
      'Products carrying third-party health certifications saw higher repeat-purchase rates in quick-commerce basket data',
    ],
    socialTrends: ['Quick-commerce platforms expanded their health and wellness sub-category for instant meals'],
  },
  {
    id: 'health_ingredient_costs',
    category: 'cost_margin',
    trigger: (s) => (s.momentum.segmentMomentum['healthConscious'] ?? 0) > 2.5 && s.round >= 3,
    cooldown: 2, priority: 4,
    narrativeTag: 'health_cost_pressure', narrativeLabel: 'Health ingredient cost pressure',
    relatedSegments: ['healthConscious'],
    conditions: [
      'Specialty ingredient procurement costs for millet flour, flax seed, and quinoa rose as demand from multiple manufacturers outpaced supplier capacity',
    ],
    socialTrends: ['Industry trade publications noted that specialty health ingredient procurement costs are creating margin pressure for smaller brands'],
  },
  {
    id: 'budget_volume_surge',
    category: 'segment_shift',
    trigger: (s) => (s.momentum.segmentMomentum['budgetFamilies'] ?? 0) > 1.0 || s.momentum.categoryMomentum < -1,
    cooldown: 2, priority: 4,
    narrativeTag: 'budget_consolidation', narrativeLabel: 'Value segment consolidation',
    relatedSegments: ['budgetFamilies'],
    conditions: [
      'Sachet-format and single-serve SKU velocity increased at traditional retail, while multi-pack and family-size movement slowed',
      'Retailers in tier-2 and tier-3 cities reported that promotional pricing generated measurable foot traffic increases',
    ],
    socialTrends: [],
  },
  {
    id: 'urban_youth_platform',
    category: 'segment_shift',
    trigger: (s) => (s.momentum.channelMomentum['quickCommerce'] ?? 0) > 2.0 && (s.momentum.segmentMomentum['urbanYouth'] ?? 0) > 0.5,
    cooldown: 2, priority: 3,
    narrativeTag: 'youth_digital_adoption', narrativeLabel: 'Digital channel adoption among younger buyers',
    relatedSegments: ['urbanYouth'],
    conditions: [
      'Quick-commerce order frequency for instant meal items rose among buyers under 30, with repeat orders increasing quarter-over-quarter',
    ],
    socialTrends: ['Short-form video content featuring instant noodle recipes accumulated significant engagement among younger audiences'],
  },
  {
    id: 'premium_gap_widening',
    category: 'segment_shift',
    trigger: (s) => {
      const pf = s.momentum.segmentMomentum['premiumFoodies'] ?? 0
      // Premium gap widens when premium segment has momentum but few firms serve it
      const premiumCompetitors = s.competitorStates.filter(c => c.perceptualY > 65)
      return pf > 0.5 && premiumCompetitors.length <= 1 && s.round >= 2
    },
    cooldown: 3, priority: 3,
    narrativeTag: 'premium_opportunity', narrativeLabel: 'Premium segment underserved',
    relatedSegments: ['premiumFoodies'],
    conditions: [
      'Premium retail outlets reported growing customer requests for gourmet and artisanal instant meal options that are currently unavailable',
      'Average transaction values at specialty food retailers rose, suggesting willingness to pay for differentiated products',
    ],
    socialTrends: [],
  },
  {
    id: 'rural_distribution_shift',
    category: 'segment_shift',
    trigger: (s) => (s.momentum.segmentMomentum['ruralLoyalists'] ?? 0) < -0.3 || (s.momentum.channelMomentum['ruralRetail'] ?? 0) < -0.5,
    cooldown: 2, priority: 3,
    narrativeTag: 'rural_contraction', narrativeLabel: 'Rural distribution contraction',
    relatedSegments: ['ruralLoyalists'],
    conditions: [
      'Village-level retailers in some districts reduced the number of instant noodle SKUs on their shelves',
    ],
    socialTrends: [],
  },
  {
    id: 'rural_stability',
    category: 'segment_shift',
    trigger: (s) => (s.momentum.segmentMomentum['ruralLoyalists'] ?? 0) >= -0.3 && (s.momentum.channelMomentum['ruralRetail'] ?? 0) >= -0.3,
    cooldown: 2, priority: 2,
    narrativeTag: 'rural_steady', narrativeLabel: 'Rural market steady',
    relatedSegments: ['ruralLoyalists'],
    conditions: [
      'Village-level retailers in southern and western states maintained steady repeat-purchase rates for familiar local brands',
    ],
    socialTrends: [],
  },

  // ---- COST AND MARGIN (5 events) ----
  {
    id: 'margin_compression',
    category: 'cost_margin',
    trigger: (s) => s.momentum.competitiveIntensity > 5 || s.momentum.categoryMomentum < -2,
    cooldown: 2, priority: 5,
    narrativeTag: 'margin_pressure', narrativeLabel: 'Category margin pressure',
    relatedSegments: [],
    conditions: [
      'Average category margins narrowed as competitive pricing and elevated input costs compressed profitability for most players',
      'Trade publication analysis noted that current pricing levels across the category may not be sustainable beyond the next two quarters',
    ],
    socialTrends: [],
  },
  {
    id: 'input_cost_stable',
    category: 'cost_margin',
    trigger: (s) => s.momentum.categoryMomentum >= -1 && s.momentum.competitiveIntensity < 5,
    cooldown: 2, priority: 2,
    narrativeTag: 'cost_stability', narrativeLabel: 'Input cost stability',
    relatedSegments: [],
    conditions: [
      'Input costs for wheat and palm oil remained elevated but stable, with no further increases reported this quarter',
    ],
    socialTrends: [],
  },
  {
    id: 'raw_material_rise',
    category: 'cost_margin',
    trigger: (s) => s.round >= 3 && s.momentum.categoryMomentum < 0,
    cooldown: 3, priority: 3,
    narrativeTag: 'input_cost_rise', narrativeLabel: 'Rising input costs',
    relatedSegments: [],
    conditions: [
      'Wheat and palm oil procurement costs rose compared to prior quarters, creating pressure on standard-recipe products',
    ],
    socialTrends: [],
  },
  {
    id: 'regional_producer_pressure',
    category: 'cost_margin',
    trigger: (s) => s.momentum.competitiveIntensity > 6 && s.momentum.categoryMomentum < -1,
    cooldown: 3, priority: 4,
    narrativeTag: 'consolidation_pressure', narrativeLabel: 'Consolidation pressure on smaller players',
    relatedSegments: [],
    conditions: [
      'Two regional instant noodle manufacturers reduced production runs, citing unsustainable margin levels',
    ],
    socialTrends: [],
  },
  {
    id: 'premium_margin_resilience',
    category: 'cost_margin',
    trigger: (s) => (s.momentum.segmentMomentum['premiumFoodies'] ?? 0) > 0.5 && (s.momentum.segmentMomentum['healthConscious'] ?? 0) > 1,
    cooldown: 2, priority: 3,
    narrativeTag: 'premium_resilience', narrativeLabel: 'Premium pricing resilience',
    relatedSegments: ['premiumFoodies', 'healthConscious'],
    conditions: [
      'Quick-commerce platforms in metro areas maintained premium pricing for health-positioned products, suggesting a widening gap between value and premium sub-categories',
    ],
    socialTrends: [],
  },

  // ---- CHANNEL EVOLUTION (5 events) ----
  {
    id: 'qcommerce_milestone',
    category: 'channel',
    trigger: (s) => (s.momentum.channelMomentum['quickCommerce'] ?? 0) > 2.0,
    cooldown: 2, priority: 5,
    narrativeTag: 'qcommerce_growth', narrativeLabel: 'Quick-commerce growth',
    relatedSegments: ['urbanYouth'],
    conditions: [
      'Quick-commerce platforms processed a record volume of instant meal orders in tier-1 cities, with average delivery windows now below 12 minutes',
    ],
    socialTrends: [],
  },
  {
    id: 'ecommerce_tier2_growth',
    category: 'channel',
    trigger: (s) => (s.momentum.channelMomentum['eCommerce'] ?? 0) > 0.5 && s.round >= 2,
    cooldown: 2, priority: 3,
    narrativeTag: 'ecommerce_expansion', narrativeLabel: 'E-commerce expansion into smaller cities',
    relatedSegments: [],
    conditions: [
      'E-commerce instant noodle listings in tier-2 cities grew as platform logistics expanded to smaller distribution centers',
    ],
    socialTrends: [],
  },
  {
    id: 'traditional_retail_decline',
    category: 'channel',
    trigger: (s) => (s.momentum.channelMomentum['urbanRetail'] ?? 0) < -0.5,
    cooldown: 3, priority: 3,
    narrativeTag: 'traditional_decline', narrativeLabel: 'Traditional urban retail losing share',
    relatedSegments: [],
    conditions: [
      'Urban modern trade outlets reported flat or declining foot traffic in the instant meals aisle compared to prior quarters',
    ],
    socialTrends: [],
  },
  {
    id: 'rural_retail_activity',
    category: 'channel',
    trigger: (s) => (s.momentum.channelMomentum['ruralRetail'] ?? 0) > 0.3,
    cooldown: 2, priority: 3,
    narrativeTag: 'rural_channel_growth', narrativeLabel: 'Rural retail channel activity',
    relatedSegments: ['ruralLoyalists', 'budgetFamilies'],
    conditions: [
      'Traditional retail outlets in the southern and western corridor restocked instant noodle SKUs more frequently this quarter',
    ],
    socialTrends: [],
  },
  {
    id: 'channel_convergence',
    category: 'channel',
    trigger: (s) => {
      const vals = Object.values(s.momentum.channelMomentum)
      const spread = Math.max(...vals) - Math.min(...vals)
      return spread < 1.5 && s.round >= 3
    },
    cooldown: 3, priority: 2,
    narrativeTag: 'omnichannel', narrativeLabel: 'Channel convergence',
    relatedSegments: [],
    conditions: [
      'Distribution patterns across channels showed less divergence this quarter, with similar growth rates across online and offline formats',
    ],
    socialTrends: [],
  },

  // ---- CONSUMER BEHAVIOR (6 events) ----
  {
    id: 'label_scrutiny',
    category: 'consumer_behavior',
    trigger: (s) => (s.momentum.segmentMomentum['healthConscious'] ?? 0) > 1.0 || s.round >= 3,
    cooldown: 2, priority: 4,
    narrativeTag: 'label_awareness', narrativeLabel: 'Ingredient label scrutiny rising',
    relatedSegments: ['healthConscious'],
    conditions: [
      'Consumer review platforms saw increased posting activity comparing ingredient lists across instant noodle brands',
    ],
    socialTrends: ['Nutritionist-endorsed product reviews on social media generated higher engagement than celebrity endorsements for the first time this quarter'],
  },
  {
    id: 'quality_questioning',
    category: 'consumer_behavior',
    trigger: (s) => s.momentum.competitiveIntensity > 5 && s.momentum.categoryMomentum < 0,
    cooldown: 2, priority: 4,
    narrativeTag: 'quality_concern', narrativeLabel: 'Quality perception concerns',
    relatedSegments: ['budgetFamilies'],
    conditions: [
      'Consumer forums showed increased discussion threads questioning whether cheaper instant noodles compromise on ingredient quality',
    ],
    socialTrends: [],
  },
  {
    id: 'sustainability_factor',
    category: 'consumer_behavior',
    trigger: (s) => s.round >= 4 && (s.momentum.segmentMomentum['healthConscious'] ?? 0) > 0.5,
    cooldown: 3, priority: 3,
    narrativeTag: 'sustainability_trend', narrativeLabel: 'Sustainability as purchase factor',
    relatedSegments: ['healthConscious', 'premiumFoodies'],
    conditions: [
      'Retailers in premium zones reported that products with visible sustainability certifications moved faster than comparable items without them',
    ],
    socialTrends: ['Social media campaigns around packaging waste in the food industry gained traction among urban consumers'],
  },
  {
    id: 'convenience_challenged',
    category: 'consumer_behavior',
    trigger: (s) => s.round >= 2,
    cooldown: 3, priority: 2,
    narrativeTag: 'home_cooking_trend', narrativeLabel: 'Home cooking trend',
    relatedSegments: [],
    conditions: [],
    socialTrends: ['Short-form video content featuring home-cooked instant noodle recipes accumulated significant engagement this quarter'],
  },
  {
    id: 'regional_flavor_preference',
    category: 'consumer_behavior',
    trigger: (s) => s.round >= 4 && (s.momentum.segmentMomentum['ruralLoyalists'] ?? 0) > -0.5,
    cooldown: 3, priority: 3,
    narrativeTag: 'regional_taste', narrativeLabel: 'Regional flavor preferences strengthening',
    relatedSegments: ['ruralLoyalists'],
    conditions: [
      'Regional food bloggers featured locally-adapted instant meal recipes, with engagement patterns suggesting strong geographic taste preferences',
    ],
    socialTrends: [],
  },
  {
    id: 'switching_cost_low',
    category: 'consumer_behavior',
    trigger: (s) => s.momentum.competitiveIntensity > 4 && s.round >= 3,
    cooldown: 3, priority: 2,
    narrativeTag: 'brand_switching', narrativeLabel: 'Low brand switching costs',
    relatedSegments: ['urbanYouth'],
    conditions: [
      'Transaction data from major retailers showed that promotional offers continued to drive the majority of trial purchases, with limited repeat-purchase loyalty in the value segment',
    ],
    socialTrends: [],
  },

  // ---- CATEGORY DYNAMICS (5 events) ----
  {
    id: 'category_growth_return',
    category: 'category_dynamics',
    trigger: (s) => s.momentum.categoryMomentum > 2,
    cooldown: 2, priority: 4,
    narrativeTag: 'category_expansion', narrativeLabel: 'Category expansion',
    relatedSegments: [],
    conditions: [
      'Category-wide revenue grew modestly, driven primarily by premium-priced SKUs and expanding quick-commerce distribution',
    ],
    socialTrends: [],
  },
  {
    id: 'category_contraction',
    category: 'category_dynamics',
    trigger: (s) => s.momentum.categoryMomentum < -2,
    cooldown: 2, priority: 5,
    narrativeTag: 'category_contraction', narrativeLabel: 'Category contraction',
    relatedSegments: [],
    conditions: [
      'Category-wide profitability indicators declined as competitive pricing compressed margins across most product lines',
    ],
    socialTrends: [],
  },
  {
    id: 'new_entrant_signals',
    category: 'category_dynamics',
    trigger: (s) => s.round >= 4 && s.momentum.categoryMomentum > 1,
    cooldown: 4, priority: 3,
    narrativeTag: 'new_entrants', narrativeLabel: 'New entrant signals',
    relatedSegments: [],
    conditions: [
      'Trade press reported that two FMCG companies outside the instant noodle category have begun preliminary product development in the quick meals space',
    ],
    socialTrends: [],
  },
  {
    id: 'consolidation_signal',
    category: 'category_dynamics',
    trigger: (s) => s.momentum.competitiveIntensity > 7 && s.round >= 4,
    cooldown: 4, priority: 4,
    narrativeTag: 'market_consolidation', narrativeLabel: 'Market consolidation pressure',
    relatedSegments: [],
    conditions: [
      'Industry analysts noted that the current competitive environment favors larger players with deeper resource pools, suggesting possible market consolidation ahead',
    ],
    socialTrends: [],
  },
  {
    id: 'category_stable',
    category: 'category_dynamics',
    trigger: (s) => s.momentum.categoryMomentum >= -2 && s.momentum.categoryMomentum <= 2,
    cooldown: 1, priority: 1,
    narrativeTag: 'category_steady', narrativeLabel: 'Category steady state',
    relatedSegments: [],
    conditions: [
      'Overall category volumes remained within normal seasonal ranges, with no notable acceleration or deceleration',
    ],
    socialTrends: [],
  },
]

// ============================================================================
// EVENT SELECTION
// ============================================================================

export interface FiredEvent {
  event: CategoryEvent
  triggerStrength: number  // how strongly the trigger condition was met (for salience)
}

/**
 * Evaluate all event triggers against current market state.
 * Handles cooldowns via lastFired tracking.
 */
function selectEvents(
  state: MarketState,
  lastFired: Record<string, number>,  // eventId -> last round fired
  rng: () => number,
): FiredEvent[] {
  const eligible: FiredEvent[] = []

  for (const event of EVENT_LIBRARY) {
    // Cooldown check
    const lastRound = lastFired[event.id] ?? -100
    if (state.round - lastRound < event.cooldown) continue

    // Trigger check
    if (!event.trigger(state)) continue

    // Compute trigger strength (how strongly the condition is met)
    // This is used for salience scoring later
    let triggerStrength = event.priority

    // Boost strength based on how far past threshold the state is
    // (Higher segment momentum = stronger signal)
    for (const seg of event.relatedSegments) {
      const sm = state.momentum.segmentMomentum[seg] ?? 0
      if (Math.abs(sm) > 2) triggerStrength += 1
      if (Math.abs(sm) > 3) triggerStrength += 1
    }

    // Boost for strong competitive intensity
    if (state.momentum.competitiveIntensity > 6) triggerStrength += 0.5

    eligible.push({ event, triggerStrength })
  }

  // Sort by priority (descending), then deterministic jitter for ties
  eligible.sort((a, b) => {
    if (b.event.priority !== a.event.priority) return b.event.priority - a.event.priority
    // Deterministic tiebreaker
    return (rng() - 0.5)
  })

  return eligible
}

// ============================================================================
// ECONOMIC CLIMATE (state-derived)
// ============================================================================

function deriveEconomicClimate(state: MarketState): 'stable' | 'growth' | 'downturn' {
  if (state.momentum.categoryMomentum < -2 && state.momentum.competitiveIntensity > 5) {
    return 'downturn'
  }
  if (state.momentum.categoryMomentum > 2.5) {
    return 'growth'
  }
  return 'stable'
}

// ============================================================================
// MARKET STATE BUILDER
// ============================================================================

import { getSegmentPositions, getSegmentGrowthRate } from './market-map'

/**
 * Build the complete MarketState from prior player outcomes.
 *
 * This is the single source of truth for all event evaluation,
 * salience scoring, and briefing assembly.
 */
export function buildMarketState(
  round: number,
  priorPlayerOutcomes: any[],
  playerRole: 'startup' | 'leader' | 'declining',
  priorMarketStates: MarketState[],
): MarketState {
  // Get player state from most recent outcome
  const lastOutcome = priorPlayerOutcomes.length > 0
    ? priorPlayerOutcomes[priorPlayerOutcomes.length - 1]
    : null

  const playerPos = {
    x: lastOutcome?.perceptualPosition?.x ?? (playerRole === 'startup' ? 65 : playerRole === 'leader' ? 40 : 30),
    y: lastOutcome?.perceptualPosition?.y ?? (playerRole === 'startup' ? 35 : playerRole === 'leader' ? 55 : 40),
  }
  const playerShare = lastOutcome?.marketShare ?? (playerRole === 'startup' ? 5 : playerRole === 'leader' ? 35 : 12)
  const playerDist = lastOutcome?.distributionReach ?? 10
  const playerAwareness = lastOutcome?.awareness ?? 10

  // Compute competitor states
  const competitorStates = computeCompetitorStates(round, priorPlayerOutcomes)
  const competitorActionLogs = getCompetitorActionLogs(round, priorPlayerOutcomes)

  // Segment positions
  const segmentPositions = getSegmentPositions(round).map(s => ({
    key: s.key, x: s.x, y: s.y, size: s.size,
  }))

  // Segment growth rates
  const segmentGrowthRates: Record<string, number> = {}
  for (const seg of segmentPositions) {
    segmentGrowthRates[seg.key] = getSegmentGrowthRate(seg.key, round)
  }

  // Prior momentum (from last MarketState, or defaults for round 1)
  const priorState = priorMarketStates.length > 0
    ? priorMarketStates[priorMarketStates.length - 1]
    : null

  const priorMomentum: MarketMomentum = priorState?.momentum ?? {
    categoryMomentum: 0,
    segmentMomentum: {},
    channelMomentum: {},
    competitiveIntensity: 2,
  }

  // Compute new momentum variables
  const segmentMomentum = computeSegmentMomentum(
    round, priorMomentum.segmentMomentum,
    playerPos, competitorStates, competitorActionLogs, segmentPositions,
  )

  const channelMomentum = computeChannelMomentum(
    round, priorMomentum.channelMomentum,
    competitorStates, competitorActionLogs, playerDist,
  )

  const competitiveIntensity = computeCompetitiveIntensity(
    playerPos, playerShare, competitorStates, competitorActionLogs, round,
  )

  const categoryMomentum = computeCategoryMomentum(
    round, priorMomentum.categoryMomentum,
    competitorStates, competitorActionLogs,
    channelMomentum, competitiveIntensity,
  )

  const competitivePatterns = detectCompetitivePatterns(
    playerPos, competitorStates, competitorActionLogs, round,
  )

  // Narrative memory from prior state
  const priorNarrative = priorState?.narrativeMemory ?? []

  return {
    round,
    playerMarketShare: playerShare,
    playerPosition: playerPos,
    playerRole,
    playerDistribution: playerDist,
    playerAwareness: playerAwareness,
    competitorStates,
    competitorActionLogs,
    segmentPositions,
    segmentGrowthRates,
    momentum: {
      categoryMomentum,
      segmentMomentum,
      channelMomentum,
      competitiveIntensity,
    },
    competitivePatterns,
    narrativeMemory: priorNarrative, // will be updated after events fire
  }
}

// ============================================================================
// EXPORTS for dynamic-briefing.ts and tests
// ============================================================================

export {
  EVENT_LIBRARY,
  SEGMENT_MASKS,
  selectEvents,
  deriveEconomicClimate,
  updateNarrativeMemory,
  computeSegmentMomentum,
  computeChannelMomentum,
  computeCompetitiveIntensity,
  computeCategoryMomentum,
  detectCompetitivePatterns,
  clamp,
  getAutonomousSegmentBaseline,
}
