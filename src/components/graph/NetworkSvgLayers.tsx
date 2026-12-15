import React from "react";
import { IFT_CENTER_X, IFT_CENTER_Y } from "./network-utils";

export const NODE_SHEEN_GRADIENT_ID = "sankofa-node-sheen";

/**
 * Shared SVG definitions (volume sheen radialGradient) and subtle institutional
 * concentric rings centered on the IFT pole for both SSR and force-directed views.
 */
export function NetworkSvgDefsAndRings() {
  return (
    <>
      <defs>
        <radialGradient id={NODE_SHEEN_GRADIENT_ID} cx="32%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#071536" stopOpacity="0.22" />
        </radialGradient>
      </defs>
      <g aria-hidden="true" pointerEvents="none">
        <circle
          cx={IFT_CENTER_X}
          cy={IFT_CENTER_Y}
          r={112}
          fill="none"
          stroke="var(--net-ring)"
          strokeWidth={1}
          strokeDasharray="4 6"
        />
        <circle
          cx={IFT_CENTER_X}
          cy={IFT_CENTER_Y}
          r={178}
          fill="none"
          stroke="var(--net-ring)"
          strokeWidth={1}
          strokeDasharray="4 6"
        />
      </g>
    </>
  );
}
