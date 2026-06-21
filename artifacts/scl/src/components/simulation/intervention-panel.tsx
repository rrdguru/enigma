'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { BookOpen, X } from 'lucide-react'
import { getIntervention } from '@/lib/interventions'

interface Props {
  condition: string
  roundNumber: number
  participantId: string
}

export default function InterventionPanel({ condition, roundNumber, participantId }: Props) {
  const [visible, setVisible] = useState(true)
  const [viewStart] = useState(Date.now())
  const loggedRef = useRef(false)

  const intervention = getIntervention(condition, roundNumber)

  useEffect(() => {
    // Log intervention view
    if (intervention && !loggedRef.current) {
      loggedRef.current = true
      logInterventionView()
    }
  }, [])

  const logInterventionView = async () => {
    try {
      await fetch('/api/interventions/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participantId,
          roundNumber,
          interventionType: condition,
          interventionContext: intervention?.context || '',
          interventionContent: intervention?.content || '',
        }),
      })
    } catch {}
  }

  const handleDismiss = async () => {
    const duration = Math.floor((Date.now() - viewStart) / 1000)
    // Log dismiss with duration
    try {
      await fetch('/api/interventions/dismiss', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ participantId, roundNumber, duration }),
      })
    } catch {}
    setVisible(false)
  }

  if (!intervention || !visible) return null

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        className="bg-indigo-50 border border-indigo-200 rounded-xl p-5 mb-6 relative"
      >
        <button onClick={handleDismiss} className="absolute top-3 right-3 text-indigo-400 hover:text-indigo-600 transition-colors">
          <X className="w-4 h-4" />
        </button>
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <BookOpen className="w-4 h-4 text-indigo-600" />
          </div>
          <div>
            <div className="text-xs font-medium text-indigo-600 mb-1">{intervention.label}</div>
            <p className="text-sm text-indigo-900 leading-relaxed">{intervention.content}</p>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}
