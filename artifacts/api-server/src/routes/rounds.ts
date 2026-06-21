import { Router } from "express";
import { db } from "../lib/db";
import { roundsTable, participantsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";

const router = Router();

router.post("/rounds/update-phase", async (req, res) => {
  try {
    const { participantId, roundNumber, phase, duration, data } = req.body;

    if (!participantId || !roundNumber || !phase) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const existing = await db.select().from(roundsTable)
      .where(and(
        eq(roundsTable.participantId, participantId),
        eq(roundsTable.roundNumber, roundNumber)
      )).limit(1);

    let round = existing[0];

    if (!round) {
      const [created] = await db.insert(roundsTable).values({ participantId, roundNumber }).returning();
      round = created;
    }

    const updateData: any = { updatedAt: new Date() };

    if (phase === "briefing") {
      updateData.briefingCompletedAt = new Date();
      updateData.briefingDuration = duration;
      if (!round.briefingStartedAt) {
        updateData.briefingStartedAt = new Date(Date.now() - (duration || 0) * 1000);
      }
    } else if (phase === "decision") {
      updateData.decisionSubmittedAt = new Date();
      updateData.decisionDuration = duration;
      updateData.decisions = data;
      if (!round.decisionStartedAt) {
        updateData.decisionStartedAt = new Date(Date.now() - (duration || 0) * 1000);
      }
      await db.update(participantsTable)
        .set({ currentRound: roundNumber, updatedAt: new Date() })
        .where(eq(participantsTable.id, participantId));
    } else if (phase === "reflection") {
      updateData.reflectionSubmittedAt = new Date();
      updateData.reflectionDuration = duration;
      updateData.reflectionText = data;
      if (!round.reflectionStartedAt) {
        updateData.reflectionStartedAt = new Date(Date.now() - (duration || 0) * 1000);
      }
    } else if (phase === "debrief_viewed") {
      updateData.aiDebriefViewedAt = new Date();
    }

    const [updatedRound] = await db.update(roundsTable)
      .set(updateData)
      .where(eq(roundsTable.id, round.id))
      .returning();

    return res.json({ success: true, round: updatedRound });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message ?? "Server error" });
  }
});

export default router;
