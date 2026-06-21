---
name: Stage 6.1 engine patterns
description: Key architectural decisions from the Market Realism Completion Pass for the SCL simulation engine
---

## Rule: priorSegMomentum must be declared BEFORE getSegmentPositions()
The third param of `getSegmentPositions(round, mods?, priorMomentum?)` drives perceptual drift.
Declaring it after breaks the momentum-responsive drift feature.

**Why:** Segment positions should reflect evolving consumer perception shaped by prior momentum, not just the raw round number.

**How to apply:** In `calculateRoundOutcome()`, always declare `priorSegMomentum` from `prev?.segmentMomentum` before calling `getSegmentPositions()`.

## Rule: Sentiment memory uses 50/50 EWMA in the engine, 60/40 in research products
- Engine (`simulation-engine.ts`): `smoothed = raw * 0.5 + prior * 0.5`
- Research product (`research-products.ts` generateSocialListening): `posBase = raw * 0.6 + prior * 0.4`

**Why:** Engine needs a tighter EWMA for storage accuracy; research product blends more loosely to give designers room to layer category momentum on top before clamping.

## Rule: Feedback key tracking enables repetition prevention across rounds
`computeFeedbackKeys()` in simulation-engine.ts returns category tags for the current round. These are stored as `recentFeedbackKeys` in outcomes and passed as `priorFeedbackKeys` to `generateFeedback()` next round.

**Why:** Without this, the same voice archetype can fire every round for identical decisions, which players notice and find unrealistic.

## Rule: deriveEmergingSignal() takes 3 params: round, segMomentum, priorSentiment?
The third param (optional) enables multi-round theme continuity signals. When `themeRoundsActive >= 2`, the function returns a "deepening" variant rather than a "discovery" variant.

**Why:** First-time signals and sustained-trend signals need different language to feel authentic.

## Test runner
`/home/runner/workspace/artifacts/scl/node_modules/.bin/tsx --test src/simulation.test.ts`
Run from `lib/scl-engine` directory. 27 tests as of Stage 6.1.

## Stage 7-12 readiness assessment
The engine is ready for:
- Crisis events (inject into `prev` outcomes or as `categoryEvent` override)
- Endgame scoring (sentimentMemory + segmentOwnership provide multi-round signal)
- Narrative arc detection (themeRoundsActive tracks persistence; use for debrief)
- Advanced research (ownership context + continuity signals are already threaded through)

Gaps to address in Stage 7+:
- No explicit "crisis state" field in SimulationOutcome yet
- No endgame/debrief scoring function
- research-products.ts types (`ConsumerPulseData.ownershipSignals`, `SegmentDeepDiveData.ownershipContext`) need to be surfaced in the frontend UI
