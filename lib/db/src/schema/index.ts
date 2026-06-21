import { pgTable, text, integer, boolean, timestamp, json, real, unique, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  name: text("name"),
  role: text("role").notNull().default("admin"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const participantsTable = pgTable("participants", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: text("email").notNull().unique(),
  age: integer("age"),
  gender: text("gender"),
  institution: text("institution"),
  mbaStage: text("mba_stage"),
  workExperience: integer("work_experience"),
  specializationInterest: text("specialization_interest"),
  startingRole: text("starting_role"),
  experimentalCondition: text("experimental_condition"),
  simulationMode: text("simulation_mode").notNull().default("learning"),
  currentRound: integer("current_round").notNull().default(0),
  completedAt: timestamp("completed_at"),
  consentGiven: boolean("consent_given").notNull().default(false),
  consentTimestamp: timestamp("consent_timestamp"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => [
  index("participants_email_idx").on(t.email),
  index("participants_condition_idx").on(t.experimentalCondition),
  index("participants_mode_idx").on(t.simulationMode),
]);

export const roundsTable = pgTable("rounds", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  participantId: text("participant_id").notNull().references(() => participantsTable.id, { onDelete: "cascade" }),
  roundNumber: integer("round_number").notNull(),
  briefingStartedAt: timestamp("briefing_started_at"),
  briefingCompletedAt: timestamp("briefing_completed_at"),
  briefingDuration: integer("briefing_duration"),
  decisionStartedAt: timestamp("decision_started_at"),
  decisionSubmittedAt: timestamp("decision_submitted_at"),
  decisionDuration: integer("decision_duration"),
  decisions: json("decisions"),
  reflectionStartedAt: timestamp("reflection_started_at"),
  reflectionSubmittedAt: timestamp("reflection_submitted_at"),
  reflectionDuration: integer("reflection_duration"),
  reflectionText: text("reflection_text"),
  outcomes: json("outcomes"),
  decisionTimings: json("decision_timings"),
  customerFeedback: json("customer_feedback"),
  aiDebriefGenerated: boolean("ai_debrief_generated").notNull().default(false),
  aiDebriefText: text("ai_debrief_text"),
  aiDebriefViewedAt: timestamp("ai_debrief_viewed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => [
  unique("rounds_participant_round_unique").on(t.participantId, t.roundNumber),
  index("rounds_participant_idx").on(t.participantId),
  index("rounds_number_idx").on(t.roundNumber),
]);

export const interventionViewsTable = pgTable("intervention_views", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  participantId: text("participant_id").notNull().references(() => participantsTable.id, { onDelete: "cascade" }),
  roundNumber: integer("round_number").notNull(),
  interventionType: text("intervention_type").notNull(),
  interventionContext: text("intervention_context").notNull(),
  interventionContent: text("intervention_content").notNull(),
  viewedAt: timestamp("viewed_at").defaultNow().notNull(),
  viewDuration: integer("view_duration"),
  scrollDepth: real("scroll_depth"),
  dismissed: boolean("dismissed").notNull().default(false),
}, (t) => [
  index("intervention_views_participant_idx").on(t.participantId),
  index("intervention_views_round_idx").on(t.roundNumber),
]);

export const adminLogsTable = pgTable("admin_logs", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  level: text("level").notNull().default("error"),
  category: text("category").notNull(),
  route: text("route"),
  message: text("message").notNull(),
  details: json("details"),
  participantId: text("participant_id"),
  roundNumber: integer("round_number"),
  resolved: boolean("resolved").notNull().default(false),
}, (t) => [
  index("admin_logs_category_idx").on(t.category),
  index("admin_logs_level_idx").on(t.level),
  index("admin_logs_timestamp_idx").on(t.timestamp),
]);

export const insertParticipantSchema = createInsertSchema(participantsTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertRoundSchema = createInsertSchema(roundsTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertInterventionViewSchema = createInsertSchema(interventionViewsTable).omit({ id: true });

export type Participant = typeof participantsTable.$inferSelect;
export type InsertParticipant = z.infer<typeof insertParticipantSchema>;
export type Round = typeof roundsTable.$inferSelect;
export type InsertRound = z.infer<typeof insertRoundSchema>;
export type InterventionView = typeof interventionViewsTable.$inferSelect;
export type User = typeof usersTable.$inferSelect;