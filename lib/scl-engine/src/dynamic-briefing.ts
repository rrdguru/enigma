/**
 * Strategic Consequence Lab - Dynamic Briefing Assembly Engine (Stage 5)
 *
 * DESIGN PRINCIPLES:
 * 1. Information salience: many observations generated, subset surfaced.
 * 2. Research purchases increase visibility, never alter market outcomes.
 * 3. Role-sensitive prioritization models managerial attention scarcity.
 * 4. All observation text is observational, not explanatory.
 * 5. Segment names masked unless participant purchased Segment Deep Dive.
 * 6. Competitor actions described as market-observable behavior.
 * 7. Narrative memory creates cross-round continuity.
 * 8. All outputs deterministic: same inputs = same outputs.
 * 9. Full history stored for Stage 6/9/12.
 */

import {
  buildMarketState,
  selectEvents,
  deriveEconomicClimate,
  updateNarrativeMemory,
  SEGMENT_MASKS,
  EVENT_LIBRARY,
  type MarketState,
  type MarketStateHistory,
  type NarrativeTrend,
} from './category-events'
import { SEGMENT_KEY_TO_NAME, getResearchedSegments } from './market-map'
import { COMPETITOR_DISPLAY_NAMES, COMPETITOR_IDS, mulberry32, makeSeed } from './competitor-ai'
import type { CompetitorAction } from './competitor-ai'

// ============================================================================
// BRIEFING OUTPUT (preserves front-end contract)
// ============================================================================

export interface MarketBriefingOutput {
  round: number
  economicClimate: 'stable' | 'growth' | 'downturn'
  headline: string
  conditions: string[]
  competitorActions: { brand: string; action: string }[]
  socialTrends: string[]
}

// Extended output with full diagnostics for Stage 6/9/12
export interface DynamicBriefingResult {
  briefing: MarketBriefingOutput
  marketState: MarketState
  history: MarketStateHistory
}

// ============================================================================
// SALIENCE SCORING
// ============================================================================

interface ScoredObservation {
  text: string
  score: number
  factors: Record<string, number>
  category: 'condition' | 'social'
  relatedSegments: string[]
  narrativeTag: string
}

// Research product IDs and what they boost
const RESEARCH_SALIENCE_BOOST: Record<string, { category: string; boost: number }> = {
  consumer_pulse: { category: 'social', boost: 1.0 },
  brand_health: { category: 'awareness', boost: 1.0 },
  competitive_intel: { category: 'competitor', boost: 1.5 },
  channel_audit: { category: 'channel', boost: 1.5 },
  social_listening: { category: 'social', boost: 1.0 },
}

/**
 * Extract all purchased research product IDs across all rounds.
 */
function getPurchasedResearchProducts(priorOutcomes: any[]): Set<string> {
  const products = new Set<string>()
  for (const outcome of priorOutcomes) {
    const reports = outcome?.purchasedReports || []
    for (const report of reports) {
      if (report.productId) products.add(report.productId)
    }
  }
  return products
}

/**
 * Score a single observation for salience.
 */
function scoreObservation(
  text: string,
  obs: {
    category: 'condition' | 'social'
    relatedSegments: string[]
    narrativeTag: string
    triggerStrength: number
    eventCategory: string
  },
  state: MarketState,
  researchedSegments: Set<string>,
  purchasedProducts: Set<string>,
  narrativeMemory: NarrativeTrend[],
): ScoredObservation {
  const factors: Record<string, number> = {}

  // 1. Market relevance (0-5): from trigger strength
  const marketRelevance = Math.min(5, obs.triggerStrength * 0.8)
  factors.marketRelevance = Math.round(marketRelevance * 10) / 10

  // 2. Research bonus (0 or 3): segment deep dive for related segments
  let researchBonus = 0
  for (const seg of obs.relatedSegments) {
    if (researchedSegments.has(seg)) {
      researchBonus = 3
      break
    }
  }
  // Other research products boost certain categories
  for (const [prodId, config] of Object.entries(RESEARCH_SALIENCE_BOOST)) {
    if (purchasedProducts.has(prodId)) {
      if (obs.eventCategory === 'channel' && config.category === 'channel') {
        researchBonus = Math.max(researchBonus, config.boost)
      }
      if (obs.category === 'social' && config.category === 'social') {
        researchBonus = Math.max(researchBonus, config.boost)
      }
    }
  }
  factors.researchBonus = researchBonus

  // 3. Role alignment (0-3)
  let roleAlignment = 0
  const role = state.playerRole
  if (role === 'startup') {
    // Startups notice growth, channels, awareness opportunities
    if (obs.eventCategory === 'channel') roleAlignment += 2
    if (obs.eventCategory === 'segment_shift') roleAlignment += 1.5
    if (obs.eventCategory === 'consumer_behavior') roleAlignment += 1
  } else if (role === 'leader') {
    // Leaders notice threats, share defense, distribution
    if (obs.eventCategory === 'category_dynamics') roleAlignment += 2
    if (obs.eventCategory === 'cost_margin') roleAlignment += 1.5
    if (obs.eventCategory === 'consumer_behavior') roleAlignment += 1
  } else if (role === 'declining') {
    // Declining brands notice costs, pricing, survival signals
    if (obs.eventCategory === 'cost_margin') roleAlignment += 2.5
    if (obs.eventCategory === 'category_dynamics') roleAlignment += 1.5
    if (obs.eventCategory === 'consumer_behavior') roleAlignment += 1.5
  }
  factors.roleAlignment = Math.round(Math.min(3, roleAlignment) * 10) / 10

  // 4. Narrative memory continuity (0-3)
  let narrativeContinuity = 0
  const trend = narrativeMemory.find(t => t.tag === obs.narrativeTag)
  if (trend) {
    if (trend.trajectory === 'weakening') narrativeContinuity = 3 // Shifts in established patterns grab attention
    else if (trend.strength > 3 && (trend.trajectory === 'strengthening' || trend.trajectory === 'plateauing')) narrativeContinuity = 2
    else if (trend.strength > 1) narrativeContinuity = 1
  }
  factors.narrativeContinuity = narrativeContinuity

  // 5. Positioning proximity (0-3)
  let posProximity = 0
  for (const seg of obs.relatedSegments) {
    const segPos = state.segmentPositions.find(s => s.key === seg)
    if (segPos) {
      const dist = Math.sqrt(
        (state.playerPosition.x - segPos.x) ** 2 +
        (state.playerPosition.y - segPos.y) ** 2
      )
      if (dist < 15) posProximity = Math.max(posProximity, 3)
      else if (dist < 25) posProximity = Math.max(posProximity, 2)
      else if (dist < 35) posProximity = Math.max(posProximity, 1)
    }
  }
  factors.positioningProximity = posProximity

  // 6. Competitor relevance (0-2): boost if related to threatening competitor
  let compRelevance = 0
  // Check if any competitor is near player (threatening)
  for (const cs of state.competitorStates) {
    const dist = Math.sqrt(
      (state.playerPosition.x - cs.perceptualX) ** 2 +
      (state.playerPosition.y - cs.perceptualY) ** 2
    )
    if (dist < 20) compRelevance = Math.max(compRelevance, 1.5)
    else if (dist < 30) compRelevance = Math.max(compRelevance, 0.5)
  }
  factors.competitorRelevance = Math.round(compRelevance * 10) / 10

  // Weighted total
  const score = (
    factors.marketRelevance * 3.0 +
    factors.researchBonus * 2.5 +
    factors.roleAlignment * 2.0 +
    factors.narrativeContinuity * 1.5 +
    factors.positioningProximity * 1.5 +
    factors.competitorRelevance * 1.0
  )

  return {
    text,
    score: Math.round(score * 100) / 100,
    factors,
    category: obs.category,
    relatedSegments: obs.relatedSegments,
    narrativeTag: obs.narrativeTag,
  }
}

// ============================================================================
// COMPETITOR ACTION DESCRIPTIONS (observational)
// ============================================================================

/**
 * Convert a competitor's action log entry into an observational description.
 * Describes what would be visible in the market, not internal strategy.
 */
function describeCompetitorAction(
  competitorId: string,
  action: CompetitorAction,
): { brand: string; action: string } {
  const brand = COMPETITOR_DISPLAY_NAMES[competitorId] || competitorId

  // Map action types to observational descriptions (multiple variants per action for variety)
  const descriptionSets: Record<string, string[]> = {
    HOLD_POSITION: [
      'maintained current market presence with no significant changes in pricing, distribution, or promotional activity',
      'held steady across all channels, signaling confidence in current positioning',
      'continued with existing strategy, making only incremental adjustments to retail execution',
    ],
    CONSERVE_RESOURCES: [
      'reduced visible promotional activity and maintained existing distribution footprint without expansion',
      'pulled back on marketing investment, appearing to redirect resources internally',
      'scaled down promotional presence in several channels, suggesting a period of strategic reassessment',
    ],
    INCREASE_PROMOTION: [
      'increased promotional spending and visibility across key retail and digital channels',
      'ramped up marketing activity with visible increases in advertising frequency and retail displays',
      'launched a broad promotional push spanning digital platforms, retail partnerships, and point-of-sale materials',
    ],
    LAUNCH_HEALTH_VARIANT: [
      'introduced a new product variant featuring health-oriented labeling and positioning in urban retail outlets',
      'entered the health segment with a new SKU featuring clean-label claims and nutritional messaging',
      'launched a health-positioned product line targeting nutrition-conscious urban consumers',
    ],
    CUT_PRICE: [
      'reduced listed prices across core product lines in both traditional and modern trade channels',
      'dropped retail prices on key SKUs, intensifying price competition in the value segment',
      'implemented aggressive price reductions visible across multiple retail formats',
    ],
    EXPAND_DISTRIBUTION: [
      'expanded distribution reach to new retail outlets and channels',
      'increased presence in previously unserved retail formats and geographic areas',
      'broadened channel coverage, with new listings observed in modern trade and general trade outlets',
    ],
    DEFEND_SHELF_SPACE: [
      'strengthened retail relationships and maintained prominent shelf placement in key accounts',
      'invested in trade marketing to protect shelf visibility and retailer loyalty',
      'reinforced retail partnerships with display investments and category management support',
    ],
    PREMIUM_REPOSITIONING: [
      'repositioned product portfolio toward premium pricing with upgraded packaging and messaging',
      'shifted brand communication toward aspirational themes with corresponding price increases',
      'elevated brand positioning through premium packaging redesign and selective distribution',
    ],
    RURAL_EXPANSION: [
      'extended distribution network into additional small towns and rural retail outlets',
      'deepened rural presence with sachet-format offerings and local retailer partnerships',
      'pushed distribution into tier-3 and tier-4 towns with localized pricing and pack sizes',
    ],
    DIGITAL_CAMPAIGN: [
      'launched a digital-first marketing campaign with increased social media and platform presence',
      'invested heavily in influencer partnerships and social media content across Instagram and YouTube',
      'executed a coordinated digital campaign spanning e-commerce platforms, social media, and quick-commerce apps',
    ],
    HERITAGE_CAMPAIGN: [
      'launched a campaign emphasizing brand heritage, trust credentials, and product consistency',
      'activated a nostalgia-driven marketing campaign highlighting decades of consumer trust',
      'reinforced traditional brand values through storytelling campaigns featuring long-time consumers',
    ],
    QUALITY_INVESTMENT: [
      'invested in product quality improvements and ingredient sourcing upgrades',
      'upgraded ingredient sourcing with visible changes to product labeling and nutritional claims',
      'improved manufacturing processes, resulting in noticeable texture and taste enhancements',
    ],
  }
  // Deterministic selection based on action round
  const variants = descriptionSets[action.actionType]
  const descriptions: Record<string, string> = {}
  if (variants) {
    const idx = (action.round || 1) % variants.length
    descriptions[action.actionType] = variants[idx]
  }

  return {
    brand,
    action: descriptions[action.actionType] || action.description,
  }
}

// ============================================================================
// SEGMENT NAME MASKING
// ============================================================================

/**
 * Apply segment-name masking to observation text.
 * Named segments appear by name only if researched.
 * Unresearched segments get observational descriptors.
 */
function applySegmentMasking(
  text: string,
  relatedSegments: string[],
  researchedSegments: Set<string>,
): string {
  let result = text

  for (const segKey of relatedSegments) {
    const segName = SEGMENT_KEY_TO_NAME[segKey]
    if (!segName) continue

    if (researchedSegments.has(segKey)) {
      // Researched: use segment name
      // Insert segment name references where appropriate
      // (Event templates are written generically; named versions are appended)
      if (!result.includes(segName)) {
        // Add a brief segment identification
        result = result.replace(
          /retailers|consumers|buyers/i,
          (match) => `${match} (including ${segName})`,
        )
      }
    }
    // Unresearched: text is already observational, no names to add
  }

  return result
}

// ============================================================================
// HEADLINE GENERATION
// ============================================================================

function generateHeadline(
  climate: 'stable' | 'growth' | 'downturn',
  topObservation: ScoredObservation | null,
  narrativeMemory: NarrativeTrend[],
  state: MarketState,
): string {
  // Build headline from strongest signal
  const strongTrend = narrativeMemory.find(t => t.strength > 4 && t.trajectory === 'strengthening')
  // Deterministic variety: use round number for selection
  const roundIdx = state.round || 1

  if (climate === 'downturn') {
    if (state.momentum.competitiveIntensity > 6) {
      const opts = [
        'Pricing Pressure Builds as Category Margins Compress',
        'Price Wars Escalate Amid Declining Consumer Confidence',
        'Aggressive Discounting Reshapes Category Value Equations',
      ]
      return opts[roundIdx % opts.length]
    }
    const opts = [
      'Category Conditions Tighten as Market Adjusts',
      'Consumer Spending Contracts, Forcing Category Re-evaluation',
      'Market Slowdown Tests Brand Resilience Across Segments',
      'Economic Headwinds Drive Consumers Toward Familiar Choices',
    ]
    return opts[roundIdx % opts.length]
  }

  if (climate === 'growth') {
    if (strongTrend?.tag === 'health_momentum') {
      const opts = [
        'Health Positioning Activity Intensifies Across the Category',
        'Clean-Label Demand Accelerates as Health Awareness Grows',
        'Nutrition-Conscious Consumers Reshape Category Priorities',
      ]
      return opts[roundIdx % opts.length]
    }
    const opts = [
      'Category Momentum Returns as Growth Opportunities Emerge',
      'Rising Consumer Confidence Opens New Market Segments',
      'Expanding Category Volumes Draw New Competitive Entrants',
      'Innovation-Led Growth Reshapes Competitive Landscape',
    ]
    return opts[roundIdx % opts.length]
  }

  // Stable
  if (strongTrend?.tag === 'health_momentum') {
    const opts = [
      'Health and Wellness Signals Continue Building in the Category',
      'Steady Health Trend Rewards Brands With Authentic Positioning',
      'Clean-Ingredient Claims Gain Traction in Urban Retail',
    ]
    return opts[roundIdx % opts.length]
  }
  if (strongTrend?.tag === 'qcommerce_growth') {
    const opts = [
      'Channel Evolution Reshapes Category Access Points',
      'Quick-Commerce Gains Shift Where Consumers Discover Brands',
      'Digital Distribution Channels Continue Steady Growth Trajectory',
    ]
    return opts[roundIdx % opts.length]
  }
  if (strongTrend?.tag === 'margin_pressure') {
    const opts = [
      'Cost Pressures Persist Amid Category Stabilization',
      'Input Cost Pressures Force Difficult Pricing Decisions',
      'Margin Squeeze Tests Category Players on Efficiency',
    ]
    return opts[roundIdx % opts.length]
  }
  if (strongTrend?.tag === 'budget_consolidation') {
    return 'Value Segment Strengthens as Consumers Seek Affordable Options'
  }
  if (state.momentum.competitiveIntensity > 5) {
    const opts = [
      'Competitive Activity Intensifies Across Key Market Segments',
      'Multiple Brands Adjust Strategies as Market Positions Shift',
      'Heightened Category Activity Signals Strategic Repositioning',
    ]
    return opts[roundIdx % opts.length]
  }

  const defaults = [
    'Category Patterns Consolidate as Established Players Advance',
    'Steady Market Conditions Reward Consistent Brand Strategies',
    'Category Holds Course with Gradual Shifts Beneath the Surface',
    'Incremental Changes Accumulate Across the Competitive Field',
  ]
  return defaults[roundIdx % defaults.length]
}

// ============================================================================
// MARKET MEMORY TEXT
// ============================================================================

function generateMarketMemoryText(narrativeMemory: NarrativeTrend[], round: number): string | null {
  // Find the strongest active trend
  const active = narrativeMemory
    .filter(t => t.strength > 2 && t.lastReinforced >= round - 1)
    .sort((a, b) => b.strength - a.strength)

  if (active.length === 0) return null

  const trend = active[0]
  const duration = round - trend.firstSeen

  if (duration < 2) return null // Too early for memory text

  const durationPhrase = duration === 2 ? 'two consecutive periods'
    : duration === 3 ? 'three consecutive periods'
    : `${duration} consecutive periods`

  const trendDescriptions: Record<string, { strengthening: string; weakening: string }> = {
    health_momentum: {
      strengthening: `certified-ingredient product listings on quick-commerce platforms continue growing at an accelerating rate`,
      weakening: `the pace of shelf-space gains for certified-ingredient products has slowed compared to earlier periods`,
    },
    qcommerce_growth: {
      strengthening: `quick-commerce order volumes in metro areas continue their steady climb`,
      weakening: `quick-commerce growth rates have moderated compared to earlier periods`,
    },
    budget_consolidation: {
      strengthening: `sachet-format and value-priced SKUs continue gaining velocity in traditional retail`,
      weakening: `the acceleration of value-format sales has slowed`,
    },
    margin_pressure: {
      strengthening: `average selling prices across the category have declined, with the sharpest drops concentrated in traditional retail channels`,
      weakening: `margin pressure has eased slightly compared to recent periods`,
    },
    health_cost_pressure: {
      strengthening: `specialty health ingredient costs continue rising as demand outpaces supplier capacity`,
      weakening: `specialty ingredient cost increases have moderated`,
    },
    youth_digital_adoption: {
      strengthening: `digital channel adoption among younger buyers continues its upward trajectory`,
      weakening: `the rate of digital channel adoption among younger buyers has plateaued`,
    },
    // Stage 6.1 Part 5: Additional narrative continuity tags
    premium_emergence: {
      strengthening: `premium-positioned SKUs are gaining disproportionate share of shelf space in urban modern trade`,
      weakening: `the premium segment's outperformance vs the broader category has narrowed`,
    },
    rural_expansion: {
      strengthening: `distribution reach in tier-2 and tier-3 markets continues to grow ahead of historical norms`,
      weakening: `rural distribution growth has plateaued after the recent expansion phase`,
    },
    competitive_intensity: {
      strengthening: `promotional spend across the category has increased for a second consecutive period, compressing industry margins`,
      weakening: `promotional intensity has eased as brands reduce discounting in favor of brand investment`,
    },
    value_anxiety: {
      strengthening: `consumer price sensitivity is running higher than seasonal norms, with shoppers actively trading down`,
      weakening: `the elevated price sensitivity observed in recent periods appears to be normalizing`,
    },
    digital_shift: {
      strengthening: `digital channel revenue share continues to grow, with quick-commerce now accounting for a meaningful portion of impulse purchases`,
      weakening: `digital channel growth rates have moderated as the segment approaches a more mature phase`,
    },
  }

  const desc = trendDescriptions[trend.tag]
  if (!desc) return null

  const text = trend.trajectory === 'weakening' || trend.trajectory === 'plateauing'
    ? desc.weakening
    : desc.strengthening

  if (trend.trajectory === 'weakening') {
    return `A shift from recent patterns: ${text}.`
  }

  return `A pattern that has been building for ${durationPhrase}: ${text}.`
}

// ============================================================================
// MAIN: GENERATE DYNAMIC BRIEFING
// ============================================================================

// Cooldown tracking (deterministic, recomputed each time)
const cooldownTracker: Record<string, number> = {}

/**
 * Generate a state-derived, salience-scored market briefing.
 *
 * @param round - Current round number (1-6)
 * @param priorPlayerOutcomes - All prior round outcomes
 * @param researchedSegments - Set of researched segment keys
 * @param playerRole - participant's starting role
 * @param priorMarketStates - Prior MarketState objects (for momentum continuity)
 *
 * @returns DynamicBriefingResult with briefing + full diagnostics
 */
export function generateDynamicBriefing(
  round: number,
  priorPlayerOutcomes: any[],
  researchedSegments: Set<string>,
  playerRole: 'startup' | 'leader' | 'declining',
  priorMarketStates: MarketState[],
): DynamicBriefingResult {
  // 1. Build MarketState
  const state = buildMarketState(round, priorPlayerOutcomes, playerRole, priorMarketStates)

  // 2. Rebuild cooldown tracker from history (deterministic)
  const lastFired: Record<string, number> = {}
  for (const priorState of priorMarketStates) {
    // Reconstruct which events fired in each prior round
    // by re-evaluating triggers against prior states
    const priorRng = mulberry32(makeSeed(99, priorState.round, 777))
    const priorFired = selectEvents(priorState, lastFired, priorRng)
    for (const fe of priorFired) {
      lastFired[fe.event.id] = priorState.round
    }
  }

  // 3. Select events for this round
  const rng = mulberry32(makeSeed(99, round, 777))
  const firedEvents = selectEvents(state, lastFired, rng)

  // 4. Generate candidate observations from fired events
  const purchasedProducts = getPurchasedResearchProducts(priorPlayerOutcomes)
  const candidates: ScoredObservation[] = []

  for (const fe of firedEvents) {
    const event = fe.event

    // Condition observations
    for (const condText of event.conditions) {
      const maskedText = applySegmentMasking(condText, event.relatedSegments, researchedSegments)
      const scored = scoreObservation(
        maskedText,
        {
          category: 'condition',
          relatedSegments: event.relatedSegments,
          narrativeTag: event.narrativeTag,
          triggerStrength: fe.triggerStrength,
          eventCategory: event.category,
        },
        state,
        researchedSegments,
        purchasedProducts,
        state.narrativeMemory,
      )
      candidates.push(scored)
    }

    // Social trend observations
    for (const socialText of event.socialTrends) {
      const scored = scoreObservation(
        socialText,
        {
          category: 'social',
          relatedSegments: event.relatedSegments,
          narrativeTag: event.narrativeTag,
          triggerStrength: fe.triggerStrength,
          eventCategory: event.category,
        },
        state,
        researchedSegments,
        purchasedProducts,
        state.narrativeMemory,
      )
      candidates.push(scored)
    }
  }

  // 5. Generate competitor action observations
  const competitorDescriptions: { brand: string; action: string }[] = []
  for (const compId of COMPETITOR_IDS) {
    const logs = state.competitorActionLogs[compId] || []
    const roundAction = logs.find(a => a.round === round)
    if (roundAction) {
      competitorDescriptions.push(describeCompetitorAction(compId, roundAction))
    } else {
      // Competitor took no recorded action (shouldn't happen, but fallback)
      competitorDescriptions.push({
        brand: COMPETITOR_DISPLAY_NAMES[compId],
        action: 'maintained current market presence without notable changes',
      })
    }
  }

  // 6. Sort candidates by salience score
  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    // Deterministic tiebreaker: hash of text
    const hashA = simpleHash(a.text)
    const hashB = simpleHash(b.text)
    return hashB - hashA
  })

  // 7. Select top observations (4 conditions, 2 social trends)
  const surfacedConditions: string[] = []
  const surfacedSocial: string[] = []
  const hiddenObservations: string[] = []
  const allSalienceScores: { observation: string; score: number; factors: Record<string, number> }[] = []

  for (const obs of candidates) {
    allSalienceScores.push({ observation: obs.text, score: obs.score, factors: obs.factors })

    if (obs.category === 'condition' && surfacedConditions.length < 4) {
      surfacedConditions.push(obs.text)
    } else if (obs.category === 'social' && surfacedSocial.length < 2) {
      surfacedSocial.push(obs.text)
    } else {
      hiddenObservations.push(obs.text)
    }
  }

  // Ensure minimum content
  if (surfacedConditions.length < 2) {
    surfacedConditions.push(
      'Overall category volumes remained within normal seasonal ranges, with no notable acceleration or deceleration'
    )
  }
  if (surfacedSocial.length < 1) {
    surfacedSocial.push(
      'Consumer discussions about instant meal quality and value continued at steady levels across social platforms'
    )
  }

  // 8. Update narrative memory with fired event tags
  const firedTags = firedEvents.map(fe => ({
    tag: fe.event.narrativeTag,
    label: fe.event.narrativeLabel,
  }))
  const updatedNarrative = updateNarrativeMemory(state.narrativeMemory, firedTags, round)
  state.narrativeMemory = updatedNarrative // mutate for return

  // 9. Derive economic climate
  const economicClimate = deriveEconomicClimate(state)

  // 10. Generate headline and market memory text
  const topObs = candidates.length > 0 ? candidates[0] : null
  const headline = generateHeadline(economicClimate, topObs, updatedNarrative, state)
  const marketMemoryText = generateMarketMemoryText(updatedNarrative, round)

  // 11. Prepend market memory to conditions if present
  const finalConditions = marketMemoryText
    ? [marketMemoryText, ...surfacedConditions]
    : surfacedConditions

  // Limit to 4 conditions total (memory text counts as one)
  const trimmedConditions = finalConditions.slice(0, 4)

  // 12. Assemble briefing output
  const briefing: MarketBriefingOutput = {
    round,
    economicClimate,
    headline,
    conditions: trimmedConditions,
    competitorActions: competitorDescriptions,
    socialTrends: surfacedSocial,
  }

  // 13. Build history record for Stage 6/9/12
  const history: MarketStateHistory = {
    round,
    momentum: { ...state.momentum },
    narrativeMemory: [...updatedNarrative],
    competitivePatterns: [...state.competitivePatterns],
    surfacedObservations: [...trimmedConditions, ...surfacedSocial],
    hiddenObservations: [...hiddenObservations],
    salienceScores: allSalienceScores,
  }

  return { briefing, marketState: state, history }
}

// ============================================================================
// BACKWARD-COMPATIBLE WRAPPER
// ============================================================================

/**
 * Drop-in replacement for the old generateMarketBriefing(roundNumber).
 * When called with just a round number (no prior outcomes), falls back
 * to a "Do Nothing" scenario with default role.
 *
 * Used during transition period. Callers should migrate to
 * generateDynamicBriefing() with full context.
 */
export function generateMarketBriefingCompat(
  roundNumber: number,
  priorPlayerOutcomes: any[] = [],
  researchedSegments: Set<string> = new Set(),
  playerRole: 'startup' | 'leader' | 'declining' = 'startup',
  priorMarketStates: MarketState[] = [],
): MarketBriefingOutput {
  const { briefing } = generateDynamicBriefing(
    roundNumber,
    priorPlayerOutcomes,
    researchedSegments,
    playerRole,
    priorMarketStates,
  )
  return briefing
}

// ============================================================================
// UTILITIES
// ============================================================================

/** Simple deterministic string hash for tiebreaking. */
function simpleHash(str: string): number {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash // Convert to 32-bit integer
  }
  return hash
}

// Export for testing
export {
  scoreObservation,
  describeCompetitorAction,
  applySegmentMasking,
  generateHeadline,
  generateMarketMemoryText,
  getPurchasedResearchProducts,
  simpleHash,
}
