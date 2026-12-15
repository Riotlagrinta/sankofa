import { z } from "zod";

export const IdSchema = z.uuid({
  message: "Identifiant UUID invalide.",
});

export const SlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(96)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug invalide (minuscules, chiffres et tirets uniquement).");

export const IsoDateSchema = z.iso.date({
  message: "Date ISO attendue (AAAA-MM-JJ).",
});

export const IsoDateTimeSchema = z.iso.datetime({
  offset: true,
  message: "Horodatage ISO 8601 attendu.",
});

export const OptionalTrimmedString = (maxLength = 500) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().max(maxLength).nullable().optional(),
  );

export const OptionalUrlSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.url("URL invalide.").max(500).optional(),
);

export const TogoPhoneSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const cleaned = value.replace(/[\s.-]/g, "");
    if (cleaned === "") return null;
    if (/^[79]\d{7}$/.test(cleaned)) return `+228${cleaned}`;
    if (/^228[79]\d{7}$/.test(cleaned)) return `+${cleaned}`;
    return cleaned;
  },
  z
    .string()
    .regex(/^\+?[1-9]\d{7,14}$/, "Numéro de téléphone invalide (format +228 XX XX XX XX attendu).")
    .nullable()
    .optional(),
);

export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const ApiErrorCodeSchema = z.enum([
  "UNAUTHORIZED",
  "FORBIDDEN",
  "VALIDATION_ERROR",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
]);

export const ApiErrorSchema = z.object({
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export function formatZodValidationError(error: z.ZodError) {
  return z.flattenError(error);
}
