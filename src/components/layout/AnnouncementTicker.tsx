"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Pause, Play } from "lucide-react";
import type { TickerMessage } from "@/types/domain";

interface AnnouncementTickerProps {
  messages: TickerMessage[];
}

export function AnnouncementTicker({ messages }: AnnouncementTickerProps) {
  const [paused, setPaused] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefersReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!prefersReduced || paused || messages.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % messages.length);
    }, 5000);
    return () => window.clearInterval(id);
  }, [messages.length, paused, prefersReduced]);

  if (messages.length === 0) return null;

  const currentMessage = messages[activeIndex % messages.length];

  const renderItem = (item: TickerMessage, hiddenFromAT: boolean) => {
    const isInternal = item.href.startsWith("/");
    const content = (
      <>
        <span
          aria-hidden="true"
          className="mr-2.5 inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--gold)] align-middle"
        />
        <span>{item.text}</span>
      </>
    );

    const className =
      "inline-flex items-center whitespace-nowrap text-[#F2F6FF] no-underline hover:text-white hover:underline focus-visible:outline-[var(--gold)]";

    if (isInternal) {
      return (
        <Link
          key={`${hiddenFromAT ? "dup" : "main"}-${item.id}`}
          href={item.href}
          tabIndex={hiddenFromAT ? -1 : undefined}
          className={className}
        >
          {content}
        </Link>
      );
    }

    return (
      <a
        key={`${hiddenFromAT ? "dup" : "main"}-${item.id}`}
        href={item.href}
        tabIndex={hiddenFromAT ? -1 : undefined}
        className={className}
      >
        {content}
      </a>
    );
  };

  return (
    <div
      className="sankofa-ticker no-print"
      role="region"
      aria-label="Annonces de l'Institut français du Togo"
      data-paused={paused ? "true" : "false"}
    >
      <div className="sankofa-ticker-view">
        {prefersReduced && currentMessage ? (
          <div className="px-4 text-sm font-medium">
            {renderItem(currentMessage, false)}
          </div>
        ) : (
          <div className="sankofa-ticker-track">
            <div className="flex gap-14 pr-14">
              {messages.map((item) => renderItem(item, false))}
            </div>
            <div className="flex gap-14 pr-14" aria-hidden="true">
              {messages.map((item) => renderItem(item, true))}
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-pressed={paused}
        aria-label={paused ? "Reprendre le défilement des annonces" : "Mettre en pause les annonces"}
        className="mx-3 inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-[#F2F6FF] transition-colors hover:bg-white/20"
      >
        {paused ? (
          <>
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lecture</span>
          </>
        ) : (
          <>
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pause</span>
          </>
        )}
      </button>
    </div>
  );
}
