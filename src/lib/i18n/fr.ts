export const fr = {
  brand: {
    portalName: "Sankofa — Mémoire des communautés",
    institution: "Institut français du Togo",
    shortCode: "IFT",
    city: "Lomé",
  },
  nav: {
    home: "Accueil",
    communities: "Communautés",
    agenda: "Agenda",
    impact: "Impact",
    admin: "Espace admin",
    contribute: "Contribuer",
    privacy: "Confidentialité",
  },
  roles: {
    admin: "Administrateur IFT",
    direction: "Direction (lecture)",
    member: "Membre communauté",
    public: "Visiteur public",
  },
  themes: {
    light: "Clair",
    dark: "Sombre",
    black: "Noir",
  },
  domains: {
    all: "Tous",
    ia: "IA et Data",
    web: "Web et Mobile",
    design: "Design et création",
    cyber: "Cybersécurité",
    entre: "Entrepreneuriat tech",
    impact: "Impact social",
  },
  communityStatus: {
    conventioned: "Conventionnée",
    active: "Active",
    paused: "En pause",
    archived: "Archivée",
  },
  conventionStatus: {
    active: "Active",
    expiring_soon: "À renouveler bientôt",
    expired: "Expirée",
    negotiating: "En négociation",
    archived: "Archivée",
  },
  eventFormat: {
    atelier: "Atelier",
    hackathon: "Hackathon",
    panel: "Panel",
    cine_debat: "Ciné-débat",
    conference: "Conférence",
    autre: "Autre",
  },
  ageGroup: {
    under_15: "Moins de 15 ans",
    "15_24": "15 – 24 ans",
    "25_30": "25 – 30 ans",
    over_30: "Plus de 30 ans",
  },
  gender: {
    female: "Femme",
    male: "Homme",
    non_binary: "Non-binaire",
    prefer_not_to_say: "Préfère ne pas dire",
  },
  ai: {
    noData:
      "Je n’ai pas cette information dans les archives. Vous pouvez créer la fiche manquante depuis l’espace admin.",
    askPlaceholder: "Posez une question sur les archives de l’IFT...",
    disclaimer:
      "Réponses strictement ancrées dans les archives vérifiées. L’IA propose, l’humain valide.",
  },
  errors: {
    unauthorized: "Authentification requise pour accéder à cette ressource.",
    forbidden: "Vous n’avez pas les droits nécessaires pour cette action.",
    notFound: "Élément introuvable.",
    validation: "Certains champs sont invalides.",
    rateLimit: "Trop de requêtes. Veuillez patienter quelques instants.",
  },
} as const;

export type Dictionary = typeof fr;
