-- Clearly Labeled Test Accounts (One Per Role)
-- First create each auth user in Supabase Dashboard -> Authentication -> Users
-- (email confirmed, strong password), then replace <AUTH_ID_*> below and run.

/*
BEGIN;

-- Helper: inserts user, email, and active-term role assignment
WITH seed_roles(student_number, first_name, last_name, email, auth_id, committee_slug, pos, prof, is_steward) AS (
  VALUES
    ('TEST-EXEC',     '[TEST]', 'Exec Board',      'test.exec@csc.local',        '<AUTH_ID_EXEC>'::uuid,     NULL,               'VP_INTERNAL'::public.position_type,              'EXEC_BOARD'::public.permission_profile_type,      FALSE),
    ('TEST-LEAD',     '[TEST]', 'Committee Lead',  'test.lead@csc.local',        '<AUTH_ID_LEAD>'::uuid,     'media-event',      'EVENT_COORDINATOR'::public.position_type,        'COMMITTEE_LEAD'::public.permission_profile_type,  FALSE),
    ('TEST-CREATIVE', '[TEST]', 'Creative Staff',  'test.creative@csc.local',    '<AUTH_ID_CREATIVE>'::uuid, 'publicity',        'CAPTION_WRITER'::public.position_type,           'CREATIVE_STAFF'::public.permission_profile_type,  FALSE),
    ('TEST-SEC',      '[TEST]', 'Secretariat',     'test.secretariat@csc.local', '<AUTH_ID_SEC>'::uuid,      'secretariat',      'SECRETARIAT_OFFICER'::public.position_type,      'SECRETARIAT'::public.permission_profile_type,     FALSE),
    ('TEST-FIN',      '[TEST]', 'Finance Staff',   'test.finance@csc.local',     '<AUTH_ID_FIN>'::uuid,      'finance',          'FINANCE_STAFF'::public.position_type,            'FINANCE_STAFF'::public.permission_profile_type,   FALSE),
    ('TEST-AFFAIRS',  '[TEST]', 'Affairs Staff',   'test.affairs@csc.local',     '<AUTH_ID_AFFAIRS>'::uuid,  'internal-affairs', 'INTERNAL_AFFAIRS_OFFICER'::public.position_type, 'AFFAIRS_STAFF'::public.permission_profile_type,   FALSE)
),
inserted_users AS (
  INSERT INTO public.users (student_number, first_name, last_name, email, is_active, is_steward, must_change_password, supabase_auth_id, student_number_confirmed_at)
  SELECT student_number, first_name, last_name, email, TRUE, is_steward, FALSE, auth_id, NOW()
  FROM seed_roles
  RETURNING id, email, student_number
),
inserted_emails AS (
  INSERT INTO public.user_emails (user_id, email, kind)
  SELECT id, email, 'school' FROM inserted_users
)
INSERT INTO public.term_role_assignments (academic_term_id, user_id, committee_id, position, profile)
SELECT
  t.id,
  u.id,
  c.id,
  s.pos,
  s.prof
FROM seed_roles s
JOIN inserted_users u ON u.student_number = s.student_number
CROSS JOIN (SELECT id FROM public.academic_terms WHERE is_active = TRUE LIMIT 1) t
LEFT JOIN public.committees c ON c.slug = s.committee_slug;

COMMIT;
*/

-- DEACTIVATE AFTER TESTING (preserves audit trail / FK integrity)
-- Afterwards, also Ban or Delete each test.*@csc.local user in Supabase Auth.
/*
BEGIN;

UPDATE public.users
SET is_active = FALSE,
    is_steward = FALSE
WHERE student_number LIKE 'TEST-%';

COMMIT;
*/
