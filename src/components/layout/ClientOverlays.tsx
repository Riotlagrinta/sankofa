"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useDemo, useSession, useToast } from "@/components/providers/AppProviders";

const LazyDemoControlBar = dynamic(
  () => import("@/components/demo/DemoControlBar").then((mod) => mod.DemoControlBar),
  { ssr: false },
);

const LazyMemorySearchDialogSlot = dynamic(
  () =>
    import("@/components/layout/MemorySearchDialogSlot").then(
      (mod) => mod.MemorySearchDialogSlot,
    ),
  { ssr: false },
);

const LazyToastHost = dynamic(
  () => import("@/components/layout/ToastHost").then((mod) => mod.ToastHost),
  { ssr: false },
);

export function ClientOverlays() {
  const { searchOpen } = useDemo();
  const { demoModeEnabled } = useSession();
  const { currentToast } = useToast();

  return (
    <>
      {demoModeEnabled ? <LazyDemoControlBar /> : null}
      {currentToast ? <LazyToastHost /> : null}
      {searchOpen ? <LazyMemorySearchDialogSlot /> : null}
    </>
  );
}
