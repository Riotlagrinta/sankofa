import { z } from "zod";
import { IdSchema } from "./common";

export const ReportStatusSchema = z.enum(["draft", "validated", "public"]);

export const ReportSourceTypeSchema = z.enum([
  "text",
  "voice",
  "photo",
  "manual",
]);

const OptionalMetricIntSchema = z.preprocess(
  (value) => (value === null || value === "" || value === undefined ? undefined : value),
  z.coerce.number().int().min(0).max(5000).optional(),
);

export const DetectedMetricsSchema = z
  .object({
    registered: OptionalMetricIntSchema,
    actualParticipants: OptionalMetricIntSchema,
    youth1530: OptionalMetricIntSchema,
    womenCount: OptionalMetricIntSchema,
  })
  .default({});

export const ReportUpsertSchema = z.object({
  eventId: IdSchema,
  summary: z.string().trim().min(10, "Le résumé doit contenir au moins 10 caractères.").max(5000),
  highlights: z.array(z.string().trim().min(1).max(400)).max(20).default([]),
  difficulties: z.array(z.string().trim().min(1).max(400)).max(20).default([]),
  recommendations: z.array(z.string().trim().min(1).max(400)).max(20).default([]),
  lessonsLearned: z.string().trim().max(3000).default(""),
  nextActions: z.array(z.string().trim().min(1).max(400)).max(20).default([]),
  detectedMetrics: DetectedMetricsSchema,
  sourceType: ReportSourceTypeSchema.default("manual"),
  aiGenerated: z.boolean().default(false),
  aiModel: z.string().trim().max(120).nullable().optional(),
  status: ReportStatusSchema.optional(),
});

export const ReportValidateSchema = z.object({
  publishPublic: z.boolean().default(false),
  summary: z.string().trim().min(10).max(5000).optional(),
  highlights: z.array(z.string().trim().min(1).max(400)).max(20).optional(),
  difficulties: z.array(z.string().trim().min(1).max(400)).max(20).optional(),
  recommendations: z.array(z.string().trim().min(1).max(400)).max(20).optional(),
  lessonsLearned: z.string().trim().max(3000).optional(),
  nextActions: z.array(z.string().trim().min(1).max(400)).max(20).optional(),
  detectedMetrics: DetectedMetricsSchema.optional(),
});
