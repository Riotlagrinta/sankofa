import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

const OptionalNonEmptyString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().min(1).optional(),
);

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DEMO_MODE: z.enum(["enabled", "disabled"]).default("enabled"),
  DEMO_AUTH_SECRET: OptionalNonEmptyString,
  NEXT_PUBLIC_SITE_URL: z
    .url()
    .catch("http://localhost:3000")
    .default("http://localhost:3000"),
  CRON_SECRET: OptionalNonEmptyString,

  NEXT_PUBLIC_SUPABASE_URL: OptionalNonEmptyString,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: OptionalNonEmptyString,
  SUPABASE_SERVICE_ROLE_KEY: OptionalNonEmptyString,

  AI_PROVIDER: z.enum(["groq", "anthropic", "fallback"]).default("groq"),
  GROQ_API_KEY: OptionalNonEmptyString,
  GROQ_MODEL: z.string().trim().min(1).default("llama-3.3-70b-versatile"),
  GROQ_WHISPER_MODEL: z.string().trim().min(1).default("whisper-large-v3-turbo"),

  ANTHROPIC_API_KEY: OptionalNonEmptyString,
  ANTHROPIC_MODEL: z.string().trim().min(1).default("claude-sonnet-4-20250514"),

  NOTION_TOKEN: OptionalNonEmptyString,
  NOTION_COMMUNITIES_DB_ID: OptionalNonEmptyString,
  NOTION_EVENTS_DB_ID: OptionalNonEmptyString,
  NOTION_REPORTS_DB_ID: OptionalNonEmptyString,
  NOTION_CONVENTIONS_DB_ID: OptionalNonEmptyString,
  NOTION_WEBHOOK_SECRET: OptionalNonEmptyString,
});

export type AppEnv = z.infer<typeof EnvSchema>;

export interface RuntimeCapabilities {
  dbMode: "supabase" | "local";
  notionMode: "live" | "mirror";
  aiProvider: "groq" | "anthropic" | "fallback";
  demoModeEnabled: boolean;
  hasExplicitAuthSecret: boolean;
}

export function getEnv(): AppEnv {
  const parsed = EnvSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    DEMO_MODE: process.env.DEMO_MODE,
    DEMO_AUTH_SECRET: process.env.DEMO_AUTH_SECRET,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    CRON_SECRET: process.env.CRON_SECRET,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    AI_PROVIDER: process.env.AI_PROVIDER,
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    GROQ_MODEL: process.env.GROQ_MODEL,
    GROQ_WHISPER_MODEL: process.env.GROQ_WHISPER_MODEL,
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL,
    NOTION_TOKEN: process.env.NOTION_TOKEN,
    NOTION_COMMUNITIES_DB_ID: process.env.NOTION_COMMUNITIES_DB_ID,
    NOTION_EVENTS_DB_ID: process.env.NOTION_EVENTS_DB_ID,
    NOTION_REPORTS_DB_ID: process.env.NOTION_REPORTS_DB_ID,
    NOTION_CONVENTIONS_DB_ID: process.env.NOTION_CONVENTIONS_DB_ID,
    NOTION_WEBHOOK_SECRET: process.env.NOTION_WEBHOOK_SECRET,
  });

  if (parsed.success) {
    return parsed.data;
  }

  return EnvSchema.parse({});
}

export function getRuntimeCapabilities(): RuntimeCapabilities {
  const env = getEnv();

  const hasSupabaseUrl = Boolean(env.NEXT_PUBLIC_SUPABASE_URL);
  const hasSupabaseAnon = Boolean(env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const hasSupabaseService = Boolean(env.SUPABASE_SERVICE_ROLE_KEY);
  const dbMode: RuntimeCapabilities["dbMode"] =
    hasSupabaseUrl && (hasSupabaseAnon || hasSupabaseService) ? "supabase" : "local";

  const hasNotion = Boolean(
    env.NOTION_TOKEN &&
      env.NOTION_COMMUNITIES_DB_ID &&
      env.NOTION_EVENTS_DB_ID &&
      env.NOTION_REPORTS_DB_ID &&
      env.NOTION_CONVENTIONS_DB_ID,
  );
  const notionMode: RuntimeCapabilities["notionMode"] = hasNotion ? "live" : "mirror";

  let aiProvider: RuntimeCapabilities["aiProvider"] = "fallback";
  if (env.AI_PROVIDER === "fallback") {
    aiProvider = "fallback";
  } else if (env.AI_PROVIDER === "anthropic") {
    if (env.ANTHROPIC_API_KEY) {
      aiProvider = "anthropic";
    } else if (env.GROQ_API_KEY) {
      aiProvider = "groq";
    }
  } else {
    if (env.GROQ_API_KEY) {
      aiProvider = "groq";
    } else if (env.ANTHROPIC_API_KEY) {
      aiProvider = "anthropic";
    }
  }

  return {
    dbMode,
    notionMode,
    aiProvider,
    demoModeEnabled: env.DEMO_MODE !== "disabled",
    hasExplicitAuthSecret: Boolean(env.DEMO_AUTH_SECRET && env.DEMO_AUTH_SECRET.length >= 16),
  };
}

const globalSecretHost = globalThis as typeof globalThis & {
  __sankofaEphemeralAuthSecret?: string;
};

export function getDemoAuthSecret(): string {
  const env = getEnv();
  if (env.DEMO_AUTH_SECRET && env.DEMO_AUTH_SECRET.length >= 16) {
    return env.DEMO_AUTH_SECRET;
  }
  // En production ou lorsque DEMO_MODE=disabled, ne jamais dériver le secret HMAC
  // d'une valeur publique (VERCEL_URL, etc.) : utiliser un secret CSPRNG éphémère.
  if (env.NODE_ENV === "production" || env.DEMO_MODE === "disabled") {
    if (!globalSecretHost.__sankofaEphemeralAuthSecret) {
      globalSecretHost.__sankofaEphemeralAuthSecret = randomBytes(32).toString("hex");
    }
    return globalSecretHost.__sankofaEphemeralAuthSecret;
  }
  const seed = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || "sankofa-ift-lome-local-dev";
  return createHash("sha256").update(`sankofa:${seed}`).digest("hex");
}
