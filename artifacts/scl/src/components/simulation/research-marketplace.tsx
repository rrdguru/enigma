'use client'

import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ShoppingCart, Check, X, ChevronDown, Info, Search, AlertTriangle } from 'lucide-react'
import {
  RESEARCH_PRODUCTS, MAX_REPORTS_PER_ROUND, SEGMENT_KEYS, SEGMENT_PROFILES,
  type ResearchOrder, type ResearchProduct, type SegmentKey,
} from '@/lib/research-products'

interface Props {
  ceiling: number
  orders: ResearchOrder[]
  onOrdersChange: (orders: ResearchOrder[]) => void
  roundNumber: number
}

const CATEGORY_COLORS: Record<string, { bg: string; border: string; text: string; badge: string }> = {
  customer: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', badge: 'bg-blue-100 text-blue-800' },
  brand: { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', badge: 'bg-emerald-100 text-emerald-800' },
  competitive: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', badge: 'bg-amber-100 text-amber-800' },
  channel: { bg: 'bg-teal-50', border: 'border-teal-200', text: 'text-teal-700', badge: 'bg-teal-100 text-teal-800' },
  sentiment: { bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-700', badge: 'bg-rose-100 text-rose-800' },
}

export default function ResearchMarketplace({ ceiling, orders, onOrdersChange, roundNumber }: Props) {
  const [segmentPicker, setSegmentPicker] = useState<string | null>(null)

  const totalSpent = useMemo(() => orders.reduce((s, o) => s + o.cost, 0), [orders])
  const remaining = ceiling - totalSpent
  const atMaxReports = orders.length >= MAX_REPORTS_PER_ROUND

  const isSelected = (productId: string) => orders.some(o => o.productId === productId)

  const handleToggle = (product: ResearchProduct) => {
    if (isSelected(product.id)) {
      // Deselect - reorder remaining
      const filtered = orders.filter(o => o.productId !== product.id)
      onOrdersChange(filtered.map((o, i) => ({ ...o, orderPosition: i + 1 })))
      if (product.id === 'segment_deep_dive') setSegmentPicker(null)
      return
    }

    // Select
    if (atMaxReports) return
    if (product.cost > remaining) return

    // Segment Deep Dive needs segment selection
    if (product.id === 'segment_deep_dive') {
      setSegmentPicker(product.id)
      return
    }

    const newOrder: ResearchOrder = {
      productId: product.id,
      orderPosition: orders.length + 1,
      cost: product.cost,
      orderedAt: Date.now(),
    }
    onOrdersChange([...orders, newOrder])
  }

  const handleSegmentSelect = (segmentKey: string) => {
    const product = RESEARCH_PRODUCTS.find(p => p.id === 'segment_deep_dive')!
    const newOrder: ResearchOrder = {
      productId: 'segment_deep_dive',
      orderPosition: orders.length + 1,
      cost: product.cost,
      segmentSelected: segmentKey,
      orderedAt: Date.now(),
    }
    onOrdersChange([...orders, newOrder])
    setSegmentPicker(null)
  }

  if (ceiling === 0) {
    return (
      <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-5 text-center">
        <Search className="w-6 h-6 text-slate-400 mx-auto mb-2" />
        <p className="text-sm font-medium text-slate-500">No research budget allocated this round.</p>
        <p className="text-xs text-slate-400 mt-1">You are operating on instinct and prior knowledge. This is a legitimate strategic choice.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Budget header */}
      <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4 text-indigo-600" />
            <span className="text-sm font-bold text-indigo-800">Research Marketplace</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-indigo-600">
              {orders.length}/{MAX_REPORTS_PER_ROUND} reports selected
            </span>
            <span className={`text-sm font-mono font-bold ${remaining >= 0 ? 'text-indigo-700' : 'text-red-600'}`}>
              {remaining} pts remaining
            </span>
          </div>
        </div>
        <div className="w-full h-2 bg-indigo-100 rounded-full overflow-hidden">
          <div className="h-full bg-indigo-500 rounded-full transition-all duration-300"
            style={{ width: `${Math.min(100, (totalSpent / ceiling) * 100)}%` }} />
        </div>
        <p className="text-xs text-indigo-500 mt-2">
          Select up to {MAX_REPORTS_PER_ROUND} reports. Budget: {ceiling} pts (Research allocation x 3). Reports will be delivered with your dashboard.
        </p>
      </div>

      {/* Product cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {RESEARCH_PRODUCTS.map(product => {
          const selected = isSelected(product.id)
          const canAfford = product.cost <= remaining
          const disabled = !selected && (atMaxReports || !canAfford)
          const colors = CATEGORY_COLORS[product.category] || CATEGORY_COLORS.customer
          const order = orders.find(o => o.productId === product.id)

          return (
            <button
              key={product.id}
              onClick={() => !disabled && handleToggle(product)}
              disabled={disabled && !selected}
              className={`relative p-4 rounded-xl border-2 text-left transition-all ${
                selected
                  ? `${colors.bg} ${colors.border} shadow-md ring-2 ring-offset-1 ring-blue-300`
                  : disabled
                    ? 'bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed'
                    : `bg-white border-slate-200 hover:${colors.border} hover:shadow-sm cursor-pointer`
              }`}
            >
              {/* Order badge */}
              {selected && order && (
                <div className="absolute -top-2 -right-2 w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-bold shadow">
                  {order.orderPosition}
                </div>
              )}

              <div className="flex items-start gap-3">
                <span className="text-2xl flex-shrink-0">{product.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-bold text-slate-900">{product.name}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${colors.badge}`}>
                      {product.cost} pts
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">{product.description}</p>

                  {/* Segment selection for deep dive */}
                  {selected && product.id === 'segment_deep_dive' && order?.segmentSelected && (
                    <div className="mt-2 text-xs font-medium text-violet-700 bg-violet-50 px-2 py-1 rounded-lg inline-block">
                      Studying: {SEGMENT_PROFILES[order.segmentSelected as SegmentKey]?.name || order.segmentSelected}
                    </div>
                  )}

                  {/* Disabled reason */}
                  {disabled && !selected && (
                    <div className="mt-1.5 text-[10px] text-slate-400">
                      {atMaxReports ? `Maximum ${MAX_REPORTS_PER_ROUND} reports reached` : `Insufficient budget (need ${product.cost} pts)`}
                    </div>
                  )}
                </div>

                {/* Selection indicator */}
                <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                  selected ? 'bg-blue-600 border-blue-600' : 'border-slate-300'
                }`}>
                  {selected && <Check className="w-3.5 h-3.5 text-white" />}
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {/* Segment picker modal */}
      <AnimatePresence>
        {segmentPicker && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-slate-900">Choose a Segment to Study</h3>
                <button onClick={() => setSegmentPicker(null)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-sm text-slate-500 mb-4">The Segment Deep Dive provides detailed analysis of ONE segment. Which segment do you want to understand?</p>
              <div className="space-y-2">
                {SEGMENT_KEYS.map(key => {
                  const profile = SEGMENT_PROFILES[key]
                  return (
                    <button key={key} onClick={() => handleSegmentSelect(key)}
                      className="w-full p-3 rounded-xl border-2 border-slate-200 hover:border-violet-400 hover:bg-violet-50 text-left transition-all">
                      <span className="text-sm font-bold text-slate-800">{profile.name}</span>
                      <span className="text-xs text-slate-500 ml-2">({profile.baseSize}% of market)</span>
                    </button>
                  )
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Orders summary */}
      {orders.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-3">
          <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Your Research Orders</h4>
          <div className="space-y-1.5">
            {orders.map(order => {
              const product = RESEARCH_PRODUCTS.find(p => p.id === order.productId)
              return (
                <div key={order.productId} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center text-xs font-bold">{order.orderPosition}</span>
                    <span className="font-medium text-slate-700">{product?.icon} {product?.name}</span>
                    {order.segmentSelected && (
                      <span className="text-xs text-violet-600">({SEGMENT_PROFILES[order.segmentSelected as SegmentKey]?.name})</span>
                    )}
                  </div>
                  <span className="text-xs font-mono text-slate-500">{order.cost} pts</span>
                </div>
              )
            })}
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">Reports delivered after outcomes are calculated</span>
            <span className="font-mono font-bold text-slate-600">Total: {totalSpent} pts</span>
          </div>
        </div>
      )}
    </div>
  )
}
