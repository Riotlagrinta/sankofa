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
  },
  reports: {
    rep01: "33333333-3333-4333-8333-333333333301",
    rep02: "33333333-3333-4333-8333-333333333302",
    rep03: "33333333-3333-4333-8333-333333333303",
    rep04: "33333333-3333-4333-8333-333333333304",
    rep05: "33333333-3333-4333-8333-333333333305",
  },
  conventions: {
    convIa: "44444444-4444-4444-8444-444444444401",
    convCyber: "44444444-4444-4444-8444-444444444402",
    convDesign: "44444444-4444-4444-8444-444444444403",
    convImpact: "44444444-4444-4444-8444-444444444404",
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
      slug: "ia-lome",
      name: "IA Lomé",
      domain: "ia",
      domainLabel: "IA et Data",
      description:
        "Communauté pionnière dédiée à l'intelligence artificielle, à la science des données et aux projets NLP en langues togolaises à Lomé.",
      summaryAi:
        "IA Lomé est l'une des communautés les plus dynamiques de l'IFT : 4 ateliers majeurs cette année et un record de 74 participants en décembre.",
      colorHex: "#9B6BFF",
      status: "conventioned",
      memberCount: 150,
      contactName: "Kossi Mensah",
      contactEmail: "kossi@ia-lome.tg",
      contactPhone: "+22890112233",
      preferredChannel: "whatsapp",
      tags: ["intelligence-artificielle", "python", "data", "jeunes"],
      links: {
        website: "https://ia-lome.example.org",
        github: "https://github.com/ia-lome",
        linkedin: "https://linkedin.com/company/ia-lome",
      },
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -420),
      notionPageId: "notion-com-ia-lome",
      lastSyncedAt: addDaysIso(now, -2, 10),
      createdAt: addDaysIso(now, -420, 9),
      updatedAt: addDaysIso(now, -2, 10),
    },
    {
      id: SEED_IDS.communities.web,
      slug: "togo-web-devs",
      name: "Togo Web Devs",
      domain: "web",
      domainLabel: "Web et Mobile",
      description:
        "Collectif de développeurs web et mobile full-stack animant des sessions pratiques TypeScript, React, APIs et architectures résilientes.",
      summaryAi:
        "Togo Web Devs rassemble 210 développeurs et co-organise régulièrement des ateliers techniques à la Médiathèque de l'IFT.",
      colorHex: "#4C8DFF",
      status: "conventioned",
      memberCount: 120,
      contactName: "Akossiwa Lawson",
      contactEmail: "contact@togowebdevs.tg",
      contactPhone: "+22891223344",
      preferredChannel: "email",
      tags: ["typescript", "nextjs", "mobile", "web"],
      links: {
        website: "https://togowebdevs.example.org",
        github: "https://github.com/togo-web-devs",
      },
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -510),
      notionPageId: "notion-com-togo-web-devs",
      lastSyncedAt: addDaysIso(now, -5, 11),
      createdAt: addDaysIso(now, -510, 9),
      updatedAt: addDaysIso(now, -5, 11),
    },
    {
      id: SEED_IDS.communities.design,
      slug: "design-lome",
      name: "Design Lomé",
      domain: "design",
      domainLabel: "Design et création",
      description:
        "Réseau de designers UI/UX, illustrateurs numériques et ergonomes œuvrant pour des produits numériques accessibles en Afrique de l'Ouest.",
      summaryAi:
        "Design Lomé collabore avec les communautés tech sur l'ergonomie mobile et prépare un hackathon design hors les murs.",
      colorHex: "#F06FA8",
      status: "active",
      memberCount: 120,
      contactName: "Yao Agbessi",
      contactEmail: "yao@design-lome.tg",
      contactPhone: "+22892334455",
      preferredChannel: "whatsapp",
      tags: ["ui-ux", "figma", "accessibilite", "design-system"],
      links: {
        linkedin: "https://linkedin.com/company/design-lome",
      },
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -365),
      notionPageId: "notion-com-design-lome",
      lastSyncedAt: addDaysIso(now, -7, 14),
      createdAt: addDaysIso(now, -365, 9),
      updatedAt: addDaysIso(now, -7, 14),
    },
    {
      id: SEED_IDS.communities.cyber,
      slug: "togo-cyber-club",
      name: "Togo Cyber Club",
      domain: "cyber",
      domainLabel: "Cybersécurité",
      description:
        "Club de sensibilisation à la cybersécurité, à la protection des données personnelles (Loi 2019-014) et aux CTF étudiants.",
      summaryAi:
        "Togo Cyber Club forme les étudiants et PME à l'hygiène numérique et aux bonnes pratiques de cybersécurité à Lomé.",
      colorHex: "#C2455A",
      status: "conventioned",
      memberCount: 140,
      contactName: "Kodjo Amegan",
      contactEmail: "bureau@togocyber.tg",
      contactPhone: "+22893445566",
      preferredChannel: "email",
      tags: ["cybersecurite", "ctf", "rgpd", "sensibilisation"],
      links: {
        website: "https://togocyber.example.org",
      },
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -400),
      notionPageId: "notion-com-cyber-club",
      lastSyncedAt: addDaysIso(now, -10, 10),
      createdAt: addDaysIso(now, -400, 9),
      updatedAt: addDaysIso(now, -10, 10),
    },
    {
      id: SEED_IDS.communities.devGirls,
      slug: "lome-dev-girls",
      name: "Lomé Dev Girls",
      domain: "web",
      domainLabel: "Web et Mobile",
      description:
        "Initiative dédiée à l'initiation au code, au mentorat technique et au leadership féminin dans la tech togolaise.",
      summaryAi:
        "Lomé Dev Girls porte l'inclusion féminine avec un bootcamp 100 % féminin de 48 participantes et un fort engagement des lycéennes et étudiantes.",
      colorHex: "#4C8DFF",
      status: "active",
      memberCount: 115,
      contactName: "Afiwa Tchakondo",
      contactEmail: "afiwa@lomedevgirls.tg",
      contactPhone: "+22894556677",
      preferredChannel: "whatsapp",
      tags: ["femmes", "mentorat", "debutants", "lyceens"],
      links: {
        linkedin: "https://linkedin.com/company/lome-dev-girls",
        facebook: "https://facebook.com/lomedevgirls",
      },
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -290),
      notionPageId: "notion-com-lome-dev-girls",
      lastSyncedAt: addDaysIso(now, -6, 15),
      createdAt: addDaysIso(now, -290, 9),
      updatedAt: addDaysIso(now, -6, 15),
    },
    {
      id: SEED_IDS.communities.startup,
      slug: "startup-lome",
      name: "Startup Lomé",
      domain: "entre",
      domainLabel: "Entrepreneuriat tech",
      description:
        "Communauté de fondateurs, porteurs de projets et mentors accompagnant les jeunes entreprises numériques togolaises.",
      summaryAi:
        "Startup Lomé organise des soirées de pitch et de prototypage en lien avec les développeurs de l'écosystème.",
      colorHex: "#F28C28",
      status: "active",
      memberCount: 105,
      contactName: "Edem Kpeglo",
      contactEmail: "edem@startuplome.tg",
      contactPhone: "+22895667788",
      preferredChannel: "linkedin",
      tags: ["entrepreneuriat", "pitch", "produit"],
      links: {
        linkedin: "https://linkedin.com/company/startup-lome",
      },
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -340),
      notionPageId: "notion-com-startup-lome",
      lastSyncedAt: addDaysIso(now, -14, 16),
      createdAt: addDaysIso(now, -340, 9),
      updatedAt: addDaysIso(now, -14, 16),
    },
    {
      id: SEED_IDS.communities.openSource,
      slug: "open-source-togo",
      name: "Open Source Togo",
      domain: "web",
      domainLabel: "Web et Mobile",
      description:
        "Groupe de contributeurs promouvant les logiciels libres, Linux, Git et les communs numériques au Togo.",
      summaryAi:
        "Open Source Togo reste active sur les sprints libres mais nécessite la mise à jour d'un contact référent joignable.",
      colorHex: "#4C8DFF",
      status: "active",
      memberCount: 85,
      contactName: null,
      contactEmail: null,
      contactPhone: null,
      preferredChannel: null,
      tags: ["open-source", "linux", "git"],
      links: {
        github: "https://github.com/open-source-togo",
      },
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -260),
      notionPageId: "notion-com-open-source-togo",
      lastSyncedAt: addDaysIso(now, -12, 12),
      createdAt: addDaysIso(now, -260, 9),
      updatedAt: addDaysIso(now, -12, 12),
    },
    {
      id: SEED_IDS.communities.impact,
      slug: "impact-jeunes",
      name: "Impact Jeunes",
      domain: "impact",
      domainLabel: "Impact social",
      description:
        "Association sensibilisant les jeunes à la citoyenneté numérique, à l'éducation aux médias et aux projets à impact social.",
      summaryAi:
        "Impact Jeunes est en pause depuis 96 jours (score critique < 35) ; une relance et un ciné-débat de reprise sont recommandés.",
      colorHex: "#1E9E6A",
      status: "paused",
      memberCount: 95,
      contactName: "Sena Adote",
      contactEmail: "sena@impactjeunes.tg",
      contactPhone: "+22897889900",
      preferredChannel: "whatsapp",
      tags: ["citoyennete", "inclusion", "jeunes"],
      links: {},
      healthUpdatedAt: nowIso,
      firstContactAt: addDaysDateOnly(now, -460),
      notionPageId: "notion-com-impact-jeunes",
      lastSyncedAt: addDaysIso(now, -45, 9),
      createdAt: addDaysIso(now, -460, 9),
      updatedAt: addDaysIso(now, -45, 9),
    },
  ];

  // 12 événements répartis sur 2025-2026 + prochains rendez-vous
  const events: EventItem[] = [
    {
      id: SEED_IDS.events.ev01,
      slug: "conference-ia-generative-2025",
      communityId: SEED_IDS.communities.ia,
      coOrganizerIds: [SEED_IDS.communities.startup],
      title: "Conférence : IA générative et emploi des jeunes à Lomé",
      description:
        "Table ronde inaugurale réunissant chercheurs, entrepreneurs et étudiants autour des usages concrets de l'IA au Togo.",
      eventFormat: "conference",
      eventDate: addDaysIso(now, -385, 15),
      endDate: addDaysIso(now, -385, 18),
      locationName: "Salle de conférence de l'IFT",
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
      actualParticipants: 64,
      youth1530Count: 48,
      womenCount: 22,
      notionPageId: "notion-evt-01",
      notionLastEditedAt: addDaysIso(now, -380, 12),
      syncStatus: "synced",
      createdAt: addDaysIso(now, -395, 9),
      updatedAt: addDaysIso(now, -380, 12),
    },
    {
      id: SEED_IDS.events.ev02,
      slug: "atelier-web-resilient-2025",
      communityId: SEED_IDS.communities.web,
      coOrganizerIds: [SEED_IDS.communities.design, SEED_IDS.communities.ia, SEED_IDS.communities.devGirls],
      title: "Atelier : concevoir des applications web légères pour la 3G",
      description:
        "Atelier pratique sur l'optimisation réseau, le hors-ligne PWA et les performances frontend pour l'Afrique de l'Ouest.",
      eventFormat: "atelier",
      eventDate: addDaysIso(now, -355, 9),
      endDate: addDaysIso(now, -355, 13),
      locationName: "Médiathèque de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 60,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev02",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 50,
      actualParticipants: 58,
      youth1530Count: 42,
      womenCount: 20,
      notionPageId: "notion-evt-02",
      notionLastEditedAt: addDaysIso(now, -338, 16),
      syncStatus: "synced",
      createdAt: addDaysIso(now, -350, 9),
      updatedAt: addDaysIso(now, -338, 16),
    },
    {
      id: SEED_IDS.events.ev03,
      slug: "bootcamp-lome-dev-girls-2026",
      communityId: SEED_IDS.communities.devGirls,
      coOrganizerIds: [SEED_IDS.communities.ia],
      title: "Bootcamp Femmes & Code : créer son premier projet web",
      description:
        "Journée intensive 100 % féminine dédiée à l'initiation HTML/CSS/JavaScript et au mentorat par des ingénieures togolaises.",
      eventFormat: "atelier",
      eventDate: addDaysIso(now, -185, 9),
      endDate: addDaysIso(now, -185, 16),
      locationName: "Médiathèque de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 50,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev03",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 45,
      actualParticipants: 48,
      youth1530Count: 44,
      womenCount: 48,
      notionPageId: "notion-evt-03",
      notionLastEditedAt: addDaysIso(now, -183, 10),
      syncStatus: "synced",
      createdAt: addDaysIso(now, -195, 9),
      updatedAt: addDaysIso(now, -183, 10),
    },
    {
      id: SEED_IDS.events.ev04,
      slug: "atelier-cyber-hygiene-2026",
      communityId: SEED_IDS.communities.cyber,
      coOrganizerIds: [SEED_IDS.communities.web],
      title: "Atelier : protection des données et sécurité applicative",
      description:
        "Sensibilisation aux bonnes pratiques OWASP et à la loi togolaise n° 2019-014 sur la protection des données personnelles.",
      eventFormat: "atelier",
      eventDate: addDaysIso(now, -38, 14),
      endDate: addDaysIso(now, -38, 17),
      locationName: "Salle de conférence de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 70,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev04",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 50,
      actualParticipants: 46,
      youth1530Count: 31,
      womenCount: 15,
      notionPageId: "notion-evt-04",
      notionLastEditedAt: addDaysIso(now, -118, 12),
      syncStatus: "synced",
      createdAt: addDaysIso(now, -135, 9),
      updatedAt: addDaysIso(now, -118, 12),
    },
    {
      id: SEED_IDS.events.ev05,
      slug: "forum-impact-jeunes-2026",
      communityId: SEED_IDS.communities.impact,
      coOrganizerIds: [],
      title: "Forum citoyenneté numérique et inclusion",
      description:
        "Rencontre de terrain avec les jeunes associations de quartiers autour de l'éducation aux médias.",
      eventFormat: "panel",
      eventDate: addDaysIso(now, -96, 16),
      endDate: addDaysIso(now, -96, 19),
      locationName: "Espace extérieur de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 60,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev05",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 40,
      actualParticipants: 26,
      youth1530Count: 22,
      womenCount: null,
      notionPageId: "notion-evt-05",
      notionLastEditedAt: addDaysIso(now, -95, 11),
      syncStatus: "synced",
      createdAt: addDaysIso(now, -108, 9),
      updatedAt: addDaysIso(now, -95, 11),
    },
    {
      id: SEED_IDS.events.ev06,
      slug: "pitch-night-startup-lome-2026",
      communityId: SEED_IDS.communities.startup,
      coOrganizerIds: [
        SEED_IDS.communities.web,
        SEED_IDS.communities.devGirls,
        SEED_IDS.communities.design,
        SEED_IDS.communities.cyber,
      ],
      title: "Pitch Night : prototypes numériques togolais",
      description:
        "Présentation publique de 8 prototypes conçus par des binômes développeurs-entrepreneurs à Lomé.",
      eventFormat: "panel",
      eventDate: addDaysIso(now, -48, 17),
      endDate: addDaysIso(now, -48, 20),
      locationName: "Hors les murs (Campus Université de Lomé)",
      neighborhood: "Université de Lomé",
      capacity: 80,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev06",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 55,
      actualParticipants: 52,
      youth1530Count: 38,
      womenCount: 19,
      notionPageId: "notion-evt-06",
      notionLastEditedAt: addDaysIso(now, -39, 10),
      syncStatus: "error",
      createdAt: addDaysIso(now, -55, 9),
      updatedAt: addDaysIso(now, -38, 14),
    },
    {
      id: SEED_IDS.events.ev07,
      slug: "atelier-ia-data-record-2026",
      communityId: SEED_IDS.communities.ia,
      coOrganizerIds: [],
      title: "Atelier IA appliquée & agents documentaires",
      description:
        "Session pratique record réunissant 74 jeunes autour de l'IA appliquée aux archives et services locaux.",
      eventFormat: "atelier",
      eventDate: addDaysIso(now, -14, 9),
      endDate: addDaysIso(now, -14, 13),
      locationName: "Salle de conférence de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 75,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev07",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 60,
      actualParticipants: 74,
      youth1530Count: 62,
      womenCount: 28,
      notionPageId: "notion-evt-07",
      notionLastEditedAt: addDaysIso(now, -13, 18),
      syncStatus: "synced",
      createdAt: addDaysIso(now, -28, 9),
      updatedAt: addDaysIso(now, -13, 18),
    },
    {
      id: SEED_IDS.events.ev08,
      slug: "sprint-open-source-togo-2026",
      communityId: SEED_IDS.communities.openSource,
      coOrganizerIds: [],
      title: "Sprint Contributeurs : communs numériques & Git",
      description:
        "Matinée de contribution collaborative sur des dépôts open source locaux et documentation francophone.",
      eventFormat: "atelier",
      eventDate: addDaysIso(now, -12, 9),
      endDate: addDaysIso(now, -12, 13),
      locationName: "Médiathèque de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 45,
      isPublic: true,
      status: "completed",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev08",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 35,
      actualParticipants: null,
      youth1530Count: null,
      womenCount: null,
      notionPageId: "notion-evt-08",
      notionLastEditedAt: null,
      syncStatus: "pending",
      createdAt: addDaysIso(now, -25, 9),
      updatedAt: addDaysIso(now, -12, 14),
    },
    {
      id: SEED_IDS.events.ev09,
      slug: "atelier-premiers-pas-ia-lome",
      communityId: SEED_IDS.communities.ia,
      coOrganizerIds: [SEED_IDS.communities.devGirls],
      title: "Atelier : premiers pas en IA",
      description:
        "Atelier d'initiation ouvert aux débutants pour comprendre le fonctionnement des modèles de langage et automatiser des tâches simples.",
      eventFormat: "atelier",
      eventDate: addDaysIso(now, 4, 9),
      endDate: addDaysIso(now, 4, 12),
      locationName: "Médiathèque de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 50,
      isPublic: true,
      status: "planned",
      recurrenceRule: "Chaque 3e samedi du mois",
      qrToken: "qr-sankofa-ev09",
      checkinOpen: true,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 45,
      actualParticipants: null,
      youth1530Count: null,
      womenCount: null,
      notionPageId: "notion-evt-09",
      notionLastEditedAt: addDaysIso(now, -2, 9),
      syncStatus: "synced",
      createdAt: addDaysIso(now, -10, 9),
      updatedAt: addDaysIso(now, -2, 9),
    },
    {
      id: SEED_IDS.events.ev10,
      slug: "panel-securiser-ses-comptes-cyber",
      communityId: SEED_IDS.communities.cyber,
      coOrganizerIds: [],
      title: "Panel : sécuriser ses comptes et données",
      description:
        "Échange pratique avec les experts de Togo Cyber Club sur la double authentification, les mots de passe et la prévention de l'hameçonnage.",
      eventFormat: "panel",
      eventDate: addDaysIso(now, 22, 15),
      endDate: addDaysIso(now, 22, 17),
      locationName: "Salle de conférence de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 80,
      isPublic: true,
      status: "planned",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev10",
      checkinOpen: true,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 65,
      actualParticipants: null,
      youth1530Count: null,
      womenCount: null,
      notionPageId: "notion-evt-10",
      notionLastEditedAt: addDaysIso(now, -3, 10),
      syncStatus: "synced",
      createdAt: addDaysIso(now, -8, 10),
      updatedAt: addDaysIso(now, -3, 10),
    },
    {
      id: SEED_IDS.events.ev11,
      slug: "hackathon-design-mobile-lome",
      communityId: SEED_IDS.communities.design,
      coOrganizerIds: [],
      title: "Hackathon design mobile : interfaces inclusives",
      description:
        "Sprint créatif de 24h en équipes mixtes designers-développeurs pour concevoir des parcours mobiles adaptés aux connexions lentes.",
      eventFormat: "hackathon",
      eventDate: addDaysIso(now, 32, 10),
      endDate: addDaysIso(now, 33, 17),
      locationName: "Hors les murs (Hub Tokoin)",
      neighborhood: "Tokoin",
      capacity: 60,
      isPublic: true,
      status: "planned",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev11",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 55,
      actualParticipants: null,
      youth1530Count: null,
      womenCount: null,
      notionPageId: "notion-evt-11",
      notionLastEditedAt: addDaysIso(now, -4, 10),
      syncStatus: "synced",
      createdAt: addDaysIso(now, -7, 10),
      updatedAt: addDaysIso(now, -4, 10),
    },
    {
      id: SEED_IDS.events.ev12,
      slug: "cine-debat-le-numerique-et-nous",
      communityId: SEED_IDS.communities.impact,
      coOrganizerIds: [SEED_IDS.communities.ia],
      title: "Ciné-débat : le numérique et nous",
      description:
        "Projection en plein air suivie d'un débat citoyen sur l'éthique des algorithmes et la sobriété numérique à Lomé.",
      eventFormat: "cine_debat",
      eventDate: addDaysIso(now, 38, 17),
      endDate: addDaysIso(now, 38, 20),
      locationName: "Espace extérieur de l'IFT",
      neighborhood: "Centre-ville (IFT)",
      capacity: 110,
      isPublic: true,
      status: "planned",
      recurrenceRule: null,
      qrToken: "qr-sankofa-ev12",
      checkinOpen: false,
      coverImage: null,
      registrationUrl: null,
      onlineUrl: null,
      expectedParticipants: 85,
      actualParticipants: null,
      youth1530Count: null,
      womenCount: null,
      notionPageId: "notion-evt-12",
      notionLastEditedAt: addDaysIso(now, -1, 10),
      syncStatus: "synced",
      createdAt: addDaysIso(now, -5, 10),
      updatedAt: addDaysIso(now, -1, 10),
    },
  ];

  // 5 comptes rendus (3 validés/publics, 2 brouillons)
  const reports: EventReport[] = [
    {
      id: SEED_IDS.reports.rep01,
      eventId: SEED_IDS.events.ev01,
      version: 1,
      status: "public",
      summary:
        "Conférence inaugurale très suivie (64 présents dont 48 jeunes de 15 à 30 ans). Les échanges ont mis en lumière le besoin d'ateliers pratiques en français et en éwé.",
      highlights: [
        "Participation active des étudiants de l'Université de Lomé et d'écoles privées",
        "3 démonstrations locales d'outils IA appliqués à l'agriculture et à l'éducation",
      ],
      difficulties: ["Débit Wi-Fi saturé pendant la démonstration vidéo"],
      recommendations: [
        "Prévoir une capture vidéo locale et des jeux de données hors-ligne",
      ],
      lessonsLearned:
        "Le format court (45 min de table ronde + 45 min de démos live) maintient l'attention et facilite la prise de parole des jeunes.",
      nextActions: ["Lancer un cycle mensuel d'ateliers pratiques IA Lomé"],
      detectedMetrics: {
        registered: 70,
        actualParticipants: 64,
        youth1530: 48,
        womenCount: 22,
      },
      sourceType: "manual",
      aiGenerated: false,
      aiModel: null,
      validatedBy: "demo-admin-001",
      validatedByName: "Aïcha Kossi (Admin IFT)",
      validatedAt: addDaysIso(now, -380, 14),
      notionPageId: "notion-rep-01",
      createdAt: addDaysIso(now, -382, 10),
      updatedAt: addDaysIso(now, -380, 14),
    },
    {
      id: SEED_IDS.reports.rep02,
      eventId: SEED_IDS.events.ev02,
      version: 1,
      status: "public",
      summary:
        "Atelier technique complet avec 58 développeurs présents à la Médiathèque. Les binômes ont optimisé une application web sous contrainte 3G simulée.",
      highlights: [
        "58 participants engagés pendant 4 heures de pratique",
        "Co-organisation fluide entre Togo Web Devs, Design Lomé et IA Lomé",
      ],
      difficulties: ["Manque de multiprises sur les tables du fond"],
      recommendations: ["Ajouter 4 rallonges dans la checklist matériel Médiathèque"],
      lessonsLearned:
        "Tester les dépôts Git sur clé USB locale avant la séance évite 20 minutes d'attente réseau.",
      nextActions: ["Publier le gabarit PWA sur le GitHub de Togo Web Devs"],
      detectedMetrics: {
        registered: 62,
        actualParticipants: 58,
        youth1530: 42,
        womenCount: 20,
      },
      sourceType: "text",
      aiGenerated: true,
      aiModel: "llama-3.3-70b-versatile",
      validatedBy: "demo-admin-001",
      validatedByName: "Aïcha Kossi (Admin IFT)",
      validatedAt: addDaysIso(now, -338, 15),
      notionPageId: "notion-rep-02",
      createdAt: addDaysIso(now, -339, 10),
      updatedAt: addDaysIso(now, -338, 15),
    },
    {
      id: SEED_IDS.reports.rep03,
      eventId: SEED_IDS.events.ev03,
      version: 1,
      status: "validated",
      summary:
        "Bootcamp 100 % féminin réussi avec 48 participantes (44 âgées de 15 à 30 ans). Chaque groupe a déployé sa première page web accessible.",
      highlights: [
        "100 % de participation féminine (48/48)",
        "8 mentors bénévoles mobilisées toute la journée",
      ],
      difficulties: ["Quelques participantes n'avaient pas d'ordinateur personnel"],
      recommendations: ["Réserver 12 postes de la Médiathèque en amont pour les débutantes"],
      lessonsLearned:
        "Le mentorat en binôme senior/débutante double le taux de finalisation des exercices.",
      nextActions: ["Co-organiser un atelier IA dédié aux participantes du bootcamp"],
      detectedMetrics: {
        registered: 50,
        actualParticipants: 48,
        youth1530: 44,
        womenCount: 48,
      },
      sourceType: "voice",
      aiGenerated: true,
      aiModel: "llama-3.3-70b-versatile",
      validatedBy: "demo-admin-001",
      validatedByName: "Aïcha Kossi (Admin IFT)",
      validatedAt: addDaysIso(now, -182, 11),
      notionPageId: "notion-rep-03",
      createdAt: addDaysIso(now, -184, 16),
      updatedAt: addDaysIso(now, -182, 11),
    },
    {
      id: SEED_IDS.reports.rep04,
      eventId: SEED_IDS.events.ev04,
      version: 1,
      status: "draft",
      summary:
        "Brouillon : Atelier sur la protection des données et la sécurité des comptes (46 présents). Retours positifs sur les cas pratiques de gestion des mots de passe.",
      highlights: ["46 participants dont 15 femmes", "Cas pratiques sur la loi togolaise 2019-014"],
      difficulties: ["Temps insuffisant pour couvrir la sécurité API"],
      recommendations: ["Programmer un volet 2 dédié aux développeurs"],
      lessonsLearned: "Les exercices pratiques d'audit de compte suscitent plus de questions que les slides.",
      nextActions: ["Valider ce brouillon et planifier le panel de janvier"],
      detectedMetrics: {
        actualParticipants: 46,
        youth1530: 31,
        womenCount: 15,
      },
      sourceType: "text",
      aiGenerated: true,
      aiModel: "fallback-local",
      validatedBy: null,
      validatedByName: null,
      validatedAt: null,
      notionPageId: null,
      createdAt: addDaysIso(now, -118, 10),
      updatedAt: addDaysIso(now, -118, 10),
    },
    {
      id: SEED_IDS.reports.rep05,
      eventId: SEED_IDS.events.ev06,
      version: 1,
      status: "draft",
      summary:
        "Brouillon : Pitch Night Startup Lomé hors les murs (52 présents, 8 prototypes présentés). À relire après résolution de la synchronisation Notion.",
      highlights: ["8 équipes sur scène", "Forte présence de jeunes développeurs"],
      difficulties: ["Sonorisation extérieure légère"],
      recommendations: ["Vérifier la fiche Notion avant publication"],
      lessonsLearned: "Limitation à 4 minutes par pitch permet de garder un rythme dynamique.",
      nextActions: ["Résoudre le conflit Notion et publier le compte rendu"],
      detectedMetrics: {
        actualParticipants: 52,
        youth1530: 38,
        womenCount: 19,
      },
      sourceType: "text",
      aiGenerated: false,
      aiModel: null,
      validatedBy: null,
      validatedByName: null,
      validatedAt: null,
      notionPageId: "notion-rep-05",
      createdAt: addDaysIso(now, -40, 12),
      updatedAt: addDaysIso(now, -40, 12),
    },
  ];

  // 4 conventions couvrant tous les états (active, expiring_soon 12j, negotiating 27j sans PDF, expired)
  const rawConventions: Array<
    Omit<Convention, "computedStatus" | "daysRemaining">
  > = [
    {
      id: SEED_IDS.conventions.convIa,
      communityId: SEED_IDS.communities.ia,
      communityName: "IA Lomé",
      communitySlug: "ia-lome",
      title: "Convention de partenariat annuel — IA Lomé & IFT",
      startsAt: addDaysDateOnly(now, -65),
      expiresAt: addDaysDateOnly(now, 300),
      statusOverride: null,
      alertDays: [90, 60, 30],
      documentPath: "conventions/ia-lome-2026-2027.pdf",
      renewalNotes: "Convention cadre renouvelée avec mise à disposition mensuelle de la salle.",
      reminderSentAt: null,
      parentConventionId: null,
      notionPageId: "notion-conv-ia",
      createdAt: addDaysIso(now, -65, 9),
      updatedAt: addDaysIso(now, -65, 9),
    },
    {
      id: SEED_IDS.conventions.convCyber,
      communityId: SEED_IDS.communities.cyber,
      communityName: "Togo Cyber Club",
      communitySlug: "togo-cyber-club",
      title: "Convention programmation cybersécurité — Togo Cyber Club",
      startsAt: addDaysDateOnly(now, -353),
      expiresAt: addDaysDateOnly(now, 12),
      statusOverride: null,
      alertDays: [90, 60, 30],
      documentPath: "conventions/togo-cyber-club-2025-2026.pdf",
      renewalNotes: "Relance urgente à envoyer avant échéance (12 jours).",
      reminderSentAt: null,
      parentConventionId: null,
      notionPageId: "notion-conv-cyber",
      createdAt: addDaysIso(now, -353, 9),
      updatedAt: addDaysIso(now, -10, 9),
    },
    {
      id: SEED_IDS.conventions.convDesign,
      communityId: SEED_IDS.communities.design,
      communityName: "Design Lomé",
      communitySlug: "design-lome",
      title: "Convention ateliers UI/UX & Design — Design Lomé",
      startsAt: addDaysDateOnly(now, -338),
      expiresAt: addDaysDateOnly(now, 27),
      statusOverride: "negotiating",
      alertDays: [90, 60, 30],
      documentPath: null, // Intentionnel : convention sans PDF joint pour le détecteur d'oublis
      renewalNotes: "Avenant 2027 en cours de négociation ; PDF signé attendu.",
      reminderSentAt: addDaysIso(now, -5, 11),
      parentConventionId: null,
      notionPageId: "notion-conv-design",
      createdAt: addDaysIso(now, -338, 9),
      updatedAt: addDaysIso(now, -5, 11),
    },
    {
      id: SEED_IDS.conventions.convImpact,
      communityId: SEED_IDS.communities.impact,
      communityName: "Impact Jeunes",
      communitySlug: "impact-jeunes",
      title: "Convention éducation citoyenne — Impact Jeunes",
      startsAt: addDaysDateOnly(now, -410),
      expiresAt: addDaysDateOnly(now, -45),
      statusOverride: null,
      alertDays: [90, 60, 30],
      documentPath: "conventions/impact-jeunes-2025.pdf",
      renewalNotes: "Expirée depuis 45 jours ; reprise conditionnée à la relance du responsable.",
      reminderSentAt: addDaysIso(now, -50, 9),
      parentConventionId: null,
      notionPageId: "notion-conv-impact",
      createdAt: addDaysIso(now, -410, 9),
      updatedAt: addDaysIso(now, -45, 9),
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
    const latestConv = conventions.find((c) => c.communityId === raw.id);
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

  addCheckinBatch(SEED_IDS.events.ev07, "15_24", "female", 12, 14, "ev07-1524-f");
  addCheckinBatch(SEED_IDS.events.ev07, "15_24", "male", 14, 14, "ev07-1524-m");
  addCheckinBatch(SEED_IDS.events.ev07, "25_30", "female", 9, 14, "ev07-2530-f");
  addCheckinBatch(SEED_IDS.events.ev07, "25_30", "male", 11, 14, "ev07-2530-m");
  addCheckinBatch(SEED_IDS.events.ev03, "15_24", "female", 16, 185, "ev03-1524-f");
  // Groupes < 5 personnes (DOIVENT être masqués côté public/API!)
  addCheckinBatch(SEED_IDS.events.ev07, "under_15", "female", 2, 14, "ev07-u15-f");
  addCheckinBatch(SEED_IDS.events.ev07, "over_30", "non_binary", 1, 14, "ev07-o30-nb");
  addCheckinBatch(SEED_IDS.events.ev07, "25_30", "prefer_not_to_say", 3, 14, "ev07-2530-pn");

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
      title: "Convention Togo Cyber Club",
      message: "Expire dans 12 jours — relance recommandée avant échéance.",
      entity: "convention",
      entityId: SEED_IDS.conventions.convCyber,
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
      message: "Atelier IA appliquée (74 présents) et Sprint Open Source Togo n'ont pas encore de compte rendu.",
      entity: "event",
      entityId: SEED_IDS.events.ev07,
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
      title: "Impact Jeunes est silencieuse",
      message: "Aucune activité terminée depuis 96 jours (score critique).",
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
      caption: "Atelier IA Lomé à la Salle de conférence de l'IFT — 74 participants (illustration de démonstration)",
      consentConfirmed: true,
      status: "approved",
      createdAt: addDaysIso(now, -13, 12),
    },
    {
      id: "88888888-8888-4888-8888-888888888802",
      eventId: SEED_IDS.events.ev03,
      url: "https://images.unsplash.com/photo-1573164713988-8665fc963095?auto=format&fit=crop&w=900&q=80",
      caption: "Bootcamp Lomé Dev Girls à la Médiathèque de l'IFT (illustration de démonstration)",
      consentConfirmed: true,
      status: "approved",
      createdAt: addDaysIso(now, -183, 12),
    },
    {
      id: "88888888-8888-4888-8888-888888888803",
      eventId: SEED_IDS.events.ev06,
      url: "https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=900&q=80",
      caption: "Photo en attente de vérification de consentement à l'image",
      consentConfirmed: false,
      status: "pending",
      createdAt: addDaysIso(now, -40, 14),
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
        "Modification simultanée détectée entre le portail IFT et Notion sur « Pitch Night : prototypes numériques togolais ».",
      conflictPayload: {
        portal: {
          title: "Pitch Night : prototypes numériques togolais",
          actualParticipants: 52,
          locationName: "Hors les murs (Campus Université de Lomé)",
          updatedAt: addDaysIso(now, -38, 14),
        },
        notion: {
          title: "Pitch Night Startup Lomé — Édition Campus",
          actualParticipants: 56,
          locationName: "Hors les murs (Campus UL — Amphi 600)",
          lastEditedTime: addDaysIso(now, -37, 9),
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
      createdAt: addDaysIso(now, -14, 9),
    },
    {
      id: "aaaa1111-1111-4111-8111-111111111102",
      eventId: SEED_IDS.events.ev03,
      fullName: "Essivi Kpogo",
      email: "essivi.kpogo@example.tg",
      phone: "+22891234567",
      ageGroup: "15_24",
      gender: "female",
      consentCommunications: true,
      createdAt: addDaysIso(now, -185, 9),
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
      submittedByEmail: "afiwa@lomedevgirls.tg",
      proposalType: "new_event",
      payload: {
        title: "Atelier Mentorat Lycéennes — Découverte du Web",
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
        text: "Atelier « premiers pas en IA » dans 4 jours à la Médiathèque",
        href: "/agenda",
      },
      {
        id: "tk-2",
        text: "Record de la saison : 74 participants à l'atelier IA Lomé",
        href: "/communautes/ia-lome",
      },
      {
        id: "tk-3",
        text: "Togo Cyber Club : ateliers cybersécurité et hygiène numérique ouverts",
        href: "/communautes/togo-cyber-club",
      },
      {
        id: "tk-4",
        text: "75 % de jeunes de 15 à 30 ans parmi nos participants cette saison",
        href: "/impact",
      },
      {
        id: "tk-5",
        text: "Nouveau : posez vos questions aux archives avec Ctrl K",
        href: "/#recherche",
      },
      {
        id: "tk-6",
        text: "Hackathon design mobile : inscriptions publiques ouvertes",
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
      createdAt: addDaysIso(now, -380, 14),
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
      metadata: { eventTitle: "Bootcamp Femmes & Code", status: "validated" },
      createdAt: addDaysIso(now, -182, 11),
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
