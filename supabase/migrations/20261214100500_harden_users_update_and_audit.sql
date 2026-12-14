-- Harden public.users self-update (only must_change_password = FALSE allowed) + audit user_emails

CREATE OR REPLACE FUNCTION public.trg_users_self_update_guard()
RETURNS TRIGGER AS $$
BEGIN
    IF current_setting('role', true) = 'authenticated' THEN
        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.supabase_auth_id IS DISTINCT FROM OLD.supabase_auth_id
           OR NEW.student_number IS DISTINCT FROM OLD.student_number
           OR NEW.first_name IS DISTINCT FROM OLD.first_name
           OR NEW.last_name IS DISTINCT FROM OLD.last_name
           OR NEW.email IS DISTINCT FROM OLD.email
           OR NEW.is_steward IS DISTINCT FROM OLD.is_steward
           OR NEW.is_active IS DISTINCT FROM OLD.is_active
           OR NEW.created_at IS DISTINCT FROM OLD.created_at
           OR NEW.must_change_password IS DISTINCT FROM FALSE THEN
            RAISE EXCEPTION 'Only must_change_password can be cleared by the user.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

DROP TRIGGER IF EXISTS trg_users_self_update ON public.users;
CREATE TRIGGER trg_users_self_update
BEFORE UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.trg_users_self_update_guard();

DROP TRIGGER IF EXISTS trg_audit_user_emails ON public.user_emails;
CREATE TRIGGER trg_audit_user_emails
AFTER INSERT OR UPDATE OR DELETE ON public.user_emails
FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();
