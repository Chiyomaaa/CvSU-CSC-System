-- Phase 3: Invite-Only Auth, Multi-Email Allowlist, and Active Flag

ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TYPE public.email_kind AS ENUM ('school', 'personal');

CREATE TABLE public.user_emails (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL UNIQUE,
    kind public.email_kind NOT NULL,
    created_by UUID REFERENCES public.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_email_lowercase CHECK (email = LOWER(email))
);
ALTER TABLE public.user_emails ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.user_emails FROM anon;

CREATE POLICY "user_emails_select" ON public.user_emails FOR SELECT TO authenticated
USING (
    user_id = (SELECT public.current_app_user_id())
    OR (SELECT public.is_current_user_steward())
    OR EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile = 'EXEC_BOARD'
    )
);

CREATE POLICY "user_emails_admin_insert" ON public.user_emails FOR INSERT TO authenticated
WITH CHECK (
    (SELECT public.is_current_user_steward())
    OR EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile = 'EXEC_BOARD'
    )
);

CREATE POLICY "user_emails_admin_delete" ON public.user_emails FOR DELETE TO authenticated
USING (
    (SELECT public.is_current_user_steward())
    OR EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile = 'EXEC_BOARD'
    )
);

-- Require is_active = TRUE in current_app_user_id()
CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS UUID AS $$
    SELECT id FROM public.users
    WHERE supabase_auth_id = auth.uid() AND is_active = TRUE
    LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '';

-- Link auth.users.id to public.users.supabase_auth_id ONLY on verified email match
CREATE OR REPLACE FUNCTION public.handle_auth_user_verified()
RETURNS TRIGGER AS $$
DECLARE
    v_user_id UUID;
BEGIN
    IF NEW.email_confirmed_at IS NULL OR NEW.email IS NULL THEN
        RETURN NEW;
    END IF;

    SELECT ue.user_id INTO v_user_id
    FROM public.user_emails ue
    JOIN public.users u ON u.id = ue.user_id
    WHERE ue.email = LOWER(NEW.email)
      AND u.is_active = TRUE
    LIMIT 1;

    IF v_user_id IS NOT NULL THEN
        UPDATE public.users
        SET supabase_auth_id = NEW.id
        WHERE id = v_user_id
          AND (supabase_auth_id IS NULL OR supabase_auth_id = NEW.id);
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

DROP TRIGGER IF EXISTS trg_link_verified_auth_user ON auth.users;
CREATE TRIGGER trg_link_verified_auth_user
AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_verified();
