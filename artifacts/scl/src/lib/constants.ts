// Strategic Consequence Lab - Constants

// Simulation settings
export const SIMULATION_CONFIG = {
  TOTAL_ROUNDS: 6,
  MONTHS_PER_ROUND: 6,
  TOTAL_DURATION_MONTHS: 36,
  
  // Timer durations (seconds)
  BRIEFING_DURATION: 180,      // 3 mins (concise briefings)
  DECISION_DURATION: 600,      // 10 mins (focused decision making)
  REFLECTION_DURATION: 120,    // 2 mins (quick reflection)
}

// Starting roles
export const STARTING_ROLES = [
  {
    id: 'startup',
    label: 'Startup Entrant',
    description: 'Launch a new brand in a competitive market. High risk, high potential.',
    icon: 'Rocket',
  },
  {
    id: 'leader',
    label: 'Established Leader',
    description: 'Defend your dominant position while sustaining growth.',
    icon: 'Crown',
  },
  {
    id: 'declining',
    label: 'Declining Brand',
    description: 'Revive a fading brand. Limited resources, urgent need for turnaround.',
    icon: 'TrendingDown',
  },
]

// Experimental conditions
export const EXPERIMENTAL_CONDITIONS = [
  { id: 'control', label: 'Control' },
  { id: 'framework', label: 'Framework' },
  { id: 'case', label: 'Case' },
  { id: 'narrative', label: 'Narrative' },
]

// Customer segments
export const CUSTOMER_SEGMENTS = [
  {
    id: 'budget_families',
    name: 'Budget Families',
    traits: ['Price sensitive', 'Value focused', 'Traditional preferences'],
  },
  {
    id: 'urban_students',
    name: 'Urban Students',
    traits: ['Convenience driven', 'Time poor', 'Digital natives'],
  },
  {
    id: 'health_seekers',
    name: 'Health Seekers',
    traits: ['Ingredient conscious', 'Willing to pay premium', 'Research products'],
  },
  {
    id: 'rural_loyalists',
    name: 'Rural Loyalists',
    traits: ['Trust legacy brands', 'Word-of-mouth influenced', 'Traditional retail'],
  },
  {
    id: 'young_professionals',
    name: 'Young Professionals',
    traits: ['Aspirational', 'Convenience seeking', 'Brand conscious'],
  },
]

// Decision categories
export const DECISION_CATEGORIES = {
  PRICING: {
    id: 'pricing',
    label: 'Pricing Strategy',
    fields: ['priceLevel', 'discountIntensity', 'promotionalPricing'],
  },
  MARKETING: {
    id: 'marketing',
    label: 'Marketing Allocation',
    fields: ['digitalAds', 'influencerMarketing', 'retailerPromotions', 'sampling'],
  },
  DISTRIBUTION: {
    id: 'distribution',
    label: 'Distribution Channels',
    fields: ['urbanRetail', 'ruralRetail', 'ecommerce', 'quickCommerce'],
  },
  PRODUCT: {
    id: 'product',
    label: 'Product Investment',
    fields: ['quality', 'packaging', 'innovation', 'flavorVariants'],
  },
  POSITIONING: {
    id: 'positioning',
    label: 'Brand Positioning',
    options: ['Affordable', 'Healthy', 'Trusted', 'Trendy', 'Premium'],
  },
  RESEARCH: {
    id: 'research',
    label: 'Consumer Research',
    fields: ['surveys', 'focusGroups', 'trendReports'],
  },
}

// Outcome metrics
export const OUTCOME_METRICS = [
  'revenue',
  'marketShare',
  'profitability',
  'brandEquity',
  'customerRetention',
  'awareness',
  'distributionReach',
  'urbanPenetration',
  'ruralPenetration',
]
