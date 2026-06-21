/**
 * Strategic Consequence Lab -- Reactive Competitor Decision Engine (Stage 4)
 *
 * DESIGN PRINCIPLES:
 * 1. Competitors are firms, not scripts. They have objectives, constraints,
 *    strengths, weaknesses, and limited resources.
 * 2. Competitors observe MARKET SIGNALS, not participant internals.
 *    They react to what is visible in the market, not to hidden variables.
 * 3. Responses are filtered through identity: each competitor has biases
 *    and blind spots that make their behavior believable, not optimal.
 * 4. Resource constraints prevent infinite or perfect reactions.
 * 5. The market evolves independently even if the participant does nothing.
 * 6. All behavior is seeded-deterministic: same inputs always produce
 *    same outputs. No Math.random, no AI calls.
 *
 * OBSERVABLE (competitors CAN see):
 *   - Player perceptual position + movement direction
 *   - Player market share + share changes
 *   - Player brand awareness (visible in market)
 *   - Segment share shifts
 *   - Distribution reach changes
 *   - Price-level signals (inferred from market behavior)
 *   - Promotional intensity (inferred from awareness changes)
 *
 * HIDDEN (competitors CANNOT see):
 *   - Strategic intent selection
 *   - Allocation splits (exact budget distribution)
 *   - Trust score (internal consumer metric)
 *   - Retailer relationship score
 *   - Brand equity (internal composite)
 *   - Research purchases
 *   - Reflection text
 *   - Customer retention (internal)
 *   - Profitability
 */

import { COMPETITOR_PROFILES, type CompetitorProfile } from './market-map'

// ============================================================================
// SEEDED DETERMINISTIC PRNG
// ============================================================================
// Mulberry32: fast, deterministic, full 32-bit period.
// Returns a function that yields successive [0, 1) floats.

function mulberry32(seed: number): () => number {
  let s = seed | 0
  return () => {
    s = (s + 0x6D2B79F5) | 0
    let t = Math.imul(s ^ (s >>> 15), s | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Deterministic seed from competitor id + round number + salt
function makeSeed(competitorIndex: number, round: number, salt: number = 0): number {
  return (competitorIndex * 7919 + round * 6271 + salt * 1013) & 0x7FFFFFFF
}

// ============================================================================
// COMPETITOR STATE
// ============================================================================

export interface CompetitorState {
  id: string                    // noodleking, zapbites, deshimeal
  marketShare: number           // 0-100
  resourcePool: number          // 0-100 (depletes with actions, partially recovers each round)
  trust: number                 // 0-100 consumer trust
  retailerRelationship: number  // 0-100
  capability: number            // 0-100 organizational agility
  perceptualX: number           // position: Traditional(0) -> Modern(100)
  perceptualY: number           // position: Affordable(0) -> Premium(100)
  strategicMomentum: { dx: number; dy: number }  // accumulated direction of movement
  actionLog: CompetitorAction[] // all actions taken so far
}

export interface CompetitorAction {
  round: number
  actionType: string
  description: string
  resourceCost: number
  positionEffect: { dx: number; dy: number }
}

// ============================================================================
// OBSERVABLE MARKET SIGNALS
// ============================================================================
// This is the ONLY information competitors receive about the participant.
// It is derived from SimulationOutcome fields that represent publicly
// observable market behavior, NOT from decisions or hidden scores.

export interface ObservableSignals {
  round: number
  // Player observable position in the market
  playerX: number
  playerY: number
  playerMarketShare: number
  playerAwareness: number
  playerDistribution: number
  // Deltas from previous round (undefined for round 1)
  playerDx?: number
  playerDy?: number
  playerShareDelta?: number
  playerAwarenessDelta?: number
  // Segment-level signals
  segmentShares: Record<string, number>
  // Other competitor positions (each competitor sees the others)
  otherCompetitors: { id: string; x: number; y: number; share: number }[]
  // Stage 6: Segment ownership signals (observable trends, not exact shares)
  segmentOwnershipSignals?: Record<string, {
    trend: 'growing' | 'stable' | 'declining'
    dominanceSignal: 'none' | 'strong_player_present'
    isContested: boolean
    consecutiveGrowthRounds: number
  }>
}

// ============================================================================
// ACTION CATALOG
// ============================================================================

interface ActionTemplate {
  type: string
  description: string
  baseCost: number             // base resource cost (modified by identity)
  positionEffect: { dx: number; dy: number }  // base position movement
  shareEffect: number          // base share change
  trustEffect: number          // base trust change
  retailerEffect: number       // base retailer relationship change
  // Which competitor identities favor or avoid this action
  affinityBonus: Record<string, number>  // positive = this identity favors it
}

const ACTION_TEMPLATES: ActionTemplate[] = [
  {
    type: 'HOLD_POSITION',
    description: 'maintained current market position',
    baseCost: 3, positionEffect: { dx: 0, dy: 0 },
    shareEffect: -0.3, trustEffect: 1, retailerEffect: 0,
    affinityBonus: { noodleking: 2, deshimeal: 1, zapbites: -1 },
  },
  {
    type: 'CONSERVE_RESOURCES',
    description: 'conserved resources for future strategic moves',
    baseCost: 0, positionEffect: { dx: 0, dy: 0 },
    shareEffect: -0.5, trustEffect: 0, retailerEffect: 0,
    affinityBonus: { noodleking: 0, deshimeal: 2, zapbites: -2 },
  },
  {
    type: 'INCREASE_PROMOTION',
    description: 'increased promotional spending and visibility',
    baseCost: 14, positionEffect: { dx: 2, dy: 0 },
    shareEffect: 1.5, trustEffect: -1, retailerEffect: 1,
    affinityBonus: { noodleking: 1, deshimeal: -1, zapbites: 2 },
  },
  {
    type: 'LAUNCH_HEALTH_VARIANT',
    description: 'launched a health-focused product variant',
    baseCost: 22, positionEffect: { dx: 6, dy: 4 },
    shareEffect: 1.0, trustEffect: 2, retailerEffect: 0,
    affinityBonus: { noodleking: -1, deshimeal: -3, zapbites: 5 },
  },
  {
    type: 'CUT_PRICE',
    description: 'cut prices to defend or capture market share',
    baseCost: 10, positionEffect: { dx: -1, dy: -4 },
    shareEffect: 2.0, trustEffect: -2, retailerEffect: 1,
    affinityBonus: { noodleking: -2, deshimeal: 4, zapbites: -3 },
  },
  {
    type: 'EXPAND_DISTRIBUTION',
    description: 'expanded distribution network to new channels',
    baseCost: 18, positionEffect: { dx: 1, dy: 0 },
    shareEffect: 1.2, trustEffect: 1, retailerEffect: 3,
    affinityBonus: { noodleking: 2, deshimeal: 1, zapbites: 0 },
  },
  {
    type: 'DEFEND_SHELF_SPACE',
    description: 'defended retail shelf space against competitors',
    baseCost: 10, positionEffect: { dx: 0, dy: 0 },
    shareEffect: 0.5, trustEffect: 0, retailerEffect: 2,
    affinityBonus: { noodleking: 3, deshimeal: 1, zapbites: -1 },
  },
  {
    type: 'PREMIUM_REPOSITIONING',
    description: 'repositioned brand toward premium segment',
    baseCost: 20, positionEffect: { dx: 3, dy: 6 },
    shareEffect: -0.5, trustEffect: 1, retailerEffect: -1,
    affinityBonus: { noodleking: 0, deshimeal: -4, zapbites: 3 },
  },
  {
    type: 'RURAL_EXPANSION',
    description: 'expanded presence in rural and small-town markets',
    baseCost: 16, positionEffect: { dx: -2, dy: -2 },
    shareEffect: 1.0, trustEffect: 2, retailerEffect: 2,
    affinityBonus: { noodleking: 1, deshimeal: 3, zapbites: -3 },
  },
  {
    type: 'DIGITAL_CAMPAIGN',
    description: 'launched digital-first marketing campaign',
    baseCost: 12, positionEffect: { dx: 4, dy: 1 },
    shareEffect: 0.8, trustEffect: 0, retailerEffect: 0,
    affinityBonus: { noodleking: -2, deshimeal: -2, zapbites: 4 },
  },
  {
    type: 'HERITAGE_CAMPAIGN',
    description: 'launched heritage and trust-focused campaign',
    baseCost: 14, positionEffect: { dx: -3, dy: 2 },
    shareEffect: 0.6, trustEffect: 3, retailerEffect: 1,
    affinityBonus: { noodleking: 4, deshimeal: 1, zapbites: -3 },
  },
  {
    type: 'QUALITY_INVESTMENT',
    description: 'invested in product quality and ingredient sourcing',
    baseCost: 16, positionEffect: { dx: 2, dy: 3 },
    shareEffect: 0.3, trustEffect: 3, retailerEffect: 0,
    affinityBonus: { noodleking: 1, deshimeal: -2, zapbites: 3 },
  },
  // ── STAGE 6.1 PART 2: ESCALATION ACTIONS ─────────────────────────────────
  // Activated when participant has dominated a competitor's home turf for
  // 3+ consecutive rounds. These are identity-dependent and costly — they
  // represent a competitor committing fully rather than merely reacting.
  // The lesson: sustained success attracts escalated, not just reactive, defense.
  {
    type: 'ESCALATION_SUB_BRAND',
    description: 'launched a targeted sub-brand to reclaim contested premium territory',
    baseCost: 30, positionEffect: { dx: 2, dy: 3 },
    shareEffect: 2.5, trustEffect: 1, retailerEffect: 1,
    affinityBonus: { noodleking: 3, deshimeal: -4, zapbites: 5 },
  },
  {
    type: 'ESCALATION_PROMOTION_BLITZ',
    description: 'launched an all-in promotional offensive to halt competitor momentum',
    baseCost: 26, positionEffect: { dx: 1, dy: 0 },
    shareEffect: 3.5, trustEffect: -3, retailerEffect: 3,
    affinityBonus: { noodleking: 2, deshimeal: 4, zapbites: 0 },
  },
  {
    type: 'ESCALATION_DISTRIBUTION_PUSH',
    description: 'executed an emergency distribution push to block competitive inroads',
    baseCost: 22, positionEffect: { dx: 0, dy: 0 },
    shareEffect: 2.5, trustEffect: 0, retailerEffect: 5,
    affinityBonus: { noodleking: 3, deshimeal: 4, zapbites: -2 },
  },
  {
    type: 'ESCALATION_REPOSITION',
    description: 'initiated a major strategic repositioning to escape competitive pressure',
    baseCost: 33, positionEffect: { dx: 4, dy: 3 },
    shareEffect: -1.0, trustEffect: 2, retailerEffect: -1,
    affinityBonus: { noodleking: 1, deshimeal: -5, zapbites: 6 },
  },
]

// ============================================================================
// INITIAL COMPETITOR STATES
// ============================================================================

const INITIAL_STATES: Record<string, CompetitorState> = {
  noodleking: {
    id: 'noodleking',
    marketShare: 38,
    resourcePool: 70,
    trust: 72,
    retailerRelationship: 85,
    capability: 50,      // Large but slow to change
    perceptualX: 38,
    perceptualY: 58,
    strategicMomentum: { dx: 0, dy: 0 },
    actionLog: [],
  },
  zapbites: {
    id: 'zapbites',
    marketShare: 12,
    resourcePool: 60,
    trust: 48,
    retailerRelationship: 38,
    capability: 78,      // Agile and innovative
    perceptualX: 65,
    perceptualY: 68,
    strategicMomentum: { dx: 2, dy: 1 },
    actionLog: [],
  },
  deshimeal: {
    id: 'deshimeal',
    marketShare: 22,
    resourcePool: 42,
    trust: 58,
    retailerRelationship: 72,
    capability: 32,      // Low innovation capacity
    perceptualX: 22,
    perceptualY: 18,
    strategicMomentum: { dx: 0, dy: 0 },
    actionLog: [],
  },
}

// ============================================================================
// IDENTITY FILTERS: Biases, Blind Spots, and Inertia
// ============================================================================

interface IdentityFilter {
  // Organizational inertia: large moves cost X% more resources
  inertiaPenalty: number
  // Resource recovery rate per round (percentage of max pool recovered)
  resourceRecovery: number
  // Maximum position change per round (organizational speed limit)
  maxPositionShift: number
  // Threat sensitivity: how strongly they react to competitive threats
  threatSensitivity: number
  // Opportunity sensitivity: how strongly they pursue openings
  opportunitySensitivity: number
  // Strategic bias: natural tendency direction even without signals
  naturalDrift: { dx: number; dy: number }
}

const IDENTITY_FILTERS: Record<string, IdentityFilter> = {
  noodleking: {
    inertiaPenalty: 0.25,       // Large org: moves cost 25% more
    resourceRecovery: 18,       // Steady revenue, recovers well
    maxPositionShift: 8,        // Slow to reposition
    threatSensitivity: 0.7,     // Reacts to threats but slowly
    opportunitySensitivity: 0.4, // Often misses opportunities
    naturalDrift: { dx: 0.5, dy: 0.3 }, // Slowly drifting modern/premium
  },
  zapbites: {
    inertiaPenalty: 0.05,       // Agile org: minimal friction
    resourceRecovery: 12,       // Smaller revenue base, recovers less
    maxPositionShift: 14,       // Can reposition quickly
    threatSensitivity: 0.5,     // Less threatened (challenger mindset)
    opportunitySensitivity: 0.9, // Aggressively pursues opportunities
    naturalDrift: { dx: 1.5, dy: 0.5 }, // Always pushing toward modern/premium
  },
  deshimeal: {
    inertiaPenalty: 0.15,       // Medium org: moderate friction
    resourceRecovery: 10,       // Tight margins, slow recovery
    maxPositionShift: 10,       // Can move but prefers not to
    threatSensitivity: 0.8,     // Very sensitive to threats (survival mode)
    opportunitySensitivity: 0.3, // Rarely pursues upside
    naturalDrift: { dx: -0.3, dy: -0.2 }, // Tends to drift toward budget
  },
}

// ============================================================================
// AUTONOMOUS EVOLUTION: Base trajectory for "Do Nothing" participant
// ============================================================================
// Even without any participant pressure, competitors evolve.
// These represent the organic strategic agenda of each firm.

interface AutonomousAgenda {
  round: number
  preferredAction: string  // Which action type they naturally lean toward
  weight: number           // How strongly they prefer it (0-10)
  narrative: string        // Why they do this (for Stage 5 briefings)
}

const AUTONOMOUS_AGENDAS: Record<string, AutonomousAgenda[]> = {
  noodleking: [
    { round: 1, preferredAction: 'HOLD_POSITION', weight: 6, narrative: 'NoodleKing launches new masala variant with increased TV advertising spend' },
    { round: 2, preferredAction: 'DEFEND_SHELF_SPACE', weight: 5, narrative: 'NoodleKing raises retail prices 5% while strengthening retailer trade terms' },
    { round: 3, preferredAction: 'LAUNCH_HEALTH_VARIANT', weight: 7, narrative: 'NoodleKing launches "NoodleKing Lite" health sub-brand in metro cities' },
    { round: 4, preferredAction: 'CUT_PRICE', weight: 8, narrative: 'NoodleKing responds to downturn with tactical price cuts on core SKUs' },
    { round: 5, preferredAction: 'HERITAGE_CAMPAIGN', weight: 7, narrative: 'NoodleKing "Trusted Since 1985" campaign: heritage messaging and family-focused advertising' },
    { round: 6, preferredAction: 'EXPAND_DISTRIBUTION', weight: 6, narrative: 'NoodleKing acquires a regional noodle brand to fill portfolio gaps in south and east markets' },
  ],
  zapbites: [
    { round: 1, preferredAction: 'INCREASE_PROMOTION', weight: 7, narrative: 'ZapBites signs top fitness influencers and launches premium oats-based noodle line' },
    { round: 2, preferredAction: 'PREMIUM_REPOSITIONING', weight: 8, narrative: 'ZapBites introduces "Clean Label" certification with 40% price premium over category average' },
    { round: 3, preferredAction: 'DIGITAL_CAMPAIGN', weight: 6, narrative: 'ZapBites secures quick-commerce exclusives on Blinkit and Zepto with aggressive sampling programs' },
    { round: 4, preferredAction: 'QUALITY_INVESTMENT', weight: 7, narrative: 'ZapBites doubles down on ingredient transparency and safety certifications during market uncertainty' },
    { round: 5, preferredAction: 'LAUNCH_HEALTH_VARIANT', weight: 8, narrative: 'ZapBites launches sustainable packaging initiative with carbon-neutral production claims' },
    { round: 6, preferredAction: 'CONSERVE_RESOURCES', weight: 5, narrative: 'ZapBites diverts investment toward Southeast Asian market entry, reducing domestic promotional spend' },
  ],
  deshimeal: [
    { round: 1, preferredAction: 'RURAL_EXPANSION', weight: 7, narrative: 'DeshiMeal rolls out Rs 5 sachet format with deep discounts through rural distributor networks' },
    { round: 2, preferredAction: 'RURAL_EXPANSION', weight: 6, narrative: 'DeshiMeal pushes into 200 additional small towns, negotiating exclusive shopkeeper shelf space' },
    { round: 3, preferredAction: 'HOLD_POSITION', weight: 5, narrative: 'DeshiMeal faces supply chain disruptions from raw material shortages, holds existing positions by inertia' },
    { round: 4, preferredAction: 'CUT_PRICE', weight: 8, narrative: 'DeshiMeal gains share as price-sensitive consumers trade down during the economic downturn' },
    { round: 5, preferredAction: 'PREMIUM_REPOSITIONING', weight: 4, narrative: 'DeshiMeal attempts confusing upmarket move with "DeshiMeal Gold" line at twice the price' },
    { round: 6, preferredAction: 'HOLD_POSITION', weight: 6, narrative: 'DeshiMeal abandons failed premium experiment, returns to value positioning with "honest meals" messaging' },
  ],
}

// ============================================================================
// THREAT AND OPPORTUNITY EVALUATION
// ============================================================================

interface ThreatAssessment {
  source: string         // What created the threat
  severity: number       // 0-10
  suggestedResponse: string  // Which action type addresses this
}

interface OpportunityAssessment {
  source: string
  attractiveness: number // 0-10
  suggestedAction: string
}

function evaluateThreats(
  state: CompetitorState,
  signals: ObservableSignals,
  profile: CompetitorProfile,
  filter: IdentityFilter,
): ThreatAssessment[] {
  const threats: ThreatAssessment[] = []

  // Threat: Player moving into our territory
  const playerDistance = Math.sqrt(
    (signals.playerX - state.perceptualX) ** 2 +
    (signals.playerY - state.perceptualY) ** 2
  )
  if (playerDistance < 25 && signals.playerMarketShare > 5) {
    const severity = Math.min(10, (25 - playerDistance) / 2.5 * filter.threatSensitivity)
    threats.push({
      source: 'Player encroaching on our positioning territory',
      severity,
      suggestedResponse: state.perceptualY > 50 ? 'PREMIUM_REPOSITIONING' : 'CUT_PRICE',
    })
  }

  // Threat: Player gaining share rapidly
  if ((signals.playerShareDelta ?? 0) > 2) {
    const severity = Math.min(10, (signals.playerShareDelta ?? 0) * 1.5 * filter.threatSensitivity)
    threats.push({
      source: 'Player gaining market share rapidly',
      severity,
      suggestedResponse: 'INCREASE_PROMOTION',
    })
  }

  // Threat: Player expanding distribution (visible in market)
  if (signals.playerDistribution > 60 && state.retailerRelationship < 60) {
    const severity = Math.min(10, 4 * filter.threatSensitivity)
    threats.push({
      source: 'Player distribution exceeding our reach',
      severity,
      suggestedResponse: 'DEFEND_SHELF_SPACE',
    })
  }

  // Threat: Other competitor encroaching
  for (const other of signals.otherCompetitors) {
    if (other.id === state.id) continue
    const dist = Math.sqrt((other.x - state.perceptualX) ** 2 + (other.y - state.perceptualY) ** 2)
    if (dist < 15 && other.share > state.marketShare * 0.5) {
      threats.push({
        source: `Competitor ${other.id} encroaching on our space`,
        severity: Math.min(8, (15 - dist) / 2 * filter.threatSensitivity),
        suggestedResponse: 'DEFEND_SHELF_SPACE',
      })
    }
  }

  // Threat: Share erosion
  if (state.marketShare < 10 && state.id !== 'zapbites') {
    threats.push({
      source: 'Market share critically low',
      severity: 7 * filter.threatSensitivity,
      suggestedResponse: 'CUT_PRICE',
    })
  }

  return threats
}

function evaluateOpportunities(
  state: CompetitorState,
  signals: ObservableSignals,
  profile: CompetitorProfile,
  filter: IdentityFilter,
): OpportunityAssessment[] {
  const opps: OpportunityAssessment[] = []

  // Opportunity: Player leaving a segment uncontested
  const playerMovingAway = (signals.playerDx ?? 0) !== 0 || (signals.playerDy ?? 0) !== 0
  if (playerMovingAway && signals.playerMarketShare > 8) {
    // Player is repositioning, potentially leaving their old territory open
    const dx = signals.playerDx ?? 0
    const dy = signals.playerDy ?? 0
    const vacatedX = signals.playerX - dx * 2
    const vacatedY = signals.playerY - dy * 2
    const distToVacated = Math.sqrt(
      (vacatedX - state.perceptualX) ** 2 + (vacatedY - state.perceptualY) ** 2
    )
    if (distToVacated < 30) {
      opps.push({
        source: 'Player vacating nearby market territory',
        attractiveness: Math.min(8, (30 - distToVacated) / 4 * filter.opportunitySensitivity),
        suggestedAction: 'EXPAND_DISTRIBUTION',
      })
    }
  }

  // Opportunity: Growing health segment (visible trend)
  const healthShare = signals.segmentShares['Health Seekers'] ?? signals.segmentShares['healthConscious'] ?? 0
  if (healthShare > 15 && state.perceptualX < 60) {
    opps.push({
      source: 'Health-conscious segment growing',
      attractiveness: 5 * filter.opportunitySensitivity,
      suggestedAction: 'LAUNCH_HEALTH_VARIANT',
    })
  }

  // Opportunity: Premium gap (no strong competitor in premium zone)
  const premiumCompetitors = signals.otherCompetitors.filter(c => c.y > 70)
  if (premiumCompetitors.length === 0 && state.perceptualY > 45) {
    opps.push({
      source: 'Premium positioning gap in market',
      attractiveness: 6 * filter.opportunitySensitivity,
      suggestedAction: 'PREMIUM_REPOSITIONING',
    })
  }

  // Opportunity: Rural market under-served
  const ruralShare = signals.segmentShares['Rural Loyalists'] ?? signals.segmentShares['ruralLoyalists'] ?? 0
  if (ruralShare < 5 && state.retailerRelationship > 50) {
    opps.push({
      source: 'Rural market under-served',
      attractiveness: 4 * filter.opportunitySensitivity,
      suggestedAction: 'RURAL_EXPANSION',
    })
  }

  // Opportunity: Player low awareness (room to grab attention)
  if (signals.playerAwareness < 30) {
    opps.push({
      source: 'Low-awareness competitor in market',
      attractiveness: 3 * filter.opportunitySensitivity,
      suggestedAction: 'DIGITAL_CAMPAIGN',
    })
  }

  // Stage 6: Segment ownership opportunities
  // If a segment is growing and uncontested, there is room to enter
  if (signals.segmentOwnershipSignals) {
    const healthOwn = signals.segmentOwnershipSignals['healthConscious']
    if (healthOwn && healthOwn.trend === 'growing' && !healthOwn.isContested && state.perceptualX > 55) {
      opps.push({
        source: 'Health segment growing without strong competition',
        attractiveness: 7 * filter.opportunitySensitivity,
        suggestedAction: 'LAUNCH_HEALTH_VARIANT',
      })
    }
    const premiumOwn = signals.segmentOwnershipSignals['premiumFoodies']
    if (premiumOwn && !premiumOwn.isContested && premiumOwn.dominanceSignal === 'none' && state.perceptualY > 55) {
      opps.push({
        source: 'Premium foodie segment uncontested',
        attractiveness: 5 * filter.opportunitySensitivity,
        suggestedAction: 'PREMIUM_REPOSITIONING',
      })
    }
    const ruralOwn = signals.segmentOwnershipSignals['ruralLoyalists']
    if (ruralOwn && ruralOwn.dominanceSignal === 'none' && !ruralOwn.isContested) {
      opps.push({
        source: 'Rural loyalist segment open',
        attractiveness: 4 * filter.opportunitySensitivity,
        suggestedAction: 'RURAL_EXPANSION',
      })
    }
  }

  return opps
}

// ============================================================================
// COMPETITOR DECISION ENGINE
// ============================================================================

function selectAction(
  state: CompetitorState,
  signals: ObservableSignals,
  profile: CompetitorProfile,
  filter: IdentityFilter,
  agenda: AutonomousAgenda | undefined,
  competitorIndex: number,
  round: number,
): { action: ActionTemplate; priority: number } {
  const rng = mulberry32(makeSeed(competitorIndex, round, 42))

  // Evaluate threats and opportunities
  const threats = evaluateThreats(state, signals, profile, filter)
  const opportunities = evaluateOpportunities(state, signals, profile, filter)

  // Score each action template
  const scored: { template: ActionTemplate; score: number }[] = []

  for (const template of ACTION_TEMPLATES) {
    let score = 0

    // 1. Identity affinity (core personality)
    const affinity = template.affinityBonus[state.id] ?? 0
    score += affinity * 3

    // 2. Autonomous agenda preference (organic strategy)
    if (agenda && template.type === agenda.preferredAction) {
      score += agenda.weight * 2
    }

    // 3. Threat responses (reactive)
    for (const threat of threats) {
      if (template.type === threat.suggestedResponse) {
        score += threat.severity * 2.5
      }
    }

    // 4. Opportunity pursuit (proactive)
    for (const opp of opportunities) {
      if (template.type === opp.suggestedAction) {
        score += opp.attractiveness * 2
      }
    }

    // 5. Resource feasibility penalty
    const adjustedCost = template.baseCost * (1 + filter.inertiaPenalty)
    if (adjustedCost > state.resourcePool) {
      score -= 20 // Heavy penalty for unaffordable actions
    } else if (adjustedCost > state.resourcePool * 0.7) {
      score -= 5  // Mild penalty for expensive actions
    }

    // 6. Capability check: low-capability firms can't execute complex moves well
    if (template.baseCost > 15 && state.capability < 40) {
      score -= 4 // Penalty for complex moves with low capability
    }

    // 7. Momentum alignment: actions in the direction of momentum are easier
    const alignsWithMomentum = (
      template.positionEffect.dx * state.strategicMomentum.dx +
      template.positionEffect.dy * state.strategicMomentum.dy
    )
    score += alignsWithMomentum * 0.5

    // 8. Small deterministic jitter (prevents exact ties, adds realism)
    score += (rng() - 0.5) * 2

    // 9. CONSERVE_RESOURCES bonus when pool is very low
    if (template.type === 'CONSERVE_RESOURCES' && state.resourcePool < 20) {
      score += 8
    }

    scored.push({ template, score })
  }

  // 10. Stage 6: Segment ownership threshold boosts
  // Applied after initial scoring so they adjust — not override — the existing logic
  if (signals.segmentOwnershipSignals) {
    const ownershipBoosts = getSegmentOwnershipBoosts(state.id, signals.segmentOwnershipSignals)
    for (const item of scored) {
      const boost = ownershipBoosts[item.template.type] ?? 0
      if (boost > 0) item.score += boost
    }
  }

  // Sort descending by score (re-sort after threshold boosts may have changed ranking)
  scored.sort((a, b) => b.score - a.score)

  // Select the top action
  const best = scored[0]
  return { action: best.template, priority: best.score }
}

function executeAction(
  state: CompetitorState,
  action: ActionTemplate,
  filter: IdentityFilter,
  round: number,
  rng: () => number,
): CompetitorState {
  const adjustedCost = Math.min(
    state.resourcePool,
    Math.round(action.baseCost * (1 + filter.inertiaPenalty))
  )

  // Capability modifier: less capable firms get less effect from complex actions
  const capabilityMod = 0.5 + (state.capability / 200) // 0.5 to 1.0

  // Position change (clamped by organizational speed limit)
  let dx = action.positionEffect.dx * capabilityMod
  let dy = action.positionEffect.dy * capabilityMod

  // Add natural drift (organic tendency even without action)
  dx += filter.naturalDrift.dx
  dy += filter.naturalDrift.dy

  // Clamp to maximum position shift
  const magnitude = Math.sqrt(dx * dx + dy * dy)
  if (magnitude > filter.maxPositionShift) {
    const scale = filter.maxPositionShift / magnitude
    dx *= scale
    dy *= scale
  }

  // Small execution variance (deterministic)
  dx += (rng() - 0.5) * 1.5
  dy += (rng() - 0.5) * 1.5

  const newX = Math.max(5, Math.min(95, state.perceptualX + dx))
  const newY = Math.max(5, Math.min(95, state.perceptualY + dy))

  // Share changes
  const shareChange = action.shareEffect * capabilityMod + (rng() - 0.5) * 0.5
  const newShare = Math.max(2, Math.min(50, state.marketShare + shareChange))

  // Trust changes
  const newTrust = Math.max(10, Math.min(95, state.trust + action.trustEffect))

  // Retailer relationship
  const newRetailer = Math.max(10, Math.min(95, state.retailerRelationship + action.retailerEffect))

  // Resource pool: deduct cost, then partial recovery
  const poolAfterCost = Math.max(0, state.resourcePool - adjustedCost)
  const maxPool = state.id === 'noodleking' ? 80 : state.id === 'zapbites' ? 65 : 50
  const newPool = Math.min(maxPool, poolAfterCost + filter.resourceRecovery)

  // Capability evolves slowly
  let newCapability = state.capability
  if (action.type === 'QUALITY_INVESTMENT' || action.type === 'LAUNCH_HEALTH_VARIANT') {
    newCapability = Math.min(90, state.capability + 2)
  } else if (action.type === 'CUT_PRICE' || action.type === 'CONSERVE_RESOURCES') {
    newCapability = Math.max(20, state.capability - 1)
  } else if (action.type === 'ESCALATION_SUB_BRAND' || action.type === 'ESCALATION_REPOSITION') {
    newCapability = Math.min(90, state.capability + 3)  // Major strategic commits build org capability
  } else if (action.type === 'ESCALATION_PROMOTION_BLITZ' || action.type === 'ESCALATION_DISTRIBUTION_PUSH') {
    newCapability = Math.max(25, state.capability + 1)  // Operational escalations modestly build capability
  }

  // Update strategic momentum (exponential moving average)
  const newMomentum = {
    dx: state.strategicMomentum.dx * 0.6 + dx * 0.4,
    dy: state.strategicMomentum.dy * 0.6 + dy * 0.4,
  }

  const actionRecord: CompetitorAction = {
    round,
    actionType: action.type,
    description: action.description,
    resourceCost: adjustedCost,
    positionEffect: { dx: Math.round((newX - state.perceptualX) * 10) / 10, dy: Math.round((newY - state.perceptualY) * 10) / 10 },
  }

  return {
    id: state.id,
    marketShare: Math.round(newShare * 10) / 10,
    resourcePool: Math.round(newPool * 10) / 10,
    trust: Math.round(newTrust * 10) / 10,
    retailerRelationship: Math.round(newRetailer * 10) / 10,
    capability: Math.round(newCapability * 10) / 10,
    perceptualX: Math.round(newX * 10) / 10,
    perceptualY: Math.round(newY * 10) / 10,
    strategicMomentum: {
      dx: Math.round(newMomentum.dx * 100) / 100,
      dy: Math.round(newMomentum.dy * 100) / 100,
    },
    actionLog: [...state.actionLog, actionRecord],
  }
}

// ============================================================================
// SIGNAL EXTRACTION
// ============================================================================
// Extracts ONLY observable market signals from a SimulationOutcome.
// This is the information barrier -- competitors see market effects,
// not internal decisions.

export function extractObservableSignals(
  currentOutcome: any,
  previousOutcome: any | null,
  round: number,
  competitorStates: CompetitorState[],
  currentCompetitorId: string,
): ObservableSignals {
  const curr = currentOutcome || {}
  const prev = previousOutcome || {}

  // Stage 6: Extract segment ownership signals (trends + dominance, not exact shares)
  const segmentOwnershipSignals = extractOwnershipSignalsFromOutcome(curr)

  return {
    round,
    // Observable position (visible in market)
    playerX: curr.perceptualPosition?.x ?? 50,
    playerY: curr.perceptualPosition?.y ?? 50,
    playerMarketShare: curr.marketShare ?? 5,
    playerAwareness: curr.awareness ?? 10,
    playerDistribution: curr.distributionReach ?? 10,
    // Deltas (observable changes)
    playerDx: prev.perceptualPosition
      ? (curr.perceptualPosition?.x ?? 50) - (prev.perceptualPosition?.x ?? 50)
      : undefined,
    playerDy: prev.perceptualPosition
      ? (curr.perceptualPosition?.y ?? 50) - (prev.perceptualPosition?.y ?? 50)
      : undefined,
    playerShareDelta: prev.marketShare !== undefined
      ? (curr.marketShare ?? 5) - (prev.marketShare ?? 5)
      : undefined,
    playerAwarenessDelta: prev.awareness !== undefined
      ? (curr.awareness ?? 10) - (prev.awareness ?? 10)
      : undefined,
    // Segment shares (market-level data, observable)
    segmentShares: curr.segmentShares ?? {},
    // Other competitors (each firm sees others but not their internals)
    otherCompetitors: competitorStates
      .filter(c => c.id !== currentCompetitorId)
      .map(c => ({ id: c.id, x: c.perceptualX, y: c.perceptualY, share: c.marketShare })),
    segmentOwnershipSignals,
  }
}

/**
 * Extract observable segment ownership signals from a stored outcome.
 * Competitors can observe growth trends and obvious dominance, not exact shares.
 */
function extractOwnershipSignalsFromOutcome(
  outcome: any,
): ObservableSignals['segmentOwnershipSignals'] {
  const ownership = outcome?.segmentOwnership
  if (!ownership || typeof ownership !== 'object') return undefined

  const result: NonNullable<ObservableSignals['segmentOwnershipSignals']> = {}
  for (const [key, record] of Object.entries(ownership as Record<string, any>)) {
    if (record && typeof record === 'object') {
      result[key] = {
        trend: record.trend ?? 'stable',
        dominanceSignal: (record.dominanceLevel === 'strong' || record.dominanceLevel === 'dominant')
          ? 'strong_player_present' : 'none',
        isContested: Object.values(record.competitorShares ?? {}).filter((s: any) => s > 12).length >= 2,
        consecutiveGrowthRounds: record.consecutiveGrowthRounds ?? 0,
      }
    }
  }
  return Object.keys(result).length > 0 ? result : undefined
}

/**
 * Compute score boosts for a competitor's action selection based on
 * segment ownership threshold conditions (Stage 6, Part 4).
 *
 * Each competitor has natural home turf. When a player builds sustained
 * presence there, the competitor reacts with their identity-appropriate
 * defensive action.
 *
 * Inlined here to avoid circular dependency with segment-ownership.ts.
 */
function getSegmentOwnershipBoosts(
  competitorId: string,
  signals: NonNullable<ObservableSignals['segmentOwnershipSignals']>,
): Record<string, number> {
  const boosts: Record<string, number> = {}

  if (competitorId === 'zapbites') {
    // Health Conscious is ZapBites' home turf
    const h = signals['healthConscious']
    if (h) {
      if (h.consecutiveGrowthRounds >= 2) {
        boosts['LAUNCH_HEALTH_VARIANT'] = (boosts['LAUNCH_HEALTH_VARIANT'] ?? 0) + 9
        boosts['QUALITY_INVESTMENT'] = (boosts['QUALITY_INVESTMENT'] ?? 0) + 4
      }
      if (h.dominanceSignal === 'strong_player_present') {
        boosts['QUALITY_INVESTMENT'] = (boosts['QUALITY_INVESTMENT'] ?? 0) + 7
      }
      // Stage 6.1 Part 2: Escalation — 3+ consecutive rounds triggers sub-brand launch
      // "Success in our territory attracts our full commitment, not just a reaction."
      if (h.consecutiveGrowthRounds >= 3) {
        boosts['ESCALATION_SUB_BRAND'] = (boosts['ESCALATION_SUB_BRAND'] ?? 0) + 15
      }
    }
    // Premium Foodies: ZapBites competes here too
    const p = signals['premiumFoodies']
    if (p && p.consecutiveGrowthRounds >= 2) {
      boosts['PREMIUM_REPOSITIONING'] = (boosts['PREMIUM_REPOSITIONING'] ?? 0) + 7
    }
    // Escalation: 3+ consecutive rounds in premium → full repositioning offensive
    if (p && p.consecutiveGrowthRounds >= 3) {
      boosts['ESCALATION_REPOSITION'] = (boosts['ESCALATION_REPOSITION'] ?? 0) + 12
    }
    // Urban Youth: ZapBites defends digitally
    const u = signals['urbanYouth']
    if (u && u.trend === 'growing') {
      boosts['DIGITAL_CAMPAIGN'] = (boosts['DIGITAL_CAMPAIGN'] ?? 0) + 6
    }
  }

  if (competitorId === 'deshimeal') {
    // Budget Families and Rural Loyalists are DeshiMeal's core
    const b = signals['budgetFamilies']
    if (b) {
      if (b.consecutiveGrowthRounds >= 2) {
        boosts['CUT_PRICE'] = (boosts['CUT_PRICE'] ?? 0) + 8
      }
      if (b.dominanceSignal === 'strong_player_present') {
        boosts['RURAL_EXPANSION'] = (boosts['RURAL_EXPANSION'] ?? 0) + 6
      }
      // Stage 6.1 Part 2: Escalation — sustained budget incursion → all-in blitz
      if (b.consecutiveGrowthRounds >= 3) {
        boosts['ESCALATION_PROMOTION_BLITZ'] = (boosts['ESCALATION_PROMOTION_BLITZ'] ?? 0) + 15
      }
    }
    const r = signals['ruralLoyalists']
    if (r && r.consecutiveGrowthRounds >= 2) {
      boosts['RURAL_EXPANSION'] = (boosts['RURAL_EXPANSION'] ?? 0) + 10
    }
    if (r && r.dominanceSignal === 'strong_player_present') {
      boosts['CUT_PRICE'] = (boosts['CUT_PRICE'] ?? 0) + 5
    }
    // Escalation: sustained rural incursion → emergency distribution push
    if (r && r.consecutiveGrowthRounds >= 3) {
      boosts['ESCALATION_DISTRIBUTION_PUSH'] = (boosts['ESCALATION_DISTRIBUTION_PUSH'] ?? 0) + 14
    }
  }

  if (competitorId === 'noodleking') {
    // NoodleKing defends across multiple segments via brand heritage
    const r = signals['ruralLoyalists']
    if (r && r.dominanceSignal === 'strong_player_present') {
      boosts['HERITAGE_CAMPAIGN'] = (boosts['HERITAGE_CAMPAIGN'] ?? 0) + 7
    }
    const p = signals['premiumFoodies']
    if (p && p.dominanceSignal === 'strong_player_present') {
      boosts['PREMIUM_REPOSITIONING'] = (boosts['PREMIUM_REPOSITIONING'] ?? 0) + 5
    }
    const u = signals['urbanYouth']
    if (u && u.dominanceSignal === 'strong_player_present') {
      boosts['INCREASE_PROMOTION'] = (boosts['INCREASE_PROMOTION'] ?? 0) + 5
    }
    const b = signals['budgetFamilies']
    if (b && b.consecutiveGrowthRounds >= 2) {
      boosts['DEFEND_SHELF_SPACE'] = (boosts['DEFEND_SHELF_SPACE'] ?? 0) + 6
    }
    // Stage 6.1 Part 2: Escalation — NoodleKing's scale allows distribution-led escalation
    if (b && b.consecutiveGrowthRounds >= 3) {
      boosts['ESCALATION_DISTRIBUTION_PUSH'] = (boosts['ESCALATION_DISTRIBUTION_PUSH'] ?? 0) + 12
    }
    if (p && p.consecutiveGrowthRounds >= 3) {
      boosts['ESCALATION_REPOSITION'] = (boosts['ESCALATION_REPOSITION'] ?? 0) + 10
    }
    if (u && u.consecutiveGrowthRounds >= 3) {
      boosts['ESCALATION_PROMOTION_BLITZ'] = (boosts['ESCALATION_PROMOTION_BLITZ'] ?? 0) + 11
    }
  }

  return boosts
}

// ============================================================================
// MAIN: COMPUTE COMPETITOR STATES FOR A GIVEN ROUND
// ============================================================================

const COMPETITOR_IDS = ['noodleking', 'zapbites', 'deshimeal']
const COMPETITOR_DISPLAY_NAMES: Record<string, string> = {
  noodleking: 'NoodleKing (Leader)',
  zapbites: 'ZapBites (Challenger)',
  deshimeal: 'DeshiMeal (Budget)',
}

/**
 * Compute the full competitor state for each competitor at the given round.
 *
 * @param targetRound - The round to compute states for (1-6)
 * @param priorPlayerOutcomes - Array of player SimulationOutcome for rounds
 *   prior to targetRound. priorPlayerOutcomes[0] = round 1 outcome, etc.
 *   Competitors react to these observable signals.
 *
 * @returns Array of CompetitorState objects at the target round.
 */
export function computeCompetitorStates(
  targetRound: number,
  priorPlayerOutcomes: any[],
): CompetitorState[] {
  // Start from initial states
  let states: CompetitorState[] = COMPETITOR_IDS.map(id => ({
    ...INITIAL_STATES[id],
    actionLog: [],
  }))

  // Simulate forward from round 1 to targetRound
  for (let round = 1; round <= targetRound; round++) {
    const newStates: CompetitorState[] = []

    for (let ci = 0; ci < COMPETITOR_IDS.length; ci++) {
      const state = states[ci]
      const id = state.id
      const profile = COMPETITOR_PROFILES.find(p => p.id === id)!
      const filter = IDENTITY_FILTERS[id]
      const agenda = AUTONOMOUS_AGENDAS[id]?.[round - 1]

      // Extract observable signals from the PREVIOUS round's player outcome
      // (competitors react to what happened, not what is happening)
      const prevOutcome = round >= 2 ? priorPlayerOutcomes[round - 2] : null
      const currOutcomeForSignals = priorPlayerOutcomes[round - 1] ?? null

      const signals = extractObservableSignals(
        currOutcomeForSignals,
        prevOutcome,
        round,
        states, // current competitor states for inter-competitor awareness
        id,
      )

      // Select action through the decision process
      const { action } = selectAction(state, signals, profile, filter, agenda, ci, round)

      // Execute the action
      const rng = mulberry32(makeSeed(ci, round, 137))
      const newState = executeAction(state, action, filter, round, rng)

      newStates.push(newState)
    }

    states = newStates
  }

  return states
}

/**
 * Get competitor positions formatted for the perceptual map display.
 * Drop-in replacement for the old static COMPETITOR_TRAJECTORIES system.
 *
 * @param round - Current round number (0 for Year-0, 1-6 for active rounds)
 * @param priorPlayerOutcomes - Player outcomes from prior rounds
 */
export function getReactiveCompetitorPositions(
  round: number,
  priorPlayerOutcomes: any[] = [],
): { name: string; x: number; y: number; history: { x: number; y: number; round: number }[] }[] {
  if (round <= 0) {
    // Year-0: initial positions, no reactions yet
    return COMPETITOR_IDS.map(id => ({
      name: COMPETITOR_DISPLAY_NAMES[id],
      x: INITIAL_STATES[id].perceptualX,
      y: INITIAL_STATES[id].perceptualY,
      history: [],
    }))
  }

  // Compute states up to the current round
  const finalStates = computeCompetitorStates(round, priorPlayerOutcomes)

  // Build history: compute states for each intermediate round
  // This is deterministic so we can recompute safely
  const histories: Record<string, { x: number; y: number; round: number }[]> = {}
  COMPETITOR_IDS.forEach(id => { histories[id] = [] })

  for (let r = 1; r < round; r++) {
    const intermediateStates = computeCompetitorStates(r, priorPlayerOutcomes.slice(0, r))
    for (const state of intermediateStates) {
      histories[state.id].push({ x: state.perceptualX, y: state.perceptualY, round: r })
    }
  }

  return finalStates.map(state => ({
    name: COMPETITOR_DISPLAY_NAMES[state.id],
    x: state.perceptualX,
    y: state.perceptualY,
    history: histories[state.id],
  }))
}

/**
 * Get the action logs for all competitors up to a given round.
 * Useful for Stage 5 dynamic briefings and Stage 9 strategic memory.
 */
export function getCompetitorActionLogs(
  round: number,
  priorPlayerOutcomes: any[] = [],
): Record<string, CompetitorAction[]> {
  if (round <= 0) return {}
  const states = computeCompetitorStates(round, priorPlayerOutcomes)
  const logs: Record<string, CompetitorAction[]> = {}
  for (const state of states) {
    logs[state.id] = state.actionLog
  }
  return logs
}

/**
 * Get the full competitor state for use in diagnostics, testing, or future
 * Stage 5 briefing generation. These states are HIDDEN from participants.
 */
export function getCompetitorStatesForDiagnostics(
  round: number,
  priorPlayerOutcomes: any[] = [],
): CompetitorState[] {
  if (round <= 0) return COMPETITOR_IDS.map(id => ({ ...INITIAL_STATES[id], actionLog: [] }))
  return computeCompetitorStates(round, priorPlayerOutcomes)
}

// Export for testing
export { INITIAL_STATES, IDENTITY_FILTERS, AUTONOMOUS_AGENDAS, ACTION_TEMPLATES, COMPETITOR_IDS, COMPETITOR_DISPLAY_NAMES }
export { mulberry32, makeSeed }
