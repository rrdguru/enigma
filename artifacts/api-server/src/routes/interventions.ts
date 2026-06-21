import { Router } from "express";
import { db } from "../lib/db";
import { interventionViewsTable } from "@workspace/db/schema";
import { eq, and, desc } from "drizzle-orm";

const router = Router();

router.post("/interventions/log", async (req, res) => {
  try {
    const { participantId, roundNumber, interventionType, interventionContext, interventionContent } = req.body;

    await db.insert(interventionViewsTable).values({
      participantId,
      roundNumber,
      interventionType,
      interventionContext: interventionContext || "",
      interventionContent: interventionContent || "",
    });

    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message ?? "Server error" });
  }
});

router.post("/interventions/dismiss", async (req, res) => {
  try {
    const { participantId, roundNumber, duration } = req.body;

    const views = await db.select().from(interventionViewsTable)
      .where(and(
        eq(interventionViewsTable.participantId, participantId),
        eq(interventionViewsTable.roundNumber, roundNumber)
      ))
      .orderBy(desc(interventionViewsTable.viewedAt))
      .limit(1);

    const view = views[0];
    if (view) {
      await db.update(interventionViewsTable)
        .set({ dismissed: true, viewDuration: duration })
        .where(eq(interventionViewsTable.id, view.id));
    }

    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message ?? "Server error" });
  }
});

export default router;
