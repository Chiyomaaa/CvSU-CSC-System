-- First-login linking RPC tests
BEGIN;

-- 1. Provisioned, unlinked user with verified auth.users row gets linked
INSERT INTO public.users (id, student_number, first_name, last_name, email, is_steward, is_active)
VALUES ('aaaaaaaa-0000-0000-0000-000000000077', 'TEST-LINK-1', 'Link', 'User', 'linktest@example.com', FALSE, TRUE);

INSERT INTO public.user_emails (user_id, email, kind)
VALUES ('aaaaaaaa-0000-0000-0000-000000000077', 'linktest@example.com', 'personal');

INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES ('92000000-0000-0000-0000-000000000001', 'linktest@example.com', NOW());

-- Clear supabase_auth_id to simulate pre-existing auth user before seed
UPDATE public.users SET supabase_auth_id = NULL WHERE id = 'aaaaaaaa-0000-0000-0000-000000000077';

DO $$
DECLARE
    v_linked UUID;
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '92000000-0000-0000-0000-000000000001', TRUE);
    SET LOCAL ROLE authenticated;
    SELECT public.link_verified_auth_user() INTO v_linked;
    RESET ROLE;

    IF v_linked IS DISTINCT FROM 'aaaaaaaa-0000-0000-0000-000000000077'::UUID THEN
        RAISE EXCEPTION 'FAIL: Provisioned unlinked user did not link';
    END IF;
END $$;

-- 2. Unprovisioned user returns NULL
INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES ('92000000-0000-0000-0000-000000000002', 'nobody@example.com', NOW());

DO $$
DECLARE
    v_linked UUID;
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '92000000-0000-0000-0000-000000000002', TRUE);
    SET LOCAL ROLE authenticated;
    SELECT public.link_verified_auth_user() INTO v_linked;
    RESET ROLE;

    IF v_linked IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL: Unprovisioned user was linked';
    END IF;
END $$;

ROLLBACK;
