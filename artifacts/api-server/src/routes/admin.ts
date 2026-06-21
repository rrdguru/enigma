import { Router } from "express";
import { db } from "../lib/db";
import { participantsTable, roundsTable, interventionViewsTable } from "@workspace/db/schema";
import { eq, asc, desc } from "drizzle-orm";
import { requireAdmin } from "../middlewares/admin-auth";

const router = Router();

router.get("/admin/participants", requireAdmin, async (_req, res) => {
  try {
    const participants = await db.select({
      id: participantsTable.id,
      email: participantsTable.email,
      age: participantsTable.age,
      gender: participantsTable.gender,
      institution: participantsTable.institution,
      mbaStage: participantsTable.mbaStage,
      workExperience: participantsTable.workExperience,
      specializationInterest: participantsTable.specializationInterest,
      startingRole: participantsTable.startingRole,
      experimentalCondition: participantsTable.experimentalCondition,
      simulationMode: participantsTable.simulationMode,
      currentRound: participantsTable.currentRound,
      completedAt: participantsTable.completedAt,
      consentGiven: participantsTable.consentGiven,
      createdAt: participantsTable.createdAt,
    }).from(participantsTable).orderBy(desc(participantsTable.createdAt));

    return res.json(participants);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

router.post("/admin/reset", requireAdmin, async (_req, res) => {
  try {
    await db.delete(interventionViewsTable);
    await db.delete(roundsTable);
    await db.delete(participantsTable);
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

router.get("/admin/export-research", requireAdmin, async (_req, res) => {
  try {
    const participants = await db.select().from(participantsTable).orderBy(desc(participantsTable.createdAt));
    const exportData: any[] = [];

    for (const p of participants) {
      const rounds = await db.select().from(roundsTable).where(eq(roundsTable.participantId, p.id)).orderBy(asc(roundsTable.roundNumber));
      const interventions = await db.select().from(interventionViewsTable).where(eq(interventionViewsTable.participantId, p.id)).orderBy(asc(interventionViewsTable.viewedAt));

      exportData.push({
        participantId: p.id,
        email: p.email,
        metadata: { age: p.age, gender: p.gender, institution: p.institution, mbaStage: p.mbaStage, workExperience: p.workExperience },
        simulation: {
          startingRole: p.startingRole,
          experimentalCondition: p.experimentalCondition,
          simulationMode: p.simulationMode,
          currentRound: p.currentRound,
          completedAt: p.completedAt,
          consentGiven: p.consentGiven,
          createdAt: p.createdAt,
        },
        rounds: rounds.map(r => ({
          roundNumber: r.roundNumber,
          decisions: r.decisions,
          outcomes: r.outcomes,
          reflectionText: r.reflectionText,
          aiDebriefText: r.aiDebriefText,
          timing: {
            briefingDuration: r.briefingDuration,
            decisionDuration: r.decisionDuration,
            reflectionDuration: r.reflectionDuration,
          },
        })),
        interventions: interventions.map(iv => ({
          roundNumber: iv.roundNumber,
          type: iv.interventionType,
          viewDuration: iv.viewDuration,
          dismissed: iv.dismissed,
        })),
      });
    }

    return res.json({ exportedAt: new Date().toISOString(), totalParticipants: participants.length, participants: exportData });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

router.get("/admin/export-csv", requireAdmin, async (_req, res) => {
  try {
    const participants = await db.select().from(participantsTable).orderBy(desc(participantsTable.createdAt));

    const headers = [
      "participant_id", "email", "age", "gender", "institution", "mba_stage",
      "work_experience", "starting_role", "experimental_condition", "simulation_mode",
      "round_number", "outcome_revenue", "outcome_market_share", "outcome_profitability",
      "outcome_brand_equity", "outcome_awareness", "pricing_level", "positioning",
      "briefing_duration_sec", "decision_duration_sec", "reflection_duration_sec",
      "reflection_text",
    ];

    const rows: string[][] = [headers];

    for (const p of participants) {
      const rounds = await db.select().from(roundsTable).where(eq(roundsTable.participantId, p.id)).orderBy(asc(roundsTable.roundNumber));
      for (const r of rounds) {
        const d = r.decisions as any;
        const o = r.outcomes as any;
        const pos = !d?.positioning ? "" : typeof d.positioning === "string" ? d.positioning : `${d.positioning.primary || ""}${d.positioning.secondary ? "+" + d.positioning.secondary : ""}`;
        rows.push([
          p.id, p.email, String(p.age || ""), p.gender || "", p.institution || "", p.mbaStage || "",
          String(p.workExperience || ""), p.startingRole || "", p.experimentalCondition || "", p.simulationMode,
          String(r.roundNumber), String(o?.revenue || ""), String(o?.marketShare || ""), String(o?.profitability || ""),
          String(o?.brandEquity || ""), String(o?.awareness || ""), String(d?.pricing?.priceLevel || ""), pos,
          String(r.briefingDuration || ""), String(r.decisionDuration || ""), String(r.reflectionDuration || ""),
          `"${(r.reflectionText || "").replace(/"/g, '""')}"`,
        ]);
      }
    }

    const csv = rows.map(r => r.join(",")).join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="scl-research-data-${new Date().toISOString().slice(0, 10)}.csv"`);
    return res.send(csv);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message });
  }
});

export default router;
