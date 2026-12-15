"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Contrast, Menu, Moon, Search, ShieldCheck, Sun, X, type LucideIcon } from "lucide-react";
import {
  useDemo,
  useSession,
  useTheme,
  type ThemeMode,
} from "@/components/providers/AppProviders";
import { fr } from "@/lib/i18n/fr";

interface NavItem {
  href: string;
  label: string;
  matchPrefix?: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: fr.nav.home },
  { href: "/communautes", label: fr.nav.communities, matchPrefix: "/communautes" },
  { href: "/agenda", label: fr.nav.agenda, matchPrefix: "/agenda" },
  { href: "/impact", label: fr.nav.impact, matchPrefix: "/impact" },
  { href: "/admin", label: fr.nav.admin, matchPrefix: "/admin" },
];

const THEME_OPTIONS: Array<{
  value: ThemeMode;
  label: string;
  ariaLabel: string;
  Icon: LucideIcon;
}> = [
  { value: "light", label: fr.themes.light, ariaLabel: "Thème Clair", Icon: Sun },
  { value: "dark", label: fr.themes.dark, ariaLabel: "Thème Sombre", Icon: Moon },
  { value: "black", label: fr.themes.black, ariaLabel: "Thème Noir AMOLED", Icon: Contrast },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { actor } = useSession();
  const { openSearch } = useDemo();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isNavActive = (item: NavItem) => {
    if (item.href === "/") return pathname === "/";
    return pathname.startsWith(item.matchPrefix ?? item.href);
  };

  const roleBadgeColor =
    actor.role === "admin"
      ? "bg-[var(--palme)]/20 text-[#3DD598] border-[var(--palme)]/40"
      : actor.role === "direction"
        ? "bg-[var(--accent)]/20 text-[#7BA4FF] border-[var(--accent)]/40"
        : actor.role === "member"
          ? "bg-[var(--orange)]/20 text-[#F5B041] border-[var(--orange)]/40"
          : "bg-[var(--card)] text-[var(--mute)] border-[var(--line)]";

  return (
    <header className="no-print border-b border-[var(--line)] bg-[var(--bg)]/95 backdrop-blur-sm">
      <div className="mx-auto flex min-h-[68px] max-w-[1220px] flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-5 md:flex-nowrap">
        <Link
          href="/"
          className="flex min-h-[44px] shrink-0 items-center gap-2.5 font-display text-[1.05rem] font-extrabold text-[var(--txt)] no-underline"
        >
          <span
            aria-hidden="true"
            className="grid h-[32px] w-[32px] shrink-0 place-items-center rounded-[8px] bg-[var(--accent)] font-display text-[0.72rem] font-extrabold text-white"
          >
            {fr.brand.shortCode}
          </span>
          <span className="leading-tight whitespace-nowrap">
            Sankofa{" "}
            <span className="hidden font-normal text-[var(--mute)] xl:inline">
              · IFT Lomé
            </span>
          </span>
        </Link>

        {/* Actions desktop + toggle mobile */}
        <div className="flex shrink-0 items-center gap-2 md:order-3">
          <button
            type="button"
            onClick={openSearch}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-sm font-medium text-[var(--txt)] whitespace-nowrap transition-colors hover:border-[var(--accent)]"
            aria-label="Rechercher dans la mémoire des communautés (Ctrl K)"
          >
            <Search className="h-4 w-4 text-[var(--mute)]" aria-hidden="true" />
            <span className="hidden lg:inline">Rechercher</span>
            <kbd className="hidden rounded border border-[var(--line)] px-1.5 py-0.5 text-[0.7rem] font-medium text-[var(--mute)] xl:inline">
              Ctrl K
            </kbd>
          </button>

          <div
            className="hidden shrink-0 items-center gap-0.5 rounded-full border border-[var(--line)] bg-[var(--card)] p-1 sm:flex"
            role="group"
            aria-label="Choisir le thème"
          >
            {THEME_OPTIONS.map((opt) => {
              const active = theme === opt.value;
              const Icon = opt.Icon;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTheme(opt.value, true)}
                  aria-pressed={active}
                  aria-label={opt.ariaLabel}
                  title={opt.ariaLabel}
                  className={`inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full border-0 transition-colors ${
                    active
                      ? "bg-[var(--accent)] text-white"
                      : "bg-transparent text-[var(--mute)] hover:text-[var(--txt)]"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <span
            className={`hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold lg:inline-flex ${roleBadgeColor}`}
            title={`Session active : ${actor.fullName}`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{fr.roles[actor.role]}</span>
          </span>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-nav"
            aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--card)] text-[var(--txt)] md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Navigation desktop */}
        <nav
          aria-label="Navigation principale"
          className="hidden shrink-0 items-center gap-1 md:order-2 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[40px] items-center rounded-full px-3 py-1.5 text-[0.88rem] font-medium whitespace-nowrap no-underline transition-colors ${
                  active
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--mute)] hover:bg-[var(--card)] hover:text-[var(--txt)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Menu mobile repliable (>= 44px cibles) */}
      {mobileMenuOpen ? (
        <div
          id="mobile-primary-nav"
          className="wrap border-t border-[var(--line)] py-3 md:hidden"
        >
          <nav aria-label="Navigation mobile" className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const active = isNavActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold no-underline ${
                    active
                      ? "bg-[var(--accent)] text-white"
                      : "bg-[var(--card)] text-[var(--txt)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
            <div
              className="flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--card)] p-1"
              role="group"
              aria-label="Choisir le thème"
            >
              {THEME_OPTIONS.map((opt) => {
                const active = theme === opt.value;
                const Icon = opt.Icon;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTheme(opt.value, true)}
                    aria-pressed={active}
                    aria-label={opt.ariaLabel}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${
                      active
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--mute)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${roleBadgeColor}`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{fr.roles[actor.role]}</span>
            </span>
          </div>
        </div>
      ) : null}
    </header>
  );
}
