"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { m } from "motion/react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FilePlus2,
  RefreshCw,
  Search,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { MonthlyComparisonChart } from "@/components/charts/SvgCharts";
import { useDemo, useToast } from "@/components/providers/AppProviders";
import { fr } from "@/lib/i18n/fr";
import type { AIAnswerResponse } from "@/types/domain";

const SUGGESTED_QUESTIONS = [
  "Quelles conventions expirent ce trimestre ?",
  "Quelle est la part de jeunes et de femmes ?",
  "Compare l'activité de 2025 et 2026",
  "Combien d'ateliers IA cette année ?",
  "Quelles communautés sont inactives ?",
];

const PROVIDER_LABELS: Record<AIAnswerResponse["reliability"]["provider"], string> = {
  groq: "Index documentaire IFT",
  claude: "Index documentaire IFT",
  fallback: "Index local vérifié",
};

function buildMarkdownExport(question: string, result: AIAnswerResponse): string {
  const lines: string[] = [
    `# Mémoire Sankofa — Institut français du Togo`,
    ``,
    `**Question :** ${question.trim() || "Interrogation des archives"}`,
    `**Fiabilité :** ${result.reliability.sourceCount} source(s) · ${result.reliability.freshnessLabel} · Moteur : ${PROVIDER_LABELS[result.reliability.provider]}`,
    ``,
    `## Réponse`,
    ``,
    result.answer,
  ];

  if (result.claims.length > 0) {
    lines.push(``, `## Éléments vérifiés`, ``);
    for (const claim of result.claims) {
      lines.push(`- ${claim.statement}`);
    }
  }

  if (result.sources.length > 0) {
    lines.push(``, `## Sources`, ``);
    for (const src of result.sources) {
      lines.push(
        `- [${src.title}](${src.href})${src.dateLabel ? ` (${src.dateLabel})` : ""}`,
      );
    }
  }

  if (result.comparisonChart && result.comparisonChart.series.length > 0) {
    lines.push(``, `## ${result.comparisonChart.title}`, ``, `| Période | 2025 | 2026 |`, `| --- | ---: | ---: |`);
    for (const point of result.comparisonChart.series) {
      lines.push(`| ${point.label} | ${point.value2025} | ${point.value2026} |`);
    }
  }

  return lines.join("\n");
}

export function MemorySearchDialogSlot() {
  const { searchOpen, closeSearch } = useDemo();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [lastAskedQuery, setLastAskedQuery] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<AIAnswerResponse | null>(null);
  const [feedbackState, setFeedbackState] = useState<"helpful" | "inaccurate" | null>(null);
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);

  useEffect(() => {
    if (searchOpen) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 30);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [searchOpen]);

  const askArchives = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (trimmed.length < 3) {
      setStatus("error");
      setErrorMessage("Saisissez au moins 3 caractères pour interroger les archives.");
      return;
    }

    setStatus("loading");
    setErrorMessage(null);
    setLastAskedQuery(trimmed);
    setFeedbackState(null);
    setCopiedMd(false);

    try {
      const response = await fetch("/api/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });

      if (!response.ok) {
        const errBody = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setStatus("error");
        setErrorMessage(
          errBody?.error?.message ??
            "Impossible d'interroger les archives pour le moment.",
        );
        return;
      }

      const data = (await response.json()) as AIAnswerResponse;
      setResult(data);
      setStatus("success");
    } catch {
      setStatus("error");
      setErrorMessage("Connexion indisponible. Vérifiez votre réseau et réessayez.");
    }
  };

  const sendFeedback = async (feedback: "helpful" | "inaccurate") => {
    if (!result?.logId || feedbackSubmitting) return;
    setFeedbackSubmitting(true);
    try {
      const res = await fetch("/api/ai/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logId: result.logId, feedback }),
      });
      if (!res.ok) {
        toast("Impossible d'enregistrer votre retour pour le moment.");
        return;
      }
      setFeedbackState(feedback);
      toast(
        feedback === "helpful"
          ? "Merci, ce retour aide à améliorer la mémoire IFT."
          : "Signalement enregistré pour vérification par l'équipe.",
      );
    } catch {
      toast("Erreur réseau lors de l'envoi du retour.");
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const exportMarkdown = async (mode: "download" | "copy") => {
    if (!result) return;
    const md = buildMarkdownExport(lastAskedQuery || query, result);

    if (mode === "copy") {
      try {
        await navigator.clipboard.writeText(md);
        setCopiedMd(true);
        toast("Synthèse Markdown copiée dans le presse-papiers.");
        window.setTimeout(() => setCopiedMd(false), 2200);
      } catch {
        toast("Copie impossible sur cet appareil. Utilisez le téléchargement .md.");
      }
      return;
    }

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sankofa-archive-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Export Markdown téléchargé.");
  };

  if (!searchOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-3 pt-8 pb-10 backdrop-blur-xs sm:p-4 sm:pt-14"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeSearch();
      }}
    >
      <m.div
        initial={{ opacity: 0, y: 10, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
        role="dialog"
        aria-modal="true"
        aria-label="Assistant : recherche dans la mémoire des communautés"
        className="w-full max-w-[680px] rounded-[20px] border border-[var(--line)] bg-[var(--noir)] p-4 text-[#F2F6FF] shadow-2xl sm:p-5"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-[#F2F6FF]">
            <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span>Mémoire des communautés · Recherche documentaire</span>
          </div>
          <button
            type="button"
            onClick={closeSearch}
            aria-label="Fermer la recherche"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-[#F2F6FF] transition-colors hover:bg-white/15"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askArchives(query);
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#AEBBDD]"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={fr.ai.askPlaceholder}
              aria-label="Poser une question sur les archives"
              className="min-h-[46px] w-full rounded-xl border border-white/15 bg-white/10 pr-4 pl-10 text-sm text-white placeholder:text-[#AEBBDD]"
            />
          </div>
          <button
            type="submit"
            disabled={status === "loading" || query.trim().length === 0}
            className="min-h-[46px] shrink-0 cursor-pointer rounded-xl border-0 bg-[var(--accent)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-dark)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {status === "loading" ? "Analyse..." : "Demander"}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Questions suggérées">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                setQuery(q);
                void askArchives(q);
              }}
              className="min-h-[38px] cursor-pointer rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#F2F6FF] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)]/20"
            >
              {q}
            </button>
          ))}
        </div>

        <div
          className="mt-4 min-h-[96px] rounded-2xl border border-white/15 bg-white/5 p-4 text-sm"
          aria-live="polite"
        >
          {status === "idle" ? (
            <p className="m-0 text-[#AEBBDD]">{fr.ai.disclaimer}</p>
          ) : null}

          {status === "loading" ? (
            <div className="space-y-2.5" aria-busy="true">
              <div className="h-3.5 w-3/4 animate-pulse rounded bg-white/15" />
              <div className="h-3.5 w-full animate-pulse rounded bg-white/10" />
              <div className="h-3.5 w-2/3 animate-pulse rounded bg-white/10" />
            </div>
          ) : null}

          {status === "error" ? (
            <div className="space-y-3 text-[#F2F6FF]">
              <div className="flex items-start gap-2 text-[#F5B041]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p className="m-0">{errorMessage}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void askArchives(lastAskedQuery || query)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Réessayer</span>
                </button>
                <Link
                  href="/communautes"
                  onClick={closeSearch}
                  className="text-xs font-semibold text-[#7BA4FF] underline"
                >
                  Parcourir les communautés
                </Link>
                <Link
                  href="/agenda"
                  onClick={closeSearch}
                  className="text-xs font-semibold text-[#7BA4FF] underline"
                >
                  Voir l&apos;agenda
                </Link>
              </div>
            </div>
          ) : null}

          {status === "success" && result ? (
            <div className="space-y-4">
              {/* Badge fiabilité */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5 text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${
                    result.grounded
                      ? "border-[var(--palme)]/50 bg-[var(--palme)]/20 text-[#6EE7B7]"
                      : "border-[var(--orange)]/50 bg-[var(--orange)]/20 text-[#FCD34D]"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {result.grounded
                      ? `Ancré · ${result.reliability.sourceCount} source(s)`
                      : "Donnée absente des archives"}
                  </span>
                </span>
                <span className="text-[#AEBBDD]">
                  {result.reliability.freshnessLabel} ·{" "}
                  {PROVIDER_LABELS[result.reliability.provider]}
                </span>
              </div>

              <p className="m-0 leading-relaxed text-white">{result.answer}</p>

              {/* Graphique comparatif 2025 vs 2026 si présent */}
              {result.comparisonChart && result.comparisonChart.series.length > 0 ? (
                <div className="rounded-2xl bg-[var(--bg)]/40 p-1 text-[var(--txt)]">
                  <MonthlyComparisonChart
                    title={result.comparisonChart.title}
                    series={result.comparisonChart.series}
                  />
                </div>
              ) : null}

              {/* Pastilles sources cliquables */}
              {result.sources.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="m-0 text-xs font-semibold text-[#AEBBDD]">
                    Sources vérifiées :
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {result.sources.map((src) => (
                      <Link
                        key={src.id}
                        href={src.href}
                        onClick={closeSearch}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--accent)] bg-[var(--accent)]/20 px-3 py-1 text-xs font-medium text-[#D8E5FF] no-underline transition-colors hover:bg-[var(--accent)]/35"
                      >
                        <span>{src.title}</span>
                        {src.dateLabel ? (
                          <span className="text-[#AEBBDD]">· {src.dateLabel}</span>
                        ) : null}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Proposition de création si grounded === false */}
              {!result.grounded ? (
                <div className="rounded-xl border border-dashed border-[var(--orange)]/60 bg-[var(--orange)]/10 p-3 text-xs text-[#FDE68A]">
                  <p className="m-0 mb-2">
                    Cette information ne figure pas encore dans les archives vérifiées de
                    l&apos;IFT.
                  </p>
                  <Link
                    href={result.suggestedCreateHref ?? "/admin"}
                    onClick={closeSearch}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 font-semibold text-white no-underline hover:bg-[var(--accent-dark)]"
                  >
                    <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                    <span>Créer la fiche manquante</span>
                  </Link>
                </div>
              ) : null}

              {/* Feedback + Export Markdown */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={feedbackSubmitting}
                    onClick={() => void sendFeedback("helpful")}
                    aria-pressed={feedbackState === "helpful"}
                    className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      feedbackState === "helpful"
                        ? "border-[var(--palme)] bg-[var(--palme)]/25 text-[#6EE7B7]"
                        : "border-white/15 bg-white/5 text-[#F2F6FF] hover:bg-white/15"
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Utile</span>
                  </button>
                  <button
                    type="button"
                    disabled={feedbackSubmitting}
                    onClick={() => void sendFeedback("inaccurate")}
                    aria-pressed={feedbackState === "inaccurate"}
                    className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      feedbackState === "inaccurate"
                        ? "border-[var(--alert)] bg-[var(--alert)]/30 text-[#FCA5A5]"
                        : "border-white/15 bg-white/5 text-[#F2F6FF] hover:bg-white/15"
                    }`}
                  >
                    <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Inexact</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void exportMarkdown("copy")}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#F2F6FF] hover:bg-white/15"
                  >
                    {copiedMd ? (
                      <Check className="h-3.5 w-3.5 text-[#6EE7B7]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedMd ? "Copié" : "Copier .md"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void exportMarkdown("download")}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#F2F6FF] hover:bg-white/15"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Exporter en Markdown</span>
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </m.div>
    </div>
  );
}
