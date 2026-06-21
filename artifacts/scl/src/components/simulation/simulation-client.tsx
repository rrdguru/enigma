'use client'

import { useState, useEffect, Component, ReactNode } from 'react'
import { useLocation } from 'wouter'
import { toast } from 'sonner'
import MarketBriefing from './market-briefing'
import PrimingScreen from './priming-screen'
import YearZeroScreen from './year-zero-screen'
import Dashboard from './dashboard'
import DecisionsMaker from './decisions-maker'
import Reflection from './reflection'
import AIDebrief from './ai-debrief'
// InterventionPanel removed -- clean experiment design: no group-specific hints during simulation

// Phase-level error boundary to catch rendering crashes in individual phases
class PhaseErrorBoundary extends Component<{ children: ReactNode; phase: string; onReset: () => void }, { hasError: boolean; error: Error | null }> {
  constructor(props: any) {
    super(props)
    this.state = { hasError: false, error: null }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error }
  }
  componentDidCatch(error: Error, info: any) {
    console.error(`Phase [${this.props.phase}] crashed:`, error, info?.componentStack)
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-2xl mx-auto bg-white border border-red-200 rounded-2xl p-8 text-center">
          <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01" /></svg>
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">This phase encountered an error</h3>
          <p className="text-sm text-slate-600 mb-4">Your progress is saved. Try continuing to the next step.</p>
          <div className="flex gap-3 justify-center">
            <button onClick={() => { this.setState({ hasError: false, error: null }); this.props.onReset(); }} className="px-5 py-2.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700">Skip to Next Phase</button>
            <button onClick={() => this.setState({ hasError: false, error: null })} className="px-5 py-2.5 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200">Retry</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

type Phase = 'priming' | 'year_zero' | 'briefing' | 'dashboard' | 'decisions' | 'reflection' | 'debrief'

export default function SimulationClient() {
  const [, navigate] = useLocation()
  const [participantId, setParticipantId] = useState('')
  const [currentRound, setCurrentRound] = useState(1)
  const [phase, setPhase] = useState<Phase>('priming')
  const [primingDone, setPrimingDone] = useState(false)
  const [roundData, setRoundData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [experimentalCondition, setExperimentalCondition] = useState('control')
  const [startingRole, setStartingRole] = useState('startup')
  // Stage 5: Prior outcomes + researched segments for dynamic briefings
  const [priorOutcomes, setPriorOutcomes] = useState<any[]>([])
  const [researchedSegments, setResearchedSegments] = useState<Set<string>>(new Set())

  useEffect(() => {
    const id = localStorage.getItem('scl_participant_id')
    if (!id) {
      toast.error('Session expired. Please start again.')
      navigate('/')
      return
    }
    setParticipantId(id)
    loadParticipantProgress(id)
    loadPriorOutcomes(id)
  }, [])

  const loadParticipantProgress = async (id: string) => {
    try {
      const res = await fetch(`/api/participants/${id}/progress`)
      const data = await res.json()
      if (res.ok) {
        const round = data.currentRound || 1
        const condition = data.experimentalCondition || 'control'
        setCurrentRound(round)
        setExperimentalCondition(condition)
        setStartingRole(data.startingRole || 'startup')
        // Skip priming if participant is past round 1 (returning user)
        if (round > 1) {
          setPrimingDone(true)
          setPhase('briefing')
        }
        setLoading(false)
      } else {
        toast.error('Failed to load progress')
        setLoading(false)
      }
    } catch {
      toast.error('Connection error')
      setLoading(false)
    }
  }

  // Stage 5: Fetch prior round outcomes for dynamic briefings
  const loadPriorOutcomes = async (id: string) => {
    try {
      const res = await fetch(`/api/participants/${id}/results`)
      if (res.ok) {
        const data = await res.json()
        const outcomes: any[] = []
        const researched = new Set<string>()
        if (data.rounds && Array.isArray(data.rounds)) {
          for (const r of data.rounds) {
            if (r.outcomes) {
              outcomes.push(r.outcomes)
              // Collect researched segments from purchased reports
              const reports = r.outcomes?.purchasedReports || []
              for (const report of reports) {
                if (report.productId === 'segment_deep_dive' && report.segmentKey) {
                  researched.add(report.segmentKey)
                }
              }
            }
          }
        }
        setPriorOutcomes(outcomes)
        setResearchedSegments(researched)
      }
    } catch {
      // Non-critical: briefings degrade gracefully without prior outcomes
    }
  }

  const handlePhaseComplete = (phaseData?: any) => {
    if (phaseData) {
      setRoundData((prev: any) => ({ ...prev, ...phaseData }))
    }
    if (phase === 'priming') {
      setPrimingDone(true)
      setPhase('year_zero')
    } else if (phase === 'year_zero') {
      setPhase('briefing')
    } else if (phase === 'briefing') setPhase('dashboard')
    else if (phase === 'dashboard') setPhase('decisions')
    else if (phase === 'decisions') setPhase('reflection')
    else if (phase === 'reflection') setPhase('debrief')
    else if (phase === 'debrief') {
      if (currentRound < 6) {
        // Stage 5: Refresh prior outcomes before next round's briefing
        loadPriorOutcomes(participantId)
        setCurrentRound((r) => r + 1)
        setPhase('briefing')
        setRoundData(null)
      } else {
        navigate('/completion')
      }
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm text-slate-500">Loading simulation...</p>
        </div>
      </div>
    )
  }

  // Round progress dots
  const phases: Phase[] = ['briefing', 'dashboard', 'decisions', 'reflection', 'debrief']
  const phaseLabels: Record<Phase, string> = {
    priming: 'Pre-Simulation Reading', year_zero: 'Market Observation', briefing: 'Market Briefing', dashboard: 'Dashboard', decisions: 'Decisions', reflection: 'Reflection', debrief: 'AI Debrief',
  }
  // For progress bar, treat priming and year_zero as before briefing
  const displayPhase = phase === 'priming' || phase === 'year_zero' ? 'briefing' : phase

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <div>
              <div className="text-xs text-slate-500">Strategic Consequence Lab</div>
              <div className="text-base font-display font-bold text-slate-900">Round {currentRound} of 6
                <span className="text-xs font-normal text-slate-400 ml-2">(Months {(currentRound - 1) * 6 + 1} - {currentRound * 6})</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Current Phase</div>
              <div className="text-sm font-semibold text-blue-600">{phaseLabels[phase]}</div>
            </div>
          </div>
          {/* Phase Progress */}
          <div className="flex gap-1">
            {phases.map((p, i) => (
              <div key={p} className={`flex-1 h-1.5 rounded-full transition-all ${
                i < phases.indexOf(displayPhase) ? 'bg-blue-600' : i === phases.indexOf(displayPhase) ? 'bg-blue-400' : 'bg-slate-200'
              }`} />
            ))}
          </div>
          {/* Round Progress */}
          <div className="flex gap-1 mt-1.5">
            {[1, 2, 3, 4, 5, 6].map((r) => (
              <div key={r} className={`flex-1 h-1 rounded-full ${
                r < currentRound ? 'bg-green-500' : r === currentRound ? 'bg-blue-500' : 'bg-slate-200'
              }`} />
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">


        {phase === 'priming' && !primingDone && (
          <PhaseErrorBoundary phase="priming" onReset={handlePhaseComplete}>
            <PrimingScreen experimentalCondition={experimentalCondition} onComplete={() => handlePhaseComplete()} />
          </PhaseErrorBoundary>
        )}

        {phase === 'year_zero' && (
          <PhaseErrorBoundary phase="year_zero" onReset={handlePhaseComplete}>
            <YearZeroScreen participantId={participantId} role={startingRole} onComplete={handlePhaseComplete} />
          </PhaseErrorBoundary>
        )}

        {phase === 'briefing' && (
          <PhaseErrorBoundary phase="briefing" onReset={handlePhaseComplete}>
            <MarketBriefing roundNumber={currentRound} participantId={participantId} onComplete={handlePhaseComplete} experimentalCondition={experimentalCondition} priorOutcomes={priorOutcomes} researchedSegments={researchedSegments} playerRole={startingRole as any} />
          </PhaseErrorBoundary>
        )}
        {phase === 'dashboard' && (
          <PhaseErrorBoundary phase="dashboard" onReset={handlePhaseComplete}>
            <Dashboard roundNumber={currentRound} participantId={participantId} onContinue={handlePhaseComplete} />
          </PhaseErrorBoundary>
        )}
        {phase === 'decisions' && (
          <PhaseErrorBoundary phase="decisions" onReset={handlePhaseComplete}>
            <DecisionsMaker roundNumber={currentRound} participantId={participantId} onSubmit={handlePhaseComplete} startingRole={startingRole} experimentalCondition={experimentalCondition} />
          </PhaseErrorBoundary>
        )}
        {phase === 'reflection' && (
          <PhaseErrorBoundary phase="reflection" onReset={handlePhaseComplete}>
            <Reflection roundNumber={currentRound} participantId={participantId} decisions={roundData?.decisions} onSubmit={handlePhaseComplete} />
          </PhaseErrorBoundary>
        )}
        {phase === 'debrief' && (
          <PhaseErrorBoundary phase="debrief" onReset={handlePhaseComplete}>
            <AIDebrief roundNumber={currentRound} participantId={participantId} onContinue={handlePhaseComplete} />
          </PhaseErrorBoundary>
        )}
      </div>
    </div>
  )
}