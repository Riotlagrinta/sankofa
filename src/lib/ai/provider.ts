import { getEnv, getRuntimeCapabilities } from "@/lib/env";
import type {
  ActorContext,
  AIAnswerResponse,
  AICaptureDraft,
  Community,
  Convention,
  EventItem,
  EventReport,
  GroundedSource,
  ImpactSummaryData,
} from "@/types/domain";

export interface AIContextBundle {
  actorRole: ActorContext["role"];
  canReadConfidential: boolean;
  communities: Community[];
  events: EventItem[];
  reports: EventReport[];
  conventions: Convention[];
  impact: ImpactSummaryData;
  allowedSources: Map<string, GroundedSource>;
}

export interface AIAskInput {
  question: string;
  context: AIContextBundle;
}

export interface AICaptureInput {
  event: EventItem;
  communityName: string;
  sanitizedNotes: string;
  sourceType: "text" | "voice" | "photo";
}

export interface AIImpactSummaryInput {
  periodLabel: string;
  impact: ImpactSummaryData;
}

export interface AIConventionExtractInput {
  rawText: string;
}

export interface AIConventionExtractResult {
  title?: string;
  startsAt?: string;
  expiresAt?: string;
  parties: string[];
  commitments: string[];
  confidenceNote: string;
}

export type AIAnswerWithoutLog = Omit<AIAnswerResponse, "logId">;

export interface AIProvider {
  readonly name: "groq" | "claude" | "fallback";
  readonly modelName: string;
  ask(input: AIAskInput): Promise<AIAnswerWithoutLog>;
  capture(input: AICaptureInput): Promise<AICaptureDraft>;
  impactSummary(input: AIImpactSummaryInput): Promise<{ summary: string; model: string }>;
  extractConvention(input: AIConventionExtractInput): Promise<AIConventionExtractResult>;
  transcribeAudio?(file: File): Promise<{ text: string; model: string }>;
  extractNotesFromImage?(base64DataUrl: string, eventTitle: string): Promise<{ text: string; model: string }>;
}

import { FallbackAIProvider } from "./fallback-provider";
import { GroqAIProvider } from "./groq-provider";
import { ClaudeAIProvider } from "./claude-provider";

export function getAIProvider(): AIProvider {
  const caps = getRuntimeCapabilities();
  const env = getEnv();

  if (caps.aiProvider === "groq" && env.GROQ_API_KEY) {
    return new GroqAIProvider(env.GROQ_API_KEY, env.GROQ_MODEL, env.GROQ_WHISPER_MODEL);
  }
  if (caps.aiProvider === "anthropic" && env.ANTHROPIC_API_KEY) {
    return new ClaudeAIProvider(env.ANTHROPIC_API_KEY, env.ANTHROPIC_MODEL);
  }
  return new FallbackAIProvider();
}
