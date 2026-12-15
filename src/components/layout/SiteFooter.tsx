import React from "react";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="no-print mt-10 border-t border-[var(--line)] py-8 pb-24 text-sm text-[var(--mute)]">
      <div className="wrap flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="font-medium text-[var(--txt)]">
            Sankofa · Portail des communautés de l&apos;Institut français du Togo (Lomé)
          </p>
          <p className="max-w-[75ch] text-xs leading-relaxed text-[var(--mute)]">
            Communautés et événements phares issus de sources publiques (IFT Lomé, GDG Lomé,
            Python Togo, TIS, TDev, TIDD, WoeLab) · Fiche « Programme Test IFT (Démo) »,
            conventions et indicateurs démographiques simulés pour la démonstration · Licence
            MIT.
          </p>
        </div>

        <nav aria-label="Liens d'information" className="flex flex-wrap items-center gap-4">
          <Link
            href="/confidentialite"
            className="text-[var(--mute)] underline-offset-4 hover:text-[var(--txt)] hover:underline"
          >
            Confidentialité (Loi n° 2019-014 &amp; RGPD)
          </Link>
          <Link
            href="/impact"
            className="text-[var(--mute)] underline-offset-4 hover:text-[var(--txt)] hover:underline"
          >
            Bilan d&apos;impact
          </Link>
          <Link
            href="/contribuer"
            className="text-[var(--mute)] underline-offset-4 hover:text-[var(--txt)] hover:underline"
          >
            Contribuer
          </Link>
        </nav>
      </div>
    </footer>
  );
}
