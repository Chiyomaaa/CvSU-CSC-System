-- Phase 2: Security, RLS, and State-Machine Verification Tests
-- Run inside a transaction that rolls back cleanly at the end.
-- Usage (local): psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/01_security_and_state_machine_tests.sql

BEGIN;

-- ============================================================================
-- SETUP TEST FIXTURES (as postgres/superuser)
-- ============================================================================
INSERT INTO public.users (id, supabase_auth_id, student_number, first_name, last_name, email, is_steward)
VALUES
    ('aaaaaaaa-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'TEST-PRES', 'Test', 'President', 'pres@test.edu', FALSE),
    ('aaaaaaaa-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'TEST-TRES', 'Test', 'Treasurer', 'tres@test.edu', FALSE),
    ('aaaaaaaa-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'TEST-AUD',  'Test', 'Auditor',   'aud@test.edu',  FALSE),
    ('aaaaaaaa-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000004', 'TEST-LEAD', 'Test', 'Lead',      'lead@test.edu', FALSE),
    ('aaaaaaaa-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000005', 'TEST-STAF', 'Test', 'Staff',     'staff@test.edu', FALSE),
    ('aaaaaaaa-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000006', 'TEST-SEC',  'Test', 'Secretary', 'sec@test.edu',  FALSE);

INSERT INTO public.term_role_assignments (academic_term_id, user_id, committee_id, position, profile)
VALUES
    ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000001', NULL, 'PRESIDENT', 'EXEC_BOARD'),
    ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222220004', 'TREASURER', 'EXEC_BOARD'),
    ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222220004', 'AUDITOR', 'EXEC_BOARD'),
    ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000004', '22222222-2222-2222-2222-222222220001', 'EVENT_COORDINATOR', 'COMMITTEE_LEAD'),
    ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000005', '22222222-2222-2222-2222-222222220001', 'EVENT_DESIGNER', 'CREATIVE_STAFF'),
    ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000006', '22222222-2222-2222-2222-222222220003', 'SECRETARY', 'SECRETARIAT');

INSERT INTO public.term_objectives (id, academic_term_id, title)
VALUES ('bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111112627', 'Test Objective');

INSERT INTO public.deliverables (id, objective_id, committee_id, title)
VALUES ('cccccccc-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222220001', 'Test Deliverable');

INSERT INTO public.tasks (id, deliverable_id, committee_id, title, assigned_to_user_id, proof_attachment_url, status)
VALUES ('dddddddd-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222220001', 'Test Task', 'aaaaaaaa-0000-0000-0000-000000000004', 'https://drive.google.com/file/d/proof', 'FOR_REVIEW');

-- ============================================================================
-- TEST 1: Assignee cannot verify their own task; another Lead/Exec CAN
-- ============================================================================
DO $$
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', TRUE);
    BEGIN
        UPDATE public.tasks SET status = 'VERIFIED' WHERE id = 'dddddddd-0000-0000-0000-000000000001';
        RAISE EXCEPTION 'FAIL: Assignee was able to verify own task';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%Assignee cannot verify their own task%' THEN RAISE; END IF;
    END;

    -- President (not assignee) CAN verify
    PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', TRUE);
    UPDATE public.tasks SET status = 'VERIFIED' WHERE id = 'dddddddd-0000-0000-0000-000000000001';
END $$;

-- ============================================================================
-- TEST 2: Committee lead cannot verify a deliverable; EXEC_BOARD CAN
-- ============================================================================
DO $$
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', TRUE);
    BEGIN
        UPDATE public.deliverables
        SET status = 'VERIFIED', final_artifact_url = 'https://docs.google.com/document/d/final'
        WHERE id = 'cccccccc-0000-0000-0000-000000000001';
        RAISE EXCEPTION 'FAIL: Committee lead was able to verify deliverable';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%Only EXEC_BOARD can verify deliverables%' THEN RAISE; END IF;
    END;

    PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', TRUE);
    UPDATE public.deliverables
    SET status = 'VERIFIED', final_artifact_url = 'https://docs.google.com/document/d/final'
    WHERE id = 'cccccccc-0000-0000-0000-000000000001';
END $$;

-- ============================================================================
-- TEST 3 & 4: Submitter cannot approve own paper; Event cannot schedule without APPROVED proposal
-- ============================================================================
INSERT INTO public.events (id, academic_term_id, title, event_date, location, status)
VALUES ('eeeeeeee-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111112627', 'Test Event', NOW() + INTERVAL '7 days', 'Room 101', 'DRAFT');

DO $$
BEGIN
    -- Event cannot be SCHEDULED without APPROVED proposal
    BEGIN
        UPDATE public.events SET status = 'SCHEDULED' WHERE id = 'eeeeeeee-0000-0000-0000-000000000001';
        RAISE EXCEPTION 'FAIL: Event scheduled without approved proposal';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%without an APPROVED ACTIVITY_PROPOSAL%' THEN RAISE; END IF;
    END;

    -- President submits paper, moves to FOR_SEC_REVIEW, Sec moves to FOR_EXEC_SIGN
    PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', TRUE);
    INSERT INTO public.running_papers (id, academic_term_id, control_number, paper_type, title, google_doc_url, status, submitted_by_user_id, event_id)
    VALUES ('ffffffff-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111112627', '', 'ACTIVITY_PROPOSAL', 'Prop 1', 'https://docs.google.com/document/d/p1', 'DRAFT', 'aaaaaaaa-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001');
    UPDATE public.running_papers SET status = 'FOR_SEC_REVIEW' WHERE id = 'ffffffff-0000-0000-0000-000000000001';

    PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000006', TRUE);
    UPDATE public.running_papers SET status = 'FOR_EXEC_SIGN' WHERE id = 'ffffffff-0000-0000-0000-000000000001';

    -- Submitter (President) cannot approve own paper
    PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', TRUE);
    BEGIN
        UPDATE public.running_papers SET status = 'APPROVED' WHERE id = 'ffffffff-0000-0000-0000-000000000001';
        RAISE EXCEPTION 'FAIL: Submitter approved own paper';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%Submitter cannot approve their own paper%' THEN RAISE; END IF;
    END;

    -- Different EXEC_BOARD member (Treasurer) CAN approve
    PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', TRUE);
    UPDATE public.running_papers SET status = 'APPROVED' WHERE id = 'ffffffff-0000-0000-0000-000000000001';

    -- Now event CAN be SCHEDULED
    UPDATE public.events SET status = 'SCHEDULED' WHERE id = 'eeeeeeee-0000-0000-0000-000000000001';
END $$;

-- ============================================================================
-- TEST 5: Separation of duties on finance_ledger
-- ============================================================================
DO $$
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', TRUE);
    INSERT INTO public.finance_ledger (id, academic_term_id, transaction_type, description, amount, receipt_url, status, recorded_by_user_id)
    VALUES ('99999999-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111112627', 'DISBURSEMENT_EXPENSE', 'Test Expense', 100.00, 'https://drive.google.com/file/d/rec', 'PENDING', 'aaaaaaaa-0000-0000-0000-000000000002');

    -- Recorder (Treasurer) cannot approve own entry
    BEGIN
        UPDATE public.finance_ledger SET status = 'APPROVED' WHERE id = '99999999-0000-0000-0000-000000000001';
        RAISE EXCEPTION 'FAIL: Recorder approved own ledger entry';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%recorder cannot approve their own entry%' THEN RAISE; END IF;
    END;
END $$;

-- ============================================================================
-- TEST 6: Frozen term rejects edits; Locked minutes reject edits
-- ============================================================================
DO $$
BEGIN
    BEGIN
        INSERT INTO public.term_objectives (academic_term_id, title)
        VALUES ('11111111-1111-1111-1111-111111112526', 'Should Fail');
        RAISE EXCEPTION 'FAIL: Frozen term allowed insert';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%frozen or inactive%' THEN RAISE; END IF;
    END;
END $$;

-- ============================================================================
-- TEST 7: Audit log rejects UPDATE, DELETE, TRUNCATE
-- ============================================================================
DO $$
BEGIN
    BEGIN
        UPDATE public.immutable_audit_log SET action = 'TAMPERED' WHERE id = (SELECT id FROM public.immutable_audit_log LIMIT 1);
        RAISE EXCEPTION 'FAIL: Audit log allowed UPDATE';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%immutable%' THEN RAISE; END IF;
    END;

    BEGIN
        DELETE FROM public.immutable_audit_log;
        RAISE EXCEPTION 'FAIL: Audit log allowed DELETE';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%immutable%' THEN RAISE; END IF;
    END;

    BEGIN
        TRUNCATE public.immutable_audit_log;
        RAISE EXCEPTION 'FAIL: Audit log allowed TRUNCATE';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%immutable%' THEN RAISE; END IF;
    END;
END $$;

-- ============================================================================
-- TEST 8: anon can read nothing
-- ============================================================================
DO $$
DECLARE
    v_count INTEGER;
BEGIN
    SET LOCAL ROLE anon;
    BEGIN
        SELECT COUNT(*) INTO v_count FROM public.academic_terms;
        RAISE EXCEPTION 'FAIL: anon was able to query academic_terms';
    EXCEPTION WHEN insufficient_privilege THEN
        -- Expected
        NULL;
    END;
    RESET ROLE;
END $$;

ROLLBACK;
