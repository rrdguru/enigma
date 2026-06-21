import { Router } from "express";
import { db } from "../lib/db";
import { roundsTable, participantsTable } from "@workspace/db/schema";
import { eq, and, lte, asc } from "drizzle-orm";
import {
  calculateRoundOutcome,
  generateMarketBriefing,
  extractDecisionInput,
  extractStrategicIntent,
  hasValidDecisions,
  extractResearchOrders,
  generatePurchasedReports,
  generateNarrative,
} from "@workspace/scl-engine";

const router = Router();

router.post("/simulation/debrief", async (req, res) => {
  try {
    const { participantId, roundNumber } = req.body;

    if (!participantId || !roundNumber) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const existingRounds = await db.select().from(roundsTable)
      .where(and(eq(roundsTable.participantId, participantId), eq(roundsTable.roundNumber, roundNumber)))
      .limit(1);
    const existingRound = existingRounds[0];

    const hasBadDebrief = existingRound?.aiDebriefText && (
      existingRound.aiDebriefText.includes("didn't register") ||
      existingRound.aiDebriefText.includes("data error") ||
      existingRound.aiDebriefText.includes("Unable to generate") ||
      existingRound.aiDebriefText.includes("Error generating") ||
      existingRound.aiDebriefText.includes("not configured")
    );
    if (existingRound?.aiDebriefText && !hasBadDebrief) {
      return res.json({ debrief: existingRound.aiDebriefText });
    }

    const participants = await db.select({
      startingRole: participantsTable.startingRole,
      experimentalCondition: participantsTable.experimentalCondition,
    }).from(participantsTable).where(eq(participantsTable.id, participantId)).limit(1);
    const participant = participants[0];

    const rounds = await db.select().from(roundsTable)
      .where(and(eq(roundsTable.participantId, participantId), lte(roundsTable.roundNumber, roundNumber)))
      .orderBy(asc(roundsTable.roundNumber));

    const computedOutcomes: Record<number, any> = {};
    const validRounds = rounds.filter(r => hasValidDecisions(r.decisions));

    for (const r of validRounds) {
      if (r.outcomes && typeof r.outcomes === "object" && Object.keys(r.outcomes as any).length > 0) {
        computedOutcomes[r.roundNumber] = r.outcomes;
        continue;
      }
      const prevRoundsData = Object.entries(computedOutcomes)
        .filter(([rn]) => parseInt(rn) < r.roundNumber)
        .sort(([a], [b]) => parseInt(a) - parseInt(b))
        .map(([rn, o]) => ({
          decisions: extractDecisionInput(validRounds.find(vr => vr.roundNumber === parseInt(rn))?.decisions) as any,
          outcomes: o,
        }));

      const calculated = calculateRoundOutcome(
        extractDecisionInput(r.decisions) as any,
        participant?.startingRole || "startup",
        r.roundNumber,
        prevRoundsData
      );
      const researchOrders = extractResearchOrders(r.decisions);
      if (researchOrders.length > 0) {
        const priorRoundsForReports = Object.entries(computedOutcomes)
          .filter(([rn]) => parseInt(rn) < r.roundNumber)
          .sort(([a], [b]) => parseInt(a) - parseInt(b))
          .map(([rn, o]) => ({
            outcomes: o,
            decisions: extractDecisionInput(validRounds.find(vr => vr.roundNumber === parseInt(rn))?.decisions) as any,
            researchOrders: extractResearchOrders(validRounds.find(vr => vr.roundNumber === parseInt(rn))?.decisions),
          }));
        const purchasedReports = generatePurchasedReports(researchOrders, calculated, extractDecisionInput(r.decisions) as any, r.roundNumber, participant?.startingRole || "startup", priorRoundsForReports);
        (calculated as any).purchasedReports = purchasedReports;
      }
      computedOutcomes[r.roundNumber] = calculated;
      await db.update(roundsTable).set({ outcomes: calculated as any }).where(eq(roundsTable.id, r.id));
    }

    const currentRound = rounds.find(r => r.roundNumber === roundNumber);
    const priorOutcomesArray = Object.entries(computedOutcomes)
      .sort(([a], [b]) => parseInt(a) - parseInt(b))
      .filter(([rn]) => parseInt(rn) < roundNumber)
      .map(([, o]) => o);

    const researchedSegs = new Set<string>();
    for (const o of Object.values(computedOutcomes)) {
      for (const report of ((o as any)?.purchasedReports || [])) {
        if (report.productId === "segment_deep_dive" && report.segmentKey) {
          researchedSegs.add(report.segmentKey);
        }
      }
    }

    const briefing = generateMarketBriefing(roundNumber, priorOutcomesArray, researchedSegs, (participant?.startingRole || "startup") as any);

    const roundSummaries = validRounds.map(r => {
      const d = extractDecisionInput(r.decisions) as any;
      const intent = extractStrategicIntent(r.decisions);
      const o = computedOutcomes[r.roundNumber] || {} as any;
      const intentStr = intent ? `Intent=${intent.primary}${intent.secondary ? "+" + intent.secondary : ""}` : "";
      const posStr = !d?.positioning ? "N/A" : typeof d.positioning === "string" ? d.positioning : `${d.positioning.primary || "N/A"}${d.positioning.secondary ? " + " + d.positioning.secondary : ""}`;
      return `Round ${r.roundNumber}: ${intentStr ? intentStr + ", " : ""}Positioning=${posStr}, Price=${d?.pricing?.priceLevel || "N/A"}, Market Share=${o?.marketShare?.toFixed?.(1) ?? "N/A"}%, Revenue=${o?.revenue?.toFixed?.(0) ?? "N/A"}`;
    }).join("\n");

    const systemPrompt = `You are a sharp, GenZ-friendly marketing strategy mentor for the "Strategic Consequence Lab", an Indian instant noodles FMCG simulation.

CRITICAL FORMATTING RULES:
- NEVER use em dashes. Use commas, colons, or periods instead.
- Write in SHORT, punchy paragraphs. Max 2-3 sentences each.
- Keep it under 350 words total.
- Be direct and educational. Mention specific numbers from their decisions and outcomes.
- NEVER mention "Brand Equity" or "Customer Retention" as named metrics.

OUTPUT FORMAT (use exactly these section headers):
1. What Happened This Round
2. Smart Moves
3. Risk Zones
4. Strategic Concept to Know
5. Watch Out Next Round`;

    const currentOutcomes = computedOutcomes[roundNumber];
    const userPrompt = `Debrief Round ${roundNumber} for this participant.\n\nRole: ${participant?.startingRole || "startup"}\nMarket: ${briefing.headline}\n\nHistory:\n${roundSummaries}\n\nReflection: ${currentRound?.reflectionText || "None"}\nCustomer feedback: ${(currentOutcomes?.customerFeedback?.join("; ")) || "N/A"}\n\nGive a concise, structured debrief. Be specific about their numbers.`;

    const result = await generateNarrative({ type: "debrief", systemPrompt, userPrompt, maxTokens: 800, temperature: 0.7 });

    if (!result.ok || !result.text) {
      return res.json({ debrief: "AI debrief could not be generated right now. Please try again." });
    }

    if (existingRound) {
      await db.update(roundsTable).set({ aiDebriefText: result.text, aiDebriefGenerated: true }).where(eq(roundsTable.id, existingRound.id));
    }

    return res.json({ debrief: result.text });
  } catch (err: any) {
    console.error("Error generating debrief:", err);
    return res.json({ debrief: "Error generating debrief. Please continue to the next round." });
  }
});

export default router;
