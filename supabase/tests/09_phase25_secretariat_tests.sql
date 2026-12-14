-- Phase 2.5 SQL Tests: Secretariat isolation & locked minutes
BEGIN;

INSERT INTO public.users (id, supabase_auth_id, student_number, first_name, last_name, email, is_steward, is_active)
VALUES ('aaaaaaaa-0000-0000-0000-000000000021', '97000000-0000-0000-0000-000000000001', 'TEST-SEC-ONLY', 'Sec', 'Only', 'seconly@example.com', FALSE, TRUE);

INSERT INTO public.term_role_assignments (academic_term_id, user_id, committee_id, position, profile)
VALUES ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000021', '22222222-2222-2222-2222-222222220003', 'SECRETARIAT_OFFICER', 'SECRETARIAT');

-- 1. Secretariat-only user cannot read finance_ledger or grievances
DO $$
DECLARE
    v_fin INTEGER;
    v_grv INTEGER;
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '97000000-0000-0000-0000-000000000001', TRUE);
    SET LOCAL ROLE authenticated;
    SELECT COUNT(*) INTO v_fin FROM public.finance_ledger;
    SELECT COUNT(*) INTO v_grv FROM public.grievances;
    RESET ROLE;
    IF v_fin > 0 OR v_grv > 0 THEN
        RAISE EXCEPTION 'FAIL: Secretariat-only user read finance_ledger or grievances';
    END IF;
END $$;

-- 2. Secretariat-only user cannot approve their own paper
INSERT INTO public.running_papers (id, academic_term_id, control_number, paper_type, title, google_doc_url, status, submitted_by_user_id)
VALUES ('ffffffff-0000-0000-0000-000000000021', '11111111-1111-1111-1111-111111112627', '', 'RESOLUTION', 'Sec Res', 'https://docs.google.com/document/d/sec', 'FOR_EXEC_SIGN', 'aaaaaaaa-0000-0000-0000-000000000021');

DO $$
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '97000000-0000-0000-0000-000000000001', TRUE);
    BEGIN
        UPDATE public.running_papers SET status = 'APPROVED' WHERE id = 'ffffffff-0000-0000-0000-000000000021';
        RAISE EXCEPTION 'FAIL: Secretariat user approved own paper';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%Submitter cannot approve their own paper%' THEN RAISE; END IF;
    END;
END $$;

-- 3. Locked minutes reject edits
INSERT INTO public.meeting_minutes (id, academic_term_id, meeting_type, session_title, meeting_date, location, content_notes, status)
VALUES ('eeeeeeee-0000-0000-0000-000000000021', '11111111-1111-1111-1111-111111112627', 'REGULAR', 'Locked Test', NOW(), 'Room 1', 'Notes', 'LOCKED');

DO $$
BEGIN
    BEGIN
        UPDATE public.meeting_minutes SET content_notes = 'Tampered' WHERE id = 'eeeeeeee-0000-0000-0000-000000000021';
        RAISE EXCEPTION 'FAIL: Locked minutes allowed edit';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%Locked meeting minutes are immutable%' THEN RAISE; END IF;
    END;
END $$;

ROLLBACK;
