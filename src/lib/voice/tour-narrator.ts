"use client";

export interface SpeakOptions {
  onStart?: () => void;
  onEnd?: () => void;
}

let activeUtteranceId = 0;

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined"
  );
}

export function pickBestFrenchVoice(
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;

  const frenchVoices = voices.filter((v) =>
    v.lang.toLowerCase().startsWith("fr"),
  );
  if (frenchVoices.length === 0) return null;

  const scoreVoice = (voice: SpeechSynthesisVoice): number => {
    let score = 0;
    const lang = voice.lang.toLowerCase();
    const name = voice.name.toLowerCase();

    if (lang === "fr-fr") score += 40;
    else if (lang.startsWith("fr-")) score += 25;

    if (/natural|online|neural|google|microsoft|denise|henri|hortense|thomas|amelie/.test(name)) {
      score += 30;
    }
    if (!voice.localService) score += 10;
    if (voice.default) score += 5;
    return score;
  };

  return [...frenchVoices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] ?? null;
}

export function stopTourSpeech(): void {
  activeUtteranceId += 1;
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Certains environnements restreints peuvent bloquer speechSynthesis
  }
}

export function speakTourText(text: string, options?: SpeakOptions): boolean {
  if (!isSpeechSynthesisSupported()) {
    options?.onEnd?.();
    return false;
  }

  const trimmed = text.trim();
  if (!trimmed) {
    options?.onEnd?.();
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    activeUtteranceId += 1;
    const currentId = activeUtteranceId;

    synth.cancel();

    const utterance = new window.SpeechSynthesisUtterance(trimmed);
    utterance.lang = "fr-FR";
    utterance.rate = 1.02;
    utterance.pitch = 1.0;

    const assignVoice = () => {
      const voice = pickBestFrenchVoice(synth.getVoices());
      if (voice) {
        utterance.voice = voice;
      }
    };

    assignVoice();

    utterance.onstart = () => {
      if (currentId !== activeUtteranceId) return;
      options?.onStart?.();
    };
    utterance.onend = () => {
      if (currentId !== activeUtteranceId) return;
      options?.onEnd?.();
    };
    utterance.onerror = () => {
      if (currentId !== activeUtteranceId) return;
      options?.onEnd?.();
    };

    // Si les voix sont chargées de façon asynchrone au premier appel
    if (synth.getVoices().length === 0 && "onvoiceschanged" in synth) {
      const handleVoicesChanged = () => {
        assignVoice();
        synth.removeEventListener("voiceschanged", handleVoicesChanged);
      };
      synth.addEventListener("voiceschanged", handleVoicesChanged);
    }

    synth.speak(utterance);
    return true;
  } catch {
    options?.onEnd?.();
    return false;
  }
}
