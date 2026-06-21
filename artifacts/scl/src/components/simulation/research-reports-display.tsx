'use client'

import { motion } from 'framer-motion'
import {
  BarChart3, Target, Search, Eye, TrendingUp, TrendingDown, Minus,
  ShoppingBag, MessageCircle, AlertTriangle, Star, ArrowRight, Users,
  Truck, Zap,
} from 'lucide-react'
import type {
  PurchasedReport, ConsumerPulseData, BrandHealthData,
  SegmentDeepDiveData, CompetitiveIntelData, ChannelAuditData,
  SocialListeningData,
} from '@/lib/research-products'

interface Props {
  reports: PurchasedReport[]
}

const REPORT_COLORS: Record<string, { bg: string; border: string; text: string; accent: string; light: string }> = {
  consumer_pulse: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-800', accent: 'bg-blue-100', light: 'bg-blue-500' },
  brand_health: { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-800', accent: 'bg-purple-100', light: 'bg-purple-500' },
  segment_deep_dive: { bg: 'bg-teal-50', border: 'border-teal-200', text: 'text-teal-800', accent: 'bg-teal-100', light: 'bg-teal-500' },
  competitive_intel: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-800', accent: 'bg-amber-100', light: 'bg-amber-500' },
  channel_audit: { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-800', accent: 'bg-emerald-100', light: 'bg-emerald-500' },
  social_listening: { bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-800', accent: 'bg-rose-100', light: 'bg-rose-500' },
}

const REPORT_ICONS: Record<string, any> = {
  consumer_pulse: BarChart3,
  brand_health: Target,
  segment_deep_dive: Search,
  competitive_intel: Eye,
  channel_audit: Truck,
  social_listening: MessageCircle,
}

// ==============================
// CONSUMER PULSE CARD
// ==============================
function ConsumerPulseCard({ data }: { data: ConsumerPulseData }) {
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-blue-200">
              <th className="text-left py-1.5 font-semibold text-blue-900">Segment</th>
              <th className="text-center py-1.5 font-semibold text-blue-900">Size</th>
              <th className="text-center py-1.5 font-semibold text-blue-900">Satisfaction</th>
              <th className="text-center py-1.5 font-semibold text-blue-900">Trend</th>
            </tr>
          </thead>
          <tbody>
            {data.segments.map((seg, i) => (
              <tr key={i} className="border-b border-blue-100/50">
                <td className="py-1.5 font-medium text-slate-700">{seg.name}</td>
                <td className="text-center text-slate-600">{seg.size}</td>
                <td className="text-center">
                  <span className={`inline-block px-1.5 py-0.5 rounded text-xs font-bold ${
                    seg.satisfaction >= 70 ? 'bg-emerald-100 text-emerald-700' :
                    seg.satisfaction >= 50 ? 'bg-amber-100 text-amber-700' :
                    'bg-red-100 text-red-700'
                  }`}>{seg.satisfaction}%</span>
                </td>
                <td className="text-center">
                  {seg.trend === 'growing' && <TrendingUp className="w-3.5 h-3.5 text-emerald-600 inline" />}
                  {seg.trend === 'stable' && <Minus className="w-3.5 h-3.5 text-slate-400 inline" />}
                  {seg.trend === 'declining' && <TrendingDown className="w-3.5 h-3.5 text-red-500 inline" />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="bg-blue-100/60 border border-blue-200 rounded-lg px-3 py-2">
        <span className="text-xs font-semibold text-blue-800">Top stated preference:</span>
        <span className="text-xs text-blue-700 ml-1">{data.topPreference}</span>
      </div>
      <p className="text-[10px] text-slate-400 italic">{data.footnote}</p>
    </div>
  )
}

// ==============================
// BRAND HEALTH CARD
// ==============================
function BrandHealthCard({ data }: { data: BrandHealthData }) {
  const gapColor = data.perceptionGap === 'LOW' ? 'bg-emerald-100 text-emerald-700' :
    data.perceptionGap === 'MODERATE' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'

  return (
    <div className="space-y-3">
      {/* Comparison grid */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-purple-200">
              <th className="text-left py-1.5 font-semibold text-purple-900">Brand</th>
              <th className="text-center py-1.5 font-semibold text-purple-900">Awareness</th>
              <th className="text-center py-1.5 font-semibold text-purple-900">Consideration</th>
              <th className="text-center py-1.5 font-semibold text-purple-900">Preference</th>
              <th className="text-left py-1.5 font-semibold text-purple-900 pl-2">Perceived As</th>
            </tr>
          </thead>
          <tbody>
            {data.players.map((p, i) => (
              <tr key={i} className={`border-b border-purple-100/50 ${p.label === 'You' ? 'bg-purple-50/50 font-semibold' : ''}`}>
                <td className="py-1.5 text-slate-700">{p.label}</td>
                <td className="text-center">{p.awareness}%</td>
                <td className="text-center">{p.consideration}%</td>
                <td className="text-center">{p.preference}%</td>
                <td className="text-left pl-2 text-slate-500 text-[11px]">{p.perceivedAs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Perception Gap */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">Your intent:</span>
          <span className="text-xs font-bold text-purple-800">{data.positioningIntent}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">Consumer sees:</span>
          <span className="text-xs font-bold text-purple-800">{data.consumerPerception}</span>
        </div>
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${gapColor}`}>
          {data.perceptionGap} gap
        </span>
      </div>

      {/* Trend data if available */}
      {data.trendData && (
        <div className="bg-purple-100/50 border border-purple-200 rounded-lg px-3 py-2">
          <span className="text-[10px] font-semibold text-purple-700 uppercase">Trend vs last report</span>
          <div className="flex gap-4 mt-1">
            <span className="text-xs text-purple-800">
              Awareness: {data.trendData.awareness[0]}% {'\u2192'} {data.trendData.awareness[1]}%
              {data.trendData.awareness[1] > data.trendData.awareness[0]
                ? <TrendingUp className="w-3 h-3 text-emerald-600 inline ml-1" />
                : <TrendingDown className="w-3 h-3 text-red-500 inline ml-1" />}
            </span>
            <span className="text-xs text-purple-800">
              Consideration: {data.trendData.consideration[0]}% {'\u2192'} {data.trendData.consideration[1]}%
              {data.trendData.consideration[1] > data.trendData.consideration[0]
                ? <TrendingUp className="w-3 h-3 text-emerald-600 inline ml-1" />
                : <TrendingDown className="w-3 h-3 text-red-500 inline ml-1" />}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

// ==============================
// SEGMENT DEEP DIVE CARD
// ==============================
function SegmentDeepDiveCard({ data }: { data: SegmentDeepDiveData }) {
  return (
    <div className="space-y-3">
      {/* Header stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatBox label="Segment Size" value={data.size} />
        <StatBox label="Growth" value={data.growth} />
        <StatBox label="Price Sensitivity" value={data.priceSensitivity} />
        <StatBox label="Brand Loyalty" value={`${data.brandLoyalty} (${data.brandLoyaltyScore}%)`} />
      </div>

      {/* Market position */}
      <div className="bg-teal-100/50 border border-teal-200 rounded-lg px-3 py-2">
        <div className="flex justify-between text-xs">
          <span className="text-teal-700">Your share: <strong>{data.yourShare}%</strong></span>
          <span className="text-teal-700">Leader share: <strong>{data.leaderShare}%</strong></span>
        </div>
        <div className="mt-1.5 h-2 bg-white rounded-full overflow-hidden flex">
          <div className="h-full bg-teal-500 rounded-l-full" style={{ width: `${data.yourShare}%` }} />
          <div className="h-full bg-teal-200" style={{ width: `${Math.max(0, data.leaderShare - data.yourShare)}%` }} />
        </div>
      </div>

      {/* Price sensitivity detail */}
      <div className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2">
        <span className="font-semibold text-slate-700">Price detail:</span> {data.priceSensitivityDetail}
      </div>

      {/* Channels */}
      <div>
        <span className="text-[10px] font-bold text-teal-700 uppercase">Preferred Channels</span>
        <div className="flex gap-1.5 mt-1 flex-wrap">
          {data.preferredChannels.map((ch, i) => (
            <span key={i} className="px-2 py-0.5 bg-teal-100 text-teal-800 text-[11px] rounded-full font-medium">
              {ch.channel} ({ch.pct}%)
            </span>
          ))}
        </div>
      </div>

      {/* Three lists */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <ListSection title="Trust Drivers" items={data.trustDrivers} color="emerald" />
        <ListSection title="Purchase Barriers" items={data.purchaseBarriers} color="red" />
        <ListSection title="Unmet Needs" items={data.unmetNeeds} color="blue" />
      </div>
    </div>
  )
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white border border-teal-200 rounded-lg px-2.5 py-2 text-center">
      <div className="text-[10px] text-slate-500 uppercase font-semibold">{label}</div>
      <div className="text-sm font-bold text-teal-800 mt-0.5">{value}</div>
    </div>
  )
}

function ListSection({ title, items, color }: { title: string; items: string[]; color: string }) {
  const colorMap: Record<string, string> = {
    emerald: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    red: 'bg-red-50 border-red-200 text-red-800',
    blue: 'bg-blue-50 border-blue-200 text-blue-800',
  }
  return (
    <div className={`border rounded-lg p-2 ${colorMap[color] || 'bg-slate-50 border-slate-200 text-slate-800'}`}>
      <div className="text-[10px] font-bold uppercase mb-1">{title}</div>
      <ul className="space-y-0.5">
        {items.map((item, i) => (
          <li key={i} className="text-[11px] leading-tight">{'\u2022'} {item}</li>
        ))}
      </ul>
    </div>
  )
}

// ==============================
// COMPETITIVE INTEL CARD
// ==============================
function CompetitiveIntelCard({ data }: { data: CompetitiveIntelData }) {
  const spendColor = (spend: string) => {
    switch (spend) {
      case 'HIGH': return 'bg-red-100 text-red-700'
      case 'MEDIUM-HIGH': return 'bg-amber-100 text-amber-700'
      case 'MEDIUM': return 'bg-yellow-100 text-yellow-700'
      case 'LOW': return 'bg-emerald-100 text-emerald-700'
      default: return 'bg-slate-100 text-slate-700'
    }
  }

  return (
    <div className="space-y-3">
      {data.competitors.map((comp, i) => (
        <div key={i} className="bg-white border border-amber-200 rounded-xl p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-bold text-slate-800">{comp.name}</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${spendColor(comp.marketingSpend)}`}>
              {comp.marketingSpend} spend
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-xs">
            <div>
              <span className="text-slate-500">Distribution:</span>
              <span className="ml-1 text-slate-700 font-medium">{comp.distributionFocus}</span>
            </div>
            <div>
              <span className="text-slate-500">Recent move:</span>
              <span className="ml-1 text-slate-700 font-medium">{comp.recentMove}</span>
            </div>
            <div>
              <span className="text-slate-500">Share trend:</span>
              <span className="ml-1 text-slate-700 font-medium">{comp.shareTrend}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

// ==============================
// CHANNEL AUDIT CARD
// ==============================
function ChannelAuditCard({ data }: { data: ChannelAuditData }) {
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-emerald-200">
              <th className="text-left py-1.5 font-semibold text-emerald-900">Channel</th>
              <th className="text-center py-1.5 font-semibold text-emerald-900">Your Rev %</th>
              <th className="text-center py-1.5 font-semibold text-emerald-900">Mkt Growth</th>
              <th className="text-center py-1.5 font-semibold text-emerald-900">Efficiency</th>
            </tr>
          </thead>
          <tbody>
            {data.channels.map((ch, i) => (
              <tr key={i} className="border-b border-emerald-100/50">
                <td className="py-1.5 font-medium text-slate-700">{ch.channel}</td>
                <td className="text-center text-slate-600">{ch.yourRevPct}%</td>
                <td className="text-center text-slate-600">{ch.marketGrowth}</td>
                <td className="text-center">
                  {'\u2605'.repeat(ch.efficiency)}{'\u2606'.repeat(Math.max(0, 4 - ch.efficiency))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[10px] text-slate-400 italic">{data.footnote}</p>
    </div>
  )
}

// ==============================
// SOCIAL LISTENING CARD
// ==============================
function SocialListeningCard({ data }: { data: SocialListeningData }) {
  const total = data.sentiment.positive + data.sentiment.neutral + data.sentiment.negative

  return (
    <div className="space-y-3">
      {/* Sentiment bar */}
      <div>
        <span className="text-[10px] font-bold text-rose-700 uppercase">Sentiment Distribution</span>
        <div className="mt-1 h-4 bg-white rounded-full overflow-hidden flex border border-rose-200">
          <div className="h-full bg-emerald-400" style={{ width: `${(data.sentiment.positive / total) * 100}%` }} title={`Positive ${data.sentiment.positive}%`} />
          <div className="h-full bg-slate-300" style={{ width: `${(data.sentiment.neutral / total) * 100}%` }} title={`Neutral ${data.sentiment.neutral}%`} />
          <div className="h-full bg-red-400" style={{ width: `${(data.sentiment.negative / total) * 100}%` }} title={`Negative ${data.sentiment.negative}%`} />
        </div>
        <div className="flex justify-between text-[10px] mt-0.5 text-slate-500">
          <span className="text-emerald-600">Positive {data.sentiment.positive}%</span>
          <span>Neutral {data.sentiment.neutral}%</span>
          <span className="text-red-500">Negative {data.sentiment.negative}%</span>
        </div>
      </div>

      {/* Themes */}
      <div>
        <span className="text-[10px] font-bold text-rose-700 uppercase">Conversation Themes</span>
        <div className="space-y-1.5 mt-1">
          {data.themes.map((t, i) => (
            <div key={i} className="bg-white border border-rose-100 rounded-lg px-3 py-2 text-xs">
              <span className="text-slate-700">{t.theme}</span>
              <span className="ml-2 text-[10px] text-rose-500 font-medium">({t.implication})</span>
            </div>
          ))}
        </div>
      </div>

      {/* Emerging signal */}
      <div className="bg-rose-100/60 border border-rose-200 rounded-lg px-3 py-2">
        <div className="flex items-center gap-1.5 mb-1">
          <AlertTriangle className="w-3 h-3 text-rose-600" />
          <span className="text-[10px] font-bold text-rose-700 uppercase">Emerging Signal</span>
          <span className={`ml-auto px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
            data.signalConfidence === 'MODERATE' ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-600'
          }`}>{data.signalConfidence} confidence</span>
        </div>
        <p className="text-xs text-rose-800 leading-relaxed">{data.emergingSignal}</p>
      </div>
    </div>
  )
}

// ==============================
// MAIN COMPONENT
// ==============================
export default function ResearchReportsDisplay({ reports }: Props) {
  if (!reports || reports.length === 0) return null

  return (
    <div className="mb-8">
      <h3 className="text-base font-bold text-slate-700 mb-3 flex items-center gap-2">
        <Search className="w-5 h-5 text-indigo-600" /> Market Intelligence Reports
        <span className="text-xs font-normal text-slate-400 ml-auto">
          {reports.length} report{reports.length > 1 ? 's' : ''} purchased this round
        </span>
      </h3>

      <div className="space-y-4">
        {reports.map((report, idx) => {
          const colors = REPORT_COLORS[report.productId] || REPORT_COLORS.consumer_pulse
          const Icon = REPORT_ICONS[report.productId] || BarChart3

          return (
            <motion.div
              key={report.productId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.15 }}
              className={`border-2 rounded-2xl overflow-hidden ${colors.border} ${colors.bg}`}
            >
              {/* Report header */}
              <div className="px-4 py-3 flex items-center gap-2">
                <div className={`w-8 h-8 rounded-lg ${colors.accent} flex items-center justify-center`}>
                  <Icon className={`w-4 h-4 ${colors.text}`} />
                </div>
                <div>
                  <h4 className={`text-sm font-bold ${colors.text}`}>{report.title}</h4>
                  <span className="text-[10px] text-slate-400">Cost: {report.cost} pts</span>
                </div>
                {report.purchaseCount > 1 && (
                  <span className="ml-auto text-[10px] text-slate-400">
                    Purchased {report.purchaseCount}x total
                  </span>
                )}
              </div>

              {/* Report body */}
              <div className="px-4 pb-4">
                {report.productId === 'consumer_pulse' && <ConsumerPulseCard data={report.data as ConsumerPulseData} />}
                {report.productId === 'brand_health' && <BrandHealthCard data={report.data as BrandHealthData} />}
                {report.productId === 'segment_deep_dive' && <SegmentDeepDiveCard data={report.data as SegmentDeepDiveData} />}
                {report.productId === 'competitive_intel' && <CompetitiveIntelCard data={report.data as CompetitiveIntelData} />}
                {report.productId === 'channel_audit' && <ChannelAuditCard data={report.data as ChannelAuditData} />}
                {report.productId === 'social_listening' && <SocialListeningCard data={report.data as SocialListeningData} />}
              </div>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
