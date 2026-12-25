-- System Admin Setup & Demotion Script (Run manually in Supabase SQL Editor)
-- Replace all <PLACEHOLDER> values before running.

-- STEP A: Create the separate System Admin profile
-- First create the auth user in Supabase Dashboard -> Authentication -> Users
-- and copy its UUID into <NEW_ADMIN_AUTH_USER_ID>.
/*
BEGIN;

INSERT INTO public.users (
  student_number, first_name, last_name, email,
  is_active, is_steward, must_change_password, supabase_auth_id
)
VALUES (
  'SYSADMIN-001',
  'System',
  'Admin',
  '<ADMIN_EMAIL>',
  TRUE,
  TRUE,
  FALSE,
  '<NEW_ADMIN_AUTH_USER_ID>'
)
RETURNING id;

-- Replace <ADMIN_USER_ID> with the id returned above
INSERT INTO public.user_emails (user_id, email, kind)
VALUES ('<ADMIN_USER_ID>', '<ADMIN_EMAIL>', 'school');

INSERT INTO public.term_role_assignments (
  academic_term_id, user_id, committee_id, position, profile
)
SELECT
  t.id,
  '<ADMIN_USER_ID>',
  NULL,
  'SYSTEM_ADMIN'::public.position_type,
  'EXEC_BOARD'::public.permission_profile_type
FROM public.academic_terms t
WHERE t.is_active = TRUE;

COMMIT;
*/

-- STEP B: Demote your real account (ONLY run AFTER confirming System Admin login works)
/*
BEGIN;

UPDATE public.users
SET is_steward = FALSE
WHERE id = '<YOUR_USER_ID>';

UPDATE public.term_role_assignments ra
SET
  profile = 'CREATIVE_STAFF'::public.permission_profile_type,
  position = 'CAPTION_WRITER'::public.position_type,
  committee_id = (SELECT id FROM public.committees WHERE slug = 'publicity' LIMIT 1)
WHERE ra.user_id = '<YOUR_USER_ID>'
  AND ra.academic_term_id = (SELECT id FROM public.academic_terms WHERE is_active = TRUE LIMIT 1);

COMMIT;
*/
