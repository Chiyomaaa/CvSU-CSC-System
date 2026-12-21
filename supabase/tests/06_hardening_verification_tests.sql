-- Hardening verification tests: users column-level GRANT + trigger guard & user_emails audit
BEGIN;

INSERT INTO public.users (id, supabase_auth_id, student_number, first_name, last_name, email, is_steward, is_active, must_change_password)
VALUES ('aaaaaaaa-0000-0000-0000-000000000055', '94000000-0000-0000-0000-000000000001', 'TEST-GRD', 'Guard', 'User', 'guard@example.com', FALSE, TRUE, TRUE);

INSERT INTO public.user_emails (user_id, email, kind, created_by)
VALUES ('aaaaaaaa-0000-0000-0000-000000000055', 'guard@example.com', 'personal', 'aaaaaaaa-0000-0000-0000-000000000055');

-- 1. Verify user_emails insert was audited
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.immutable_audit_log
        WHERE table_name = 'user_emails' AND action = 'INSERT'
    ) THEN
        RAISE EXCEPTION 'FAIL: user_emails insert was not written to immutable_audit_log';
    END IF;
END $$;

-- 2. Normal user attempting to change protected columns is rejected
DO $$
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '94000000-0000-0000-0000-000000000001', TRUE);
    SET LOCAL ROLE authenticated;

    BEGIN
        UPDATE public.users SET is_steward = TRUE WHERE id = 'aaaaaaaa-0000-0000-0000-000000000055';
        RAISE EXCEPTION 'FAIL: Normal user was able to set is_steward = TRUE';
    EXCEPTION WHEN insufficient_privilege OR others THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;

    BEGIN
        UPDATE public.users SET is_active = FALSE WHERE id = 'aaaaaaaa-0000-0000-0000-000000000055';
        RAISE EXCEPTION 'FAIL: Normal user was able to set is_active = FALSE';
    EXCEPTION WHEN insufficient_privilege OR others THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;

    BEGIN
        UPDATE public.users SET email = 'hack@example.com' WHERE id = 'aaaaaaaa-0000-0000-0000-000000000055';
        RAISE EXCEPTION 'FAIL: Normal user was able to change email';
    EXCEPTION WHEN insufficient_privilege OR others THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;

    BEGIN
        UPDATE public.users SET student_number = 'HACK-01' WHERE id = 'aaaaaaaa-0000-0000-0000-000000000055';
        RAISE EXCEPTION 'FAIL: Normal user was able to change student_number';
    EXCEPTION WHEN insufficient_privilege OR others THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;

    BEGIN
        UPDATE public.users SET supabase_auth_id = '94000000-0000-0000-0000-000000000099' WHERE id = 'aaaaaaaa-0000-0000-0000-000000000055';
        RAISE EXCEPTION 'FAIL: Normal user was able to change supabase_auth_id';
    EXCEPTION WHEN insufficient_privilege OR others THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;

    -- 3. Normal user CANNOT clear must_change_password = FALSE (only service_role server action can)
    BEGIN
        UPDATE public.users SET must_change_password = FALSE WHERE id = 'aaaaaaaa-0000-0000-0000-000000000055';
        RAISE EXCEPTION 'FAIL: Normal user was able to clear must_change_password';
    EXCEPTION WHEN insufficient_privilege OR others THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
    RESET ROLE;
END $$;

ROLLBACK;
