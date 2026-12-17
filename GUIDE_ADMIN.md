# Guide d'utilisation rapide — Administrateur IFT (Sankofa)

Ce guide permet à l'équipe de l'Institut français du Togo (IFT Lomé) de prendre en main le portail **Sankofa** en moins de 5 minutes.

---

## 1. Connexion et rôles

| Profil | Permissions | Accès |
| :--- | :--- | :--- |
| **Admin Institut** | Gestion complète (communautés, événements, comptes rendus, conventions, synchro Notion, paramètres, journal d'audit) | `/admin` |
| **Direction (lecture seule)** | Consultation de tous les indicateurs, conventions, journaux d'audit et bilan imprimable, sans modification | `/admin` · `/impact` |
| **Responsable communauté** | Proposition d'événement, mise à jour de fiche et dépôt photo pour sa communauté (validation requise par l'IFT) | `/contribuer` |
| **Visiteur public** | Carte vivante, annuaire public, agenda, inscription, check-in QR anonyme, recherche publique (`Ctrl K`) | `/` · `/communautes` · `/agenda` |

> **Évaluation jury :** tant que le mode démo est activé, le bouton **Démo jury** (en bas à droite) ou l'écran `/admin` permet de basculer entre ces 4 profils en un clic sans créer de mot de passe.

---

## 2. Les 5 opérations clés au quotidien

### A. Traiter le détecteur d'oublis (`Vue d'ensemble`)
1. Ouvrez **Espace admin** (`/admin`).
2. La colonne **À faire aujourd'hui** signale automatiquement :
   * les événements terminés sans compte rendu ;
   * les communautés dont l'activité est en baisse (score < 70 ou inactivité > 75 jours) ;
   * les conventions arrivant à échéance (< 90, 60 ou 30 jours).
3. Cliquez directement sur le bouton d'action associé (*Rédiger un CR*, *Préparer la relance*, *Contacter*).

### B. Créer un événement & ouvrir le Check-in QR
1. Cliquez sur **+ Nouvel événement** (raccourci clavier **`N`**) dans `/admin`.
2. Renseignez communauté hôte, co-organisateurs éventuels, lieu (`Médiathèque`, `Salle de conférence`, `Espace extérieur`, `Hors les murs`) et horaire. Le portail vérifie les conflits de salle.
3. Depuis `/agenda` ou la fiche événement, cliquez sur **Check-in QR** pour afficher le lien `/checkin/[token]`. Sur le terrain, les participants scannent le QR code et valident **tranche d'âge + genre + consentement statistique** en 10 secondes (fonctionne aussi hors connexion avec synchronisation différée).

### C. Rédiger un compte rendu en 2 minutes (`Capture terrain`)
1. Cliquez sur **Capture terrain (2 min)** dans `/admin`.
2. Choisissez votre source : **Texte brut**, **Dictée vocale** (micro) ou **Photo de notes / feuille d'émargement**.
3. Cliquez sur **Pré-remplir la fiche** : Sankofa extrait les faits marquants, difficultés, recommandations et les **4 chiffres clés** (inscrits, présents, jeunes 15–30 ans, femmes).
4. **Validation humaine obligatoire :** vérifiez et corrigez les chiffres encadrés en or puis cliquez sur **Valider & publier**. Aucun compte rendu n'est archivé automatiquement sans action humaine.

### D. Suivre les conventions confidentielles (`Conventions`)
1. Ouvrez l'onglet **Conventions** dans `/admin`.
2. Les conventions sont **strictement invisibles** pour les visiteurs publics et responsables de communauté (blocage serveur HTTP 403 + politiques RLS Supabase).
3. Téléchargez un PDF via **Télécharger PDF sécurisé** (URL signée éphémère de 120 secondes, chaque consultation est enregistrée dans le journal d'audit) ou déclenchez une relance avant expiration.

### E. Synchroniser Notion & résoudre les conflits (`Notion & Conflits`)
1. Ouvrez l'onglet **Notion & Conflits** pour voir l'état des 4 bases liées (`Communautés`, `Événements`, `Comptes rendus`, `Conventions`).
2. Cliquez sur **Synchroniser maintenant** pour lancer un échange incrémental idempotent (sans duplication).
3. Si une fiche événement a été modifiée à la fois sur Sankofa et dans Notion, Sankofa bloque l'écrasement et affiche côte à côte la version **Portail** et la version **Notion** : choisissez **Garder Portail**, **Garder Notion** ou **Fusionner**.

---

## 3. Recherche documentaire & export bilan
* **`Ctrl K` (ou `Cmd K` sur Mac) :** interrogez les archives depuis n'importe quelle page. Les réponses s'appuient exclusivement sur les données autorisées par votre rôle, avec liens sources vérifiables.
* **Bilan Direction (`/impact`) :** activez le **Mode Réunion de direction**, ou cliquez sur **Exporter PDF** (`/impact/print`), CSV ou Markdown. Tous les croisements démographiques contenant moins de 5 personnes sont automatiquement masqués (Loi togolaise n° 2019-014 et RGPD).
