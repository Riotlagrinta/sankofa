import { describe, expect, it } from "vitest";
import { pickBestFrenchVoice } from "@/lib/voice/tour-narrator";

function makeVoice(
  name: string,
  lang: string,
  options?: { localService?: boolean; default?: boolean },
): SpeechSynthesisVoice {
  return {
    voiceURI: name,
    name,
    lang,
    localService: options?.localService ?? true,
    default: options?.default ?? false,
  };
}

describe("pickBestFrenchVoice", () => {
  it("retourne null s'il n'y a aucune voix française", () => {
    const voices = [
      makeVoice("Google US English", "en-US", { localService: false }),
      makeVoice("Microsoft Hazel", "en-GB"),
    ];
    expect(pickBestFrenchVoice(voices)).toBeNull();
  });

  it("privilégie une voix naturelle fr-FR par rapport à une voix générique", () => {
    const voices = [
      makeVoice("eSpeak French", "fr"),
      makeVoice("Microsoft Denise Online (Natural) - French (France)", "fr-FR", {
        localService: false,
      }),
      makeVoice("Amelie", "fr-CA"),
    ];
    const picked = pickBestFrenchVoice(voices);
    expect(picked?.name).toContain("Denise");
  });
});
