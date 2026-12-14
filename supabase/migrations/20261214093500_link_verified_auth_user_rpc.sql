-- RPC to link an authenticated, email-verified user to public.users on first login
CREATE OR REPLACE FUNCTION public.link_verified_auth_user()
RETURNS UUID AS $$
DECLARE
    v_auth_id UUID := auth.uid();
    v_email TEXT;
    v_user_id UUID;
BEGIN
    IF v_auth_id IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT LOWER(email) INTO v_email
    FROM auth.users
    WHERE id = v_auth_id
      AND email_confirmed_at IS NOT NULL
    LIMIT 1;

    IF v_email IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT ue.user_id INTO v_user_id
    FROM public.user_emails ue
    JOIN public.users u ON u.id = ue.user_id
    WHERE ue.email = v_email
      AND u.is_active = TRUE
    LIMIT 1;

    IF v_user_id IS NOT NULL THEN
        UPDATE public.users
        SET supabase_auth_id = v_auth_id
        WHERE id = v_user_id
          AND (supabase_auth_id IS NULL OR supabase_auth_id = v_auth_id);
    END IF;

    RETURN v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE ALL ON FUNCTION public.link_verified_auth_user() FROM anon;
GRANT EXECUTE ON FUNCTION public.link_verified_auth_user() TO authenticated;
