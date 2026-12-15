"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Monitor,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  DEMO_TOUR_STEPS,
  useDemo,
  useSession,
  useToast,
} from "@/components/providers/AppProviders";
import type { UserRole } from "@/types/domain";

const ROLE_BUTTONS: Array<{ role: UserRole; label: string }> = [
  { role: "public", label: "Public" },
  { role: "member", label: "Membre" },
  { role: "direction", label: "Direction" },
  { role: "admin", label: "Admin" },
];

export function DemoControlBar() {
  const router = useRouter();
  const { actor, demoModeEnabled, switching, switchRole } = useSession();
  const { toast } = useToast();
  const {
    presentationMode,
    togglePresentationMode,
    tourActive,
    tourStep,
    tourVoiceEnabled,
    tourSpeaking,
    speechSupported,
    startTour,
    stopTour,
    nextTourStep,
    prevTourStep,
    toggleTourVoice,
    replayTourVoice,
  } = useDemo();

  const [collapsed, setCollapsed] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);
  const [busyAction, setBusyAction] = useState<"simulate" | "reset" | null>(null);

  if (!demoModeEnabled) return null;

  const activeStepMeta = DEMO_TOUR_STEPS[tourStep];

  const handleSimulateEvent = async () => {
    if (busyAction) return;
    try {
      setBusyAction("simulate");
      const response = await fetch("/api/demo/simulate-event", {
        method: "POST",
      });

      if (!response.ok) {
        if (response.status === 404) {
          toast("Simulation d'événement disponible après activation de la route API démo.");
          return;
        }
        toast("Impossible de simuler l'événement pour le moment.");
        return;
      }

      toast("Nouvel événement de démonstration créé avec alerte associée.");
      router.refresh();
    } catch {
      toast("Erreur réseau pendant la simulation.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleResetDemo = async () => {
    if (busyAction) return;
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }

    try {
      setBusyAction("reset");
      const response = await fetch("/api/demo/reset", {
        method: "POST",
      });

      if (!response.ok) {
        if (response.status === 404) {
          toast("Réinitialisation disponible après activation de la route API démo.");
          return;
        }
        toast("Impossible de réinitialiser les données de démo.");
        return;
      }

      setConfirmReset(false);
      toast("Données de démonstration réinitialisées.");
      router.refresh();
    } catch {
      toast("Erreur réseau pendant la réinitialisation.");
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <>
      {/* Bulle interactive de visite guidée (90s) */}
      {tourActive && activeStepMeta ? (
        <aside
          aria-label="Visite guidée de la plateforme"
          className="no-print fixed right-4 bottom-20 z-40 w-[min(380px,calc(100vw-32px))] rounded-2xl border border-[var(--accent)]/50 bg-[var(--noir)] p-4 text-[#F2F6FF] shadow-2xl"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)]/25 px-2.5 py-0.5 text-xs font-bold text-[#9DBBFF]">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              Visite guidée ({tourStep + 1}/{DEMO_TOUR_STEPS.length})
            </span>
            <div className="flex items-center gap-1.5">
              {speechSupported ? (
                <>
                  <button
                    type="button"
                    onClick={toggleTourVoice}
                    aria-pressed={tourVoiceEnabled}
                    aria-label={
                      tourVoiceEnabled
                        ? "Couper la narration vocale"
                        : "Activer la narration vocale"
                    }
                    title={tourVoiceEnabled ? "Couper la voix" : "Activer la voix"}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2 text-[0.72rem] font-semibold transition-colors ${
                      tourVoiceEnabled
                        ? "border-[var(--palme)]/50 bg-[var(--palme)]/20 text-[#72F0BC]"
                        : "border-white/15 bg-white/5 text-[#AEBBDD] hover:text-white"
                    }`}
                  >
                    {tourVoiceEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {tourVoiceEnabled
                        ? tourSpeaking
                          ? "Parle..."
                          : "Voix ON"
                        : "Muet"}
                    </span>
                  </button>
                  {tourVoiceEnabled ? (
                    <button
                      type="button"
                      onClick={replayTourVoice}
                      aria-label="Réécouter cette étape"
                      title="Réécouter cette étape"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#AEBBDD] hover:bg-white/15 hover:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                </>
              ) : null}
              <button
                type="button"
                onClick={stopTour}
                aria-label="Fermer la visite guidée"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <h3 className="m-0 font-display text-sm font-bold text-white">
            {activeStepMeta.title}
          </h3>
          <p className="mt-1.5 mb-3 text-xs leading-relaxed text-[#AEBBDD]">
            {activeStepMeta.description}
          </p>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={prevTourStep}
              disabled={tourStep === 0}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-transparent px-3 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Précédent
            </button>
            <button
              type="button"
              onClick={nextTourStep}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg border-0 bg-[var(--accent)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--accent-dark)]"
            >
              <span>
                {tourStep >= DEMO_TOUR_STEPS.length - 1 ? "Terminer" : "Suivant"}
              </span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </aside>
      ) : null}

      {/* Barre flottante/repliable Jury & Démo */}
      <div
        className={`sankofa-demo-bar no-print fixed right-3 bottom-3 z-30 rounded-2xl border border-[var(--line)] bg-[var(--noir)]/95 px-3 py-2 text-xs text-[#F2F6FF] shadow-2xl backdrop-blur-md ${
          collapsed ? "w-fit" : "left-3 mx-auto max-w-[1120px]"
        }`}
        role="region"
        aria-label="Contrôles de démonstration"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-expanded={!collapsed}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 font-semibold text-white hover:bg-white/10"
            >
              <span>Démo jury</span>
              {collapsed ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            {!collapsed ? (
              <div
                data-presentation-hide="true"
                className="flex flex-wrap items-center gap-1 rounded-xl border border-white/15 bg-white/5 p-0.5"
                role="group"
                aria-label="Changer de rôle en un clic"
              >
                {ROLE_BUTTONS.map((btn) => {
                  const active = actor.role === btn.role;
                  return (
                    <button
                      key={btn.role}
                      type="button"
                      disabled={switching}
                      onClick={() => void switchRole(btn.role)}
                      aria-pressed={active}
                      className={`min-h-[30px] cursor-pointer rounded-lg border-0 px-2.5 font-semibold transition-colors disabled:opacity-60 ${
                        active
                          ? "bg-[var(--accent)] text-white"
                          : "bg-transparent text-[#AEBBDD] hover:text-white"
                      }`}
                    >
                      {btn.label}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          {!collapsed ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-presentation-hide="true"
                onClick={tourActive ? stopTour : startTour}
                aria-pressed={tourActive}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 font-semibold text-white hover:bg-white/15"
              >
                <Compass className="h-3.5 w-3.5 text-[#7BA4FF]" aria-hidden="true" />
                <span>{tourActive ? "Arrêter visite" : "Visite guidée (90s)"}</span>
              </button>

              <button
                type="button"
                onClick={togglePresentationMode}
                aria-pressed={presentationMode}
                className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 font-semibold transition-colors ${
                  presentationMode
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-white/15 bg-white/5 text-white hover:bg-white/15"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{presentationMode ? "Quitter présentation" : "Mode Présentation"}</span>
              </button>

              <button
                type="button"
                data-presentation-hide="true"
                disabled={busyAction !== null}
                onClick={() => void handleSimulateEvent()}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--palme)]/50 bg-[var(--palme)]/20 px-2.5 font-semibold text-[#66E3B0] hover:bg-[var(--palme)]/30 disabled:opacity-50"
              >
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {busyAction === "simulate" ? "Simulation..." : "Simuler un événement"}
                </span>
              </button>

              <button
                type="button"
                data-presentation-hide="true"
                disabled={busyAction !== null}
                onClick={() => void handleResetDemo()}
                onBlur={() => setConfirmReset(false)}
                className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 font-semibold disabled:opacity-50 ${
                  confirmReset
                    ? "border-[#FF6B6B] bg-[#C62828] text-white"
                    : "border-white/15 bg-transparent text-[#AEBBDD] hover:text-white"
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {busyAction === "reset"
                    ? "Réinitialisation..."
                    : confirmReset
                      ? "Confirmer la réinitialisation ?"
                      : "Réinitialiser"}
                </span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
