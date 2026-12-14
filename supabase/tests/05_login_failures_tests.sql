-- Login failures RLS tests
BEGIN;

SELECT public.log_login_failure('7K2F', 'deadbeef', '127.0.0.1', 'bad_password');

-- 1. anon cannot read login_failures
DO $$
DECLARE
    v_count INTEGER;
BEGIN
    SET LOCAL ROLE anon;
    BEGIN
        SELECT COUNT(*) INTO v_count FROM public.login_failures;
        RAISE EXCEPTION 'FAIL: anon was able to read login_failures';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;
    RESET ROLE;
END $$;

-- 2. Normal staff user cannot read login_failures
INSERT INTO public.users (id, supabase_auth_id, student_number, first_name, last_name, email, is_steward, is_active)
VALUES ('aaaaaaaa-0000-0000-0000-000000000066', '93000000-0000-0000-0000-000000000001', 'TEST-NORM', 'Normal', 'User', 'norm@example.com', FALSE, TRUE);

DO $$
DECLARE
    v_count INTEGER;
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '93000000-0000-0000-0000-000000000001', TRUE);
    SET LOCAL ROLE authenticated;
    SELECT COUNT(*) INTO v_count FROM public.login_failures;
    RESET ROLE;
    IF v_count > 0 THEN
        RAISE EXCEPTION 'FAIL: Normal user was able to read login_failures';
    END IF;
END $$;

-- 3. Steward CAN read login_failures
INSERT INTO public.users (id, supabase_auth_id, student_number, first_name, last_name, email, is_steward, is_active)
VALUES ('aaaaaaaa-0000-0000-0000-000000000067', '93000000-0000-0000-0000-000000000002', 'TEST-STEW', 'Steward', 'User', 'stew@example.com', TRUE, TRUE);

DO $$
DECLARE
    v_count INTEGER;
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '93000000-0000-0000-0000-000000000002', TRUE);
    SET LOCAL ROLE authenticated;
    SELECT COUNT(*) INTO v_count FROM public.login_failures WHERE ref_code = '7K2F';
    RESET ROLE;
    IF v_count != 1 THEN
        RAISE EXCEPTION 'FAIL: Steward could not read login_failures';
    END IF;
END $$;

ROLLBACK;
