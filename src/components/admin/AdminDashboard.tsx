"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CalendarPlus,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Database,
  FileText,
  Handshake,
  Lock,
  Mic,
  Newspaper,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import {
  ConventionProgressBar,
  InclusionRingGauge,
} from "@/components/charts/SvgCharts";
import {
  useDemo,
  useSession,
  useToast,
} from "@/components/providers/AppProviders";
import { fr } from "@/lib/i18n/fr";
import type { NotionDashboardState } from "@/lib/notion/types";
import type { WeeklyBriefingData } from "@/lib/services/weekly-briefing";
import type {
  AuditLog,
  Community,
  CommunityProposal,
  Convention,
  EventItem,
  EventReport,
  ForgetAlertItem,
  Goal,
  ImpactSummaryData,
  NotificationItem,
  PortalSettings,
} from "@/types/domain";
import { AuditLogTable } from "./AuditLogTable";
import { ConventionsPanel } from "./ConventionsPanel";
import { EventCreateModal } from "./EventCreateModal";
import { NotionSyncPanel } from "./NotionSyncPanel";
import { ProposalsPanel } from "./ProposalsPanel";
import { SettingsPanel } from "./SettingsPanel";
import { TerrainCaptureModal } from "./TerrainCaptureModal";

type AdminTab =
  | "overview"
  | "reports"
  | "conventions"
  | "notion"
  | "proposals"
  | "audit";

export interface AdminRestrictedViewProps {
  currentRoleLabel: string;
}

export function AdminRestrictedView({ currentRoleLabel }: AdminRestrictedViewProps) {
  const { switchRole, switching, demoModeEnabled } = useSession();

  return (
    <section className="mx-auto max-w-[680px] space-y-5 rounded-[26px] border border-[var(--line)] bg-[var(--card)] p-6 text-center sm:p-8">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--accent)]/15 text-[var(--accent)]">
        <Lock className="h-7 w-7" aria-hidden="true" />
      </div>
      <h1 className="m-0 font-display text-2xl font-extrabold text-[var(--txt)]">
        Espace réservé à l&apos;équipe IFT &amp; à la Direction
      </h1>
      <p className="m-0 text-sm leading-relaxed text-[var(--mute)]">
        Votre session actuelle ({currentRoleLabel}) ne donne pas accès aux conventions
        partenaires, à la capture terrain ni au journal d&apos;audit. Aucune donnée
        confidentielle n&apos;a été chargée.
      </p>

      {demoModeEnabled ? (
        <div className="space-y-4 pt-2">
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              disabled={switching}
              onClick={() => void switchRole("admin")}
              className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--accent-dark)] disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Basculer en Administrateur IFT</span>
            </button>
            <button
              type="button"
              disabled={switching}
              onClick={() => void switchRole("direction")}
              className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)]/50 px-5 text-sm font-semibold text-[var(--txt)] hover:border-[var(--accent)] disabled:opacity-60"
            >
              <span>Basculer en Direction (lecture seule)</span>
            </button>
          </div>

          <div className="rounded-2xl border border-[var(--line)] bg-[var(--bg)]/50 p-4 text-left sm:p-5">
            <h2 className="m-0 font-display text-sm font-bold text-[var(--txt)]">
              Comptes de test par rôle (Évaluation jury)
            </h2>
            <p className="m-0 mt-1 text-xs text-[var(--mute)]">
              Chaque profil ci-dessous reflète les permissions réelles côté serveur.
            </p>

            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 text-xs">
                <div className="font-semibold text-[var(--txt)]">1) Admin Institut</div>
                <div className="mt-0.5 text-[var(--mute)]">aicha.kossi@ift-lome.tg</div>
                <div className="mt-1 text-[11px] text-[var(--mute)]">
                  Pilotage complet : événements, capture terrain, conventions, audit &amp; Notion.
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 text-xs">
                <div className="font-semibold text-[var(--txt)]">2) Direction IFT</div>
                <div className="mt-0.5 text-[var(--mute)]">direction@ift-lome.tg</div>
                <div className="mt-1 text-[11px] text-[var(--mute)]">
                  Lecture seule consolidée : impact, conventions et journal d&apos;audit.
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 text-xs sm:col-span-2">
                <div className="font-semibold text-[var(--txt)]">
                  3) Responsable communauté · Togolaises In Science
                </div>
                <div className="mt-0.5 text-[var(--mute)]">
                  contact@togolaisesinscience.org
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={switching}
                    onClick={() => void switchRole("member")}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--accent)]/50 bg-[var(--accent)]/10 px-3.5 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/20 disabled:opacity-60"
                  >
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Basculer en Responsable communauté</span>
                  </button>
                  <Link
                    href="/contribuer"
                    className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--line)] bg-[var(--bg)]/60 px-3.5 text-xs font-semibold text-[var(--txt)] no-underline hover:border-[var(--accent)]"
                  >
                    Accéder à /contribuer
                  </Link>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3 text-xs sm:col-span-2">
                <div className="font-semibold text-[var(--txt)]">4) Visiteur public</div>
                <div className="mt-0.5 text-[var(--mute)]">
                  Lecture seule sans convention (agenda, carte de l&apos;écosystème et ressources publiques).
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export interface AdminDashboardProps {
  initialNotifications: NotificationItem[];
  initialForgets: ForgetAlertItem[];
  initialEvents: EventItem[];
  communities: Community[];
  initialReports: EventReport[];
  initialConventions: Convention[];
  impact: ImpactSummaryData;
  notionDashboard: NotionDashboardState;
  initialAuditLogs: AuditLog[];
  auditTotal: number;
  initialSettings: PortalSettings;
  initialGoals: Goal[];
  initialProposals: CommunityProposal[];
  openNewEventInitially?: boolean;
}

export function AdminDashboard({
  initialNotifications,
  initialForgets,
  initialEvents,
  communities,
  initialReports,
  initialConventions,
  impact,
  notionDashboard,
  initialAuditLogs,
  auditTotal,
  initialSettings,
  initialGoals,
  initialProposals,
  openNewEventInitially = false,
}: AdminDashboardProps) {
  const router = useRouter();
  const { actor } = useSession();
  const { openSearch } = useDemo();
  const { toast } = useToast();

  const isAdmin = actor.role === "admin";

  const [tab, setTab] = useState<AdminTab>("overview");
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(initialNotifications);
  const [forgets] = useState<ForgetAlertItem[]>(initialForgets);
  const [events, setEvents] = useState<EventItem[]>(initialEvents);
  const [reports, setReports] = useState<EventReport[]>(initialReports);
  const [conventions, setConventions] = useState<Convention[]>(initialConventions);
  const [proposals, setProposals] = useState<CommunityProposal[]>(initialProposals);

  // Modales
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureEventId, setCaptureEventId] = useState<string | null>(null);
  const [newEventOpen, setNewEventOpen] = useState(
    openNewEventInitially && actor.role === "admin",
  );
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (!guideOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setGuideOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guideOpen]);

  // Briefing lundi
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [briefingData, setBriefingData] = useState<WeeklyBriefingData | null>(null);
  const [copiedBriefing, setCopiedBriefing] = useState(false);

  const activeNotifications = useMemo(
    () => notifications.filter((n) => !n.resolvedAt),
    [notifications],
  );

  const eventMap = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);

  const youthGoal =
    initialGoals.find((g) => g.metric === "youth_15_30_pct")?.targetValue ?? 60;
  const womenGoal =
    initialGoals.find((g) => g.metric === "women_pct")?.targetValue ?? 40;

  const topHighlight = impact.highlights[0];

  const handleResolveNotification = async (notif: NotificationItem) => {
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: notif.id, action: "resolve" }),
      });
      if (!res.ok) {
        toast("Impossible de marquer cette notification comme terminée.");
        return;
      }
      const data = (await res.json()) as { notification: NotificationItem };
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? data.notification : n)),
      );

      toast("Tâche marquée comme terminée.", "Annuler", () => {
        void (async () => {
          const reopenRes = await fetch("/api/notifications", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: notif.id, action: "reopen" }),
          });
          if (reopenRes.ok) {
            const reopenData = (await reopenRes.json()) as {
              notification: NotificationItem;
            };
            setNotifications((prev) =>
              prev.map((n) => (n.id === notif.id ? reopenData.notification : n)),
            );
            toast("Tâche réouverte.");
          }
        })();
      });
    } catch {
      toast("Erreur réseau.");
    }
  };

  const handleTriggerBriefing = async () => {
    if (briefingLoading) return;
    setBriefingLoading(true);
    try {
      const res = await fetch("/api/cron/weekly-briefing", {
        method: "POST",
      });
      const data = (await res.json().catch(() => null)) as {
        briefing?: WeeklyBriefingData;
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.briefing) {
        toast(data?.error?.message ?? "Impossible de générer le briefing hebdomadaire.");
        return;
      }

      setBriefingData(data.briefing);
      setCopiedBriefing(false);
      toast("Briefing du lundi prêt.");
    } catch {
      toast("Erreur réseau pendant la génération du briefing.");
    } finally {
      setBriefingLoading(false);
    }
  };

  const handleForgetAction = (item: ForgetAlertItem) => {
    if (item.type === "missing_report" || item.type === "missing_attendance") {
      setCaptureEventId(item.entityId);
      setCaptureOpen(true);
      return;
    }
    if (
      item.type === "convention_expiring" ||
      item.type === "convention_expired" ||
      item.type === "convention_missing_pdf"
    ) {
      setTab("conventions");
      return;
    }
    if (item.type === "notion_sync_error") {
      setTab("notion");
      return;
    }
    router.push(item.actionHref);
  };

  const pendingProposalsCount = proposals.filter((p) => p.status === "pending").length;
  const notionIssuesCount = notionDashboard.conflictCount + notionDashboard.errorCount;

  return (
    <div className="space-y-6 pb-8">
      {/* En-tête sombre fidèle à 2.html */}
      <section className="rounded-[26px] border border-[var(--line)] bg-[var(--noir)] p-5 text-[#F2F6FF] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="m-0 font-display text-2xl font-extrabold text-white sm:text-3xl">
                Tableau de bord administrateur
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  isAdmin
                    ? "border-[var(--palme)]/50 bg-[var(--palme)]/20 text-[#6EE7B7]"
                    : "border-[var(--accent)]/50 bg-[var(--accent)]/20 text-[#9DBBFF]"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isAdmin ? "Admin" : "Direction lecture seule"}</span>
              </span>
            </div>
            <p className="m-0 text-xs text-[#AEBBDD]">
              Pilotage des conventions, capture terrain 2 minutes, détection des oublis et
              synchronisation Notion.
            </p>
          </div>

          <button
            type="button"
            onClick={openSearch}
            className="inline-flex min-h-[46px] flex-1 basis-[280px] cursor-pointer items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-4 text-left text-sm text-[#AEBBDD] transition-colors hover:border-[var(--accent)] hover:text-white"
          >
            <Search className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span className="truncate">
              Quelles conventions expirent ce trimestre ?
            </span>
            <kbd className="ml-auto hidden rounded-md border border-white/20 px-2 py-0.5 text-[0.7rem] text-[#AEBBDD] sm:inline">
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Boutons d'actions rapides */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-4">
          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={() => setNewEventOpen(true)}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-dark)]"
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                <span>+ Nouvel événement</span>
                <kbd className="rounded border border-white/25 px-1.5 py-0.5 text-[0.68rem]">
                  N
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCaptureEventId(null);
                  setCaptureOpen(true);
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--palme)] px-4 text-xs font-semibold text-white hover:opacity-90"
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
                <span>Capture terrain (2 min)</span>
              </button>

              <button
                type="button"
                disabled={briefingLoading}
                onClick={() => void handleTriggerBriefing()}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-60"
              >
                <Newspaper className="h-4 w-4 text-[#9DBBFF]" aria-hidden="true" />
                <span>{briefingLoading ? "Génération..." : "Briefing lundi"}</span>
              </button>
            </>
          ) : (
            <span className="text-xs text-[#AEBBDD]">
              Vue Direction (lecture seule) · utilisez les onglets ci-dessous pour consulter les données.
            </span>
          )}

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            aria-expanded={guideOpen}
            className="ml-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 text-xs font-semibold text-[#D8E5FF] transition-colors hover:border-white/30 hover:bg-white/10 hover:text-white"
          >
            <BookOpen className="h-4 w-4 text-[#9DBBFF]" aria-hidden="true" />
            <span>Guide rapide (5 min)</span>
          </button>
        </div>
      </section>

      {/* Onglets internes propres */}
      <nav
        aria-label="Sections de l'espace administrateur"
        className="flex flex-wrap gap-2"
      >
        {(
          [
            { id: "overview", label: "Vue d'ensemble", Icon: Compass },
            {
              id: "reports",
              label: `Capture & Comptes rendus (${reports.length})`,
              Icon: FileText,
            },
            {
              id: "conventions",
              label: `Conventions (${conventions.length})`,
              Icon: Handshake,
            },
            {
              id: "notion",
              label:
                notionIssuesCount > 0
                  ? `Notion & Conflits (${notionIssuesCount})`
                  : "Notion & Conflits",
              Icon: Database,
            },
            {
              id: "proposals",
              label:
                pendingProposalsCount > 0
                  ? `Propositions (${pendingProposalsCount})`
                  : "Propositions",
              Icon: Users,
            },
            { id: "audit", label: "Audit & Paramètres", Icon: Settings },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition-colors ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--line)] bg-[var(--card)] text-[var(--mute)] hover:border-[var(--accent)] hover:text-[var(--txt)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* ONGLET 1 : VUE D'ENSEMBLE (3 colonnes fidèle à 2.html) */}
      {tab === "overview" ? (
        <div className="grid gap-5 lg:grid-cols-[1.1fr_1.25fr_0.95fr]">
          {/* Colonne 1 : À faire aujourd'hui & Détecteur d'oublis */}
          <section className="space-y-3 rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 font-display text-lg font-bold text-[var(--txt)]">
                À faire aujourd&apos;hui
              </h2>
              <span className="rounded-full bg-[var(--orange)]/20 px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#F5B041]">
                {forgets.length + activeNotifications.length}
              </span>
            </div>

            {forgets.length === 0 && activeNotifications.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--line)] p-6 text-center text-xs text-[var(--mute)]">
                Tout est à jour. Profitez-en pour préparer le prochain événement.
              </div>
            ) : (
              <div className="space-y-2.5">
                {forgets.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--bg)]/50 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <strong className="font-display text-sm text-[var(--txt)]">
                        {item.title}
                      </strong>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[0.68rem] font-semibold ${
                          item.severity === "critical"
                            ? "bg-[var(--alert)]/25 text-[#FCA5A5]"
                            : "bg-[var(--orange)]/20 text-[#F5B041]"
                        }`}
                      >
                        {item.severity === "critical" ? "Urgent" : "À suivre"}
                      </span>
                    </div>
                    <p className="m-0 mt-1 text-xs text-[var(--mute)]">{item.subtitle}</p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleForgetAction(item)}
                        className="inline-flex min-h-[38px] cursor-pointer items-center rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-white hover:bg-[var(--accent-dark)]"
                      >
                        {item.actionLabel}
                      </button>
                    </div>
                  </article>
                ))}

                {activeNotifications.slice(0, 4).map((notif) => (
                  <article
                    key={notif.id}
                    className="rounded-2xl border border-[var(--line)] bg-[var(--bg)]/40 p-3.5"
                  >
                    <p className="m-0 font-display text-sm font-bold text-[var(--txt)]">
                      {notif.title}
                    </p>
                    <p className="m-0 mt-1 text-xs text-[var(--mute)]">{notif.message}</p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleResolveNotification(notif)}
                        className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-lg border border-[var(--line)] bg-transparent px-3 text-xs font-semibold text-[var(--txt)] hover:border-[var(--palme)]"
                      >
                        <Check className="h-3.5 w-3.5 text-[#3DD598]" aria-hidden="true" />
                        <span>Terminé</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Colonne 2 : Conventions & Échéances */}
          <section className="space-y-3 rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 font-display text-lg font-bold text-[var(--txt)]">
                Conventions
              </h2>
              <button
                type="button"
                onClick={() => setTab("conventions")}
                className="cursor-pointer border-0 bg-transparent text-xs font-semibold text-[var(--accent)] hover:underline"
              >
                Tout gérer →
              </button>
            </div>

            <div className="space-y-3">
              {[...conventions]
                .sort((a, b) => a.daysRemaining - b.daysRemaining)
                .map((conv) => {
                  const pct = Math.max(
                    6,
                    Math.min(100, Math.round((conv.daysRemaining / 365) * 100)),
                  );
                  const tone =
                    conv.computedStatus === "expired" || conv.daysRemaining <= 15
                      ? "red"
                      : conv.computedStatus === "expiring_soon" ||
                          conv.computedStatus === "negotiating"
                        ? "orange"
                        : "green";

                  const statusLabel =
                    conv.daysRemaining < 0
                      ? `⚠ Expirée (${Math.abs(conv.daysRemaining)} j)`
                      : conv.daysRemaining <= 30
                        ? `⚠ ${conv.daysRemaining} jours`
                        : fr.conventionStatus[conv.computedStatus];

                  const statusTextClass =
                    tone === "red"
                      ? "text-[#FF6B6B]"
                      : tone === "orange"
                        ? "text-[var(--orange)]"
                        : "text-[#3DD598]";

                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => {
                        toast(
                          `${conv.communityName ?? conv.title} : ${conv.renewalNotes || statusLabel}`,
                        );
                        setTab("conventions");
                      }}
                      className="block w-full cursor-pointer rounded-xl border border-transparent bg-[var(--bg)]/35 p-3 text-left transition-colors hover:border-[var(--accent)]"
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-semibold">
                        <span className="text-[var(--txt)]">
                          {conv.communityName ?? conv.title}
                        </span>
                        <span className={statusTextClass}>{statusLabel}</span>
                      </div>
                      <ConventionProgressBar
                        percentage={pct}
                        tone={tone}
                        label={`${conv.title} (${statusLabel})`}
                      />
                      <small className="mt-1.5 block text-[0.72rem] text-[var(--mute)]">
                        Expire le {conv.expiresAt}
                      </small>
                    </button>
                  );
                })}
            </div>
          </section>

          {/* Colonne 3 : Objectifs d'inclusion & Bonnes nouvelles */}
          <section className="space-y-4 rounded-[22px] border border-[var(--line)] bg-[var(--card)] p-5">
            <h2 className="m-0 font-display text-lg font-bold text-[var(--txt)]">
              Objectifs d&apos;inclusion
            </h2>

            <div className="space-y-4">
              <InclusionRingGauge
                percentage={impact.kpi.youth1530Pct}
                target={youthGoal}
                label="Jeunes de 15 à 30 ans"
                color="var(--palme)"
              />
              <InclusionRingGauge
                percentage={impact.kpi.womenPct}
                target={womenGoal}
                label="Participation féminine"
                color="var(--accent)"
              />
            </div>

            {topHighlight ? (
              <div className="rounded-2xl border border-[var(--palme)]/45 bg-[var(--palme)]/15 p-4 text-xs leading-relaxed text-[#6EE7B7]">
                <strong className="block font-display text-sm text-white">
                  Record de la saison
                </strong>
                <span>
                  {topHighlight.actualParticipants} participants à « {topHighlight.title} » (
                  {topHighlight.communityName}).
                </span>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      {/* ONGLET 2 : CAPTURE & COMPTES RENDUS */}
      {tab === "reports" ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="m-0 font-display text-xl font-bold text-[var(--txt)]">
                Comptes rendus &amp; Capture terrain
              </h2>
              <p className="m-0 text-xs text-[var(--mute)]">
                Chaque brouillon assisté requiert une validation humaine avant archivage.
              </p>
            </div>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setCaptureEventId(null);
                  setCaptureOpen(true);
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[var(--palme)] px-4 text-xs font-semibold text-white"
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
                <span>Nouvelle capture terrain</span>
              </button>
            ) : null}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {reports.map((rep) => {
              const ev = eventMap.get(rep.eventId);
              return (
                <article
                  key={rep.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="font-display text-base text-[var(--txt)]">
                        {ev?.title ?? "Événement"}
                      </strong>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold ${
                          rep.status === "draft"
                            ? "bg-[var(--orange)]/20 text-[#F5B041]"
                            : "bg-[var(--palme)]/20 text-[#3DD598]"
                        }`}
                      >
                        {rep.status === "draft" ? "Brouillon" : "Validé · Public"}
                      </span>
                    </div>
                    <p className="m-0 text-xs leading-relaxed text-[var(--mute)]">
                      {rep.summary}
                    </p>
                    <p className="m-0 text-[0.72rem] text-[var(--mute)]">
                      {rep.aiGenerated ? "Brouillon assisté" : "Saisie manuelle"}
                      {rep.validatedByName ? ` · Validé par ${rep.validatedByName}` : ""}
                    </p>
                  </div>

                  {isAdmin ? (
                    <div className="flex flex-wrap gap-2 border-t border-[var(--line)] pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setCaptureEventId(rep.eventId);
                          setCaptureOpen(true);
                        }}
                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--line)] px-3 text-xs font-semibold text-[var(--txt)]"
                      >
                        <span>Compléter / Modifier</span>
                      </button>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* ONGLET 3 : CONVENTIONS */}
      {tab === "conventions" ? (
        <ConventionsPanel
          conventions={conventions}
          communities={communities}
          isAdmin={isAdmin}
          onConventionsChange={setConventions}
        />
      ) : null}

      {/* ONGLET 4 : NOTION & CONFLITS */}
      {tab === "notion" ? (
        <NotionSyncPanel initialDashboard={notionDashboard} isAdmin={isAdmin} />
      ) : null}

      {/* ONGLET 5 : PROPOSITIONS */}
      {tab === "proposals" ? (
        <ProposalsPanel
          proposals={proposals}
          communities={communities}
          isAdmin={isAdmin}
          onProposalsChange={setProposals}
        />
      ) : null}

      {/* ONGLET 6 : AUDIT & PARAMÈTRES */}
      {tab === "audit" ? (
        <div className="space-y-6">
          <SettingsPanel
            initialSettings={initialSettings}
            initialGoals={initialGoals}
            isAdmin={isAdmin}
          />
          <AuditLogTable initialLogs={initialAuditLogs} totalCount={auditTotal} />
        </div>
      ) : null}

      {/* Modale Capture terrain 2 min */}
      <TerrainCaptureModal
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        events={events}
        communities={communities}
        reports={reports}
        initialEventId={captureEventId}
        actorName={actor.fullName}
        isAdmin={isAdmin}
        onSaved={(savedReport) => {
          setReports((prev) => {
            const exists = prev.some((r) => r.id === savedReport.id);
            return exists
              ? prev.map((r) => (r.id === savedReport.id ? savedReport : r))
              : [savedReport, ...prev];
          });
          router.refresh();
        }}
      />

      {/* Modale Nouvel événement */}
      <EventCreateModal
        open={newEventOpen}
        onClose={() => setNewEventOpen(false)}
        communities={communities}
        onCreated={(created) => {
          setEvents((prev) => [created, ...prev]);
          router.refresh();
        }}
      />

      {/* Modale Briefing lundi */}
      {briefingData ? (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBriefingData(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Briefing hebdomadaire du lundi"
            className="w-full max-w-[640px] space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--noir)] p-5 text-[#F2F6FF] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-base font-bold text-white">
                <CheckCircle2 className="h-5 w-5 text-[#3DD598]" aria-hidden="true" />
                <span>Briefing du lundi · {briefingData.periodLabel}</span>
              </div>
              <button
                type="button"
                onClick={() => setBriefingData(null)}
                aria-label="Fermer le briefing"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl border border-white/15 bg-white/5 p-3.5 text-xs">
              <strong className="block text-[#9DBBFF]">Format flash WhatsApp :</strong>
              <pre className="m-0 mt-2 whitespace-pre-wrap font-sans leading-relaxed text-white">
                {briefingData.whatsappShortText}
              </pre>
            </div>

            <div className="max-h-[240px] overflow-y-auto rounded-xl border border-white/15 bg-black/25 p-3.5 text-xs">
              <pre className="m-0 whitespace-pre-wrap font-sans leading-relaxed text-[#D8E5FF]">
                {briefingData.markdownSummary}
              </pre>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(briefingData.whatsappShortText);
                    setCopiedBriefing(true);
                    toast("Briefing WhatsApp copié.");
                  } catch {
                    toast("Copie impossible.");
                  }
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-xs font-semibold text-white"
              >
                {copiedBriefing ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{copiedBriefing ? "Copié !" : "Copier pour WhatsApp"}</span>
              </button>
              <button
                type="button"
                onClick={() => setBriefingData(null)}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl border border-white/20 bg-white/5 px-4 text-xs font-semibold text-white"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modale Guide rapide Admin IFT (5 min) */}
      {guideOpen ? (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGuideOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-quick-guide-title"
            className="max-h-[90vh] w-full max-w-[640px] space-y-4 overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--noir)] p-5 text-[#F2F6FF] shadow-2xl sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-[#9DBBFF]" aria-hidden="true" />
                <h2
                  id="admin-quick-guide-title"
                  className="m-0 font-display text-lg font-bold text-white"
                >
                  Guide rapide Admin IFT (5 min)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Fermer le guide rapide"
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="m-0 text-xs leading-relaxed text-[#AEBBDD]">
              Les 5 réflexes essentiels pour piloter l&apos;écosystème numérique de
              l&apos;Institut français du Togo sans angle mort.
            </p>

            <ol className="m-0 list-none space-y-2.5 p-0 text-xs">
              <li className="rounded-xl border border-white/15 bg-white/5 p-3.5">
                <strong className="block text-white">
                  1. Détecteur d&apos;oublis &amp; alertes
                </strong>
                <span className="mt-1 block leading-relaxed text-[#D8E5FF]">
                  Consultez la vue d&apos;ensemble dès le lundi matin : chaque alerte
                  (compte rendu manquant, émargement vide, convention proche de
                  l&apos;échéance) vous emmène directement vers l&apos;action corrective.
                </span>
              </li>
              <li className="rounded-xl border border-white/15 bg-white/5 p-3.5">
                <strong className="block text-white">
                  2. Création d&apos;événement &amp; QR Check-in
                </strong>
                <span className="mt-1 block leading-relaxed text-[#D8E5FF]">
                  Créez l&apos;événement via « + Nouvel événement » (touche N), puis
                  affichez le QR Check-in à l&apos;entrée : émargement anonyme en 10
                  secondes, fonctionnel même hors-ligne.
                </span>
              </li>
              <li className="rounded-xl border border-white/15 bg-white/5 p-3.5">
                <strong className="block text-white">
                  3. Capture terrain 2 min &amp; validation humaine
                </strong>
                <span className="mt-1 block leading-relaxed text-[#D8E5FF]">
                  À chaud après la séance, saisissez les points clés via « Capture terrain
                  (2 min) » et validez les propositions soumises par les communautés dans
                  l&apos;onglet dédié.
                </span>
              </li>
              <li className="rounded-xl border border-white/15 bg-white/5 p-3.5">
                <strong className="block text-white">
                  4. Conventions confidentielles &amp; PDF
                </strong>
                <span className="mt-1 block leading-relaxed text-[#D8E5FF]">
                  Suivez les engagements financiers, dates d&apos;expiration et pièces PDF
                  dans l&apos;onglet Conventions (strictement invisibles au public et aux
                  membres externes).
                </span>
              </li>
              <li className="rounded-xl border border-white/15 bg-white/5 p-3.5">
                <strong className="block text-white">
                  5. Synchro &amp; résolution de conflits Notion
                </strong>
                <span className="mt-1 block leading-relaxed text-[#D8E5FF]">
                  Vérifiez l&apos;onglet Notion lorsqu&apos;un badge d&apos;écart apparaît
                  et arbitrez manuellement la version à conserver sans perte de données.
                </span>
              </li>
            </ol>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl bg-[var(--accent)] px-5 text-xs font-semibold text-white hover:bg-[var(--accent-dark)]"
              >
                Compris, fermer
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
