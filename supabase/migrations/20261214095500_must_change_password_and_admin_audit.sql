-- Add must_change_password flag for first-login password rotation
ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

-- Allow authenticated users to clear their own must_change_password flag on reset
CREATE POLICY "users_clear_own_must_change_password" ON public.users FOR UPDATE TO authenticated
USING (id = (SELECT public.current_app_user_id()))
WITH CHECK (id = (SELECT public.current_app_user_id()));

-- Audit officer provisioning
DROP TRIGGER IF EXISTS trg_audit_users ON public.users;
CREATE TRIGGER trg_audit_users
AFTER INSERT OR UPDATE OR DELETE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_term_role_assignments ON public.term_role_assignments;
CREATE TRIGGER trg_audit_term_role_assignments
AFTER INSERT OR UPDATE OR DELETE ON public.term_role_assignments
FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();
