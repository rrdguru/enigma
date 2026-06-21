'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Clock, Lightbulb, ArrowRight, CheckCircle2 } from 'lucide-react'
import { SIMULATION_CONFIG } from '@/lib/constants'
import { ROUND_3_RETRIEVAL_PROMPT } from '@/lib/interventions'
import { toast } from 'sonner'

interface Props {
  roundNumber: number
  participantId: string
  decisions: any
  onSubmit: (data: any) => void
}

const PROMPTS = [
  'What was my main strategic goal this round?',
  'What tradeoff did I struggle with most?',
  'What do I expect to happen next round?',
]

export default function Reflection({ roundNumber, participantId, decisions, onSubmit }: Props) {
  const [timeRemaining, setTimeRemaining] = useState(SIMULATION_CONFIG.REFLECTION_DURATION)
  const [startTime] = useState(new Date())
  const [selectedPrompt, setSelectedPrompt] = useState<number | null>(null)
  const [reflectionText, setReflectionText] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (timeRemaining <= 0) {
      handleAutoSubmit()
      return
    }
    
    const timer = setInterval(() => {
      setTimeRemaining((prev) => Math.max(0, prev - 1))
    }, 1000)
    
    return () => clearInterval(timer)
  }, [timeRemaining])

  const handleAutoSubmit = () => {
    if (submitting) return
    toast.warning('Time expired! Auto-submitting reflection...')
    handleSubmit()
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    const duration = Math.floor((new Date().getTime() - startTime.getTime()) / 1000)
    const promptLabel = selectedPrompt !== null ? PROMPTS[selectedPrompt] : ''
    const fullReflection = promptLabel ? `[${promptLabel}] ${reflectionText}` : reflectionText
    
    await fetch('/api/rounds/update-phase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantId,
        roundNumber,
        phase: 'reflection',
        duration,
        data: fullReflection,
      }),
    })
    
    onSubmit({ reflectionText: fullReflection })
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto"
    >
      {/* Timer */}
      <div className="bg-white border-2 border-slate-200 rounded-2xl p-4 mb-6 shadow-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <Clock className="w-5 h-5 text-blue-600" />
            </div>
            <span className="text-base font-semibold text-slate-700">Reflection Phase</span>
          </div>
          <div className={`text-3xl font-mono font-black ${
            timeRemaining < 60 ? 'text-red-600 animate-pulse' : 'text-slate-900'
          }`}>
            {formatTime(timeRemaining)}
          </div>
        </div>
      </div>

      {/* Reflection Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 mb-6 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <Lightbulb className="w-6 h-6 text-blue-600" />
          <h2 className="text-2xl font-display font-bold text-slate-900">Strategic Reflection</h2>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
          <p className="text-sm text-blue-800 leading-relaxed">Reflection strengthens learning. The AI debrief will be more useful if you explain your thinking. Even one sentence helps.</p>
        </div>

        {/* Round 3 retrieval prompt -- single reinforcement point */}
        {roundNumber === 3 && (
          <div className="bg-slate-50 border-2 border-slate-300 rounded-xl p-5 mb-6">
            <p className="text-sm text-slate-800 leading-relaxed font-medium">{ROUND_3_RETRIEVAL_PROMPT}</p>
          </div>
        )}

        {/* Prompt Selection - click to SELECT, not paste */}
        <div className="mb-4">
          <p className="text-sm font-semibold text-slate-700 mb-3">Choose a prompt to guide your reflection (or write freely below):</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PROMPTS.map((prompt, i) => (
              <button key={i}
                onClick={() => setSelectedPrompt(selectedPrompt === i ? null : i)}
                className={`text-sm text-left rounded-xl p-4 transition-all border-2 ${
                  selectedPrompt === i
                    ? 'bg-blue-50 border-blue-400 text-blue-800 shadow-md ring-2 ring-blue-200'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-blue-50 hover:border-blue-200'
                }`}>
                <div className="flex items-start gap-2">
                  {selectedPrompt === i && <CheckCircle2 className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />}
                  <span className="leading-relaxed">{prompt}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Selected prompt display */}
        {selectedPrompt !== null && (
          <div className="bg-blue-100 border border-blue-300 rounded-xl px-4 py-3 mb-3">
            <p className="text-sm font-semibold text-blue-900">Answering: {PROMPTS[selectedPrompt]}</p>
          </div>
        )}

        <textarea
          value={reflectionText}
          onChange={(e) => setReflectionText(e.target.value)}
          placeholder={selectedPrompt !== null
            ? `Write your answer to: "${PROMPTS[selectedPrompt]}"`
            : 'What were you trying to achieve? What tradeoffs did you face? What do you expect will happen?'
          }
          maxLength={1000}
          className="w-full h-44 bg-slate-50 border-2 border-slate-200 rounded-xl px-5 py-4 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 resize-none"
        />

        <div className="flex items-center justify-between mt-2">
          <span className="text-sm text-slate-500">{reflectionText.length} / 1000 characters</span>
          <span className="text-sm text-slate-400">Short is fine. Even one sentence helps.</span>
        </div>
      </div>

      {/* Submit Button */}
      <div className="flex justify-end">
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="flex items-center gap-2 px-8 py-4 bg-blue-600 text-white text-base font-bold rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? 'Submitting...' : 'Continue to Debrief'} <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </motion.div>
  )
}
