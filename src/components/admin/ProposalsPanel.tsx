"use client";

import React, { useState } from "react";
import { Check, Inbox, X } from "lucide-react";
import { useToast } from "@/components/providers/AppProviders";
import type { Community, CommunityProposal } from "@/types/domain";

export interface ProposalsPanelProps {
  proposals: CommunityProposal[];
  communities: Community[];
  isAdmin: boolean;
  onProposalsChange: (next: CommunityProposal[]) => void;
}

export function ProposalsPanel({
  proposals,
  communities,
  isAdmin,
  onProposalsChange,
}: ProposalsPanelProps) {
  const { toast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  const comMap = new Map(communities.map((c) => [c.id, c]));

  const handleDecision = async (
    proposal: CommunityProposal,
    decision: "approved" | "rejected",
  ) => {
    const com = comMap.get(proposal.communityId);
    if (!isAdmin || !com || busyId) return;
    setBusyId(proposal.id);

    try {
      const res = await fetch(
        `/api/communities/${encodeURIComponent(com.slug)}/proposals`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ proposalId: proposal.id, decision }),
        },
      );
      const data = (await res.json().catch(() => null)) as {
        proposal?: CommunityProposal;
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.proposal) {
        toast(data?.error?.message ?? "Action impossible sur cette proposition.");
        return;
      }

      onProposalsChange(
        proposals.map((p) => (p.id === proposal.id ? data.proposal! : p)),
      );
      toast(
        decision === "approved"
          ? "Proposition approuvée et appliquée."
          : "Proposition rejetée.",
      );
    } catch {
      toast("Erreur réseau.");
    } finally {
      setBusyId(null);
    }
  };

  if (proposals.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--card)] p-8 text-center text-sm text-[var(--mute)]">
        <Inbox className="mx-auto mb-2 h-6 w-6 text-[var(--accent)]" aria-hidden="true" />
        Aucune proposition communautaire en attente.
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {proposals.map((prop) => {
        const com = comMap.get(prop.communityId);
        return (
          <article
            key={prop.id}
            className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="font-display text-sm text-[var(--txt)]">
                  {com?.name ?? "Communauté"} ·{" "}
                  {prop.proposalType === "profile_update"
                    ? "Mise à jour fiche"
                    : prop.proposalType === "new_event"
                      ? "Proposition événement"
                      : "Dépôt photo"}
                </strong>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold ${
                    prop.status === "approved"
                      ? "bg-[var(--palme)]/20 text-[#3DD598]"
                      : prop.status === "rejected"
                        ? "bg-[var(--alert)]/20 text-[#FCA5A5]"
                        : "bg-[var(--orange)]/20 text-[#F5B041]"
                  }`}
                >
                  {prop.status}
                </span>
              </div>

              <p className="m-0 text-xs text-[var(--mute)]">
                Soumis par {prop.submittedByEmail} · {prop.createdAt.slice(0, 10)}
              </p>

              <pre className="m-0 max-h-[140px] overflow-auto rounded-xl border border-[var(--line)] bg-[var(--bg)]/50 p-2.5 font-sans text-xs text-[var(--txt)]">
                {JSON.stringify(prop.payload, null, 2)}
              </pre>
            </div>

            {isAdmin && prop.status === "pending" ? (
              <div className="flex flex-wrap gap-2 border-t border-[var(--line)] pt-3">
                <button
                  type="button"
                  disabled={busyId === prop.id}
                  onClick={() => void handleDecision(prop, "approved")}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--palme)] px-3.5 text-xs font-semibold text-white"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Approuver</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === prop.id}
                  onClick={() => void handleDecision(prop, "rejected")}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--line)] px-3.5 text-xs font-semibold text-[var(--txt)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Rejeter</span>
                </button>
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
