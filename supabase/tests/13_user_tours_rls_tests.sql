-- RLS tests for public.user_tours: users can only select, insert, and update their own rows
BEGIN;

INSERT INTO auth.users (id, email)
VALUES
    ('97000000-0000-0000-0000-000000000001', 'touruser1@example.com'),
    ('97000000-0000-0000-0000-000000000002', 'touruser2@example.com')
ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
    v_count INTEGER;
    v_skipped BOOLEAN;
BEGIN
    -- User 1 inserts and updates their own row
    PERFORM set_config('request.jwt.claim.sub', '97000000-0000-0000-0000-000000000001', TRUE);
    SET LOCAL ROLE authenticated;

    INSERT INTO public.user_tours (user_id, tour_id, completed_at, skipped)
    VALUES ('97000000-0000-0000-0000-000000000001', 'welcome', NOW(), FALSE);

    -- FAIL: User 1 cannot insert a row for User 2
    BEGIN
        INSERT INTO public.user_tours (user_id, tour_id, completed_at, skipped)
        VALUES ('97000000-0000-0000-0000-000000000002', 'welcome', NOW(), FALSE);
        RAISE EXCEPTION 'FAIL: User 1 inserted a tour row for User 2';
    EXCEPTION WHEN insufficient_privilege OR others THEN
        IF SQLERRM LIKE 'FAIL:%' THEN RAISE; END IF;
    END;

    -- PASS: User 1 updates their own row
    UPDATE public.user_tours
    SET skipped = TRUE
    WHERE user_id = '97000000-0000-0000-0000-000000000001' AND tour_id = 'welcome';

    SELECT skipped INTO v_skipped
    FROM public.user_tours
    WHERE user_id = '97000000-0000-0000-0000-000000000001' AND tour_id = 'welcome';

    IF v_skipped IS DISTINCT FROM TRUE THEN
        RAISE EXCEPTION 'FAIL: User 1 could not update own row';
    END IF;

    RESET ROLE;

    -- Switch to User 2
    PERFORM set_config('request.jwt.claim.sub', '97000000-0000-0000-0000-000000000002', TRUE);
    SET LOCAL ROLE authenticated;

    -- PASS: User 2 cannot see User 1's row
    SELECT COUNT(*) INTO v_count
    FROM public.user_tours
    WHERE user_id = '97000000-0000-0000-0000-000000000001';

    IF v_count != 0 THEN
        RAISE EXCEPTION 'FAIL: User 2 saw User 1 tour rows';
    END IF;

    -- PASS: User 2 updating User 1's row affects 0 rows
    UPDATE public.user_tours
    SET skipped = FALSE
    WHERE user_id = '97000000-0000-0000-0000-000000000001' AND tour_id = 'welcome';

    RESET ROLE;

    -- Verify User 1's row is unchanged
    SELECT skipped INTO v_skipped
    FROM public.user_tours
    WHERE user_id = '97000000-0000-0000-0000-000000000001' AND tour_id = 'welcome';

    IF v_skipped IS DISTINCT FROM TRUE THEN
        RAISE EXCEPTION 'FAIL: User 2 modified User 1 tour row';
    END IF;
END $$;

ROLLBACK;
