import { Router } from "express";
import { db } from "../lib/db";
import { participantsTable, roundsTable } from "@workspace/db/schema";
import { eq, asc } from "drizzle-orm";
import { calculateRoundOutcome, hasValidDecisions } from "@workspace/scl-engine";
import { extractDecisionInput, extractResearchOrders } from "@workspace/scl-engine";
import { generatePurchasedReports } from "@workspace/scl-engine";

const router = Router();

router.post("/participants/create", async (req, res) => {
  try {
    const {
      email, age, gender, institution, mbaStage, workExperience,
      specializationInterest, startingRole, simulationMode, consentGiven,
    } = req.body;

    if (!email || typeof email !== "string") {
      return res.status(400).json({ error: "Email is required" });
    }
    if (!startingRole) {
      return res.status(400).json({ error: "Starting role is required" });
    }
    if (!consentGiven) {
      return res.status(400).json({ error: "Consent is required" });
    }

    const trimmedEmail = email.trim().toLowerCase();

    const existing = await db.select().from(participantsTable).where(eq(participantsTable.email, trimmedEmail)).limit(1);
    if (existing[0]) {
      return res.json({ id: existing[0].id, email: existing[0].email });
    }

    const conditions = ["control", "framework", "case", "narrative"];
    const experimentalCondition = simulationMode === "research"
      ? conditions[Math.floor(Math.random() * conditions.length)]
      : "control";

    const [participant] = await db.insert(participantsTable).values({
      email: trimmedEmail,
      age: age ? parseInt(age) : null,
      gender: gender || null,
      institution: institution || null,
      mbaStage: mbaStage || null,
      workExperience: workExperience ? parseInt(workExperience) : null,
      specializationInterest: specializationInterest || null,
      startingRole,
      experimentalCondition,
      simulationMode: simulationMode || "learning",
      consentGiven: true,
      consentTimestamp: new Date(),
    }).returning();

    return res.json({ id: participant.id, email: participant.email });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message ?? "Server error" });
  }
});

router.get("/participants/:id/results", async (req, res) => {
  try {
    const { id } = req.params;

    const participants = await db.select().from(participantsTable).where(eq(participantsTable.id, id)).limit(1);
    const participant = participants[0];
    if (!participant) {
      return res.status(404).json({ error: "Not found" });
    }

    const rounds = await db.select().from(roundsTable)
      .where(eq(roundsTable.participantId, id))
      .orderBy(asc(roundsTable.roundNumber));

    const allOutcomes: any[] = [];
    for (let i = 0; i < rounds.length; i++) {
      const round = rounds[i];
      const decisionInput = extractDecisionInput(round.decisions);
      if (decisionInput) {
        const prevRounds = allOutcomes.map((o, j) => ({
          decisions: extractDecisionInput(rounds[j]?.decisions) as any,
          outcomes: o,
        }));
        const outcomes = calculateRoundOutcome(
          decisionInput as any,
          participant.startingRole || "startup",
          round.roundNumber,
          prevRounds
        );

        const researchOrders = extractResearchOrders(round.decisions);
        if (researchOrders.length > 0) {
          const priorRoundsForReports = prevRounds.map((pr, pi) => ({
            outcomes: pr.outcomes,
            decisions: pr.decisions,
            researchOrders: extractResearchOrders(rounds[pi]?.decisions),
          }));
          const purchasedReports = generatePurchasedReports(
            researchOrders,
            outcomes,
            decisionInput as any,
            round.roundNumber,
            participant.startingRole || "startup",
            priorRoundsForReports
          );
          (outcomes as any).purchasedReports = purchasedReports;
        }

        allOutcomes.push(outcomes);
      } else {
        allOutcomes.push(round.outcomes);
      }
    }

    const finalOutcomes = allOutcomes[allOutcomes.length - 1] || null;

    return res.json({
      email: participant.email,
      startingRole: participant.startingRole,
      finalOutcomes,
      rounds: rounds.map((r, i) => ({
        roundNumber: r.roundNumber,
        decisions: r.decisions,
        outcomes: allOutcomes[i] || r.outcomes,
        reflectionText: r.reflectionText,
        aiDebriefText: r.aiDebriefText,
      })),
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message ?? "Server error" });
  }
});

router.get("/participants/:id/progress", async (req, res) => {
  try {
    const { id } = req.params;
    const participants = await db.select().from(participantsTable).where(eq(participantsTable.id, id)).limit(1);
    const participant = participants[0];
    if (!participant) {
      return res.status(404).json({ error: "Not found" });
    }
    const rounds = await db.select().from(roundsTable)
      .where(eq(roundsTable.participantId, id))
      .orderBy(asc(roundsTable.roundNumber));

    // lastDecisions: the most recent round's stored decision blob
    const lastRound = rounds.length > 0 ? rounds[rounds.length - 1] : null;

    return res.json({
      id: participant.id,
      email: participant.email,
      startingRole: participant.startingRole,
      simulationMode: participant.simulationMode,
      currentRound: participant.currentRound,
      completedAt: participant.completedAt,
      experimentalCondition: participant.experimentalCondition,
      lastDecisions: lastRound?.decisions ?? null,
      rounds: rounds.map(r => ({
        roundNumber: r.roundNumber,
        decisions: r.decisions,
        outcomes: r.outcomes,
        briefingCompletedAt: r.briefingCompletedAt,
        decisionSubmittedAt: r.decisionSubmittedAt,
        reflectionSubmittedAt: r.reflectionSubmittedAt,
      })),
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message ?? "Server error" });
  }
});

router.get("/participants/:id/outcomes", async (req, res) => {
  try {
    const { id } = req.params;
    const roundNum = parseInt(req.query["round"] as string);
    if (!roundNum) return res.status(400).json({ error: "round query param required" });

    const participants = await db.select().from(participantsTable).where(eq(participantsTable.id, id)).limit(1);
    const participant = participants[0];
    if (!participant) return res.status(404).json({ error: "Not found" });

    const rounds = await db.select().from(roundsTable)
      .where(eq(roundsTable.participantId, id))
      .orderBy(asc(roundsTable.roundNumber));

    const allOutcomes: any[] = [];
    for (let i = 0; i < rounds.length; i++) {
      const round = rounds[i];
      const decisionInput = extractDecisionInput(round.decisions);
      if (decisionInput) {
        const prevRounds = allOutcomes.map((o, j) => ({
          decisions: extractDecisionInput(rounds[j]?.decisions) as any,
          outcomes: o,
        }));
        const outcomes = calculateRoundOutcome(
          decisionInput as any,
          participant.startingRole || "startup",
          round.roundNumber,
          prevRounds
        );
        const researchOrders = extractResearchOrders(round.decisions);
        if (researchOrders.length > 0) {
          const purchasedReports = generatePurchasedReports(
            researchOrders,
            outcomes,
            decisionInput as any,
            round.roundNumber,
            participant.startingRole || "startup",
            prevRounds.map((pr, pi) => ({
              outcomes: pr.outcomes,
              decisions: pr.decisions,
              researchOrders: extractResearchOrders(rounds[pi]?.decisions),
            }))
          );
          (outcomes as any).purchasedReports = purchasedReports;
        }
        allOutcomes.push(outcomes);
      } else {
        allOutcomes.push(round.outcomes);
      }
    }

    const roundIndex = rounds.findIndex(r => r.roundNumber === roundNum);
    const outcomes = roundIndex >= 0 ? allOutcomes[roundIndex] : null;
    const previousOutcomes = roundIndex > 0 ? allOutcomes[roundIndex - 1] : null;
    const round = rounds[roundIndex];

    return res.json({
      roundNumber: roundNum,
      outcomes,                         // canonical field
      decisions: round?.decisions || null,
      aiDebriefText: round?.aiDebriefText || null,
      // Frontend contract fields (Dashboard, DecisionsMaker)
      currentOutcomes: outcomes,
      previousOutcomes,
      allOutcomes: allOutcomes.slice(0, roundIndex + 1),
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message ?? "Server error" });
  }
});

router.post("/participants/:id/timing", async (req, res) => {
  try {
    const { id } = req.params;
    const { roundNumber, phase, duration } = req.body;
    if (!roundNumber || !phase) return res.status(400).json({ error: "Missing fields" });

    const existing = await db.select().from(roundsTable)
      .where(eq(roundsTable.participantId, id))
      .limit(1);

    if (!existing[0]) {
      await db.insert(roundsTable).values({ participantId: id, roundNumber }).returning();
    }

    const updateData: any = { updatedAt: new Date() };
    if (phase === "briefing_start") updateData.briefingStartedAt = new Date();
    else if (phase === "decision_start") updateData.decisionStartedAt = new Date();
    else if (phase === "reflection_start") updateData.reflectionStartedAt = new Date();
    else if (duration !== undefined) {
      if (phase === "briefing") updateData.briefingDuration = duration;
      else if (phase === "decision") updateData.decisionDuration = duration;
      else if (phase === "reflection") updateData.reflectionDuration = duration;
    }

    await db.update(roundsTable)
      .set(updateData)
      .where(eq(roundsTable.participantId, id));

    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message ?? "Server error" });
  }
});

export default router;
