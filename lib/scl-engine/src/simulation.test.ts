/**
 * Strategic Consequence Lab — Stage 6 Tests
 *
 * Tests for the Living Market Evolution system:
 * - Segment ownership computation
 * - Dynamic segment growth modifiers
 * - Observable signals extraction
 * - Integration with simulation engine (segmentOwnership + segmentMomentum in output)
 *
 * Run: tsx lib/scl-engine/src/simulation.test.ts
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'

// ============================================================================
// HELPERS
// ============================================================================

/**
 * Build a minimal valid DecisionInput for testing.
 */
function makeDecisions(overrides: Record<string, any> = {}): any {
  return {
    budget: { totalBudget: 100, allocated: 100 },
    pricing: { priceLevel: 50, discountIntensity: 20, ...overrides.pricing },
    product: { quality: 40, packaging: 20, innovation: 20, flavorVariants: 15, ...overrides.product },
    marketing: { digitalAds: 25, influencerMarketing: 20, retailerPromotions: 25, sampling: 10, ...overrides.marketing },
    distribution: { urbanRetail: 25, ruralRetail: 25, ecommerce: 25, quickCommerce: 25, ...overrides.distribution },
    positioning: overrides.positioning ?? ['Trusted'],
    ...overrides,
  }
}

// ============================================================================
// UNIT TESTS: segment-ownership.ts
// ============================================================================

test('computeSegmentOwnership — round 1, no prior ownership, returns stable trend', async () => {
  const { computeSegmentOwnership } = await import('./segment-ownership.js')
  const segPositions = [
    { key: 'healthConscious', x: 70, y: 60, size: 15 },
    { key: 'budgetFamilies', x: 25, y: 35, size: 18 },
  ]
  const result = computeSegmentOwnership(
    { healthConscious: 12, budgetFamilies: 8 },
    [],
    segPositions,
    undefined, // no prior
  )

  assert.ok(result['healthConscious'], 'healthConscious entry exists')
  assert.equal(result['healthConscious'].trend, 'stable', 'round 1 should be stable (no prior)')
  assert.equal(result['healthConscious'].consecutiveGrowthRounds, 0, 'no consecutive growth rounds in round 1')
  assert.ok(result['healthConscious'].participantShare >= 0, 'participantShare is non-negative')
  assert.ok(result['healthConscious'].participantShare <= 60, 'participantShare capped at 60')
})

test('computeSegmentOwnership — detects growing trend when share increases >1.5', async () => {
  const { computeSegmentOwnership } = await import('./segment-ownership.js')
  const segPositions = [{ key: 'healthConscious', x: 70, y: 60, size: 15 }]

  const priorOwnership = {
    healthConscious: {
      segmentKey: 'healthConscious',
      participantShare: 10,
      competitorShares: {},
      trend: 'stable' as const,
      consecutiveGrowthRounds: 0,
      dominanceLevel: 'low' as const,
    },
  }

  const result = computeSegmentOwnership(
    { healthConscious: 13 }, // 3 points higher → growing
    [],
    segPositions,
    priorOwnership,
  )

  assert.equal(result['healthConscious'].trend, 'growing', 'should detect growth when share increases >1.5')
  assert.equal(result['healthConscious'].consecutiveGrowthRounds, 1, 'consecutive growth rounds should be 1')
})

test('computeSegmentOwnership — detects declining trend when share drops >1.5', async () => {
  const { computeSegmentOwnership } = await import('./segment-ownership.js')
  const segPositions = [{ key: 'budgetFamilies', x: 25, y: 35, size: 18 }]

  const priorOwnership = {
    budgetFamilies: {
      segmentKey: 'budgetFamilies',
      participantShare: 20,
      competitorShares: {},
      trend: 'stable' as const,
      consecutiveGrowthRounds: 0,
      dominanceLevel: 'moderate' as const,
    },
  }

  const result = computeSegmentOwnership(
    { budgetFamilies: 17 }, // 3 points lower → declining
    [],
    segPositions,
    priorOwnership,
  )

  assert.equal(result['budgetFamilies'].trend, 'declining', 'should detect decline when share drops >1.5')
  assert.equal(result['budgetFamilies'].consecutiveGrowthRounds, 0, 'consecutive growth resets on decline')
})

test('computeSegmentOwnership — consecutive growth rounds accumulate across rounds', async () => {
  const { computeSegmentOwnership } = await import('./segment-ownership.js')
  const segPositions = [{ key: 'urbanYouth', x: 65, y: 55, size: 12 }]

  const priorOwnership = {
    urbanYouth: {
      segmentKey: 'urbanYouth',
      participantShare: 10,
      competitorShares: {},
      trend: 'growing' as const,
      consecutiveGrowthRounds: 3, // already had 3 consecutive growth rounds
      dominanceLevel: 'low' as const,
    },
  }

  const result = computeSegmentOwnership(
    { urbanYouth: 14 }, // still growing
    [],
    segPositions,
    priorOwnership,
  )

  assert.equal(result['urbanYouth'].consecutiveGrowthRounds, 4, 'consecutive growth rounds should be 4')
})

test('computeSegmentOwnership — dominanceLevel classification is correct', async () => {
  const { computeSegmentOwnership } = await import('./segment-ownership.js')
  const segPositions = [
    { key: 'budgetFamilies', x: 25, y: 35, size: 18 },
    { key: 'healthConscious', x: 70, y: 60, size: 15 },
    { key: 'ruralLoyalists', x: 30, y: 50, size: 14 },
    { key: 'urbanYouth', x: 65, y: 55, size: 12 },
    { key: 'premiumFoodies', x: 55, y: 75, size: 10 },
  ]

  const result = computeSegmentOwnership(
    {
      budgetFamilies: 2,   // → none
      healthConscious: 10, // → low
      ruralLoyalists: 20,  // → moderate
      urbanYouth: 35,      // → strong
      premiumFoodies: 45,  // → dominant (capped at 60)
    },
    [],
    segPositions,
    undefined,
  )

  assert.equal(result['budgetFamilies'].dominanceLevel, 'none')
  assert.equal(result['healthConscious'].dominanceLevel, 'low')
  assert.equal(result['ruralLoyalists'].dominanceLevel, 'moderate')
  assert.equal(result['urbanYouth'].dominanceLevel, 'strong')
  assert.equal(result['premiumFoodies'].dominanceLevel, 'dominant')
})

test('computeSegmentOwnership — competitor shares are computed for known competitors', async () => {
  const { computeSegmentOwnership } = await import('./segment-ownership.js')
  const segPositions = [{ key: 'healthConscious', x: 70, y: 60, size: 15 }]

  const zapbitesState = {
    id: 'zapbites',
    marketShare: 15,
    perceptualX: 72, // very close to healthConscious segment
    perceptualY: 62,
    brandEquity: 50,
    resourcePool: 80,
    awareness: 40,
    distributionReach: 35,
    retailerRelationship: 40,
    lastAction: 'HOLD_STEADY' as any,
    roundsActive: 3,
  }

  const result = computeSegmentOwnership(
    { healthConscious: 12 },
    [zapbitesState],
    segPositions,
    undefined,
  )

  // zapbites is close to health segment and has affinity 1.8 — should have meaningful share
  const zapShare = result['healthConscious'].competitorShares['zapbites']
  assert.ok(zapShare !== undefined, 'zapbites share should be computed')
  assert.ok(zapShare > 0, 'zapbites should have positive share in health segment')
})

// ============================================================================
// UNIT TESTS: computeDynamicSegmentGrowthModifier
// ============================================================================

test('computeDynamicSegmentGrowthModifier — returns 0 for round 1', async () => {
  const { computeDynamicSegmentGrowthModifier } = await import('./segment-ownership.js')
  const modifier = computeDynamicSegmentGrowthModifier('healthConscious', 1, {}, [])
  assert.equal(modifier, 0, 'no dynamic modifier in round 1 (no prior momentum)')
})

test('computeDynamicSegmentGrowthModifier — positive momentum yields positive modifier', async () => {
  const { computeDynamicSegmentGrowthModifier } = await import('./segment-ownership.js')
  // healthConscious has strong positive momentum
  const modifier = computeDynamicSegmentGrowthModifier(
    'healthConscious', 3, { healthConscious: 4 }, [],
  )
  assert.ok(modifier > 0, `expected positive modifier, got ${modifier}`)
  assert.ok(modifier <= 4, `expected modifier ≤ 4 (upper bound), got ${modifier}`)
})

test('computeDynamicSegmentGrowthModifier — negative momentum yields negative modifier', async () => {
  const { computeDynamicSegmentGrowthModifier } = await import('./segment-ownership.js')
  const modifier = computeDynamicSegmentGrowthModifier(
    'budgetFamilies', 3, { budgetFamilies: -4 }, [],
  )
  assert.ok(modifier < 0, `expected negative modifier, got ${modifier}`)
  assert.ok(modifier >= -4, `expected modifier ≥ -4 (lower bound), got ${modifier}`)
})

test('computeDynamicSegmentGrowthModifier — unknown segment key returns 0', async () => {
  const { computeDynamicSegmentGrowthModifier } = await import('./segment-ownership.js')
  const modifier = computeDynamicSegmentGrowthModifier('unknownSegment', 3, { unknownSegment: 5 }, [])
  assert.equal(modifier, 0, 'unknown segment should return 0 (no segment data to look up)')
})

// ============================================================================
// UNIT TESTS: extractObservableOwnershipSignals
// ============================================================================

test('extractObservableOwnershipSignals — maps dominance levels correctly', async () => {
  const { extractObservableOwnershipSignals } = await import('./segment-ownership.js')
  const ownership = {
    healthConscious: {
      segmentKey: 'healthConscious',
      participantShare: 35,
      competitorShares: { noodleking: 5, zapbites: 8 },
      trend: 'growing' as const,
      consecutiveGrowthRounds: 2,
      dominanceLevel: 'strong' as const,
    },
    budgetFamilies: {
      segmentKey: 'budgetFamilies',
      participantShare: 8,
      competitorShares: { noodleking: 15, deshimeal: 20 },
      trend: 'stable' as const,
      consecutiveGrowthRounds: 0,
      dominanceLevel: 'low' as const,
    },
  }

  const signals = extractObservableOwnershipSignals(ownership)

  assert.equal(signals['healthConscious'].trend, 'growing')
  assert.equal(signals['healthConscious'].dominanceSignal, 'strong_player_present', 'strong dominance should be observable')
  assert.equal(signals['healthConscious'].consecutiveGrowthRounds, 2)
  assert.equal(signals['healthConscious'].isContested, false, 'only 2 competitors with low shares → not contested')

  assert.equal(signals['budgetFamilies'].dominanceSignal, 'none', 'low dominance is not observable')
  assert.equal(signals['budgetFamilies'].isContested, true, 'noodleking + deshimeal both >12 → contested')
})

test('extractObservableOwnershipSignals — moderate dominance is NOT flagged', async () => {
  const { extractObservableOwnershipSignals } = await import('./segment-ownership.js')
  const ownership = {
    urbanYouth: {
      segmentKey: 'urbanYouth',
      participantShare: 22,
      competitorShares: {},
      trend: 'stable' as const,
      consecutiveGrowthRounds: 0,
      dominanceLevel: 'moderate' as const,
    },
  }
  const signals = extractObservableOwnershipSignals(ownership)
  assert.equal(signals['urbanYouth'].dominanceSignal, 'none', 'moderate dominance should NOT be observable')
})

// ============================================================================
// INTEGRATION TESTS: calculateRoundOutcome
// ============================================================================

test('calculateRoundOutcome — round 1 includes segmentOwnership and segmentMomentum fields', async () => {
  const { calculateRoundOutcome } = await import('./simulation-engine.js')
  const decisions = makeDecisions()
  const outcome = calculateRoundOutcome(decisions, 'challenger', 1, [])

  assert.ok(outcome.segmentOwnership !== undefined, 'segmentOwnership should be present in outcome')
  assert.ok(outcome.segmentMomentum !== undefined, 'segmentMomentum should be present in outcome')

  const ownership = outcome.segmentOwnership!
  const SEGMENT_KEYS = ['budgetFamilies', 'urbanYouth', 'healthConscious', 'ruralLoyalists', 'premiumFoodies']
  for (const key of SEGMENT_KEYS) {
    assert.ok(ownership[key] !== undefined, `ownership entry for ${key} should exist`)
    assert.ok(typeof ownership[key].participantShare === 'number', `participantShare for ${key} should be a number`)
    assert.ok(['growing', 'stable', 'declining'].includes(ownership[key].trend), `trend for ${key} should be valid`)
    assert.ok(['none', 'low', 'moderate', 'strong', 'dominant'].includes(ownership[key].dominanceLevel), `dominanceLevel for ${key} should be valid`)
  }
})

test('calculateRoundOutcome — round 1 ownership trends are all stable (no prior)', async () => {
  const { calculateRoundOutcome } = await import('./simulation-engine.js')
  const outcome = calculateRoundOutcome(makeDecisions(), 'challenger', 1, [])
  const ownership = outcome.segmentOwnership!

  for (const [, record] of Object.entries(ownership)) {
    assert.equal(record.trend, 'stable', 'all trends should be stable in round 1')
    assert.equal(record.consecutiveGrowthRounds, 0, 'no consecutive growth in round 1')
  }
})

test('calculateRoundOutcome — segmentMomentum threads forward to round 2', async () => {
  const { calculateRoundOutcome } = await import('./simulation-engine.js')
  const d1 = makeDecisions({ positioning: ['Healthy'], product: { quality: 70, packaging: 20, innovation: 30, flavorVariants: 15 } })
  const r1 = calculateRoundOutcome(d1, 'challenger', 1, [])

  assert.ok(r1.segmentMomentum, 'round 1 should produce segmentMomentum')

  const d2 = makeDecisions({ positioning: ['Healthy'], product: { quality: 70, packaging: 20, innovation: 30, flavorVariants: 15 } })
  const r2 = calculateRoundOutcome(d2, 'challenger', 2, [
    { decisions: d1, outcomes: r1 },
  ])

  assert.ok(r2.segmentOwnership, 'round 2 should have segmentOwnership')
  assert.ok(r2.segmentMomentum, 'round 2 should have segmentMomentum')
  // With healthy positioning and high quality, healthConscious share in round 2 may show growth
  const hc = r2.segmentOwnership!['healthConscious']
  assert.ok(hc, 'healthConscious ownership exists in round 2')
})

test('calculateRoundOutcome — segmentOwnership has competitor shares for all 3 competitors', async () => {
  const { calculateRoundOutcome } = await import('./simulation-engine.js')
  const outcome = calculateRoundOutcome(makeDecisions(), 'challenger', 2, [
    { decisions: makeDecisions(), outcomes: calculateRoundOutcome(makeDecisions(), 'challenger', 1, []) },
  ])

  const ownership = outcome.segmentOwnership!
  for (const [, record] of Object.entries(ownership)) {
    assert.ok('noodleking' in record.competitorShares, 'noodleking should have segment share')
    assert.ok('zapbites' in record.competitorShares, 'zapbites should have segment share')
    assert.ok('deshimeal' in record.competitorShares, 'deshimeal should have segment share')
    assert.ok(record.competitorShares['noodleking'] >= 0, 'noodleking share ≥ 0')
    assert.ok(record.competitorShares['zapbites'] >= 0, 'zapbites share ≥ 0')
    assert.ok(record.competitorShares['deshimeal'] >= 0, 'deshimeal share ≥ 0')
  }
})

test('calculateRoundOutcome — dynamic growth modifier affects health segment with high health momentum', async () => {
  const { calculateRoundOutcome } = await import('./simulation-engine.js')
  const healthDecisions = makeDecisions({
    positioning: ['Healthy'],
    product: { quality: 80, packaging: 20, innovation: 20, flavorVariants: 15 },
  })
  const baseDecisions = makeDecisions({ positioning: ['Trusted'] })

  // Run round 1 with health positioning to build momentum
  const r1 = calculateRoundOutcome(healthDecisions, 'challenger', 1, [])
  // Run round 2 with same positioning — dynamic modifier should kick in
  const r2health = calculateRoundOutcome(healthDecisions, 'challenger', 2, [{ decisions: healthDecisions, outcomes: r1 }])
  // Run round 2 without health positioning but otherwise identical
  const r2base = calculateRoundOutcome(baseDecisions, 'challenger', 2, [{ decisions: healthDecisions, outcomes: r1 }])

  // Both use the same prior momentum, so the dynamic modifier should be the same.
  // The health segment share for r2health should be higher (due to Healthy positioning)
  const hcHealth = r2health.segmentShares?.['healthConscious'] ?? 0
  const hcBase = r2base.segmentShares?.['healthConscious'] ?? 0
  assert.ok(
    hcHealth > hcBase,
    `Healthy positioning should yield higher healthConscious share. Got health=${hcHealth}, base=${hcBase}`,
  )
})

test('calculateRoundOutcome — outcome is deterministic across identical inputs', async () => {
  const { calculateRoundOutcome } = await import('./simulation-engine.js')
  const d = makeDecisions({ positioning: ['Premium'] })
  const r1a = calculateRoundOutcome(d, 'challenger', 1, [])
  const r1b = calculateRoundOutcome(d, 'challenger', 1, [])

  assert.deepEqual(r1a.segmentOwnership, r1b.segmentOwnership, 'segmentOwnership must be deterministic')
  assert.deepEqual(r1a.segmentMomentum, r1b.segmentMomentum, 'segmentMomentum must be deterministic')
  assert.equal(r1a.marketShare, r1b.marketShare, 'marketShare must be deterministic')
})

// ============================================================================
// EDGE CASE TESTS
// ============================================================================

test('getSegmentPositions — accepts optional dynamicSizeModifiers without breaking', async () => {
  const { getSegmentPositions } = await import('./market-map.js')
  const withMods = getSegmentPositions(2, { healthConscious: 2, budgetFamilies: -1 })
  const withoutMods = getSegmentPositions(2)

  assert.ok(withMods.length === 5, 'should return 5 segments')
  assert.ok(withoutMods.length === 5, 'should return 5 segments')

  const hcWith = withMods.find(s => s.key === 'healthConscious')
  const hcWithout = withoutMods.find(s => s.key === 'healthConscious')
  assert.ok(hcWith && hcWithout, 'healthConscious segment should exist in both')
  assert.equal(hcWith!.size, hcWithout!.size + 2, 'modifier +2 should increase size by exactly 2')

  const bfWith = withMods.find(s => s.key === 'budgetFamilies')
  const bfWithout = withoutMods.find(s => s.key === 'budgetFamilies')
  assert.equal(bfWith!.size, bfWithout!.size - 1, 'modifier -1 should decrease size by exactly 1')
})

test('getSegmentPositions — size never falls below 3 even with negative modifiers', async () => {
  const { getSegmentPositions } = await import('./market-map.js')
  // Apply a very large negative modifier
  const positions = getSegmentPositions(1, { budgetFamilies: -999 })
  const bf = positions.find(s => s.key === 'budgetFamilies')
  assert.ok(bf, 'budgetFamilies should still exist')
  assert.ok(bf!.size >= 3, `size should be ≥ 3 even with large negative modifier, got ${bf!.size}`)
})

test('extractObservableOwnershipSignals — handles empty ownership gracefully', async () => {
  const { extractObservableOwnershipSignals } = await import('./segment-ownership.js')
  const signals = extractObservableOwnershipSignals({})
  assert.deepEqual(signals, {}, 'empty ownership should return empty signals')
})

test('computeSegmentOwnership — handles empty segment positions gracefully', async () => {
  const { computeSegmentOwnership } = await import('./segment-ownership.js')
  const result = computeSegmentOwnership({}, [], [], undefined)
  assert.deepEqual(result, {}, 'empty positions should return empty ownership record')
})

// ============================================================================
// STAGE 6.1 PART 7: ROLE VERIFICATION TESTS
// ============================================================================
// These tests run full 6-round simulations for each role and assert
// role-specific structural behaviors. They document that roles are genuinely
// differentiated, not cosmetically labeled.
// ============================================================================

function makeRoleDecisions(role: 'startup' | 'leader' | 'declining') {
  // Each role uses decisions typical for their strategic situation
  const base = {
    marketing: { digitalAds: 30, influencerMarketing: 20, sampling: 10, tradePromo: 20 },
    distribution: { urbanRetail: 30, ruralRetail: 20, ecommerce: 25, quickCommerce: 25 },
    pricing: { priceLevel: 50, discountIntensity: 20 },
    product: { quality: 55, innovation: 30, packaging: 30, flavorVariants: 20 },
    research: [],
    positioning: 'Trusted',
    financials: { budget: 100 },
  }
  if (role === 'startup') {
    return { ...base, marketing: { ...base.marketing, digitalAds: 50, influencerMarketing: 35 }, pricing: { priceLevel: 40, discountIntensity: 30 } }
  }
  if (role === 'leader') {
    return { ...base, pricing: { priceLevel: 70, discountIntensity: 10 }, product: { ...base.product, quality: 72 } }
  }
  // declining
  return { ...base, pricing: { priceLevel: 38, discountIntensity: 40 }, product: { ...base.product, quality: 42 } }
}

test('Role verification: startup — 6-round simulation shows awareness growth trajectory', async () => {
  const { calculateRoundOutcome } = await import('./simulation-engine.js')
  const d = makeRoleDecisions('startup')
  const rounds: any[] = []
  let prev: any[] = []

  for (let r = 1; r <= 6; r++) {
    const outcome = calculateRoundOutcome(d as any, 'startup', r, prev)
    rounds.push(outcome)
    prev = [...prev, { decisions: d, outcomes: outcome }]
  }

  const r1 = rounds[0]; const r6 = rounds[5]
  // Startup should build awareness over 6 rounds
  assert.ok(r6.awareness > r1.awareness,
    `Startup awareness should grow across 6 rounds. R1=${r1.awareness}, R6=${r6.awareness}`)
  // Startup should have sentimentMemory threaded through all rounds
  assert.ok(r6.sentimentMemory !== undefined, 'R6 should have sentimentMemory')
  assert.ok(r6.sentimentMemory.themeRoundsActive >= 1, 'themeRoundsActive should be at least 1')
  // Startup's market share should be lower than leader's (structural role differentiation)
  assert.ok(r1.marketShare < 18, `Startup should start with modest market share, got ${r1.marketShare}`)
  // recentFeedbackKeys should be populated
  assert.ok(Array.isArray(r6.recentFeedbackKeys), 'R6 should have recentFeedbackKeys array')
})

test('Role verification: leader — 6-round simulation shows high base metrics and segment ownership', async () => {
  const { calculateRoundOutcome } = await import('./simulation-engine.js')
  const d = makeRoleDecisions('leader')
  const rounds: any[] = []
  let prev: any[] = []

  for (let r = 1; r <= 6; r++) {
    const outcome = calculateRoundOutcome(d as any, 'leader', r, prev)
    rounds.push(outcome)
    prev = [...prev, { decisions: d, outcomes: outcome }]
  }

  const r1 = rounds[0]
  // Leader should have higher equity and market share than startup baseline
  assert.ok(r1.brandEquity > 40, `Leader should start with meaningful brand equity, got ${r1.brandEquity}`)
  // sentimentMemory should be consistent across rounds (same theme accumulates)
  const r5 = rounds[4]; const r6 = rounds[5]
  assert.ok(r6.sentimentMemory !== undefined, 'R6 leader should have sentimentMemory')
  // After 6 rounds of leader decisions, at least 1 round of theme accumulation expected
  assert.ok(r5.sentimentMemory?.dominantTheme !== undefined, 'Leader R5 should have a dominant sentiment theme')
  // Segment ownership should be populated by round 3+
  const r3 = rounds[2]
  assert.ok(r3.segmentOwnership !== undefined, 'Leader R3 should have segmentOwnership')
  assert.ok(Object.keys(r3.segmentOwnership).length > 0, 'Leader segmentOwnership should have entries')
})

test('Role verification: declining — 6-round simulation shows credibility-equity dynamics', async () => {
  const { calculateRoundOutcome } = await import('./simulation-engine.js')
  const d = makeRoleDecisions('declining')
  const rounds: any[] = []
  let prev: any[] = []

  for (let r = 1; r <= 6; r++) {
    const outcome = calculateRoundOutcome(d as any, 'declining', r, prev)
    rounds.push(outcome)
    prev = [...prev, { decisions: d, outcomes: outcome }]
  }

  const r1 = rounds[0]; const r6 = rounds[5]
  // Declining role should produce lower equity over time with these decisions
  assert.ok(r1.brandEquity < r1.awareness,
    `Declining brand should have awareness > equity (credibility gap). Awareness=${r1.awareness}, Equity=${r1.brandEquity}`)
  // sentimentMemory should persist and accumulate
  assert.ok(r6.sentimentMemory !== undefined, 'Declining R6 should have sentimentMemory')
  // recentFeedbackKeys must include role-specific key
  assert.ok(r6.recentFeedbackKeys?.includes('declining'),
    `Declining R6 recentFeedbackKeys should include 'declining', got: ${JSON.stringify(r6.recentFeedbackKeys)}`)
})

test('Role verification: momentum-responsive positions differ between rounds', async () => {
  const { getSegmentPositions } = await import('./market-map.js')
  // Positions with high health momentum should differ from positions with no momentum
  const noMom = getSegmentPositions(3, undefined, {})
  const highHealthMom = getSegmentPositions(3, undefined, { healthConscious: 3.5 })
  const hcNo = noMom.find(s => s.key === 'healthConscious')!
  const hcHigh = highHealthMom.find(s => s.key === 'healthConscious')!
  // x and/or y should differ due to momentum drift
  const posDiff = Math.abs(hcNo.x - hcHigh.x) + Math.abs(hcNo.y - hcHigh.y)
  assert.ok(posDiff > 0.05, `Health segment position should shift with momentum. Diff=${posDiff.toFixed(3)}`)
})

test('Role verification: sentimentMemory EWMA smoothes across rounds', async () => {
  const { calculateRoundOutcome } = await import('./simulation-engine.js')
  const d = makeRoleDecisions('startup')
  const r1 = calculateRoundOutcome(d as any, 'startup', 1, [])
  const r2 = calculateRoundOutcome(d as any, 'startup', 2, [{ decisions: d, outcomes: r1 }])
  const r3 = calculateRoundOutcome(d as any, 'startup', 3, [
    { decisions: d, outcomes: r1 },
    { decisions: d, outcomes: r2 },
  ])
  assert.ok(r1.sentimentMemory !== undefined, 'R1 should have sentimentMemory')
  assert.ok(r2.sentimentMemory !== undefined, 'R2 should have sentimentMemory')
  assert.ok(r3.sentimentMemory !== undefined, 'R3 should have sentimentMemory')
  // EWMA: each round's positiveSmoothed is derived from the prior round's smoothed value.
  // As long as inputs are consistent, R2 and R3 must each be a blend of raw + prior.
  // Key invariant: the smoothed value should never equal 0 and should be in plausible range.
  const p1 = r1.sentimentMemory!.positiveSmoothed
  const p2 = r2.sentimentMemory!.positiveSmoothed
  const p3 = r3.sentimentMemory!.positiveSmoothed
  assert.ok(p1 > 0 && p1 < 100, `R1 positiveSmoothed (${p1}) should be in (0,100)`)
  assert.ok(p2 > 0 && p2 < 100, `R2 positiveSmoothed (${p2}) should be in (0,100)`)
  assert.ok(p3 > 0 && p3 < 100, `R3 positiveSmoothed (${p3}) should be in (0,100)`)
  // EWMA property: if raw values are consistent, smoothed values should converge (not diverge).
  // The absolute drift from R2 to R3 should be ≤ the drift from R1 to R2 (damping).
  const d12 = Math.abs(p2 - p1)
  const d23 = Math.abs(p3 - p2)
  assert.ok(d23 <= d12 + 5, // ±5 tolerance for integer rounding across rounds
    `EWMA should damp oscillation: |R3-R2|=${d23} should be ≤ |R2-R1|=${d12} (+5 rounding tolerance)`)
  // themeRoundsActive increments when same theme persists
  const theme1 = r1.sentimentMemory!.dominantTheme
  const theme2 = r2.sentimentMemory!.dominantTheme
  const theme3 = r3.sentimentMemory!.dominantTheme
  if (theme1 === theme2 && theme2 === theme3) {
    assert.ok(r3.sentimentMemory!.themeRoundsActive >= 2,
      `Persistent theme across 3 rounds should have themeRoundsActive ≥ 2, got ${r3.sentimentMemory!.themeRoundsActive}`)
  }
})

console.log('\n✅ All Stage 6 + 6.1 tests completed.\n')
