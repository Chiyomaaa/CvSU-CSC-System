-- Verify a normal authenticated user cannot update must_change_password or temp_password_expires_at on their own row
BEGIN;

INSERT INTO public.users (
    id, supabase_auth_id, student_number, first_name, last_name, email,
    is_steward, is_active, must_change_password, temp_password_expires_at
)
VALUES (
    'aaaaaaaa-0000-0000-0000-000000000077',
    '96000000-0000-0000-0000-000000000001',
    'TEST-TMP-1',
    'Temp',
    'Officer',
    'tempofficer@example.com',
    FALSE,
    TRUE,
    TRUE,
    NOW() + INTERVAL '72 hours'
);

DO $$
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '96000000-0000-0000-0000-000000000001', TRUE);
    SET LOCAL ROLE authenticated;

    BEGIN
        UPDATE public.users
        SET must_change_password = FALSE
        WHERE id = 'aaaaaaaa-0000-0000-0000-000000000077';
        RAISE EXCEPTION 'FAIL: Normal user was able to update must_change_password';
    EXCEPTION WHEN insufficient_privilege OR others THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;

    BEGIN
        UPDATE public.users
        SET temp_password_expires_at = NOW() + INTERVAL '365 days'
        WHERE id = 'aaaaaaaa-0000-0000-0000-000000000077';
        RAISE EXCEPTION 'FAIL: Normal user was able to update temp_password_expires_at';
    EXCEPTION WHEN insufficient_privilege OR others THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;

    BEGIN
        UPDATE public.users
        SET must_change_password = FALSE, temp_password_expires_at = NULL
        WHERE id = 'aaaaaaaa-0000-0000-0000-000000000077';
        RAISE EXCEPTION 'FAIL: Normal user was able to clear temp password flags';
    EXCEPTION WHEN insufficient_privilege OR others THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;

    RESET ROLE;
END $$;

ROLLBACK;
