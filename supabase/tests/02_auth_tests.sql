-- Phase 3: Auth & user_emails RLS Tests
BEGIN;

INSERT INTO public.users (id, student_number, first_name, last_name, email, is_steward, is_active)
VALUES ('aaaaaaaa-0000-0000-0000-000000000099', 'TEST-AUTH-1', 'Auth', 'User', 'authuser@cvsu.edu.ph', FALSE, TRUE);

INSERT INTO public.user_emails (user_id, email, kind)
VALUES ('aaaaaaaa-0000-0000-0000-000000000099', 'authuser@cvsu.edu.ph', 'school');

-- 1. Unprovisioned email cannot link
INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES ('90000000-0000-0000-0000-000000000001', 'stranger@cvsu.edu.ph', NOW());

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.users WHERE supabase_auth_id = '90000000-0000-0000-0000-000000000001') THEN
        RAISE EXCEPTION 'FAIL: Unprovisioned email was linked';
    END IF;
END $$;

-- 2. Unverified email cannot link
INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES ('90000000-0000-0000-0000-000000000002', 'authuser@cvsu.edu.ph', NULL);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.users WHERE supabase_auth_id = '90000000-0000-0000-0000-000000000002') THEN
        RAISE EXCEPTION 'FAIL: Unverified email was linked';
    END IF;
END $$;

-- 3. Verified provisioned email DOES link
UPDATE auth.users SET email_confirmed_at = NOW() WHERE id = '90000000-0000-0000-0000-000000000002';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = 'aaaaaaaa-0000-0000-0000-000000000099' AND supabase_auth_id = '90000000-0000-0000-0000-000000000002') THEN
        RAISE EXCEPTION 'FAIL: Verified provisioned email did not link';
    END IF;
END $$;

-- 4. Regular user cannot add emails to themselves
DO $$
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-000000000002', TRUE);
    SET LOCAL ROLE authenticated;
    BEGIN
        INSERT INTO public.user_emails (user_id, email, kind)
        VALUES ('aaaaaaaa-0000-0000-0000-000000000099', 'hack@gmail.com', 'personal');
        RAISE EXCEPTION 'FAIL: Regular user was able to insert into user_emails';
    EXCEPTION WHEN insufficient_privilege OR check_violation OR others THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    RESET ROLE;
END $$;

ROLLBACK;
