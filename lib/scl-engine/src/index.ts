export { calculateRoundOutcome, generateMarketBriefing } from "./simulation-engine";
export { extractDecisionInput, extractStrategicIntent, hasValidDecisions } from "./allocation";
export { extractResearchOrders, generatePurchasedReports } from "./research-products";
export { generateNarrative } from "./ai-provider";
export { adminLogError } from "./admin-log";
export * from "./types";
// Stage 6: Segment ownership and market evolution exports
export type { SegmentOwnershipRecord, ObservableOwnershipSignal } from "./segment-ownership";
export { computeSegmentOwnership, computeDynamicSegmentGrowthModifier, extractObservableOwnershipSignals } from "./segment-ownership";
