'use client'

import { useState, useEffect } from 'react'
import { useLocation } from 'wouter'
import { motion, AnimatePresence } from 'framer-motion'
import { Rocket, Crown, TrendingDown, ArrowRight, ArrowLeft, CheckCircle2, Target, BarChart3, Zap, BookOpen, Shield, Wallet } from 'lucide-react'
import { toast } from 'sonner'

const ROLES = [
  {
    id: 'startup',
    label: 'Startup Entrant',
    tagline: 'Build something from nothing',
    description: 'Launch a brand-new instant noodle brand into a competitive market. You start with zero awareness, zero distribution, zero equity. Every decision matters more because you have no safety net.',
    who: 'Choose this if you are drawn to entrepreneurship, enjoy building from scratch, and want to learn how startups gain traction against established players.',
    challenge: 'Build awareness, secure distribution, find your niche, and survive.',
    icon: Rocket,
    color: 'blue',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-300',
    metrics: { awareness: '0%', marketShare: '0%', equity: '0', budget: 'Limited' },
  },
  {
    id: 'leader',
    label: 'Market Leader',
    tagline: 'Defend your throne',
    description: 'You run the dominant brand with the highest market share and strongest distribution. But competitors are attacking, costs are rising, and consumer preferences are shifting.',
    who: 'Choose this if you want the FMCG brand manager experience: managing a portfolio, defending share, balancing growth with profitability.',
    challenge: 'Protect share, maintain profitability, fend off challengers, evolve with the market.',
    icon: Crown,
    color: 'amber',
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-300',
    metrics: { awareness: '72%', marketShare: '28%', equity: '65', budget: 'Strong' },
  },
  {
    id: 'declining',
    label: 'Declining Brand',
    tagline: 'Rescue or reinvent',
    description: 'Your brand was once popular but has been losing share for years. Customer loyalty is fading, distribution is shrinking, and the team morale is low. You need a turnaround strategy.',
    who: 'Choose this if you love a challenge, want to apply advanced marketing thinking, and want to learn how brands recover from decline.',
    challenge: 'Stop the bleeding, find a viable repositioning, and rebuild trust.',
    icon: TrendingDown,
    color: 'red',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-300',
    metrics: { awareness: '45%', marketShare: '8%', equity: '25', budget: 'Tight' },
  },
]

export default function OnboardingClient() {
  const [, navigate] = useLocation()
  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [selectedRole, setSelectedRole] = useState('')

  // Metadata fields
  const [age, setAge] = useState('')
  const [gender, setGender] = useState('')
  const [institution, setInstitution] = useState('')
  const [mbaStage, setMbaStage] = useState('')
  const [workExperience, setWorkExperience] = useState('')
  const [specialization, setSpecialization] = useState('')
  const [simulationMode, setSimulationMode] = useState('learning')
  const [consentGiven, setConsentGiven] = useState(false)

  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const storedEmail = localStorage.getItem('scl_temp_email')
    if (!storedEmail) {
      navigate('/')
      return
    }
    setEmail(storedEmail)
  }, [])

  const handleComplete = async () => {
    if (!selectedRole) {
      toast.error('Please select a starting role')
      return
    }
    if (!consentGiven) {
      toast.error('Please provide consent to continue')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/participants/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          age: age ? parseInt(age) : null,
          gender: gender || null,
          institution: institution || null,
          mbaStage: mbaStage || null,
          workExperience: workExperience ? parseInt(workExperience) : null,
          specializationInterest: specialization || null,
          startingRole: selectedRole,
          simulationMode,
          consentGiven,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        toast.error(data?.error || 'Failed to create participant')
        setLoading(false)
        return
      }

      localStorage.setItem('scl_participant_id', data.id)
      localStorage.setItem('scl_participant_email', data.email)
      localStorage.removeItem('scl_temp_email')

      toast.success('Ready to begin!')
      navigate('/simulation')
    } catch (error) {
      toast.error('Connection error. Please try again.')
      setLoading(false)
    }
  }

  const selectedRoleData = ROLES.find(r => r.id === selectedRole)

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-100/40 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/4" />

      <div className="relative z-10 max-w-3xl mx-auto px-4 py-8 sm:py-12">
        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-600">Step {step} of 4</span>
            <span className="text-xs text-slate-500">{email}</span>
          </div>
          <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${(step / 4) * 100}%` }}
              transition={{ duration: 0.3 }}
              className="h-full bg-blue-600"
            />
          </div>
          <div className="flex justify-between mt-1">
            {['Role', 'About You', 'Orientation', 'Consent'].map((label, i) => (
              <span key={i} className={`text-[10px] ${step > i + 1 ? 'text-blue-600 font-medium' : step === i + 1 ? 'text-slate-700 font-medium' : 'text-slate-400'}`}>{label}</span>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {/* STEP 1: Role Selection */}
          {step === 1 && (
            <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm">
              <h2 className="text-2xl font-display font-bold text-slate-900 mb-1">Choose Your Strategic Challenge</h2>
              <p className="text-sm text-slate-500 mb-6">Each role creates a fundamentally different strategic experience. Read carefully.</p>

              <div className="space-y-4 mb-8">
                {ROLES.map((role) => {
                  const Icon = role.icon
                  const isSelected = selectedRole === role.id
                  return (
                    <button key={role.id} onClick={() => setSelectedRole(role.id)}
                      className={`w-full text-left rounded-xl border-2 transition-all overflow-hidden ${
                        isSelected ? `${role.borderColor} ${role.bgColor} shadow-md` : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}>
                      <div className="p-4 sm:p-5">
                        <div className="flex items-start gap-3 mb-3">
                          <div className={`w-10 h-10 ${role.bgColor} rounded-lg flex items-center justify-center flex-shrink-0`}>
                            <Icon className={`w-5 h-5 text-${role.color}-600`} />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-base font-bold text-slate-900">{role.label}</span>
                              <span className="text-xs text-slate-400 italic">{role.tagline}</span>
                              {isSelected && <CheckCircle2 className={`w-4 h-4 text-${role.color}-600 ml-auto flex-shrink-0`} />}
                            </div>
                            <p className="text-sm text-slate-600 mt-1 leading-relaxed">{role.description}</p>
                          </div>
                        </div>

                        {/* Why choose this / starting metrics */}
                        <div className={`mt-3 pt-3 border-t ${isSelected ? 'border-slate-200' : 'border-slate-100'}`}>
                          <div className="flex items-start gap-2 mb-3">
                            <Target className="w-3.5 h-3.5 text-slate-400 mt-0.5 flex-shrink-0" />
                            <p className="text-xs text-slate-500"><strong className="text-slate-700">Who should pick this:</strong> {role.who}</p>
                          </div>
                          <div className="flex items-start gap-2 mb-3">
                            <Zap className="w-3.5 h-3.5 text-amber-500 mt-0.5 flex-shrink-0" />
                            <p className="text-xs text-slate-500"><strong className="text-slate-700">Your challenge:</strong> {role.challenge}</p>
                          </div>
                          <div className="grid grid-cols-4 gap-2">
                            {Object.entries(role.metrics).map(([key, val]) => (
                              <div key={key} className="bg-white/80 rounded-lg px-2 py-1.5 text-center border border-slate-100">
                                <div className="text-xs font-bold text-slate-800">{val}</div>
                                <div className="text-[10px] text-slate-400 capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>

              <button onClick={() => setStep(2)} disabled={!selectedRole}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}

          {/* STEP 2: About You */}
          {step === 2 && (
            <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm">
              <h2 className="text-2xl font-display font-bold text-slate-900 mb-2">Tell Us About Yourself</h2>
              <p className="text-sm text-slate-500 mb-6">Helps us understand how different backgrounds approach strategic decisions.</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Age<span className="text-red-500 ml-0.5">*</span></label>
                  <input type="number" value={age} onChange={(e) => setAge(e.target.value)} placeholder="25" min="18" max="99"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Gender<span className="text-red-500 ml-0.5">*</span></label>
                  <select value={gender} onChange={(e) => setGender(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400">
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Non-binary">Non-binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Institution<span className="text-red-500 ml-0.5">*</span></label>
                  <input type="text" value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="University name" maxLength={200}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">MBA Stage</label>
                  <select value={mbaStage} onChange={(e) => setMbaStage(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400">
                    <option value="">Select</option>
                    <option value="First Year">First Year</option>
                    <option value="Second Year">Second Year</option>
                    <option value="MBA Completed">MBA Completed</option>
                    <option value="Executive MBA">Executive MBA</option>
                    <option value="Part-time MBA">Part-time MBA</option>
                    <option value="Not in MBA">Not in MBA</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Work Experience (years)</label>
                  <input type="number" value={workExperience} onChange={(e) => setWorkExperience(e.target.value)} placeholder="3" min="0" max="50"
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Specialization/Interests</label>
                  <select value={specialization} onChange={(e) => setSpecialization(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-400">
                    <option value="">Select</option>
                    <option value="Marketing">Marketing</option>
                    <option value="Strategy">Strategy</option>
                    <option value="Finance">Finance</option>
                    <option value="Operations">Operations</option>
                    <option value="Entrepreneurship">Entrepreneurship</option>
                    <option value="General Management">General Management</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-3">
                <button onClick={() => setStep(1)} className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-all">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button onClick={() => {
                  if (!age) { toast.error('Please enter your age'); return }
                  if (!gender) { toast.error('Please select your gender'); return }
                  if (!institution.trim()) { toast.error('Please enter your institution'); return }
                  setStep(3)
                }} className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-all">
                  Continue <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 3: Orientation (Round 0) */}
          {step === 3 && (
            <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              className="space-y-4">
              {/* Market Context Card */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="relative h-32">
                  <img src="/noodles-hero.jpg" alt="Indian instant noodles market" className="absolute inset-0 w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 to-transparent" />
                  <div className="absolute bottom-3 left-5">
                    <h2 className="text-lg font-display font-bold text-white">Your Market: Indian Instant Noodles</h2>
                    <p className="text-xs text-white/70">A Rs 15,000 Cr category with 5 active segments</p>
                  </div>
                </div>
                <div className="p-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                    <div className="bg-slate-50 rounded-lg p-3">
                      <div className="text-xs font-bold text-slate-400 uppercase mb-1">Your Role</div>
                      <div className="text-sm font-semibold text-slate-900">{selectedRoleData?.label || 'Not selected'}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{selectedRoleData?.challenge}</div>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-3">
                      <div className="text-xs font-bold text-slate-400 uppercase mb-1">Key Competitors</div>
                      <div className="space-y-1">
                        <div className="text-xs text-slate-700"><span className="font-semibold text-red-600">NoodleKing</span> - Legacy leader, 30% share</div>
                        <div className="text-xs text-slate-700"><span className="font-semibold text-amber-600">ZapBites</span> - Youth challenger, 15% share</div>
                        <div className="text-xs text-slate-700"><span className="font-semibold text-green-600">DeshiMeal</span> - Budget player, 12% share</div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                    <h3 className="text-xs font-bold text-blue-800 mb-2 flex items-center gap-1.5"><BarChart3 className="w-3.5 h-3.5" /> 5 Customer Segments You Will Serve</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {[
                        { name: 'Budget Families', trait: 'Price first' },
                        { name: 'Urban Students', trait: 'Convenience driven' },
                        { name: 'Health Seekers', trait: 'Premium, ingredients' },
                        { name: 'Rural Loyalists', trait: 'Trust, word-of-mouth' },
                        { name: 'Young Professionals', trait: 'Brand conscious' },
                      ].map((seg, i) => (
                        <div key={i} className="text-xs">
                          <span className="font-semibold text-slate-800">{seg.name}</span>
                          <span className="text-slate-400 ml-1">{seg.trait}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Pen and Paper Tip */}
              <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-4 shadow-sm flex items-start gap-3">
                <span className="text-2xl flex-shrink-0">{'\u270F\uFE0F'}</span>
                <div>
                  <div className="text-sm font-bold text-amber-900">Grab a Pen and Paper</div>
                  <div className="text-xs text-amber-700 leading-relaxed">We recommend keeping a pen and paper nearby. Jot down your strategy, key numbers, and reasoning as you play. It will help during reflections and make the learning deeper.</div>
                </div>
              </div>

              {/* How It Works Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <h3 className="text-base font-display font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-600" /> How the Simulation Works
                </h3>
                <div className="space-y-3">
                  {[
                    { num: '1', title: 'Market Briefing', desc: 'Read what happened in the market. Competitor moves, trends, economic shifts.' },
                    { num: '2', title: 'Dashboard', desc: 'See your brand metrics: revenue, share, equity, awareness. Compare to last round.' },
                    { num: '3', title: 'Decisions', desc: 'First, declare your strategic intent. Then allocate resources across Marketing, Distribution, Product, Pricing Tactics, and Research. Finally, fine-tune tactical sliders within each area. Resources are limited -- every point to one area is a point taken from another.' },
                    { num: '4', title: 'Reflection', desc: 'Briefly explain your reasoning. What were you trying to achieve?' },
                    { num: '5', title: 'AI Debrief', desc: 'Get personalized analysis of what worked, what did not, and why.' },
                  ].map((s) => (
                    <div key={s.num} className="flex items-start gap-3">
                      <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-bold text-blue-700">{s.num}</span>
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-800">{s.title}</div>
                        <div className="text-xs text-slate-500">{s.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Decision Slider Explanations */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <h3 className="text-base font-display font-bold text-slate-900 mb-2 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-indigo-600" /> Your 6 Decision Areas (Slider Guide)
                </h3>
                <p className="text-xs text-slate-500 mb-3">In each round, you will set sliders from 0 to 100 across these 6 areas. Here is what each controls:</p>
                <div className="space-y-3">
                  {[
                    { title: 'Pricing', icon: '\uD83D\uDCB0', desc: 'Set the retail price of your noodle packet (0 = cheapest at ~Rs 5, 100 = premium at ~Rs 50+). Also control discounts and promotions.', tradeoff: 'High price = more per unit, less volume. Discounts boost sales but erode brand.' },
                    { title: 'Marketing', icon: '\uD83D\uDCE2', desc: 'Allocate marketing budget across digital ads, influencer partnerships, retailer promotions, and product sampling.', tradeoff: 'Different channels reach different audiences. Digital = urban youth. Sampling = trial generation.' },
                    { title: 'Distribution', icon: '\uD83D\uDE9A', desc: 'Choose where your product is available: urban retail, rural shops, e-commerce, quick commerce (Blinkit/Zepto).', tradeoff: 'Urban is fast, rural is sticky. More channels = more reach but higher cost.' },
                    { title: 'Product', icon: '\uD83D\uDCE6', desc: 'Invest in ingredient quality, packaging design, innovation (new formats), and flavor variety.', tradeoff: 'Quality drives retention. Innovation is risky but exciting. More flavors = more complexity.' },
                    { title: 'Positioning', icon: '\uD83C\uDFAF', desc: 'Choose what your brand stands for: Affordable, Healthy, Trusted, Trendy, or Premium. You can pick a primary + secondary.', tradeoff: 'Consistency builds credibility. Changing every round confuses consumers.' },
                    { title: 'Research', icon: '\uD83D\uDD0D', desc: 'Invest in consumer surveys, focus groups, and market trend reports to reduce uncertainty.', tradeoff: 'Costs money now but improves decision quality for future rounds.' },
                  ].map((area, i) => (
                    <div key={i} className="flex items-start gap-3 bg-slate-50 rounded-lg p-3">
                      <span className="text-xl flex-shrink-0">{area.icon}</span>
                      <div>
                        <div className="text-sm font-bold text-slate-800">{area.title}</div>
                        <div className="text-xs text-slate-600 leading-relaxed">{area.desc}</div>
                        <div className="text-xs text-amber-600 mt-0.5">{area.tradeoff}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Success Criteria Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <h3 className="text-base font-display font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <Target className="w-4 h-4 text-green-600" /> What Success Looks Like
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                    <div className="text-xs font-bold text-green-800 mb-1">Good Strategists</div>
                    <ul className="space-y-1">
                      <li className="text-xs text-green-700">Build consistent positioning over rounds</li>
                      <li className="text-xs text-green-700">Balance growth with profitability</li>
                      <li className="text-xs text-green-700">Adapt to market shifts without panicking</li>
                      <li className="text-xs text-green-700">Understand tradeoffs before deciding</li>
                    </ul>
                  </div>
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                    <div className="text-xs font-bold text-red-800 mb-1">Common Mistakes</div>
                    <ul className="space-y-1">
                      <li className="text-xs text-red-700">Changing positioning every round</li>
                      <li className="text-xs text-red-700">Ignoring competitor moves</li>
                      <li className="text-xs text-red-700">Over-investing in one area, starving others</li>
                      <li className="text-xs text-red-700">Chasing short-term revenue over brand equity</li>
                    </ul>
                  </div>
                </div>
                <div className="mt-3 bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <p className="text-xs text-amber-800"><strong>Key principle:</strong> Every decision creates consequences that ripple through future rounds. There is no "undo" button. Strategy is about sequences, not single moves.</p>
                </div>
              </div>

              {/* Budget Explainer */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <h3 className="text-base font-display font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-emerald-600" /> Strategic Resource Allocation
                </h3>
                <div className="space-y-3 text-sm text-slate-700">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                    <p className="text-xs"><strong>Each round, you receive a resource pool</strong> (70-100 points depending on your role) and must distribute it across 5 areas: Marketing, Distribution, Product, Pricing Tactics, and Research. The total must equal your pool exactly -- every point to one area is a point taken from another.</p>
                  </div>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-xs"><strong>Allocation drives capacity.</strong> Your allocation determines how much you can invest in each area's tactical sliders. Higher allocation means more room for big moves in that area. Zero allocation means that area goes dormant for the round.</p>
                  </div>
                  <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                    <p className="text-xs"><strong>Your role shapes your constraints.</strong> Startups have fewer total resources. Market leaders must maintain minimum commitments across all areas. Declining brands must designate a strategic priority. The constraints force different kinds of strategic thinking.</p>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <button onClick={() => setStep(2)} className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-all">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button onClick={() => setStep(4)} className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-all">
                  I Understand, Continue <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 4: Consent & Mode */}
          {step === 4 && (
            <motion.div key="step4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm">
              <h2 className="text-2xl font-display font-bold text-slate-900 mb-2">Final Step: Consent & Mode</h2>
              <p className="text-sm text-slate-500 mb-6">Before we begin, please review and accept our research consent.</p>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-5 mb-6">
                <h3 className="text-sm font-semibold text-slate-900 mb-2 flex items-center gap-1.5"><Shield className="w-4 h-4 text-blue-600" /> Research Participation Consent</h3>
                <p className="text-xs text-slate-600 leading-relaxed mb-3">
                  This simulation is part of an academic research project studying strategic decision-making. Your participation is voluntary. We collect anonymized data on decisions, timing, and reflections to understand how people learn marketing strategy.
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Your email is used only for authentication and result delivery. All research data will be anonymized. You can withdraw at any time.
                </p>
              </div>

              <div className="mb-6">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={consentGiven} onChange={(e) => setConsentGiven(e.target.checked)}
                    className="mt-1 w-4 h-4 text-blue-600 focus:ring-blue-500 border-slate-300 rounded" />
                  <span className="text-sm text-slate-700">
                    I consent to participate and understand that my data will be used for academic purposes only.
                  </span>
                </label>
              </div>

              <div className="mb-8">
                <label className="block text-sm font-medium text-slate-700 mb-2">Simulation Mode</label>
                <div className="space-y-2">
                  <label className={`flex items-start gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                    simulationMode === 'learning' ? 'border-green-400 bg-green-50' : 'border-slate-200 hover:border-blue-300'
                  }`}>
                    <input type="radio" name="mode" value="learning" checked={simulationMode === 'learning'}
                      onChange={(e) => setSimulationMode(e.target.value)} className="mt-0.5 w-4 h-4 text-blue-600 focus:ring-blue-500" />
                    <div>
                      <div className="text-sm font-semibold text-slate-900">Learning Mode <span className="text-xs font-normal text-green-600 ml-1">Recommended</span></div>
                      <div className="text-xs text-slate-500">Explore and experiment freely. You can pause and come back anytime. Great for first-timers.</div>
                    </div>
                  </label>
                  <label className={`flex items-start gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                    simulationMode === 'research' ? 'border-blue-400 bg-blue-50' : 'border-slate-200 hover:border-blue-300'
                  }`}>
                    <input type="radio" name="mode" value="research" checked={simulationMode === 'research'}
                      onChange={(e) => setSimulationMode(e.target.value)} className="mt-0.5 w-4 h-4 text-blue-600 focus:ring-blue-500" />
                    <div>
                      <div className="text-sm font-semibold text-slate-900">Research Mode <span className="text-xs font-normal text-blue-600 ml-1">For experienced participants</span></div>
                      <div className="text-xs text-slate-500">One official attempt. Timed. Data used for academic research. Cannot go back or restart once begun.</div>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex gap-3">
                <button onClick={() => setStep(3)} className="flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-all">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button onClick={handleComplete} disabled={!consentGiven || loading}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                  {loading ? 'Creating...' : 'Start Simulation'} <Rocket className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
