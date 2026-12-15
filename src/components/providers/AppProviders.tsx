"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { LazyMotion, MotionConfig } from "motion/react";

const loadDomAnimation = () =>
  import("motion/react").then((mod) => mod.domAnimation);
import { fr } from "@/lib/i18n/fr";
import {
  isSpeechSynthesisSupported,
  speakTourText,
  stopTourSpeech,
} from "@/lib/voice/tour-narrator";
import type { ActorContext, UserRole } from "@/types/domain";

export type ThemeMode = "light" | "dark" | "black";

const THEME_STORAGE_KEY = "ift-theme";

const DEFAULT_PUBLIC_ACTOR: ActorContext = {
  userId: null,
  role: "public",
  fullName: "Visiteur public",
  email: null,
  communityId: null,
  isDemo: true,
};

/* ==========================================================================
   Toast Context
   ========================================================================== */
export interface ToastState {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextValue {
  currentToast: ToastState | null;
  toast: (message: string, actionLabel?: string, onAction?: () => void) => void;
  dismissToast: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast doit être utilisé à l'intérieur de AppProviders.");
  }
  return ctx;
}

/* ==========================================================================
   Theme Context
   ========================================================================== */
interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode, notify?: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme doit être utilisé à l'intérieur de AppProviders.");
  }
  return ctx;
}

/* ==========================================================================
   Session Context
   ========================================================================== */
interface SwitchRoleOptions {
  silent?: boolean;
  skipRefresh?: boolean;
}

interface SessionContextValue {
  actor: ActorContext;
  loading: boolean;
  switching: boolean;
  demoModeEnabled: boolean;
  switchRole: (
    role: UserRole,
    communityId?: string,
    options?: SwitchRoleOptions,
  ) => Promise<boolean>;
  refreshSession: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession doit être utilisé à l'intérieur de AppProviders.");
  }
  return ctx;
}

/* ==========================================================================
   Demo & Navigation Context (Tour, Mode Présentation, Ctrl+K, Raccourci N)
   ========================================================================== */
export interface TourStepMeta {
  id: string;
  title: string;
  description: string;
  voiceScript: string;
  href: string;
  targetRole?: UserRole;
}

export const DEMO_TOUR_STEPS: TourStepMeta[] = [
  {
    id: "network",
    title: "1 · Réseau vivant des communautés",
    description:
      "Visualisez l'IFT au centre et les liens de co-organisation avec chaque communauté tech de Lomé.",
    voiceScript:
      "Bienvenue sur Sankofa, la mémoire vivante des communautés tech de l'Institut français du Togo. Ici, chaque bulle représente une communauté partenaire de Lomé. Les traits relient les événements co-organisés, les halos pulsants annoncent les prochains ateliers, et les nœuds atténués signalent les communautés à relancer.",
    href: "/",
    targetRole: "public",
  },
  {
    id: "communities",
    title: "2 · Annuaire & Score de santé",
    description:
      "Filtrez par domaine et repérez en un coup d'œil les communautés actives ou silencieuses.",
    voiceScript:
      "Voici l'annuaire et le radar de santé des communautés. Chaque score sur cent est calculé automatiquement selon cinq critères transparents : la récence, la fréquence des activités, la participation, les comptes rendus et la convention. Aucun indicateur n'est une boîte noire.",
    href: "/communautes",
  },
  {
    id: "agenda",
    title: "3 · Agenda & QR Check-in",
    description:
      "Inscrivez un participant, exportez en .ics ou ouvrez l'émargement QR optimisé mobile.",
    voiceScript:
      "Dans l'agenda, chaque visiteur peut s'inscrire ou ajouter un atelier à son calendrier en un clic. Sur le terrain, chaque événement dispose d'un QR code d'émargement rapide en dix secondes, qui continue de fonctionner même sans connexion internet.",
    href: "/agenda",
  },
  {
    id: "impact",
    title: "4 · Impact & Anonymat (>= 5)",
    description:
      "Suivez les objectifs jeunesse (15–30 ans) et femmes avec protection statistique stricte.",
    voiceScript:
      "La page Impact prouve l'action auprès de la jeunesse et des partenaires institutionnels. Les jauges suivent les objectifs d'inclusion, la carte thermique montre l'activité par lieu, et les petits groupes de moins de cinq personnes sont automatiquement masqués pour protéger la confidentialité.",
    href: "/impact",
    targetRole: "direction",
  },
  {
    id: "admin",
    title: "5 · Cockpit Admin & Mémoire IA",
    description:
      "Relancez les conventions à échéance, vérifiez les comptes rendus et interrogez les archives (Ctrl K).",
    voiceScript:
      "Enfin, l'espace administrateur centralise le détecteur d'oublis, les conventions à renouveler, la capture terrain en deux minutes avec dictée vocale, la synchronisation Notion, ainsi que la mémoire conversationnelle accessible partout avec Contrôle K.",
    href: "/admin",
    targetRole: "admin",
  },
];

interface DemoContextValue {
  presentationMode: boolean;
  setPresentationMode: (value: boolean) => void;
  togglePresentationMode: () => void;
  tourActive: boolean;
  tourStep: number;
  tourVoiceEnabled: boolean;
  tourSpeaking: boolean;
  speechSupported: boolean;
  startTour: () => void;
  stopTour: () => void;
  nextTourStep: () => void;
  prevTourStep: () => void;
  goToTourStep: (stepIndex: number) => void;
  toggleTourVoice: () => void;
  replayTourVoice: () => void;
  searchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  toggleSearch: () => void;
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function useDemo(): DemoContextValue {
  const ctx = useContext(DemoContext);
  if (!ctx) {
    throw new Error("useDemo doit être utilisé à l'intérieur de AppProviders.");
  }
  return ctx;
}

/* ==========================================================================
   AppProviders
   ========================================================================== */
interface AppProvidersProps {
  children: React.ReactNode;
  initialActor?: ActorContext;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true']"));
}

function readInitialTheme(): ThemeMode {
  if (typeof document === "undefined") return "dark";
  const attr = document.documentElement.dataset.theme;
  if (attr === "light" || attr === "dark" || attr === "black") return attr;
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "black") return stored;
  } catch {
    // Stockage local indisponible
  }
  if (window.matchMedia?.("(prefers-color-scheme: light)").matches) {
    return "light";
  }
  return "dark";
}

export function AppProviders({ children, initialActor }: AppProvidersProps) {
  const router = useRouter();

  // Toast state
  const [currentToast, setCurrentToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastCounterRef = useRef(0);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setCurrentToast(null);
  }, []);

  const toast = useCallback(
    (message: string, actionLabel?: string, onAction?: () => void) => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      toastCounterRef.current += 1;
      const id = toastCounterRef.current;
      setCurrentToast({ id, message, actionLabel, onAction });

      const durationMs = actionLabel ? 10000 : 3600;
      toastTimerRef.current = setTimeout(() => {
        setCurrentToast((prev) => (prev?.id === id ? null : prev));
      }, durationMs);
    },
    [],
  );

  // Theme state
  const [theme, setThemeState] = useState<ThemeMode>("dark");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const resolved = readInitialTheme();
      setThemeState(resolved);
      document.documentElement.dataset.theme = resolved;
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const setTheme = useCallback(
    (next: ThemeMode, notify = true) => {
      setThemeState(next);
      document.documentElement.dataset.theme = next;
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignorer si stockage bloqué
      }
      if (notify) {
        const label = fr.themes[next].toLowerCase();
        toast(`Thème « ${label} » activé`);
      }
    },
    [toast],
  );

  // Session state
  const [actor, setActor] = useState<ActorContext>(initialActor ?? DEFAULT_PUBLIC_ACTOR);
  const [loadingSession, setLoadingSession] = useState<boolean>(!initialActor);
  const [switchingRole, setSwitchingRole] = useState<boolean>(false);
  const [demoModeEnabled, setDemoModeEnabled] = useState<boolean>(true);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/demo", {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        actor?: ActorContext;
        capabilities?: { demoModeEnabled?: boolean };
      };
      if (data.actor) {
        setActor(data.actor);
      }
      if (typeof data.capabilities?.demoModeEnabled === "boolean") {
        setDemoModeEnabled(data.capabilities.demoModeEnabled);
      }
    } catch {
      // Silencieux si réseau absent : on conserve l'état courant
    } finally {
      setLoadingSession(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshSession();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshSession]);

  const switchRole = useCallback(
    async (
      role: UserRole,
      communityId?: string,
      options?: SwitchRoleOptions,
    ): Promise<boolean> => {
      try {
        setSwitchingRole(true);
        const res = await fetch("/api/auth/demo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(communityId ? { role, communityId } : { role }),
        });

        if (!res.ok) {
          if (!options?.silent) {
            toast("Impossible de changer de rôle pour le moment.");
          }
          return false;
        }

        const data = (await res.json()) as { actor?: ActorContext };
        if (data.actor) {
          setActor(data.actor);
          if (!options?.silent) {
            toast(`Rôle actif : ${fr.roles[data.actor.role]}`);
          }
          if (!options?.skipRefresh) {
            router.refresh();
          }
          return true;
        }
        return false;
      } catch {
        if (!options?.silent) {
          toast("Erreur réseau lors du changement de rôle.");
        }
        return false;
      } finally {
        setSwitchingRole(false);
      }
    },
    [router, toast],
  );

  // Demo, Presentation, Tour & Search state
  const [presentationMode, setPresentationModeState] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [tourVoiceEnabled, setTourVoiceEnabled] = useState(true);
  const [tourSpeaking, setTourSpeaking] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const speechSupported = useMemo(
    () => typeof window !== "undefined" && isSpeechSynthesisSupported(),
    [],
  );

  useEffect(() => {
    return () => {
      stopTourSpeech();
    };
  }, []);

  const narrateStep = useCallback((script: string) => {
    speakTourText(script, {
      onStart: () => setTourSpeaking(true),
      onEnd: () => setTourSpeaking(false),
    });
  }, []);

  const setPresentationMode = useCallback((value: boolean) => {
    setPresentationModeState(value);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.presentation = value ? "true" : "false";
    }
  }, []);

  const togglePresentationMode = useCallback(() => {
    setPresentationMode(!presentationMode);
    toast(
      !presentationMode
        ? "Mode présentation activé (typographie agrandie)"
        : "Mode présentation désactivé",
    );
  }, [presentationMode, setPresentationMode, toast]);

  const goToTourStep = useCallback(
    async (stepIndex: number, voiceOnOverride?: boolean) => {
      const clamped = Math.max(0, Math.min(stepIndex, DEMO_TOUR_STEPS.length - 1));
      const step = DEMO_TOUR_STEPS[clamped];
      if (!step) return;
      setTourStep(clamped);

      const shouldSpeak = voiceOnOverride ?? tourVoiceEnabled;
      if (shouldSpeak) {
        narrateStep(step.voiceScript);
      } else {
        stopTourSpeech();
        setTourSpeaking(false);
      }

      let roleChanged = false;
      if (step.targetRole && step.targetRole !== actor.role) {
        roleChanged = await switchRole(step.targetRole, undefined, {
          silent: true,
          skipRefresh: true,
        });
      }

      if (
        typeof window !== "undefined" &&
        window.location.pathname === step.href
      ) {
        if (roleChanged) {
          router.refresh();
        }
      } else {
        router.push(step.href);
      }
    },
    [actor.role, narrateStep, router, switchRole, tourVoiceEnabled],
  );

  const startTour = useCallback(() => {
    setTourActive(true);
    void goToTourStep(0, tourVoiceEnabled);
  }, [goToTourStep, tourVoiceEnabled]);

  const stopTour = useCallback(() => {
    stopTourSpeech();
    setTourSpeaking(false);
    setTourActive(false);
  }, []);

  const nextTourStep = useCallback(() => {
    if (tourStep >= DEMO_TOUR_STEPS.length - 1) {
      stopTourSpeech();
      setTourSpeaking(false);
      setTourActive(false);
      toast("Visite guidée terminée.");
      return;
    }
    void goToTourStep(tourStep + 1);
  }, [goToTourStep, toast, tourStep]);

  const prevTourStep = useCallback(() => {
    if (tourStep <= 0) return;
    void goToTourStep(tourStep - 1);
  }, [goToTourStep, tourStep]);

  const toggleTourVoice = useCallback(() => {
    const next = !tourVoiceEnabled;
    setTourVoiceEnabled(next);
    if (!next) {
      stopTourSpeech();
      setTourSpeaking(false);
      return;
    }
    const current = DEMO_TOUR_STEPS[tourStep];
    if (tourActive && current) {
      narrateStep(current.voiceScript);
    }
  }, [narrateStep, tourActive, tourStep, tourVoiceEnabled]);

  const replayTourVoice = useCallback(() => {
    const current = DEMO_TOUR_STEPS[tourStep];
    if (!current) return;
    setTourVoiceEnabled(true);
    narrateStep(current.voiceScript);
  }, [narrateStep, tourStep]);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const toggleSearch = useCallback(() => setSearchOpen((v) => !v), []);

  // Global keyboard shortcuts (Ctrl/Cmd + K, N, Escape)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
        return;
      }

      if (event.key === "Escape") {
        if (searchOpen) {
          setSearchOpen(false);
          return;
        }
        if (tourActive) {
          stopTour();
          return;
        }
      }

      if (
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "n" &&
        !isEditableElement(event.target) &&
        !searchOpen
      ) {
        if (actor.role === "admin") {
          event.preventDefault();
          router.push("/admin?newEvent=1");
        } else if (actor.role === "member") {
          event.preventDefault();
          router.push("/contribuer");
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [actor.role, router, searchOpen, stopTour, tourActive]);

  // Enregistrement Service Worker PWA en production
  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production"
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  const toastValue = useMemo<ToastContextValue>(
    () => ({ currentToast, toast, dismissToast }),
    [currentToast, toast, dismissToast],
  );

  const themeValue = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme }),
    [theme, setTheme],
  );

  const sessionValue = useMemo<SessionContextValue>(
    () => ({
      actor,
      loading: loadingSession,
      switching: switchingRole,
      demoModeEnabled,
      switchRole,
      refreshSession,
    }),
    [actor, demoModeEnabled, loadingSession, refreshSession, switchRole, switchingRole],
  );

  const demoValue = useMemo<DemoContextValue>(
    () => ({
      presentationMode,
      setPresentationMode,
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
      goToTourStep,
      toggleTourVoice,
      replayTourVoice,
      searchOpen,
      openSearch,
      closeSearch,
      toggleSearch,
    }),
    [
      closeSearch,
      goToTourStep,
      nextTourStep,
      openSearch,
      presentationMode,
      prevTourStep,
      replayTourVoice,
      searchOpen,
      setPresentationMode,
      speechSupported,
      startTour,
      stopTour,
      togglePresentationMode,
      toggleSearch,
      toggleTourVoice,
      tourActive,
      tourSpeaking,
      tourStep,
      tourVoiceEnabled,
    ],
  );

  return (
    <LazyMotion features={loadDomAnimation}>
      <MotionConfig reducedMotion="user">
        <ToastContext.Provider value={toastValue}>
          <ThemeContext.Provider value={themeValue}>
            <SessionContext.Provider value={sessionValue}>
              <DemoContext.Provider value={demoValue}>{children}</DemoContext.Provider>
            </SessionContext.Provider>
          </ThemeContext.Provider>
        </ToastContext.Provider>
      </MotionConfig>
    </LazyMotion>
  );
}
