-- Onboarding, first-login linking, and reset temp password audit tests
BEGIN;

-- 1. Brand-new provisioned user with verified email links via link_verified_auth_user()
INSERT INTO public.users (id, student_number, first_name, last_name, email, is_steward, is_active, must_change_password)
VALUES ('aaaaaaaa-0000-0000-0000-000000000044', 'TEST-ONB-1', 'New', 'Officer', 'newofficer@example.com', FALSE, TRUE, TRUE);

INSERT INTO public.user_emails (user_id, email, kind, created_by)
VALUES ('aaaaaaaa-0000-0000-0000-000000000044', 'newofficer@example.com', 'personal', 'aaaaaaaa-0000-0000-0000-000000000044');

INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES ('95000000-0000-0000-0000-000000000001', 'newofficer@example.com', NOW());

UPDATE public.users SET supabase_auth_id = NULL WHERE id = 'aaaaaaaa-0000-0000-0000-000000000044';

DO $$
DECLARE
    v_linked UUID;
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '95000000-0000-0000-0000-000000000001', TRUE);
    SET LOCAL ROLE authenticated;
    SELECT public.link_verified_auth_user() INTO v_linked;
    RESET ROLE;

    IF v_linked IS DISTINCT FROM 'aaaaaaaa-0000-0000-0000-000000000044'::UUID THEN
        RAISE EXCEPTION 'FAIL: Brand-new provisioned user did not link';
    END IF;
END $$;

-- 2. Unverified email cannot link
INSERT INTO public.users (id, student_number, first_name, last_name, email, is_steward, is_active)
VALUES ('aaaaaaaa-0000-0000-0000-000000000045', 'TEST-ONB-2', 'Unver', 'User', 'unver@example.com', FALSE, TRUE);
INSERT INTO public.user_emails (user_id, email, kind, created_by)
VALUES ('aaaaaaaa-0000-0000-0000-000000000045', 'unver@example.com', 'personal', 'aaaaaaaa-0000-0000-0000-000000000045');
INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES ('95000000-0000-0000-0000-000000000002', 'unver@example.com', NULL);

DO $$
DECLARE
    v_linked UUID;
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '95000000-0000-0000-0000-000000000002', TRUE);
    SET LOCAL ROLE authenticated;
    SELECT public.link_verified_auth_user() INTO v_linked;
    RESET ROLE;

    IF v_linked IS NOT NULL THEN
        RAISE EXCEPTION 'FAIL: Unverified email was linked';
    END IF;
END $$;

-- 3. Resetting must_change_password = TRUE writes an audit row without any password
UPDATE public.users SET must_change_password = TRUE WHERE id = 'aaaaaaaa-0000-0000-0000-000000000044';
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.immutable_audit_log
        WHERE table_name = 'users' AND record_id = 'aaaaaaaa-0000-0000-0000-000000000044' AND action = 'UPDATE'
    ) THEN
        RAISE EXCEPTION 'FAIL: must_change_password update was not audited';
    END IF;
END $$;

ROLLBACK;
