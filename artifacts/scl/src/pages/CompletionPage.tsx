'use client'

import { useState, useEffect } from 'react'
import { useLocation } from 'wouter'
import { motion } from 'framer-motion'
import { Trophy, BarChart3 } from 'lucide-react'

export default function CompletionPage() {
  const [, navigate] = useLocation()
  const [email, setEmail] = useState('')

  useEffect(() => {
    const e = localStorage.getItem('scl_participant_email')
    if (e) setEmail(e)
  }, [])

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6 }}
        className="max-w-lg w-full"
      >
        <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-lg text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Trophy className="w-8 h-8 text-green-600" />
          </div>

          <h1 className="text-2xl font-display font-bold text-slate-900 mb-3">Simulation Complete!</h1>
          <p className="text-sm text-slate-600 mb-6">
            You have completed all 6 rounds of the Strategic Consequence Lab. Your decisions across 3 simulated years have been recorded and analyzed.
          </p>

          {email && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 mb-6">
              <p className="text-xs text-slate-500">Participant</p>
              <p className="text-sm font-medium text-slate-700">{email}</p>
            </div>
          )}

          <div className="space-y-3">
            <button
              onClick={() => navigate('/results')}
              className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-all"
            >
              <BarChart3 className="w-4 h-4" /> View Your Results
            </button>
            <button
              onClick={() => navigate('/')}
              className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-all"
            >
              Back to Home
            </button>
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-slate-400">
          <p>Thank you for participating in this strategic learning experience.</p>
        </div>
      </motion.div>
    </div>
  )
}
