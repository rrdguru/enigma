'use client'

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  DollarSign, Megaphone, Truck, Package, Target, Search,
  ArrowRight, AlertTriangle, CheckCircle2, XCircle, Info, HelpCircle,
  Wallet, ChevronDown, ChevronUp, Compass, Star,
} from 'lucide-react'
import { SIMULATION_CONFIG } from '@/lib/constants'
import { toast } from 'sonner'
import {
  STRATEGIC_INTENTS, ALLOCATION_CATEGORIES, CATEGORY_LABELS, CATEGORY_SLIDERS,
  CEILING_MULTIPLIER, ROLE_POOLS, LEADER_FLOOR, LEADER_INERTIA_THRESHOLD, LEADER_INERTIA_COST,
  POSITIONING_CHANGE_COST, POSITIONING_SECONDARY_COST,
  getPoolSize, calculateInertiaCost, validateAllocation, getIntentNudge,
  allocationToDecisionInput, getCeiling, getSubSliderSum,
  extractDecisionInput, extractAllocation, extractStrategicIntent,
  DEFAULT_SUB_MIXES, DEFAULT_ALLOCATION,
  type AllocationCategory, type ResourceAllocation, type SubMixes, type StrategicIntent,
  type RoundDecisionsV2,
} from '@/lib/allocation'
import type { ResearchOrder } from '@/lib/research-products'
import ResearchMarketplace from './research-marketplace'

interface Props {
  roundNumber: number
  participantId: string
  onSubmit: (data: any) => void
  startingRole?: string
  experimentalCondition?: string
}

// ==============================
// SLIDER TOOLTIPS
// ==============================
const SLIDER_TOOLTIPS: Record<string, string> = {
  priceLevel: 'The retail price of your noodle packet. Left = cheapest in market (~Rs 5), Right = most expensive premium (~Rs 50+). Higher price means more revenue per unit but fewer buyers.',
  discountIntensity: 'How often and how deeply you discount. 0 = never discount, 100 = constant heavy discounts. Discounts boost short-term volume but train customers to wait for deals.',
  promotionalPricing: 'Special limited-time offers and bundle deals. 0 = no promos, 100 = always running promotions.',
  digitalAds: 'Online advertising (Google, social media, YouTube). Reaches urban, young, digitally-active consumers.',
  influencerMarketing: 'Partnering with social media influencers and content creators. Builds credibility with younger audiences.',
  retailerPromotions: 'Trade promotions and incentives for retailers. Critical for shelf space and visibility.',
  sampling: 'Free product sampling at colleges, offices, events. Best way to generate first trial.',
  urbanRetail: 'Presence in city supermarkets, convenience stores, and modern trade.',
  ruralRetail: 'Presence in village shops and small-town kirana stores. Slower to build but very loyal.',
  ecommerce: 'Selling on Amazon, Flipkart, BigBasket. Growing fast and cost-efficient.',
  quickCommerce: 'Availability on Blinkit, Zepto, Swiggy Instamart. Urban-only but very high growth.',
  quality: 'Investment in ingredients, taste, and nutritional quality. Affects how satisfied consumers are after purchase.',
  packaging: 'Investment in packaging design and materials. Affects shelf appeal and brand perception.',
  innovation: 'R&D for new products, formats, and technologies. High risk, high reward.',
  flavorVariants: 'Number of flavor options in your product line. More variety attracts segments but increases complexity.',
  surveys: 'Quantitative consumer surveys to measure preferences and satisfaction.',
  focusGroups: 'Qualitative focus group discussions with target consumers. Reveals hidden motivations.',
  trendReports: 'Industry intelligence and market trend analysis.',
}

// ==============================
// CATEGORY ICONS
// ==============================
const CATEGORY_ICONS: Record<AllocationCategory, any> = {
  marketing: Megaphone,
  distribution: Truck,
  product: Package,
  pricingTactics: DollarSign,
  research: Search,
}

const CATEGORY_COLORS: Record<AllocationCategory, { bg: string; border: string; text: string; light: string }> = {
  marketing: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-800', light: 'bg-blue-500' },
  distribution: { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-800', light: 'bg-emerald-500' },
  product: { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-800', light: 'bg-purple-500' },
  pricingTactics: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-800', light: 'bg-amber-500' },
  research: { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-800', light: 'bg-indigo-500' },
}

const CATEGORY_HINTS: Record<AllocationCategory, string> = {
  marketing: 'Controls how aggressively your brand reaches consumers — through digital channels, trade deals, influencer partnerships, and sampling. Different channels reach different audiences.',
  distribution: 'Controls where consumers can physically find and buy your product — urban stores, rural shops, e-commerce, and quick delivery apps.',
  product: 'Controls the quality, presentation, and variety of what you put on shelf. Consumers who buy once notice these signals.',
  pricingTactics: 'Controls promotional activity. Discounts and deals affect short-term purchase behavior and consumer price expectations.',
  research: 'Controls what market intelligence you gather this round. Research findings appear in your reports after decisions are submitted.',
}

// Human-friendly slider labels
const SLIDER_LABELS: Record<string, { label: string; low: string; high: string }> = {
  digitalAds: { label: 'Digital Ads', low: 'Zero digital', high: 'All-in digital' },
  influencerMarketing: { label: 'Influencer Marketing', low: 'No influencers', high: 'Heavy influencer' },
  retailerPromotions: { label: 'Retailer Promotions', low: 'No trade deals', high: 'Max trade push' },
  sampling: { label: 'Product Sampling', low: 'No sampling', high: 'Mass sampling' },
  urbanRetail: { label: 'Urban Retail', low: 'Skip cities', high: 'Urban focus' },
  ruralRetail: { label: 'Rural Retail', low: 'Skip rural', high: 'Deep rural' },
  ecommerce: { label: 'E-commerce', low: 'No e-comm', high: 'E-comm first' },
  quickCommerce: { label: 'Quick Commerce', low: 'No q-comm', high: 'Max q-comm' },
  quality: { label: 'Quality', low: 'Basic quality', high: 'Premium quality' },
  packaging: { label: 'Packaging', low: 'Plain pack', high: 'Designer pack' },
  innovation: { label: 'Innovation', low: 'Play it safe', high: 'Bold innovation' },
  flavorVariants: { label: 'Flavor Variants', low: 'One flavor', high: 'Many flavors' },
  discountIntensity: { label: 'Discount Intensity', low: 'No discounts', high: 'Heavy discounts' },
  promotionalPricing: { label: 'Promotional Pricing', low: 'No promos', high: 'Constant deals' },
  surveys: { label: 'Surveys', low: 'No surveys', high: 'Heavy surveying' },
  focusGroups: { label: 'Focus Groups', low: 'No groups', high: 'Deep qualitative' },
  trendReports: { label: 'Trend Reports', low: 'No intel', high: 'Full market intel' },
}

// ==============================
// SUB-SLIDER COMPONENT
// ==============================
function TacticalSlider({ sliderKey, value, onChange, ceiling, currentSum, disabled }: {
  sliderKey: string; value: number; onChange: (v: number) => void
  ceiling: number; currentSum: number; disabled: boolean
}) {
  const [showTip, setShowTip] = useState(false)
  const meta = SLIDER_LABELS[sliderKey] || { label: sliderKey, low: '0', high: '100' }
  const tooltip = SLIDER_TOOLTIPS[sliderKey]

  const handleChange = (newVal: number) => {
    if (disabled && newVal > value) return
    const otherSum = currentSum - value
    const maxAllowed = Math.max(0, ceiling - otherSum)
    onChange(Math.min(newVal, maxAllowed, 100))
  }

  return (
    <div className="group">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-700">{meta.label}</span>
          {tooltip && (
            <div className="relative">
              <button onClick={() => setShowTip(!showTip)} onMouseEnter={() => setShowTip(true)} onMouseLeave={() => setShowTip(false)}
                className="text-slate-300 hover:text-blue-500 transition-colors">
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
              {showTip && (
                <div className="absolute z-50 left-6 top-0 w-72 bg-slate-900 text-white rounded-xl p-3 shadow-xl pointer-events-none">
                  <div className="text-xs leading-relaxed">{tooltip}</div>
                  <div className="absolute top-2.5 -left-2 w-0 h-0 border-t-[6px] border-b-[6px] border-r-[6px] border-transparent border-r-slate-900" />
                </div>
              )}
            </div>
          )}
        </div>
        <span className={`text-sm font-mono font-bold ${value > 0 ? 'text-blue-700' : 'text-slate-300'}`}>{value}</span>
      </div>
      <div className="flex items-center gap-2 mb-0.5">
        <span className="text-[10px] text-slate-400 w-20 text-left">{meta.low}</span>
        <div className="flex-1">
          <input
            type="range" min="0" max="100" value={value}
            onChange={(e) => handleChange(parseInt(e.target.value))}
            disabled={disabled && value === 0}
            className={`w-full h-2 rounded-lg appearance-none cursor-pointer ${
              disabled ? 'bg-slate-100 accent-slate-400' : 'bg-slate-200 accent-blue-600'
            }`}
          />
        </div>
        <span className="text-[10px] text-slate-400 w-20 text-right">{meta.high}</span>
      </div>
    </div>
  )
}

// ==============================
// POSITIONING OPTIONS
// ==============================
const POSITIONING_OPTIONS = [
  { id: 'Affordable', desc: 'Best value for money', warn: 'Limits pricing power', emoji: '💰' },
  { id: 'Healthy', desc: 'Clean ingredients, nutrition first', warn: 'Must back with real quality', emoji: '🥦' },
  { id: 'Trusted', desc: 'Reliable, consistent, safe', warn: 'Slower to build trial', emoji: '🛡️' },
  { id: 'Trendy', desc: 'Cool, modern, social-native', warn: 'Trends fade quickly', emoji: '🔥' },
  { id: 'Premium', desc: 'Superior quality, aspirational', warn: 'Limits volume', emoji: '⭐' },
]

// ==============================
// MAIN COMPONENT
// ==============================
export default function DecisionsMaker({ roundNumber, participantId, onSubmit, startingRole, experimentalCondition }: Props) {
  const role = startingRole || 'startup'

  const [startTime] = useState(new Date())
  const [submitting, setSubmitting] = useState(false)

  // Step tracking: intent -> positioning -> allocation -> tactical -> review
  const [currentStep, setCurrentStep] = useState<'intent' | 'positioning' | 'allocation' | 'tactical' | 'review'>('intent')

  const stepTimingRef = useRef<{ step: string; enteredAt: number }>({ step: 'intent', enteredAt: Date.now() })
  const [showConfirmation, setShowConfirmation] = useState(false)

  // Strategic Intent
  const [primaryIntent, setPrimaryIntent] = useState<string>('')
  const [secondaryIntent, setSecondaryIntent] = useState<string>('')
  const [priorIntent, setPriorIntent] = useState<StrategicIntent | null>(null)

  // Resource Allocation
  const [allocation, setAllocation] = useState<ResourceAllocation>({ ...DEFAULT_ALLOCATION })
  const [priorAllocation, setPriorAllocation] = useState<ResourceAllocation | null>(null)
  const [prevProfitability, setPrevProfitability] = useState<number | undefined>(undefined)

  // Tactical sub-sliders
  const [subMixes, setSubMixes] = useState<SubMixes>(JSON.parse(JSON.stringify(DEFAULT_SUB_MIXES)))
  const [expandedCategory, setExpandedCategory] = useState<AllocationCategory | null>(null)

  // Independent choices
  const [priceLevel, setPriceLevel] = useState(50)
  const [primaryPositioning, setPrimaryPositioning] = useState('Trusted')
  const [secondaryPositioning, setSecondaryPositioning] = useState('')
  const [prevPrimaryPositioning, setPrevPrimaryPositioning] = useState<string | null>(null)
  const [prevSecondaryPositioning, setPrevSecondaryPositioning] = useState<string | null>(null)

  // Declining brand: Strategic Priority
  const [strategicPriority, setStrategicPriority] = useState<string>('')

  // Confidence (1-5)
  const [confidence, setConfidence] = useState<number>(0)
  const [researchOrders, setResearchOrders] = useState<ResearchOrder[]>([])

  // Load state
  const [priorLoaded, setPriorLoaded] = useState(false)
  const [allCategoriesExpanded, setAllCategoriesExpanded] = useState(new Set<AllocationCategory>())

  // ==============================
  // COMPUTED VALUES
  // ==============================

  const positioningCost = useMemo(() => {
    let cost = 0
    if (prevPrimaryPositioning !== null && primaryPositioning !== prevPrimaryPositioning) {
      cost += POSITIONING_CHANGE_COST
    }
    if (prevSecondaryPositioning !== null && secondaryPositioning !== prevSecondaryPositioning) {
      cost += POSITIONING_SECONDARY_COST
    }
    return cost
  }, [primaryPositioning, secondaryPositioning, prevPrimaryPositioning, prevSecondaryPositioning])

  const basePoolSize = useMemo(() => getPoolSize(role, roundNumber, prevProfitability), [role, roundNumber, prevProfitability])

  const inertiaCost = useMemo(() => {
    if (role !== 'leader') return 0
    return calculateInertiaCost(allocation, priorAllocation)
  }, [role, allocation, priorAllocation])

  const effectivePool = useMemo(() => {
    return Math.max(0, basePoolSize - positioningCost - inertiaCost)
  }, [basePoolSize, positioningCost, inertiaCost])

  const allocationTotal = useMemo(() => {
    return ALLOCATION_CATEGORIES.reduce((s, c) => s + (allocation[c] ?? 0), 0)
  }, [allocation])

  const allocationRemaining = effectivePool - allocationTotal

  const validation = useMemo(() => {
    return validateAllocation(allocation, role, effectivePool, priorAllocation, strategicPriority)
  }, [allocation, role, effectivePool, priorAllocation, strategicPriority])

  const unusedCapacity = useMemo(() => {
    const result: Record<string, number> = {}
    for (const cat of ALLOCATION_CATEGORIES) {
      const ceiling = getCeiling(allocation[cat])
      const used = getSubSliderSum(cat, subMixes)
      result[cat] = Math.max(0, ceiling - used)
    }
    return result
  }, [allocation, subMixes])

  const totalUnusedCapacity = useMemo(() => {
    return Object.values(unusedCapacity).reduce((s, v) => s + v, 0)
  }, [unusedCapacity])

  // Display price: map 0-100 internally to Rs 5-50 for display
  const displayPrice = useMemo(() => Math.round(5 + (priceLevel / 100) * 45), [priceLevel])

  // ==============================
  // LOAD PRIOR DECISIONS
  // ==============================

  useEffect(() => {
    if (roundNumber > 1) loadPriorDecisions()
  }, [roundNumber])

  const loadPriorDecisions = async () => {
    try {
      const res = await fetch(`/api/participants/${participantId}/progress`)
      const progress = await res.json()

      if (progress.lastDecisions) {
        const raw = progress.lastDecisions

        if (raw.version === 2) {
          if (raw.allocation) {
            const { poolSize, ...prevAlloc } = raw.allocation
            setPriorAllocation(prevAlloc)
            setAllocation({ ...prevAlloc })
          }
          if (raw.decisions) {
            const d = raw.decisions
            if (d.marketing) setSubMixes(prev => ({ ...prev, marketing: { ...d.marketing } }))
            if (d.distribution) setSubMixes(prev => ({ ...prev, distribution: { ...d.distribution } }))
            if (d.product) setSubMixes(prev => ({ ...prev, product: { ...d.product } }))
            if (d.pricing) {
              setSubMixes(prev => ({ ...prev, pricingTactics: { discountIntensity: d.pricing.discountIntensity ?? 0, promotionalPricing: d.pricing.promotionalPricing ?? 0 } }))
              setPriceLevel(d.pricing.priceLevel ?? 50)
            }
            if (d.research) setSubMixes(prev => ({ ...prev, research: { ...d.research } }))
            if (d.positioning) {
              if (typeof d.positioning === 'string') {
                setPrimaryPositioning(d.positioning)
                setPrevPrimaryPositioning(d.positioning)
                setPrevSecondaryPositioning('')
              } else if (d.positioning.primary) {
                setPrimaryPositioning(d.positioning.primary)
                setSecondaryPositioning(d.positioning.secondary || '')
                setPrevPrimaryPositioning(d.positioning.primary)
                setPrevSecondaryPositioning(d.positioning.secondary || '')
              }
            }
          }
          if (raw.strategicIntent) setPriorIntent(raw.strategicIntent)
          if (raw.strategicPriority) setStrategicPriority(raw.strategicPriority)
        } else {
          const d = raw
          if (d.pricing) {
            setPriceLevel(d.pricing.priceLevel ?? 50)
            setSubMixes(prev => ({ ...prev, pricingTactics: { discountIntensity: d.pricing.discountIntensity ?? 0, promotionalPricing: d.pricing.promotionalPricing ?? 0 } }))
          }
          if (d.marketing) setSubMixes(prev => ({ ...prev, marketing: { ...d.marketing } }))
          if (d.distribution) setSubMixes(prev => ({ ...prev, distribution: { ...d.distribution } }))
          if (d.product) setSubMixes(prev => ({ ...prev, product: { ...d.product } }))
          if (d.research) setSubMixes(prev => ({ ...prev, research: { ...d.research } }))
          if (d.positioning) {
            if (typeof d.positioning === 'string') {
              setPrimaryPositioning(d.positioning)
              setPrevPrimaryPositioning(d.positioning)
              setPrevSecondaryPositioning('')
            } else if (d.positioning.primary) {
              setPrimaryPositioning(d.positioning.primary)
              setSecondaryPositioning(d.positioning.secondary || '')
              setPrevPrimaryPositioning(d.positioning.primary)
              setPrevSecondaryPositioning(d.positioning.secondary || '')
            }
          }
          const pool = getPoolSize(role, roundNumber)
          const balanced = Math.floor(pool / 5)
          const remainder = pool - balanced * 5
          setAllocation({
            marketing: balanced + (remainder > 0 ? 1 : 0),
            distribution: balanced + (remainder > 1 ? 1 : 0),
            product: balanced + (remainder > 2 ? 1 : 0),
            pricingTactics: balanced + (remainder > 3 ? 1 : 0),
            research: balanced,
          })
          setPriorAllocation(null)
        }
        setPriorLoaded(true)
      }

      const outRes = await fetch(`/api/participants/${participantId}/outcomes?round=${roundNumber}`)
      const outData = await outRes.json()
      if (outData.currentOutcomes?.profitability != null) {
        setPrevProfitability(outData.currentOutcomes.profitability)
      }
    } catch { /* silently handle */ }
  }

  // ==============================
  // ALLOCATION HANDLERS
  // ==============================

  const setAllocationValue = useCallback((category: AllocationCategory, value: number) => {
    setAllocation(prev => {
      const clamped = Math.max(0, value)
      if (role === 'leader' && clamped < LEADER_FLOOR) {
        return { ...prev, [category]: LEADER_FLOOR }
      }
      return { ...prev, [category]: clamped }
    })
  }, [role])

  // ==============================
  // SUB-SLIDER HANDLERS
  // ==============================

  const updateSubSlider = useCallback((category: AllocationCategory, key: string, value: number) => {
    setSubMixes(prev => {
      const catMix = { ...prev[category] as any }
      catMix[key] = Math.max(0, Math.min(100, value))
      return { ...prev, [category]: catMix }
    })
  }, [])

  useEffect(() => {
    for (const cat of ALLOCATION_CATEGORIES) {
      if (allocation[cat] === 0) {
        const currentSum = getSubSliderSum(cat, subMixes)
        if (currentSum > 0) {
          setSubMixes(prev => {
            const reset = { ...prev[cat] as any }
            for (const k of Object.keys(reset)) reset[k] = 0
            return { ...prev, [cat]: reset }
          })
        }
      }
    }
  }, [allocation])

  // ==============================
  // ATTENTION INSTRUMENTATION
  // ==============================

  const fireStepTiming = useCallback((screen: string, durationMs: number) => {
    if (!participantId || durationMs < 500) return
    fetch(`/api/participants/${participantId}/timing`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roundNumber, screen, durationMs }),
    }).catch(() => {})
  }, [participantId, roundNumber])

  useEffect(() => {
    const prev = stepTimingRef.current
    if (prev.step !== currentStep) {
      fireStepTiming(`decisions_${prev.step}`, Date.now() - prev.enteredAt)
      stepTimingRef.current = { step: currentStep, enteredAt: Date.now() }
    }
  }, [currentStep, fireStepTiming])

  // ==============================
  // SUBMIT
  // ==============================

  const handleSubmit = useCallback(async (autoSubmit = false) => {
    if (submitting) return

    if (!autoSubmit) {
      if (!primaryIntent) {
        toast.error('Please select your strategic intent first.')
        setCurrentStep('intent')
        return
      }
      if (allocationRemaining !== 0) {
        toast.error(`You must allocate all ${effectivePool} points. ${allocationRemaining} remaining.`)
        setCurrentStep('allocation')
        return
      }
      if (!validation.valid) {
        toast.error(validation.errors[0])
        setCurrentStep('allocation')
        return
      }
      if (confidence === 0) {
        toast.error('Please rate your confidence level before submitting.')
        setCurrentStep('review')
        return
      }
      if (!showConfirmation) {
        setShowConfirmation(true)
        return
      }
    }

    setSubmitting(true)
    fireStepTiming('decisions_review', Date.now() - stepTimingRef.current.enteredAt)

    const duration = Math.floor((new Date().getTime() - startTime.getTime()) / 1000)

    const positioning = secondaryPositioning
      ? { primary: primaryPositioning, secondary: secondaryPositioning }
      : primaryPositioning

    const decisionInput = allocationToDecisionInput(subMixes, priceLevel, positioning)

    const roundDecisions: RoundDecisionsV2 = {
      version: 2,
      strategicIntent: {
        primary: primaryIntent,
        ...(secondaryIntent ? { secondary: secondaryIntent } : {}),
      },
      allocation: {
        ...allocation,
        poolSize: effectivePool,
      },
      decisions: decisionInput,
      ...(role === 'declining' && strategicPriority ? { strategicPriority } : {}),
      confidence: confidence || undefined,
      unusedCapacity: totalUnusedCapacity > 0 ? unusedCapacity : undefined,
      researchOrders: researchOrders.length > 0 ? researchOrders : undefined,
    }

    try {
      await fetch('/api/rounds/update-phase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participantId, roundNumber, phase: 'decision', duration, data: roundDecisions }),
      })
      onSubmit({ decisions: roundDecisions })
    } catch {
      toast.error('Failed to save decisions')
      setSubmitting(false)
    }
  }, [
    submitting, startTime, primaryIntent, secondaryIntent, allocation, subMixes,
    priceLevel, primaryPositioning, secondaryPositioning, role, strategicPriority,
    confidence, effectivePool, allocationRemaining, validation, participantId,
    roundNumber, onSubmit, showConfirmation, unusedCapacity, totalUnusedCapacity, researchOrders,
    fireStepTiming,
  ])

  const handleSubmitRef = useRef(handleSubmit)
  handleSubmitRef.current = handleSubmit

  // ==============================
  // RENDER
  // ==============================

  const steps = [
    { id: 'intent' as const, label: 'Strategic Intent', icon: Compass, done: !!primaryIntent },
    { id: 'positioning' as const, label: 'Brand Positioning', icon: Target, done: !!primaryPositioning },
    { id: 'allocation' as const, label: 'Resource Allocation', icon: Wallet, done: allocationRemaining === 0 && validation.valid },
    { id: 'tactical' as const, label: 'Tactical Decisions', icon: Search, done: allCategoriesExpanded.size >= ALLOCATION_CATEGORIES.filter(c => allocation[c] > 0).length },
    { id: 'review' as const, label: 'Review & Submit', icon: CheckCircle2, done: false },
  ]

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-5xl mx-auto">

      {/* STEP NAVIGATION */}
      <div className="flex gap-1 mb-4">
        {steps.map((step, i) => (
          <button key={step.id} onClick={() => setCurrentStep(step.id)}
            className={`flex items-center gap-1 px-2 py-2 rounded-xl text-xs font-semibold transition-all flex-1 justify-center ${
              currentStep === step.id
                ? 'bg-blue-600 text-white shadow-md'
                : step.done
                  ? 'bg-green-50 border-2 border-green-300 text-green-700'
                  : 'bg-white border border-slate-200 text-slate-400 hover:bg-slate-50'
            }`}>
            <step.icon className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="hidden md:inline truncate">{step.label}</span>
            <span className="md:hidden">{i + 1}</span>
            {step.done && currentStep !== step.id && <CheckCircle2 className="w-3 h-3 text-green-500" />}
          </button>
        ))}
      </div>

      {/* ============ STEP 1: STRATEGIC INTENT ============ */}
      {currentStep === 'intent' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-2xl p-5 shadow-lg">
            <div className="flex items-start gap-3">
              <Compass className="w-6 h-6 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-base font-bold mb-1">What is your primary strategic objective this round?</p>
                <p className="text-sm text-blue-100 leading-relaxed">Before allocating resources, decide what you are trying to accomplish in the market. Your intent frames your allocation — but does not lock it.</p>
              </div>
            </div>
          </div>

          {priorIntent && (
            <div className="bg-slate-100 border border-slate-200 rounded-xl p-3 flex items-center gap-2 text-sm text-slate-500">
              <span>Last round's intent:</span>
              <span className="font-semibold text-slate-700">
                {STRATEGIC_INTENTS.find(i => i.id === priorIntent.primary)?.label || priorIntent.primary}
                {priorIntent.secondary && ` + ${STRATEGIC_INTENTS.find(i => i.id === priorIntent.secondary)?.label || priorIntent.secondary}`}
              </span>
            </div>
          )}

          <div>
            <h4 className="text-sm font-bold text-slate-700 mb-3">Primary Objective (required)</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {STRATEGIC_INTENTS.map(intent => (
                <button key={intent.id}
                  onClick={() => {
                    setPrimaryIntent(intent.id)
                    if (secondaryIntent === intent.id) setSecondaryIntent('')
                  }}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${
                    primaryIntent === intent.id
                      ? 'border-blue-500 bg-blue-50 shadow-md ring-2 ring-blue-200'
                      : 'border-slate-200 hover:border-blue-300'
                  }`}>
                  <div className="text-xl mb-1">{intent.emoji}</div>
                  <div className="text-sm font-bold text-slate-900 mb-0.5">{intent.label}</div>
                  <div className="text-xs text-slate-500">{intent.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold text-slate-700 mb-2">Secondary Objective (optional)</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              <button onClick={() => setSecondaryIntent('')}
                className={`p-3 rounded-xl border-2 text-center transition-all text-sm ${!secondaryIntent ? 'border-slate-400 bg-slate-50' : 'border-slate-200 hover:border-slate-300'}`}>
                None
              </button>
              {STRATEGIC_INTENTS.filter(i => i.id !== primaryIntent).map(intent => (
                <button key={intent.id} onClick={() => setSecondaryIntent(intent.id)}
                  className={`p-3 rounded-xl border-2 text-center transition-all ${
                    secondaryIntent === intent.id ? 'border-indigo-500 bg-indigo-50 shadow-sm' : 'border-slate-200 hover:border-indigo-300'
                  }`}>
                  <div className="text-lg">{intent.emoji}</div>
                  <div className="text-xs font-semibold text-slate-700">{intent.label}</div>
                </button>
              ))}
            </div>
          </div>

          {primaryIntent && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="text-sm text-blue-800 leading-relaxed">
                <span className="font-semibold">Nudge:</span> {getIntentNudge(primaryIntent)}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button onClick={() => {
              if (!primaryIntent) { toast.error('Select at least a primary objective.'); return }
              setCurrentStep('positioning')
            }}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-all shadow-md">
              Continue to Positioning <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}

      {/* ============ STEP 2: BRAND POSITIONING ============ */}
      {currentStep === 'positioning' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-2xl p-5 shadow-lg">
            <div className="flex items-start gap-3">
              <Target className="w-6 h-6 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-base font-bold mb-1">How do you want consumers to perceive your brand?</p>
                <p className="text-sm text-violet-100 leading-relaxed">
                  {roundNumber === 1
                    ? 'Round 1: establishing your brand identity is free. Choose wisely — changing later is costly.'
                    : 'Changing your positioning costs resource points. Set your direction before allocating resources so you can see exactly how much you have left.'}
                </p>
              </div>
            </div>
          </div>

          {/* Cost preview card */}
          {roundNumber > 1 && (
            <div className={`border-2 rounded-2xl p-4 ${positioningCost > 0 ? 'bg-amber-50 border-amber-300' : 'bg-emerald-50 border-emerald-300'}`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-sm font-bold ${positioningCost > 0 ? 'text-amber-800' : 'text-emerald-800'}`}>
                    {positioningCost > 0 ? `Repositioning cost: ${positioningCost} pts` : 'No repositioning cost (consistent positioning)'}
                  </p>
                  {positioningCost > 0 && (
                    <p className="text-xs text-amber-600 mt-0.5">Deducted from your resource pool before allocation</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Pool after positioning</p>
                  <p className={`text-2xl font-mono font-black ${positioningCost > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                    {basePoolSize - positioningCost}
                  </p>
                  <p className="text-xs text-slate-400">of {basePoolSize} base pts</p>
                </div>
              </div>
              <div className="mt-3 w-full h-2.5 bg-white/60 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${positioningCost > 0 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.min(100, ((basePoolSize - positioningCost) / basePoolSize) * 100)}%` }}
                />
              </div>
              {positioningCost > 0 && (
                <p className="text-xs text-amber-600 mt-2">
                  💡 Repositioning cost: {POSITIONING_CHANGE_COST} pts for primary change
                  {prevSecondaryPositioning !== null && secondaryPositioning !== prevSecondaryPositioning ? ` + ${POSITIONING_SECONDARY_COST} pts for secondary change` : ''}
                </p>
              )}
            </div>
          )}

          {/* Primary positioning */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-bold text-slate-700">Primary Positioning (required)</span>
              {prevPrimaryPositioning && (
                <span className="text-xs text-slate-400">Last round: <span className="font-medium text-slate-600">{prevPrimaryPositioning}</span></span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {POSITIONING_OPTIONS.map(pos => {
                const isSelected = primaryPositioning === pos.id
                const changed = prevPrimaryPositioning !== null && pos.id !== prevPrimaryPositioning
                return (
                  <button key={pos.id}
                    onClick={() => { setPrimaryPositioning(pos.id); if (secondaryPositioning === pos.id) setSecondaryPositioning('') }}
                    className={`p-4 rounded-xl border-2 text-center transition-all ${
                      isSelected ? 'border-violet-500 bg-violet-50 shadow-md ring-2 ring-violet-200' : 'border-slate-200 hover:border-violet-300'
                    }`}>
                    <div className="text-2xl mb-1">{pos.emoji}</div>
                    <div className="text-sm font-bold text-slate-900 mb-0.5">{pos.id}</div>
                    <div className="text-[11px] text-slate-500 leading-tight">{pos.desc}</div>
                    {isSelected && roundNumber > 1 && changed && (
                      <div className="mt-1 text-[10px] text-amber-600 font-semibold">Costs {POSITIONING_CHANGE_COST} pts</div>
                    )}
                    {isSelected && (!changed || roundNumber === 1) && (
                      <div className="mt-1 text-[10px] text-emerald-600 font-semibold">Free</div>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Secondary positioning */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-bold text-slate-700">Secondary Positioning (optional)</span>
              {prevSecondaryPositioning !== null && prevSecondaryPositioning && (
                <span className="text-xs text-slate-400">Last round: <span className="font-medium text-slate-600">{prevSecondaryPositioning}</span></span>
              )}
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              <button onClick={() => setSecondaryPositioning('')}
                className={`p-2 rounded-lg border-2 text-center text-xs ${!secondaryPositioning ? 'border-slate-400 bg-slate-50 font-bold' : 'border-slate-200'}`}>
                None
              </button>
              {POSITIONING_OPTIONS.filter(p => p.id !== primaryPositioning).map(pos => {
                const changed = prevSecondaryPositioning !== null && pos.id !== prevSecondaryPositioning
                return (
                  <button key={pos.id} onClick={() => setSecondaryPositioning(pos.id)}
                    className={`p-2 rounded-lg border-2 text-center text-xs transition-all ${
                      secondaryPositioning === pos.id ? 'border-violet-500 bg-violet-50' : 'border-slate-200 hover:border-violet-300'
                    }`}>
                    {pos.emoji} {pos.id}
                    {secondaryPositioning === pos.id && roundNumber > 1 && changed && (
                      <div className="text-[9px] text-amber-600 font-semibold">+{POSITIONING_SECONDARY_COST}pts</div>
                    )}
                  </button>
                )
              })}
            </div>
            <p className="text-xs text-slate-400 mt-2">
              A secondary positioning adds nuance but also costs {POSITIONING_SECONDARY_COST} pts if changed from last round.
            </p>
          </div>

          {/* Warning about positioning meaning */}
          {primaryPositioning && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                <span className="font-bold text-slate-800">{primaryPositioning}:</span>{' '}
                {POSITIONING_OPTIONS.find(p => p.id === primaryPositioning)?.desc}.{' '}
                <span className="text-amber-700">Watch out: {POSITIONING_OPTIONS.find(p => p.id === primaryPositioning)?.warn}.</span>{' '}
                Your resource allocations in the next step should support this positioning.
              </p>
            </div>
          )}

          <div className="flex justify-between">
            <button onClick={() => setCurrentStep('intent')}
              className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-all">
              Back to Intent
            </button>
            <button onClick={() => setCurrentStep('allocation')}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-all shadow-md">
              Continue to Allocation <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}

      {/* ============ STEP 3: RESOURCE ALLOCATION ============ */}
      {currentStep === 'allocation' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-2xl p-5 shadow-lg">
            <div className="flex items-start gap-3">
              <Wallet className="w-6 h-6 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-base font-bold mb-1">Allocate your resources across 5 areas</p>
                <p className="text-sm text-emerald-100 leading-relaxed">
                  You have <strong>{effectivePool} points</strong> to distribute. Every point to one area is a point taken from another.
                  {positioningCost > 0 && ` (${positioningCost} pts already deducted for repositioning.)`}
                  {role === 'leader' && ` As market leader, each category must have at least ${LEADER_FLOOR} points.`}
                  {role === 'declining' && ' Designate one category as your Strategic Priority.'}
                </p>
              </div>
            </div>
          </div>

          {/* Pool Status */}
          <div className={`border-2 rounded-2xl p-4 shadow-md transition-colors ${
            allocationRemaining === 0 ? 'bg-emerald-50 border-emerald-300' :
            allocationRemaining < 0 ? 'bg-red-50 border-red-300' :
            'bg-white border-slate-200'
          }`}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-700">Resource Pool</span>
                {prevProfitability != null && roundNumber > 1 && (
                  <span className="text-xs text-slate-400">
                    (adjusted by {prevProfitability > 0 ? '+' : ''}{prevProfitability.toFixed(0)}% profitability)
                  </span>
                )}
              </div>
              <div className={`text-2xl font-mono font-black ${
                allocationRemaining === 0 ? 'text-emerald-600' :
                allocationRemaining < 0 ? 'text-red-600' : 'text-blue-600'
              }`}>
                {allocationRemaining} <span className="text-sm font-medium">remaining</span>
              </div>
            </div>
            <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-300 ${
                allocationRemaining === 0 ? 'bg-emerald-500' :
                allocationRemaining < 0 ? 'bg-red-500' : 'bg-blue-500'
              }`} style={{ width: `${Math.min(100, (allocationTotal / effectivePool) * 100)}%` }} />
            </div>
            {inertiaCost > 0 && (
              <div className="text-xs text-amber-600 mt-2 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Inertia cost: {inertiaCost} pts (large organizational shifts)
              </div>
            )}
          </div>

          {/* Carry-forward banner */}
          {priorLoaded && priorAllocation && (
            <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex items-start gap-2 text-sm">
              <Info className="w-4 h-4 text-indigo-600 flex-shrink-0 mt-0.5" />
              <span className="text-indigo-700">Allocation carried forward from Round {roundNumber - 1}. Adjust using the sliders below.</span>
            </div>
          )}

          {/* Allocation Sliders */}
          <div className="space-y-3">
            {ALLOCATION_CATEGORIES.map(cat => {
              const Icon = CATEGORY_ICONS[cat]
              const colors = CATEGORY_COLORS[cat]
              const val = allocation[cat] ?? 0
              const pct = effectivePool > 0 ? (val / effectivePool) * 100 : 0
              const isPriority = role === 'declining' && strategicPriority === cat
              const belowFloor = role === 'leader' && val < LEADER_FLOOR
              const sliderMin = role === 'leader' ? LEADER_FLOOR : 0
              // Slider max: current value + whatever is remaining (can only go up by remaining)
              const sliderMax = val + Math.max(0, allocationRemaining)

              return (
                <div key={cat} className={`border-2 rounded-xl p-4 transition-all ${
                  isPriority ? 'border-blue-400 bg-blue-50 ring-2 ring-blue-200' :
                  belowFloor ? 'border-red-300 bg-red-50' :
                  `${colors.bg} ${colors.border}`
                }`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Icon className={`w-4 h-4 ${colors.text}`} />
                      <span className={`text-sm font-bold ${colors.text}`}>{CATEGORY_LABELS[cat]}</span>
                      {isPriority && <span className="text-[10px] bg-blue-600 text-white px-2 py-0.5 rounded-full font-bold">PRIORITY</span>}
                      {priorAllocation && (
                        <span className="text-[10px] text-slate-400 font-mono">
                          (was {priorAllocation[cat]})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {role === 'declining' && (
                        <button
                          onClick={() => setStrategicPriority(strategicPriority === cat ? '' : cat)}
                          className={`text-[10px] px-2 py-1 rounded-lg border font-semibold transition-all ${
                            isPriority
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-white text-slate-500 border-slate-300 hover:border-blue-400'
                          }`}>
                          {isPriority ? '✓ Priority' : 'Set Priority'}
                        </button>
                      )}
                      <span className={`text-2xl font-mono font-black w-12 text-right ${colors.text}`}>{val}</span>
                    </div>
                  </div>

                  {/* Allocation slider */}
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-400 w-6 text-right">{sliderMin}</span>
                    <input
                      type="range"
                      min={sliderMin}
                      max={Math.max(sliderMin, sliderMax)}
                      value={val}
                      onChange={(e) => setAllocationValue(cat, parseInt(e.target.value))}
                      className={`flex-1 h-3 rounded-lg appearance-none cursor-pointer ${colors.light} accent-current`}
                      style={{ accentColor: cat === 'marketing' ? '#3b82f6' : cat === 'distribution' ? '#10b981' : cat === 'product' ? '#8b5cf6' : cat === 'pricingTactics' ? '#f59e0b' : '#6366f1' }}
                    />
                    <span className="text-[10px] text-slate-400 w-6">{effectivePool}</span>
                  </div>

                  <div className="flex justify-between mt-1">
                    <span className="text-[10px] text-slate-400">{val > 0 ? `Ceiling: ${getCeiling(val)} tactical pts` : 'No capacity allocated'}</span>
                    <span className="text-[10px] text-slate-400">{pct.toFixed(0)}% of pool</span>
                  </div>

                  {belowFloor && (
                    <div className="text-xs text-red-600 mt-1 font-medium">Minimum {LEADER_FLOOR} required (organizational commitment)</div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Ceiling explanation */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-start gap-2">
            <Info className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-slate-500 leading-relaxed">
              <span className="font-semibold text-slate-700">How the ceiling works:</span> Each point you allocate to a category gives you {CEILING_MULTIPLIER}× that many tactical slider points to distribute within it. Example: allocate 20 pts to Marketing → 60 tactical pts to spend across Digital Ads, Influencer Marketing, etc.
            </p>
          </div>

          {/* Validation Errors */}
          {validation.errors.length > 0 && allocationTotal > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 space-y-1">
              {validation.errors.map((e, i) => (
                <div key={i} className="text-sm text-red-700 flex items-center gap-2">
                  <XCircle className="w-4 h-4 flex-shrink-0" /> {e}
                </div>
              ))}
            </div>
          )}
          {validation.warnings.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-1">
              {validation.warnings.map((w, i) => (
                <div key={i} className="text-sm text-amber-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" /> {w}
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-between">
            <button onClick={() => setCurrentStep('positioning')}
              className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-all">
              Back to Positioning
            </button>
            <button onClick={() => {
              if (allocationRemaining !== 0) { toast.error(`Allocate all ${effectivePool} points. ${allocationRemaining > 0 ? allocationRemaining + ' remaining.' : 'Over by ' + Math.abs(allocationRemaining) + '.'}`) ; return }
              if (!validation.valid) { toast.error(validation.errors[0]); return }
              setCurrentStep('tactical')
            }}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-all shadow-md">
              Continue to Tactical <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}

      {/* ============ STEP 4: TACTICAL DECISIONS ============ */}
      {currentStep === 'tactical' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="bg-gradient-to-r from-purple-600 to-violet-600 text-white rounded-2xl p-5 shadow-lg">
            <div className="flex items-start gap-3">
              <Search className="w-6 h-6 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-base font-bold mb-1">Fine-tune your tactical decisions within each category</p>
                <p className="text-sm text-purple-100 leading-relaxed">Expand each category to adjust how you spend within it. Each category has a ceiling based on your allocation. You can leave capacity unused — unused points are not wasted, but they represent underutilized focus.</p>
              </div>
            </div>
          </div>

          {/* PRICE LEVEL (independent) */}
          <div className="bg-white border-2 border-slate-200 rounded-2xl p-5 shadow-sm">
            <h4 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-slate-600" /> Price Level
              <span className="text-xs text-slate-400 font-normal">(independent strategic choice, not a resource allocation)</span>
            </h4>
            <p className="text-xs text-slate-500 mb-4">Set your retail price point. This directly affects who buys your product and at what margin.</p>
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400 w-24 text-right">~Rs 5 (mass)</span>
                <div className="flex-1">
                  <input type="range" min="0" max="100" value={priceLevel}
                    onChange={(e) => setPriceLevel(parseInt(e.target.value))}
                    className="w-full h-3 rounded-lg appearance-none cursor-pointer bg-slate-200 accent-blue-600" />
                </div>
                <span className="text-xs text-slate-400 w-24">~Rs 50+ (premium)</span>
              </div>
              <div className="flex justify-center">
                <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm ${
                  displayPrice < 15 ? 'bg-green-100 text-green-800' :
                  displayPrice < 28 ? 'bg-blue-100 text-blue-800' :
                  displayPrice < 38 ? 'bg-amber-100 text-amber-800' :
                  'bg-purple-100 text-purple-800'
                }`}>
                  <DollarSign className="w-4 h-4" />
                  ~Rs {displayPrice} per packet
                  <span className="font-normal text-xs">
                    ({displayPrice < 15 ? 'budget pricing' : displayPrice < 28 ? 'mid-range' : displayPrice < 38 ? 'affordable premium' : 'premium pricing'})
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-400 text-center">Internal index: {priceLevel}/100 · Higher price = more margin per unit, but fewer buyers</p>
            </div>
          </div>

          {/* CATEGORY ACCORDION PANELS (excluding research) */}
          {ALLOCATION_CATEGORIES.filter(cat => cat !== 'research').map(cat => {
            const Icon = CATEGORY_ICONS[cat]
            const colors = CATEGORY_COLORS[cat]
            const val = allocation[cat] ?? 0
            const ceiling = getCeiling(val)
            const currentSum = getSubSliderSum(cat, subMixes)
            const isExpanded = expandedCategory === cat
            const sliderKeys = CATEGORY_SLIDERS[cat]

            if (val === 0) {
              return (
                <div key={cat} className="bg-slate-50 border border-slate-200 rounded-xl p-4 opacity-50">
                  <div className="flex items-center gap-2 text-sm text-slate-400">
                    <Icon className="w-4 h-4" />
                    <span className="font-semibold">{CATEGORY_LABELS[cat]}</span>
                    <span className="text-xs">(no resources allocated — go back to Allocation to change)</span>
                  </div>
                </div>
              )
            }

            return (
              <div key={cat} className={`border-2 rounded-2xl overflow-hidden transition-all ${colors.border} ${colors.bg}`}>
                <button
                  onClick={() => {
                    setExpandedCategory(isExpanded ? null : cat)
                    if (!isExpanded) setAllCategoriesExpanded(prev => new Set([...prev, cat]))
                  }}
                  className="w-full p-4 flex items-center justify-between hover:bg-white/30 transition-all">
                  <div className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${colors.text}`} />
                    <span className={`text-sm font-bold ${colors.text}`}>{CATEGORY_LABELS[cat]}</span>
                    <span className="text-xs text-slate-500 font-mono">({val} pts → ceiling {ceiling})</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-mono ${currentSum > ceiling ? 'text-red-600' : 'text-slate-500'}`}>
                      {currentSum}/{ceiling} used
                    </span>
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </div>
                </button>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden">
                      <div className="px-5 pb-5 space-y-4">
                        {/* Ceiling bar */}
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-slate-500">Capacity used:</span>
                          <div className="flex-1 h-1.5 bg-white/60 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${colors.light}`}
                              style={{ width: `${Math.min(100, ceiling > 0 ? (currentSum / ceiling) * 100 : 0)}%` }} />
                          </div>
                          <span className="text-slate-500 font-mono">{currentSum}/{ceiling}</span>
                        </div>

                        {/* Sub-sliders */}
                        {sliderKeys.map(key => (
                          <TacticalSlider
                            key={key}
                            sliderKey={key}
                            value={(subMixes[cat] as any)[key] ?? 0}
                            onChange={(v) => updateSubSlider(cat, key, v)}
                            ceiling={ceiling}
                            currentSum={currentSum}
                            disabled={currentSum >= ceiling}
                          />
                        ))}

                        {/* Hint */}
                        <div className={`${colors.bg} border ${colors.border} rounded-xl p-3 text-xs ${colors.text}`}>
                          <strong>Think about:</strong> {CATEGORY_HINTS[cat]}
                        </div>

                        {unusedCapacity[cat] > 0 && (
                          <div className="text-xs text-slate-400 flex items-center gap-1">
                            <Info className="w-3 h-3" />
                            {unusedCapacity[cat]} tactical points unused in this category.
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}

          {/* RESEARCH MARKETPLACE */}
          <div className="bg-white border-2 border-indigo-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Search className="w-5 h-5 text-indigo-600" /> Research Marketplace
              </h4>
              <div className="text-right">
                <p className="text-xs text-slate-500">Your budget</p>
                <p className="text-base font-mono font-black text-indigo-700">{getCeiling(allocation.research ?? 0)} pts</p>
                <p className="text-[10px] text-slate-400">{allocation.research} allocated × {CEILING_MULTIPLIER} multiplier</p>
              </div>
            </div>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              Your research allocation of <strong>{allocation.research} pts</strong> gives you <strong>{getCeiling(allocation.research)} pts</strong> to spend in the marketplace ({allocation.research} × {CEILING_MULTIPLIER} = {getCeiling(allocation.research)}). Reports are delivered with your next dashboard and inform — but do not directly change — your outcomes.
            </p>
            <ResearchMarketplace
              ceiling={getCeiling(allocation.research ?? 0)}
              orders={researchOrders}
              onOrdersChange={setResearchOrders}
              roundNumber={roundNumber}
            />
          </div>

          <div className="flex justify-between">
            <button onClick={() => setCurrentStep('allocation')}
              className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-all">
              Back to Allocation
            </button>
            <button onClick={() => setCurrentStep('review')}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-all shadow-md">
              Review & Submit <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}

      {/* ============ STEP 5: REVIEW & SUBMIT ============ */}
      {currentStep === 'review' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="bg-gradient-to-r from-slate-700 to-slate-900 text-white rounded-2xl p-5 shadow-lg">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-base font-bold mb-1">Round {roundNumber} Decision Summary</p>
                <p className="text-sm text-slate-300">Review your choices before submitting. Once submitted, you cannot change them.</p>
              </div>
            </div>
          </div>

          {/* Intent summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Strategic Intent</h4>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-slate-900">
                {STRATEGIC_INTENTS.find(i => i.id === primaryIntent)?.emoji}{' '}
                {STRATEGIC_INTENTS.find(i => i.id === primaryIntent)?.label || primaryIntent}
              </span>
              {secondaryIntent && (
                <span className="text-sm text-slate-500">
                  + {STRATEGIC_INTENTS.find(i => i.id === secondaryIntent)?.label || secondaryIntent}
                </span>
              )}
            </div>
          </div>

          {/* Positioning summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Brand Positioning</h4>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-slate-900">
                  {POSITIONING_OPTIONS.find(p => p.id === primaryPositioning)?.emoji} {primaryPositioning}
                </span>
                {secondaryPositioning && (
                  <span className="text-sm text-slate-500">
                    + {POSITIONING_OPTIONS.find(p => p.id === secondaryPositioning)?.emoji} {secondaryPositioning}
                  </span>
                )}
              </div>
              {positioningCost > 0 && (
                <span className="text-xs text-amber-600 font-medium">{positioningCost} pts repositioning cost</span>
              )}
              {positioningCost === 0 && roundNumber > 1 && (
                <span className="text-xs text-emerald-600 font-medium">No repositioning cost</span>
              )}
            </div>
          </div>

          {/* Allocation summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h4 className="text-xs font-bold text-slate-500 uppercase mb-3">Resource Allocation ({effectivePool} points)</h4>
            <div className="space-y-2">
              {ALLOCATION_CATEGORIES.map(cat => {
                const val = allocation[cat] ?? 0
                const pct = effectivePool > 0 ? (val / effectivePool) * 100 : 0
                const colors = CATEGORY_COLORS[cat]
                const Icon = CATEGORY_ICONS[cat]
                const unused = unusedCapacity[cat] || 0
                const isPriority = role === 'declining' && strategicPriority === cat

                return (
                  <div key={cat} className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 w-28">
                      <Icon className={`w-3.5 h-3.5 ${colors.text}`} />
                      <span className="text-xs font-semibold text-slate-700">{CATEGORY_LABELS[cat]}</span>
                      {isPriority && <Star className="w-3 h-3 text-blue-500" />}
                    </div>
                    <div className="flex-1 h-4 bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${colors.light}`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-xs font-mono font-bold w-8 text-right">{val}</span>
                    {unused > 0 && val > 0 && (
                      <span className="text-[10px] text-slate-400 w-20 text-right">({unused} unused)</span>
                    )}
                  </div>
                )
              })}
            </div>
            {totalUnusedCapacity > 0 && (
              <div className="mt-3 text-xs text-slate-400 flex items-center gap-1">
                <Info className="w-3 h-3" /> {totalUnusedCapacity} total tactical points unused across all categories.
              </div>
            )}
          </div>

          {/* Key tactical choices */}
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Key Tactical Choices</h4>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              <span className="text-slate-500">Price Level:</span>
              <span className="font-semibold text-slate-800">
                ~Rs {displayPrice} ({displayPrice < 15 ? 'budget' : displayPrice < 28 ? 'mid-range' : displayPrice < 38 ? 'affordable premium' : 'premium'})
              </span>
              {ALLOCATION_CATEGORIES.filter(c => allocation[c] > 0).map(cat => {
                const entries = Object.entries(subMixes[cat] as any).filter(([, v]) => (v as number) > 0)
                if (entries.length === 0) return null
                return (
                  <React.Fragment key={cat}>
                    <span className="text-slate-500">{CATEGORY_LABELS[cat]}:</span>
                    <span className="font-mono text-slate-700">
                      {entries.map(([k, v]) => `${SLIDER_LABELS[k]?.label || k} ${v}`).join(', ')}
                    </span>
                  </React.Fragment>
                )
              })}
            </div>
          </div>

          {/* Research Orders Summary */}
          {researchOrders.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Market Research Orders</h4>
              <div className="space-y-1.5">
                {researchOrders.map((order, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 font-medium">
                      {order.productId.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                      {order.segmentSelected ? ` (${order.segmentSelected})` : ''}
                    </span>
                    <span className="text-slate-500 font-mono">{order.cost} pts</span>
                  </div>
                ))}
                <div className="border-t border-slate-100 pt-1 flex justify-between text-xs font-bold">
                  <span className="text-slate-700">Total research cost</span>
                  <span className="text-indigo-600 font-mono">{researchOrders.reduce((s, o) => s + o.cost, 0)} pts</span>
                </div>
              </div>
            </div>
          )}

          {/* Strategic Priority (declining) */}
          {role === 'declining' && strategicPriority && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-center gap-2">
              <Star className="w-4 h-4 text-blue-600" />
              <span className="text-sm text-blue-800 font-medium">Strategic Priority: {CATEGORY_LABELS[strategicPriority as AllocationCategory]}</span>
            </div>
          )}

          {/* Confidence Rating */}
          <div className="bg-white border-2 border-slate-200 rounded-2xl p-5">
            <h4 className="text-sm font-bold text-slate-800 mb-2">How confident are you in this decision?</h4>
            <p className="text-xs text-slate-500 mb-3">Rate your confidence in this round's strategy (1 = very uncertain, 5 = highly confident).</p>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} onClick={() => setConfidence(n)}
                  className={`flex-1 py-3 rounded-xl border-2 text-center font-bold transition-all ${
                    confidence === n
                      ? 'bg-blue-600 text-white border-blue-600 shadow-md'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                  }`}>
                  <div className="text-lg">{n}</div>
                  <div className="text-[10px] mt-0.5">
                    {n === 1 ? 'Very uncertain' : n === 2 ? 'Uncertain' : n === 3 ? 'Moderate' : n === 4 ? 'Confident' : 'Very confident'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Submit */}
          <div className="flex justify-between items-center">
            <button onClick={() => setCurrentStep('tactical')}
              className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold hover:bg-slate-200 transition-all">
              Back to Tactical
            </button>
            <button onClick={() => handleSubmit(false)} disabled={submitting}
              className={`flex items-center gap-2 px-8 py-4 text-base font-bold rounded-xl transition-all shadow-lg disabled:opacity-50 ${
                confidence > 0
                  ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200'
                  : 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
              }`}>
              {submitting ? 'Submitting...' : 'Submit Decisions'} <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </motion.div>
      )}

      {/* ============ CONFIRMATION MODAL ============ */}
      {showConfirmation && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-xl font-bold text-slate-900 mb-2">Confirm Your Decisions</h3>
            <p className="text-sm text-slate-600 mb-4">Once submitted, you cannot change these decisions. Your choices will create consequences in future rounds.</p>

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 mb-3">
              <span className="text-sm font-medium text-blue-800">
                Intent: {STRATEGIC_INTENTS.find(i => i.id === primaryIntent)?.label}
                {secondaryIntent && ` + ${STRATEGIC_INTENTS.find(i => i.id === secondaryIntent)?.label}`}
              </span>
            </div>

            <div className="bg-violet-50 border border-violet-200 rounded-xl p-3 mb-3">
              <span className="text-sm font-medium text-violet-800">
                Positioning: {primaryPositioning}{secondaryPositioning ? ` + ${secondaryPositioning}` : ''}
                {positioningCost > 0 ? ` (${positioningCost} pts cost)` : ''}
              </span>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 mb-3">
              <span className="text-sm font-medium text-emerald-800">Pool: {effectivePool} pts fully allocated · Price: ~Rs {displayPrice}</span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 mb-3">
              <span className="text-sm font-medium text-slate-700">Confidence: {confidence}/5</span>
            </div>

            {researchOrders.length > 0 && (
              <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 mb-3">
                <span className="text-sm font-medium text-indigo-800">
                  Research: {researchOrders.length} report{researchOrders.length > 1 ? 's' : ''} ordered ({researchOrders.reduce((s, o) => s + o.cost, 0)} pts)
                </span>
              </div>
            )}

            <div className="flex gap-3">
              <button onClick={() => setShowConfirmation(false)}
                className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 rounded-xl text-sm font-bold hover:bg-slate-200 transition-all">
                Go Back
              </button>
              <button onClick={() => handleSubmit(false)} disabled={submitting}
                className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-all disabled:opacity-50">
                {submitting ? 'Submitting...' : 'Confirm Submit'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  )
}
