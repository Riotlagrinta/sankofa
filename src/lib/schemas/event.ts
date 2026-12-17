import { z } from "zod";
import {
  IdSchema,
  IsoDateTimeSchema,
  OptionalTrimmedString,
  OptionalUrlSchema,
  SlugSchema,
} from "./common";

export const EventFormatSchema = z.enum([
  "atelier",
  "hackathon",
  "panel",
  "cine_debat",
  "conference",
  "autre",
]);

export const EventStatusSchema = z.enum(["planned", "completed", "cancelled"]);

export const AgeGroupSchema = z.enum(["under_15", "15_24", "25_30", "over_30"]);

export const GenderSchema = z.enum([
  "female",
  "male",
  "non_binary",
  "prefer_not_to_say",
]);

export const EventCreateSchema = z
  .object({
    slug: SlugSchema.optional(),
    communityId: IdSchema,
    coOrganizerIds: z.array(IdSchema).max(8).default([]),
    title: z.string().trim().min(3, "Titre requis (3 caractères min).").max(160),
    description: z.string().trim().max(4000).default(""),
    eventFormat: EventFormatSchema.default("atelier"),
    eventDate: IsoDateTimeSchema,
    endDate: IsoDateTimeSchema.nullable().optional(),
    locationName: z.string().trim().min(2).max(160),
    neighborhood: z.string().trim().min(2).max(120).default("Centre-ville (IFT)"),
    capacity: z.coerce.number().int().min(1).max(5000).nullable().optional(),
    isPublic: z.boolean().default(true),
    status: EventStatusSchema.default("planned"),
    recurrenceRule: OptionalTrimmedString(160),
    checkinOpen: z.boolean().default(false),
    coverImage: OptionalUrlSchema.nullable().optional(),
    registrationUrl: OptionalUrlSchema.nullable().optional(),
    onlineUrl: OptionalUrlSchema.nullable().optional(),
    expectedParticipants: z.coerce.number().int().min(0).max(5000).default(0),
    actualParticipants: z.coerce.number().int().min(0).max(5000).nullable().optional(),
    youth1530Count: z.coerce.number().int().min(0).max(5000).nullable().optional(),
    womenCount: z.coerce.number().int().min(0).max(5000).nullable().optional(),
    forceRoomConflict: z.boolean().optional(),
    forceOverlap: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.actualParticipants == null ||
      data.youth1530Count == null ||
      data.youth1530Count <= data.actualParticipants,
    {
      message: "Le nombre de jeunes (15-30 ans) ne peut pas dépasser le total des présents.",
      path: ["youth1530Count"],
    },
  )
  .refine(
    (data) =>
      data.actualParticipants == null ||
      data.womenCount == null ||
      data.womenCount <= data.actualParticipants,
    {
      message: "Le nombre de femmes ne peut pas dépasser le total des présents.",
      path: ["womenCount"],
    },
  );

export const EventUpdateSchema = z
  .object({
    communityId: IdSchema.optional(),
    coOrganizerIds: z.array(IdSchema).max(8).optional(),
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().max(4000).optional(),
    eventFormat: EventFormatSchema.optional(),
    eventDate: IsoDateTimeSchema.optional(),
    endDate: IsoDateTimeSchema.nullable().optional(),
    locationName: z.string().trim().min(2).max(160).optional(),
    neighborhood: z.string().trim().min(2).max(120).optional(),
    capacity: z.coerce.number().int().min(1).max(5000).nullable().optional(),
    isPublic: z.boolean().optional(),
    status: EventStatusSchema.optional(),
    recurrenceRule: OptionalTrimmedString(160),
    checkinOpen: z.boolean().optional(),
    coverImage: OptionalUrlSchema.nullable().optional(),
    registrationUrl: OptionalUrlSchema.nullable().optional(),
    onlineUrl: OptionalUrlSchema.nullable().optional(),
    expectedParticipants: z.coerce.number().int().min(0).max(5000).optional(),
    actualParticipants: z.coerce.number().int().min(0).max(5000).nullable().optional(),
    youth1530Count: z.coerce.number().int().min(0).max(5000).nullable().optional(),
    womenCount: z.coerce.number().int().min(0).max(5000).nullable().optional(),
  })
  .refine(
    (data) =>
      data.actualParticipants == null ||
      data.youth1530Count == null ||
      data.youth1530Count <= data.actualParticipants,
    {
      message: "Le nombre de jeunes (15-30 ans) ne peut pas dépasser le total des présents.",
      path: ["youth1530Count"],
    },
  )
  .refine(
    (data) =>
      data.actualParticipants == null ||
      data.womenCount == null ||
      data.womenCount <= data.actualParticipants,
    {
      message: "Le nombre de femmes ne peut pas dépasser le total des présents.",
      path: ["womenCount"],
    },
  );

export const EventFilterSchema = z.object({
  communityId: IdSchema.optional(),
  domain: z.string().trim().max(32).optional(),
  status: z.union([EventStatusSchema, z.literal("all")]).optional(),
  year: z.coerce.number().int().min(2020).max(2035).optional(),
});

export const EventRegistrationCreateSchema = z.object({
  fullName: z.string().trim().min(2, "Nom complet requis.").max(120),
  email: z.email("Adresse courriel invalide."),
  consentAccepted: z.literal(true, {
    error: "Votre consentement explicite est requis pour finaliser l'inscription.",
  }),
  website: z.string().max(0, "Détection anti-robot déclenchée.").optional(),
});

export const CheckinItemSchema = z.object({
  clientCheckinId: z.string().trim().min(8).max(120),
  ageGroup: AgeGroupSchema,
  gender: GenderSchema,
  checkedAt: IsoDateTimeSchema.optional(),
  consentAccepted: z.boolean().optional(),
});

export const CheckinSubmissionSchema = z.union([
  CheckinItemSchema,
  z.object({
    items: z.array(CheckinItemSchema).min(1).max(100),
  }),
]);

export const AnnouncementRequestSchema = z.object({
  tone: z.enum(["institutional", "youth", "enthusiastic"]).default("youth"),
  length: z.enum(["short", "medium", "long"]).default("medium"),
});
