import { z } from "zod";
import {
  IdSchema,
  IsoDateSchema,
  OptionalTrimmedString,
  OptionalUrlSchema,
  SlugSchema,
  TogoPhoneSchema,
} from "./common";

export const CommunityDomainSchema = z.enum([
  "ia",
  "web",
  "design",
  "cyber",
  "entre",
  "impact",
]);

export const CommunityStatusSchema = z.enum([
  "conventioned",
  "active",
  "paused",
  "archived",
]);

export const PreferredChannelSchema = z.enum([
  "whatsapp",
  "email",
  "phone",
  "linkedin",
]);

export const CommunityLinksSchema = z
  .object({
    website: OptionalUrlSchema,
    linkedin: OptionalUrlSchema,
    github: OptionalUrlSchema,
    whatsapp: OptionalUrlSchema,
    facebook: OptionalUrlSchema,
  })
  .default({});

export const CommunityCreateSchema = z.object({
  slug: SlugSchema.optional(),
  name: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères.").max(120),
  domain: CommunityDomainSchema,
  domainLabel: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(2000).default(""),
  colorHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Couleur hexadécimale invalide.")
    .optional(),
  status: CommunityStatusSchema.default("active"),
  memberCount: z.coerce.number().int().min(0).max(50000).default(0),
  contactName: OptionalTrimmedString(120),
  contactEmail: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.email("Courriel de contact invalide.").nullable().optional(),
  ),
  contactPhone: TogoPhoneSchema,
  preferredChannel: PreferredChannelSchema.nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  links: CommunityLinksSchema,
  firstContactAt: IsoDateSchema.nullable().optional(),
});

export const CommunityUpdateSchema = CommunityCreateSchema.partial();

export const CommunityFilterSchema = z.object({
  q: z.string().trim().max(120).optional(),
  domain: z.union([CommunityDomainSchema, z.literal("all")]).optional(),
  status: z.union([CommunityStatusSchema, z.literal("all")]).optional(),
});

export const ProposalTypeSchema = z.enum([
  "profile_update",
  "new_event",
  "photo_upload",
]);

export const CommunityProposalCreateSchema = z.object({
  proposalType: ProposalTypeSchema,
  payload: z.record(z.string(), z.unknown()),
});

export const CommunityProposalReviewSchema = z.object({
  proposalId: IdSchema,
  decision: z.enum(["approved", "rejected"]),
});
