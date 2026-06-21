// ==============================
// STAGE 2: Market Intelligence System
// ==============================
// Research is not a reward, not a hint system, not a recommendation engine.
// Research costs resources, costs attention, reduces uncertainty (never eliminates it),
// and often raises new questions rather than providing answers.
// Research NEVER directly affects simulation outcomes.
// The causal chain: Research -> Better Information -> Better Decisions -> Better Outcomes

import type { DecisionInput } from './simulation-engine'

// ==============================
// TYPES
// ==============================

export interface ResearchProduct {
  id: string
  name: string
  description: string
  cost: number
  category: 'customer' | 'brand' | 'competitive' | 'channel' | 'sentiment'
  icon: string
}

export interface ResearchOrder {
  productId: string
  orderPosition: number // 1 = first pick, 2 = second pick
  cost: number
  segmentSelected?: string // only for segment_deep_dive
  orderedAt: number // timestamp ms
}

// --- Report data types ---

export interface ConsumerPulseData {
  segments: { name: string; size: string; satisfaction: number; trend: 'growing' | 'stable' | 'declining' }[]
  topPreference: string
  footnote: string
  // Stage 6.1 Part 3: Qualitative ownership signals — inferential, not exact.
  // Participants learn about segment dynamics through research, not dashboards.
  ownershipSignals?: { segmentKey: string; signal: string }[]
}

export interface BrandHealthData {
  players: { label: string; awareness: number; consideration: number; preference: number; perceivedAs: string }[]
  positioningIntent: string
  consumerPerception: string
  perceptionGap: 'LOW' | 'MODERATE' | 'HIGH'
  trendData: { rounds: number[]; awareness: number[]; consideration: number[] } | null
}

export interface SegmentDeepDiveData {
  segmentName: string
  size: string
  growth: string
  priceSensitivity: string
  priceSensitivityDetail: string
  preferredChannels: { channel: string; pct: number }[]
  brandLoyalty: string
  brandLoyaltyScore: number
  yourShare: number
  leaderShare: number
  unmetNeeds: string[]
  trustDrivers: string[]
  purchaseBarriers: string[]
  // Stage 6.1 Part 3: Competitive ownership context — qualitative, not numerical.
  // Helps participant infer their competitive position without seeing engine internals.
  ownershipContext?: string
}

export interface CompetitiveIntelData {
  competitors: {
    name: string
    marketingSpend: 'LOW' | 'MEDIUM' | 'MEDIUM-HIGH' | 'HIGH'
    distributionFocus: string
    recentMove: string
    shareTrend: string
  }[]
}

export interface ChannelAuditData {
  channels: {
    channel: string
    yourRevPct: number
    marketGrowth: string
    efficiency: number // 1-4 stars
  }[]
  footnote: string
}

export interface SocialListeningData {
  sentiment: { positive: number; neutral: number; negative: number }
  themes: { theme: string; implication: string }[]
  emergingSignal: string
  signalConfidence: 'LOW' | 'MODERATE'
}

export interface PurchasedReport {
  productId: string
  title: string
  orderPosition: number
  cost: number
  noveltyScore: number // 1.0 = full novelty; future: diminishes with repeated purchase
  purchaseCount: number // how many times bought across all rounds (for fatigue tracking)
  segmentKey?: string // Stage 3: tracks which segment was researched (for map enrichment)
  data: ConsumerPulseData | BrandHealthData | SegmentDeepDiveData | CompetitiveIntelData | ChannelAuditData | SocialListeningData
}

// ==============================
// PRODUCT CATALOG
// ==============================

export const RESEARCH_PRODUCTS: ResearchProduct[] = [
  { id: 'consumer_pulse', name: 'Consumer Pulse', description: 'Segment-level satisfaction, growth trends, and top stated preferences.', cost: 10, category: 'customer', icon: '\u{1F4CA}' },
  { id: 'brand_health', name: 'Brand Health Tracker', description: 'Awareness, consideration, preference, and perceived position vs. competitors.', cost: 12, category: 'brand', icon: '\u{1F3AF}' },
  { id: 'segment_deep_dive', name: 'Segment Deep Dive', description: 'Comprehensive profile of ONE chosen segment: size, growth, price sensitivity, channels, loyalty, unmet needs, trust drivers, purchase barriers.', cost: 16, category: 'customer', icon: '\u{1F50D}' },
  { id: 'competitive_intel', name: 'Competitive Intelligence', description: 'Estimated competitor spend patterns, channel focus, recent moves, and share trends.', cost: 14, category: 'competitive', icon: '\u{1F575}' },
  { id: 'channel_audit', name: 'Channel Performance Audit', description: 'Distribution efficiency by channel, revenue split, and market growth rates.', cost: 12, category: 'channel', icon: '\u{1F4E6}' },
  { id: 'social_listening', name: 'Social Listening', description: 'Consumer sentiment ratio, conversation themes about your brand, and an emerging category signal.', cost: 8, category: 'sentiment', icon: '\u{1F4F1}' },
]

export const MAX_REPORTS_PER_ROUND = 2

// ==============================
// SEGMENT PROFILES (static market structure)
// ==============================

export const SEGMENT_KEYS = ['urbanYouth', 'healthConscious', 'budgetFamilies', 'premiumFoodies', 'ruralLoyalists'] as const
export type SegmentKey = typeof SEGMENT_KEYS[number]

export const SEGMENT_PROFILES: Record<SegmentKey, {
  name: string; baseSize: number; priceSensitivity: string; priceSensitivityDetail: string
  channelPreferences: { channel: string; pct: number }[]
  loyaltyBase: number; loyaltyLabel: string
  trustDrivers: string[]; purchaseBarriers: string[]; unmetNeeds: string[]
  roundGrowth: number[] // per round trend (+/-/0)
}> = {
  ruralLoyalists: {
    name: 'Rural Loyalists',
    baseSize: 10,
    priceSensitivity: 'MODERATE',
    priceSensitivityDetail: 'Will pay fair price for brands they trust but resist unfamiliar products at any price.',
    channelPreferences: [
      { channel: 'Rural Retail', pct: 65 }, { channel: 'Urban Retail', pct: 20 },
      { channel: 'E-commerce', pct: 10 }, { channel: 'Quick Commerce', pct: 5 },
    ],
    loyaltyBase: 78, loyaltyLabel: 'VERY HIGH',
    trustDrivers: ['Decades of consistent product quality and availability', 'Recommendations from family and community members', 'Familiar packaging and branding on local shop shelves'],
    purchaseBarriers: ['Unfamiliar brand names or foreign-sounding products', 'Products not available in village general stores', 'Packaging or messaging that feels urban-centric'],
    unmetNeeds: ['Regional language on packaging and promotions', 'Family-size packs at village-friendly price points', 'Flavors that complement regional staple foods (rice, roti)'],
    roundGrowth: [0, 0, 0, -1, 0, 1],
  },
  urbanYouth: {
    name: 'Urban Youth (18-28)',
    baseSize: 28,
    priceSensitivity: 'HIGH',
    priceSensitivityDetail: 'Will switch brands for a Rs 5 difference. Extremely deal-responsive.',
    channelPreferences: [
      { channel: 'Quick Commerce', pct: 42 }, { channel: 'E-commerce', pct: 30 },
      { channel: 'Urban Retail', pct: 22 }, { channel: 'Rural Retail', pct: 6 },
    ],
    loyaltyBase: 25, loyaltyLabel: 'LOW',
    trustDrivers: ['Social proof and peer recommendations', 'Trendy, modern packaging design', 'Active digital and social media presence'],
    purchaseBarriers: ['Premium pricing without perceived cool factor', 'Unavailability on food delivery apps', 'Brand perceived as "for older people"'],
    unmetNeeds: ['Convenient single-serve formats for on-the-go', 'Bold, experimental, and limited-edition flavors', 'Eco-friendly or recyclable packaging'],
    roundGrowth: [0, 2, 1, -1, 2, 1],
  },
  healthConscious: {
    name: 'Health-Conscious Adults (25-45)',
    baseSize: 22,
    priceSensitivity: 'LOW',
    priceSensitivityDetail: 'Willing to pay 30-40% more for products they trust as healthier.',
    channelPreferences: [
      { channel: 'E-commerce', pct: 36 }, { channel: 'Urban Retail', pct: 33 },
      { channel: 'Quick Commerce', pct: 22 }, { channel: 'Rural Retail', pct: 9 },
    ],
    loyaltyBase: 55, loyaltyLabel: 'MODERATE-HIGH',
    trustDrivers: ['Transparent ingredient labeling', 'Third-party health certifications or endorsements', 'Consistent product quality over time'],
    purchaseBarriers: ['Perception of instant noodles as unhealthy category', 'Lack of clear nutritional information on pack', 'Artificial flavoring or preservative concerns'],
    unmetNeeds: ['High-protein or fortified instant meal options', 'Low-sodium versions that retain full flavor', 'Clean-label products with recognizable ingredients'],
    roundGrowth: [0, 1, 3, 2, 3, 2],
  },
  budgetFamilies: {
    name: 'Budget Families',
    baseSize: 35,
    priceSensitivity: 'VERY HIGH',
    priceSensitivityDetail: 'Primary purchase driver is price-per-serve. Any increase triggers switching.',
    channelPreferences: [
      { channel: 'Rural Retail', pct: 40 }, { channel: 'Urban Retail', pct: 36 },
      { channel: 'E-commerce', pct: 14 }, { channel: 'Quick Commerce', pct: 10 },
    ],
    loyaltyBase: 62, loyaltyLabel: 'HIGH',
    trustDrivers: ['Consistent value for money', 'Family-size or multi-pack options', 'Long-standing shelf presence and brand familiarity'],
    purchaseBarriers: ['Any price increase, however small', 'Reduced pack sizes (shrinkflation)', 'Unfamiliar brand names'],
    unmetNeeds: ['Multi-pack economy bundles with variety', 'Nutritious options that children enjoy at budget prices', 'Regional flavor variants matching local taste preferences'],
    roundGrowth: [0, 0, -1, 1, -1, 0],
  },
  premiumFoodies: {
    name: 'Premium Foodies (30-50)',
    baseSize: 15,
    priceSensitivity: 'VERY LOW',
    priceSensitivityDetail: 'Price is not a barrier. Will pay Rs 80+ for a genuinely differentiated experience.',
    channelPreferences: [
      { channel: 'Urban Retail', pct: 38 }, { channel: 'E-commerce', pct: 30 },
      { channel: 'Quick Commerce', pct: 27 }, { channel: 'Rural Retail', pct: 5 },
    ],
    loyaltyBase: 45, loyaltyLabel: 'MODERATE',
    trustDrivers: ['Exceptional taste and product quality', 'Brand story, heritage, and authenticity', 'Premium retail presence and shelf placement'],
    purchaseBarriers: ['Perception as mass-market or commodity product', 'Lack of gourmet positioning or packaging', 'Poor or generic flavor profiles'],
    unmetNeeds: ['Restaurant-quality instant dining experience', 'Artisanal, limited-edition, or chef-collaboration flavors', 'Gift-worthy premium packaging'],
    roundGrowth: [0, 1, 2, -2, 2, 1],
  },
}

// Brand names by role
const ROLE_BRAND: Record<string, string> = { startup: 'TazzMaggi', leader: 'MasalaPop', declining: 'DesiCrunch' }
const ALL_BRANDS = ['MasalaPop', 'TazzMaggi', 'DesiCrunch']

// ==============================
// STAGE 6.1 PART 3: OWNERSHIP SIGNAL HELPERS
// ==============================
// These helpers translate raw engine ownership data into qualitative research
// language. Rule: no raw percentages or internal metric names exposed to players.
// Players learn about market dynamics through inference, not dashboards.

const SEGMENT_DISPLAY_NAMES: Record<string, string> = {
  healthConscious: 'Health-Conscious Adults',
  urbanYouth: 'Urban Youth',
  budgetFamilies: 'Budget Families',
  premiumFoodies: 'Premium Foodies',
  ruralLoyalists: 'Rural Loyalists',
}

const COMPETITOR_DISPLAY_NAMES: Record<string, string> = {
  noodleking: 'NoodleKing',
  zapbites: 'ZapBites',
  deshimeal: 'DeshiMeal',
}

/**
 * Derive a qualitative consumer-pulse ownership signal for a single segment.
 * Returns null if there is nothing narratively interesting to surface.
 */
function deriveOwnershipSignal(segKey: string, record: any): string | null {
  const segName = SEGMENT_DISPLAY_NAMES[segKey] ?? segKey
  const participantShare = record.participantShare ?? 0
  const compShares = (record.competitorShares ?? {}) as Record<string, number>
  const dominanceLevel = record.dominanceLevel ?? 'none'
  const trend = record.trend ?? 'stable'
  const consGrowthRounds = record.consecutiveGrowthRounds ?? 0

  // Find if any competitor is substantially ahead
  const sortedComps = Object.entries(compShares).sort(([,a],[,b]) => b - a)
  const leadComp = sortedComps[0]
  const leadShare = leadComp ? leadComp[1] as number : 0
  const leadName = leadComp ? (COMPETITOR_DISPLAY_NAMES[leadComp[0]] ?? leadComp[0]) : null

  // Competitor dominance — surfaces when a rival clearly owns the segment
  if (leadName && leadShare > 28 && leadShare > participantShare * 1.8) {
    if (leadShare > 38) {
      return `${segName}: Consumers here increasingly associate the category with ${leadName}. Other brands appear to be secondary considerations for this group.`
    }
    return `${segName}: ${leadName} appears to have built a strong foothold with this segment. Consideration for alternatives is more limited than in other groups.`
  }

  // Player dominance
  if (dominanceLevel === 'dominant') {
    return `${segName}: Your brand appears to be a primary anchor for this segment's purchasing decisions. Repeat purchase intent signals here are strong.`
  }
  if (dominanceLevel === 'strong') {
    return `${segName}: Your brand is emerging as a serious consideration in this group. Consumer awareness appears to be accelerating across purchase cycles.`
  }
  if (dominanceLevel === 'moderate' && trend === 'growing') {
    return `${segName}: Your brand is gaining ground with this group. Early signals of repeat consideration are emerging.`
  }
  if (trend === 'growing' && consGrowthRounds >= 2) {
    return `${segName}: Your brand's presence here has grown for ${consGrowthRounds} consecutive periods. The direction appears consistent.`
  }
  if (trend === 'declining') {
    return `${segName}: Consumer consideration for your brand in this segment has softened recently. The pattern warrants attention.`
  }
  if (trend === 'emerging') {
    return `${segName}: Early-stage signals suggest this segment may be beginning to notice your brand for the first time.`
  }
  // Only surface contested segments with contested signal
  if (record.isContested) {
    return `${segName}: Multiple brands are actively competing for this segment. No clear leader has emerged yet.`
  }
  return null
}

/**
 * Derive a detailed ownership context narrative for a Segment Deep Dive report.
 * More granular than the Consumer Pulse signal — suitable for the full research view.
 */
function deriveDeepDiveOwnershipContext(segKey: string, record: any): string {
  const compShares = (record.competitorShares ?? {}) as Record<string, number>
  const participantShare = record.participantShare ?? 0
  const dom = record.dominanceLevel ?? 'none'
  const trend = record.trend ?? 'stable'

  const sortedComps = Object.entries(compShares).sort(([,a],[,b]) => b - a)
  const leadComp = sortedComps[0]
  const leadShare = leadComp ? leadComp[1] as number : 0
  const leadName = leadComp ? (COMPETITOR_DISPLAY_NAMES[leadComp[0]] ?? leadComp[0]) : null

  if (dom === 'dominant') {
    return `Your brand appears to be the primary consideration anchor for this segment. Competitive alternatives appear to be playing secondary roles in consumer decision-making here.`
  }
  if (dom === 'strong') {
    return `Your brand has established meaningful presence in this segment. Consumer consideration appears to be building across multiple purchase cycles — a sign of genuine preference, not trial.`
  }
  if (leadName && leadShare > 30 && leadShare > participantShare * 1.5) {
    return `${leadName} appears to have established the dominant mindshare position in this segment. Breaking through will require a clear, differentiated reason-to-consider — incremental improvements may not be sufficient.`
  }
  if (trend === 'growing') {
    return `Your brand's consideration trajectory in this segment is positive. The pattern suggests your recent decisions are resonating with this group's priorities.`
  }
  if (trend === 'declining') {
    return `Your brand's consideration here has softened. Compare your recent positioning decisions against this segment's stated trust drivers and purchase barriers.`
  }
  if (record.isContested) {
    return `Consideration is distributed across multiple brands in this segment. No single player has established a decisive advantage — the segment is still winnable with the right positioning.`
  }
  return `Your brand has limited footprint in this segment currently. Building consideration here requires sustained investment aligned with this group's specific unmet needs.`
}

// ==============================
// REPORT GENERATORS
// ==============================

interface ReportContext {
  outcomes: any
  decisions: DecisionInput
  roundNumber: number
  role: string
  priorRounds: { outcomes: any; decisions?: DecisionInput; researchOrders?: ResearchOrder[] }[]
}

// --- Consumer Pulse ---
function generateConsumerPulse(ctx: ReportContext): ConsumerPulseData {
  const segments = SEGMENT_KEYS.map(key => {
    const profile = SEGMENT_PROFILES[key]
    const share = ctx.outcomes.segmentShares?.[key] ?? 5
    // Satisfaction derived from player share + base (not prescriptive)
    const baseSat = key === 'premiumFoodies' ? 65 : key === 'healthConscious' ? 58 : key === 'urbanYouth' ? 52 : 45
    const shareBonus = Math.min(share * 0.25, 12)
    const roundVar = ((ctx.roundNumber * 7 + key.length * 3) % 9) - 4
    const satisfaction = Math.round(Math.min(Math.max(baseSat + shareBonus + roundVar, 25), 92))

    const growth = profile.roundGrowth[ctx.roundNumber] ?? 0
    const trend: 'growing' | 'stable' | 'declining' = growth > 0 ? 'growing' : growth < 0 ? 'declining' : 'stable'
    const cumGrowth = profile.roundGrowth.slice(0, ctx.roundNumber + 1).reduce((a, b) => a + b, 0)

    return {
      name: profile.name,
      size: `${profile.baseSize + cumGrowth}%`,
      satisfaction,
      trend,
    }
  })

  const TOP_PREFS: Record<number, string> = {
    1: 'Affordable and widely available options (38% of respondents)',
    2: 'Better quality at reasonable prices (42% of respondents)',
    3: 'Healthier instant food alternatives (35% of respondents)',
    4: 'Trusted brands during uncertain times (48% of respondents)',
    5: 'Good value with consistent quality (40% of respondents)',
    6: 'Innovation and variety in the category (37% of respondents)',
  }

  // Stage 6.1 Part 3: Ownership signals — qualitative inferences from engine ownership data.
  // No raw percentages. Participants learn about market dynamics through signal language.
  const ownershipData = ctx.outcomes.segmentOwnership ?? {}
  const ownershipSignals: { segmentKey: string; signal: string }[] = []
  for (const segKey of SEGMENT_KEYS) {
    const record = ownershipData[segKey as string]
    if (!record) continue
    const signal = deriveOwnershipSignal(segKey as string, record)
    if (signal) ownershipSignals.push({ segmentKey: segKey as string, signal })
  }

  return {
    segments,
    topPreference: TOP_PREFS[ctx.roundNumber] ?? TOP_PREFS[1],
    footnote: 'Satisfaction reflects overall category experience, not your brand specifically.',
    ownershipSignals: ownershipSignals.length > 0 ? ownershipSignals : undefined,
  }
}

// --- Brand Health Tracker ---
function generateBrandHealth(ctx: ReportContext): BrandHealthData {
  const myBrand = ROLE_BRAND[ctx.role] || 'TazzMaggi'
  const awareness = ctx.outcomes.awareness ?? 30
  const marketShare = ctx.outcomes.marketShare ?? 5

  // Derive consideration and preference from observable metrics
  const consideration = Math.round(awareness * (0.45 + marketShare / 180))
  const preference = Math.round(Math.min(consideration * (0.35 + marketShare / 120), marketShare * 1.8))

  // Perceived position from perceptual coordinates
  const pos = ctx.outcomes.perceptualPosition ?? { x: 0.5, y: 0.5 }
  const consumerPerception = describePosition(pos.x, pos.y)

  // Positioning intent from decisions
  const posIntent = typeof ctx.decisions.positioning === 'string'
    ? ctx.decisions.positioning
    : (ctx.decisions.positioning as any)?.primary ?? 'Trusted'

  // Perception gap
  const gapScore = getPerceptionGap(posIntent, pos.x, pos.y)
  const perceptionGap: 'LOW' | 'MODERATE' | 'HIGH' = gapScore < 0.25 ? 'LOW' : gapScore < 0.55 ? 'MODERATE' : 'HIGH'

  // Competitor data
  const competitors = (ctx.outcomes.competitorPositions ?? []).filter((c: any) => c.name !== myBrand).slice(0, 2)
  const players = [
    { label: 'You', awareness, consideration, preference, perceivedAs: consumerPerception },
    ...competitors.map((c: any) => {
      const compAwareness = c.name === 'MasalaPop' ? 78 + ctx.roundNumber : c.name === 'TazzMaggi' ? 32 + ctx.roundNumber * 2 : 42 + ctx.roundNumber
      const compConsideration = Math.round(compAwareness * 0.55)
      const compPreference = Math.round(compConsideration * 0.5)
      return {
        label: c.name,
        awareness: Math.min(compAwareness, 95),
        consideration: compConsideration,
        preference: compPreference,
        perceivedAs: describePosition(c.x, c.y),
      }
    }),
  ]

  // Trend data: only if brand_health was purchased in prior round
  let trendData: BrandHealthData['trendData'] = null
  const priorReport = findPriorReport(ctx.priorRounds, 'brand_health', ctx.roundNumber)
  if (priorReport) {
    const priorData = priorReport.data as BrandHealthData
    const priorYou = priorData.players.find(p => p.label === 'You')
    if (priorYou) {
      trendData = {
        rounds: [ctx.roundNumber - 1, ctx.roundNumber],
        awareness: [priorYou.awareness, awareness],
        consideration: [priorYou.consideration, consideration],
      }
    }
  }

  return { players, positioningIntent: posIntent, consumerPerception, perceptionGap, trendData }
}

// --- Segment Deep Dive ---
function generateSegmentDeepDive(ctx: ReportContext, segmentKey: string): SegmentDeepDiveData {
  const key = segmentKey as SegmentKey
  const profile = SEGMENT_PROFILES[key] || SEGMENT_PROFILES.urbanYouth
  const cumGrowth = profile.roundGrowth.slice(0, ctx.roundNumber + 1).reduce((a, b) => a + b, 0)
  const growthThisRound = profile.roundGrowth[ctx.roundNumber] ?? 0

  const yourShare = ctx.outcomes.segmentShares?.[key] ?? 5
  // Leader share estimate
  const leaderShares: Record<string, number> = {
    urbanYouth: 24 + ctx.roundNumber, healthConscious: 20 + ctx.roundNumber,
    budgetFamilies: 38 + ctx.roundNumber * 0.5, premiumFoodies: 28 + ctx.roundNumber,
    ruralLoyalists: 32 + ctx.roundNumber * 0.5,
  }
  const leaderShare = Math.round(leaderShares[key] ?? 25)

  // Loyalty adjusts slightly if player has been consistent in this segment
  let loyaltyAdj = 0
  if (ctx.priorRounds.length > 0) {
    const priorShare = ctx.priorRounds[ctx.priorRounds.length - 1]?.outcomes?.segmentShares?.[key] ?? 0
    if (priorShare > 0 && yourShare > priorShare) loyaltyAdj = 3
    else if (priorShare > 0 && yourShare < priorShare * 0.7) loyaltyAdj = -5
  }

  // Stage 6.1 Part 3: Competitive ownership context for this segment
  const segOwnershipRecord = ctx.outcomes.segmentOwnership?.[key]
  const ownershipContext = segOwnershipRecord
    ? deriveDeepDiveOwnershipContext(key, segOwnershipRecord)
    : undefined

  return {
    segmentName: profile.name,
    size: `${profile.baseSize + cumGrowth}%`,
    growth: growthThisRound > 0 ? `+${growthThisRound}% this round` : growthThisRound < 0 ? `${growthThisRound}% this round` : 'Stable this round',
    priceSensitivity: profile.priceSensitivity,
    priceSensitivityDetail: profile.priceSensitivityDetail,
    preferredChannels: profile.channelPreferences,
    brandLoyalty: profile.loyaltyLabel,
    brandLoyaltyScore: Math.min(100, Math.max(0, profile.loyaltyBase + loyaltyAdj)),
    yourShare: Math.round(yourShare * 10) / 10,
    leaderShare,
    unmetNeeds: profile.unmetNeeds,
    trustDrivers: profile.trustDrivers,
    purchaseBarriers: profile.purchaseBarriers,
    ownershipContext,
  }
}

// --- Competitive Intelligence ---
function generateCompetitiveIntel(ctx: ReportContext): CompetitiveIntelData {
  const myBrand = ROLE_BRAND[ctx.role] || 'TazzMaggi'
  const otherBrands = ALL_BRANDS.filter(b => b !== myBrand)

  const COMP_DATA: Record<string, { baseSpend: string; channels: string[]; moves: string[]; shareTrends: string[] }> = {
    MasalaPop: {
      baseSpend: 'HIGH',
      channels: ['Urban Retail dominance', 'Expanding quick commerce', 'Strong e-commerce presence'],
      moves: [
        'Maintaining premium pricing across all channels',
        'Testing influencer partnerships with food bloggers',
        'Launched a limited-edition regional flavor variant',
        'Increased trade promotions in response to market disruption',
        'Doubling down on quality messaging post-crisis',
        'Exploring health-positioned sub-brand',
      ],
      shareTrends: ['Stable at ~34%', 'Slight gain to ~35%', 'Holding ~34%', 'Under pressure, ~32%', 'Recovering to ~33%', 'Consolidating ~34%'],
    },
    TazzMaggi: {
      baseSpend: 'LOW',
      channels: ['E-commerce focused', 'Limited urban retail', 'Growing quick commerce trial'],
      moves: [
        'Aggressive digital advertising on social media',
        'Price reduction in select urban channels',
        'Partnering with campus canteens for sampling',
        'Cutting marketing spend to preserve cash',
        'Pivoting messaging to value proposition',
        'Testing rural market entry with economy SKU',
      ],
      shareTrends: ['Growing slowly from ~8%', 'Gained to ~9%', 'Holding ~9%', 'Pressured to ~7%', 'Rebuilding to ~8%', 'Stabilizing ~9%'],
    },
    DesiCrunch: {
      baseSpend: 'MEDIUM',
      channels: ['Strong rural retail', 'Moderate urban presence', 'Minimal e-commerce'],
      moves: [
        'Maintaining rural distribution network',
        'Increased retailer promotion intensity',
        'Reduced pack sizes to hold price points',
        'Emergency price cuts to protect rural base',
        'Refocused marketing on core family segment',
        'Testing premium variant in urban markets',
      ],
      shareTrends: ['Declining slowly from ~14%', 'Down to ~13%', 'Stabilizing ~12%', 'Sharp drop to ~10%', 'Partial recovery to ~11%', 'Holding ~11%'],
    },
  }

  const competitors = otherBrands.map(brand => {
    const data = COMP_DATA[brand]
    if (!data) return { name: brand, marketingSpend: 'MEDIUM' as const, distributionFocus: 'Multiple channels', recentMove: 'No significant changes detected', shareTrend: 'Stable' }
    const ri = Math.min(ctx.roundNumber - 1, data.moves.length - 1)
    return {
      name: brand,
      marketingSpend: data.baseSpend as any,
      distributionFocus: data.channels[ctx.roundNumber % data.channels.length],
      recentMove: data.moves[ri] ?? data.moves[0],
      shareTrend: data.shareTrends[ri] ?? data.shareTrends[0],
    }
  })

  return { competitors }
}

// --- Channel Audit ---
function generateChannelAudit(ctx: ReportContext): ChannelAuditData {
  const dist = ctx.decisions.distribution ?? { urbanRetail: 30, ruralRetail: 20, ecommerce: 30, quickCommerce: 20 }
  const total = Math.max(1, (dist.urbanRetail ?? 0) + (dist.ruralRetail ?? 0) + (dist.ecommerce ?? 0) + (dist.quickCommerce ?? 0))

  const MARKET_GROWTH: Record<string, string> = {
    'Urban Retail': '+3%/yr', 'Rural Retail': '+1%/yr', 'E-commerce': '+14%/yr', 'Quick Commerce': '+22%/yr',
  }

  const channelEntries = [
    { key: 'urbanRetail', label: 'Urban Retail', invest: dist.urbanRetail ?? 0 },
    { key: 'ruralRetail', label: 'Rural Retail', invest: dist.ruralRetail ?? 0 },
    { key: 'ecommerce', label: 'E-commerce', invest: dist.ecommerce ?? 0 },
    { key: 'quickCommerce', label: 'Quick Commerce', invest: dist.quickCommerce ?? 0 },
  ]

  const channels = channelEntries.map(ch => {
    const revPct = Math.round((ch.invest / total) * 100)
    // Efficiency: rough heuristic based on investment level and market share
    const ms = ctx.outcomes.marketShare ?? 5
    const effBase = ch.invest > 0 ? Math.min(4, Math.max(1, Math.round((ms * 0.06 + ch.invest * 0.02)))) : 0
    return {
      channel: ch.label,
      yourRevPct: revPct,
      marketGrowth: MARKET_GROWTH[ch.label] ?? '+5%/yr',
      efficiency: effBase,
    }
  })

  return {
    channels,
    footnote: 'Efficiency reflects revenue per distribution point invested, not absolute revenue.',
  }
}

// --- Social Listening ---
function generateSocialListening(ctx: ReportContext): SocialListeningData {
  const ms = ctx.outcomes.marketShare ?? 5
  const awareness = ctx.outcomes.awareness ?? 20
  const equity = ctx.outcomes.brandEquity ?? 30 // hidden, only used for sentiment derivation

  // Stage 6: Category-centric sentiment adjustments from segment momentum
  // When multiple brands invest in a segment, public discourse intensifies
  const segMomentum: Record<string, number> = ctx.outcomes.segmentMomentum ?? {}
  const healthMom = segMomentum['healthConscious'] ?? 0
  const budgetMom = segMomentum['budgetFamilies'] ?? 0
  const urbanMom = segMomentum['urbanYouth'] ?? 0

  // Sentiment derived from outcomes (genuine but summary-level)
  let posBase = Math.min(75, 30 + ms * 0.8 + awareness * 0.2)
  let negBase = Math.max(8, 35 - ms * 0.5 - equity * 0.1)

  // Category momentum shifts public mood
  if (healthMom > 1.5) posBase += 4  // health wave lifts positive conversation
  if (budgetMom < -1.5) negBase += 3  // value anxiety drives negative sentiment
  if (urbanMom > 1.5) posBase += 2    // digital buzz lifts overall positivity

  // Stage 6.1 Part 4: Sentiment memory — blend prior round's smoothed sentiment
  // so that public mood evolves gradually rather than jumping each round.
  // A 40% anchor from prior EWMA creates natural narrative continuity.
  const priorSentiment = (ctx.priorRounds[ctx.priorRounds.length - 1]?.outcomes as any)?.sentimentMemory
  if (priorSentiment) {
    posBase = posBase * 0.6 + priorSentiment.positiveSmoothed * 0.4
    negBase = negBase * 0.6 + priorSentiment.negativeSmoothed * 0.4
  }

  const positive = Math.round(posBase + ((ctx.roundNumber * 3) % 7) - 3)
  const negative = Math.round(negBase + ((ctx.roundNumber * 5) % 5) - 2)
  const neutral = Math.max(5, 100 - positive - negative)

  // Themes based on player decisions + category context
  const themes = deriveConversationThemes(ctx.decisions, ctx.outcomes, ctx.roundNumber, segMomentum)

  // Emerging signal: category-level, prioritizes multi-round continuity when same theme persists
  const sig = deriveEmergingSignal(ctx.roundNumber, segMomentum, priorSentiment)

  return {
    sentiment: { positive: Math.max(10, positive), neutral: Math.max(10, neutral), negative: Math.max(5, negative) },
    themes,
    emergingSignal: sig.signal,
    signalConfidence: sig.confidence,
  }
}

/**
 * Derive an emerging market signal that reflects category-level forces,
 * not just the participant's brand. Stage 6 makes this responsive to
 * segment momentum so it feels genuinely alive.
 */
function deriveEmergingSignal(
  roundNumber: number,
  segMomentum: Record<string, number>,
  priorSentiment?: { dominantTheme: string; themeRoundsActive: number } | null,
): { signal: string; confidence: 'LOW' | 'MODERATE' } {
  const healthMom = segMomentum['healthConscious'] ?? 0
  const budgetMom = segMomentum['budgetFamilies'] ?? 0
  const urbanMom = segMomentum['urbanYouth'] ?? 0
  const premiumMom = segMomentum['premiumFoodies'] ?? 0

  // Stage 6.1 Part 4: Multi-round theme continuity.
  // When the same theme has persisted for 2+ rounds, use a deeper continuity signal
  // rather than a first-discovery signal. This makes the market feel lived-in.
  if (priorSentiment && priorSentiment.themeRoundsActive >= 2) {
    const theme = priorSentiment.dominantTheme
    if (theme === 'health_wave' && healthMom > 1) {
      return { signal: 'Health and wellness conversations in the instant food category have persisted for a second consecutive period. The discussion is deepening — consumers are now evaluating specific claims rather than expressing general interest. This appears to be a sustained shift, not a temporary spike.', confidence: 'MODERATE' }
    }
    if (theme === 'value_anxiety' && budgetMom < -1) {
      return { signal: 'Value-for-money conversations have remained elevated across a second period. Consumer price-comparison behavior appears to have become habitual. Brands maintaining premium pricing are reporting softer trial rates in price-sensitive channels.', confidence: 'MODERATE' }
    }
    if (theme === 'digital_buzz') {
      return { signal: 'Quick-commerce and digital channel activity has continued for multiple periods. Brand discovery through app recommendations appears to be a structural shift in how consumers encounter the category — not a temporary spike.', confidence: 'LOW' }
    }
    if (theme === 'premium_shift' && premiumMom > 1) {
      return { signal: 'Premium instant food conversations have grown through a second period. Consumer willingness to consider higher-priced options appears to be strengthening, particularly in urban food communities.', confidence: 'LOW' }
    }
  }

  // Momentum-driven signals take priority over round-based defaults
  if (healthMom > 2) {
    return { signal: 'Health and wellness conversations have moved from niche to mainstream in instant food. Multiple brands are responding simultaneously — consumers are noticing the activity.', confidence: 'MODERATE' }
  }
  if (healthMom > 1 && roundNumber >= 2) {
    return { signal: 'Health-related instant food discussions are growing across social platforms. Consumer interest in ingredients and nutrition is rising, but which specific claims drive purchase decisions is still unclear.', confidence: 'MODERATE' }
  }
  if (budgetMom < -1.5) {
    return { signal: 'Value-for-money conversations dominating consumer forums. Multiple brands have cut prices or increased promotions. Consumers are comparing options more actively than usual.', confidence: 'MODERATE' }
  }
  if (urbanMom > 1.5) {
    return { signal: 'Quick-commerce and delivery channel engagement is unusually high this period. Urban consumers appear to be discovering brands through app recommendations rather than traditional retail.', confidence: 'LOW' }
  }
  if (premiumMom > 1.5) {
    return { signal: 'Premium instant food discussion is emerging, particularly in food enthusiast communities. Whether this reflects genuine willingness-to-pay or aspirational browsing is not yet clear.', confidence: 'LOW' }
  }

  // Round-based defaults (no strong momentum signal)
  const SIGNALS: Record<number, { signal: string; confidence: 'LOW' | 'MODERATE' }> = {
    1: { signal: 'Growing consumer interest in convenient meal solutions across urban centers. The specific product formats driving this trend are not yet clear.', confidence: 'MODERATE' },
    2: { signal: 'Health and wellness conversations are increasingly overlapping with the instant food category. Which specific health attributes matter most to consumers remains uncertain.', confidence: 'MODERATE' },
    3: { signal: 'Supply chain discussions emerging in trade channels. Potential implications for product availability and pricing are being discussed but remain speculative.', confidence: 'LOW' },
    4: { signal: 'Consumer sentiment across the category has shifted notably this quarter. Multiple market factors appear to be contributing simultaneously.', confidence: 'LOW' },
    5: { signal: 'Post-disruption conversations show consumers re-evaluating brand preferences. New consideration sets appear to be forming, but directions are unclear.', confidence: 'MODERATE' },
    6: { signal: 'Category maturation signals visible. Consumer expectations around quality and value appear to be evolving. Specific segment-level patterns are not yet distinguishable.', confidence: 'MODERATE' },
  }
  return SIGNALS[roundNumber] ?? SIGNALS[1]
}

// ==============================
// HELPER FUNCTIONS
// ==============================

function describePosition(x: number, y: number): string {
  // Coordinate convention: x = Traditional(0)->Modern(100), y = Affordable(0)->Premium(100)
  // Values arrive in [5, 95] range from engine
  const styleLabel = x < 35 ? 'Traditional' : x < 65 ? 'Mainstream' : 'Modern/Innovative'
  const priceLabel = y < 35 ? 'Budget/Value' : y < 65 ? 'Mid-range' : 'Premium'
  return `${priceLabel}, ${styleLabel}`
}

function getPerceptionGap(intent: string, x: number, y: number): number {
  // Coordinate convention: x = Traditional(0)->Modern(100), y = Affordable(0)->Premium(100)
  // Map positioning intent to expected perceptual zone (values in [0, 100] range)
  const expected: Record<string, { x: number; y: number }> = {
    'Affordable': { x: 40, y: 20 }, 'Healthy': { x: 75, y: 55 },
    'Trusted': { x: 30, y: 50 }, 'Trendy': { x: 80, y: 50 },
    'Premium': { x: 55, y: 80 },
  }
  const target = expected[intent] ?? { x: 50, y: 50 }
  // Normalize to 0-1 range for consistent gap scoring
  return Math.sqrt(Math.pow((x - target.x) / 100, 2) + Math.pow((y - target.y) / 100, 2))
}

function deriveConversationThemes(decisions: DecisionInput, outcomes: any, roundNumber: number, segMomentum?: Record<string, number>): { theme: string; implication: string }[] {
  const themes: { theme: string; implication: string }[] = []
  const mkt = decisions.marketing ?? { digitalAds: 30, influencerMarketing: 20, retailerPromotions: 20, sampling: 10 }
  const prod = decisions.product ?? { quality: 30, packaging: 20, innovation: 20, flavorVariants: 15 }
  const price = decisions.pricing?.priceLevel ?? 50

  // Marketing visibility theme
  const adTotal = (mkt.digitalAds ?? 0) + (mkt.influencerMarketing ?? 0)
  if (adTotal > 70) themes.push({ theme: 'Your brand\'s campaigns are generating noticeable social media engagement', implication: 'campaign visibility' })
  else if (adTotal < 20) themes.push({ theme: '"Has anyone seen ads for this brand recently?" appearing in consumer forums', implication: 'visibility gap' })
  else themes.push({ theme: 'Moderate brand discussion volume in online channels', implication: 'baseline awareness' })

  // Product perception theme
  if ((prod.quality ?? 0) > 55) themes.push({ theme: 'Positive taste and quality mentions increasing among food review communities', implication: 'quality traction' })
  else if ((prod.packaging ?? 0) > 45) themes.push({ theme: 'New packaging generating consumer curiosity in retail environments', implication: 'shelf impact' })
  else themes.push({ theme: 'Product discussions primarily focused on price and availability', implication: 'commodity perception' })

  // Pricing sentiment theme
  if (price > 70) themes.push({ theme: '"Is the premium pricing justified for instant noodles?" - growing discussion thread', implication: 'value questioning' })
  else if (price < 30) themes.push({ theme: 'Value-conscious consumers sharing your product as a budget-friendly find', implication: 'value discovery' })
  else themes.push({ theme: 'Price discussed in context of competitive alternatives', implication: 'price comparison' })

  // Stage 6: Category-level themes from segment momentum
  if (segMomentum) {
    const healthMom = segMomentum['healthConscious'] ?? 0
    const urbanMom = segMomentum['urbanYouth'] ?? 0
    if (healthMom > 1.5) {
      themes.push({ theme: 'Broader category conversation shifting toward health and wellness across all brands', implication: 'category health wave' })
    }
    if (urbanMom > 1.5) {
      themes.push({ theme: 'Quick-commerce channel conversations increasing — multiple brands mentioned alongside each other in delivery app contexts', implication: 'channel shift discourse' })
    }
  }

  return themes.slice(0, 3)
}

function findPriorReport(priorRounds: ReportContext['priorRounds'], productId: string, currentRound: number): PurchasedReport | null {
  // Check if the immediately prior round has this report in its outcomes
  if (priorRounds.length === 0) return null
  const lastRound = priorRounds[priorRounds.length - 1]
  const purchased = lastRound?.outcomes?.purchasedReports as PurchasedReport[] | undefined
  if (!purchased) return null
  return purchased.find(r => r.productId === productId) ?? null
}

// ==============================
// FATIGUE TRACKING (PLACEHOLDER)
// ==============================
// Architecture for diminishing incremental insight from repeated purchases.
// NOT fully implemented in Stage 2. Structure only.

export function getPurchaseHistory(priorRounds: ReportContext['priorRounds']): Record<string, number[]> {
  const history: Record<string, number[]> = {}
  priorRounds.forEach((round, idx) => {
    const orders = round.researchOrders ?? []
    orders.forEach(order => {
      if (!history[order.productId]) history[order.productId] = []
      history[order.productId].push(idx + 1) // round numbers are 1-based
    })
    // Also check outcomes for stored research orders
    const purchased = (round.outcomes?.purchasedReports as PurchasedReport[]) ?? []
    purchased.forEach(report => {
      if (!history[report.productId]) history[report.productId] = []
      if (!history[report.productId].includes(idx + 1)) history[report.productId].push(idx + 1)
    })
  })
  return history
}

/**
 * Placeholder: returns 1.0 (full novelty) for all reports.
 * Future stages will implement diminishing returns:
 * - Reports purchased in consecutive rounds reveal less NEW information
 * - The report itself doesn't get worse, it just reveals less that's genuinely new
 * - Score of 0.7 means 70% new information, 30% repetition
 */
export function getNoveltyScore(_productId: string, _history: Record<string, number[]>, _currentRound: number): number {
  return 1.0
}

// ==============================
// MAIN API: Generate purchased reports
// ==============================

export function generatePurchasedReports(
  orders: ResearchOrder[],
  outcomes: any,
  decisions: DecisionInput,
  roundNumber: number,
  role: string,
  priorRounds: ReportContext['priorRounds'],
): PurchasedReport[] {
  if (!orders || orders.length === 0) return []

  const ctx: ReportContext = { outcomes, decisions, roundNumber, role, priorRounds }
  const history = getPurchaseHistory(priorRounds)

  return orders.slice(0, MAX_REPORTS_PER_ROUND).map(order => {
    const product = RESEARCH_PRODUCTS.find(p => p.id === order.productId)
    if (!product) return null

    const priorPurchases = history[order.productId] ?? []
    const purchaseCount = priorPurchases.length + 1 // including this round
    const noveltyScore = getNoveltyScore(order.productId, history, roundNumber)

    let data: any
    switch (order.productId) {
      case 'consumer_pulse': data = generateConsumerPulse(ctx); break
      case 'brand_health': data = generateBrandHealth(ctx); break
      case 'segment_deep_dive': data = generateSegmentDeepDive(ctx, order.segmentSelected || 'urbanYouth'); break
      case 'competitive_intel': data = generateCompetitiveIntel(ctx); break
      case 'channel_audit': data = generateChannelAudit(ctx); break
      case 'social_listening': data = generateSocialListening(ctx); break
      default: data = {}
    }

    return {
      productId: order.productId,
      title: product.name,
      orderPosition: order.orderPosition,
      cost: order.cost,
      noveltyScore,
      purchaseCount,
      segmentKey: order.productId === 'segment_deep_dive' ? (order.segmentSelected || undefined) : undefined,
      data,
    }
  }).filter(Boolean) as PurchasedReport[]
}

// ==============================
// EXTRACTION HELPERS
// ==============================

/** Extract research orders from stored v2 decisions */
export function extractResearchOrders(stored: any): ResearchOrder[] {
  if (!stored || typeof stored !== 'object') return []
  if (stored.version === 2 && Array.isArray(stored.researchOrders)) {
    return stored.researchOrders
  }
  return []
}
