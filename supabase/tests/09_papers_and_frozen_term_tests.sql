-- Phase 1 SQL tests: paper creation (control number set by DB) and frozen-term write blocks.
-- Run inside a transaction that rolls back cleanly.
BEGIN;

INSERT INTO public.users (id, supabase_auth_id, student_number, first_name, last_name, email, is_steward, is_active)
VALUES ('aaaaaaaa-0000-0000-0000-000000000091', '91000000-0000-0000-0000-000000000001', 'TEST-P9-MEM', 'Member', 'Nine', 'p9mem@example.com', FALSE, TRUE);

INSERT INTO public.term_role_assignments (academic_term_id, user_id, committee_id, position, profile)
VALUES ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000091', '22222222-2222-2222-2222-222222220003', 'EVENT_DESIGNER', 'CREATIVE_STAFF');

-- 1. Any active member can submit a paper; control number is assigned by the database.
DO $$
DECLARE v_num TEXT;
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '91000000-0000-0000-0000-000000000001', TRUE);
    SET LOCAL ROLE authenticated;
    INSERT INTO public.running_papers (academic_term_id, title, paper_type, google_doc_url, status, submitted_by_user_id)
    VALUES ('11111111-1111-1111-1111-111111112627', 'Test proposal', 'ACTIVITY_PROPOSAL', 'https://docs.google.com/document/d/test', 'DRAFT', 'aaaaaaaa-0000-0000-0000-000000000091')
    RETURNING control_number INTO v_num;
    RESET ROLE;
    IF v_num IS NULL OR v_num = '' THEN
        RAISE EXCEPTION 'FAIL: control number not assigned';
    END IF;
END $$;

-- 2. Frozen term blocks paper creation.
UPDATE public.academic_terms SET is_frozen = TRUE WHERE id = '11111111-1111-1111-1111-111111112627';
DO $$
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '91000000-0000-0000-0000-000000000001', TRUE);
    SET LOCAL ROLE authenticated;
    BEGIN
        INSERT INTO public.running_papers (academic_term_id, title, paper_type, google_doc_url, status, submitted_by_user_id)
        VALUES ('11111111-1111-1111-1111-111111112627', 'Should fail', 'RESOLUTION', 'https://docs.google.com/document/d/x', 'DRAFT', 'aaaaaaaa-0000-0000-0000-000000000091');
        RESET ROLE;
        RAISE EXCEPTION 'FAIL: paper inserted into frozen term';
    EXCEPTION WHEN OTHERS THEN
        RESET ROLE;
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;
END $$;

ROLLBACK;
