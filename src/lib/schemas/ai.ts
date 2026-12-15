import { z } from "zod";
import { IdSchema } from "./common";
import { DetectedMetricsSchema } from "./report";

export const GroundedSourceSchema = z.object({
  id: z.string().trim().min(1),
  entity: z.enum(["community", "event", "report", "convention"]),
  title: z.string().trim().min(1),
  href: z.string().trim().min(1),
  dateLabel: z.string().trim().optional(),
});

export const AIClaimSchema = z.object({
  statement: z.string().trim().min(1),
  sourceIds: z.array(z.string().trim().min(1)),
});

export const ComparisonChartSeriesSchema = z.object({
  label: z.string().trim().min(1),
  value2025: z.number(),
  value2026: z.number(),
});

export const AIAnswerSchema = z.object({
  answer: z.string().trim().min(1),
  grounded: z.boolean(),
  suggestedCreateHref: z.string().trim().optional(),
  claims: z.array(AIClaimSchema),
  sources: z.array(GroundedSourceSchema),
  reliability: z.object({
    sourceCount: z.number().int().min(0),
    freshnessLabel: z.string().trim().min(1),
    provider: z.enum(["groq", "claude", "fallback"]),
  }),
  comparisonChart: z
    .object({
      title: z.string().trim().min(1),
      series: z.array(ComparisonChartSeriesSchema),
    })
    .optional(),
  logId: z.string().trim().min(1),
});

export const AIAskRequestSchema = z.object({
  question: z.string().trim().min(3, "Posez une question d'au moins 3 caractères.").max(500),
});

export const AICaptureRequestSchema = z.object({
  eventId: IdSchema,
  notes: z.string().trim().min(10, "Ajoutez au moins quelques mots de notes.").max(12000),
  sourceType: z.enum(["text", "voice", "photo"]).default("text"),
});

const NullishStringArray = z
  .array(z.string().trim().min(1))
  .nullish()
  .transform((v) => v ?? []);

export const CaptureDraftSchema = z.object({
  summary: z.string().trim().min(10),
  highlights: NullishStringArray,
  difficulties: NullishStringArray,
  recommendations: NullishStringArray,
  lessonsLearned: z
    .string()
    .trim()
    .nullish()
    .transform((v) => v ?? ""),
  nextActions: NullishStringArray,
  detectedMetrics: DetectedMetricsSchema,
  confidenceNote: z
    .string()
    .trim()
    .nullish()
    .transform((v) => (v && v.length > 0 ? v : "Généré par l'IA — à valider.")),
});

export const AIImpactSummaryRequestSchema = z.object({
  periodLabel: z.string().trim().min(2).max(60).default("2025-2026"),
});

export const AIFeedbackRequestSchema = z.object({
  logId: z.string().trim().min(1),
  feedback: z.enum(["helpful", "inaccurate"]),
});
