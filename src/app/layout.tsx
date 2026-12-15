import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";
import { AnnouncementTicker } from "@/components/layout/AnnouncementTicker";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { ClientOverlays } from "@/components/layout/ClientOverlays";
import { getActorContext } from "@/lib/auth/session";
import { getRepository } from "@/lib/db/repository";
import type { ActorContext, TickerMessage } from "@/types/domain";

const sora = Sora({
  subsets: ["latin"],
  weight: ["500", "700", "800"],
  variable: "--font-sora",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Sankofa — Mémoire des communautés · IFT Lomé",
    template: "%s · Sankofa IFT Lomé",
  },
  description:
    "Portail des communautés tech, agenda, conventions et mémoire d'impact de l'Institut français du Togo à Lomé.",
  applicationName: "Sankofa IFT Lomé",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.svg", type: "image/svg+xml" },
      { url: "/icons/icon-512.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icons/icon-192.svg", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1F4B" },
  ],
  width: "device-width",
  initialScale: 1,
};

const ANTI_FLASH_THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('ift-theme');if(t!=='light'&&t!=='dark'&&t!=='black'){t=window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='dark';}})();`;

const FALLBACK_TICKER_MESSAGES: TickerMessage[] = [
  {
    id: "tk-fallback-1",
    text: "Atelier « premiers pas en IA » à la Médiathèque de l'IFT",
    href: "/agenda",
  },
  {
    id: "tk-fallback-2",
    text: "Posez vos questions aux archives avec Ctrl K",
    href: "/impact",
  },
];

const FALLBACK_ACTOR: ActorContext = {
  userId: null,
  role: "public",
  fullName: "Visiteur public",
  email: null,
  communityId: null,
  isDemo: true,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialActor: ActorContext = FALLBACK_ACTOR;
  let tickerMessages: TickerMessage[] = FALLBACK_TICKER_MESSAGES;

  try {
    const [actor, publicSettings] = await Promise.all([
      getActorContext(),
      getRepository().getPublicSettings(),
    ]);
    initialActor = actor;
    if (publicSettings.tickerMessages.length > 0) {
      const isStaff = actor.role === "admin" || actor.role === "direction";
      tickerMessages = isStaff
        ? publicSettings.tickerMessages
        : publicSettings.tickerMessages.filter(
            (msg) => msg.href !== "/admin" && !/convention/i.test(msg.text),
          );
    }
  } catch {
    // Repli gracieux vers les valeurs par défaut si la session/DB est indisponible
  }

  return (
    <html
      lang="fr"
      className={`${sora.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: ANTI_FLASH_THEME_SCRIPT }}
        />
      </head>
      <body className="min-h-screen antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
        >
          Aller au contenu principal
        </a>

        <AppProviders initialActor={initialActor}>
          <AnnouncementTicker messages={tickerMessages} />
          <SiteHeader />
          <main id="main" className="wrap min-h-[70vh] py-6">
            {children}
          </main>
          <SiteFooter />
          <ClientOverlays />
        </AppProviders>
      </body>
    </html>
  );
}
