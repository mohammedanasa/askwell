// Plan limits: the single source of truth (project.md §5).
import { z } from "zod";

export const PLANS = ["free", "pro"] as const;
export const PlanSchema = z.enum(PLANS);
export type Plan = z.infer<typeof PlanSchema>;

export type PlanLimits = {
  /** Max projects per account. */
  projects: number;
  /** Max accepted chat messages per project per monthly period. */
  messagesPerMonth: number;
  /** Max knowledge sources (files + pasted texts) per project. */
  knowledgeSources: number;
  /** May change the widget config (§6.8). Free gets defaults + badge. */
  customize: boolean;
};

export const PLAN_LIMITS = {
  free: { projects: 1, messagesPerMonth: 100, knowledgeSources: 3, customize: false },
  pro: { projects: 5, messagesPerMonth: 2000, knowledgeSources: 25, customize: true },
} as const satisfies Record<Plan, PlanLimits>;
