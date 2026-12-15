# Sankofa — Portail des Communautés & Archives de l'IFT

> **« Avec ce portail, l'IFT ne perd plus jamais une idée, un partenaire ni une convention — et peut prouver son impact en 30 secondes. »**

Plateforme développée pour le **Hackathon IFT — Les Pros de la Tech × Notion Fest** (Licence MIT).

## Points forts

- **Carte vivante de l'écosystème (`/`)** : graphe physique `d3-force` interactif (taille par effectif, couleur par domaine, halo sur événement imminent, atténuation si inactivité), carte SVG des quartiers de Lomé et liste navigable au clavier.
- **Radar de santé transparent (`/communautes`)** : score 0–100 expliqué sur 5 critères (40 % récence, 25 % fréquence 12 mois, 15 % participation, 10 % complétude des comptes rendus, 10 % convention) + **Passeport communautaire** exportable en PDF (`/communautes/[slug]`).
- **Mémoire conversationnelle sourcée (`Ctrl/Cmd + K`)** : réponses ancrées uniquement sur les données autorisées par rôle, pastilles sources cliquables, mini-graphique comparatif et protection anti-injection.
- **Capture terrain en 2 minutes (`/admin`)** : saisie texte, dictée vocale (**Groq Whisper** `whisper-large-v3-turbo`) ou photo de notes manuscrites -> structuration JSON validée par Zod -> **validation humaine obligatoire** -> synchronisation **Notion**.
- **Conventions & Détecteur d'oublis (`/admin`)** : alertes automatiques 90/60/30 jours, accès restreint `admin` / `direction`, relance préremplie, journal d'audit et résolution de conflits Notion côte-à-côte.
- **Impact & Inclusion (`/impact`)** : jauges d'objectifs jeunesse (15–30 ans) & femmes, carte thermique mois × lieu, seuils d'anonymisation `>= 5` personnes, Mode Réunion de direction, exports PDF (`/impact/print`), Markdown et CSV.
- **Mode terrain & Démo jury** : check-in QR anonymisé hors-ligne (`/checkin/[token]`), export `.ics` & flux iCal, visite guidée 90 s avec **narration vocale française** (`Web Speech API`), simulation d'événement et réinitialisation 1 clic.

## Architecture Dual-Mode (0 friction en démo, prêt pour la prod)

L'application démarre **immédiatement** sans aucune clé externe grâce au mode autonome intégré (`LocalSankofaRepository` + miroir Notion local + fallback IA déterministe 100 % sourcé), tout en étant prête pour :

1. **Supabase** (PostgreSQL + RLS stricte sur 19 tables + `pgvector` + Storage privé) : migrations dans [supabase/migrations/](supabase/migrations).
2. **Groq & bascule Anthropic Claude** : `GROQ_API_KEY` (`llama-3.3-70b-versatile`, `whisper-large-v3-turbo`) ou `AI_PROVIDER=anthropic` avec `ANTHROPIC_API_KEY`.
3. **Notion API** : `NOTION_TOKEN` + IDs des 4 bases (`Communautés`, `Événements`, `Comptes rendus`, `Conventions`).

Voir [.env.example](.env.example) pour toutes les variables disponibles.

## Démarrage local

```bash
npm install
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000).

## Vérifications qualité & tests

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
npm run test:e2e
```
