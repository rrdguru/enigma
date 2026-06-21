'use client'

import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, BookOpen, CheckCircle, Clock } from 'lucide-react'
import { PREPARATION_BRIEFS } from '@/lib/interventions'

interface Props {
  experimentalCondition: string
  onComplete: () => void
}

const READING_TIME = 120 // 2 minutes
const MIN_READING_TIME = 30 // 30 seconds minimum before skip button appears

export default function PrimingScreen({ experimentalCondition, onComplete }: Props) {
  const [hasRead, setHasRead] = useState(false)
  const [timeRemaining, setTimeRemaining] = useState(READING_TIME)
  const [canContinue, setCanContinue] = useState(false)
  const [canSkip, setCanSkip] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const brief = PREPARATION_BRIEFS[experimentalCondition] || PREPARATION_BRIEFS['control']

  useEffect(() => {
    if (timeRemaining <= 0) {
      setCanContinue(true)
      return
    }
    if (timeRemaining <= READING_TIME - MIN_READING_TIME) {
      setCanSkip(true)
    }
    const timer = setInterval(() => {
      setTimeRemaining((prev) => Math.max(0, prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [timeRemaining])

  // Track scroll to bottom
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const handleScroll = () => {
      const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40
      if (atBottom) setHasRead(true)
    }
    el.addEventListener('scroll', handleScroll)
    // Also check if content fits without scroll
    if (el.scrollHeight <= el.clientHeight + 40) setHasRead(true)
    return () => el.removeEventListener('scroll', handleScroll)
  }, [brief])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const ready = hasRead && (canContinue || canSkip)

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl mx-auto">
      {/* Header */}
      <div className="bg-white border-2 border-blue-200 rounded-2xl p-4 mb-5 shadow-md flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <span className="text-sm font-semibold text-slate-700 block">Strategic Preparation Brief</span>
            <span className="text-xs text-slate-400">Before entering the market, review this short note from a previous strategist</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-slate-400" />
          <div className={`text-2xl font-mono font-black tracking-tight ${
            timeRemaining <= 0 ? 'text-green-600' : timeRemaining < 30 ? 'text-amber-600' : 'text-slate-900'
          }`}>
            {timeRemaining <= 0 ? 'Ready' : formatTime(timeRemaining)}
          </div>
        </div>
      </div>

      {/* Instruction */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-5">
        <p className="text-sm text-blue-800 leading-relaxed">
          This material is intended to help you think about complex strategic decisions and their consequences. 
          Please spend two minutes reviewing it before beginning the simulation.
        </p>
      </div>

      {/* Reading Card */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden mb-6 shadow-md">
        <div className="bg-gradient-to-r from-slate-700 to-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{brief.emoji}</span>
            <h2 className="text-lg sm:text-xl font-display font-bold text-white leading-tight">{brief.title}</h2>
          </div>
        </div>

        <div ref={scrollRef} className="p-6 sm:p-8 max-h-[50vh] overflow-y-auto">
          <div className="prose prose-slate prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: brief.content }} />
        </div>

        {/* Read indicator */}
        <div className="border-t border-slate-100 px-6 py-3 bg-slate-50">
          <div className="flex items-center gap-2">
            {hasRead ? (
              <><CheckCircle className="w-4 h-4 text-green-600" /><span className="text-xs text-green-700 font-medium">Content reviewed</span></>
            ) : (
              <span className="text-xs text-slate-400">Scroll to read the full note</span>
            )}
          </div>
        </div>
      </div>

      {/* Continue Button */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-slate-400">
          {!canSkip && !canContinue && `Please wait ${formatTime(timeRemaining)} before continuing`}
          {(canSkip || canContinue) && !hasRead && 'Please scroll through the full note'}
          {ready && 'You are ready to begin'}
        </div>
        <button
          onClick={onComplete}
          disabled={!ready}
          className={`flex items-center gap-2 px-8 py-4 text-base font-bold rounded-xl transition-all shadow-lg ${
            ready
              ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200'
              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          {canSkip && hasRead && !canContinue ? "I've read this" : 'Begin Simulation'} <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </motion.div>
  )
}
