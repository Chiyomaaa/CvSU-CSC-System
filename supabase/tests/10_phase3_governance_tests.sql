-- Phase 3 SQL Tests: Grievances confidentiality & resolution_notes guard
BEGIN;

INSERT INTO public.users (id, supabase_auth_id, student_number, first_name, last_name, email, is_steward, is_active)
VALUES
    ('aaaaaaaa-0000-0000-0000-000000000011', '98000000-0000-0000-0000-000000000001', 'TEST-GRV-SUB', 'Sub', 'Mitter', 'grvsub@example.com', FALSE, TRUE),
    ('aaaaaaaa-0000-0000-0000-000000000012', '98000000-0000-0000-0000-000000000002', 'TEST-GRV-PUB', 'Pub', 'User', 'grvpub@example.com', FALSE, TRUE);

INSERT INTO public.term_role_assignments (academic_term_id, user_id, committee_id, position, profile)
VALUES ('11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000012', '22222222-2222-2222-2222-222222220002', 'LAYOUT_ARTIST', 'CREATIVE_STAFF');

INSERT INTO public.grievances (id, academic_term_id, submitted_by_user_id, subject, details, status)
VALUES ('gggggggg-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111112627', 'aaaaaaaa-0000-0000-0000-000000000011', 'Confidential', 'Details', 'OPEN');

-- 1. Other roles (e.g. Publicity CREATIVE_STAFF) cannot read grievances
DO $$
DECLARE
    v_count INTEGER;
BEGIN
    PERFORM set_config('request.jwt.claim.sub', '98000000-0000-0000-0000-000000000002', TRUE);
    SET LOCAL ROLE authenticated;
    SELECT COUNT(*) INTO v_count FROM public.grievances;
    RESET ROLE;
    IF v_count > 0 THEN
        RAISE EXCEPTION 'FAIL: Non-Internal/Non-Exec user read confidential grievances';
    END IF;
END $$;

-- 2. Closing a grievance without resolution_notes is rejected
DO $$
BEGIN
    BEGIN
        UPDATE public.grievances SET status = 'RESOLVED' WHERE id = 'gggggggg-0000-0000-0000-000000000001';
        RAISE EXCEPTION 'FAIL: Grievance closed without resolution_notes';
    EXCEPTION WHEN OTHERS THEN
        IF SQLERRM NOT LIKE '%resolution_notes are required%' THEN RAISE; END IF;
    END;
END $$;

ROLLBACK;
