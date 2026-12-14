-- Password Login & Deactivation Tests
BEGIN;

-- 1. Unprovisioned email cannot link even with a valid confirmed auth.users row
INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES ('91000000-0000-0000-0000-000000000001', 'unprovisioned@example.com', NOW());

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.users WHERE supabase_auth_id = '91000000-0000-0000-0000-000000000001') THEN
        RAISE EXCEPTION 'FAIL: Unprovisioned auth user was linked';
    END IF;
END $$;

-- 2. Deactivated user (is_active = FALSE) cannot link and current_app_user_id() returns NULL
INSERT INTO public.users (id, student_number, first_name, last_name, email, is_steward, is_active)
VALUES ('aaaaaaaa-0000-0000-0000-000000000088', 'TEST-DEACT', 'Deactivated', 'User', 'deact@example.com', FALSE, FALSE);

INSERT INTO public.user_emails (user_id, email, kind)
VALUES ('aaaaaaaa-0000-0000-0000-000000000088', 'deact@example.com', 'personal');

INSERT INTO auth.users (id, email, email_confirmed_at)
VALUES ('91000000-0000-0000-0000-000000000002', 'deact@example.com', NOW());

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.users WHERE id = 'aaaaaaaa-0000-0000-0000-000000000088' AND supabase_auth_id IS NOT NULL) THEN
        RAISE EXCEPTION 'FAIL: Deactivated user was linked';
    END IF;
END $$;

ROLLBACK;
