// lib/market-map.ts
// Stage 3: Perceptual Map as Core Mechanic
// ==========================================
// Coordinate convention (matching visual labels and COMPETITOR_TRAJECTORIES):
//   X-axis: Traditional (0) -----> Modern / Healthy (100)
//   Y-axis: Affordable (0) -----> Premium (100)
//
// This file is the single source of truth for map positioning data.

import { SEGMENT_PROFILES, type SegmentKey } from './research-products'

// ==============================
// COMPETITOR PROFILES (Stage 4 hook)
// ==============================

export interface CompetitorProfile {
  id: string
  name: string            // Full name with archetype label, matches COMPETITOR_TRAJECTORIES keys
  displayName: string     // Short label for map dots
  archetype: string       // Strategic archetype descriptor
  objectiveFunction: string  // What drives this competitor's decisions
  positioningTendency: string  // How they tend to move on the map
  strengths: string[]
  vulnerabilities: string[]
  trajectoryRationale: string[]  // Per-round strategic logic (R1-R6)
}

export const COMPETITOR_PROFILES: CompetitorProfile[] = [
  {
    id: 'noodleking',
    name: 'NoodleKing (Leader)',
    displayName: 'NoodleKing',
    archetype: 'Legacy Market Leader',
    objectiveFunction: 'Maximize volume share while protecting price premium. Responds to share loss with defensive spending, responds to health trends with sub-brands rather than core reformulation.',
    positioningTendency: 'Gravitates toward center-traditional, resists moving too far modern. Defends premium position aggressively in crisis but recovers toward heritage positioning.',
    strengths: [
      'Dominant distribution network (75% urban, 60% rural)',
      'Highest unaided brand recall in category',
      'Deep retail relationships and shelf-space control',
      'Ability to launch sub-brands quickly',
    ],
    vulnerabilities: [
      'Slow to respond to health and wellness trends',
      'Brand perceived as "parents brand" by under-25s',
      'Heavy TV ad dependency in increasingly digital market',
      'Sub-brand launches dilute rather than strengthen core identity',
    ],
    trajectoryRationale: [
      'R1: Dominant traditional player, mid-price. Launches new masala variant, increases TV spend.',
      'R2: Raises prices 5%, holds steady. Tests waters with small digital campaign.',
      'R3: Launches "NoodleKing Lite" health sub-brand. Significant shift toward modern positioning.',
      'R4: Crisis round. Heavy discounting to protect volume. Brand equity erodes. Drops toward affordable.',
      'R5: Major revival campaign emphasizing heritage and trust. Attempts to recover premium positioning.',
      'R6: Acquires regional player, expands portfolio. Solidifies as diversified leader.',
    ],
  },
  {
    id: 'zapbites',
    name: 'ZapBites (Challenger)',
    displayName: 'ZapBites',
    archetype: 'Premium Health Challenger',
    objectiveFunction: 'Maximize margin per unit through premium positioning. Prioritizes brand perception over volume. Will sacrifice distribution breadth for positioning clarity.',
    positioningTendency: 'Consistently moves toward upper-right (premium + modern). Rarely discounts. Uses health and sustainability as positioning wedges against legacy players.',
    strengths: [
      'Strong perception among health-conscious and young professional segments',
      'Influencer network and digital-first marketing',
      'Clean-label product formulation (genuine differentiator)',
      'Quick-commerce and e-commerce distribution strength',
    ],
    vulnerabilities: [
      'Tiny rural presence (under 5% rural retail)',
      'Premium pricing limits total addressable market',
      'Brand awareness still below 30% nationally',
      'Vulnerable to legacy player health sub-brands crowding their space',
    ],
    trajectoryRationale: [
      'R1: Fitness influencer campaign, launches premium oats line. Already modern and premium.',
      'R2: "Clean Label" organic at 40% premium. Pushes further into premium-health territory.',
      'R3: Quick-commerce expansion, aggressive sampling. Broadens reach without sacrificing position.',
      'R4: Doubles down on quality and safety messaging during crisis. Holds premium position firmly.',
      'R5: Sustainable packaging, carbon-neutral certification. Peak modern positioning.',
      'R6: International expansion diverts domestic investment. Slight retreat from peak.',
    ],
  },
  {
    id: 'deshimeal',
    name: 'DeshiMeal (Budget)',
    displayName: 'DeshiMeal',
    archetype: 'Value/Budget Incumbent',
    objectiveFunction: 'Maximize unit volume through lowest possible price point. Competes primarily on availability and affordability. Distribution depth in rural markets is core advantage.',
    positioningTendency: 'Anchored in affordable-traditional quadrant. Occasional misguided premium attempts that confuse brand identity. Returns to value positioning after failed experiments.',
    strengths: [
      'Lowest cost-per-serve in category',
      'Deep rural distribution (sachet format in village shops)',
      'Strong brand familiarity among budget and rural segments',
      'Supply chain optimized for low-cost production',
    ],
    vulnerabilities: [
      'Zero premium brand equity, purely transactional relationship',
      'Cannot compete on quality or innovation',
      'Vulnerable to commodity price shocks (raw material costs)',
      'Brand identity confusion when attempting premium moves',
    ],
    trajectoryRationale: [
      'R1: Deep rural discounts, Rs 5 sachets. Anchored as budget-traditional.',
      'R2: Aggressive rural expansion, holds prices flat. Deepens affordable position.',
      'R3: Supply chain disruptions, loses 2% share. Holds position by inertia.',
      'R4: Gains 3% share as consumers trade down in crisis. Pure price advantage.',
      'R5: Attempts premium with "Gold" line. Confusing jump toward premium-modern.',
      'R6: Abandons premium experiment. Repositions as "value-for-money" at slightly higher point.',
    ],
  },
]

// Lookup helper for Stage 4+
export function getCompetitorProfile(id: string): CompetitorProfile | undefined {
  return COMPETITOR_PROFILES.find(c => c.id === id)
}

// ==============================
// SEGMENT MAP POSITIONS
// ==============================
// Conceptual justification for each segment's coordinates on the
// X: Traditional(0)->Modern(100), Y: Affordable(0)->Premium(100) map.

export interface SegmentMapData {
  key: string
  anonymousLabel: string  // Shown before research reveals identity
  baseSize: number        // Percentage of total market
  position: { x: number; y: number }
  justification: string   // WHY this segment sits here (not shown to participants)
  roundDrift: { dx: number; dy: number }[]  // Per-round position drift (Stage 3: static; Stage 6: computed)
}

export const SEGMENT_MAP_DATA: SegmentMapData[] = [
  {
    key: 'budgetFamilies',
    anonymousLabel: 'Cluster A',
    baseSize: 30,
    position: { x: 20, y: 18 },
    justification: 'Budget Families occupy the affordable-traditional quadrant. Their primary purchase driver is price-per-serve, making them deeply affordable (y=18). They prefer familiar, time-tested flavors and formats over innovation (x=20). The largest segment at 35% share, they anchor the bottom-left. DeshiMeal (Budget) lives near this cluster because it serves them directly.',
    roundDrift: [
      { dx: 0, dy: 0 },
      { dx: 0, dy: -1 },
      { dx: 1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: -1, dy: -1 },
      { dx: 0, dy: 0 },
    ],
  },
  {
    key: 'urbanYouth',
    anonymousLabel: 'Cluster B',
    baseSize: 25,
    position: { x: 68, y: 32 },
    justification: 'Urban Youth sit in the modern-affordable zone. They are digital natives who value trendy packaging, social media presence, and quick-commerce availability (x=68, very modern). However, they are highly price-sensitive and deal-responsive, rarely willing to pay premium prices (y=32). They drive adoption of new formats and flavors but switch brands for a Rs 5 difference. The gap between their modernity and their budget creates strategic tension for brands.',
    roundDrift: [
      { dx: 0, dy: 0 },
      { dx: 2, dy: 0 },
      { dx: 1, dy: 1 },
      { dx: -1, dy: -2 },
      { dx: 2, dy: 1 },
      { dx: 1, dy: 0 },
    ],
  },
  {
    key: 'healthConscious',
    anonymousLabel: 'Cluster C',
    baseSize: 20,
    position: { x: 75, y: 65 },
    justification: 'Health-Conscious Adults are the most health-oriented segment (x=75), anchoring the modern/healthy zone. They willingly pay 30-40% more for products they trust as healthier (y=65, solidly premium). They care about transparent labeling, certifications, and clean ingredients. ZapBites (Challenger) has positioned itself to serve this segment. This is the fastest-growing segment, reflecting broader consumer health trends in urban India.',
    roundDrift: [
      { dx: 0, dy: 0 },
      { dx: 1, dy: 1 },
      { dx: 2, dy: 2 },
      { dx: 1, dy: 1 },
      { dx: 2, dy: 2 },
      { dx: 1, dy: 1 },
    ],
  },
  {
    key: 'ruralLoyalists',
    anonymousLabel: 'Cluster D',
    baseSize: 10,
    position: { x: 12, y: 22 },
    justification: 'Rural Loyalists are the most traditional segment in the market (x=12). They trust legacy brands built over decades of village-shop presence and rely on word-of-mouth rather than advertising. Slightly less price-driven than Budget Families (y=22) because brand trust outweighs pure price comparison. Their small size (10%) belies their strategic importance: winning rural loyalty creates a defensible position that premium challengers cannot easily attack.',
    roundDrift: [
      { dx: 0, dy: 0 },
      { dx: 0, dy: 0 },
      { dx: 0, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 0 },
      { dx: 1, dy: 0 },
    ],
  },
  {
    key: 'premiumFoodies',
    anonymousLabel: 'Cluster E',
    baseSize: 15,
    position: { x: 58, y: 78 },
    justification: 'Premium Foodies anchor the premium zone (y=78). They are aspirational consumers who view food as experience, not sustenance. Moderately modern in orientation (x=58) -- they care more about quality, packaging, and brand story than about health certifications specifically. This segment represents the highest revenue-per-customer opportunity but is relatively small (15%). No current competitor fully owns this space, creating a structural gap that attentive participants may notice.',
    roundDrift: [
      { dx: 0, dy: 0 },
      { dx: 1, dy: 1 },
      { dx: 1, dy: 2 },
      { dx: -1, dy: -3 },
      { dx: 2, dy: 2 },
      { dx: 1, dy: 1 },
    ],
  },
]

// Engine segment names -> canonical keys mapping
export const ENGINE_SEGMENT_TO_KEY: Record<string, string> = {
  'Budget Families': 'budgetFamilies',
  'Urban Students': 'urbanYouth',
  'Health Seekers': 'healthConscious',
  'Rural Loyalists': 'ruralLoyalists',
  'Young Professionals': 'premiumFoodies',
}

// Reverse mapping: canonical key -> display name (revealed after research)
export const SEGMENT_KEY_TO_NAME: Record<string, string> = {
  budgetFamilies: 'Budget Families',
  urbanYouth: 'Urban Youth (18-28)',
  healthConscious: 'Health-Conscious Adults',
  ruralLoyalists: 'Rural Loyalists',
  premiumFoodies: 'Premium Foodies',
}

// ==============================
// OPPORTUNITY DENSITY
// ==============================

function gaussianProximity(px: number, py: number, cx: number, cy: number, sigma: number): number {
  const dx = px - cx
  const dy = py - cy
  return Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma))
}

/**
 * Compute opportunity density at a grid of points across the map.
 * Returns a 2D array [rows][cols] of density values normalized to [0, 1].
 *
 * opportunity(x,y) = sum_segments( size * growthRate * proximity(x,y,segment) )
 *                    / (1 + competitorDensity(x,y))
 */
export function computeOpportunityDensity(
  segments: { x: number; y: number; size: number; growth: number }[],
  competitors: { x: number; y: number }[],
  gridSize: number = 20,
  sigma: number = 18,
): number[][] {
  const grid: number[][] = []
  let maxVal = 0

  for (let row = 0; row < gridSize; row++) {
    grid[row] = []
    for (let col = 0; col < gridSize; col++) {
      const px = (col / (gridSize - 1)) * 100
      const py = (row / (gridSize - 1)) * 100

      // Segment attractiveness
      let segmentPull = 0
      for (const seg of segments) {
        const prox = gaussianProximity(px, py, seg.x, seg.y, sigma)
        const growthFactor = Math.max(seg.growth + 1, 0.2)
        segmentPull += seg.size * growthFactor * prox
      }

      // Competitor pressure
      let competitorPressure = 0
      for (const comp of competitors) {
        competitorPressure += gaussianProximity(px, py, comp.x, comp.y, sigma * 0.8)
      }

      const value = segmentPull / (1 + competitorPressure * 2)
      grid[row][col] = value
      if (value > maxVal) maxVal = value
    }
  }

  // Normalize to [0, 1]
  if (maxVal > 0) {
    for (let row = 0; row < gridSize; row++) {
      for (let col = 0; col < gridSize; col++) {
        grid[row][col] /= maxVal
      }
    }
  }

  return grid
}

// ============================================================================
// STAGE 6.1 PART 1: MOMENTUM-RESPONSIVE PERCEPTUAL DRIFT
// ============================================================================
// When a segment's market conditions are strong or weak, consumer perception
// shifts subtly in the segment's natural drift direction. This communicates
// that markets evolve — consumers change, not just firms.
//
// Scale: Math.tanh(m * 0.3) ≈ ±0.93 at m=±4, so momentum drift contribution
// is at most ±(0.93 * 0.8) ≈ ±0.74 per axis per round. Gradual, bounded,
// deterministic, and explainable.

const SEGMENT_MOMENTUM_DRIFT: Record<string, { dx: number; dy: number }> = {
  healthConscious: { dx: 0.5, dy: 0.6 },  // Strong health momentum → more premium + more modern
  urbanYouth:      { dx: 0.8, dy: 0.0 },  // Digital buzz → more modern, price stays
  budgetFamilies:  { dx: 0.0, dy: -0.6 }, // Value anxiety (negative momentum) → more value-seeking
  premiumFoodies:  { dx: 0.3, dy: 0.7 },  // Premium activity → more aspirational
  ruralLoyalists:  { dx: 0.0, dy: 0.0 },  // Anchored — tradition resists perceptual shift
}

/**
 * Get segment positions for a given round, applying cumulative drift.
 *
 * @param roundNumber - current round (1-6)
 * @param dynamicSizeModifiers - optional Stage 6 modifiers from segment momentum,
 *   added to the static size so segments visually grow/shrink with market forces
 * @param segmentMomentum - optional Stage 6.1 prior-round momentum, drives subtle
 *   perceptual drift so consumer perception evolves with market conditions
 */
export function getSegmentPositions(
  roundNumber: number,
  dynamicSizeModifiers?: Record<string, number>,
  segmentMomentum?: Record<string, number>,
): { key: string; x: number; y: number; size: number; anonymousLabel: string }[] {
  return SEGMENT_MAP_DATA.map(seg => {
    let x = seg.position.x
    let y = seg.position.y
    // Apply cumulative static drift up to current round
    const maxIdx = Math.min(roundNumber, seg.roundDrift.length)
    for (let i = 0; i < maxIdx; i++) {
      x += seg.roundDrift[i].dx
      y += seg.roundDrift[i].dy
    }
    // Stage 6.1 Part 1: Momentum-responsive perceptual drift.
    // The segment's perceived position shifts when strong market forces are active.
    // Uses Math.tanh for smooth, bounded adjustment (never exceeds ±0.75 per axis).
    if (segmentMomentum?.[seg.key] !== undefined) {
      const momentum = segmentMomentum[seg.key]
      const dir = SEGMENT_MOMENTUM_DRIFT[seg.key] ?? { dx: 0, dy: 0 }
      const scale = Math.tanh(momentum * 0.3) * 0.8
      x += dir.dx * scale
      y += dir.dy * scale
    }
    // Compute cumulative growth for size adjustment
    const profile = SEGMENT_PROFILES[seg.key as SegmentKey]
    let size = seg.baseSize
    if (profile) {
      const growthSlice = profile.roundGrowth.slice(0, roundNumber)
      size += growthSlice.reduce((a, b) => a + b, 0)
    }
    // Stage 6: Apply dynamic size modifier from segment momentum
    if (dynamicSizeModifiers?.[seg.key] !== undefined) {
      size += dynamicSizeModifiers[seg.key]
    }
    return {
      key: seg.key,
      x: Math.max(2, Math.min(98, x)),
      y: Math.max(2, Math.min(98, y)),
      size: Math.max(3, Math.round(size * 10) / 10),
      anonymousLabel: seg.anonymousLabel,
    }
  })
}

/**
 * Determine which segments have been researched (via Segment Deep Dive)
 * by examining all purchased reports across all rounds.
 */
export function getResearchedSegments(allRoundOutcomes: any[]): Set<string> {
  const researched = new Set<string>()
  for (const roundOutcome of allRoundOutcomes) {
    const reports = roundOutcome?.purchasedReports || []
    for (const report of reports) {
      if (report.productId === 'segment_deep_dive' && report.segmentKey) {
        researched.add(report.segmentKey)
      }
    }
  }
  return researched
}

/**
 * Get current round growth rate for a segment (used in opportunity density)
 */
export function getSegmentGrowthRate(segmentKey: string, roundNumber: number): number {
  const profile = SEGMENT_PROFILES[segmentKey as SegmentKey]
  if (!profile) return 0
  return profile.roundGrowth[roundNumber] ?? 0
}
