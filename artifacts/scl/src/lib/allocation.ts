// ==============================
// STAGE 1: Strategic Intent + Constrained Resource Allocation
// ==============================
// Flow: Strategic Intent -> Resource Allocation -> Tactical Decisions -> Review
// Engine (simulation-engine.ts) is UNCHANGED. This layer transforms
// allocation + sub-sliders into the existing DecisionInput shape.

import type { DecisionInput } from './simulation-engine'
import type { ResearchOrder } from './research-products'

// ==============================
// TYPES
// ==============================

export const ALLOCATION_CATEGORIES = ['marketing', 'distribution', 'product', 'pricingTactics', 'research'] as const
export type AllocationCategory = typeof ALLOCATION_CATEGORIES[number]

export interface StrategicIntent {
  primary: string
  secondary?: string
}

export interface ResourceAllocation {
  marketing: number
  distribution: number
  product: number
  pricingTactics: number
  research: number
}

export interface SubMixes {
  marketing: { digitalAds: number; influencerMarketing: number; retailerPromotions: number; sampling: number }
  distribution: { urbanRetail: number; ruralRetail: number; ecommerce: number; quickCommerce: number }
  product: { quality: number; packaging: number; innovation: number; flavorVariants: number }
  pricingTactics: { discountIntensity: number; promotionalPricing: number }
  research: { surveys: number; focusGroups: number; trendReports: number }
}

/** New shape stored in Round.decisions JSON (backward-compatible with old flat DecisionInput) */
export interface RoundDecisionsV2 {
  version: 2
  strategicIntent: StrategicIntent
  allocation: ResourceAllocation & { poolSize: number }
  decisions: DecisionInput  // the engine-compatible shape
  strategicPriority?: string  // declining brand's designated priority category
  confidence?: number  // 1-5 scale, no engine impact
  unusedCapacity?: Record<string, number>  // per-category unused slider points
  researchOrders?: ResearchOrder[]  // Stage 2: purchased research products
  researchTimings?: {  // Stage 2: time tracking for research data layer
    marketplaceBrowseMs?: number  // time spent browsing available reports
    reportViewEvents?: { productId: string; expandedAt: number; collapsedAt: number; duration: number }[]
  }
}

// ==============================
// CONSTANTS
// ==============================

export const STRATEGIC_INTENTS = [
  { id: 'build_awareness', label: 'Build Awareness', desc: 'People do not know we exist yet', emoji: '\uD83D\uDCE2' },
  { id: 'defend_share', label: 'Defend Market Share', desc: 'Protect what we have from competitors', emoji: '\uD83D\uDEE1\uFE0F' },
  { id: 'improve_profitability', label: 'Improve Profitability', desc: 'We need better margins, not more volume', emoji: '\uD83D\uDCB0' },
  { id: 'enter_segments', label: 'Enter New Segments', desc: 'Reach customer groups we are currently missing', emoji: '\uD83C\uDFAF' },
  { id: 'build_trust', label: 'Build Brand Trust', desc: 'Our brand needs credibility and consistency', emoji: '\uD83E\uDD1D' },
  { id: 'expand_distribution', label: 'Expand Distribution', desc: 'We need to be available in more places', emoji: '\uD83D\uDE9A' },
  { id: 'drive_differentiation', label: 'Drive Product Differentiation', desc: 'Stand out through quality or innovation', emoji: '\u2728' },
  { id: 'maximize_revenue', label: 'Maximize Short-Term Revenue', desc: 'Aggressive growth, worry about margins later', emoji: '\uD83D\uDE80' },
  { id: 'learn_customers', label: 'Learn About Customers', desc: 'Invest in understanding what consumers really want', emoji: '\uD83D\uDD0D' },
] as const

export const ROLE_POOLS: Record<string, number> = {
  startup: 80,
  leader: 100,
  declining: 70,
}

// Leader constraints
export const LEADER_FLOOR = 12
export const LEADER_INERTIA_THRESHOLD = 15
export const LEADER_INERTIA_COST = 5

// Ceiling multiplier: allocation x CEILING_MULTIPLIER = max sub-slider sum
export const CEILING_MULTIPLIER = 3

// Positioning change costs (deducted from pool before allocation)
export const POSITIONING_CHANGE_COST = 25
export const POSITIONING_SECONDARY_COST = 15

// Crisis round
const CRISIS_ROUND = 4

// Sub-slider keys per category
export const CATEGORY_SLIDERS: Record<AllocationCategory, string[]> = {
  marketing: ['digitalAds', 'influencerMarketing', 'retailerPromotions', 'sampling'],
  distribution: ['urbanRetail', 'ruralRetail', 'ecommerce', 'quickCommerce'],
  product: ['quality', 'packaging', 'innovation', 'flavorVariants'],
  pricingTactics: ['discountIntensity', 'promotionalPricing'],
  research: ['surveys', 'focusGroups', 'trendReports'],
}

export const CATEGORY_LABELS: Record<AllocationCategory, string> = {
  marketing: 'Marketing',
  distribution: 'Distribution',
  product: 'Product',
  pricingTactics: 'Pricing Tactics',
  research: 'Research',
}

// ==============================
// POOL SIZE CALCULATION
// ==============================

export function getPoolSize(role: string, roundNumber: number, prevProfitability?: number): number {
  const base = ROLE_POOLS[role] ?? ROLE_POOLS.startup
  let pool = base

  // Profitability adjustment from previous round
  if (prevProfitability != null && roundNumber > 1) {
    if (prevProfitability > 15) pool += 8
    else if (prevProfitability > 5) pool += 4
    else if (prevProfitability >= 0) pool += 0
    else pool -= 4
  }

  // Crisis round penalty
  if (roundNumber === CRISIS_ROUND) pool -= 4

  // Floor: never below 60% of base
  return Math.max(Math.round(base * 0.6), pool)
}

// ==============================
// LEADER INERTIA CALCULATION
// ==============================

export function calculateInertiaCost(currentAlloc: ResourceAllocation, priorAlloc: ResourceAllocation | null): number {
  if (!priorAlloc) return 0
  let cost = 0
  for (const cat of ALLOCATION_CATEGORIES) {
    const delta = Math.abs((currentAlloc[cat] ?? 0) - (priorAlloc[cat] ?? 0))
    if (delta > LEADER_INERTIA_THRESHOLD) {
      cost += LEADER_INERTIA_COST
    }
  }
  return cost
}

// ==============================
// CONSTRAINT VALIDATION
// ==============================

export interface ValidationResult {
  valid: boolean
  errors: string[]
  warnings: string[]
}

export function validateAllocation(
  allocation: ResourceAllocation,
  role: string,
  poolSize: number,
  priorAllocation: ResourceAllocation | null,
  strategicPriority?: string, // for declining brand
): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  const total = ALLOCATION_CATEGORIES.reduce((s, c) => s + (allocation[c] ?? 0), 0)

  // Must sum to pool
  if (total !== poolSize) {
    errors.push(`Allocation must total ${poolSize} points. Currently: ${total}.`)
  }

  // No negatives
  for (const cat of ALLOCATION_CATEGORIES) {
    if ((allocation[cat] ?? 0) < 0) {
      errors.push(`${CATEGORY_LABELS[cat]} cannot be negative.`)
    }
  }

  // Role-specific constraints
  if (role === 'leader') {
    for (const cat of ALLOCATION_CATEGORIES) {
      if ((allocation[cat] ?? 0) < LEADER_FLOOR) {
        errors.push(`${CATEGORY_LABELS[cat]} must be at least ${LEADER_FLOOR} (organizational commitment).`)
      }
    }
    if (priorAllocation) {
      const inertiaCost = calculateInertiaCost(allocation, priorAllocation)
      if (inertiaCost > 0) {
        warnings.push(`Inertia cost: ${inertiaCost} pts deducted for large shifts (>${LEADER_INERTIA_THRESHOLD} points).`)
      }
    }
  }

  if (role === 'declining') {
    if (!strategicPriority) {
      errors.push('You must designate one Strategic Priority category for this round.')
    }
  }

  return { valid: errors.length === 0, errors, warnings }
}

// ==============================
// INTENT NUDGES
// ==============================

const INTENT_NUDGES: Record<string, string> = {
  build_awareness: 'Building awareness usually requires Marketing investment and Distribution presence. But your specific market reading should guide your choices.',
  defend_share: 'Defending share often means maintaining Marketing visibility and Distribution presence. But there is no single right answer -- your strategy is yours.',
  improve_profitability: 'Improving profitability may mean cutting costs (lower allocation) or investing in premium positioning (Product, pricing). Consider what drives your margins.',
  enter_segments: 'Reaching new segments often requires Research to understand them, then targeted Distribution and Marketing. Which segments are you pursuing?',
  build_trust: 'Trust is built through consistent Product quality and sustained brand investment. Frequent changes in positioning or quality erode trust.',
  expand_distribution: 'Distribution expansion requires direct investment in Distribution channels. Consider which channels (urban, rural, digital) align with your target segments.',
  drive_differentiation: 'Differentiation typically comes from Product investment (quality, innovation, packaging). Research helps you understand what consumers value.',
  maximize_revenue: 'Short-term revenue growth often requires aggressive Marketing, wide Distribution, and competitive Pricing Tactics. Watch your margins.',
  learn_customers: 'Understanding customers requires Research investment. Surveys reveal preferences, focus groups uncover motivations, trend reports show where the market is heading.',
}

export function getIntentNudge(intentId: string): string {
  return INTENT_NUDGES[intentId] || 'Your strategy should reflect your market reading. Allocate resources where they will have the most impact.'
}

// ==============================
// TRANSFORMATION: Allocation + SubMixes -> DecisionInput
// ==============================

export function allocationToDecisionInput(
  subMixes: SubMixes,
  priceLevel: number,
  positioning: string | { primary: string; secondary?: string },
): DecisionInput {
  return {
    pricing: {
      priceLevel,
      discountIntensity: subMixes.pricingTactics.discountIntensity,
      promotionalPricing: subMixes.pricingTactics.promotionalPricing,
    },
    marketing: { ...subMixes.marketing },
    distribution: { ...subMixes.distribution },
    product: { ...subMixes.product },
    // Stage 2: Research sub-sliders no longer affect engine.
    // Research intelligence is handled by the marketplace (research-products.ts).
    // Engine receives zeros to maintain interface compatibility.
    research: { surveys: 0, focusGroups: 0, trendReports: 0 },
    positioning,
  }
}

// ==============================
// EXTRACTION: Handle both old (flat DecisionInput) and new (RoundDecisionsV2) formats
// ==============================

/** Extract the engine-compatible DecisionInput from either format stored in Round.decisions */
export function extractDecisionInput(stored: any): DecisionInput | null {
  if (!stored || typeof stored !== 'object') return null

  // New v2 format: has version field and nested decisions
  if (stored.version === 2 && stored.decisions) {
    return stored.decisions as DecisionInput
  }

  // Old format: flat DecisionInput with pricing at top level
  if (stored.pricing && typeof stored.pricing === 'object') {
    return stored as DecisionInput
  }

  return null
}

/** Check if stored decisions have valid data (either format) */
export function hasValidDecisions(stored: any): boolean {
  return extractDecisionInput(stored) !== null
}

/** Extract allocation from stored decisions (only available in v2 format) */
export function extractAllocation(stored: any): ResourceAllocation | null {
  if (!stored || typeof stored !== 'object') return null
  if (stored.version === 2 && stored.allocation) {
    const { poolSize, ...alloc } = stored.allocation
    return alloc as ResourceAllocation
  }
  return null
}

/** Extract strategic intent from stored decisions (only available in v2 format) */
export function extractStrategicIntent(stored: any): StrategicIntent | null {
  if (!stored || typeof stored !== 'object') return null
  if (stored.version === 2 && stored.strategicIntent) {
    return stored.strategicIntent as StrategicIntent
  }
  return null
}

// ==============================
// SUB-SLIDER CEILING
// ==============================

export function getCeiling(allocation: number): number {
  return allocation * CEILING_MULTIPLIER
}

export function getSubSliderSum(category: AllocationCategory, subMixes: SubMixes): number {
  const values = subMixes[category]
  return Object.values(values).reduce((s, v) => s + (v as number), 0)
}

// ==============================
// DEFAULT SUB-SLIDER VALUES
// ==============================

export const DEFAULT_SUB_MIXES: SubMixes = {
  marketing: { digitalAds: 0, influencerMarketing: 0, retailerPromotions: 0, sampling: 0 },
  distribution: { urbanRetail: 0, ruralRetail: 0, ecommerce: 0, quickCommerce: 0 },
  product: { quality: 0, packaging: 0, innovation: 0, flavorVariants: 0 },
  pricingTactics: { discountIntensity: 0, promotionalPricing: 0 },
  research: { surveys: 0, focusGroups: 0, trendReports: 0 },
}

export const DEFAULT_ALLOCATION: ResourceAllocation = {
  marketing: 0,
  distribution: 0,
  product: 0,
  pricingTactics: 0,
  research: 0,
}
