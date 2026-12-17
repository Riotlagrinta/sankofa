# Sankofa — Portail des Communautés & Archives de l'IFT (Lomé)

> **« Centraliser les communautés tech de Lomé, historiser leurs événements, sécuriser les conventions et mesurer l'impact auprès de la jeunesse — sans jamais perdre la mémoire institutionnelle. »**

* **Application déployée (Production Vercel) :** [https://sankofa-ift-lome.vercel.app](https://sankofa-ift-lome.vercel.app)
* **Dépôt GitHub :** [https://github.com/Riotlagrinta/sankofa](https://github.com/Riotlagrinta/sankofa)
* **Guide Administrateur IFT :** [GUIDE_ADMIN.md](GUIDE_ADMIN.md)

---

## 1. Comptes et accès de test par rôle (Évaluation Jury)

Pour faciliter l'évaluation complète par le jury sans bloquer l'accès derrière une création manuelle de compte, le portail propose un **sélectionneur d'évaluation par rôle** (`Démo jury` en bas à droite de l'écran, et directement sur `/admin` ou `/contribuer`), appuyé par des cookies signés HMAC (`SHA-256` + `timingSafeEqual`) :

| Rôle (Cahier des charges LPT) | Profil de test | Courriel associé | Périmètre & test recommandé |
| :--- | :--- | :--- | :--- |
| **Admin Institut** | `Aïcha Kossi (Admin IFT)` | `aicha.kossi@ift-lome.tg` | `/admin` : détecteur d'oublis, création événement (`N`), capture terrain 2 min, validation CR, gestion conventions & PDF, synchro Notion, audit logs. |
| **Direction (lecture seule)** | `Marc Lawson (Direction IFT)` | `direction@ift-lome.tg` | `/impact` + `/admin` : lecture des conventions, journal d'audit et mode *Réunion de direction*, blocage `403` sur toute modification. |
| **Responsable communauté** | `Coordination Togolaises In Science` | `contact@togolaisesinscience.org` | `/contribuer` (lien magique 30 min ou bascule 1 clic) : proposition d'événement, mise à jour fiche, dépôt photo avec consentement image ; blocage `403` sur `/admin` et `/api/conventions`. |
| **Visiteur public** | `Visiteur public` | — | `/`, `/communautes`, `/agenda`, `/checkin/[token]`, `/impact` : Carte vivante, passeports publics, inscription avec consentement explicite, check-in QR anonyme, recherche `Ctrl K` sans fuite confidentielle. |

> **Mode strict production (`DEMO_MODE=disabled`) :** désactive les bascules de démonstration côté API (`/api/auth/demo`, `/api/demo/*`) et impose l'authentification **Supabase Auth** (`public.profiles`) pour l'équipe IFT et les liens magiques signés HMAC pour les responsables communautaires.

---

## 2. Fonctionnalités principales

* **Carte vivante & Annuaire (`/`, `/communautes`, `/communautes/[slug]`) :** graphe interactif `d3-force` reliant l'IFT aux communautés partenaires de Lomé (*Python Togo*, *GDG Lomé*, *Friends of Figma Lomé*, *TIDD*, *Togolaises In Science*, *WoeLab*, *TDev*, *Nunya Lab & Cube*, plus une fiche bac à sable *Programme Test IFT (Démo)* isolant les scénarios d'alertes), carte géographique SVG des quartiers de Lomé et score de santé transparent sur 100 (récence 40 %, fréquence 25 %, participation 15 %, comptes rendus 10 %, convention 10 %).
* **Agenda & Check-in QR terrain hors-ligne (`/agenda`, `/checkin/[token]`) :** inscription avec consentement explicite RGPD / Loi togolaise n° 2019-014, export `.ics` & flux iCal, et check-in anonyme sur mobile avec file de synchronisation hors-ligne (`localStorage` + idempotence `clientCheckinId`).
* **Mesure d'impact & Anonymisation stricte (`/impact`, `/impact/print`) :** indicateurs jeunesse (15–30 ans) & participation féminine, comparatif mensuel 2025/2026, carte thermique par lieu, mode *Réunion de direction*, exports PDF/CSV/Markdown, et masquage automatique de tout croisement démographique `< 5` personnes.
* **Cockpit Admin & Capture terrain 2 minutes (`/admin`) :** détecteur d'oublis, prise de notes terrain (texte, dictée vocale, photo) avec extraction des 4 chiffres clés et validation humaine obligatoire, suivi des conventions confidentielles (alertes 90/60/30 j, URLs signées éphémères 120 s), journal d'audit.
* **Recherche documentaire sourcée (`Ctrl K`) :** interrogation des archives avec sources cliquables et refus de réponse non ancrée.
* **Miroir collaboratif Notion (Bonus) :** synchronisation incrémentale bidirectionnelle entre PostgreSQL et 4 bases Notion (*Communautés*, *Événements*, *Comptes rendus*, *Conventions*) avec idempotence, bridage à ~3 req/s (`350 ms`) et arbitrage humain des conflits.

---

## 3. Choix techniques & Sécurité

* **Stack utilisée :**
  * **Front-end & Back-end :** Next.js `16` (App Router), React `19`, TypeScript strict, Tailwind CSS v4, Zod `4`.
  * **Base de données PostgreSQL & Stockage :** **Supabase** (PostgreSQL managé + politiques RLS strictes sur les tables confidentielles + bucket privé `conventions` + vues d'anonymisation SQL `v_inclusion_demographics`). *Note : la stack recommandée mentionnait Neon Postgres et Auth.js/Better Auth ; Supabase a été retenu pour bénéficier nativement du PostgreSQL géré, du Row Level Security, du stockage privé chiffré pour les PDF de conventions et de l'authentification SSR unifiée, tout en conservant un mode local autonome (`LocalSankofaRepository`) si aucune variable n'est fournie.*
  * **Déploiement & Intégrations :** Vercel (Production), Notion API (`@notionhq/client`), Groq API (`llama-3.3-70b-versatile` / `whisper-large-v3-turbo` avec bascule Anthropic Claude ou index local déterministe).
* **Conformité RGPD & Loi togolaise n° 2019-014 :**
  * **Minimisation des données :** le check-in QR sur le terrain ne collecte aucun nom ni courriel (uniquement tranche d'âge et genre) ; les inscriptions stockent un empreinte SHA-256 du courriel pour l'anti-doublon.
  * **Consentement explicite :** case à cocher obligatoire validée côté serveur et client sur l'inscription événement (`/agenda`), sur le check-in statistique (`/checkin/[token]`) et sur le dépôt photo communautaire (`/contribuer`).
  * **Étanchéité des conventions & audit :** blocage serveur `403` pour `public` et `member` sur `/api/conventions/*`, filtrage strict des passeports et réponses IA, et journalisation dans `audit_logs` des actions sensibles (conventions créées/modifiées/relancées/consultées, validations de comptes rendus, événements, propositions, résolutions Notion).

---

## 4. Procédure de déploiement (Local → Supabase → Notion → Vercel)

### A. Prérequis
* Node.js `>= 20` et `npm`
* Un projet **Supabase** (PostgreSQL), une intégration **Notion** (optionnel) et une clé **Groq** (optionnel)

### B. Installation locale
```bash
git clone https://github.com/Riotlagrinta/sankofa.git
cd sankofa
npm install
cp .env.example .env.local
npm run dev
```
Sans variable d'environnement, l'application démarre immédiatement avec `LocalSankofaRepository` sur [http://localhost:3000](http://localhost:3000).

### C. Base de données PostgreSQL / Supabase
Dans le **SQL Editor** de votre projet Supabase, exécutez dans l'ordre les scripts du dossier [supabase/migrations/](supabase/migrations) :
1. [0001_init_sankofa.sql](supabase/migrations/0001_init_sankofa.sql) — Création des tables (`communities`, `events`, `reports`, `conventions`, `participants`, `registrations`, `checkins`, `audit_logs`, `sync_logs`, etc.).
2. [0002_views_and_rls.sql](supabase/migrations/0002_views_and_rls.sql) — Vues agrégées (`v_kpi_global`, `v_kpi_monthly`, `v_inclusion_demographics` avec anonymisation `< 5`) et politiques Row Level Security (RLS).
3. [0004_seed_real_lome_data.sql](supabase/migrations/0004_seed_real_lome_data.sql) — Jeu initial idempotent des communautés réelles de Lomé + fiche bac à sable d'évaluation (préserve `public.profiles`).
4. Créez un bucket Storage privé nommé **`conventions`** pour héberger les PDF confidentiels.

### D. Synchronisation Notion (optionnel)
1. Créez une intégration interne sur [notion.so/my-integrations](https://www.notion.so/my-integrations) et copiez le jeton dans `NOTION_TOKEN`.
2. Partagez les 4 bases Notion (*Communautés*, *Événements*, *Comptes rendus*, *Conventions*) avec cette intégration et renseignez `NOTION_COMMUNITIES_DB_ID`, `NOTION_EVENTS_DB_ID`, `NOTION_REPORTS_DB_ID`, `NOTION_CONVENTIONS_DB_ID`.

### E. Déploiement sur Vercel
1. Importez le dépôt GitHub sur Vercel (framework **Next.js**).
2. Ajoutez les variables d'environnement décrites dans [.env.example](.env.example) :
   * `DEMO_MODE=enabled` (ou `disabled` après évaluation jury)
   * `DEMO_AUTH_SECRET` (chaîne aléatoire `>= 32` caractères)
   * `NEXT_PUBLIC_SITE_URL=https://votre-domaine.vercel.app`
   * `CRON_SECRET`
   * `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   * `GROQ_API_KEY`, `NOTION_TOKEN` + IDs des 4 bases Notion
3. Lancez le déploiement (`vercel --prod` ou via GitHub push sur `main`).

---

## 5. Vérifications qualité & tests

```bash
npx tsc --noEmit    # Vérification stricte des types TypeScript
npm run lint        # ESLint
npm test            # Tests unitaires et d'intégration (Vitest)
npm run build       # Build de production Next.js
npm run test:e2e    # Parcours bout-en-bout Playwright (Chromium)
```
