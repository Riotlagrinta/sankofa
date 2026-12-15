import { z } from "zod";
import { IdSchema, IsoDateSchema, OptionalTrimmedString } from "./common";

export const ConventionOverrideSchema = z.enum(["negotiating", "archived"]).nullable();

export const ConventionCreateSchema = z
  .object({
    communityId: IdSchema,
    title: z.string().trim().min(3, "Titre de convention requis.").max(180),
    startsAt: IsoDateSchema,
    expiresAt: IsoDateSchema,
    statusOverride: ConventionOverrideSchema.optional().default(null),
    alertDays: z
      .array(z.coerce.number().int().min(1).max(365))
      .min(1)
      .max(6)
      .default([90, 60, 30]),
    documentPath: OptionalTrimmedString(300),
    renewalNotes: z.string().trim().max(2000).default(""),
    parentConventionId: IdSchema.nullable().optional(),
  })
  .refine((data) => data.expiresAt >= data.startsAt, {
    message: "La date d'expiration doit être postérieure ou égale à la date de début.",
    path: ["expiresAt"],
  });

export const ConventionUpdateSchema = z
  .object({
    title: z.string().trim().min(3).max(180).optional(),
    startsAt: IsoDateSchema.optional(),
    expiresAt: IsoDateSchema.optional(),
    statusOverride: ConventionOverrideSchema.optional(),
    alertDays: z.array(z.coerce.number().int().min(1).max(365)).min(1).max(6).optional(),
    documentPath: OptionalTrimmedString(300),
    renewalNotes: z.string().trim().max(2000).optional(),
    reminderSentAt: z.iso.datetime({ offset: true }).nullable().optional(),
  })
  .refine(
    (data) => !data.startsAt || !data.expiresAt || data.expiresAt >= data.startsAt,
    {
      message: "La date d'expiration doit être postérieure ou égale à la date de début.",
      path: ["expiresAt"],
    },
  );

export const ConventionRemindSchema = z.object({
  customMessage: z.string().trim().max(2000).optional(),
});

export const ConventionExtractSchema = z.object({
  rawText: z.string().trim().min(20).max(15000),
});
