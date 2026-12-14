-- Fix: the self-update guard checked current_setting('role'), which stays 'authenticated' inside
-- SECURITY DEFINER functions. That blocked link_verified_auth_user() from linking a provisioned
-- officer to their auth account on first login. Check current_user instead: it reflects the
-- caller of the UPDATE. The trigger runs as SECURITY INVOKER so current_user is never the owner.
-- Non-destructive: CREATE OR REPLACE only, no data changes.

CREATE OR REPLACE FUNCTION public.trg_users_self_update_guard()
RETURNS TRIGGER AS $$
BEGIN
    IF current_user = 'authenticated' THEN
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
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = '';
