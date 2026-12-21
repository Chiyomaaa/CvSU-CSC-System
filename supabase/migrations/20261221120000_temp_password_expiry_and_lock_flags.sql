-- Add temp_password_expires_at to public.users and lock down must_change_password + temp_password_expires_at
-- so only service_role (server actions) can set or clear them.

ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS temp_password_expires_at TIMESTAMPTZ;

-- Revoke all UPDATE privileges (including column-level must_change_password) from authenticated
REVOKE UPDATE ON public.users FROM authenticated;

-- Drop the old self-clear RLS policy
DROP POLICY IF EXISTS "users_clear_own_must_change_password" ON public.users;

-- Update self-update guard trigger so authenticated callers cannot modify any column on public.users
CREATE OR REPLACE FUNCTION public.trg_users_self_update_guard()
RETURNS TRIGGER AS $$
BEGIN
    IF current_user = 'authenticated' THEN
        RAISE EXCEPTION 'Direct updates to users are not permitted for authenticated users.';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = '';

-- Hash-chained audit helper for server-side admin officer actions (never logs passwords)
CREATE OR REPLACE FUNCTION public.log_admin_officer_action(
    p_actor_user_id UUID,
    p_target_user_id UUID,
    p_action VARCHAR(20),
    p_details JSONB DEFAULT '{}'::JSONB
)
RETURNS VOID AS $$
DECLARE
    v_prev_hash TEXT;
    v_new JSONB;
    v_payload TEXT;
    v_row_hash TEXT;
BEGIN
    v_new := COALESCE(p_details, '{}'::JSONB);

    SELECT COALESCE(row_hash, 'GENESIS') INTO v_prev_hash
    FROM public.immutable_audit_log
    ORDER BY id DESC
    LIMIT 1;

    IF v_prev_hash IS NULL THEN
        v_prev_hash := 'GENESIS';
    END IF;

    v_payload := v_prev_hash || '|users|' || p_target_user_id::TEXT || '|' || p_action || '|' || v_new::TEXT;
    v_row_hash := encode(extensions.digest(v_payload, 'sha256'), 'hex');

    INSERT INTO public.immutable_audit_log (
        table_name, record_id, action, performed_by_user_id, old_state, new_state, prev_hash, row_hash
    ) VALUES (
        'users', p_target_user_id, p_action, p_actor_user_id, NULL, v_new, v_prev_hash, v_row_hash
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE ALL ON FUNCTION public.log_admin_officer_action(UUID, UUID, VARCHAR, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_admin_officer_action(UUID, UUID, VARCHAR, JSONB) TO service_role;
