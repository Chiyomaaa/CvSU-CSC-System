-- Task assignee validation tests: assignee must be in task's committee or EXEC_BOARD for the term
BEGIN;

INSERT INTO public.users (id, supabase_auth_id, student_number, first_name, last_name, email, is_steward, is_active)
VALUES
    ('aaaaaaaa-0000-0000-0000-000000000091', '99000000-0000-0000-0000-000000000001', 'TEST-TA-EXEC', 'Exec', 'Board', 'taexec@example.com', FALSE, TRUE),
    ('aaaaaaaa-0000-0000-0000-000000000092', '99000000-0000-0000-0000-000000000002', 'TEST-TA-COMA', 'CommitteeA', 'Member', 'tacoma@example.com', FALSE, TRUE),
    ('aaaaaaaa-0000-0000-0000-000000000093', '99000000-0000-0000-0000-000000000003', 'TEST-TA-COMB', 'CommitteeB', 'Member', 'tacomb@example.com', FALSE, TRUE),
    ('aaaaaaaa-0000-0000-0000-000000000094', '99000000-0000-0000-0000-000000000004', 'TEST-TA-NONE', 'NoRole', 'User', 'tanone@example.com', FALSE, TRUE);

INSERT INTO public.term_role_assignments (academic_term_id, user_id, committee_id, position, profile)
VALUES
    ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000091', NULL, 'PRESIDENT', 'EXEC_BOARD'),
    ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000092', '22222222-2222-2222-2222-222222220001', 'EVENT_COORDINATOR', 'COMMITTEE_LEAD'),
    ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000093', '22222222-2222-2222-2222-222222220002', 'LAYOUT_ARTIST', 'CREATIVE_STAFF');

INSERT INTO public.term_objectives (id, academic_term_id, title)
VALUES ('bbbbbbbb-0000-0000-0000-000000000091', '11111111-1111-1111-1111-111111112627', 'Assignee Rule Obj');

INSERT INTO public.deliverables (id, objective_id, committee_id, title)
VALUES ('cccccccc-0000-0000-0000-000000000091', 'bbbbbbbb-0000-0000-0000-000000000091', '22222222-2222-2222-2222-222222220001', 'Assignee Rule Del');

DO $$
DECLARE
    v_task_id UUID;
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '99000000-0000-0000-0000-000000000001', TRUE);
    SET LOCAL ROLE authenticated;

    -- 1. PASS: Committee A member assigned to Committee A task
    INSERT INTO public.tasks (deliverable_id, committee_id, title, assigned_to_user_id)
    VALUES ('cccccccc-0000-0000-0000-000000000091', '22222222-2222-2222-2222-222222220001', 'Valid Committee Member Task', 'aaaaaaaa-0000-0000-0000-000000000092')
    RETURNING id INTO v_task_id;

    -- 2. PASS: EXEC_BOARD member assigned to Committee A task
    INSERT INTO public.tasks (deliverable_id, committee_id, title, assigned_to_user_id)
    VALUES ('cccccccc-0000-0000-0000-000000000091', '22222222-2222-2222-2222-222222220001', 'Valid Exec Task', 'aaaaaaaa-0000-0000-0000-000000000091');

    -- 3. PASS: Unassigned task allowed
    INSERT INTO public.tasks (deliverable_id, committee_id, title, assigned_to_user_id)
    VALUES ('cccccccc-0000-0000-0000-000000000091', '22222222-2222-2222-2222-222222220001', 'Valid Unassigned Task', NULL);

    -- 4. FAIL: Committee B member assigned to Committee A task on INSERT
    BEGIN
        INSERT INTO public.tasks (deliverable_id, committee_id, title, assigned_to_user_id)
        VALUES ('cccccccc-0000-0000-0000-000000000091', '22222222-2222-2222-2222-222222220001', 'Invalid Cross-Committee Task', 'aaaaaaaa-0000-0000-0000-000000000093');
        RAISE EXCEPTION 'FAIL: Cross-committee assignee was allowed on INSERT';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE 'Invalid task assignee:%' THEN RAISE; END IF;
    END;

    -- 5. FAIL: User with no role assignment assigned on INSERT
    BEGIN
        INSERT INTO public.tasks (deliverable_id, committee_id, title, assigned_to_user_id)
        VALUES ('cccccccc-0000-0000-0000-000000000091', '22222222-2222-2222-2222-222222220001', 'Invalid No-Role Task', 'aaaaaaaa-0000-0000-0000-000000000094');
        RAISE EXCEPTION 'FAIL: User without role assignment was allowed on INSERT';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE 'Invalid task assignee:%' THEN RAISE; END IF;
    END;

    -- 6. FAIL: Reassigning Committee A task to Committee B member on UPDATE
    BEGIN
        UPDATE public.tasks
        SET assigned_to_user_id = 'aaaaaaaa-0000-0000-0000-000000000093'
        WHERE id = v_task_id;
        RAISE EXCEPTION 'FAIL: Cross-committee assignee was allowed on UPDATE';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE 'Invalid task assignee:%' THEN RAISE; END IF;
    END;

    -- 7. PASS: Reassigning Committee A task to EXEC_BOARD member on UPDATE
    UPDATE public.tasks
    SET assigned_to_user_id = 'aaaaaaaa-0000-0000-0000-000000000091'
    WHERE id = v_task_id;

    -- 8. PASS: Status update with unchanged valid assignee
    UPDATE public.tasks
    SET status = 'IN_PROGRESS'
    WHERE id = v_task_id;

    RESET ROLE;
END $$;

ROLLBACK;
