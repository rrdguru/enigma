import { getReactiveCompetitorPositions, computeCompetitorStates, getCompetitorActionLogs } from './competitor-ai'
import { generateMarketBriefingCompat } from './dynamic-briefing'
import { computeSegmentMomentum } from './category-events'
import { computeSegmentOwnership, computeDynamicSegmentGrowthModifier, type SegmentOwnershipRecord } from './segment-ownership'
import { getSegmentPositions } from './market-map'

// Deterministic simulation engine for Strategic Consequence Lab
// Models market dynamics based on participant decisions
// Core principles: customers differ, customers change, competitors react, resources limited

export interface DecisionInput {
  pricing: { priceLevel: number; discountIntensity: number; promotionalPricing: number }
  marketing: { digitalAds: number; influencerMarketing: number; retailerPromotions: number; sampling: number }
  distribution: { urbanRetail: number; ruralRetail: number; ecommerce: number; quickCommerce: number }
  product: { quality: number; packaging: number; innovation: number; flavorVariants: number }
  positioning: string | { primary: string; secondary?: string } | undefined | null
  research: { surveys: number; focusGroups: number; trendReports: number }
}

export interface ResearchReport {
  surveyFindings: string[] // consumer preference data from surveys
  focusGroupInsights: string[] // qualitative insights from focus groups
  trendIntelligence: string[] // market trend analysis
  dataQuality: 'none' | 'low' | 'moderate' | 'high' | 'premium' // overall research quality tier
  researchSpend: number // total research points spent
}

export interface SimulationOutcome {
  revenue: number
  marketShare: number
  profitability: number
  brandEquity: number
  customerRetention: number
  awareness: number
  distributionReach: number
  urbanPenetration: number
  ruralPenetration: number
  segmentShares: Record<string, number>
  perceptualPosition: { x: number; y: number } // x: affordable->premium, y: traditional->modern
  competitorPositions: { name: string; x: number; y: number }[]
  customerFeedback: string[]
  researchReport?: ResearchReport // Legacy (Stage 0/1); Stage 2+ uses purchasedReports
  purchasedReports?: any[] // Stage 2+: structured report cards from research-products.ts
  // Stage 6: Market evolution data threaded forward each round
  segmentOwnership?: Record<string, SegmentOwnershipRecord>
  segmentMomentum?: Record<string, number>  // stored so next round can use as priorMomentum
  // Stage 6.1 Part 4: Public sentiment memory — smoothed EWMA tracks how
  // consumer mood has evolved across rounds, not just the current snapshot
  sentimentMemory?: {
    positiveSmoothed: number    // EWMA of positive sentiment (0-100)
    negativeSmoothed: number    // EWMA of negative sentiment (0-100)
    dominantTheme: string       // 'health_wave' | 'value_anxiety' | 'digital_buzz' | 'premium_shift' | 'neutral'
    themeRoundsActive: number   // consecutive rounds this theme has dominated
  }
  // Stage 6.1 Part 6: Content repetition protection — tracks which feedback
  // categories fired this round so next round can rotate to different voices
  recentFeedbackKeys?: string[]
}

interface PreviousRound {
  decisions?: DecisionInput
  outcomes?: SimulationOutcome
}

function getInitialState(role: string) {
  const states: Record<string, any> = {
    // Coordinate convention: x = Traditional(0) -> Modern/Healthy(100), y = Affordable(0) -> Premium(100)
    // IMPORTANT: property names must match SimulationOutcome interface exactly
    startup: {
      awareness: 8, distributionReach: 12, brandEquity: 15, customerRetention: 20,
      marketShare: 2, revenue: 2000000, profitability: -15,
      urbanPenetration: 10, ruralPenetration: 3,
      perceptualX: 65, perceptualY: 35, // TazzMaggi: modern positioning, affordable pricing for traction
    },
    leader: {
      awareness: 78, distributionReach: 82, brandEquity: 75, customerRetention: 68,
      marketShare: 38, revenue: 45000000, profitability: 22,
      urbanPenetration: 75, ruralPenetration: 60,
      perceptualX: 40, perceptualY: 55, // MasalaPop: traditional-leaning mainstream, moderate premium
    },
    declining: {
      awareness: 55, distributionReach: 48, brandEquity: 40, customerRetention: 35,
      marketShare: 14, revenue: 16000000, profitability: 5,
      urbanPenetration: 40, ruralPenetration: 50,
      perceptualX: 30, perceptualY: 40, // DesiCrunch: traditional, eroding pricing power
    },
  }
  return states[role] || states.startup
}

const MARKET_EVENTS: Record<number, { economicMultiplier: number; healthTrend: number; digitalShift: number; priceElasticity: number }> = {
  1: { economicMultiplier: 1.0, healthTrend: 0.1, digitalShift: 0.15, priceElasticity: 1.0 },
  2: { economicMultiplier: 1.05, healthTrend: 0.2, digitalShift: 0.2, priceElasticity: 1.1 },
  3: { economicMultiplier: 1.0, healthTrend: 0.3, digitalShift: 0.25, priceElasticity: 1.0 },
  4: { economicMultiplier: 0.88, healthTrend: 0.35, digitalShift: 0.3, priceElasticity: 1.3 },
  5: { economicMultiplier: 1.02, healthTrend: 0.4, digitalShift: 0.35, priceElasticity: 1.1 },
  6: { economicMultiplier: 1.1, healthTrend: 0.45, digitalShift: 0.4, priceElasticity: 0.95 },
}

// Helper to extract positioning strings (handles string, {primary, secondary}, undefined, and null)
function getPositioning(p: string | { primary: string; secondary?: string } | undefined | null): { primary: string; secondary: string } {
  if (!p) return { primary: 'Trusted', secondary: '' } // Fallback to Trusted if missing
  if (typeof p === 'string') return { primary: p, secondary: '' }
  return { primary: p.primary || 'Trusted', secondary: p.secondary || '' }
}
function hasPositioning(p: string | { primary: string; secondary?: string } | undefined | null, target: string): boolean {
  const pos = getPositioning(p)
  return pos.primary === target || pos.secondary === target
}

// Sanitize all slider values to 0-100 range, replacing undefined/NaN with defaults
function sanitizeDecisions(d: DecisionInput): DecisionInput {
  const s = (v: any, def: number) => {
    const n = Number(v)
    if (isNaN(n) || n === null || n === undefined) return def
    return Math.max(0, Math.min(100, Math.round(n)))
  }
  return {
    pricing: {
      priceLevel: s(d.pricing?.priceLevel, 50),
      discountIntensity: s(d.pricing?.discountIntensity, 20),
      promotionalPricing: s(d.pricing?.promotionalPricing, 30),
    },
    marketing: {
      digitalAds: s(d.marketing?.digitalAds, 30),
      influencerMarketing: s(d.marketing?.influencerMarketing, 25),
      retailerPromotions: s(d.marketing?.retailerPromotions, 25),
      sampling: s(d.marketing?.sampling, 20),
    },
    distribution: {
      urbanRetail: s(d.distribution?.urbanRetail, 35),
      ruralRetail: s(d.distribution?.ruralRetail, 25),
      ecommerce: s(d.distribution?.ecommerce, 25),
      quickCommerce: s(d.distribution?.quickCommerce, 15),
    },
    product: {
      quality: s(d.product?.quality, 50),
      packaging: s(d.product?.packaging, 25),
      innovation: s(d.product?.innovation, 15),
      flavorVariants: s(d.product?.flavorVariants, 10),
    },
    positioning: d.positioning,
    research: {
      surveys: s(d.research?.surveys, 30),
      focusGroups: s(d.research?.focusGroups, 40),
      trendReports: s(d.research?.trendReports, 30),
    },
  }
}

// Safe number helper: ensures no NaN/Infinity ever reaches output
function safe(v: number, fallback = 0): number {
  if (isNaN(v) || !isFinite(v)) return fallback
  return v
}

export function calculateRoundOutcome(
  decisions: DecisionInput,
  role: string,
  roundNumber: number,
  previousRounds: PreviousRound[]
): SimulationOutcome {
  // CRITICAL: Sanitize all inputs to prevent NaN/broken calculations
  const d = sanitizeDecisions(decisions)

  const prev = previousRounds.length > 0
    ? previousRounds[previousRounds.length - 1]?.outcomes
    : null
  const base = prev || getInitialState(role)
  const market = MARKET_EVENTS[roundNumber] || MARKET_EVENTS[1]

  // === AWARENESS ===
  const mktTotal = (d.marketing.digitalAds + d.marketing.influencerMarketing + d.marketing.retailerPromotions + d.marketing.sampling)
  let awareness = safe(base.awareness, 8)
    + d.marketing.digitalAds * 0.18
    + d.marketing.influencerMarketing * 0.25
    + d.marketing.sampling * 0.12
    + d.marketing.retailerPromotions * 0.08
  // Decay if under-invested
  if (mktTotal < 100) awareness -= 3
  // Consistency bonus
  if (previousRounds.length > 0) {
    const prevMkt = previousRounds[previousRounds.length - 1]?.decisions?.marketing
    if (prevMkt) {
      const prevTotal = safe(prevMkt.digitalAds) + safe(prevMkt.influencerMarketing) + safe(prevMkt.retailerPromotions) + safe(prevMkt.sampling)
      const diff = Math.abs(mktTotal - prevTotal)
      if (diff < 40) awareness += 2 // consistency bonus
    }
  }
  awareness = clamp(safe(awareness, 8), 0, 100)

  // === DISTRIBUTION ===
  let distributionReach = safe(base.distributionReach, 12)
    + d.distribution.urbanRetail * 0.2
    + d.distribution.ruralRetail * 0.18
    + d.distribution.ecommerce * 0.12
    + d.distribution.quickCommerce * 0.1
  distributionReach = clamp(safe(distributionReach, 12), 0, 100)

  // === BRAND EQUITY ===
  // Sub-slider values typically range 0-45 (ceiling = allocation * 3).
  // Coefficients scaled so meaningful product investment drives visible growth.
  // With allocation=15 (ceiling=45), quality=20, pkg=10, innov=10:
  //   growth = 20*0.35 + 10*0.15 + 10*0.2 = 7+1.5+2 = 10.5 per round
  let brandEquity = safe(base.brandEquity, 15)
    + d.product.quality * 0.35
    + d.product.packaging * 0.15
    + d.product.innovation * 0.2
  // Consistency bonus: maintaining quality investment across rounds builds trust
  if (previousRounds.length > 0) {
    const prevQ = safe(previousRounds[previousRounds.length - 1]?.decisions?.product?.quality ?? 0)
    if (prevQ > 10 && d.product.quality > 10) {
      brandEquity += 2 // consistency reward
    }
  }
  // Coherence: premium positioning + low price = bad
  const coherencePenalty = getCoherencePenalty(d)
  brandEquity *= (1 - coherencePenalty)
  // Discount damage: heavy discounting erodes brand perception
  if (d.pricing.discountIntensity > 60) {
    brandEquity -= (d.pricing.discountIntensity - 60) * 0.25
  }
  // Second-order: persistent heavy discounting compounds brand damage
  if (previousRounds.length > 0 && safe(previousRounds[previousRounds.length - 1]?.decisions?.pricing?.discountIntensity ?? 0) > 60 && d.pricing.discountIntensity > 60) {
    brandEquity -= 8
  }
  // Quality-based erosion: low quality investment actively damages brand perception
  if (d.product.quality < 30) {
    brandEquity -= (30 - d.product.quality) * 0.2 // up to -6 for quality=0
  }
  // Neglect decay: zero product investment erodes equity further
  const productTotal = d.product.quality + d.product.packaging + d.product.innovation
  if (productTotal < 10) {
    brandEquity -= 4 // brand erodes without product attention
  }
  brandEquity = clamp(safe(brandEquity, 15), 0, 100)

  // === CUSTOMER RETENTION ===
  let customerRetention = safe(base.customerRetention, 20)
    + d.product.quality * 0.15
  // Quality consistency matters
  if (previousRounds.length > 0) {
    const prevQ = safe(previousRounds[previousRounds.length - 1]?.decisions?.product?.quality ?? 50, 50)
    const qualityDrop = prevQ - d.product.quality
    if (qualityDrop > 20) customerRetention -= qualityDrop * 0.3
  }
  // Stage 2: Research does NOT directly affect outcomes.
  // The causal chain is: Research -> Better Information -> Better Decisions -> Better Outcomes
  // Research spending is tracked but has zero mechanical effect on retention or any other metric.
  customerRetention = clamp(safe(customerRetention, 20), 0, 100)

  // === MARKET SHARE ===
  const shareDriver = (awareness * 0.25 + distributionReach * 0.25 + brandEquity * 0.3 + customerRetention * 0.2) / 100
  const baseShare = safe(base.marketShare, 2)
  let marketShare = Math.max(0.5, baseShare) * (0.7 + shareDriver * 0.6)
  // Price sensitivity
  if (d.pricing.priceLevel > 80) marketShare *= 0.92 // premium limits volume
  if (d.pricing.priceLevel < 40) marketShare *= 1.08 // cheap gains volume
  // Extreme discount penalty: >80% discount signals desperation, kills share
  if (d.pricing.discountIntensity > 80) {
    marketShare *= 0.85
  }
  marketShare = clamp(safe(marketShare, 1), 0.1, 60)

  // === REVENUE ===
  const baseMarketSize = 120000000 * market.economicMultiplier
  // Effective price considers discounts: high discount reduces effective price
  const effectivePrice = Math.max(5, d.pricing.priceLevel * (1 - d.pricing.discountIntensity * 0.005))
  let revenue = baseMarketSize * (marketShare / 100) * (effectivePrice / 70)
  revenue = Math.max(0, Math.round(safe(revenue, 100000)))

  // === COSTS & PROFITABILITY ===
  let totalCosts = 0
  totalCosts += mktTotal * 45000
  totalCosts += (d.distribution.urbanRetail + d.distribution.ruralRetail + d.distribution.ecommerce + d.distribution.quickCommerce) * 35000
  totalCosts += (d.product.quality + d.product.packaging + d.product.innovation + d.product.flavorVariants) * 30000
  const researchTotal = d.research.surveys + d.research.focusGroups + d.research.trendReports
  totalCosts += researchTotal * 25000
  totalCosts += d.pricing.discountIntensity * 20000 // discount cost
  totalCosts = safe(totalCosts, 1000000)
  const profitability = revenue > 0 ? safe(((revenue - totalCosts) / revenue) * 100, -100) : -100

  // === PENETRATION ===
  const urbanW = d.distribution.urbanRetail + d.distribution.ecommerce + d.distribution.quickCommerce
  const ruralW = d.distribution.ruralRetail
  const totalW = Math.max(urbanW + ruralW, 1)
  const urbanPenetration = clamp(safe(base.urbanPenetration, 10) + (urbanW / totalW) * distributionReach * 0.15, 0, 100)
  const ruralPenetration = clamp(safe(base.ruralPenetration, 3) + (ruralW / totalW) * distributionReach * 0.12, 0, 100)

  // === STAGE 6: SEGMENT MOMENTUM & DYNAMIC GROWTH ===
  // Use prior round's perceptual position (momentum reflects past state)
  const priorPlayerPos = {
    x: (prev as any)?.perceptualPosition?.x ?? (base as any).perceptualX ?? 50,
    y: (prev as any)?.perceptualPosition?.y ?? (base as any).perceptualY ?? 50,
  }
  const priorOutcomesForEngine = previousRounds.map(r => r.outcomes).filter(Boolean)
  const compStatesForMomentum = computeCompetitorStates(roundNumber, priorOutcomesForEngine)
  const compActionLogsForMomentum = getCompetitorActionLogs(roundNumber, priorOutcomesForEngine)
  // Stage 6.1 Part 1: priorSegMomentum declared BEFORE segPositions so it can
  // be passed to getSegmentPositions() to drive momentum-responsive perceptual drift.
  const priorSegMomentum: Record<string, number> = (prev as any)?.segmentMomentum ?? {}

  // Pass prior momentum so segment positions reflect evolving consumer perception
  const segPositions = getSegmentPositions(roundNumber, undefined, priorSegMomentum)

  // Compute current round's segment momentum (stored for next round)
  const segmentMomentum = computeSegmentMomentum(
    roundNumber, priorSegMomentum, priorPlayerPos,
    compStatesForMomentum, compActionLogsForMomentum, segPositions,
  )

  // Dynamic growth modifiers: prior momentum shapes how big each segment feels this round
  const dynamicGrowthMods: Record<string, number> = {}
  for (const seg of segPositions) {
    dynamicGrowthMods[seg.key] = computeDynamicSegmentGrowthModifier(
      seg.key, roundNumber, priorSegMomentum, compStatesForMomentum,
    )
  }

  // === SEGMENT SHARES (with dynamic growth modifiers) ===
  const segmentShares = calculateSegmentShares(d, awareness, distributionReach, brandEquity, roundNumber, market, dynamicGrowthMods)

  // === PERCEPTUAL MAP ===
  const perceptualPosition = calculatePerceptualPosition(d, base, roundNumber)
  const competitorPositions = getCompetitorPositions(roundNumber, previousRounds)

  // === STAGE 6: SEGMENT OWNERSHIP ===
  const priorOwnership = (prev as any)?.segmentOwnership as Record<string, SegmentOwnershipRecord> | undefined
  const segmentOwnership = computeSegmentOwnership(
    segmentShares, compStatesForMomentum, segPositions, priorOwnership,
  )

  // === CUSTOMER FEEDBACK (Stage 6.1 Part 6: pass prior keys for repetition protection) ===
  const priorFeedbackKeys = (prev as any)?.recentFeedbackKeys as string[] | undefined
  const customerFeedback = generateFeedback(d, brandEquity, customerRetention, roundNumber, role, previousRounds, segmentMomentum, priorFeedbackKeys)

  // === STAGE 6.1 PART 4: SENTIMENT MEMORY ===
  // EWMA of positive/negative sentiment reveals how consumer mood has evolved,
  // not just the current-round snapshot. Research products that use SocialListening
  // can thread this forward to produce narratively consistent sentiment signals.
  const prevSentiment = (prev as any)?.sentimentMemory
  const rawPositive = Math.min(75, 30 + marketShare * 0.8 + awareness * 0.2)
  const rawNegative = Math.max(8, 35 - marketShare * 0.5 - brandEquity * 0.1)
  const positiveSmoothed = prevSentiment
    ? Math.round(prevSentiment.positiveSmoothed * 0.5 + rawPositive * 0.5)
    : Math.round(rawPositive)
  const negativeSmoothed = prevSentiment
    ? Math.round(prevSentiment.negativeSmoothed * 0.5 + rawNegative * 0.5)
    : Math.round(rawNegative)
  const dominantTheme = (segmentMomentum['healthConscious'] ?? 0) > 1.5 ? 'health_wave'
    : (segmentMomentum['budgetFamilies'] ?? 0) < -1.5 ? 'value_anxiety'
    : (segmentMomentum['urbanYouth'] ?? 0) > 1.5 ? 'digital_buzz'
    : (segmentMomentum['premiumFoodies'] ?? 0) > 1 ? 'premium_shift'
    : 'neutral'
  const prevTheme = prevSentiment?.dominantTheme ?? 'neutral'
  const themeRoundsActive = dominantTheme === prevTheme
    ? (prevSentiment?.themeRoundsActive ?? 0) + 1
    : 1
  const sentimentMemory = { positiveSmoothed, negativeSmoothed, dominantTheme, themeRoundsActive }

  // === STAGE 6.1 PART 6: FEEDBACK KEY TRACKING ===
  // Tracks which feedback categories fired this round so next round can rotate voices
  const recentFeedbackKeys = computeFeedbackKeys(d, roundNumber, role, segmentMomentum)

  // FINAL SAFETY: ensure every number is safe before returning
  return {
    revenue: safe(revenue, 0),
    marketShare: safe(Math.round(marketShare * 10) / 10, 0.1),
    profitability: safe(Math.round(profitability * 10) / 10, -100),
    brandEquity: safe(Math.round(brandEquity * 10) / 10, 0),
    customerRetention: safe(Math.round(customerRetention * 10) / 10, 0),
    awareness: safe(Math.round(awareness * 10) / 10, 0),
    distributionReach: safe(Math.round(distributionReach * 10) / 10, 0),
    urbanPenetration: safe(Math.round(urbanPenetration * 10) / 10, 0),
    ruralPenetration: safe(Math.round(ruralPenetration * 10) / 10, 0),
    segmentShares,
    perceptualPosition,
    competitorPositions,
    customerFeedback,
    // researchReport removed in Stage 2 -- reports generated by lib/research-products.ts
    // and attached to outcomes in API routes based on purchased products
    segmentOwnership,
    segmentMomentum,
    sentimentMemory,
    recentFeedbackKeys,
  }
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}

function getCoherencePenalty(d: DecisionInput): number {
  let penalty = 0
  if (hasPositioning(d.positioning, 'Premium') && d.pricing.priceLevel < 70) penalty += 0.08
  if (hasPositioning(d.positioning, 'Premium') && d.pricing.discountIntensity > 50) penalty += 0.1
  if (hasPositioning(d.positioning, 'Affordable') && d.pricing.priceLevel > 80) penalty += 0.06
  if (hasPositioning(d.positioning, 'Healthy') && d.product.quality < 40) penalty += 0.07
  if (hasPositioning(d.positioning, 'Trendy') && d.marketing.influencerMarketing < 20) penalty += 0.05
  return penalty
}

function calculateSegmentShares(d: DecisionInput, awareness: number, dist: number, equity: number, round: number, market: any, dynamicGrowthMods?: Record<string, number>): Record<string, number> {
  const healthShift = market.healthTrend
  const digitalShift = market.digitalShift

  // Dynamic growth modifiers from segment momentum (Stage 6). Bounded to ±3.
  const mod = (key: string) => Math.max(-3, Math.min(3, dynamicGrowthMods?.[key] ?? 0))

  let budgetFamilies = 15 + mod('budgetFamilies') + (d.pricing.priceLevel < 50 ? 8 : -3) + (d.pricing.discountIntensity > 50 ? 5 : 0)
  let urbanStudents = 10 + mod('urbanYouth') + (d.distribution.quickCommerce * 0.15) + (d.marketing.digitalAds * 0.1) * (1 + digitalShift)
  let healthSeekers = 8 + mod('healthConscious') + (hasPositioning(d.positioning, 'Healthy') ? 10 : 0) + (d.product.quality * 0.1) * (1 + healthShift)
  let ruralLoyalists = 12 + mod('ruralLoyalists') + (d.distribution.ruralRetail * 0.2) + (equity > 60 ? 5 : 0)
  let youngProfessionals = 10 + mod('premiumFoodies') + (hasPositioning(d.positioning, 'Premium') || hasPositioning(d.positioning, 'Trendy') ? 8 : 0) + (d.marketing.influencerMarketing * 0.1)

  const total = budgetFamilies + urbanStudents + healthSeekers + ruralLoyalists + youngProfessionals || 1
  const scale = (awareness / 100) * (dist / 100) * 100

  // Canonical camelCase keys — single source of truth for segment identity
  // Display names come from SEGMENT_KEY_TO_NAME in lib/market-map.ts
  return {
    budgetFamilies: Math.round((budgetFamilies / total) * scale * 10) / 10,
    urbanYouth: Math.round((urbanStudents / total) * scale * 10) / 10,
    healthConscious: Math.round((healthSeekers / total) * scale * 10) / 10,
    ruralLoyalists: Math.round((ruralLoyalists / total) * scale * 10) / 10,
    premiumFoodies: Math.round((youngProfessionals / total) * scale * 10) / 10,
  }
}

function calculatePerceptualPosition(d: DecisionInput, base: any, round: number) {
  // Coordinate convention (matching visual labels and COMPETITOR_TRAJECTORIES):
  //   x: Traditional(0) -> Modern/Healthy(100)  (left -> right on map)
  //   y: Affordable(0) -> Premium(100)           (bottom -> top on map)
  let x = base.perceptualX ?? 50  // modernity dimension
  let y = base.perceptualY ?? 50  // price/premium dimension

  // Product, innovation, and health positioning drive x (modernity axis)
  if (hasPositioning(d.positioning, 'Healthy')) x = x * 0.7 + 85 * 0.3
  if (hasPositioning(d.positioning, 'Trendy')) x = x * 0.7 + 75 * 0.3
  if (hasPositioning(d.positioning, 'Trusted')) x = x * 0.8 + 35 * 0.2
  x += d.product.innovation * 0.1
  x += d.product.packaging * 0.05

  // Pricing drives y (price/premium axis)
  y = y * 0.6 + d.pricing.priceLevel * 0.4
  if (hasPositioning(d.positioning, 'Premium')) y = y * 0.8 + 80 * 0.2
  if (hasPositioning(d.positioning, 'Affordable')) y = y * 0.8 + 25 * 0.2

  return { x: clamp(Math.round(x), 5, 95), y: clamp(Math.round(y), 5, 95) }
}

// Stage 4: Reactive competitor system (replaces static COMPETITOR_TRAJECTORIES)
// import moved to top of file

function getCompetitorPositions(round: number, previousRounds: PreviousRound[] = []) {
  // Extract prior player outcomes for the reactive competitor engine.
  // Competitors observe market outcomes, NOT decisions.
  const priorOutcomes = previousRounds
    .map(r => r.outcomes)
    .filter(Boolean)
  return getReactiveCompetitorPositions(round, priorOutcomes)
}

// ============================================================================
// STAGE 6.1 PART 6: FEEDBACK KEY COMPUTATION (repetition protection)
// ============================================================================
// Tracks which feedback categories fired this round so the next round can
// rotate to different voice archetypes. Deterministic — no Math.random.

function computeFeedbackKeys(d: DecisionInput, round: number, role: string, segMom?: Record<string, number>): string[] {
  const keys: string[] = []
  const adTotal = (d.marketing?.digitalAds ?? 0) + (d.marketing?.influencerMarketing ?? 0)
  if (adTotal > 70) keys.push('awareness_high')
  else if (adTotal < 20) keys.push('awareness_low')
  if ((d.product?.quality ?? 50) > 55) keys.push('quality_high')
  else if ((d.product?.quality ?? 50) < 30) keys.push('quality_low')
  if ((d.pricing?.priceLevel ?? 50) > 70) keys.push('price_premium')
  else if ((d.pricing?.priceLevel ?? 50) < 30) keys.push('price_budget')
  if (role === 'startup') keys.push(round <= 2 ? 'startup_early' : 'startup_late')
  else if (role === 'leader') keys.push('leader')
  else if (role === 'declining') keys.push('declining')
  const healthMom = segMom?.['healthConscious'] ?? 0
  if (healthMom > 1.5) keys.push('health_wave')
  const budgetMom = segMom?.['budgetFamilies'] ?? 0
  if (budgetMom < -1) keys.push('value_anxiety')
  const urbanMom = segMom?.['urbanYouth'] ?? 0
  if (urbanMom > 1.5) keys.push('digital_surge')
  const premiumMom = segMom?.['premiumFoodies'] ?? 0
  if (premiumMom > 1) keys.push('premium_surge')
  return keys
}

function generateFeedback(d: DecisionInput, equity: number, retention: number, round: number, role: string, prevRounds: PreviousRound[], segMomentum?: Record<string, number>, priorFeedbackKeys?: string[]): string[] {
  const fb: string[] = []
  // Stage 6.1 Part 6: Compound variety index prevents the same voice pool from
  // appearing in consecutive rounds. Factors in role + prior quality tier.
  const prevQ = prevRounds.length > 0 ? Math.floor((prevRounds[prevRounds.length-1]?.decisions?.product?.quality ?? 50) / 20) : 0
  const variety = (round * 7 + (role === 'startup' ? 1 : role === 'leader' ? 2 : 3) + prevQ) % 3

  // --- BRAND EQUITY VOICES ---
  if (equity > 70) {
    const opts = [
      '"I trust this brand. It feels consistent and reliable."',
      '"My family has switched over completely. We do not even look at other brands anymore."',
      '"When friends ask what noodles to buy, I always say this one without thinking twice."',
    ]
    fb.push(opts[variety])
  } else if (equity > 50) {
    const opts = [
      '"Good brand. I buy it often, but I would switch if something better came along."',
      '"It is becoming one of my regular buys. Not quite a favorite yet."',
      '"I have noticed this brand improving. Starting to feel more dependable."',
    ]
    fb.push(opts[variety])
  } else if (equity < 25) {
    const opts = [
      '"Not sure what this brand stands for. It feels generic."',
      '"I saw it on the shelf but nothing about it made me want to pick it up."',
      '"Honestly, I keep forgetting the name. It does not leave an impression."',
    ]
    fb.push(opts[variety])
  } else if (equity < 35) {
    fb.push('"It is okay, but I could not tell you what makes it different from the others."')
  }

  // --- RETENTION VOICES ---
  if (retention > 65) {
    const opts = [
      '"I keep buying it because the quality never disappoints."',
      '"My kids specifically ask for this brand by name now."',
      '"I have tried others but I always come back to this one."',
    ]
    fb.push(opts[variety])
  } else if (retention < 30) {
    const opts = [
      '"Quality keeps changing. I might try something else next time."',
      '"Bought it twice. First time was good. Second time, not so much."',
      '"I used to buy it but lately it just does not taste the same."',
    ]
    fb.push(opts[variety])
  }

  // --- POSITIONING ALIGNMENT VOICES ---
  if (d.pricing.discountIntensity > 70) {
    const opts = [
      '"Always on discount. Is the original price even real?"',
      '"I only pick it up when it is on offer. At full price, no chance."',
    ]
    fb.push(opts[round % 2])
  }
  if (hasPositioning(d.positioning, 'Premium') && d.pricing.priceLevel < 60) {
    fb.push('"Says premium on the pack, but the price says otherwise. Confusing."')
  }
  if (hasPositioning(d.positioning, 'Healthy') && d.product.quality < 40) {
    fb.push('"Claims to be healthy but the ingredients list tells a different story."')
  }
  if (hasPositioning(d.positioning, 'Healthy') && d.product.quality >= 40) {
    fb.push('"I appreciate that they are trying to make a healthier option. My nutritionist noticed it too."')
  }
  if (hasPositioning(d.positioning, 'Trendy') && d.marketing.influencerMarketing < 20) {
    fb.push('"Trying to look trendy but I never see it anywhere online."')
  }
  if (hasPositioning(d.positioning, 'Trendy') && d.marketing.influencerMarketing >= 40) {
    fb.push('"I keep seeing this brand in my feed. My friends are talking about it too."')
  }
  if (hasPositioning(d.positioning, 'Trusted') && equity > 45) {
    fb.push('"There is something reassuring about this brand. You know what you are getting."')
  }
  if (hasPositioning(d.positioning, 'Value') && d.pricing.priceLevel < 40) {
    fb.push('"Best value for money in the aisle. You get a lot for what you pay."')
  }

  // --- CHANNEL/DISTRIBUTION VOICES ---
  if (d.distribution.quickCommerce > 60) {
    const opts = [
      '"Love that I can get it delivered in 15 minutes."',
      '"Ordered it on Blinkit at midnight. That is the kind of convenience I need."',
    ]
    fb.push(opts[round % 2])
  }
  if (d.distribution.ruralRetail > 60) {
    const opts = [
      '"Finally available at my local shop. Word is spreading in the village."',
      '"The shopkeeper started keeping it after people asked. Now it sells well."',
    ]
    fb.push(opts[round % 2])
  }
  if (d.distribution.ecommerce > 50) {
    fb.push('"Found it on Amazon with good reviews. The subscribe option is convenient."')
  }
  if (d.distribution.urbanRetail > 60 && d.distribution.ruralRetail < 20) {
    fb.push('"Only available in big city stores. My relatives in smaller towns cannot find it."')
  }

  // --- PRODUCT VOICES ---
  if (d.product.innovation > 60) {
    const opts = [
      '"The new flavors are interesting. I want to try them all."',
      '"Finally someone is doing something different with instant noodles. Not just the same masala."',
    ]
    fb.push(opts[round % 2])
  }
  if (d.product.packaging > 60) {
    const opts = [
      '"The packaging looks fresh and modern. Stands out on the shelf."',
      '"I actually kept the box because the design looked nice. It photographs well."',
    ]
    fb.push(opts[round % 2])
  }
  if (d.product.quality > 60 && d.product.innovation < 15) {
    fb.push('"Quality is great but the menu has not changed in forever. Getting a bit bored."')
  }

  // --- MARKETING VOICES ---
  if (d.marketing.sampling > 50) {
    fb.push('"I tried a free sample at the mall and honestly it was better than I expected. I bought a pack right after."')
  }
  if (d.marketing.digitalAds > 60 && d.marketing.influencerMarketing < 15) {
    fb.push('"I see the ads everywhere but nobody I follow talks about it. Feels like a corporate push."')
  }

  // --- DELAYED CONSEQUENCE VOICES ---
  if (prevRounds.length >= 2) {
    const twoAgo = prevRounds[prevRounds.length - 2]?.decisions
    if (twoAgo && twoAgo.pricing.discountIntensity > 60 && d.pricing.discountIntensity > 60) {
      fb.push('"They have been discounting for months now. I only buy when it is on sale."')
    }
    // Quality improvement recognition
    const prevQ = prevRounds[prevRounds.length - 1]?.decisions?.product?.quality ?? 0
    if (d.product.quality > prevQ + 20) {
      fb.push('"Wait, did they change the recipe? This tastes noticeably better than last time."')
    }
  }

  if (round >= 4 && d.product.quality < 40) {
    const opts = [
      '"Used to be good but quality has really dropped lately."',
      '"The product has changed. And not for the better."',
      '"My kids are noticing too. The taste is off these days."',
    ]
    fb.push(opts[variety])
  }

  // --- MARKET CONDITION VOICES ---
  if (round === 4) {
    const opts = [
      '"With prices going up everywhere, I am being more careful about what I buy. Value matters more now."',
      '"Everyone is cutting back. A brand that holds its quality through this will earn real loyalty."',
      '"Times are tight. I check the price label before anything else now."',
    ]
    fb.push(opts[variety])
  }
  if (round >= 5 && equity > 55) {
    const opts = [
      '"In tough times, I stick to brands I know. This one has earned my loyalty."',
      '"I tried switching but came back. Some brands just feel right."',
      '"After everything this year, I am not experimenting with new brands. This one stays."',
    ]
    fb.push(opts[variety])
  }

  // --- STAGE 6: MARKET EVOLUTION VOICES (from segment momentum) ---
  if (segMomentum) {
    const healthMom = segMomentum['healthConscious'] ?? 0
    const budgetMom = segMomentum['budgetFamilies'] ?? 0
    const urbanMom = segMomentum['urbanYouth'] ?? 0
    const premiumMom = segMomentum['premiumFoodies'] ?? 0

    if (healthMom > 1.5 && !hasPositioning(d.positioning, 'Healthy')) {
      const opts = [
        '"Health is everywhere right now. Even my family is reading ingredient labels. Does this brand have a healthier option?"',
        '"My friend group is all into clean-label foods suddenly. This category is catching up slowly."',
        '"I keep hearing about healthier noodles. Not sure this brand is part of that conversation yet."',
      ]
      fb.push(opts[variety])
    } else if (healthMom > 1.5 && hasPositioning(d.positioning, 'Healthy')) {
      const opts = [
        '"Right time to be talking health. The whole category is moving that direction and this brand seems ahead of it."',
        '"There is real energy around healthy eating right now. Good to see this brand in that space."',
        '"My health-conscious friends have noticed this brand. The momentum is real."',
      ]
      fb.push(opts[variety])
    }

    if (budgetMom < -1 && d.pricing.priceLevel > 60) {
      fb.push('"Families are really watching their budgets right now. Premium pricing is a tougher sell than usual."')
    }

    if (urbanMom > 1.5 && d.distribution.quickCommerce > 50) {
      const opts = [
        '"The delivery app culture is exploding. This brand shows up when I need it."',
        '"I discovered this on a delivery app actually. Never bought it in a store before."',
      ]
      fb.push(opts[round % 2])
    }

    if (premiumMom > 1 && (hasPositioning(d.positioning, 'Premium') || hasPositioning(d.positioning, 'Trendy'))) {
      fb.push('"People are willing to pay more for the right experience. This brand is starting to feel like one of those."')
    }
  }

  if (fb.length === 0) {
    const defaults = [
      '"It is fine. Does what it says. Nothing remarkable though."',
      '"Saw it, bought it, ate it. That is about all I can say."',
      '"It exists. Nothing wrong with it, nothing exciting either."',
      '"Average. Not bad enough to stop buying, not good enough to recommend."',
      '"Middle of the road. Gets the job done."',
    ]
    fb.push(defaults[variety])
  }

  return fb.slice(0, 5)
}

// ==============================
// RESEARCH REPORT GENERATION
// ==============================
// LEGACY: Research report function removed in Stage 2.
// Research is now handled by the market intelligence system (research-products.ts).
// This function is kept commented out for reference.

/* function generateResearchReport(
  d: DecisionInput,
  roundNumber: number,
  role: string,
  outcomes: { marketShare: number; brandEquity: number; awareness: number; profitability: number; customerRetention: number; segmentShares: Record<string, number> },
  previousRounds: PreviousRound[]
): ResearchReport {
  const surveys = d.research.surveys
  const focusGroups = d.research.focusGroups
  const trendReports = d.research.trendReports
  const totalSpend = surveys + focusGroups + trendReports

  // Quality tier
  let dataQuality: ResearchReport['dataQuality'] = 'none'
  if (totalSpend >= 200) dataQuality = 'premium'
  else if (totalSpend >= 120) dataQuality = 'high'
  else if (totalSpend >= 60) dataQuality = 'moderate'
  else if (totalSpend > 0) dataQuality = 'low'

  if (dataQuality === 'none') {
    return { surveyFindings: [], focusGroupInsights: [], trendIntelligence: [], dataQuality: 'none', researchSpend: 0 }
  }

  const event = MARKET_EVENTS[roundNumber] || MARKET_EVENTS[1]
  const surveyFindings: string[] = []
  const focusGroupInsights: string[] = []
  const trendIntelligence: string[] = []

  // === SURVEY FINDINGS (quantitative data, scales with surveys spend) ===
  if (surveys >= 10) {
    // Basic: always show top segment
    const topSegment = Object.entries(outcomes.segmentShares).sort((a, b) => b[1] - a[1])[0]
    const weakSegment = Object.entries(outcomes.segmentShares).sort((a, b) => a[1] - b[1])[0]
    if (topSegment) surveyFindings.push(`Your strongest segment is ${topSegment[0]} (${topSegment[1].toFixed(1)}% share). ${surveys >= 40 ? 'This group shows highest repeat purchase intent.' : ''}`)
    if (weakSegment && surveys >= 25) surveyFindings.push(`Weakest penetration: ${weakSegment[0]} (${weakSegment[1].toFixed(1)}%). ${surveys >= 50 ? 'Survey data suggests they find your current pricing or positioning misaligned with their needs.' : ''}`)
  }
  if (surveys >= 30) {
    // Price sensitivity data
    const pricePerception = d.pricing.priceLevel > 70 ? 'overpriced for current quality perception' :
      d.pricing.priceLevel < 30 ? 'seen as cheap, some consumers question quality' : 'within acceptable range for most segments'
    surveyFindings.push(`Price perception study: Your product is ${pricePerception}. ${surveys >= 60 ? `Willingness-to-pay peaks at Rs ${Math.round(d.pricing.priceLevel * 0.6 + 15)} for your current quality level.` : ''}`)
  }
  if (surveys >= 50) {
    surveyFindings.push(`Brand awareness tracking: ${outcomes.awareness.toFixed(0)}% unaided recall. ${outcomes.awareness > 40 ? 'Above category median.' : 'Below category median. Marketing reach needs expansion.'}`)
    if (d.pricing.discountIntensity > 40) {
      surveyFindings.push(`Discount dependency alert: ${Math.round(d.pricing.discountIntensity * 0.8)}% of your recent buyers cite "discount" as primary purchase reason. Regular price buyers declining.`)
    }
  }
  if (surveys >= 70) {
    surveyFindings.push(`Net Promoter Score estimate: ${outcomes.brandEquity > 55 ? 'Positive (+' + Math.round(outcomes.brandEquity * 0.4) + ')' : outcomes.brandEquity > 35 ? 'Neutral' : 'Negative (-' + Math.round((50 - outcomes.brandEquity) * 0.3) + ')'}.  ${outcomes.customerRetention > 60 ? 'High correlation with retention.' : 'Low NPS correlates with churn risk.'}`)
  }

  // === FOCUS GROUP INSIGHTS (qualitative, scales with focusGroups spend) ===
  if (focusGroups >= 10) {
    const positioning = typeof d.positioning === 'string' ? d.positioning : (d.positioning as any)?.primary || 'Trusted'
    focusGroupInsights.push(`Consumers ${outcomes.brandEquity > 50 ? 'recognize' : 'struggle to identify'} your "${positioning}" positioning. ${focusGroups >= 40 ? (outcomes.brandEquity > 50 ? 'Key association: "I know what this brand is about."' : 'Common response: "It feels like it is trying to be too many things."') : ''}`)
  }
  if (focusGroups >= 25) {
    if (d.product.quality > 60) focusGroupInsights.push(`"The quality improvement is noticeable. ${focusGroups >= 50 ? 'Participants compared texture and taste favorably against NoodleKing. One said: I can taste the difference, and I would pay more for this.' : ''}"`) 
    else if (d.product.quality < 30) focusGroupInsights.push(`"Quality perception is low. ${focusGroups >= 50 ? 'Focus group participants described the product as bland and cheap-tasting. One mother said: I would not feed this to my children regularly.' : ''}"`) 
    else focusGroupInsights.push(`"Quality is acceptable but not a differentiator. ${focusGroups >= 50 ? 'Participants said: It is fine, nothing wrong, but nothing special either. Nobody had a strong emotional reaction.' : ''}"`) 
  }
  if (focusGroups >= 40) {
    // Competitive intelligence from focus groups
    const competitors = ['NoodleKing', 'ZapBites', 'DeshiMeal']
    const compIndex = roundNumber % 3
    const compName = competitors[compIndex]
    const compInsights: Record<string, string[]> = {
      NoodleKing: [
        'Participants see NoodleKing as "safe but boring." Opportunity for brands that feel fresh.',
        'NoodleKing\'s masala variant is their strongest SKU. Participants said it is the benchmark flavor.',
      ],
      ZapBites: [
        'ZapBites is gaining with gym-goers. Participants said "it feels like a brand that gets me."',
        'ZapBites\'s influencer strategy is creating FOMO. Non-buyers feel left out of a community.',
      ],
      DeshiMeal: [
        'DeshiMeal dominates on price in rural areas. Shopkeepers actively recommend it.',
        'DeshiMeal\'s quality perception is low but "good enough." Price wins over quality here.',
      ],
    }
    focusGroupInsights.push(`Competitive voice (${compName}): ${compInsights[compName][roundNumber > 3 ? 1 : 0]}`)
  }
  if (focusGroups >= 60) {
    // Unmet need discovery
    const unmetNeeds = [
      'Multiple participants mentioned wanting a "guilt-free indulgence" option: tasty but with protein/fiber. Nobody in the market owns this space yet.',
      'Working mothers want a 2-minute meal they can feel good about serving. Current "healthy" options taste bad; current "tasty" options feel unhealthy.',
      'College students want variety packs (mixed flavors) for hostel life. Nobody offers this in a convenient format.',
      'Rural shopkeepers say customers ask for brands "their children saw on YouTube." Digital marketing reaches rural buying decisions indirectly.',
      'Young professionals want "Instagram-worthy" packaging. They literally photograph their meals. Current instant noodle packaging looks dated.',
      'Participants over 35 expressed growing distrust of artificial ingredients. They read ingredient lists more carefully than younger consumers.',
    ]
    focusGroupInsights.push(`Unmet need discovered: ${unmetNeeds[(roundNumber + (d.product.quality % 3)) % unmetNeeds.length]}`)
  }

  // === TREND INTELLIGENCE (strategic, scales with trendReports spend) ===
  if (trendReports >= 10) {
    trendIntelligence.push(`Economic outlook: ${event.economicMultiplier >= 1.0 ? 'Stable to growing' : event.economicMultiplier >= 0.85 ? 'Moderate slowdown' : 'Significant contraction'}. ${trendReports >= 30 ? `Consumer price sensitivity index: ${event.priceElasticity > 1.1 ? 'HIGH (consumers very price-conscious)' : event.priceElasticity < 0.9 ? 'LOW (consumers willing to spend)' : 'MODERATE'}.` : ''}`)
  }
  if (trendReports >= 25) {
    trendIntelligence.push(`Health trend intensity: ${event.healthTrend > 0.2 ? 'Accelerating' : 'Moderate'}. ${trendReports >= 50 ? 'Health-positioned products growing 2x category average. Clean-label claims driving trial among urban 25-35 year olds.' : ''}`)
  }
  if (trendReports >= 35) {
    trendIntelligence.push(`Digital shift index: ${(event.digitalShift * 100).toFixed(0)}% of category discovery now happens online. ${trendReports >= 60 ? 'Quick commerce growing at 40% YoY. Brands not on Blinkit/Zepto are invisible to urban under-30 consumers.' : ''}`)
  }
  if (trendReports >= 50) {
    const competitorMoves = [
      'Intelligence: NoodleKing is testing a premium sub-brand at Rs 45. Launch expected next round.',
      'Intelligence: ZapBites has secured exclusive partnerships with 3 major gym chains for in-venue sampling.',
      'Intelligence: DeshiMeal is expanding into quick commerce for the first time, targeting budget-conscious urban students.',
      'Intelligence: A new Japanese-backed brand is preparing to enter the market with freeze-dried technology. ETA: 2 rounds.',
      'Intelligence: Category growth is shifting from urban to tier-2 cities. First-mover advantage available in semi-urban distribution.',
      'Intelligence: Government considering mandatory nutrition labeling reforms. Brands with clean ingredient lists will benefit.',
    ]
    trendIntelligence.push(competitorMoves[(roundNumber - 1) % competitorMoves.length])
  }
  if (trendReports >= 70) {
    // Predictive data
    const nextRoundHint = roundNumber < 6 ? (
      roundNumber === 3 ? 'Forecast: Next round brings a significant market disruption. Brands with strong equity and reserves will weather it better.' :
      roundNumber === 5 ? 'Forecast: Final round favors brands that have built consistent positioning. Last-minute pivots will be penalized by consumer confusion.' :
      `Forecast: Category expected to grow ${(event.economicMultiplier * 8).toFixed(0)}% next period. ${event.healthTrend > 0.15 ? 'Health segment will outpace others.' : 'Value segment remains largest.'}`
    ) : 'End of simulation period. No further forecasts available.'
    trendIntelligence.push(nextRoundHint)
  }

  return {
    surveyFindings,
    focusGroupInsights,
    trendIntelligence,
    dataQuality,
    researchSpend: totalSpend,
  }
} */

// Market briefing generation
// Stage 5: Dynamic state-derived briefings replace static lookup table.
// The old static briefings have been fully replaced by the dynamic system
// in lib/dynamic-briefing.ts and lib/category-events.ts.
//
// This function is kept as a backward-compatible wrapper.
// New callers should use generateDynamicBriefing() or generateMarketBriefingCompat()
// from lib/dynamic-briefing.ts with full context (prior outcomes, research, role).

export function generateMarketBriefing(
  roundNumber: number,
  priorPlayerOutcomes: any[] = [],
  researchedSegments: Set<string> = new Set(),
  playerRole: 'startup' | 'leader' | 'declining' = 'startup',
) {
  return generateMarketBriefingCompat(
    roundNumber,
    priorPlayerOutcomes,
    researchedSegments,
    playerRole,
  )
}
