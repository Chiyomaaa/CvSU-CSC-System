-- Login failure diagnostics (admin/steward only, 30-day auto-retention)
CREATE TYPE public.login_failure_reason AS ENUM (
    'bad_password',
    'no_auth_user',
    'not_in_allowlist',
    'profile_inactive',
    'no_active_role',
    'link_failed',
    'rate_limited',
    'other'
);

CREATE TABLE public.login_failures (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ref_code VARCHAR(8) NOT NULL,
    email_hash TEXT NOT NULL,
    ip TEXT NOT NULL,
    reason public.login_failure_reason NOT NULL
);

CREATE INDEX idx_login_failures_ref_code ON public.login_failures (ref_code);
CREATE INDEX idx_login_failures_created_at ON public.login_failures (created_at DESC);

ALTER TABLE public.login_failures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.login_failures FROM anon;

CREATE POLICY "login_failures_admin_select" ON public.login_failures FOR SELECT TO authenticated
USING (
    (SELECT public.is_current_user_steward())
    OR EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile = 'EXEC_BOARD'
    )
);

CREATE OR REPLACE FUNCTION public.log_login_failure(
    p_ref_code VARCHAR(8),
    p_email_hash TEXT,
    p_ip TEXT,
    p_reason public.login_failure_reason
)
RETURNS VOID AS $$
BEGIN
    DELETE FROM public.login_failures WHERE created_at < NOW() - INTERVAL '30 days';
    INSERT INTO public.login_failures (ref_code, email_hash, ip, reason)
    VALUES (p_ref_code, p_email_hash, p_ip, p_reason);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';
