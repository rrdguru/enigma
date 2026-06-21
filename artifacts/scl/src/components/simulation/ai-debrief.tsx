'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Sparkles, ArrowRight, Loader2, BookOpen, CheckCircle2, XCircle, Lightbulb, Eye } from 'lucide-react'

interface Props {
  roundNumber: number
  participantId: string
  onContinue: () => void
}

// Convert **text** to bold HTML
function renderInlineMarkdown(text: string): string {
  // Replace **text** with <strong>text</strong>
  return text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
}

// Parse debrief text into structured sections with formatting
function DebriefRenderer({ text }: { text: string }) {
  // Split by lines and parse sections
  const lines = text.split('\n').filter(l => l.trim())
  const sections: { type: 'heading' | 'strength' | 'mistake' | 'concept' | 'watchout' | 'paragraph'; content: string }[] = []

  for (const line of lines) {
    const trimmed = line.trim()
    // Detect headers (numbered sections or bold patterns)
    if (/^\d+\.\s/.test(trimmed) || /^#{1,3}\s/.test(trimmed) || /^\*\*[^*]+\*\*$/.test(trimmed)) {
      sections.push({ type: 'heading', content: trimmed.replace(/^\d+\.\s*/, '').replace(/^#{1,3}\s*/, '').replace(/\*\*/g, '') })
    } else if (/strength|well|good|smart|effective|wise|solid/i.test(trimmed) && sections.length > 0) {
      sections.push({ type: 'strength', content: trimmed })
    } else if (/risk|danger|concern|erosion|hurt|damage|problem|caution|careful|mistake|error|wrong|warning/i.test(trimmed)) {
      sections.push({ type: 'mistake', content: trimmed })
    } else if (/concept|theory|framework|principle|strategy|model|matrix/i.test(trimmed) && trimmed.length < 200) {
      sections.push({ type: 'concept', content: trimmed })
    } else if (/watch|monitor|keep an eye|upcoming|next round|future|look out/i.test(trimmed)) {
      sections.push({ type: 'watchout', content: trimmed })
    } else {
      sections.push({ type: 'paragraph', content: trimmed })
    }
  }

  return (
    <div className="space-y-3">
      {sections.map((s, i) => {
        switch (s.type) {
          case 'heading':
            return (
              <h3 key={i} className="text-base font-display font-bold text-slate-900 mt-4 mb-1 flex items-center gap-2">
                <div className="w-1 h-5 bg-blue-500 rounded-full" />
                {s.content}
              </h3>
            )
          case 'strength':
            return (
              <div key={i} className="flex items-start gap-2 bg-green-50 border border-green-200 rounded-lg p-3">
                <CheckCircle2 className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-green-900 leading-relaxed" dangerouslySetInnerHTML={{ __html: renderInlineMarkdown(s.content) }} />
              </div>
            )
          case 'mistake':
            return (
              <div key={i} className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg p-3">
                <XCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-red-900 leading-relaxed" dangerouslySetInnerHTML={{ __html: renderInlineMarkdown(s.content) }} />
              </div>
            )
          case 'concept':
            return (
              <div key={i} className="flex items-start gap-2 bg-purple-50 border border-purple-200 rounded-lg p-3">
                <Lightbulb className="w-4 h-4 text-purple-600 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-purple-900 leading-relaxed font-medium" dangerouslySetInnerHTML={{ __html: renderInlineMarkdown(s.content) }} />
              </div>
            )
          case 'watchout':
            return (
              <div key={i} className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg p-3">
                <Eye className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-amber-900 leading-relaxed" dangerouslySetInnerHTML={{ __html: renderInlineMarkdown(s.content) }} />
              </div>
            )
          default:
            return (
              <p key={i} className="text-sm text-slate-700 leading-relaxed" dangerouslySetInnerHTML={{ __html: renderInlineMarkdown(s.content) }} />
            )
        }
      })}
    </div>
  )
}

export default function AIDebrief({ roundNumber, participantId, onContinue }: Props) {
  const [debrief, setDebrief] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    generateDebrief()
  }, [])

  const generateDebrief = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/simulation/debrief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participantId, roundNumber }),
      })
      const data = await res.json()
      if (res.ok && data.debrief) {
        setDebrief(data.debrief)
        await fetch('/api/rounds/update-phase', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ participantId, roundNumber, phase: 'debrief_viewed' }),
        })
      } else {
        setDebrief('Unable to generate debrief at this time. Please continue to the next round.')
      }
    } catch {
      setDebrief('Connection error. Please continue to the next round.')
    }
    setLoading(false)
  }

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-4xl mx-auto">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden mb-6 shadow-sm">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-display font-bold text-white">AI Strategic Debrief</h2>
              <span className="text-xs text-white/70">Take your time reading this analysis</span>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {loading ? (
            <div className="text-center py-16">
              <div className="relative mx-auto w-16 h-16 mb-4">
                <div className="absolute inset-0 border-4 border-purple-200 rounded-full" />
                <div className="absolute inset-0 border-4 border-purple-600 border-t-transparent rounded-full animate-spin" />
                <Sparkles className="absolute inset-0 m-auto w-6 h-6 text-purple-600" />
              </div>
              <p className="text-sm font-medium text-slate-700 mb-1">Analyzing your strategic decisions...</p>
              <p className="text-xs text-slate-400">The AI is reviewing your decisions, outcomes, and market context</p>
            </div>
          ) : (
            <div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-5 flex items-start gap-2">
                <BookOpen className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-blue-800">
                  This analysis is <strong>educational, not prescriptive</strong>. It explains what happened and why, helping you think more strategically.
                </p>
              </div>
              <DebriefRenderer text={debrief || ''} />
            </div>
          )}
        </div>
      </div>

      {!loading && (
        <div className="flex justify-end">
          <button onClick={onContinue}
            className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200">
            {roundNumber < 6 ? 'Continue to Next Round' : 'Complete Simulation'} <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </motion.div>
  )
}
