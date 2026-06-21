// Clean experimental design: One-time priming before simulation
// Four conditions: control, framework (Porter), case (Maggi), narrative (Panchatantra)
// Key principle: Manipulation occurs BEFORE the simulation.
// During the simulation, ALL participants experience the SAME decision environment.
// Differences in outcomes emerge from how participants THINK, not from different guidance.

// =============================================================================
// STRATEGIC PREPARATION BRIEFS (~150 words each, equal length, equal effort)
// Shown once before Round 1. Never repeated. No group-specific hints afterward.
// =============================================================================

export interface PreparationBrief {
  title: string
  emoji: string
  content: string
}

export const PREPARATION_BRIEFS: Record<string, PreparationBrief> = {
  control: {
    title: 'The Indian Instant Noodles Market: A Quick Overview',
    emoji: '📊',
    content: `<p class="mb-4"><strong>India's instant noodle market</strong> is valued at over <strong>Rs 15,000 crore</strong> and growing at <strong>12% annually</strong>. The category serves roughly 400 million consumers across urban and semi-urban India, with penetration expanding into Tier 2 and Tier 3 cities.</p>

<p class="mb-4">The market includes:</p>
<ul class="mb-4 space-y-2">
  <li>💰 <strong>Mass-market brands</strong> competing on price and availability</li>
  <li>🌿 <strong>Premium brands</strong> competing on health claims and ingredient quality</li>
  <li>🏪 <strong>Regional players</strong> competing on local taste preferences</li>
</ul>

<p class="mb-4"><strong>Consumer behavior is shifting:</strong> People are reading ingredient labels more carefully and willing to pay more for brands they trust. At the same time, price sensitivity remains high in the mass segment.</p>

<p>📱 <strong>Social media has changed everything</strong> -- both brand advocacy and consumer complaints spread faster than ever. Reputation management is now more complex than it has ever been.</p>

<p class="mt-6 text-center"><strong>You are about to manage a brand in this market.</strong><br/>Your decisions will shape your brand's trajectory over three simulated years.</p>`,
  },
  framework: {
    title: 'A Note from a Previous Strategist',
    emoji: '📐',
    content: `<p class="mb-4"><strong>Michael Porter argued that firms must choose one clear strategy and commit to it fully.</strong></p>

<p class="mb-4">🚯 <strong>Three paths exist:</strong></p>

<ul class="mb-4 space-y-3">
  <li><strong>Cost Leadership</strong> means winning on price<br/>
  → Serve the mass market, maximize volume, accept thin margins</li>
  
  <li><strong>Differentiation</strong> means winning on uniqueness<br/>
  → Charge a premium, build perception that justifies the price</li>
  
  <li><strong>Focus</strong> means owning a specific niche<br/>
  → Dominate one segment completely rather than competing everywhere</li>
</ul>

<p class="mb-4">⚠️ <strong>The cardinal sin:</strong> being "stuck in the middle" -- neither cheap enough to win on price, nor distinctive enough to command premium. Firms that hedge across strategies bleed resources without winning any segment's loyalty.</p>

<p class="mb-4">✅ <strong>The consistency rule matters most:</strong> Every decision (pricing, quality, distribution, marketing) must reinforce the chosen strategy. One misaligned decision undermines all others.</p>

<ul class="mb-4 space-y-2">
  <li>🚫 A cost leader who invests in premium packaging <em>wastes money</em></li>
  <li>🚫 A differentiator who discounts <em>destroys brand equity</em></li>
</ul>

<p class="mt-6 text-center font-semibold">💡 Strategic clarity is not rigidity. It is discipline.</p>`,
  },
  case: {
    title: 'A Note from a Previous Strategist',
    emoji: '📋',
    content: `<p class="mb-4"><strong>In 2015, Maggi Noodles held 63% market share in India</strong>, then was banned overnight. 🚫</p>

<p class="mb-4">The food safety regulator found excess lead and MSG. Nestle recalled <strong>38,000 tonnes of product</strong> worth <strong>Rs 320 crore</strong>.</p>

<p class="mb-4">❌ <strong>Nestle's first instinct was denial:</strong></p>
<ul class="mb-4 space-y-2">
  <li>Disputed findings</li>
  <li>Questioned testing methods</li>
  <li>Delayed transparency</li>
</ul>
<p class="mb-4"><em>Public trust collapsed faster than sales did.</em></p>

<p class="mb-4">✅ <strong>The turning point was radical honesty:</strong></p>
<ul class="mb-4 space-y-2">
  <li>Destroyed existing stock <em>publicly</em></li>
  <li>Reformulated the product</li>
  <li>Engaged regulators collaboratively</li>
  <li>Ran the "Miss You" campaign, acknowledging the emotional bond consumers had with Maggi rather than defending the company</li>
</ul>

<p class="mb-4">📈 <strong>Within 18 months of re-entry, Maggi recaptured 57% market share.</strong></p>

<p class="mb-4">Not through discounting. Not through promotions. <strong>Through making the quality claim credible again.</strong></p>

<p class="mt-6 text-center font-semibold">💡 The speed of denial is inversely proportional to the speed of recovery.<br/>Brand equity is destroyed by silence and recovered by transparency, never by advertising alone.</p>`,
  },
  narrative: {
    title: 'A Note from a Previous Strategist',
    emoji: '🌿',
    content: `<p class="mb-4">🌳 <strong>On a great river grew a rose-apple tree</strong> whose fruit was extraordinarily sweet.</p>

<p class="mb-4">A monkey lived in its branches, eating freely. A crocodile swam below, and the monkey, being generous, threw fruit down to him every day. <strong>A friendship grew.</strong> 🥝🐊</p>

<p class="mb-4">💔 The crocodile's wife, hearing of the monkey's sweetness, said:<br/>
<em>"If he eats such fruit daily, his heart must be sweeter than anything. <strong>Bring it to me.</strong>"</em></p>

<p class="mb-4">The crocodile, torn between loyalty and greed, <strong>chose greed</strong>. He invited the monkey to cross the river on his back, planning to drown him.</p>

<p class="mb-4">⚠️ <strong>Midway across, the crocodile confessed.</strong></p>

<p class="mb-4">The monkey said calmly:<br/>
<em>"But I left my heart in the tree. Take me back and I will fetch it."</em></p>

<p class="mb-4">The foolish crocodile turned back. <strong>The monkey leapt to safety.</strong> 🎉</p>

<hr class="my-4">

<p class="mb-2">💔 <em>"You have lost a friend, a fruit supply, and your wife's respect, all at once."</em></p>

<p class="mb-2">✅ <strong>Generosity builds loyalty.</strong></p>
<p class="mb-2">❌ <strong>Greed destroys the relationship that made value possible.</strong></p>

<p class="mt-6 text-center font-semibold">💡 "I will not cross this river again."</p>`,
  },
}

// =============================================================================
// ROUND 3 RETRIEVAL PROMPT (single reinforcement -- no new content)
// Shown during reflection phase after Round 3 only.
// =============================================================================

export const ROUND_3_RETRIEVAL_PROMPT = 'Take a moment to reflect. Based on the preparation note you reviewed before the simulation began -- what strategic principle seems most relevant to your experience so far?'

// =============================================================================
// BEHAVIORAL MEASURES (tracked through existing decision/outcome data)
// These are the dependent variables for research analysis:
//
// 1. Positioning Stability: Did they maintain consistent strategy across rounds?
// 2. Quality Investment: How much did they invest in product quality over time?
// 3. Pricing Decisions: Price level patterns across rounds
// 4. Crisis Response: What changed in Round 4 (crisis round) decisions?
// 5. Recovery Strategy: Rounds 5-6 patterns after crisis
//
// Text Measures (from reflection text):
// - Trust language frequency
// - Consumer orientation
// - Ethical reasoning
// - Temporal orientation (short-term vs long-term)
// - Strategic consistency language
//
// Outcome Measures (from simulation engine):
// - Profit trajectory
// - Market share trajectory  
// - Brand equity trajectory
// - Recovery speed (post-crisis)
// =============================================================================

// Legacy exports for backward compatibility
export interface Intervention {
  title: string
  label: string
  content: string
  context: string
}

export function getIntervention(_condition: string, _roundNumber: number): Intervention | null {
  // No longer used -- clean experiment design removes continuous interventions
  return null
}

export interface CategoryHint {
  emoji: string
  label: string
  content: string
  ethicalNudge: string
}

export function getCategoryHint(_condition: string, _category: string): CategoryHint | null {
  // No longer used -- all decision hints are identical across groups
  return null
}
