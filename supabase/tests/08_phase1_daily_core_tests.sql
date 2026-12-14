-- Phase 1 SQL Tests: Task INSERT permissions & frozen-term write blocks
BEGIN;

INSERT INTO public.users (id, supabase_auth_id, student_number, first_name, last_name, email, is_steward, is_active)
VALUES
    ('aaaaaaaa-0000-0000-0000-000000000031', '96000000-0000-0000-0000-000000000001', 'TEST-P1-EXEC', 'Exec', 'User', 'p1exec@example.com', FALSE, TRUE),
    ('aaaaaaaa-0000-0000-0000-000000000032', '96000000-0000-0000-0000-000000000002', 'TEST-P1-LEAD', 'Lead', 'User', 'p1lead@example.com', FALSE, TRUE);

INSERT INTO public.term_role_assignments (academic_term_id, user_id, committee_id, position, profile)
VALUES
    ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000031', NULL, 'PRESIDENT', 'EXEC_BOARD'),
    ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000032', '22222222-2222-2222-2222-222222220001', 'EVENT_COORDINATOR', 'COMMITTEE_LEAD');

INSERT INTO public.term_objectives (id, academic_term_id, title)
VALUES ('bbbbbbbb-0000-0000-0000-000000000031', '11111111-1111-1111-1111-111111112627', 'Phase 1 Obj');

INSERT INTO public.deliverables (id, objective_id, committee_id, title)
VALUES ('cccccccc-0000-0000-0000-000000000031', 'bbbbbbbb-0000-0000-0000-000000000031', '22222222-2222-2222-2222-222222220001', 'Phase 1 Del');

-- 1. Committee lead CAN add task for their own committee (Media & Event)
DO $$
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '96000000-0000-0000-0000-000000000002', TRUE);
    SET LOCAL ROLE authenticated;
    INSERT INTO public.tasks (deliverable_id, committee_id, title, assigned_to_user_id)
    VALUES ('cccccccc-0000-0000-0000-000000000031', '22222222-2222-2222-2222-222222220001', 'Lead Own Task', 'aaaaaaaa-0000-0000-0000-000000000032');
    RESET ROLE;
END $$;

-- 2. EXEC_BOARD CAN add task for ANY committee (e.g. Publicity)
DO $$
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '96000000-0000-0000-0000-000000000001', TRUE);
    SET LOCAL ROLE authenticated;
    INSERT INTO public.tasks (deliverable_id, committee_id, title, assigned_to_user_id)
    VALUES ('cccccccc-0000-0000-0000-000000000031', '22222222-2222-2222-2222-222222220002', 'Exec Any Task', 'aaaaaaaa-0000-0000-0000-000000000031');
    RESET ROLE;
END $$;

-- 3. Nobody can create anything in a frozen term
DO $$
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '96000000-0000-0000-0000-000000000001', TRUE);
    BEGIN
        INSERT INTO public.term_objectives (academic_term_id, title)
        VALUES ('11111111-1111-1111-1111-111111112526', 'Blocked Frozen Obj');
        RAISE EXCEPTION 'FAIL: Created objective in frozen term';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%frozen or inactive%' THEN RAISE; END IF;
    END;
END $$;

ROLLBACK;
