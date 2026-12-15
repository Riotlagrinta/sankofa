-- ============================================================================
-- Sankofa — 0001_init_sankofa.sql
-- Schéma relationnel complet PostgreSQL 15+ / Supabase / pgvector / pg_trgm
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. PROFILES (liés à auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'public' CHECK (role IN ('admin', 'direction', 'member', 'public')),
  community_id uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. COMMUNITIES
CREATE TABLE IF NOT EXISTS public.communities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  domain text NOT NULL CHECK (domain IN ('ia', 'web', 'design', 'cyber', 'entre', 'impact')),
  domain_label text NOT NULL,
  description text NOT NULL DEFAULT '',
  summary_ai text,
  color_hex text NOT NULL DEFAULT '#2F6BFF',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('conventioned', 'active', 'paused', 'archived')),
  member_count integer NOT NULL DEFAULT 0 CHECK (member_count >= 0),
  contact_name text,
  contact_email text,
  contact_phone text,
  preferred_channel text CHECK (preferred_channel IN ('whatsapp', 'email', 'phone', 'linkedin')),
  tags text[] NOT NULL DEFAULT '{}',
  links jsonb NOT NULL DEFAULT '{}'::jsonb,
  health_score numeric(5,2) NOT NULL DEFAULT 0 CHECK (health_score BETWEEN 0 AND 100),
  health_trend text NOT NULL DEFAULT 'flat' CHECK (health_trend IN ('up', 'flat', 'down')),
  health_breakdown jsonb NOT NULL DEFAULT '{}'::jsonb,
  health_updated_at timestamptz NOT NULL DEFAULT now(),
  first_contact_at date,
  notion_page_id text UNIQUE,
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_profiles_community'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT fk_profiles_community
      FOREIGN KEY (community_id) REFERENCES public.communities(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 3. EVENTS & CO-ORGANIZERS
CREATE TABLE IF NOT EXISTS public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE RESTRICT,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  event_format text NOT NULL DEFAULT 'atelier' CHECK (event_format IN ('atelier', 'hackathon', 'panel', 'cine_debat', 'conference', 'autre')),
  event_date timestamptz NOT NULL,
  end_date timestamptz,
  location_name text NOT NULL,
  neighborhood text NOT NULL DEFAULT 'Centre-ville (IFT)',
  capacity integer CHECK (capacity IS NULL OR capacity > 0),
  is_public boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'completed', 'cancelled')),
  recurrence_rule text,
  qr_token text UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(12), 'hex'),
  checkin_open boolean NOT NULL DEFAULT false,
  cover_image text,
  registration_url text,
  online_url text,
  expected_participants integer NOT NULL DEFAULT 0 CHECK (expected_participants >= 0),
  actual_participants integer CHECK (actual_participants IS NULL OR actual_participants >= 0),
  youth_15_30_count integer CHECK (youth_15_30_count IS NULL OR youth_15_30_count >= 0),
  women_count integer CHECK (women_count IS NULL OR women_count >= 0),
  notion_page_id text UNIQUE,
  notion_last_edited_at timestamptz,
  sync_status text NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('synced', 'pending', 'error', 'conflict')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_youth_le_actual CHECK (actual_participants IS NULL OR youth_15_30_count IS NULL OR youth_15_30_count <= actual_participants),
  CONSTRAINT chk_women_le_actual CHECK (actual_participants IS NULL OR women_count IS NULL OR women_count <= actual_participants)
);

CREATE TABLE IF NOT EXISTS public.event_co_organizers (
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, community_id)
);

-- 4. REPORTS & REPORT_VERSIONS
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid UNIQUE NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'validated', 'public')),
  summary text NOT NULL,
  highlights text[] NOT NULL DEFAULT '{}',
  difficulties text[] NOT NULL DEFAULT '{}',
  recommendations text[] NOT NULL DEFAULT '{}',
  lessons_learned text NOT NULL DEFAULT '',
  next_actions text[] NOT NULL DEFAULT '{}',
  detected_metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_type text NOT NULL DEFAULT 'text' CHECK (source_type IN ('text', 'voice', 'photo', 'manual')),
  ai_generated boolean NOT NULL DEFAULT false,
  ai_model text,
  validated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  validated_by_name text,
  validated_at timestamptz,
  notion_page_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.report_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  version integer NOT NULL,
  snapshot jsonb NOT NULL,
  edited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. CONVENTIONS (statuts calculés dynamiquement dans v_conventions_status)
CREATE TABLE IF NOT EXISTS public.conventions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE RESTRICT,
  title text NOT NULL,
  starts_at date NOT NULL,
  expires_at date NOT NULL,
  status_override text NULL CHECK (status_override IN ('negotiating', 'archived')),
  alert_days integer[] NOT NULL DEFAULT '{90,60,30}',
  document_path text NULL,
  renewal_notes text NOT NULL DEFAULT '',
  reminder_sent_at timestamptz NULL,
  parent_convention_id uuid NULL REFERENCES public.conventions(id) ON DELETE SET NULL,
  notion_page_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_convention_dates CHECK (expires_at >= starts_at)
);

-- 6. PARTICIPANTS (nominatif optionnel, admin strict)
CREATE TABLE IF NOT EXISTS public.participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text,
  phone text,
  age_group text CHECK (age_group IN ('under_15', '15_24', '25_30', 'over_30')),
  gender text CHECK (gender IN ('female', 'male', 'non_binary', 'prefer_not_to_say')),
  consent_communications boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. REGISTRATIONS & CHECKINS
CREATE TABLE IF NOT EXISTS public.registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email_hash text NOT NULL,
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'waitlist', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, email_hash)
);

CREATE TABLE IF NOT EXISTS public.checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  client_checkin_id text UNIQUE NOT NULL,
  age_group text NOT NULL CHECK (age_group IN ('under_15', '15_24', '25_30', 'over_30')),
  gender text NOT NULL CHECK (gender IN ('female', 'male', 'non_binary', 'prefer_not_to_say')),
  checked_at timestamptz NOT NULL DEFAULT now()
);

-- 8. GOALS, NOTIFICATIONS, MEDIA, PROPOSALS, SETTINGS
CREATE TABLE IF NOT EXISTS public.goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  metric text UNIQUE NOT NULL CHECK (metric IN ('youth_15_30_pct', 'women_pct', 'monthly_events', 'report_completion_pct')),
  label text NOT NULL,
  target_value numeric(5,2) NOT NULL CHECK (target_value >= 0 AND target_value <= 100),
  period text NOT NULL DEFAULT '2026',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_role text NOT NULL DEFAULT 'admin' CHECK (target_role IN ('admin', 'direction', 'member')),
  type text NOT NULL,
  severity text NOT NULL DEFAULT 'warning' CHECK (severity IN ('critical', 'warning', 'info')),
  title text NOT NULL,
  message text NOT NULL,
  entity text NOT NULL,
  entity_id uuid,
  action_label text,
  action_type text,
  due_at timestamptz,
  read_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  url text NOT NULL,
  caption text NOT NULL DEFAULT '',
  consent_confirmed boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.community_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  submitted_by_email text NOT NULL,
  proposal_type text NOT NULL CHECK (proposal_type IN ('profile_update', 'new_event', 'photo_upload')),
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.portal_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  timezone text NOT NULL DEFAULT 'Africa/Lome',
  convention_alert_days integer[] NOT NULL DEFAULT '{90,60,30}',
  ticker_messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  brand_name text NOT NULL DEFAULT 'Institut français du Togo',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 9. LOGS (AI, AUDIT, SYNC) & EMBEDDINGS
CREATE TABLE IF NOT EXISTS public.ai_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  role text NOT NULL,
  action text NOT NULL CHECK (action IN ('ask', 'capture', 'impact_summary', 'convention_extract')),
  question text,
  answer_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  model text NOT NULL,
  feedback text NULL CHECK (feedback IN ('helpful', 'inaccurate')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NULL,
  actor_name text NOT NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity text NOT NULL CHECK (entity IN ('community', 'event', 'report', 'convention')),
  entity_id uuid NOT NULL,
  direction text NOT NULL CHECK (direction IN ('push', 'pull')),
  idempotency_key text NOT NULL,
  status text NOT NULL CHECK (status IN ('queued', 'success', 'error', 'conflict')),
  error_message text,
  conflict_payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.embeddings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity text NOT NULL CHECK (entity IN ('community', 'event', 'report', 'convention')),
  entity_id uuid NOT NULL,
  is_confidential boolean NOT NULL DEFAULT false,
  content text NOT NULL,
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('french', content)) STORED,
  embedding vector(384),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (entity, entity_id)
);

-- 10. INDEXES DE PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_communities_slug ON public.communities(slug);
CREATE INDEX IF NOT EXISTS idx_communities_status ON public.communities(status);
CREATE INDEX IF NOT EXISTS idx_events_date ON public.events(event_date DESC);
CREATE INDEX IF NOT EXISTS idx_events_slug ON public.events(slug);
CREATE INDEX IF NOT EXISTS idx_events_status ON public.events(status);
CREATE INDEX IF NOT EXISTS idx_events_community ON public.events(community_id);
CREATE INDEX IF NOT EXISTS idx_co_org_community ON public.event_co_organizers(community_id);
CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports(status);
CREATE INDEX IF NOT EXISTS idx_report_versions_report ON public.report_versions(report_id, version DESC);
CREATE INDEX IF NOT EXISTS idx_conventions_expires ON public.conventions(expires_at);
CREATE INDEX IF NOT EXISTS idx_conventions_community ON public.conventions(community_id);
CREATE INDEX IF NOT EXISTS idx_participants_event ON public.participants(event_id);
CREATE INDEX IF NOT EXISTS idx_checkins_event ON public.checkins(event_id);
CREATE INDEX IF NOT EXISTS idx_registrations_event ON public.registrations(event_id);
CREATE INDEX IF NOT EXISTS idx_media_event ON public.media(event_id);
CREATE INDEX IF NOT EXISTS idx_proposals_community ON public.community_proposals(community_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_role_unread ON public.notifications(target_role, resolved_at) WHERE resolved_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sync_logs_entity ON public.sync_logs(entity, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_logs_created ON public.ai_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_embeddings_tsv ON public.embeddings USING GIN(tsv);
CREATE INDEX IF NOT EXISTS idx_embeddings_trgm ON public.embeddings USING GIN(content gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_embeddings_hnsw ON public.embeddings USING hnsw (embedding vector_cosine_ops);
