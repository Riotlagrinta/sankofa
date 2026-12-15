-- ============================================================================
-- Sankofa — 0004_seed_real_lome_data.sql
-- Script idempotent de réinitialisation propre vers les données réelles
-- publiques de Lomé & IFT + fiche neutre [Démo IFT] (Option 1).
-- Exécutable directement dans Supabase SQL Editor (préserve public.profiles).
-- ============================================================================

BEGIN;

-- 1. Nettoyage ordonné respectant les clés étrangères (préserve les comptes public.profiles)
UPDATE public.profiles SET community_id = NULL WHERE community_id IS NOT NULL;

DELETE FROM public.checkins;
DELETE FROM public.registrations;
DELETE FROM public.participants;
DELETE FROM public.media;
DELETE FROM public.report_versions;
DELETE FROM public.reports;
DELETE FROM public.event_co_organizers;
DELETE FROM public.community_proposals;
DELETE FROM public.notifications;
DELETE FROM public.sync_logs;
DELETE FROM public.embeddings;
DELETE FROM public.ai_logs;
DELETE FROM public.audit_logs;
DELETE FROM public.events;
DELETE FROM public.conventions;
DELETE FROM public.communities;
DELETE FROM public.goals;
DELETE FROM public.portal_settings;

-- 2. 9 Communautés (8 réelles de Lomé + 1 fiche neutre [Démo IFT])
INSERT INTO public.communities (
  id, slug, name, domain, domain_label, description, summary_ai, color_hex,
  status, member_count, contact_name, contact_email, contact_phone, preferred_channel,
  tags, links, health_score, health_trend, health_breakdown, first_contact_at, notion_page_id
) VALUES
  (
    '11111111-1111-4111-8111-111111111101', 'python-togo', 'Python Togo', 'ia', 'IA et Data',
    'Communauté officielle dédiée au langage Python, à la science des données et à l''intelligence artificielle au Togo ; organise PyCon Togo et PyDay Togo.',
    'Communauté Python, Data Science et IA au Togo ; organise PyCon Togo et PyDay Togo.',
    '#9B6BFF', 'conventioned', 180, 'Coordination Python Togo', 'contact@pytogo.org', '+22890000101', 'whatsapp',
    ARRAY['python','ia','data','open-source'],
    '{"website":"https://pytogo.org","github":"https://github.com/pythontogo"}'::jsonb,
    55.00, 'flat', '{"recencyScore":6,"frequencyScore":16,"attendanceScore":15,"reportScore":8,"conventionScore":10,"total":55,"statusColor":"orange","explanation":"Score 55/100 : Récence 6/40 (dernière activité il y a 108 jour(s)), Fréquence 12 mois 16/25 (2 événement(s)), Participation 15/15, Comptes rendus 8/10, Convention 10/10.","suggestedAction":"Relancer Python Togo : aucune activité depuis 108 jours."}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 520), 'notion-com-python-togo'
  ),
  (
    '11111111-1111-4111-8111-111111111102', 'gdg-lome', 'GDG Lomé', 'web', 'Web et Mobile',
    'Google Developer Groups Lomé, actif depuis 2011 ; fédère les développeurs web, cloud et mobile autour du DevFest Lomé, de I/O Extended et de Build with AI.',
    'Google Developer Groups Lomé, actif depuis 2011 ; organise le DevFest Lomé, I/O Extended et Build with AI.',
    '#4C8DFF', 'conventioned', 240, 'Coordination GDG Lomé', 'contact@gdglome.org', '+22890000102', 'email',
    ARRAY['web','cloud','mobile','devfest'],
    '{"website":"https://gdglome.org"}'::jsonb,
    80.00, 'up', '{"recencyScore":40,"frequencyScore":10,"attendanceScore":12,"reportScore":8,"conventionScore":10,"total":80,"statusColor":"green","explanation":"Score 80/100 : Récence 40/40 (dernière activité il y a 3 jour(s)), Fréquence 12 mois 10/25 (1 événement(s)), Participation 12/15, Comptes rendus 8/10, Convention 10/10.","suggestedAction":"Compléter les comptes rendus manquants de GDG Lomé."}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 680), 'notion-com-gdg-lome'
  ),
  (
    '11111111-1111-4111-8111-111111111103', 'friends-of-figma-lome', 'Friends of Figma Lomé', 'design', 'Design et création',
    'Chapitre officiel Figma de Lomé réunissant designers UI/UX, ergonomes et créateurs produit autour d''ateliers design system et prototypage.',
    'Chapitre officiel Figma de Lomé réunissant designers UI/UX et créateurs produit autour d''ateliers design.',
    '#F06FA8', 'active', 110, 'Coordination Friends of Figma Lomé', 'coordination@figma-lome.example.tg', '+22890000103', 'whatsapp',
    ARRAY['ui-ux','figma','design-system','produit'],
    '{"website":"https://friends.figma.com"}'::jsonb,
    69.00, 'flat', '{"recencyScore":30,"frequencyScore":10,"attendanceScore":15,"reportScore":10,"conventionScore":4,"total":69,"statusColor":"orange","explanation":"Score 69/100 : Récence 30/40 (dernière activité il y a 38 jour(s)), Fréquence 12 mois 10/25 (1 événement(s)), Participation 15/15, Comptes rendus 10/10, Convention 4/10.","suggestedAction":"Planifier un nouvel atelier ou co-organisation avec Friends of Figma Lomé."}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 390), 'notion-com-friends-of-figma-lome'
  ),
  (
    '11111111-1111-4111-8111-111111111104', 'tidd-lome', 'TIDD (Tech & Innovations)', 'impact', 'Impact social',
    'Organisation basée à Avédji (Lomé) œuvrant pour les STEM, la robotique éducative et le numérique durable en partenariat avec l''IFT.',
    'Organisation basée à Avédji (Lomé) œuvrant pour les STEM, la robotique éducative et le numérique durable avec l''IFT.',
    '#1E9E6A', 'conventioned', 130, 'Bureau TIDD Lomé', 'coordination@tidd-lome.example.tg', '+22890000104', 'email',
    ARRAY['stem','robotique','developpement-durable','jeunes'],
    '{}'::jsonb,
    47.00, 'flat', '{"recencyScore":2,"frequencyScore":10,"attendanceScore":15,"reportScore":10,"conventionScore":10,"total":47,"statusColor":"orange","explanation":"Score 47/100 : Récence 2/40 (dernière activité il y a 263 jour(s)), Fréquence 12 mois 10/25 (1 événement(s)), Participation 15/15, Comptes rendus 10/10, Convention 10/10.","suggestedAction":"Relancer TIDD (Tech & Innovations) : aucune activité depuis 263 jours."}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 440), 'notion-com-tidd-lome'
  ),
  (
    '11111111-1111-4111-8111-111111111105', 'togolaises-in-science', 'Togolaises In Science', 'impact', 'Impact social',
    'Réseau dédié aux femmes dans les sciences, technologies, ingénierie et mathématiques (STEM) au Togo ; porte le Hackathon Climat & Innovation à l''IFT.',
    'Réseau dédié aux femmes dans les STEM au Togo ; porte le Hackathon Climat & Innovation à l''IFT.',
    '#1E9E6A', 'active', 145, 'Coordination Togolaises In Science', 'contact@togolaisesinscience.org', '+22890000105', 'whatsapp',
    ARRAY['femmes','stem','climat','jeunes'],
    '{"website":"https://togolaisesinscience.org"}'::jsonb,
    65.00, 'flat', '{"recencyScore":30,"frequencyScore":10,"attendanceScore":11,"reportScore":10,"conventionScore":4,"total":65,"statusColor":"orange","explanation":"Score 65/100 : Récence 30/40 (dernière activité il y a 38 jour(s)), Fréquence 12 mois 10/25 (1 événement(s)), Participation 11/15, Comptes rendus 10/10, Convention 4/10.","suggestedAction":"Planifier un nouvel atelier ou co-organisation avec Togolaises In Science."}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 350), 'notion-com-togolaises-in-science'
  ),
  (
    '11111111-1111-4111-8111-111111111106', 'woelab-lome', 'WoeLab', 'entre', 'Entrepreneuriat tech',
    'Fablab citoyen pionnier fondé en 2012 à Lomé autour du LowHighTech, de l''écosystème Silicon Villa et de l''innovation urbaine collaborative.',
    'Fablab citoyen pionnier fondé en 2012 à Lomé autour du LowHighTech et de l''innovation urbaine collaborative.',
    '#F28C28', 'active', 115, 'Coordination WoeLab Lomé', 'coordination@woelab-lome.example.tg', '+22890000106', 'email',
    ARRAY['fablab','lowhightech','siliconvilla','entrepreneuriat'],
    '{}'::jsonb,
    75.00, 'flat', '{"recencyScore":40,"frequencyScore":10,"attendanceScore":11,"reportScore":10,"conventionScore":4,"total":75,"statusColor":"green","explanation":"Score 75/100 : Récence 40/40 (dernière activité il y a 14 jour(s)), Fréquence 12 mois 10/25 (1 événement(s)), Participation 11/15, Comptes rendus 10/10, Convention 4/10.","suggestedAction":"Planifier un nouvel atelier ou co-organisation avec WoeLab."}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 780), 'notion-com-woelab-lome'
  ),
  (
    '11111111-1111-4111-8111-111111111107', 'tdev-togo', 'TDev (Togo Developers)', 'web', 'Web et Mobile',
    'Collectif de développeurs togolais fondé en 2020 ; anime le TDEV Festival, l''entraide technique et les rencontres open source à Lomé.',
    'Collectif de développeurs togolais fondé en 2020 ; anime le TDEV Festival et des rencontres techniques à Lomé.',
    '#4C8DFF', 'active', 210, 'Coordination TDev Togo', 'contact@ourtdev.com', '+22890000107', 'whatsapp',
    ARRAY['developpeurs','open-source','tdev-festival'],
    '{"website":"https://ourtdev.com"}'::jsonb,
    42.00, 'flat', '{"recencyScore":6,"frequencyScore":10,"attendanceScore":15,"reportScore":7,"conventionScore":4,"total":42,"statusColor":"orange","explanation":"Score 42/100 : Récence 6/40 (dernière activité il y a 108 jour(s)), Fréquence 12 mois 10/25 (1 événement(s)), Participation 15/15, Comptes rendus 7/10, Convention 4/10.","suggestedAction":"Relancer TDev (Togo Developers) : aucune activité depuis 108 jours."}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 410), 'notion-com-tdev-togo'
  ),
  (
    '11111111-1111-4111-8111-111111111109', 'nunya-lab-cube', 'Nunya Lab & Cube', 'entre', 'Entrepreneuriat tech',
    'Pôles d''incubation et d''accélération à Lomé accompagnant les jeunes porteurs de projets numériques via mentorat, ateliers produit et DemoDays.',
    'Pôles d''incubation à Lomé accompagnant les jeunes porteurs de projets via mentorat et DemoDays.',
    '#F28C28', 'active', 125, 'Coordination Nunya Lab & Cube', 'contact@saeicube.com', '+22890000109', 'linkedin',
    ARRAY['incubation','startups','mentoring','demodays'],
    '{"website":"https://saeicube.com"}'::jsonb,
    54.00, 'flat', '{"recencyScore":40,"frequencyScore":10,"attendanceScore":0,"reportScore":0,"conventionScore":4,"total":54,"statusColor":"orange","explanation":"Score 54/100 : Récence 40/40 (dernière activité il y a 3 jour(s)), Fréquence 12 mois 10/25 (1 événement(s)), Participation 0/15, Comptes rendus 0/10, Convention 4/10.","suggestedAction":"Compléter les comptes rendus manquants de Nunya Lab & Cube."}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 320), 'notion-com-nunya-lab-cube'
  ),
  (
    '11111111-1111-4111-8111-111111111108', 'programme-test-ift-demo', 'Programme Test IFT (Démo)', 'cyber', 'Cybersécurité',
    'Fiche bac à sable neutre dédiée aux scénarios de démonstration Sankofa (alertes de baisse d''activité, contact manquant, conflit Notion et conventions de test).',
    'Fiche bac à sable dédiée à la démonstration des alertes (score en baisse, relance et conventions de test).',
    '#C2455A', 'paused', 75, NULL, NULL, NULL, NULL,
    ARRAY['demo-ift','bac-a-sable','alertes'],
    '{}'::jsonb,
    31.00, 'down', '{"recencyScore":6,"frequencyScore":10,"attendanceScore":9,"reportScore":0,"conventionScore":6,"total":31,"statusColor":"red","explanation":"Score 31/100 : Récence 6/40 (dernière activité il y a 101 jour(s)), Fréquence 12 mois 10/25 (1 événement(s)), Participation 9/15, Comptes rendus 0/10, Convention 6/10.","suggestedAction":"Relancer Programme Test IFT (Démo) : aucune activité depuis 101 jours."}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 460), 'notion-com-programme-test-ift-demo'
  );

-- 3. 13 Événements réels vérifiés + 1 atelier démo bac à sable
INSERT INTO public.events (
  id, slug, community_id, title, description, event_format, event_date, end_date,
  location_name, neighborhood, capacity, is_public, status, recurrence_rule, qr_token, checkin_open,
  expected_participants, actual_participants, youth_15_30_count, women_count, notion_page_id, notion_last_edited_at, sync_status
) VALUES
  ('22222222-2222-4222-8222-222222222201', 'novembre-numerique-2024-lancement-fablab-ift', '11111111-1111-4111-8111-111111111106',
   'Novembre Numérique 2024 : Lancement Médiathèque, FabLab & Micro-Folie',
   'Soirée d''ouverture de Novembre Numérique à l''Institut français du Togo avec démonstrations FabLab LowHighTech par WoeLab et ateliers web avec GDG Lomé.',
   'conference', '2024-11-01T15:00:00Z'::timestamptz, '2024-11-01T18:00:00Z'::timestamptz,
   'Médiathèque de l''IFT', 'Centre-ville (IFT)', 90, true, 'completed', NULL, 'qr-sankofa-ev01', false,
   60, 62, 45, 22, 'notion-evt-01', '2024-11-03T12:00:00Z'::timestamptz, 'synced'),
  ('22222222-2222-4222-8222-222222222202', 'tech-communities-day-2025-lome', '11111111-1111-4111-8111-111111111102',
   'Tech Communities Day 2025 : Mobilité urbaine & innovation',
   'Journée inter-communautés réunissant développeurs, designers et passionnés d''IA autour de solutions numériques pour la mobilité urbaine à Lomé.',
   'conference', '2025-07-19T09:00:00Z'::timestamptz, '2025-07-19T16:00:00Z'::timestamptz,
   'Salle de conférence de l''IFT', 'Centre-ville (IFT)', 110, true, 'completed', NULL, 'qr-sankofa-ev02', false,
   70, 78, 60, 26, 'notion-evt-02', '2025-07-21T16:00:00Z'::timestamptz, 'synced'),
  ('22222222-2222-4222-8222-222222222203', 'pycon-togo-2025-conference-python-data', '11111111-1111-4111-8111-111111111101',
   'PyCon Togo 2025 — Conférence Python & Data Science',
   'Édition 2025 de la conférence nationale Python Togo : conférences, ateliers Data Science, automatisation et retours d''expérience de l''écosystème local.',
   'conference', '2025-08-23T09:00:00Z'::timestamptz, '2025-08-23T17:00:00Z'::timestamptz,
   'Hors les murs · UniPod Université de Lomé', 'Université de Lomé (UniPod)', 120, true, 'completed', NULL, 'qr-sankofa-ev03', false,
   80, 85, 66, 28, 'notion-evt-03', '2025-08-25T10:00:00Z'::timestamptz, 'synced'),
  ('22222222-2222-4222-8222-222222222204', 'novembre-numerique-2025-minecraft-education', '11111111-1111-4111-8111-111111111104',
   'Novembre Numérique 2025 : Compétition Minecraft Education',
   'Atelier créatif et challenge éducatif autour de la construction durable et des STEM avec TIDD et Togolaises In Science à la Médiathèque de l''IFT.',
   'atelier', '2025-11-15T09:00:00Z'::timestamptz, '2025-11-15T15:00:00Z'::timestamptz,
   'Médiathèque de l''IFT', 'Centre-ville (IFT)', 60, true, 'completed', NULL, 'qr-sankofa-ev04', false,
   45, 48, 44, 21, 'notion-evt-04', '2025-11-17T12:00:00Z'::timestamptz, 'synced'),
  ('22222222-2222-4222-8222-222222222205', 'devfest-lome-2025-cloud-ia-mobile', '11111111-1111-4111-8111-111111111102',
   'DevFest Lomé 2025 — Cloud, IA & Mobile',
   'Rencontre annuelle des développeurs à Lomé autour des technologies Cloud, Flutter, Web performant et intelligence artificielle appliquée.',
   'conference', '2025-12-13T09:00:00Z'::timestamptz, '2025-12-13T17:00:00Z'::timestamptz,
   'Hors les murs · UniPod Lomé', 'Université de Lomé (UniPod)', 150, true, 'completed', NULL, 'qr-sankofa-ev05', false,
   100, 112, 88, 38, 'notion-evt-05', '2025-12-15T11:00:00Z'::timestamptz, 'synced'),
  ('22222222-2222-4222-8222-222222222206', 'atelier-test-demo-prototypage-conflit-notion', '11111111-1111-4111-8111-111111111108',
   'Atelier Test Démo — Prototypage numérique (Conflit Notion)',
   'Séance bac à sable rattachée à Programme Test IFT (Démo) pour illustrer le suivi d''une communauté en pause et la résolution de conflit Notion.',
   'panel', '2026-09-05T17:00:00Z'::timestamptz, '2026-09-05T20:00:00Z'::timestamptz,
   'Salle de conférence de l''IFT', 'Centre-ville (IFT)', 60, true, 'completed', NULL, 'qr-sankofa-ev06', false,
   40, 20, 16, 7, 'notion-evt-06', '2026-09-07T09:00:00Z'::timestamptz, 'conflict'),
  ('22222222-2222-4222-8222-222222222207', 'robotics-for-good-youth-challenge-togo-2026', '11111111-1111-4111-8111-111111111104',
   'Robotics for Good Youth Challenge — Qualification Togo',
   'Compétition nationale de robotique éducative et d''intelligence artificielle pour les jeunes organisée avec TIDD et Python Togo à la Salle de conférence de l''IFT.',
   'hackathon', '2026-03-27T09:00:00Z'::timestamptz, '2026-03-27T16:00:00Z'::timestamptz,
   'Salle de conférence de l''IFT', 'Centre-ville (IFT)', 90, true, 'completed', NULL, 'qr-sankofa-ev07', false,
   70, 74, 68, 36, 'notion-evt-07', '2026-03-28T18:00:00Z'::timestamptz, 'synced'),
  ('22222222-2222-4222-8222-222222222208', 'pycon-togo-2026-ia-open-source-data', '11111111-1111-4111-8111-111111111101',
   'PyCon Togo 2026 — IA, Open Source & Data',
   'Conférence annuelle de Python Togo co-animée avec TDev autour de l''intelligence artificielle appliquée, de la science des données et des logiciels libres.',
   'conference', '2026-08-29T09:00:00Z'::timestamptz, '2026-08-29T17:00:00Z'::timestamptz,
   'Hors les murs · UniPod & Adama Beach', 'Baguida (Adama Beach)', 220, true, 'completed', NULL, 'qr-sankofa-ev08', false,
   150, 180, 144, 62, 'notion-evt-08', NULL, 'pending'),
  ('22222222-2222-4222-8222-222222222210', 'hackathon-climat-innovation-finale-2026', '11111111-1111-4111-8111-111111111105',
   'Hackathon « Climat & Innovation » — Grande finale',
   'Grande finale 100 % féminine portée par Togolaises In Science avec Friends of Figma Lomé autour de solutions tech face aux défis climatiques au Togo.',
   'hackathon', '2026-11-07T09:00:00Z'::timestamptz, '2026-11-07T18:00:00Z'::timestamptz,
   'Salle de conférence de l''IFT', 'Centre-ville (IFT)', 70, true, 'completed', NULL, 'qr-sankofa-ev10', false,
   50, 52, 48, 52, 'notion-evt-10', '2026-11-08T10:00:00Z'::timestamptz, 'synced'),
  ('22222222-2222-4222-8222-222222222211', 'devfest-lome-2026-build-with-ai', '11111111-1111-4111-8111-111111111102',
   'DevFest Lomé 2026 — Build with AI & Architecture Web',
   'Grand rassemblement tech de fin d''année à l''Hôtel Sarakawa réunissant GDG Lomé et Nunya Lab & Cube autour de l''IA générative et des architectures web modernes.',
   'conference', '2026-12-12T09:00:00Z'::timestamptz, '2026-12-12T17:00:00Z'::timestamptz,
   'Hors les murs · Hôtel Sarakawa, Lomé', 'Bè · Littoral (Hôtel Sarakawa)', 250, true, 'completed', NULL, 'qr-sankofa-ev11', false,
   180, NULL, NULL, NULL, 'notion-evt-11', '2026-12-12T18:00:00Z'::timestamptz, 'synced'),
  ('22222222-2222-4222-8222-222222222209', 'tech-meet-up-innover-avec-ia-ift', '11111111-1111-4111-8111-111111111101',
   'Tech Meet Up : Innover avec l''Intelligence Artificielle',
   'Rencontre pratique à la Médiathèque de l''IFT co-animée par Python Togo et GDG Lomé pour explorer les usages concrets de l''IA et des agents documentaires.',
   'atelier', '2026-12-19T09:00:00Z'::timestamptz, '2026-12-19T12:00:00Z'::timestamptz,
   'Médiathèque de l''IFT', 'Centre-ville (IFT)', 60, true, 'planned', 'Chaque 3e samedi du mois', 'qr-sankofa-ev09', true,
   55, NULL, NULL, NULL, 'notion-evt-09', '2026-12-14T09:00:00Z'::timestamptz, 'synced'),
  ('22222222-2222-4222-8222-222222222212', 'atelier-ui-ux-mobile-design-systems', '11111111-1111-4111-8111-111111111103',
   'Atelier UI/UX Mobile & Design Systems',
   'Session pratique animée par Friends of Figma Lomé et TDev autour de la conception d''interfaces mobiles sobres, accessibles et adaptées aux connexions 3G.',
   'atelier', '2027-01-16T10:00:00Z'::timestamptz, '2027-01-16T13:00:00Z'::timestamptz,
   'Médiathèque de l''IFT', 'Centre-ville (IFT)', 55, true, 'planned', NULL, 'qr-sankofa-ev12', false,
   45, NULL, NULL, NULL, 'notion-evt-12', '2026-12-14T10:00:00Z'::timestamptz, 'synced'),
  ('22222222-2222-4222-8222-222222222213', 'rencontre-fablab-lowhightech-startups', '11111111-1111-4111-8111-111111111106',
   'Rencontre FabLab LowHighTech & Startups',
   'Échange ouvert entre makers de WoeLab et jeunes entrepreneurs accompagnés par Nunya Lab & Cube autour du prototypage matériel et logiciel à Lomé.',
   'panel', '2027-01-23T15:00:00Z'::timestamptz, '2027-01-23T18:00:00Z'::timestamptz,
   'Espace extérieur de l''IFT', 'Centre-ville (IFT)', 90, true, 'planned', NULL, 'qr-sankofa-ev13', false,
   70, NULL, NULL, NULL, 'notion-evt-13', '2026-12-14T11:00:00Z'::timestamptz, 'synced'),
  ('22222222-2222-4222-8222-222222222214', 'communalis-bootcamp-ia-de-milieu-woelab-hubcity', '11111111-1111-4111-8111-111111111106',
   'Communalis Bootcamp — IA de milieu & HubCity',
   'Programme intensif mené par WoeLab & HubCity à Lomé avec 15 jeunes talents pour concevoir une intelligence artificielle souveraine, sobre et ancrée dans les usages urbains locaux.',
   'atelier', '2026-12-01T09:00:00Z'::timestamptz, '2026-12-22T18:00:00Z'::timestamptz,
   'Hors les murs · WoeLab Silicon Villa (Djidjolé)', 'Djidjolé (WoeLab)', 25, true, 'completed', NULL, 'qr-sankofa-ev14', false,
   15, 15, 15, 6, 'notion-evt-14', '2026-12-05T16:00:00Z'::timestamptz, 'synced');

INSERT INTO public.event_co_organizers (event_id, community_id) VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111102'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111107'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111103'),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111102'),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111105'),
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111107'),
  ('22222222-2222-4222-8222-222222222207', '11111111-1111-4111-8111-111111111101'),
  ('22222222-2222-4222-8222-222222222208', '11111111-1111-4111-8111-111111111107'),
  ('22222222-2222-4222-8222-222222222210', '11111111-1111-4111-8111-111111111103'),
  ('22222222-2222-4222-8222-222222222211', '11111111-1111-4111-8111-111111111109'),
  ('22222222-2222-4222-8222-222222222209', '11111111-1111-4111-8111-111111111102'),
  ('22222222-2222-4222-8222-222222222212', '11111111-1111-4111-8111-111111111107'),
  ('22222222-2222-4222-8222-222222222213', '11111111-1111-4111-8111-111111111109');

-- 4. 8 Comptes rendus (ev08 et ev11 volontairement sans CR pour le détecteur d'oublis)
INSERT INTO public.reports (
  id, event_id, version, status, summary, highlights, difficulties, recommendations,
  lessons_learned, next_actions, detected_metrics, source_type, ai_generated, ai_model,
  validated_by_name, validated_at, notion_page_id
) VALUES
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', 1, 'public',
   'Lancement très suivi de Novembre Numérique 2024 à la Médiathèque de l''IFT (62 présents dont 45 jeunes de 15 à 30 ans). Démonstrations FabLab LowHighTech par WoeLab et ateliers web GDG Lomé.',
   ARRAY['Inauguration des activités FabLab & Micro-Folie devant un public étudiant nombreux','Co-animation dynamique entre WoeLab et GDG Lomé'],
   ARRAY['Forte affluence nécessitant deux rotations d''accès à l''atelier FabLab'],
   ARRAY['Prévoir une pré-inscription par créneau horaire pour les démonstrations matérielles'],
   'Associer démonstrations concrètes LowHighTech et ateliers web attire un public mixte makers-développeurs.',
   ARRAY['Reconduire la collaboration FabLab lors des éditions suivantes'],
   '{"registered":68,"actualParticipants":62,"youth1530":45,"womenCount":22}'::jsonb,
   'manual', false, NULL, 'Aïcha Kossi (Admin IFT)', '2024-11-03T14:00:00Z'::timestamptz, 'notion-rep-01'),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222202', 1, 'public',
   'Tech Communities Day 2025 réussi à la Salle de conférence de l''IFT avec 78 participants issus de GDG Lomé, Python Togo, TDev et Friends of Figma Lomé.',
   ARRAY['78 participants engagés autour des défis de mobilité urbaine à Lomé','Co-organisation exemplaire entre 4 communautés tech de l''écosystème'],
   ARRAY['Manque de multiprises sur les tables latérales'],
   ARRAY['Ajouter 4 rallonges dans la checklist matériel de la Salle de conférence'],
   'Les sessions croisant design UI/UX et développement mobile produisent des prototypes plus aboutis.',
   ARRAY['Partager les synthèses des groupes mobilité avec les partenaires'],
   '{"registered":84,"actualParticipants":78,"youth1530":60,"womenCount":26}'::jsonb,
   'text', true, 'llama-3.3-70b-versatile', 'Aïcha Kossi (Admin IFT)', '2025-07-21T15:00:00Z'::timestamptz, 'notion-rep-02'),
  ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222203', 1, 'public',
   'PyCon Togo 2025 à UniPod (Université de Lomé) a réuni 85 participants (66 jeunes de 15 à 30 ans) autour de Python, Data Science et partage open source.',
   ARRAY['85 participants dont 28 femmes lors des conférences et ateliers pratiques','Forte mobilisation des étudiants de l''Université de Lomé'],
   ARRAY['Wi-Fi campus sollicité pendant le téléchargement des paquets Python'],
   ARRAY['Préparer un miroir local des dépendances Python sur clé USB'],
   'La mise en place d''un environnement pré-packagé fait gagner 30 minutes sur les ateliers Data.',
   ARRAY['Préparer l''édition PyCon Togo 2026 avec TDev'],
   '{"registered":92,"actualParticipants":85,"youth1530":66,"womenCount":28}'::jsonb,
   'voice', true, 'llama-3.3-70b-versatile', 'Aïcha Kossi (Admin IFT)', '2025-08-25T11:00:00Z'::timestamptz, 'notion-rep-03'),
  ('33333333-3333-4333-8333-333333333304', '22222222-2222-4222-8222-222222222204', 1, 'validated',
   'Compétition Minecraft Education réussie à la Médiathèque de l''IFT (48 participants dont 44 jeunes et 21 filles) co-animée par TIDD et Togolaises In Science.',
   ARRAY['48 jeunes mobilisés sur des défis de ville durable dans Minecraft Education','Encadrement pédagogique assuré conjointement par TIDD et Togolaises In Science'],
   ARRAY['Quelques postes nécessitaient une mise à jour de licence avant le démarrage'],
   ARRAY['Vérifier la synchronisation des postes de la Médiathèque 48h avant'],
   'La pédagogie par le jeu favorise l''implication des collégiennes et lycéennes dans les STEM.',
   ARRAY['Préparer le Robotics for Good Youth Challenge de mars 2026'],
   '{"registered":52,"actualParticipants":48,"youth1530":44,"womenCount":21}'::jsonb,
   'text', true, 'llama-3.3-70b-versatile', 'Aïcha Kossi (Admin IFT)', '2025-11-17T11:00:00Z'::timestamptz, 'notion-rep-04'),
  ('33333333-3333-4333-8333-333333333305', '22222222-2222-4222-8222-222222222206', 1, 'draft',
   'Brouillon (Démo IFT) : Atelier Test Démo — Prototypage numérique (20 présents). À relire après résolution de la synchronisation Notion.',
   ARRAY['Séance bac à sable de test de synchronisation','20 participants enregistrés'],
   ARRAY['Divergence de comptage détectée avec la fiche Notion'],
   ARRAY['Résoudre le conflit Notion depuis l''onglet dédié'],
   'La clé d''idempotence évite la duplication lors des re-synchronisations.',
   ARRAY['Résoudre le conflit Notion sur ev06'],
   '{"actualParticipants":20,"youth1530":16,"womenCount":7}'::jsonb,
   'text', false, NULL, NULL, NULL, 'notion-rep-05'),
  ('33333333-3333-4333-8333-333333333306', '22222222-2222-4222-8222-222222222205', 1, 'public',
   'DevFest Lomé 2025 (GDG Lomé + TDev à UniPod Lomé) : 112 participants autour des conférences Cloud, IA et développement mobile.',
   ARRAY['112 développeurs et étudiants présents dont 88 jeunes de 15 à 30 ans','Retours d''expérience pratiques sur le déploiement Cloud et Flutter'],
   ARRAY['Démarrage décalé de 15 minutes pour l''installation audio'],
   ARRAY['Tester la régie audio la veille de l''événement'],
   'Les démonstrations en direct captent davantage l''attention que les présentations théoriques.',
   ARRAY['Ouvrir l''appel à sujets pour DevFest Lomé 2026'],
   '{"registered":125,"actualParticipants":112,"youth1530":88,"womenCount":38}'::jsonb,
   'manual', false, NULL, 'Aïcha Kossi (Admin IFT)', '2025-12-15T14:00:00Z'::timestamptz, 'notion-rep-06'),
  ('33333333-3333-4333-8333-333333333307', '22222222-2222-4222-8222-222222222207', 1, 'validated',
   'Robotics for Good Youth Challenge — Qualification Togo à la Salle de conférence de l''IFT : 74 participants dont 68 jeunes de 15 à 30 ans et 36 jeunes femmes.',
   ARRAY['74 participants mobilisés autour de robots autonomes et de défis sociétaux','Encadrement technique assuré par TIDD et Python Togo'],
   ARRAY['Calibration lumineuse des capteurs sous les projecteurs de la salle'],
   ARRAY['Prévoir un tapis de test mat dédié dans la Salle de conférence'],
   'La mixité des équipes renforce la créativité et la qualité des présentations devant le jury.',
   ARRAY['Accompagner les équipes qualifiées vers la finale internationale'],
   '{"registered":78,"actualParticipants":74,"youth1530":68,"womenCount":36}'::jsonb,
   'text', true, 'llama-3.3-70b-versatile', 'Aïcha Kossi (Admin IFT)', '2026-03-28T16:00:00Z'::timestamptz, 'notion-rep-07'),
  ('33333333-3333-4333-8333-333333333308', '22222222-2222-4222-8222-222222222210', 1, 'public',
   'Grande finale du Hackathon « Climat & Innovation » à l''IFT : 52 participantes (100 % féminin, 48 jeunes de 15 à 30 ans) encadrées par Togolaises In Science et Friends of Figma Lomé.',
   ARRAY['100 % de participation féminine (52/52) avec prototypes climat et design UI/UX','Jury saluant la maturité des solutions d''alerte agricole et gestion des déchets'],
   ARRAY['Temps de pitch serré lors de la délibération finale'],
   ARRAY['Prévoir 30 minutes supplémentaires pour le retour personnalisé du jury'],
   'Le binôme mentorat scientifique + atelier Figma accélère la qualité des démonstrateurs.',
   ARRAY['Suivre l''incubation des 3 équipes lauréates avec Nunya Lab & Cube'],
   '{"registered":55,"actualParticipants":52,"youth1530":48,"womenCount":52}'::jsonb,
   'voice', true, 'llama-3.3-70b-versatile', 'Aïcha Kossi (Admin IFT)', '2026-11-08T15:00:00Z'::timestamptz, 'notion-rep-08'),
  ('33333333-3333-4333-8333-333333333309', '22222222-2222-4222-8222-222222222214', 1, 'public',
   'Communalis Bootcamp (WoeLab / HubCity à Djidjolé) : 15 jeunes talents (dont 6 jeunes femmes) mobilisés autour de prototypes d''IA de milieu frugale et contextualisée.',
   ARRAY['15 jeunes porteurs de projets accompagnés sur des architectures d''IA frugales et locales','Restitutions orientées services de proximité et sobriété énergétique'],
   ARRAY[]::text[],
   ARRAY['Inviter la cohorte Communalis à présenter ses prototypes lors de la rencontre FabLab LowHighTech à l''IFT'],
   'Le format bootcamp intensif en petit effectif favorise l''appropriation technique rapide et l''ancrage territorial.',
   ARRAY['Suivre la participation des prototypes WoeLab à la rencontre de janvier à l''IFT'],
   '{"registered":15,"actualParticipants":15,"youth1530":15,"womenCount":6}'::jsonb,
   'manual', false, NULL, 'Aïcha Kossi (Admin IFT)', '2026-12-05T16:30:00Z'::timestamptz, 'notion-rep-09');

INSERT INTO public.report_versions (id, report_id, version, snapshot, created_at) VALUES
  ('dddd1111-1111-4111-8111-111111111101', '33333333-3333-4333-8333-333333333301', 1,
   '{"summary":"Lancement très suivi de Novembre Numérique 2024 à la Médiathèque de l''IFT (62 présents dont 45 jeunes de 15 à 30 ans).","status":"public"}'::jsonb,
   '2024-11-03T14:00:00Z'::timestamptz);

-- 5. Conventions (actives sur les vraies associations ; alertes uniquement sur Programme Test IFT (Démo))
INSERT INTO public.conventions (
  id, community_id, title, starts_at, expires_at, status_override, alert_days,
  document_path, renewal_notes, reminder_sent_at, notion_page_id
) VALUES
  ('44444444-4444-4444-8444-444444444401', '11111111-1111-4111-8111-111111111101',
   'Convention de partenariat annuel — Python Togo & IFT',
   ((now() AT TIME ZONE 'Africa/Lome')::date - 65),
   ((now() AT TIME ZONE 'Africa/Lome')::date + 300),
   NULL, ARRAY[90,60,30], 'conventions/python-togo-2026-2027.pdf',
   'Convention cadre active avec mise à disposition mensuelle de la Médiathèque.', NULL, 'notion-conv-ia'),
  ('44444444-4444-4444-8444-444444444402', '11111111-1111-4111-8111-111111111104',
   'Convention STEM & Robotique éducative — TIDD & IFT',
   ((now() AT TIME ZONE 'Africa/Lome')::date - 125),
   ((now() AT TIME ZONE 'Africa/Lome')::date + 240),
   NULL, ARRAY[90,60,30], 'conventions/tidd-ift-2026-2027.pdf',
   'Convention active pour les programmes STEM, robotique et numérique durable.', NULL, 'notion-conv-tidd'),
  ('44444444-4444-4444-8444-444444444406', '11111111-1111-4111-8111-111111111102',
   'Convention programmation technique — GDG Lomé & IFT',
   ((now() AT TIME ZONE 'Africa/Lome')::date - 155),
   ((now() AT TIME ZONE 'Africa/Lome')::date + 210),
   NULL, ARRAY[90,60,30], 'conventions/gdg-lome-2026-2027.pdf',
   'Convention active couvrant les meetups Build with AI et co-organisations IFT.', NULL, 'notion-conv-gdg'),
  ('44444444-4444-4444-8444-444444444403', '11111111-1111-4111-8111-111111111108',
   'Convention Test A (Échéance 12 j) — Programme Test IFT (Démo)',
   ((now() AT TIME ZONE 'Africa/Lome')::date - 353),
   ((now() AT TIME ZONE 'Africa/Lome')::date + 12),
   NULL, ARRAY[90,60,30], 'conventions/programme-test-ift-a.pdf',
   'Convention bac à sable expirant dans 12 jours pour démontrer l''alerte urgente < 30j.', NULL, 'notion-conv-demo-a'),
  ('44444444-4444-4444-8444-444444444404', '11111111-1111-4111-8111-111111111108',
   'Convention Test B (Expirée) — Programme Test IFT (Démo)',
   ((now() AT TIME ZONE 'Africa/Lome')::date - 410),
   ((now() AT TIME ZONE 'Africa/Lome')::date - 45),
   NULL, ARRAY[90,60,30], 'conventions/programme-test-ift-archive.pdf',
   'Fiche de démonstration expirée depuis 45 jours ; relance recommandée.', now() - interval '50 days', 'notion-conv-demo-b'),
  ('44444444-4444-4444-8444-444444444405', '11111111-1111-4111-8111-111111111108',
   'Convention Test C (En négociation, sans PDF) — Programme Test IFT (Démo)',
   ((now() AT TIME ZONE 'Africa/Lome')::date - 300),
   ((now() AT TIME ZONE 'Africa/Lome')::date + 65),
   'negotiating', ARRAY[90,60,30], NULL,
   'Avenant bac à sable en cours de négociation ; PDF signé attendu.', now() - interval '5 days', 'notion-conv-demo-c');

-- 6. Objectifs & Paramètres du portail
INSERT INTO public.goals (id, metric, label, target_value, period) VALUES
  ('55555555-5555-4555-8555-555555555501', 'youth_15_30_pct', 'Jeunes de 15 à 30 ans', 60.00, '2026'),
  ('55555555-5555-4555-8555-555555555502', 'women_pct', 'Participation féminine', 40.00, '2026'),
  ('55555555-5555-4555-8555-555555555503', 'monthly_events', 'Événements mensuels', 2.00, '2026'),
  ('55555555-5555-4555-8555-555555555504', 'report_completion_pct', 'Complétude des comptes rendus', 90.00, '2026');

INSERT INTO public.portal_settings (id, timezone, convention_alert_days, ticker_messages, brand_name) VALUES (
  1,
  'Africa/Lome',
  ARRAY[90,60,30],
  '[
    {"id":"tk-1","text":"Tech Meet Up : Innover avec l''IA le 19 déc. à la Médiathèque de l''IFT","href":"/agenda"},
    {"id":"tk-2","text":"PyCon Togo, DevFest Lomé, Togolaises In Science : 8 communautés actives","href":"/communautes"},
    {"id":"tk-3","text":"TIDD & Python Togo : 74 jeunes au Robotics for Good Youth Challenge","href":"/communautes/tidd-lome"},
    {"id":"tk-4","text":"Hackathon Climat & Innovation : 100 % participation féminine (52/52)","href":"/impact"},
    {"id":"tk-5","text":"Nouveau : posez vos questions aux archives avec Ctrl K","href":"/#recherche"},
    {"id":"tk-6","text":"Atelier UI/UX Mobile & Design Systems avec Friends of Figma Lomé","href":"/agenda"}
  ]'::jsonb,
  'Institut français du Togo'
);

-- 7. Notifications, médias, propositions, participants, inscriptions, sync & audit
INSERT INTO public.notifications (
  id, target_role, type, severity, title, message, entity, entity_id, action_label, action_type, due_at
) VALUES
  ('66666666-6666-4666-8666-666666666601', 'admin', 'convention_expiring', 'critical',
   'Convention Test A — Programme Test IFT (Démo)', 'Expire dans 12 jours — relance de démonstration avant échéance.',
   'convention', '44444444-4444-4444-8444-444444444403', 'Préparer la relance', 'remind_convention', now() + interval '12 days'),
  ('66666666-6666-4666-8666-666666666602', 'admin', 'missing_report', 'warning',
   '2 comptes rendus manquants', 'PyCon Togo 2026 et DevFest Lomé 2026 n''ont pas encore de compte rendu.',
   'event', '22222222-2222-4222-8222-222222222208', 'Rédiger avec l''IA', 'capture_report', now() + interval '2 days'),
  ('66666666-6666-4666-8666-666666666603', 'admin', 'community_inactive', 'critical',
   'Programme Test IFT (Démo) est silencieuse', 'Aucune activité terminée depuis plus de 96 jours (fiche bac à sable, score critique).',
   'community', '11111111-1111-4111-8111-111111111108', 'Contacter le responsable', 'contact_community', NULL);

INSERT INTO public.media (id, event_id, url, caption, consent_confirmed, status, created_at) VALUES
  ('88888888-8888-4888-8888-888888888801', '22222222-2222-4222-8222-222222222207',
   'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=900&q=80',
   'Robotics for Good Youth Challenge à la Salle de conférence de l''IFT — 74 participants (illustration de démonstration)', true, 'approved', '2026-03-28T12:00:00Z'::timestamptz),
  ('88888888-8888-4888-8888-888888888802', '22222222-2222-4222-8222-222222222210',
   'https://images.unsplash.com/photo-1573164713988-8665fc963095?auto=format&fit=crop&w=900&q=80',
   'Hackathon Climat & Innovation avec Togolaises In Science à l''IFT (illustration de démonstration)', true, 'approved', '2026-11-08T12:00:00Z'::timestamptz),
  ('88888888-8888-4888-8888-888888888803', '22222222-2222-4222-8222-222222222206',
   'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=900&q=80',
   'Photo en attente de vérification de consentement à l''image (Démo IFT)', false, 'pending', '2026-09-06T14:00:00Z'::timestamptz);

INSERT INTO public.community_proposals (id, community_id, submitted_by_email, proposal_type, payload, status) VALUES
  ('cccc1111-1111-4111-8111-111111111101', '11111111-1111-4111-8111-111111111105',
   'contact@togolaisesinscience.org', 'new_event',
   jsonb_build_object(
     'title', 'Atelier Mentorat STEM Lycéennes — Découverte & Climat',
     'preferredDate', ((now() AT TIME ZONE 'Africa/Lome')::date + 45)::text,
     'locationName', 'Médiathèque de l''IFT',
     'expectedParticipants', 40
   ),
   'pending');

INSERT INTO public.participants (id, event_id, full_name, email, phone, age_group, gender, consent_communications, created_at) VALUES
  ('aaaa1111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222207',
   'Komlanvi Dzifa', 'komlanvi.dzifa@example.tg', '+22890123456', '15_24', 'male', true, '2026-03-27T09:00:00Z'::timestamptz),
  ('aaaa1111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222210',
   'Essivi Kpogo', 'essivi.kpogo@example.tg', '+22891234567', '15_24', 'female', true, '2026-11-07T09:00:00Z'::timestamptz);

INSERT INTO public.registrations (id, event_id, full_name, email_hash, status) VALUES
  ('bbbb1111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222209',
   'Koffi Ayite', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'confirmed');

INSERT INTO public.sync_logs (id, entity, entity_id, direction, idempotency_key, status, error_message, conflict_payload) VALUES
  ('77777777-7777-4777-8777-777777777701', 'event', '22222222-2222-4222-8222-222222222201', 'push', 'seed-sync-ev01', 'success', NULL, NULL),
  ('77777777-7777-4777-8777-777777777702', 'event', '22222222-2222-4222-8222-222222222206', 'pull', 'seed-conflict-ev06', 'conflict',
   'Modification simultanée détectée entre le portail IFT et Notion sur « Atelier Test Démo — Prototypage numérique (Conflit Notion) ».',
   '{"portal":{"title":"Atelier Test Démo — Prototypage numérique (Conflit Notion)","actualParticipants":20,"locationName":"Salle de conférence de l''IFT","updatedAt":"2026-09-06T14:00:00.000Z"},"notion":{"title":"Pitch Night Startup Lomé — Édition Campus","actualParticipants":56,"locationName":"Hors les murs (Campus UL — Amphi 600)","lastEditedTime":"2026-09-07T09:00:00.000Z"}}'::jsonb);

INSERT INTO public.audit_logs (id, actor_id, actor_name, actor_role, action, entity, entity_id, metadata, created_at) VALUES
  ('eeee1111-1111-4111-8111-111111111101', NULL, 'Aïcha Kossi (Admin IFT)', 'admin',
   'report.validated', 'report', '33333333-3333-4333-8333-333333333303',
   '{"eventTitle":"PyCon Togo 2025 — Conférence Python & Data Science","status":"public"}'::jsonb,
   '2025-08-25T11:00:00Z'::timestamptz);

-- 8. Check-ins anonymisés (>= 5 et < 5 pour valider le seuil strict d'anonymisation SQL)
INSERT INTO public.checkins (event_id, client_checkin_id, age_group, gender, checked_at)
SELECT '22222222-2222-4222-8222-222222222207', 'ev07-1524-f-' || gs, '15_24', 'female', '2026-03-27T09:00:00Z'::timestamptz
FROM generate_series(1, 12) gs;

INSERT INTO public.checkins (event_id, client_checkin_id, age_group, gender, checked_at)
SELECT '22222222-2222-4222-8222-222222222207', 'ev07-1524-m-' || gs, '15_24', 'male', '2026-03-27T09:00:00Z'::timestamptz
FROM generate_series(1, 14) gs;

INSERT INTO public.checkins (event_id, client_checkin_id, age_group, gender, checked_at)
SELECT '22222222-2222-4222-8222-222222222207', 'ev07-2530-f-' || gs, '25_30', 'female', '2026-03-27T09:00:00Z'::timestamptz
FROM generate_series(1, 9) gs;

INSERT INTO public.checkins (event_id, client_checkin_id, age_group, gender, checked_at)
SELECT '22222222-2222-4222-8222-222222222207', 'ev07-2530-m-' || gs, '25_30', 'male', '2026-03-27T09:00:00Z'::timestamptz
FROM generate_series(1, 11) gs;

INSERT INTO public.checkins (event_id, client_checkin_id, age_group, gender, checked_at)
SELECT '22222222-2222-4222-8222-222222222203', 'ev03-1524-f-' || gs, '15_24', 'female', '2025-08-23T09:00:00Z'::timestamptz
FROM generate_series(1, 16) gs;

INSERT INTO public.checkins (event_id, client_checkin_id, age_group, gender, checked_at)
SELECT '22222222-2222-4222-8222-222222222207', 'ev07-u15-f-' || gs, 'under_15', 'female', '2026-03-27T09:00:00Z'::timestamptz
FROM generate_series(1, 2) gs;

INSERT INTO public.checkins (event_id, client_checkin_id, age_group, gender, checked_at)
SELECT '22222222-2222-4222-8222-222222222207', 'ev07-o30-nb-' || gs, 'over_30', 'non_binary', '2026-03-27T09:00:00Z'::timestamptz
FROM generate_series(1, 1) gs;

INSERT INTO public.checkins (event_id, client_checkin_id, age_group, gender, checked_at)
SELECT '22222222-2222-4222-8222-222222222207', 'ev07-2530-pn-' || gs, '25_30', 'prefer_not_to_say', '2026-03-27T09:00:00Z'::timestamptz
FROM generate_series(1, 3) gs;

COMMIT;
