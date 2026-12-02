-- Yakaji Digital Hub - Enterprise Multi-Admin Management System Migration
-- Idempotent PostgreSQL / Supabase migration adding normalized multi-admin tables,
-- Primary Owner immutability database triggers, immutable audit logs, and RLS policies.

CREATE TABLE IF NOT EXISTS public.admin_roles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  is_owner_role BOOLEAN NOT NULL DEFAULT FALSE,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admin_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  username TEXT NOT NULL UNIQUE,
  role_id TEXT NOT NULL REFERENCES public.admin_roles(id),
  role_name TEXT NOT NULL,
  is_primary_owner BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'invited', 'removed')),
  custom_permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  two_factor_method TEXT NOT NULL DEFAULT 'none',
  two_factor_secret TEXT NOT NULL DEFAULT '',
  session_version INTEGER NOT NULL DEFAULT 1,
  invited_by TEXT NOT NULL DEFAULT '',
  invited_at TIMESTAMPTZ,
  activated_at TIMESTAMPTZ,
  suspended_at TIMESTAMPTZ,
  suspended_reason TEXT NOT NULL DEFAULT '',
  removed_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  last_login_ip TEXT NOT NULL DEFAULT '',
  last_activity_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS admin_accounts_email_idx ON public.admin_accounts (LOWER(email));
CREATE INDEX IF NOT EXISTS admin_accounts_status_idx ON public.admin_accounts (status);

CREATE TABLE IF NOT EXISTS public.admin_invitations (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  username TEXT NOT NULL,
  role_id TEXT NOT NULL,
  role_name TEXT NOT NULL,
  custom_permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  expires_at TIMESTAMPTZ NOT NULL,
  invited_by_user_id TEXT NOT NULL,
  invited_by_email TEXT NOT NULL,
  invited_by_name TEXT NOT NULL,
  accepted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS admin_invitations_email_idx ON public.admin_invitations (LOWER(email));
CREATE INDEX IF NOT EXISTS admin_invitations_status_idx ON public.admin_invitations (status);

CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  admin_user_id TEXT NOT NULL,
  admin_name TEXT NOT NULL,
  admin_email TEXT NOT NULL,
  role_name TEXT NOT NULL,
  is_primary_owner BOOLEAN NOT NULL DEFAULT FALSE,
  action_performed TEXT NOT NULL,
  category TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT '',
  target_id TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  previous_state JSONB,
  updated_state JSONB,
  ip_address TEXT NOT NULL DEFAULT '',
  session_info TEXT NOT NULL DEFAULT '',
  account_status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS admin_activity_logs_created_idx ON public.admin_activity_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS admin_activity_logs_admin_idx ON public.admin_activity_logs (admin_id);
CREATE INDEX IF NOT EXISTS admin_activity_logs_category_idx ON public.admin_activity_logs (category);

CREATE TABLE IF NOT EXISTS public.admin_login_events (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  email TEXT NOT NULL,
  admin_name TEXT NOT NULL DEFAULT '',
  role_name TEXT NOT NULL DEFAULT '',
  outcome TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  ip_address TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS admin_login_events_created_idx ON public.admin_login_events (created_at DESC);

CREATE TABLE IF NOT EXISTS public.admin_notification_prefs (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  role_name TEXT NOT NULL,
  enabled_events JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by TEXT NOT NULL DEFAULT ''
);

-- =========================================================================
-- DATABASE-LEVEL PROTECTION: PRIMARY OWNER IMMUTABILITY
-- No query or role may delete, suspend, deactivate, or demote Primary Owner
-- =========================================================================
CREATE OR REPLACE FUNCTION public.protect_primary_owner_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.is_primary_owner = TRUE OR LOWER(OLD.email) = 'salimaminu103@gmail.com' OR OLD.role_id = 'primary_owner' THEN
      RAISE EXCEPTION 'Protected Primary Owner account cannot be deleted or removed.';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.is_primary_owner = TRUE OR LOWER(OLD.email) = 'salimaminu103@gmail.com' THEN
      IF NEW.is_primary_owner IS DISTINCT FROM TRUE
         OR NEW.role_id IS DISTINCT FROM 'primary_owner'
         OR NEW.status IS DISTINCT FROM 'active'
         OR LOWER(NEW.email) IS DISTINCT FROM LOWER(OLD.email) THEN
        RAISE EXCEPTION 'Protected Primary Owner role, email, and active authority cannot be altered or suspended.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_primary_owner_admin ON public.admin_accounts;
CREATE TRIGGER trg_protect_primary_owner_admin
  BEFORE UPDATE OR DELETE ON public.admin_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_primary_owner_admin();

-- =========================================================================
-- DATABASE-LEVEL PROTECTION: IMMUTABLE ADMINISTRATOR AUDIT LOGS
-- Audit log entries may only be inserted, never modified or deleted.
-- =========================================================================
CREATE OR REPLACE FUNCTION public.enforce_immutable_admin_audit_logs()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Administrator activity logs are immutable and cannot be modified or deleted.';
END;
$$;

DROP TRIGGER IF EXISTS trg_immutable_admin_audit_logs ON public.admin_activity_logs;
CREATE TRIGGER trg_immutable_admin_audit_logs
  BEFORE UPDATE OR DELETE ON public.admin_activity_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_immutable_admin_audit_logs();

-- Enable Row Level Security (backend connects via service_role / postgres)
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_login_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notification_prefs ENABLE ROW LEVEL SECURITY;

-- Seed Primary Owner role + account safely if absent
INSERT INTO public.admin_roles (id, name, slug, description, is_system, is_owner_role, permissions)
VALUES (
  'primary_owner',
  'Primary Owner Admin',
  'primary-owner',
  'Permanent Super Owner with complete unrestricted authority over the marketplace, finances, settings, and all administrators.',
  TRUE,
  TRUE,
  '{}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.admin_accounts (id, user_id, full_name, email, phone, username, role_id, role_name, is_primary_owner, status)
VALUES (
  'adm-owner-salimaminu103',
  'owner-salimaminu103',
  'Salim Aminu (Primary Owner)',
  'salimaminu103@gmail.com',
  '',
  'owner',
  'primary_owner',
  'Primary Owner Admin',
  TRUE,
  'active'
)
ON CONFLICT (id) DO NOTHING;
