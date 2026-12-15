-- ============================================================================
-- Sankofa — 0003_seed_demo.sql
-- Jeu de données de démonstration réaliste (aligné avec src/lib/db/seed-data.ts)
-- ============================================================================

INSERT INTO public.communities (
  id, slug, name, domain, domain_label, description, summary_ai, color_hex,
  status, member_count, contact_name, contact_email, contact_phone, preferred_channel,
  tags, links, health_score, health_trend, health_breakdown, first_contact_at, notion_page_id
) VALUES
  (
    '11111111-1111-4111-8111-111111111101', 'ia-lome', 'IA Lomé', 'ia', 'IA et Data',
    'Communauté pionnière dédiée à l''intelligence artificielle, à la science des données et aux projets NLP en langues togolaises à Lomé.',
    'IA Lomé est l''une des communautés les plus dynamiques de l''IFT : record de 74 participants en atelier.',
    '#9B6BFF', 'conventioned', 150, 'Kossi Mensah', 'kossi@ia-lome.tg', '+22890112233', 'whatsapp',
    ARRAY['intelligence-artificielle','python','data','jeunes'],
    '{"website":"https://ia-lome.example.org","github":"https://github.com/ia-lome"}'::jsonb,
    92.00, 'up', '{"recencyScore":40,"frequencyScore":21,"attendanceScore":14,"reportScore":7,"conventionScore":10}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 420), 'notion-com-ia-lome'
  ),
  (
    '11111111-1111-4111-8111-111111111102', 'togo-web-devs', 'Togo Web Devs', 'web', 'Web et Mobile',
    'Collectif de développeurs web et mobile full-stack animant des sessions pratiques TypeScript, React et architectures résilientes.',
    'Togo Web Devs rassemble 210 développeurs et co-organise régulièrement à la Médiathèque de l''IFT.',
    '#4C8DFF', 'conventioned', 120, 'Akossiwa Lawson', 'contact@togowebdevs.tg', '+22891223344', 'email',
    ARRAY['typescript','nextjs','mobile','web'],
    '{"website":"https://togowebdevs.example.org","github":"https://github.com/togo-web-devs"}'::jsonb,
    84.00, 'up', '{"recencyScore":40,"frequencyScore":21,"attendanceScore":12,"reportScore":7,"conventionScore":4}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 510), 'notion-com-togo-web-devs'
  ),
  (
    '11111111-1111-4111-8111-111111111103', 'design-lome', 'Design Lomé', 'design', 'Design et création',
    'Réseau de designers UI/UX, illustrateurs numériques et ergonomes œuvrant pour des produits numériques accessibles.',
    'Design Lomé collabore avec les communautés tech sur l''ergonomie mobile.',
    '#F06FA8', 'active', 120, 'Yao Agbessi', 'yao@design-lome.tg', '+22892334455', 'whatsapp',
    ARRAY['ui-ux','figma','accessibilite','design-system'],
    '{"linkedin":"https://linkedin.com/company/design-lome"}'::jsonb,
    71.00, 'flat', '{"recencyScore":24,"frequencyScore":16,"attendanceScore":15,"reportScore":10,"conventionScore":6}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 365), 'notion-com-design-lome'
  ),
  (
    '11111111-1111-4111-8111-111111111104', 'togo-cyber-club', 'Togo Cyber Club', 'cyber', 'Cybersécurité',
    'Club de sensibilisation à la cybersécurité, à la protection des données personnelles (Loi 2019-014) et aux CTF étudiants.',
    'Anime des ateliers pratiques de sécurité applicative et des CTF étudiants à l''IFT.',
    '#C2455A', 'conventioned', 140, 'Kodjo Amegan', 'bureau@togocyber.tg', '+22893445566', 'email',
    ARRAY['cybersecurite','ctf','rgpd','sensibilisation'],
    '{"website":"https://togocyber.example.org"}'::jsonb,
    66.00, 'flat', '{"recencyScore":22,"frequencyScore":10,"attendanceScore":15,"reportScore":10,"conventionScore":8}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 400), 'notion-com-cyber-club'
  ),
  (
    '11111111-1111-4111-8111-111111111105', 'lome-dev-girls', 'Lomé Dev Girls', 'web', 'Web et Mobile',
    'Initiative dédiée à l''initiation au code, au mentorat technique et au leadership féminin dans la tech togolaise.',
    'Porte l''inclusion féminine avec un bootcamp 100 % féminin de 48 participantes.',
    '#4C8DFF', 'active', 115, 'Afiwa Tchakondo', 'afiwa@lomedevgirls.tg', '+22894556677', 'whatsapp',
    ARRAY['femmes','mentorat','debutants','lyceens'],
    '{"linkedin":"https://linkedin.com/company/lome-dev-girls"}'::jsonb,
    78.00, 'up', '{"recencyScore":30,"frequencyScore":16,"attendanceScore":15,"reportScore":10,"conventionScore":4}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 290), 'notion-com-lome-dev-girls'
  ),
  (
    '11111111-1111-4111-8111-111111111106', 'startup-lome', 'Startup Lomé', 'entre', 'Entrepreneuriat tech',
    'Communauté de fondateurs, porteurs de projets et mentors accompagnant les jeunes entreprises numériques togolaises.',
    'Organise des soirées de pitch et de prototypage à Lomé.',
    '#F28C28', 'active', 105, 'Edem Kpeglo', 'edem@startuplome.tg', '+22895667788', 'linkedin',
    ARRAY['entrepreneuriat','pitch','produit'],
    '{"linkedin":"https://linkedin.com/company/startup-lome"}'::jsonb,
    58.00, 'flat', '{"recencyScore":24,"frequencyScore":16,"attendanceScore":14,"reportScore":0,"conventionScore":4}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 340), 'notion-com-startup-lome'
  ),
  (
    '11111111-1111-4111-8111-111111111107', 'open-source-togo', 'Open Source Togo', 'web', 'Web et Mobile',
    'Groupe de contributeurs promouvant les logiciels libres, Linux, Git et les communs numériques au Togo.',
    'Nécessite la mise à jour d''un contact référent joignable.',
    '#4C8DFF', 'active', 85, NULL, NULL, NULL, NULL,
    ARRAY['open-source','linux','git'],
    '{"github":"https://github.com/open-source-togo"}'::jsonb,
    54.00, 'flat', '{"recencyScore":40,"frequencyScore":10,"attendanceScore":0,"reportScore":0,"conventionScore":4}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 260), 'notion-com-open-source-togo'
  ),
  (
    '11111111-1111-4111-8111-111111111108', 'impact-jeunes', 'Impact Jeunes', 'impact', 'Impact social',
    'Association sensibilisant les jeunes à la citoyenneté numérique, à l''éducation aux médias et aux projets à impact social.',
    'En pause depuis 96 jours (score critique < 35).',
    '#1E9E6A', 'paused', 95, 'Sena Adote', 'sena@impactjeunes.tg', '+22897889900', 'whatsapp',
    ARRAY['citoyennete','inclusion','jeunes'],
    '{}'::jsonb,
    27.00, 'down', '{"recencyScore":6,"frequencyScore":10,"attendanceScore":9,"reportScore":0,"conventionScore":2}'::jsonb,
    ((now() AT TIME ZONE 'Africa/Lome')::date - 460), 'notion-com-impact-jeunes'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.events (
  id, slug, community_id, title, description, event_format, event_date, end_date,
  location_name, neighborhood, capacity, is_public, status, qr_token, checkin_open,
  expected_participants, actual_participants, youth_15_30_count, women_count, notion_page_id, sync_status
) VALUES
  ('22222222-2222-4222-8222-222222222201', 'conference-ia-generative-2025', '11111111-1111-4111-8111-111111111101',
   'Conférence : IA générative et emploi des jeunes à Lomé', 'Table ronde inaugurale autour des usages concrets de l''IA au Togo.',
   'conference', now() - interval '385 days', now() - interval '385 days' + interval '3 hours',
   'Salle de conférence de l''IFT', 'Centre-ville (IFT)', 90, true, 'completed', 'qr-sankofa-ev01', false,
   60, 64, 48, 22, 'notion-evt-01', 'synced'),
  ('22222222-2222-4222-8222-222222222202', 'atelier-web-resilient-2025', '11111111-1111-4111-8111-111111111102',
   'Atelier : concevoir des applications web légères pour la 3G', 'Optimisation réseau et PWA pour l''Afrique de l''Ouest.',
   'atelier', now() - interval '355 days', now() - interval '355 days' + interval '4 hours',
   'Médiathèque de l''IFT', 'Centre-ville (IFT)', 60, true, 'completed', 'qr-sankofa-ev02', false,
   50, 58, 42, 20, 'notion-evt-02', 'synced'),
  ('22222222-2222-4222-8222-222222222203', 'bootcamp-lome-dev-girls-2026', '11111111-1111-4111-8111-111111111105',
   'Bootcamp Femmes & Code : créer son premier projet web', 'Journée intensive 100 % féminine avec mentorat.',
   'atelier', now() - interval '185 days', now() - interval '185 days' + interval '7 hours',
   'Médiathèque de l''IFT', 'Centre-ville (IFT)', 50, true, 'completed', 'qr-sankofa-ev03', false,
   45, 48, 44, 48, 'notion-evt-03', 'synced'),
  ('22222222-2222-4222-8222-222222222204', 'atelier-cyber-hygiene-2026', '11111111-1111-4111-8111-111111111104',
   'Atelier : protection des données et sécurité applicative', 'Sensibilisation OWASP et loi togolaise n° 2019-014.',
   'atelier', now() - interval '38 days', now() - interval '38 days' + interval '3 hours',
   'Salle de conférence de l''IFT', 'Centre-ville (IFT)', 70, true, 'completed', 'qr-sankofa-ev04', false,
   50, 46, 31, 15, 'notion-evt-04', 'synced'),
  ('22222222-2222-4222-8222-222222222205', 'forum-impact-jeunes-2026', '11111111-1111-4111-8111-111111111108',
   'Forum citoyenneté numérique et inclusion', 'Rencontre avec les jeunes associations de quartiers.',
   'panel', now() - interval '96 days', now() - interval '96 days' + interval '3 hours',
   'Espace extérieur de l''IFT', 'Centre-ville (IFT)', 60, true, 'completed', 'qr-sankofa-ev05', false,
   40, 26, 22, NULL, 'notion-evt-05', 'synced'),
  ('22222222-2222-4222-8222-222222222206', 'pitch-night-startup-lome-2026', '11111111-1111-4111-8111-111111111106',
   'Pitch Night : prototypes numériques togolais', 'Présentation publique de 8 prototypes locaux.',
   'panel', now() - interval '48 days', now() - interval '48 days' + interval '3 hours',
   'Hors les murs (Campus Université de Lomé)', 'Université de Lomé', 80, true, 'completed', 'qr-sankofa-ev06', false,
   55, 52, 38, 19, 'notion-evt-06', 'error'),
  ('22222222-2222-4222-8222-222222222207', 'atelier-ia-data-record-2026', '11111111-1111-4111-8111-111111111101',
   'Atelier IA appliquée & agents documentaires', 'Session pratique record de 74 jeunes autour de l''IA.',
   'atelier', now() - interval '14 days', now() - interval '14 days' + interval '4 hours',
   'Salle de conférence de l''IFT', 'Centre-ville (IFT)', 75, true, 'completed', 'qr-sankofa-ev07', false,
   60, 74, 62, 28, 'notion-evt-07', 'synced'),
  ('22222222-2222-4222-8222-222222222208', 'sprint-open-source-togo-2026', '11111111-1111-4111-8111-111111111107',
   'Sprint Contributeurs : communs numériques & Git', 'Matinée de contribution collaborative open source.',
   'atelier', now() - interval '12 days', now() - interval '12 days' + interval '4 hours',
   'Médiathèque de l''IFT', 'Centre-ville (IFT)', 45, true, 'completed', 'qr-sankofa-ev08', false,
   35, NULL, NULL, NULL, 'notion-evt-08', 'pending'),
  ('22222222-2222-4222-8222-222222222209', 'atelier-premiers-pas-ia-lome', '11111111-1111-4111-8111-111111111101',
   'Atelier : premiers pas en IA', 'Initiation ouverte aux débutants à Lomé.',
   'atelier', now() + interval '4 days', now() + interval '4 days' + interval '3 hours',
   'Médiathèque de l''IFT', 'Centre-ville (IFT)', 50, true, 'planned', 'qr-sankofa-ev09', true,
   45, NULL, NULL, NULL, 'notion-evt-09', 'synced'),
  ('22222222-2222-4222-8222-222222222210', 'panel-securiser-ses-comptes-cyber', '11111111-1111-4111-8111-111111111104',
   'Panel : sécuriser ses comptes et données', 'Échange pratique sur la cybersécurité quotidienne.',
   'panel', now() + interval '22 days', now() + interval '22 days' + interval '2 hours',
   'Salle de conférence de l''IFT', 'Centre-ville (IFT)', 80, true, 'planned', 'qr-sankofa-ev10', true,
   65, NULL, NULL, NULL, 'notion-evt-10', 'synced'),
  ('22222222-2222-4222-8222-222222222211', 'hackathon-design-mobile-lome', '11111111-1111-4111-8111-111111111103',
   'Hackathon design mobile : interfaces inclusives', 'Sprint créatif de 24h pour parcours mobiles légers.',
   'hackathon', now() + interval '32 days', now() + interval '33 days',
   'Hors les murs (Hub Tokoin)', 'Tokoin', 60, true, 'planned', 'qr-sankofa-ev11', false,
   55, NULL, NULL, NULL, 'notion-evt-11', 'synced'),
  ('22222222-2222-4222-8222-222222222212', 'cine-debat-le-numerique-et-nous', '11111111-1111-4111-8111-111111111108',
   'Ciné-débat : le numérique et nous', 'Projection en plein air suivie d''un débat citoyen.',
   'cine_debat', now() + interval '38 days', now() + interval '38 days' + interval '3 hours',
   'Espace extérieur de l''IFT', 'Centre-ville (IFT)', 110, true, 'planned', 'qr-sankofa-ev12', false,
   85, NULL, NULL, NULL, 'notion-evt-12', 'synced')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.event_co_organizers (event_id, community_id) VALUES
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111106'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111103'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111101'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111105'),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111101'),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111102'),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111102'),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111105'),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111103'),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111104'),
  ('22222222-2222-4222-8222-222222222209', '11111111-1111-4111-8111-111111111105'),
  ('22222222-2222-4222-8222-222222222211', '11111111-1111-4111-8111-111111111102'),
  ('22222222-2222-4222-8222-222222222212', '11111111-1111-4111-8111-111111111101')
ON CONFLICT DO NOTHING;

INSERT INTO public.reports (
  id, event_id, version, status, summary, highlights, difficulties, recommendations,
  lessons_learned, next_actions, detected_metrics, source_type, ai_generated, ai_model,
  validated_by_name, validated_at, notion_page_id
) VALUES
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', 1, 'public',
   'Conférence inaugurale très suivie (64 présents dont 48 jeunes de 15 à 30 ans).',
   ARRAY['Participation active des étudiants','3 démonstrations locales d''outils IA'],
   ARRAY['Débit Wi-Fi saturé pendant la démonstration vidéo'],
   ARRAY['Prévoir des jeux de données hors-ligne'],
   'Le format court facilite la prise de parole des jeunes.',
   ARRAY['Lancer un cycle mensuel d''ateliers pratiques'],
   '{"registered":70,"actualParticipants":64,"youth1530":48,"womenCount":22}'::jsonb,
   'manual', false, NULL, 'Aïcha Kossi (Admin IFT)', now() - interval '380 days', 'notion-rep-01'),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222202', 1, 'public',
   'Atelier technique complet avec 58 développeurs présents à la Médiathèque.',
   ARRAY['58 participants engagés','Co-organisation fluide'],
   ARRAY['Manque de multiprises au fond'],
   ARRAY['Ajouter 4 rallonges dans la checklist Médiathèque'],
   'Tester les dépôts Git sur clé USB locale évite l''attente réseau.',
   ARRAY['Publier le gabarit PWA'],
   '{"registered":62,"actualParticipants":58,"youth1530":42,"womenCount":20}'::jsonb,
   'text', true, 'llama-3.3-70b-versatile', 'Aïcha Kossi (Admin IFT)', now() - interval '338 days', 'notion-rep-02'),
  ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222203', 1, 'validated',
   'Bootcamp 100 % féminin réussi avec 48 participantes (44 jeunes de 15 à 30 ans).',
   ARRAY['100 % de participation féminine (48/48)','8 mentors mobilisées'],
   ARRAY['Certaines participantes sans ordinateur'],
   ARRAY['Réserver 12 postes de la Médiathèque en amont'],
   'Le mentorat en binôme double le taux de finalisation.',
   ARRAY['Co-organiser un atelier IA pour les participantes'],
   '{"registered":50,"actualParticipants":48,"youth1530":44,"womenCount":48}'::jsonb,
   'voice', true, 'llama-3.3-70b-versatile', 'Aïcha Kossi (Admin IFT)', now() - interval '182 days', 'notion-rep-03'),
  ('33333333-3333-4333-8333-333333333304', '22222222-2222-4222-8222-222222222204', 1, 'draft',
   'Brouillon : Atelier sur la protection des données et la sécurité des comptes (46 présents).',
   ARRAY['46 participants dont 15 femmes'],
   ARRAY['Temps court pour la sécurité API'],
   ARRAY['Programmer un volet 2'],
   'Les exercices d''audit suscitent plus de questions.',
   ARRAY['Valider ce brouillon'],
   '{"actualParticipants":46,"youth1530":31,"womenCount":15}'::jsonb,
   'text', true, 'fallback-local', NULL, NULL, NULL),
  ('33333333-3333-4333-8333-333333333305', '22222222-2222-4222-8222-222222222206', 1, 'draft',
   'Brouillon : Pitch Night Startup Lomé hors les murs (52 présents, 8 prototypes).',
   ARRAY['8 équipes sur scène'],
   ARRAY['Sonorisation extérieure légère'],
   ARRAY['Vérifier la fiche Notion avant publication'],
   'Limiter les pitchs à 4 minutes garde un rythme dynamique.',
   ARRAY['Résoudre le conflit Notion'],
   '{"actualParticipants":52,"youth1530":38,"womenCount":19}'::jsonb,
   'text', false, NULL, NULL, NULL, 'notion-rep-05')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.conventions (
  id, community_id, title, starts_at, expires_at, status_override, alert_days,
  document_path, renewal_notes, reminder_sent_at, notion_page_id
) VALUES
  ('44444444-4444-4444-8444-444444444401', '11111111-1111-4111-8111-111111111101',
   'Convention de partenariat annuel — IA Lomé & IFT',
   ((now() AT TIME ZONE 'Africa/Lome')::date - 65),
   ((now() AT TIME ZONE 'Africa/Lome')::date + 300),
   NULL, ARRAY[90,60,30], 'conventions/ia-lome-2026-2027.pdf',
   'Convention cadre renouvelée.', NULL, 'notion-conv-ia'),
  ('44444444-4444-4444-8444-444444444402', '11111111-1111-4111-8111-111111111104',
   'Convention programmation cybersécurité — Togo Cyber Club',
   ((now() AT TIME ZONE 'Africa/Lome')::date - 353),
   ((now() AT TIME ZONE 'Africa/Lome')::date + 12),
   NULL, ARRAY[90,60,30], 'conventions/togo-cyber-club-2025-2026.pdf',
   'Relance urgente à envoyer avant échéance (12 jours).', NULL, 'notion-conv-cyber'),
  ('44444444-4444-4444-8444-444444444403', '11111111-1111-4111-8111-111111111103',
   'Convention ateliers UI/UX & Design — Design Lomé',
   ((now() AT TIME ZONE 'Africa/Lome')::date - 338),
   ((now() AT TIME ZONE 'Africa/Lome')::date + 27),
   'negotiating', ARRAY[90,60,30], NULL,
   'Avenant 2027 en cours de négociation ; PDF signé attendu.', now() - interval '5 days', 'notion-conv-design'),
  ('44444444-4444-4444-8444-444444444404', '11111111-1111-4111-8111-111111111108',
   'Convention éducation citoyenne — Impact Jeunes',
   ((now() AT TIME ZONE 'Africa/Lome')::date - 410),
   ((now() AT TIME ZONE 'Africa/Lome')::date - 45),
   NULL, ARRAY[90,60,30], 'conventions/impact-jeunes-2025.pdf',
   'Expirée depuis 45 jours ; relance recommandée.', now() - interval '50 days', 'notion-conv-impact')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.goals (id, metric, label, target_value, period) VALUES
  ('55555555-5555-4555-8555-555555555501', 'youth_15_30_pct', 'Jeunes de 15 à 30 ans', 60.00, '2026'),
  ('55555555-5555-4555-8555-555555555502', 'women_pct', 'Participation féminine', 40.00, '2026'),
  ('55555555-5555-4555-8555-555555555503', 'monthly_events', 'Événements mensuels', 2.00, '2026'),
  ('55555555-5555-4555-8555-555555555504', 'report_completion_pct', 'Complétude des comptes rendus', 90.00, '2026')
ON CONFLICT (metric) DO NOTHING;

INSERT INTO public.portal_settings (id, timezone, convention_alert_days, ticker_messages, brand_name) VALUES (
  1,
  'Africa/Lome',
  ARRAY[90,60,30],
  '[
    {"id":"tk-1","text":"Atelier « premiers pas en IA » dans 4 jours à la Médiathèque","href":"/agenda"},
    {"id":"tk-2","text":"Record de la saison : 74 participants à l''atelier IA Lomé","href":"/communautes/ia-lome"},
    {"id":"tk-3","text":"Convention Togo Cyber Club : plus que 12 jours avant échéance","href":"/admin"},
    {"id":"tk-4","text":"75 % de jeunes de 15 à 30 ans parmi nos participants cette saison","href":"/impact"}
  ]'::jsonb,
  'Institut français du Togo'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.notifications (
  id, target_role, type, severity, title, message, entity, entity_id, action_label, action_type, due_at
) VALUES
  ('66666666-6666-4666-8666-666666666601', 'admin', 'convention_expiring', 'critical',
   'Convention Togo Cyber Club', 'Expire dans 12 jours — relance recommandée.',
   'convention', '44444444-4444-4444-8444-444444444402', 'Préparer la relance', 'remind_convention', now() + interval '12 days'),
  ('66666666-6666-4666-8666-666666666602', 'admin', 'missing_report', 'warning',
   '2 comptes rendus manquants', 'Atelier IA appliquée (74 présents) et Sprint Open Source Togo.',
   'event', '22222222-2222-4222-8222-222222222207', 'Rédiger avec l''IA', 'capture_report', now() + interval '2 days'),
  ('66666666-6666-4666-8666-666666666603', 'admin', 'community_inactive', 'critical',
   'Impact Jeunes est silencieuse', 'Aucune activité terminée depuis 96 jours.',
   'community', '11111111-1111-4111-8111-111111111108', 'Contacter le responsable', 'contact_community', NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.sync_logs (id, entity, entity_id, direction, idempotency_key, status, error_message, conflict_payload) VALUES
  ('77777777-7777-4777-8777-777777777701', 'event', '22222222-2222-4222-8222-222222222201', 'push', 'seed-sync-ev01', 'success', NULL, NULL),
  ('77777777-7777-4777-8777-777777777702', 'event', '22222222-2222-4222-8222-222222222206', 'pull', 'seed-conflict-ev06', 'conflict',
   'Modification simultanée détectée entre le portail IFT et Notion.',
   '{"portal":{"title":"Pitch Night : prototypes numériques togolais","actualParticipants":52},"notion":{"title":"Pitch Night Startup Lomé — Édition Campus","actualParticipants":56}}'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- Check-ins démo (>= 5 et < 5 pour valider l'anonymisation SQL)
INSERT INTO public.checkins (event_id, client_checkin_id, age_group, gender, checked_at)
SELECT '22222222-2222-4222-8222-222222222207', 'seed-ev07-1524-f-' || gs, '15_24', 'female', now() - interval '14 days'
FROM generate_series(1, 12) gs
ON CONFLICT (client_checkin_id) DO NOTHING;

INSERT INTO public.checkins (event_id, client_checkin_id, age_group, gender, checked_at)
SELECT '22222222-2222-4222-8222-222222222207', 'seed-ev07-1524-m-' || gs, '15_24', 'male', now() - interval '14 days'
FROM generate_series(1, 14) gs
ON CONFLICT (client_checkin_id) DO NOTHING;

INSERT INTO public.checkins (event_id, client_checkin_id, age_group, gender, checked_at)
SELECT '22222222-2222-4222-8222-222222222207', 'seed-ev07-u15-f-' || gs, 'under_15', 'female', now() - interval '14 days'
FROM generate_series(1, 2) gs
ON CONFLICT (client_checkin_id) DO NOTHING;
