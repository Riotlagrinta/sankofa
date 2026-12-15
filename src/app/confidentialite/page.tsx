import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, EyeOff, FileCheck2, Lock, ShieldCheck, UserCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Confidentialité & Protection des données",
  description:
    "Politique de protection des données personnelles du portail Sankofa (IFT Lomé) conforme à la loi togolaise n° 2019-014 et au RGPD.",
};

export default function ConfidentialitePage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 py-4">
      <div className="space-y-3">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center gap-2 text-sm font-medium text-[var(--mute)] no-underline hover:text-[var(--txt)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Retour à l&apos;accueil</span>
        </Link>
        <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          Confidentialité et protection des données
        </h1>
        <p className="text-base text-[var(--mute)]">
          Engagement de l&apos;Institut français du Togo (Lomé) pour la mémoire des
          communautés : transparence claire, collecte minimale et respect de la vie
          privée.
        </p>
      </div>

      <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-[var(--palme)]" aria-hidden="true" />
          <h2 className="m-0 font-display text-lg font-bold">
            1. Cadre légal applicable (Togo &amp; Europe)
          </h2>
        </div>
        <p className="m-0 text-sm leading-relaxed text-[var(--mute)]">
          Les traitements réalisés sur le portail Sankofa respectent la{" "}
          <strong className="text-[var(--txt)]">
            loi togolaise n° 2019-014 du 29 octobre 2019
          </strong>{" "}
          relative à la protection des données à caractère personnel (contrôlée par
          l&apos;IPDCP) ainsi que les principes du{" "}
          <strong className="text-[var(--txt)]">Règlement Général sur la Protection des Données (RGPD)</strong>.
        </p>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 space-y-2.5">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="m-0 font-display text-base font-bold">
              2. Minimisation des données
            </h2>
          </div>
          <p className="m-0 text-sm leading-relaxed text-[var(--mute)]">
            Lors d&apos;une inscription ou d&apos;un émargement QR, seules les
            informations strictement utiles sont demandées : nom d&apos;affichage pour
            la liste d&apos;accueil, adresse e-mail chiffrée (empreinte SHA-256 pour éviter
            les doublons), tranche d&apos;âge et genre pour le suivi des objectifs
            d&apos;inclusion.
          </p>
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 space-y-2.5">
          <div className="flex items-center gap-2">
            <EyeOff className="h-5 w-5 text-[var(--orange)]" aria-hidden="true" />
            <h2 className="m-0 font-display text-base font-bold">
              3. Seuil d&apos;anonymat statistique (≥ 5)
            </h2>
          </div>
          <p className="m-0 text-sm leading-relaxed text-[var(--mute)]">
            Aucun croisement démographique (tranche d&apos;âge × genre) n&apos;est
            affiché publiquement ou à la direction si une cellule compte moins de{" "}
            <strong className="text-[var(--txt)]">5 personnes</strong>. Les données sont
            automatiquement masquées pour empêcher toute ré-identification indirecte.
          </p>
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 space-y-2.5">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-[var(--palme)]" aria-hidden="true" />
            <h2 className="m-0 font-display text-base font-bold">
              4. Consentement aux photos et médias
            </h2>
          </div>
          <p className="m-0 text-sm leading-relaxed text-[var(--mute)]">
            Aucune photographie d&apos;atelier ou de participant n&apos;est publiée sans
            confirmation explicite du consentement à l&apos;image et validation par
            l&apos;équipe IFT. Chaque média peut être retiré à tout moment sur simple
            demande.
          </p>
        </section>

        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-5 space-y-2.5">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="m-0 font-display text-base font-bold">
              5. Accès strict &amp; conventions confidentielles
            </h2>
          </div>
          <p className="m-0 text-sm leading-relaxed text-[var(--mute)]">
            Les listes nominatives et les conventions juridiques sont strictement
            réservées aux administrateurs habilités de l&apos;IFT. Les visiteurs publics
            et la direction ne consultent que des bilans agrégés et fiches validées.
          </p>
        </section>
      </div>

      <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-6 space-y-3">
        <h2 className="m-0 font-display text-lg font-bold">
          6. Vos droits (accès, rectification, suppression)
        </h2>
        <p className="m-0 text-sm leading-relaxed text-[var(--mute)]">
          Conformément à la loi togolaise n° 2019-014 et au RGPD, vous disposez d&apos;un
          droit d&apos;accès, de rectification, d&apos;opposition et de suppression de vos
          données personnelles. Vous pouvez exercer ce droit directement auprès de
          l&apos;accueil de l&apos;Institut français du Togo (Lomé) ou par courriel à{" "}
          <a
            href="mailto:donnees@ift-lome.tg"
            className="font-semibold text-[var(--accent)] underline"
          >
            donnees@ift-lome.tg
          </a>
          .
        </p>
        <p className="m-0 text-xs text-[var(--mute)]">
          Durée de conservation des données nominatives d&apos;inscription : 24 mois après
          le dernier événement suivi. Les statistiques anonymisées sont archivées pour la
          mémoire institutionnelle.
        </p>
      </section>
    </article>
  );
}
