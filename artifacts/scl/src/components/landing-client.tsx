'use client'

import { useState } from 'react'
import { useLocation } from 'wouter'
import { motion } from 'framer-motion'
import { Rocket, Crown, TrendingDown, ArrowRight, Beaker } from 'lucide-react'
import { toast } from 'sonner'

export default function LandingClient() {
  const [, navigate] = useLocation()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)

  const validateEmail = (e: string): boolean => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)
  }

  const handleStartSimulation = () => {
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !validateEmail(trimmedEmail)) {
      toast.error('Please enter a valid email address')
      return
    }
    
    // Store email in localStorage and proceed to onboarding
    localStorage.setItem('scl_temp_email', trimmedEmail)
    navigate('/onboarding')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-100/40 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/4" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-indigo-100/30 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/4" />

      <div className="relative z-10 max-w-5xl mx-auto px-4 py-8 sm:py-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center justify-between mb-10"
        >
          <div className="flex items-center gap-3">
            <div className="relative w-14 h-14 sm:w-16 sm:h-16">
              <img src="/scl-logo.png" alt="Strategic Consequence Lab" className="w-full h-full object-contain" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-display font-bold text-slate-900">Strategic Consequence Lab</h1>
              <p className="text-[10px] sm:text-xs text-slate-500">A Revolution in Marketing Education</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] sm:text-xs font-medium text-slate-500">Facilitated by</div>
            <span className="text-xs sm:text-sm font-semibold text-slate-800">
              Ramesh Roshan
            </span>
          </div>
        </motion.div>

        {/* Hero Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-center mb-12 max-w-3xl mx-auto"
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-50 border border-blue-200 mb-6">
            <Beaker className="w-4 h-4 text-blue-600" />
            <span className="text-sm font-medium text-blue-700">Marketing Strategy Simulation Platform</span>
          </div>

          <h2 className="text-4xl sm:text-5xl md:text-6xl font-display font-extrabold tracking-tight text-slate-900 mb-6 leading-tight">
            Learn Strategy Through <span className="text-blue-600">Consequences</span>
          </h2>

          <p className="text-lg text-slate-600 leading-relaxed mb-4">
            Experience how strategic decisions create ripple effects across markets, customers, and competitors.
          </p>
          <p className="text-base text-slate-500 leading-relaxed">
            Make decisions. Face consequences. Learn what truly drives market outcomes.
          </p>
        </motion.div>

        {/* Core Principles */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-12"
        >
          {[
            { title: 'All Customers Differ', desc: 'Segments respond uniquely to your strategy' },
            { title: 'All Customers Change', desc: 'Preferences evolve over time' },
            { title: 'All Competitors React', desc: 'Your moves trigger market responses' },
            { title: 'All Resources Are Limited', desc: 'Every choice involves tradeoffs' },
          ].map((principle, i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="text-sm font-semibold text-slate-900 mb-1">{principle.title}</div>
              <div className="text-xs text-slate-500">{principle.desc}</div>
            </div>
          ))}
        </motion.div>

        {/* Simulation Overview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 mb-10 shadow-sm"
        >
          <h3 className="text-xl font-display font-bold text-slate-900 mb-6 text-center">How It Works</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mx-auto mb-3">
                <span className="text-2xl font-bold text-blue-600">6</span>
              </div>
              <div className="text-sm font-semibold text-slate-900 mb-1">Rounds</div>
              <div className="text-xs text-slate-500">Each round = 6 months. Simulate 3 years of market evolution.</div>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mx-auto mb-3">
                <span className="text-lg font-bold text-blue-600">15m</span>
              </div>
              <div className="text-sm font-semibold text-slate-900 mb-1">Per Round</div>
              <div className="text-xs text-slate-500">Briefing, decisions, reflection, AI debrief. You can pause and come back.</div>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mx-auto mb-3">
                <Rocket className="w-6 h-6 text-blue-600" />
              </div>
              <div className="text-sm font-semibold text-slate-900 mb-1">Real Consequences</div>
              <div className="text-xs text-slate-500">See immediate, delayed, and second-order effects unfold.</div>
            </div>
          </div>
        </motion.div>

        {/* Role Selection Preview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="mb-10"
        >
          <h3 className="text-lg font-display font-bold text-slate-900 mb-4 text-center">Choose Your Strategic Challenge</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { icon: Rocket, title: 'Startup Entrant', desc: 'Launch a new brand in a competitive market', color: 'blue' },
              { icon: Crown, title: 'Established Leader', desc: 'Defend your dominant position while sustaining growth', color: 'amber' },
              { icon: TrendingDown, title: 'Declining Brand', desc: 'Revive a fading brand with limited resources', color: 'red' },
            ].map((role, i) => {
              const Icon = role.icon
              return (
                <div key={i} className="bg-slate-50 border border-slate-200 rounded-xl p-5 hover:border-blue-300 transition-colors">
                  <div className={`w-10 h-10 bg-${role.color}-100 rounded-lg flex items-center justify-center mb-3`}>
                    <Icon className={`w-5 h-5 text-${role.color}-600`} />
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mb-1">{role.title}</div>
                  <div className="text-xs text-slate-500">{role.desc}</div>
                </div>
              )
            })}
          </div>
        </motion.div>

        {/* Email Entry CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="max-w-md mx-auto"
        >
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-lg">
            <h3 className="text-lg font-display font-bold text-slate-900 mb-4 text-center">Start Your Simulation</h3>
            <p className="text-sm text-slate-500 mb-4 text-center">
              Enter your email to begin. Your progress and results will be saved.
            </p>
            <div className="space-y-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleStartSimulation()}
                placeholder="your@email.com"
                maxLength={100}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-center text-sm font-medium text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
              <button
                onClick={handleStartSimulation}
                disabled={loading || !email.trim()}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white font-display font-bold text-sm rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Begin Simulation <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.div>

        {/* Footer */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="mt-12 text-center text-xs text-slate-400"
        >
          <p>A research platform for understanding strategic cognition in dynamic markets</p>
        </motion.div>
      </div>
    </div>
  )
}
