-- ============================================================================
-- Sankofa — 0002_views_and_rls.sql
-- Vues SQL dynamiques (Africa/Lome), fonction auth role, RLS strict + Storage
-- ============================================================================

-- 1. Helper sécurisé lisant la table profiles (jamais les métadonnées modifiables client)
CREATE OR REPLACE FUNCTION public.current_app_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.profiles WHERE id = auth.uid()),
    'public'
  );
$$;

-- 2. Vue statuts calculés de conventions (Africa/Lome)
CREATE OR REPLACE VIEW public.v_conventions_status
WITH (security_invoker = true) AS
SELECT
  c.*,
  com.name AS community_name,
  com.slug AS community_slug,
  (c.expires_at - (now() AT TIME ZONE 'Africa/Lome')::date) AS days_remaining,
  CASE
    WHEN c.status_override = 'archived' THEN 'archived'
    WHEN c.status_override = 'negotiating' THEN 'negotiating'
    WHEN c.expires_at < (now() AT TIME ZONE 'Africa/Lome')::date THEN 'expired'
    WHEN c.expires_at <= ((now() AT TIME ZONE 'Africa/Lome')::date + interval '30 days')::date THEN 'expiring_soon'
    ELSE 'active'
  END AS computed_status
FROM public.conventions c
JOIN public.communities com ON com.id = c.community_id;

-- 3. Vue KPI globale (légère pour Accueil & Impact)
CREATE OR REPLACE VIEW public.v_kpi_global
WITH (security_invoker = true) AS
SELECT
  (SELECT count(*) FROM public.communities WHERE status IN ('active', 'conventioned'))::int AS active_communities,
  (SELECT count(*) FROM public.events WHERE status = 'completed')::int AS completed_events,
  (SELECT count(*) FROM public.events WHERE status = 'planned' AND event_date >= now())::int AS upcoming_events,
  COALESCE((SELECT sum(actual_participants) FROM public.events WHERE status = 'completed'), 0)::int AS total_participants,
  CASE
    WHEN COALESCE(sum(actual_participants) FILTER (WHERE status = 'completed' AND youth_15_30_count IS NOT NULL), 0) = 0 THEN 0
    ELSE round(100.0 * sum(youth_15_30_count) FILTER (WHERE status = 'completed') /
      NULLIF(sum(actual_participants) FILTER (WHERE status = 'completed' AND youth_15_30_count IS NOT NULL), 0), 1)
  END AS youth_15_30_pct,
  CASE
    WHEN COALESCE(sum(actual_participants) FILTER (WHERE status = 'completed' AND women_count IS NOT NULL), 0) = 0 THEN 0
    ELSE round(100.0 * sum(women_count) FILTER (WHERE status = 'completed') /
      NULLIF(sum(actual_participants) FILTER (WHERE status = 'completed' AND women_count IS NOT NULL), 0), 1)
  END AS women_pct
FROM public.events;

-- 4. Vue KPI mensuelle (comparaison annuelle & heatmap)
CREATE OR REPLACE VIEW public.v_kpi_monthly
WITH (security_invoker = true) AS
SELECT
  date_trunc('month', event_date AT TIME ZONE 'Africa/Lome')::date AS month_date,
  extract(year FROM event_date AT TIME ZONE 'Africa/Lome')::int AS year,
  extract(month FROM event_date AT TIME ZONE 'Africa/Lome')::int AS month,
  location_name,
  count(*)::int AS events_count,
  COALESCE(sum(actual_participants), 0)::int AS participants_count,
  COALESCE(sum(youth_15_30_count), 0)::int AS youth_count,
  COALESCE(sum(women_count), 0)::int AS women_count
FROM public.events
WHERE status = 'completed'
GROUP BY 1, 2, 3, 4;

-- 5. Vue démographique anonymisée (seuil strict >= 5)
CREATE OR REPLACE VIEW public.v_inclusion_demographics
WITH (security_invoker = true) AS
SELECT
  age_group,
  gender,
  count(*)::int AS raw_count,
  (count(*) < 5) AS is_suppressed,
  CASE WHEN count(*) < 5 THEN NULL ELSE count(*)::int END AS safe_count
FROM public.checkins
GROUP BY age_group, gender;

-- 6. Vue Santé des communautés
CREATE OR REPLACE VIEW public.v_community_health
WITH (security_invoker = true) AS
SELECT
  c.id,
  c.slug,
  c.name,
  c.health_score,
  c.health_trend,
  c.health_breakdown,
  max(e.event_date) FILTER (WHERE e.status = 'completed') AS last_event_at,
  count(e.id) FILTER (WHERE e.status = 'completed' AND e.event_date >= now() - interval '12 months')::int AS events_12m,
  count(r.id) FILTER (WHERE r.status IN ('validated', 'public'))::int AS reports_completed
FROM public.communities c
LEFT JOIN public.events e ON e.community_id = c.id
LEFT JOIN public.reports r ON r.event_id = e.id
GROUP BY c.id;

-- ============================================================================
-- 7. ACTIVATION RLS STRICTE SUR CHAQUE TABLE (19 tables)
-- ============================================================================
DO $$
DECLARE tbl text;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY[
    'profiles','communities','events','event_co_organizers','reports','report_versions',
    'conventions','participants','registrations','checkins','goals','notifications',
    'media','community_proposals','portal_settings','ai_logs','audit_logs','sync_logs','embeddings'
  ]) LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', tbl);
  END LOOP;
END $$;

-- PROFILES
DROP POLICY IF EXISTS profiles_self_or_staff_read ON public.profiles;
CREATE POLICY profiles_self_or_staff_read ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.current_app_role() IN ('admin', 'direction'));

DROP POLICY IF EXISTS profiles_admin_all ON public.profiles;
CREATE POLICY profiles_admin_all ON public.profiles FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

-- COMMUNITIES
DROP POLICY IF EXISTS communities_public_read ON public.communities;
CREATE POLICY communities_public_read ON public.communities FOR SELECT
  USING (status <> 'archived' OR public.current_app_role() IN ('admin', 'direction'));

DROP POLICY IF EXISTS communities_admin_write ON public.communities;
CREATE POLICY communities_admin_write ON public.communities FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

-- EVENTS & CO_ORGANIZERS
DROP POLICY IF EXISTS events_public_read ON public.events;
CREATE POLICY events_public_read ON public.events FOR SELECT
  USING (is_public = true OR public.current_app_role() IN ('admin', 'direction'));

DROP POLICY IF EXISTS events_admin_write ON public.events;
CREATE POLICY events_admin_write ON public.events FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

DROP POLICY IF EXISTS co_org_public_read ON public.event_co_organizers;
CREATE POLICY co_org_public_read ON public.event_co_organizers FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id AND e.is_public = true)
    OR public.current_app_role() IN ('admin', 'direction')
  );

DROP POLICY IF EXISTS co_org_admin_write ON public.event_co_organizers;
CREATE POLICY co_org_admin_write ON public.event_co_organizers FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

-- REPORTS & VERSIONS (public lit uniquement status = 'public')
DROP POLICY IF EXISTS reports_read ON public.reports;
CREATE POLICY reports_read ON public.reports FOR SELECT
  USING (status = 'public' OR public.current_app_role() IN ('admin', 'direction'));

DROP POLICY IF EXISTS reports_admin_write ON public.reports;
CREATE POLICY reports_admin_write ON public.reports FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

DROP POLICY IF EXISTS report_versions_staff_read ON public.report_versions;
CREATE POLICY report_versions_staff_read ON public.report_versions FOR SELECT
  USING (public.current_app_role() IN ('admin', 'direction'));

DROP POLICY IF EXISTS report_versions_admin_write ON public.report_versions;
CREATE POLICY report_versions_admin_write ON public.report_versions FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

-- CONVENTIONS : JAMAIS accessibles par public ou member !
DROP POLICY IF EXISTS conventions_admin_all ON public.conventions;
CREATE POLICY conventions_admin_all ON public.conventions FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

DROP POLICY IF EXISTS conventions_direction_read ON public.conventions;
CREATE POLICY conventions_direction_read ON public.conventions FOR SELECT
  USING (public.current_app_role() = 'direction');

-- PARTICIPANTS & REGISTRATIONS (nominatif strictement protégé)
DROP POLICY IF EXISTS participants_admin_all ON public.participants;
CREATE POLICY participants_admin_all ON public.participants FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

DROP POLICY IF EXISTS registrations_admin_all ON public.registrations;
CREATE POLICY registrations_admin_all ON public.registrations FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

DROP POLICY IF EXISTS registrations_public_insert ON public.registrations;
CREATE POLICY registrations_public_insert ON public.registrations FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = event_id AND e.is_public = true AND e.status = 'planned'
  ));

-- CHECKINS
DROP POLICY IF EXISTS checkins_public_insert ON public.checkins;
CREATE POLICY checkins_public_insert ON public.checkins FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.events e WHERE e.id = event_id AND e.checkin_open = true
  ));

DROP POLICY IF EXISTS checkins_staff_read ON public.checkins;
CREATE POLICY checkins_staff_read ON public.checkins FOR SELECT
  USING (public.current_app_role() IN ('admin', 'direction'));

DROP POLICY IF EXISTS checkins_admin_write ON public.checkins;
CREATE POLICY checkins_admin_write ON public.checkins FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

-- GOALS & PORTAL SETTINGS
DROP POLICY IF EXISTS goals_public_read ON public.goals;
CREATE POLICY goals_public_read ON public.goals FOR SELECT USING (true);

DROP POLICY IF EXISTS goals_admin_write ON public.goals;
CREATE POLICY goals_admin_write ON public.goals FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

DROP POLICY IF EXISTS portal_settings_public_read ON public.portal_settings;
CREATE POLICY portal_settings_public_read ON public.portal_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS portal_settings_admin_write ON public.portal_settings;
CREATE POLICY portal_settings_admin_write ON public.portal_settings FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

-- NOTIFICATIONS
DROP POLICY IF EXISTS notifications_role_read ON public.notifications;
CREATE POLICY notifications_role_read ON public.notifications FOR SELECT
  USING (
    public.current_app_role() = 'admin'
    OR (public.current_app_role() = 'direction' AND target_role IN ('direction', 'admin'))
    OR (public.current_app_role() = 'member' AND (user_id = auth.uid() OR target_role = 'member'))
  );

DROP POLICY IF EXISTS notifications_admin_write ON public.notifications;
CREATE POLICY notifications_admin_write ON public.notifications FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

-- MEDIA (consentement obligatoire côté public)
DROP POLICY IF EXISTS media_public_read ON public.media;
CREATE POLICY media_public_read ON public.media FOR SELECT
  USING ((consent_confirmed = true AND status = 'approved') OR public.current_app_role() IN ('admin', 'direction'));

DROP POLICY IF EXISTS media_admin_write ON public.media;
CREATE POLICY media_admin_write ON public.media FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

-- COMMUNITY PROPOSALS
DROP POLICY IF EXISTS proposals_member_read ON public.community_proposals;
CREATE POLICY proposals_member_read ON public.community_proposals FOR SELECT
  USING (
    public.current_app_role() IN ('admin', 'direction')
    OR (
      public.current_app_role() = 'member'
      AND community_id = (SELECT community_id FROM public.profiles WHERE id = auth.uid())
    )
  );

DROP POLICY IF EXISTS proposals_member_insert ON public.community_proposals;
CREATE POLICY proposals_member_insert ON public.community_proposals FOR INSERT
  WITH CHECK (
    public.current_app_role() = 'admin'
    OR (
      public.current_app_role() = 'member'
      AND community_id = (SELECT community_id FROM public.profiles WHERE id = auth.uid())
    )
  );

DROP POLICY IF EXISTS proposals_admin_update ON public.community_proposals;
CREATE POLICY proposals_admin_update ON public.community_proposals FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

-- EMBEDDINGS
DROP POLICY IF EXISTS embeddings_read ON public.embeddings;
CREATE POLICY embeddings_read ON public.embeddings FOR SELECT
  USING (is_confidential = false OR public.current_app_role() IN ('admin', 'direction'));

DROP POLICY IF EXISTS embeddings_admin_write ON public.embeddings;
CREATE POLICY embeddings_admin_write ON public.embeddings FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

-- LOGS (audit, sync, ai) : jamais publics
DROP POLICY IF EXISTS audit_staff_read ON public.audit_logs;
CREATE POLICY audit_staff_read ON public.audit_logs FOR SELECT
  USING (public.current_app_role() IN ('admin', 'direction'));

DROP POLICY IF EXISTS audit_admin_insert ON public.audit_logs;
CREATE POLICY audit_admin_insert ON public.audit_logs FOR INSERT
  WITH CHECK (public.current_app_role() = 'admin');

DROP POLICY IF EXISTS sync_admin_all ON public.sync_logs;
CREATE POLICY sync_admin_all ON public.sync_logs FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

DROP POLICY IF EXISTS sync_direction_read ON public.sync_logs;
CREATE POLICY sync_direction_read ON public.sync_logs FOR SELECT
  USING (public.current_app_role() = 'direction');

DROP POLICY IF EXISTS ai_logs_admin_direction ON public.ai_logs;
CREATE POLICY ai_logs_admin_direction ON public.ai_logs FOR SELECT
  USING (public.current_app_role() IN ('admin', 'direction'));

DROP POLICY IF EXISTS ai_logs_admin_write ON public.ai_logs;
CREATE POLICY ai_logs_admin_write ON public.ai_logs FOR ALL
  USING (public.current_app_role() = 'admin') WITH CHECK (public.current_app_role() = 'admin');

-- 8. BUCKET PRIVÉ STORAGE 'conventions'
INSERT INTO storage.buckets (id, name, public)
VALUES ('conventions', 'conventions', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS storage_conventions_admin_direction ON storage.objects;
CREATE POLICY storage_conventions_admin_direction ON storage.objects FOR SELECT
  USING (bucket_id = 'conventions' AND public.current_app_role() IN ('admin', 'direction'));

DROP POLICY IF EXISTS storage_conventions_admin_write ON storage.objects;
CREATE POLICY storage_conventions_admin_write ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'conventions' AND public.current_app_role() = 'admin');

DROP POLICY IF EXISTS storage_conventions_admin_delete ON storage.objects;
CREATE POLICY storage_conventions_admin_delete ON storage.objects FOR DELETE
  USING (bucket_id = 'conventions' AND public.current_app_role() = 'admin');
