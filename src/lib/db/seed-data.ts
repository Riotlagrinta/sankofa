import { computeCommunityHealthScore } from "@/lib/health-score";
import type {
  AILog,
  AuditLog,
  Checkin,
  Community,
  CommunityProposal,
  Convention,
  ConventionComputedStatus,
  EventItem,
  EventReport,
  Goal,
  MediaItem,
  NotificationItem,
  Participant,
  PortalSettings,
  Registration,
  ReportVersion,
  SyncLog,
} from "@/types/domain";

export const SEED_IDS = {
  communities: {
    ia: "11111111-1111-4111-8111-111111111101",
    web: "11111111-1111-4111-8111-111111111102",
    design: "11111111-1111-4111-8111-111111111103",
    cyber: "11111111-1111-4111-8111-111111111104",
    devGirls: "11111111-1111-4111-8111-111111111105",
    startup: "11111111-1111-4111-8111-111111111106",
    openSource: "11111111-1111-4111-8111-111111111107",
    impact: "11111111-1111-4111-8111-111111111108",
    nunya: "11111111-1111-4111-8111-111111111109",
  },
  events: {
    ev01: "22222222-2222-4222-8222-222222222201",
    ev02: "22222222-2222-4222-8222-222222222202",
    ev03: "22222222-2222-4222-8222-222222222203",
    ev04: "22222222-2222-4222-8222-222222222204",
    ev05: "22222222-2222-4222-8222-222222222205",
    ev06: "22222222-2222-4222-8222-222222222206",
    ev07: "22222222-2222-4222-8222-222222222207",
    ev08: "22222222-2222-4222-8222-222222222208",
    ev09: "22222222-2222-4222-8222-222222222209",
    ev10: "22222222-2222-4222-8222-222222222210",
    ev11: "22222222-2222-4222-8222-222222222211",
    ev12: "22222222-2222-4222-8222-222222222212",
    ev13: "22222222-2222-4222-8222-222222222213",
    ev14: "22222222-2222-4222-8222-222222222214",
  },
  reports: {
    rep01: "33333333-3333-4333-8333-333333333301",
    rep02: "33333333-3333-4333-8333-333333333302",
    rep03: "33333333-3333-4333-8333-333333333303",
    rep04: "33333333-3333-4333-8333-333333333304",
    rep05: "33333333-3333-4333-8333-333333333305",
    rep06: "33333333-3333-4333-8333-333333333306",
    rep07: "33333333-3333-4333-8333-333333333307",
    rep08: "33333333-3333-4333-8333-333333333308",
    rep09: "33333333-3333-4333-8333-333333333309",
  },
  conventions: {
    convIa: "44444444-4444-4444-8444-444444444401",
    convCyber: "44444444-4444-4444-8444-444444444402",
    convDesign: "44444444-4444-4444-8444-444444444403",
    convImpact: "44444444-4444-4444-8444-444444444404",
    convDemoNegotiating: "44444444-4444-4444-8444-444444444405",
    convGdg: "44444444-4444-4444-8444-444444444406",
  },
} as const;

export interface SankofaStoreState {
  communities: Community[];
  events: EventItem[];
  reports: EventReport[];
  reportVersions: ReportVersion[];
  conventions: Convention[];
  participants: Participant[];
  registrations: Registration[];
  checkins: Checkin[];
  goals: Goal[];
  notifications: NotificationItem[];
  media: MediaItem[];
  proposals: CommunityProposal[];
  settings: PortalSettings;
  aiLogs: AILog[];
  auditLogs: AuditLog[];
  syncLogs: SyncLog[];
  notionMirror: {
    lastSyncedAt: string;
    pages: Record<string, { entity: string; title: string; lastEditedAt: string; payload: Record<string, unknown> }>;
  };
}

function addDaysIso(base: Date, days: number, hour = 9): string {
  const d = new Date(base.getTime() + days * 86_400_000);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
}

function addDaysDateOnly(base: Date, days: number): string {
  const d = new Date(base.getTime() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

export function computeConventionStatusFields(
  convention: Pick<Convention, "startsAt" | "expiresAt" | "statusOverride">,
  now = new Date(),
): { computedStatus: ConventionComputedStatus; daysRemaining: number } {
  // Date du jour en Africa/Lome (UTC+0 toute l'année)
  const todayStr = now.toISOString().slice(0, 10);
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  const expiresMs = Date.parse(`${convention.expiresAt}T00:00:00Z`);
  const daysRemaining = Math.round((expiresMs - todayMs) / 86_400_000);

  let computedStatus: ConventionComputedStatus = "active";
  if (convention.statusOverride === "archived") {
    computedStatus = "archived";
  } else if (convention.statusOverride === "negotiating") {
    computedStatus = "negotiating";
  } else if (daysRemaining < 0) {
    computedStatus = "expired";
  } else if (daysRemaining <= 30) {
    computedStatus = "expiring_soon";
  }

  return { computedStatus, daysRemaining };
}

export function createInitialSeedState(now = new Date()): SankofaStoreState {
  const nowIso = now.toISOString();

  const rawCommunities: Omit<Community, "healthScore" | "healthTrend" | "healthBreakdown">[] = [
    {
      id: SEED_IDS.communities.ia,
      slug: "python-togo",
      name: "Python Togo",
      domain: "ia",
      domainLabel: "IA et Data",
      description:
        "Communauté officielle dédiée au langage Python, à la science des données et à l'intelligence artificielle au Togo ; organise PyCon Togo et PyDay Togo.",
      summaryAi:
        "Communauté Python, Data Science et IA au Togo ; organise PyCon Togo et PyDay Togo.",
      colorHex: "#9B6BFF",
      status: "conventioned",
      memberCount: 180,
      contactName: "Coordination Python Togo",
      contactEmail: "contact@pytogo.org",
      contactPhone: "+22890000101",
      preferredChannel: "whatsapp",
      tags: ["python", "ia", "data", "open-source"],
      links: {
        website: "https://pytogo.org",
        github: "https://github.com/pythontogo",
      },
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -520),
      notionPageId: "notion-com-python-togo",
      lastSyncedAt: addDaysIso(now, -2, 10),
      createdAt: addDaysIso(now, -520, 9),
      updatedAt: addDaysIso(now, -2, 10),
    },
    {
      id: SEED_IDS.communities.web,
      slug: "gdg-lome",
      name: "GDG Lomé",
      domain: "web",
      domainLabel: "Web et Mobile",
      description:
        "Google Developer Groups Lomé, actif depuis 2011 ; fédère les développeurs web, cloud et mobile autour du DevFest Lomé, de I/O Extended et de Build with AI.",
      summaryAi:
        "Google Developer Groups Lomé, actif depuis 2011 ; organise le DevFest Lomé, I/O Extended et Build with AI.",
      colorHex: "#4C8DFF",
      status: "conventioned",
      memberCount: 240,
      contactName: "Coordination GDG Lomé",
      contactEmail: "contact@gdglome.org",
      contactPhone: "+22890000102",
      preferredChannel: "email",
      tags: ["web", "cloud", "mobile", "devfest"],
      links: {
        website: "https://gdglome.org",
      },
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -680),
      notionPageId: "notion-com-gdg-lome",
      lastSyncedAt: addDaysIso(now, -3, 11),
      createdAt: addDaysIso(now, -680, 9),
      updatedAt: addDaysIso(now, -3, 11),
    },
    {
      id: SEED_IDS.communities.design,
      slug: "friends-of-figma-lome",
      name: "Friends of Figma Lomé",
      domain: "design",
      domainLabel: "Design et création",
      description:
        "Chapitre officiel Figma de Lomé réunissant designers UI/UX, ergonomes et créateurs produit autour d'ateliers design system et prototypage.",
      summaryAi:
        "Chapitre officiel Figma de Lomé réunissant designers UI/UX et créateurs produit autour d'ateliers design.",
      colorHex: "#F06FA8",
      status: "active",
      memberCount: 110,
      contactName: "Coordination Friends of Figma Lomé",
      contactEmail: "coordination@figma-lome.example.tg",
      contactPhone: "+22890000103",
      preferredChannel: "whatsapp",
      tags: ["ui-ux", "figma", "design-system", "produit"],
      links: {
        website: "https://friends.figma.com",
      },
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -390),
      notionPageId: "notion-com-friends-of-figma-lome",
      lastSyncedAt: addDaysIso(now, -7, 14),
      createdAt: addDaysIso(now, -390, 9),
      updatedAt: addDaysIso(now, -7, 14),
    },
    {
      id: SEED_IDS.communities.cyber,
      slug: "tidd-lome",
      name: "TIDD (Tech & Innovations)",
      domain: "impact",
      domainLabel: "Impact social",
      description:
        "Organisation basée à Avédji (Lomé) œuvrant pour les STEM, la robotique éducative et le numérique durable en partenariat avec l'IFT.",
      summaryAi:
        "Organisation basée à Avédji (Lomé) œuvrant pour les STEM, la robotique éducative et le numérique durable avec l'IFT.",
      colorHex: "#1E9E6A",
      status: "conventioned",
      memberCount: 130,
      contactName: "Bureau TIDD Lomé",
      contactEmail: "coordination@tidd-lome.example.tg",
      contactPhone: "+22890000104",
      preferredChannel: "email",
      tags: ["stem", "robotique", "developpement-durable", "jeunes"],
      links: {},
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -440),
      notionPageId: "notion-com-tidd-lome",
      lastSyncedAt: addDaysIso(now, -8, 10),
      createdAt: addDaysIso(now, -440, 9),
      updatedAt: addDaysIso(now, -8, 10),
    },
    {
      id: SEED_IDS.communities.devGirls,
      slug: "togolaises-in-science",
      name: "Togolaises In Science",
      domain: "impact",
      domainLabel: "Impact social",
      description:
        "Réseau dédié aux femmes dans les sciences, technologies, ingénierie et mathématiques (STEM) au Togo ; porte le Hackathon Climat & Innovation à l'IFT.",
      summaryAi:
        "Réseau dédié aux femmes dans les STEM au Togo ; porte le Hackathon Climat & Innovation à l'IFT.",
      colorHex: "#1E9E6A",
      status: "active",
      memberCount: 145,
      contactName: "Coordination Togolaises In Science",
      contactEmail: "contact@togolaisesinscience.org",
      contactPhone: "+22890000105",
      preferredChannel: "whatsapp",
      tags: ["femmes", "stem", "climat", "jeunes"],
      links: {
        website: "https://togolaisesinscience.org",
      },
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -350),
      notionPageId: "notion-com-togolaises-in-science",
      lastSyncedAt: addDaysIso(now, -6, 15),
      createdAt: addDaysIso(now, -350, 9),
      updatedAt: addDaysIso(now, -6, 15),
    },
    {
      id: SEED_IDS.communities.startup,
      slug: "woelab-lome",
      name: "WoeLab",
      domain: "entre",
      domainLabel: "Entrepreneuriat tech",
      description:
        "Fablab citoyen pionnier fondé en 2012 à Lomé autour du LowHighTech, de l'écosystème Silicon Villa et de l'innovation urbaine collaborative.",
      summaryAi:
        "Fablab citoyen pionnier fondé en 2012 à Lomé autour du LowHighTech et de l'innovation urbaine collaborative.",
      colorHex: "#F28C28",
      status: "active",
      memberCount: 115,
      contactName: "Coordination WoeLab Lomé",
      contactEmail: "coordination@woelab-lome.example.tg",
      contactPhone: "+22890000106",
      preferredChannel: "email",
      tags: ["fablab", "lowhightech", "siliconvilla", "entrepreneuriat"],
      links: {},
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -780),
      notionPageId: "notion-com-woelab-lome",
      lastSyncedAt: addDaysIso(now, -14, 16),
      createdAt: addDaysIso(now, -780, 9),
      updatedAt: addDaysIso(now, -14, 16),
    },
    {
      id: SEED_IDS.communities.openSource,
      slug: "tdev-togo",
      name: "TDev (Togo Developers)",
      domain: "web",
      domainLabel: "Web et Mobile",
      description:
        "Collectif de développeurs togolais fondé en 2020 ; anime le TDEV Festival, l'entraide technique et les rencontres open source à Lomé.",
      summaryAi:
        "Collectif de développeurs togolais fondé en 2020 ; anime le TDEV Festival et des rencontres techniques à Lomé.",
      colorHex: "#4C8DFF",
      status: "active",
      memberCount: 210,
      contactName: "Coordination TDev Togo",
      contactEmail: "contact@ourtdev.com",
      contactPhone: "+22890000107",
      preferredChannel: "whatsapp",
      tags: ["developpeurs", "open-source", "tdev-festival"],
      links: {
        website: "https://ourtdev.com",
      },
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -410),
      notionPageId: "notion-com-tdev-togo",
      lastSyncedAt: addDaysIso(now, -9, 12),
      createdAt: addDaysIso(now, -410, 9),
      updatedAt: addDaysIso(now, -9, 12),
    },
    {
      id: SEED_IDS.communities.nunya,
      slug: "nunya-lab-cube",
      name: "Nunya Lab & Cube",
      domain: "entre",
      domainLabel: "Entrepreneuriat tech",
      description:
        "Pôles d'incubation et d'accélération à Lomé accompagnant les jeunes porteurs de projets numériques via mentorat, ateliers produit et DemoDays.",
      summaryAi:
        "Pôles d'incubation à Lomé accompagnant les jeunes porteurs de projets via mentorat et DemoDays.",
      colorHex: "#F28C28",
      status: "active",
      memberCount: 125,
      contactName: "Coordination Nunya Lab & Cube",
      contactEmail: "contact@saeicube.com",
      contactPhone: "+22890000109",
      preferredChannel: "linkedin",
      tags: ["incubation", "startups", "mentoring", "demodays"],
      links: {
        website: "https://saeicube.com",
      },
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -320),
      notionPageId: "notion-com-nunya-lab-cube",
      lastSyncedAt: addDaysIso(now, -4, 10),
      createdAt: addDaysIso(now, -320, 9),
      updatedAt: addDaysIso(now, -4, 10),
    },
    {
      id: SEED_IDS.communities.impact,
      slug: "programme-test-ift-demo",
      name: "Programme Test IFT (Démo)",
      domain: "cyber",
      domainLabel: "Cybersécurité",
      description:
        "Fiche bac à sable neutre dédiée aux scénarios de démonstration Sankofa (alertes de baisse d'activité, contact manquant, conflit Notion et conventions de test).",
      summaryAi:
        "Fiche bac à sable dédiée à la démonstration des alertes (score en baisse, relance et conventions de test).",
      colorHex: "#C2455A",
      status: "paused",
      memberCount: 75,
      contactName: null,
      contactEmail: null,
      contactPhone: null,
      preferredChannel: null,
      tags: ["demo-ift", "bac-a-sable", "alertes"],
      links: {},
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -460),
      notionPageId: "notion-com-programme-test-ift-demo",
      lastSyncedAt: addDaysIso(now, -45, 9),
      createdAt: addDaysIso(now, -460, 9),
      updatedAt: addDaysIso(now, -45, 9),
    },
  ];

  // 14 événements (13 réels vérifiés à Lomé & IFT + 1 atelier démo bac à sable)
  const events: EventItem[] = [
    {
      id: SEED_IDS.events.ev01,
      slug: "novembre-numerique-2024-lancement-fablab-ift",
      communityId: SEED_IDS.communities.startup,
      coOrganizerIds: [SEED_IDS.communities.web],
      title: "Novembre Numérique 2024 : Lancement Médiathèque, FabLab & Micro-Folie",
      description:
        "Soirée d'ouverture de Novembre Numérique à l'Institut français du Togo avec démonstrations FabLab LowHighTech par WoeLab et ateliers web avec GDG Lomé.",
      eventFormat: "conference",
      eventDate: "2024-11-01T15:00:00.000Z",
      endDate: "2024-11-01T18:00:00.000Z",
      locationName: "Médiathèque de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 90,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev01",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 60,
      actualParticipants: 62,
      youth1530Count: 45,
      womenCount: 22,
      notionPageId: "notion-evt-01",
      notionLastEditedAt: "2024-11-03T12:00:00.000Z",
      syncStatus: "synced",
      createdAt: "2024-10-15T09:00:00.000Z",
      updatedAt: "2024-11-03T12:00:00.000Z",
    },
    {
      id: SEED_IDS.events.ev02,
      slug: "tech-communities-day-2025-lome",
      communityId: SEED_IDS.communities.web,
      coOrganizerIds: [
        SEED_IDS.communities.ia,
        SEED_IDS.communities.openSource,
        SEED_IDS.communities.design,
      ],
      title: "Tech Communities Day 2025 : Mobilité urbaine & innovation",
      description:
        "Journée inter-communautés réunissant développeurs, designers et passionnés d'IA autour de solutions numériques pour la mobilité urbaine à Lomé.",
      eventFormat: "conference",
      eventDate: "2025-07-19T09:00:00.000Z",
      endDate: "2025-07-19T16:00:00.000Z",
      locationName: "Salle de conférence de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 110,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev02",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 70,
      actualParticipants: 78,
      youth1530Count: 60,
      womenCount: 26,
      notionPageId: "notion-evt-02",
      notionLastEditedAt: "2025-07-21T16:00:00.000Z",
      syncStatus: "synced",
      createdAt: "2025-07-01T09:00:00.000Z",
      updatedAt: "2025-07-21T16:00:00.000Z",
    },
    {
      id: SEED_IDS.events.ev03,
      slug: "pycon-togo-2025-conference-python-data",
      communityId: SEED_IDS.communities.ia,
      coOrganizerIds: [SEED_IDS.communities.web],
      title: "PyCon Togo 2025 — Conférence Python & Data Science",
      description:
        "Édition 2025 de la conférence nationale Python Togo : conférences, ateliers Data Science, automatisation et retours d'expérience de l'écosystème local.",
      eventFormat: "conference",
      eventDate: "2025-08-23T09:00:00.000Z",
      endDate: "2025-08-23T17:00:00.000Z",
      locationName: "Hors les murs · UniPod Université de Lomé",
      neighborhood: "Université de Lomé (UniPod)",
      capacity: 120,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev03",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 80,
      actualParticipants: 85,
      youth1530Count: 66,
      womenCount: 28,
      notionPageId: "notion-evt-03",
      notionLastEditedAt: "2025-08-25T10:00:00.000Z",
      syncStatus: "synced",
      createdAt: "2025-08-01T09:00:00.000Z",
      updatedAt: "2025-08-25T10:00:00.000Z",
    },
    {
      id: SEED_IDS.events.ev04,
      slug: "novembre-numerique-2025-minecraft-education",
      communityId: SEED_IDS.communities.cyber,
      coOrganizerIds: [SEED_IDS.communities.devGirls],
      title: "Novembre Numérique 2025 : Compétition Minecraft Education",
      description:
        "Atelier créatif et challenge éducatif autour de la construction durable et des STEM avec TIDD et Togolaises In Science à la Médiathèque de l'IFT.",
      eventFormat: "atelier",
      eventDate: "2025-11-15T09:00:00.000Z",
      endDate: "2025-11-15T15:00:00.000Z",
      locationName: "Médiathèque de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 60,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev04",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 45,
      actualParticipants: 48,
      youth1530Count: 44,
      womenCount: 21,
      notionPageId: "notion-evt-04",
      notionLastEditedAt: "2025-11-17T12:00:00.000Z",
      syncStatus: "synced",
      createdAt: "2025-11-01T09:00:00.000Z",
      updatedAt: "2025-11-17T12:00:00.000Z",
    },
    {
      id: SEED_IDS.events.ev05,
      slug: "devfest-lome-2025-cloud-ia-mobile",
      communityId: SEED_IDS.communities.web,
      coOrganizerIds: [SEED_IDS.communities.openSource],
      title: "DevFest Lomé 2025 — Cloud, IA & Mobile",
      description:
        "Rencontre annuelle des développeurs à Lomé autour des technologies Cloud, Flutter, Web performant et intelligence artificielle appliquée.",
      eventFormat: "conference",
      eventDate: "2025-12-13T09:00:00.000Z",
      endDate: "2025-12-13T17:00:00.000Z",
      locationName: "Hors les murs · UniPod Lomé",
      neighborhood: "Université de Lomé (UniPod)",
      capacity: 150,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev05",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 100,
      actualParticipants: 112,
      youth1530Count: 88,
      womenCount: 38,
      notionPageId: "notion-evt-05",
      notionLastEditedAt: "2025-12-15T11:00:00.000Z",
      syncStatus: "synced",
      createdAt: "2025-11-25T09:00:00.000Z",
      updatedAt: "2025-12-15T11:00:00.000Z",
    },
    {
      id: SEED_IDS.events.ev06,
      slug: "atelier-test-demo-prototypage-conflit-notion",
      communityId: SEED_IDS.communities.impact,
      coOrganizerIds: [],
      title: "Atelier Test Démo — Prototypage numérique (Conflit Notion)",
      description:
        "Séance bac à sable rattachée à Programme Test IFT (Démo) pour illustrer le suivi d'une communauté en pause et la résolution de conflit Notion.",
      eventFormat: "panel",
      eventDate: "2026-09-05T17:00:00.000Z",
      endDate: "2026-09-05T20:00:00.000Z",
      locationName: "Salle de conférence de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 60,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev06",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 40,
      actualParticipants: 20,
      youth1530Count: 16,
      womenCount: 7,
      notionPageId: "notion-evt-06",
      notionLastEditedAt: "2026-09-07T09:00:00.000Z",
      syncStatus: "conflict",
      createdAt: "2026-08-20T09:00:00.000Z",
      updatedAt: "2026-09-06T14:00:00.000Z",
    },
    {
      id: SEED_IDS.events.ev07,
      slug: "robotics-for-good-youth-challenge-togo-2026",
      communityId: SEED_IDS.communities.cyber,
      coOrganizerIds: [SEED_IDS.communities.ia],
      title: "Robotics for Good Youth Challenge — Qualification Togo",
      description:
        "Compétition nationale de robotique éducative et d'intelligence artificielle pour les jeunes organisée avec TIDD et Python Togo à la Salle de conférence de l'IFT.",
      eventFormat: "hackathon",
      eventDate: "2026-03-27T09:00:00.000Z",
      endDate: "2026-03-27T16:00:00.000Z",
      locationName: "Salle de conférence de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 90,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev07",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 70,
      actualParticipants: 74,
      youth1530Count: 68,
      womenCount: 36,
      notionPageId: "notion-evt-07",
      notionLastEditedAt: "2026-03-28T18:00:00.000Z",
      syncStatus: "synced",
      createdAt: "2026-03-10T09:00:00.000Z",
      updatedAt: "2026-03-28T18:00:00.000Z",
    },
    {
      id: SEED_IDS.events.ev08,
      slug: "pycon-togo-2026-ia-open-source-data",
      communityId: SEED_IDS.communities.ia,
      coOrganizerIds: [SEED_IDS.communities.openSource],
      title: "PyCon Togo 2026 — IA, Open Source & Data",
      description:
        "Conférence annuelle de Python Togo co-animée avec TDev autour de l'intelligence artificielle appliquée, de la science des données et des logiciels libres.",
      eventFormat: "conference",
      eventDate: "2026-08-29T09:00:00.000Z",
      endDate: "2026-08-29T17:00:00.000Z",
      locationName: "Hors les murs · UniPod & Adama Beach",
      neighborhood: "Baguida (Adama Beach)",
      capacity: 220,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev08",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 150,
      actualParticipants: 180,
      youth1530Count: 144,
      womenCount: 62,
      notionPageId: "notion-evt-08",
      notionLastEditedAt: null,
      syncStatus: "pending",
      createdAt: "2026-08-05T09:00:00.000Z",
      updatedAt: "2026-08-30T14:00:00.000Z",
    },
    {
      id: SEED_IDS.events.ev10,
      slug: "hackathon-climat-innovation-finale-2026",
      communityId: SEED_IDS.communities.devGirls,
      coOrganizerIds: [SEED_IDS.communities.design],
      title: "Hackathon « Climat & Innovation » — Grande finale",
      description:
        "Grande finale 100 % féminine portée par Togolaises In Science avec Friends of Figma Lomé autour de solutions tech face aux défis climatiques au Togo.",
      eventFormat: "hackathon",
      eventDate: "2026-11-07T09:00:00.000Z",
      endDate: "2026-11-07T18:00:00.000Z",
      locationName: "Salle de conférence de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 70,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev10",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 50,
      actualParticipants: 52,
      youth1530Count: 48,
      womenCount: 52,
      notionPageId: "notion-evt-10",
      notionLastEditedAt: "2026-11-08T10:00:00.000Z",
      syncStatus: "synced",
      createdAt: "2026-10-20T10:00:00.000Z",
      updatedAt: "2026-11-08T10:00:00.000Z",
    },
    {
      id: SEED_IDS.events.ev11,
      slug: "devfest-lome-2026-build-with-ai",
      communityId: SEED_IDS.communities.web,
      coOrganizerIds: [SEED_IDS.communities.nunya],
      title: "DevFest Lomé 2026 — Build with AI & Architecture Web",
      description:
        "Grand rassemblement tech de fin d'année à l'Hôtel Sarakawa réunissant GDG Lomé et Nunya Lab & Cube autour de l'IA générative et des architectures web modernes.",
      eventFormat: "conference",
      eventDate: "2026-12-12T09:00:00.000Z",
      endDate: "2026-12-12T17:00:00.000Z",
      locationName: "Hors les murs · Hôtel Sarakawa, Lomé",
      neighborhood: "Bè · Littoral (Hôtel Sarakawa)",
      capacity: 250,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev11",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 180,
      actualParticipants: null,
      youth1530Count: null,
      womenCount: null,
      notionPageId: "notion-evt-11",
      notionLastEditedAt: "2026-12-12T18:00:00.000Z",
      syncStatus: "synced",
      createdAt: "2026-11-18T10:00:00.000Z",
      updatedAt: "2026-12-12T18:00:00.000Z",
    },
    {
      id: SEED_IDS.events.ev09,
      slug: "tech-meet-up-innover-avec-ia-ift",
      communityId: SEED_IDS.communities.ia,
      coOrganizerIds: [SEED_IDS.communities.web],
      title: "Tech Meet Up : Innover avec l'Intelligence Artificielle",
      description:
        "Rencontre pratique à la Médiathèque de l'IFT co-animée par Python Togo et GDG Lomé pour explorer les usages concrets de l'IA et des agents documentaires.",
      eventFormat: "atelier",
      eventDate: "2026-12-19T09:00:00.000Z",
      endDate: "2026-12-19T12:00:00.000Z",
      locationName: "Médiathèque de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 60,
      isPublic: true,
      status: "planned",
      recurrenceRule: "Chaque 3e samedi du mois",
      qrToken: "qr-sankofa-ev09",
      checkinOpen: true,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 55,
      actualParticipants: null,
      youth1530Count: null,
      womenCount: null,
      notionPageId: "notion-evt-09",
      notionLastEditedAt: "2026-12-14T09:00:00.000Z",
      syncStatus: "synced",
      createdAt: "2026-12-01T09:00:00.000Z",
      updatedAt: "2026-12-14T09:00:00.000Z",
    },
    {
      id: SEED_IDS.events.ev12,
      slug: "atelier-ui-ux-mobile-design-systems",
      communityId: SEED_IDS.communities.design,
      coOrganizerIds: [SEED_IDS.communities.openSource],
      title: "Atelier UI/UX Mobile & Design Systems",
      description:
        "Session pratique animée par Friends of Figma Lomé et TDev autour de la conception d'interfaces mobiles sobres, accessibles et adaptées aux connexions 3G.",
      eventFormat: "atelier",
      eventDate: "2027-01-16T10:00:00.000Z",
      endDate: "2027-01-16T13:00:00.000Z",
      locationName: "Médiathèque de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 55,
      isPublic: true,
      status: "planned",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev12",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 45,
      actualParticipants: null,
      youth1530Count: null,
      womenCount: null,
      notionPageId: "notion-evt-12",
      notionLastEditedAt: "2026-12-14T10:00:00.000Z",
      syncStatus: "synced",
      createdAt: "2026-12-05T10:00:00.000Z",
      updatedAt: "2026-12-14T10:00:00.000Z",
    },
    {
      id: SEED_IDS.events.ev13,
      slug: "rencontre-fablab-lowhightech-startups",
      communityId: SEED_IDS.communities.startup,
      coOrganizerIds: [SEED_IDS.communities.nunya],
      title: "Rencontre FabLab LowHighTech & Startups",
      description:
        "Échange ouvert entre makers de WoeLab et jeunes entrepreneurs accompagnés par Nunya Lab & Cube autour du prototypage matériel et logiciel à Lomé.",
      eventFormat: "panel",
      eventDate: "2027-01-23T15:00:00.000Z",
      endDate: "2027-01-23T18:00:00.000Z",
      locationName: "Espace extérieur de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 90,
      isPublic: true,
      status: "planned",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev13",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 70,
      actualParticipants: null,
      youth1530Count: null,
      womenCount: null,
      notionPageId: "notion-evt-13",
      notionLastEditedAt: "2026-12-14T11:00:00.000Z",
      syncStatus: "synced",
      createdAt: "2026-12-08T10:00:00.000Z",
      updatedAt: "2026-12-14T11:00:00.000Z",
    },
    {
      id: SEED_IDS.events.ev14,
      slug: "communalis-bootcamp-ia-de-milieu-woelab-hubcity",
      communityId: SEED_IDS.communities.startup,
      coOrganizerIds: [],
      title: "Communalis Bootcamp — IA de milieu & HubCity",
      description:
        "Programme intensif mené par WoeLab & HubCity à Lomé avec 15 jeunes talents pour concevoir une intelligence artificielle souveraine, sobre et ancrée dans les usages urbains locaux.",
      eventFormat: "atelier",
      eventDate: "2026-12-01T09:00:00.000Z",
      endDate: "2026-12-22T18:00:00.000Z",
      locationName: "Hors les murs · WoeLab Silicon Villa (Djidjolé)",
      neighborhood: "Djidjolé (WoeLab)",
      capacity: 25,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev14",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 15,
      actualParticipants: 15,
      youth1530Count: 15,
      womenCount: 6,
      notionPageId: "notion-evt-14",
      notionLastEditedAt: "2026-12-05T16:00:00.000Z",
      syncStatus: "synced",
      createdAt: "2026-11-20T09:00:00.000Z",
      updatedAt: "2026-12-05T16:00:00.000Z",
    },
  ];

  // 8 comptes rendus (7 validés/publics, 1 brouillon sur ev06 [Démo], ev08 et ev11 laissés sans CR pour le détecteur d'oublis)
  const reports: EventReport[] = [
    {
      id: SEED_IDS.reports.rep01,
      eventId: SEED_IDS.events.ev01,
      version: 1,
      status: "public",
      summary:
        "Lancement très suivi de Novembre Numérique 2024 à la Médiathèque de l'IFT (62 présents dont 45 jeunes de 15 à 30 ans). Démonstrations FabLab LowHighTech par WoeLab et ateliers web GDG Lomé.",
      highlights: [
        "Inauguration des activités FabLab & Micro-Folie devant un public étudiant nombreux",
        "Co-animation dynamique entre WoeLab et GDG Lomé",
      ],
      difficulties: ["Forte affluence nécessitant deux rotations d'accès à l'atelier FabLab"],
      recommendations: [
        "Prévoir une pré-inscription par créneau horaire pour les démonstrations matérielles",
      ],
      lessonsLearned:
        "Associer démonstrations concrètes LowHighTech et ateliers web attire un public mixte makers-développeurs.",
      nextActions: ["Reconduire la collaboration FabLab lors des éditions suivantes"],
      detectedMetrics: {
        registered: 68,
        actualParticipants: 62,
        youth1530: 45,
        womenCount: 22,
      },
      sourceType: "manual",
      aiGenerated: false,
      aiModel: null,
      validatedBy: "demo-admin-001",
      validatedByName: "Aïcha Kossi (Admin IFT)",
      validatedAt: "2024-11-03T14:00:00.000Z",
      notionPageId: "notion-rep-01",
      createdAt: "2024-11-02T10:00:00.000Z",
      updatedAt: "2024-11-03T14:00:00.000Z",
    },
    {
      id: SEED_IDS.reports.rep02,
      eventId: SEED_IDS.events.ev02,
      version: 1,
      status: "public",
      summary:
        "Tech Communities Day 2025 réussi à la Salle de conférence de l'IFT avec 78 participants issus de GDG Lomé, Python Togo, TDev et Friends of Figma Lomé.",
      highlights: [
        "78 participants engagés autour des défis de mobilité urbaine à Lomé",
        "Co-organisation exemplaire entre 4 communautés tech de l'écosystème",
      ],
      difficulties: ["Manque de multiprises sur les tables latérales"],
      recommendations: ["Ajouter 4 rallonges dans la checklist matériel de la Salle de conférence"],
      lessonsLearned:
        "Les sessions croisant design UI/UX et développement mobile produisent des prototypes plus aboutis.",
      nextActions: ["Partager les synthèses des groupes mobilité avec les partenaires"],
      detectedMetrics: {
        registered: 84,
        actualParticipants: 78,
        youth1530: 60,
        womenCount: 26,
      },
      sourceType: "text",
      aiGenerated: true,
      aiModel: "llama-3.3-70b-versatile",
      validatedBy: "demo-admin-001",
      validatedByName: "Aïcha Kossi (Admin IFT)",
      validatedAt: "2025-07-21T15:00:00.000Z",
      notionPageId: "notion-rep-02",
      createdAt: "2025-07-20T10:00:00.000Z",
      updatedAt: "2025-07-21T15:00:00.000Z",
    },
    {
      id: SEED_IDS.reports.rep03,
      eventId: SEED_IDS.events.ev03,
      version: 1,
      status: "public",
      summary:
        "PyCon Togo 2025 à UniPod (Université de Lomé) a réuni 85 participants (66 jeunes de 15 à 30 ans) autour de Python, Data Science et partage open source.",
      highlights: [
        "85 participants dont 28 femmes lors des conférences et ateliers pratiques",
        "Forte mobilisation des étudiants de l'Université de Lomé",
      ],
      difficulties: ["Wi-Fi campus sollicité pendant le téléchargement des paquets Python"],
      recommendations: ["Préparer un miroir local des dépendances Python sur clé USB"],
      lessonsLearned:
        "La mise en place d'un environnement pré-packagé fait gagner 30 minutes sur les ateliers Data.",
      nextActions: ["Préparer l'édition PyCon Togo 2026 avec TDev"],
      detectedMetrics: {
        registered: 92,
        actualParticipants: 85,
        youth1530: 66,
        womenCount: 28,
      },
      sourceType: "voice",
      aiGenerated: true,
      aiModel: "llama-3.3-70b-versatile",
      validatedBy: "demo-admin-001",
      validatedByName: "Aïcha Kossi (Admin IFT)",
      validatedAt: "2025-08-25T11:00:00.000Z",
      notionPageId: "notion-rep-03",
      createdAt: "2025-08-24T16:00:00.000Z",
      updatedAt: "2025-08-25T11:00:00.000Z",
    },
    {
      id: SEED_IDS.reports.rep04,
      eventId: SEED_IDS.events.ev04,
      version: 1,
      status: "validated",
      summary:
        "Compétition Minecraft Education réussie à la Médiathèque de l'IFT (48 participants dont 44 jeunes et 21 filles) co-animée par TIDD et Togolaises In Science.",
      highlights: [
        "48 jeunes mobilisés sur des défis de ville durable dans Minecraft Education",
        "Encadrement pédagogique assuré conjointement par TIDD et Togolaises In Science",
      ],
      difficulties: ["Quelques postes nécessitaient une mise à jour de licence avant le démarrage"],
      recommendations: ["Vérifier la synchronisation des postes de la Médiathèque 48h avant"],
      lessonsLearned:
        "La pédagogie par le jeu favorise l'implication des collégiennes et lycéennes dans les STEM.",
      nextActions: ["Préparer le Robotics for Good Youth Challenge de mars 2026"],
      detectedMetrics: {
        registered: 52,
        actualParticipants: 48,
        youth1530: 44,
        womenCount: 21,
      },
      sourceType: "text",
      aiGenerated: true,
      aiModel: "llama-3.3-70b-versatile",
      validatedBy: "demo-admin-001",
      validatedByName: "Aïcha Kossi (Admin IFT)",
      validatedAt: "2025-11-17T11:00:00.000Z",
      notionPageId: "notion-rep-04",
      createdAt: "2025-11-16T10:00:00.000Z",
      updatedAt: "2025-11-17T11:00:00.000Z",
    },
    {
      id: SEED_IDS.reports.rep05,
      eventId: SEED_IDS.events.ev06,
      version: 1,
      status: "draft",
      summary:
        "Brouillon (Démo IFT) : Atelier Test Démo — Prototypage numérique (20 présents). À relire après résolution de la synchronisation Notion.",
      highlights: ["Séance bac à sable de test de synchronisation", "20 participants enregistrés"],
      difficulties: ["Divergence de comptage détectée avec la fiche Notion"],
      recommendations: ["Résoudre le conflit Notion depuis l'onglet dédié"],
      lessonsLearned: "La clé d'idempotence évite la duplication lors des re-synchronisations.",
      nextActions: ["Résoudre le conflit Notion sur ev06"],
      detectedMetrics: {
        actualParticipants: 20,
        youth1530: 16,
        womenCount: 7,
      },
      sourceType: "text",
      aiGenerated: false,
      aiModel: null,
      validatedBy: null,
      validatedByName: null,
      validatedAt: null,
      notionPageId: "notion-rep-05",
      createdAt: "2026-09-06T12:00:00.000Z",
      updatedAt: "2026-09-06T12:00:00.000Z",
    },
    {
      id: SEED_IDS.reports.rep06,
      eventId: SEED_IDS.events.ev05,
      version: 1,
      status: "public",
      summary:
        "DevFest Lomé 2025 (GDG Lomé + TDev à UniPod Lomé) : 112 participants autour des conférences Cloud, IA et développement mobile.",
      highlights: [
        "112 développeurs et étudiants présents dont 88 jeunes de 15 à 30 ans",
        "Retours d'expérience pratiques sur le déploiement Cloud et Flutter",
      ],
      difficulties: ["Démarrage décalé de 15 minutes pour l'installation audio"],
      recommendations: ["Tester la régie audio la veille de l'événement"],
      lessonsLearned:
        "Les démonstrations en direct captent davantage l'attention que les présentations théoriques.",
      nextActions: ["Ouvrir l'appel à sujets pour DevFest Lomé 2026"],
      detectedMetrics: {
        registered: 125,
        actualParticipants: 112,
        youth1530: 88,
        womenCount: 38,
      },
      sourceType: "manual",
      aiGenerated: false,
      aiModel: null,
      validatedBy: "demo-admin-001",
      validatedByName: "Aïcha Kossi (Admin IFT)",
      validatedAt: "2025-12-15T14:00:00.000Z",
      notionPageId: "notion-rep-06",
      createdAt: "2025-12-14T10:00:00.000Z",
      updatedAt: "2025-12-15T14:00:00.000Z",
    },
    {
      id: SEED_IDS.reports.rep07,
      eventId: SEED_IDS.events.ev07,
      version: 1,
      status: "validated",
      summary:
        "Robotics for Good Youth Challenge — Qualification Togo à la Salle de conférence de l'IFT : 74 participants dont 68 jeunes de 15 à 30 ans et 36 jeunes femmes.",
      highlights: [
        "74 participants mobilisés autour de robots autonomes et de défis sociétaux",
        "Encadrement technique assuré par TIDD et Python Togo",
      ],
      difficulties: ["Calibration lumineuse des capteurs sous les projecteurs de la salle"],
      recommendations: ["Prévoir un tapis de test mat dédié dans la Salle de conférence"],
      lessonsLearned:
        "La mixité des équipes renforce la créativité et la qualité des présentations devant le jury.",
      nextActions: ["Accompagner les équipes qualifiées vers la finale internationale"],
      detectedMetrics: {
        registered: 78,
        actualParticipants: 74,
        youth1530: 68,
        womenCount: 36,
      },
      sourceType: "text",
      aiGenerated: true,
      aiModel: "llama-3.3-70b-versatile",
      validatedBy: "demo-admin-001",
      validatedByName: "Aïcha Kossi (Admin IFT)",
      validatedAt: "2026-03-28T16:00:00.000Z",
      notionPageId: "notion-rep-07",
      createdAt: "2026-03-28T10:00:00.000Z",
      updatedAt: "2026-03-28T16:00:00.000Z",
    },
    {
      id: SEED_IDS.reports.rep08,
      eventId: SEED_IDS.events.ev10,
      version: 1,
      status: "public",
      summary:
        "Grande finale du Hackathon « Climat & Innovation » à l'IFT : 52 participantes (100 % féminin, 48 jeunes de 15 à 30 ans) encadrées par Togolaises In Science et Friends of Figma Lomé.",
      highlights: [
        "100 % de participation féminine (52/52) avec prototypes climat et design UI/UX",
        "Jury saluant la maturité des solutions d'alerte agricole et gestion des déchets",
      ],
      difficulties: ["Temps de pitch serré lors de la délibération finale"],
      recommendations: ["Prévoir 30 minutes supplémentaires pour le retour personnalisé du jury"],
      lessonsLearned:
        "Le binôme mentorat scientifique + atelier Figma accélère la qualité des démonstrateurs.",
      nextActions: ["Suivre l'incubation des 3 équipes lauréates avec Nunya Lab & Cube"],
      detectedMetrics: {
        registered: 55,
        actualParticipants: 52,
        youth1530: 48,
        womenCount: 52,
      },
      sourceType: "voice",
      aiGenerated: true,
      aiModel: "llama-3.3-70b-versatile",
      validatedBy: "demo-admin-001",
      validatedByName: "Aïcha Kossi (Admin IFT)",
      validatedAt: "2026-11-08T15:00:00.000Z",
      notionPageId: "notion-rep-08",
      createdAt: "2026-11-08T10:00:00.000Z",
      updatedAt: "2026-11-08T15:00:00.000Z",
    },
    {
      id: SEED_IDS.reports.rep09,
      eventId: SEED_IDS.events.ev14,
      version: 1,
      status: "public",
      summary:
        "Communalis Bootcamp (WoeLab / HubCity à Djidjolé) : 15 jeunes talents (dont 6 jeunes femmes) mobilisés autour de prototypes d'IA de milieu frugale et contextualisée.",
      highlights: [
        "15 jeunes porteurs de projets accompagnés sur des architectures d'IA frugales et locales",
        "Restitutions orientées services de proximité et sobriété énergétique",
      ],
      difficulties: [],
      recommendations: [
        "Inviter la cohorte Communalis à présenter ses prototypes lors de la rencontre FabLab LowHighTech à l'IFT",
      ],
      lessonsLearned:
        "Le format bootcamp intensif en petit effectif favorise l'appropriation technique rapide et l'ancrage territorial.",
      nextActions: ["Suivre la participation des prototypes WoeLab à la rencontre de janvier à l'IFT"],
      detectedMetrics: {
        registered: 15,
        actualParticipants: 15,
        youth1530: 15,
        womenCount: 6,
      },
      sourceType: "manual",
      aiGenerated: false,
      aiModel: null,
      validatedBy: "demo-admin-001",
      validatedByName: "Aïcha Kossi (Admin IFT)",
      validatedAt: "2026-12-05T16:30:00.000Z",
      notionPageId: "notion-rep-09",
      createdAt: "2026-12-05T14:00:00.000Z",
      updatedAt: "2026-12-05T16:30:00.000Z",
    },
  ];

  // Conventions (Option 1 : vraies associations toutes actives & saines ; tous les états d'alerte sur la fiche neutre Programme Test IFT (Démo))
  const rawConventions: Array<
    Omit<Convention, "computedStatus" | "daysRemaining">
  > = [
    {
      id: SEED_IDS.conventions.convIa,
      communityId: SEED_IDS.communities.ia,
      communityName: "Python Togo",
      communitySlug: "python-togo",
      title: "Convention de partenariat annuel — Python Togo & IFT",
      startsAt: addDaysDateOnly(now, -65),
      expiresAt: addDaysDateOnly(now, 300),
      statusOverride: null,
      alertDays: [90, 60, 30],
      documentPath: "conventions/python-togo-2026-2027.pdf",
      renewalNotes: "Convention cadre active avec mise à disposition mensuelle de la Médiathèque.",
      reminderSentAt: null,
      parentConventionId: null,
      notionPageId: "notion-conv-ia",
      createdAt: addDaysIso(now, -65, 9),
      updatedAt: addDaysIso(now, -65, 9),
    },
    {
      id: SEED_IDS.conventions.convCyber,
      communityId: SEED_IDS.communities.cyber,
      communityName: "TIDD (Tech & Innovations)",
      communitySlug: "tidd-lome",
      title: "Convention STEM & Robotique éducative — TIDD & IFT",
      startsAt: addDaysDateOnly(now, -125),
      expiresAt: addDaysDateOnly(now, 240),
      statusOverride: null,
      alertDays: [90, 60, 30],
      documentPath: "conventions/tidd-ift-2026-2027.pdf",
      renewalNotes: "Convention active pour les programmes STEM, robotique et numérique durable.",
      reminderSentAt: null,
      parentConventionId: null,
      notionPageId: "notion-conv-tidd",
      createdAt: addDaysIso(now, -125, 9),
      updatedAt: addDaysIso(now, -125, 9),
    },
    {
      id: SEED_IDS.conventions.convGdg,
      communityId: SEED_IDS.communities.web,
      communityName: "GDG Lomé",
      communitySlug: "gdg-lome",
      title: "Convention programmation technique — GDG Lomé & IFT",
      startsAt: addDaysDateOnly(now, -155),
      expiresAt: addDaysDateOnly(now, 210),
      statusOverride: null,
      alertDays: [90, 60, 30],
      documentPath: "conventions/gdg-lome-2026-2027.pdf",
      renewalNotes: "Convention active couvrant les meetups Build with AI et co-organisations IFT.",
      reminderSentAt: null,
      parentConventionId: null,
      notionPageId: "notion-conv-gdg",
      createdAt: addDaysIso(now, -155, 9),
      updatedAt: addDaysIso(now, -155, 9),
    },
    {
      id: SEED_IDS.conventions.convDesign,
      communityId: SEED_IDS.communities.impact,
      communityName: "Programme Test IFT (Démo)",
      communitySlug: "programme-test-ift-demo",
      title: "Convention Test A (Échéance 12 j) — Programme Test IFT (Démo)",
      startsAt: addDaysDateOnly(now, -353),
      expiresAt: addDaysDateOnly(now, 12),
      statusOverride: null,
      alertDays: [90, 60, 30],
      documentPath: "conventions/programme-test-ift-a.pdf",
      renewalNotes: "Convention bac à sable expirant dans 12 jours pour démontrer l'alerte urgente < 30j.",
      reminderSentAt: null,
      parentConventionId: null,
      notionPageId: "notion-conv-demo-a",
      createdAt: addDaysIso(now, -353, 9),
      updatedAt: addDaysIso(now, -10, 9),
    },
    {
      id: SEED_IDS.conventions.convImpact,
      communityId: SEED_IDS.communities.impact,
      communityName: "Programme Test IFT (Démo)",
      communitySlug: "programme-test-ift-demo",
      title: "Convention Test B (Expirée) — Programme Test IFT (Démo)",
      startsAt: addDaysDateOnly(now, -410),
      expiresAt: addDaysDateOnly(now, -45),
      statusOverride: null,
      alertDays: [90, 60, 30],
      documentPath: "conventions/programme-test-ift-archive.pdf",
      renewalNotes: "Fiche de démonstration expirée depuis 45 jours ; relance recommandée.",
      reminderSentAt: addDaysIso(now, -50, 9),
      parentConventionId: null,
      notionPageId: "notion-conv-demo-b",
      createdAt: addDaysIso(now, -410, 9),
      updatedAt: addDaysIso(now, -45, 9),
    },
    {
      id: SEED_IDS.conventions.convDemoNegotiating,
      communityId: SEED_IDS.communities.impact,
      communityName: "Programme Test IFT (Démo)",
      communitySlug: "programme-test-ift-demo",
      title: "Convention Test C (En négociation, sans PDF) — Programme Test IFT (Démo)",
      startsAt: addDaysDateOnly(now, -300),
      expiresAt: addDaysDateOnly(now, 65),
      statusOverride: "negotiating",
      alertDays: [90, 60, 30],
      documentPath: null, // Intentionnel : avenant en cours de négociation sans PDF signé pour le détecteur d'oublis
      renewalNotes: "Avenant bac à sable en cours de négociation ; PDF signé attendu.",
      reminderSentAt: addDaysIso(now, -5, 11),
      parentConventionId: null,
      notionPageId: "notion-conv-demo-c",
      createdAt: addDaysIso(now, -300, 9),
      updatedAt: addDaysIso(now, -5, 11),
    },
  ];

  const conventions: Convention[] = rawConventions.map((conv) => {
    const computed = computeConventionStatusFields(conv, now);
    return {
      ...conv,
      computedStatus: computed.computedStatus,
      daysRemaining: computed.daysRemaining,
    };
  });

  // Calcul des scores de santé cohérents avec la logique pure
  const communities: Community[] = rawCommunities.map((raw) => {
    const relatedEvents = events.filter(
      (ev) => ev.communityId === raw.id || ev.coOrganizerIds.includes(raw.id),
    );
    const relatedReports = reports.filter((rep) =>
      relatedEvents.some((ev) => ev.id === rep.eventId),
    );
    const latestConv = conventions
      .filter((c) => c.communityId === raw.id)
      .sort((a, b) => b.expiresAt.localeCompare(a.expiresAt))[0];
    const convStatus = latestConv ? latestConv.computedStatus : "none";

    const health = computeCommunityHealthScore({
      communityName: raw.name,
      memberCount: raw.memberCount,
      events: relatedEvents,
      reports: relatedReports,
      conventionStatus: convStatus,
      now,
    });

    return {
      ...raw,
      healthScore: health.score,
      healthTrend: health.trend,
      healthBreakdown: health.breakdown,
    };
  });

  // Check-ins anonymisés (inclut groupes >= 5 et petits groupes < 5 pour tester le seuil d'anonymisation)
  const checkins: Checkin[] = [];
  const addCheckinBatch = (
    eventId: string,
    ageGroup: Checkin["ageGroup"],
    gender: Checkin["gender"],
    count: number,
    daysAgo: number,
    prefix: string,
  ) => {
    for (let i = 1; i <= count; i++) {
      checkins.push({
        id: `99999999-0000-4000-8000-${String(checkins.length + 1).padStart(12, "0")}`,
        eventId,
        clientCheckinId: `${prefix}-${i}`,
        ageGroup,
        gender,
        checkedAt: addDaysIso(now, -daysAgo, 9),
      });
    }
  };

  addCheckinBatch(SEED_IDS.events.ev07, "15_24", "female", 12, 263, "ev07-1524-f");
  addCheckinBatch(SEED_IDS.events.ev07, "15_24", "male", 14, 263, "ev07-1524-m");
  addCheckinBatch(SEED_IDS.events.ev07, "25_30", "female", 9, 263, "ev07-2530-f");
  addCheckinBatch(SEED_IDS.events.ev07, "25_30", "male", 11, 263, "ev07-2530-m");
  addCheckinBatch(SEED_IDS.events.ev03, "15_24", "female", 16, 479, "ev03-1524-f");
  // Groupes < 5 personnes (DOIVENT être masqués côté public/API!)
  addCheckinBatch(SEED_IDS.events.ev07, "under_15", "female", 2, 263, "ev07-u15-f");
  addCheckinBatch(SEED_IDS.events.ev07, "over_30", "non_binary", 1, 263, "ev07-o30-nb");
  addCheckinBatch(SEED_IDS.events.ev07, "25_30", "prefer_not_to_say", 3, 263, "ev07-2530-pn");

  const goals: Goal[] = [
    {
      id: "55555555-5555-4555-8555-555555555501",
      metric: "youth_15_30_pct",
      label: "Jeunes de 15 à 30 ans",
      targetValue: 60,
      period: "2026",
      updatedAt: nowIso,
    },
    {
      id: "55555555-5555-4555-8555-555555555502",
      metric: "women_pct",
      label: "Participation féminine",
      targetValue: 40,
      period: "2026",
      updatedAt: nowIso,
    },
    {
      id: "55555555-5555-4555-8555-555555555503",
      metric: "monthly_events",
      label: "Événements mensuels",
      targetValue: 2,
      period: "2026",
      updatedAt: nowIso,
    },
    {
      id: "55555555-5555-4555-8555-555555555504",
      metric: "report_completion_pct",
      label: "Complétude des comptes rendus",
      targetValue: 90,
      period: "2026",
      updatedAt: nowIso,
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: "66666666-6666-4666-8666-666666666601",
      userId: null,
      targetRole: "admin",
      type: "convention_expiring",
      severity: "critical",
      title: "Convention Test A — Programme Test IFT (Démo)",
      message: "Expire dans 12 jours — relance de démonstration avant échéance.",
      entity: "convention",
      entityId: SEED_IDS.conventions.convDesign,
      actionLabel: "Préparer la relance",
      actionType: "remind_convention",
      dueAt: addDaysIso(now, 12, 9),
      readAt: null,
      resolvedAt: null,
      createdAt: addDaysIso(now, -2, 8),
    },
    {
      id: "66666666-6666-4666-8666-666666666602",
      userId: null,
      targetRole: "admin",
      type: "missing_report",
      severity: "warning",
      title: "2 comptes rendus manquants",
      message: "PyCon Togo 2026 et DevFest Lomé 2026 n'ont pas encore de compte rendu.",
      entity: "event",
      entityId: SEED_IDS.events.ev08,
      actionLabel: "Rédiger avec l'IA",
      actionType: "capture_report",
      dueAt: addDaysIso(now, 2, 18),
      readAt: null,
      resolvedAt: null,
      createdAt: addDaysIso(now, -1, 9),
    },
    {
      id: "66666666-6666-4666-8666-666666666603",
      userId: null,
      targetRole: "admin",
      type: "community_inactive",
      severity: "critical",
      title: "Programme Test IFT (Démo) est silencieuse",
      message: "Aucune activité terminée depuis plus de 96 jours (fiche bac à sable, score critique).",
      entity: "community",
      entityId: SEED_IDS.communities.impact,
      actionLabel: "Contacter le responsable",
      actionType: "contact_community",
      dueAt: null,
      readAt: null,
      resolvedAt: null,
      createdAt: addDaysIso(now, -1, 10),
    },
  ];

  const media: MediaItem[] = [
    {
      id: "88888888-8888-4888-8888-888888888801",
      eventId: SEED_IDS.events.ev07,
      url: "https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=900&q=80",
      caption: "Robotics for Good Youth Challenge à la Salle de conférence de l'IFT — 74 participants (illustration de démonstration)",
      consentConfirmed: true,
      status: "approved",
      createdAt: "2026-03-28T12:00:00.000Z",
    },
    {
      id: "88888888-8888-4888-8888-888888888802",
      eventId: SEED_IDS.events.ev10,
      url: "https://images.unsplash.com/photo-1573164713988-8665fc963095?auto=format&fit=crop&w=900&q=80",
      caption: "Hackathon Climat & Innovation avec Togolaises In Science à l'IFT (illustration de démonstration)",
      consentConfirmed: true,
      status: "approved",
      createdAt: "2026-11-08T12:00:00.000Z",
    },
    {
      id: "88888888-8888-4888-8888-888888888803",
      eventId: SEED_IDS.events.ev06,
      url: "https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=900&q=80",
      caption: "Photo en attente de vérification de consentement à l'image (Démo IFT)",
      consentConfirmed: false,
      status: "pending",
      createdAt: "2026-09-06T14:00:00.000Z",
    },
  ];

  const syncLogs: SyncLog[] = [
    {
      id: "77777777-7777-4777-8777-777777777701",
      entity: "event",
      entityId: SEED_IDS.events.ev01,
      direction: "push",
      idempotencyKey: "seed-sync-ev01",
      status: "success",
      errorMessage: null,
      conflictPayload: null,
      createdAt: addDaysIso(now, -10, 10),
    },
    {
      id: "77777777-7777-4777-8777-777777777702",
      entity: "event",
      entityId: SEED_IDS.events.ev06,
      direction: "pull",
      idempotencyKey: "seed-conflict-ev06",
      status: "conflict",
      errorMessage:
        "Modification simultanée détectée entre le portail IFT et Notion sur « Atelier Test Démo — Prototypage numérique (Conflit Notion) ».",
      conflictPayload: {
        portal: {
          title: "Atelier Test Démo — Prototypage numérique (Conflit Notion)",
          actualParticipants: 20,
          locationName: "Salle de conférence de l'IFT",
          updatedAt: "2026-09-06T14:00:00.000Z",
        },
        notion: {
          title: "Pitch Night Startup Lomé — Édition Campus",
          actualParticipants: 56,
          locationName: "Hors les murs (Campus UL — Amphi 600)",
          lastEditedTime: "2026-09-07T09:00:00.000Z",
        },
      },
      createdAt: addDaysIso(now, -3, 15),
    },
  ];

  const participants: Participant[] = [
    {
      id: "aaaa1111-1111-4111-8111-111111111101",
      eventId: SEED_IDS.events.ev07,
      fullName: "Komlanvi Dzifa",
      email: "komlanvi.dzifa@example.tg",
      phone: "+22890123456",
      ageGroup: "15_24",
      gender: "male",
      consentCommunications: true,
      createdAt: "2026-03-27T09:00:00.000Z",
    },
    {
      id: "aaaa1111-1111-4111-8111-111111111102",
      eventId: SEED_IDS.events.ev10,
      fullName: "Essivi Kpogo",
      email: "essivi.kpogo@example.tg",
      phone: "+22891234567",
      ageGroup: "15_24",
      gender: "female",
      consentCommunications: true,
      createdAt: "2026-11-07T09:00:00.000Z",
    },
  ];

  const registrations: Registration[] = [
    {
      id: "bbbb1111-1111-4111-8111-111111111101",
      eventId: SEED_IDS.events.ev09,
      fullName: "Koffi Ayite",
      emailHash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      status: "confirmed",
      createdAt: addDaysIso(now, -2, 11),
    },
  ];

  const proposals: CommunityProposal[] = [
    {
      id: "cccc1111-1111-4111-8111-111111111101",
      communityId: SEED_IDS.communities.devGirls,
      submittedByEmail: "contact@togolaisesinscience.org",
      proposalType: "new_event",
      payload: {
        title: "Atelier Mentorat STEM Lycéennes — Découverte & Climat",
        preferredDate: addDaysDateOnly(now, 45),
        locationName: "Médiathèque de l'IFT",
        expectedParticipants: 40,
      },
      status: "pending",
      reviewedBy: null,
      reviewedAt: null,
      createdAt: addDaysIso(now, -1, 16),
    },
  ];

  const settings: PortalSettings = {
    id: 1,
    timezone: "Africa/Lome",
    conventionAlertDays: [90, 60, 30],
    brandName: "Institut français du Togo",
    tickerMessages: [
      {
        id: "tk-1",
        text: "Tech Meet Up : Innover avec l'IA le 19 déc. à la Médiathèque de l'IFT",
        href: "/agenda",
      },
      {
        id: "tk-2",
        text: "PyCon Togo, DevFest Lomé, Togolaises In Science : 8 communautés actives",
        href: "/communautes",
      },
      {
        id: "tk-3",
        text: "TIDD & Python Togo : 74 jeunes au Robotics for Good Youth Challenge",
        href: "/communautes/tidd-lome",
      },
      {
        id: "tk-4",
        text: "Hackathon Climat & Innovation : 100 % participation féminine (52/52)",
        href: "/impact",
      },
      {
        id: "tk-5",
        text: "Nouveau : posez vos questions aux archives avec Ctrl K",
        href: "/#recherche",
      },
      {
        id: "tk-6",
        text: "Atelier UI/UX Mobile & Design Systems avec Friends of Figma Lomé",
        href: "/agenda",
      },
    ],
    updatedAt: nowIso,
  };

  const reportVersions: ReportVersion[] = [
    {
      id: "dddd1111-1111-4111-8111-111111111101",
      reportId: SEED_IDS.reports.rep01,
      version: 1,
      snapshot: {
        summary: reports[0]?.summary ?? "",
        status: "public",
      },
      editedBy: "demo-admin-001",
      createdAt: "2024-11-03T14:00:00.000Z",
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: "eeee1111-1111-4111-8111-111111111101",
      actorId: "demo-admin-001",
      actorName: "Aïcha Kossi (Admin IFT)",
      actorRole: "admin",
      action: "report.validated",
      entity: "report",
      entityId: SEED_IDS.reports.rep03,
      metadata: { eventTitle: "PyCon Togo 2025 — Conférence Python & Data Science", status: "public" },
      createdAt: "2025-08-25T11:00:00.000Z",
    },
  ];

  const aiLogs: AILog[] = [];

  const notionPages: SankofaStoreState["notionMirror"]["pages"] = {};
  for (const com of communities) {
    if (com.notionPageId) {
      notionPages[com.notionPageId] = {
        entity: "community",
        title: com.name,
        lastEditedAt: com.updatedAt,
        payload: { slug: com.slug, status: com.status, healthScore: com.healthScore },
      };
    }
  }
  for (const ev of events) {
    if (ev.notionPageId) {
      notionPages[ev.notionPageId] = {
        entity: "event",
        title: ev.title,
        lastEditedAt: ev.notionLastEditedAt ?? ev.updatedAt,
        payload: { status: ev.status, eventDate: ev.eventDate, locationName: ev.locationName },
      };
    }
  }
  for (const rep of reports) {
    if (rep.notionPageId) {
      notionPages[rep.notionPageId] = {
        entity: "report",
        title: `CR ${rep.eventId.slice(-4)}`,
        lastEditedAt: rep.updatedAt,
        payload: { status: rep.status, aiGenerated: rep.aiGenerated },
      };
    }
  }
  for (const conv of conventions) {
    if (conv.notionPageId) {
      notionPages[conv.notionPageId] = {
        entity: "convention",
        title: conv.title,
        lastEditedAt: conv.updatedAt,
        payload: { computedStatus: conv.computedStatus, expiresAt: conv.expiresAt },
      };
    }
  }

  return {
    communities,
    events,
    reports,
    reportVersions,
    conventions,
    participants,
    registrations,
    checkins,
    goals,
    notifications,
    media,
    proposals,
    settings,
    aiLogs,
    auditLogs,
    syncLogs,
    notionMirror: {
      lastSyncedAt: addDaysIso(now, -1, 18),
      pages: notionPages,
    },
  };
}
