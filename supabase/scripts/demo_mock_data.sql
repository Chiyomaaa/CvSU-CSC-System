-- MOCK DATA FOR PRESENTATION ONLY
-- Run in Supabase SQL Editor. Includes a cleanup block at the bottom.
-- Note: Events with status SCHEDULED require an APPROVED Activity Proposal trigger check
-- in some setups; here we insert as DRAFT/CONCLUDED and avoid failing on triggers.

BEGIN;

-- 1. Events
INSERT INTO public.events (academic_term_id, title, event_date, location, status)
SELECT t.id, v.title, v.event_date::timestamptz, v.location, v.status::public.event_status
FROM (VALUES
  ('[DEMO] General Assembly',      '2027-01-15 13:00:00+08', 'AVR (sample)',            'DRAFT'),
  ('[DEMO] Intro to Git Workshop', '2027-01-29 09:00:00+08', 'Computer Lab (sample)',   'DRAFT'),
  ('[DEMO] CS Week',               '2027-02-22 08:00:00+08', 'Campus Grounds (sample)', 'DRAFT'),
  ('[DEMO] Year-End Planning',     '2026-12-11 15:00:00+08', 'Room 1 (sample)',         'CONCLUDED')
) AS v(title, event_date, location, status)
CROSS JOIN (SELECT id FROM public.academic_terms WHERE is_active = TRUE LIMIT 1) t;

-- 2. Demo Objective & Deliverables (required parent rows for tasks)
INSERT INTO public.term_objectives (academic_term_id, title, description)
SELECT t.id, '[DEMO] Presentation Showcase Objective', 'Temporary objective for presentation mock tasks.'
FROM public.academic_terms t
WHERE t.is_active = TRUE
  AND NOT EXISTS (
    SELECT 1 FROM public.term_objectives
    WHERE academic_term_id = t.id AND title = '[DEMO] Presentation Showcase Objective'
  );

INSERT INTO public.deliverables (objective_id, committee_id, title, description, status)
SELECT o.id, c.id, '[DEMO] ' || c.name || ' Deliverables', 'Mock deliverable container for presentation.', 'IN_PROGRESS'
FROM public.term_objectives o
JOIN public.committees c ON TRUE
WHERE o.title = '[DEMO] Presentation Showcase Objective'
  AND NOT EXISTS (
    SELECT 1 FROM public.deliverables d
    WHERE d.objective_id = o.id AND d.committee_id = c.id
  );

-- 3. Tasks (left unassigned so they don't pollute real officers' queues or fail assignee triggers)
INSERT INTO public.tasks (deliverable_id, committee_id, title, description, due_date, status, proof_attachment_url)
SELECT
  d.id,
  c.id,
  v.title,
  'Mock task for presentation (' || v.assignee_position || ').',
  v.due_date::date,
  v.status::public.task_status,
  CASE WHEN v.status = 'VERIFIED' THEN 'https://drive.google.com/file/d/demo-proof/view' ELSE NULL END
FROM (VALUES
  ('[DEMO] Finalize GA program',        'media-event',      'Event Coordinator',   '2027-01-06', 'IN_PROGRESS'),
  ('[DEMO] Design GA poster',           'publicity',        'Layout Artist',       '2027-01-04', 'VERIFIED'),
  ('[DEMO] Write GA caption',           'publicity',        'Caption Writer',      '2027-01-05', 'IN_PROGRESS'),
  ('[DEMO] Schedule social posts',      'publicity',        'Social Media Manager','2027-01-08', 'TODO'),
  ('[DEMO] Prepare photo coverage plan','media-event',      'Photographer',        '2027-01-11', 'TODO'),
  ('[DEMO] Draft GA minutes template',  'secretariat',      'Member',              '2027-01-10', 'VERIFIED'),
  ('[DEMO] Send sponsor letters',       'finance',          'Sponsorship Officer', '2027-01-18', 'IN_PROGRESS'),
  ('[DEMO] Inventory equipment',        'finance',          'Property Manager',    '2027-01-12', 'TODO'),
  ('[DEMO] Invite workshop speaker',    'external-affairs', 'Member',              '2027-01-13', 'VERIFIED'),
  ('[DEMO] Collect member feedback',    'internal-affairs', 'Member',              '2027-01-22', 'TODO')
) AS v(title, committee_slug, assignee_position, due_date, status)
JOIN public.committees c ON c.slug = v.committee_slug
JOIN public.term_objectives o ON o.title = '[DEMO] Presentation Showcase Objective'
JOIN public.deliverables d ON d.objective_id = o.id AND d.committee_id = c.id;

-- 4. Bulletins (attributed to the first active steward/user)
INSERT INTO public.bulletins (academic_term_id, author_user_id, title, body, is_pinned)
SELECT
  t.id,
  u.id,
  v.title,
  v.body,
  v.is_pinned
FROM (VALUES
  ('[DEMO] GA on January 15', 'All officers, please arrive by 12:30 PM for setup.', TRUE),
  ('[DEMO] Task updates',     'Update your task status every Friday.',              FALSE),
  ('[DEMO] Git Workshop',     'Bring a laptop if you have one.',                    FALSE)
) AS v(title, body, is_pinned)
CROSS JOIN (SELECT id FROM public.academic_terms WHERE is_active = TRUE LIMIT 1) t
CROSS JOIN (SELECT id FROM public.users WHERE is_active = TRUE ORDER BY is_steward DESC, created_at ASC LIMIT 1) u;

-- 5. Partners (optional per event; partner_term_activity skipped since table may not exist yet)
INSERT INTO public.partner_organizations (academic_term_id, name, contact_person, partnership_notes)
SELECT t.id, v.name, v.contact_person, v.notes
FROM (VALUES
  ('[DEMO] Sample Tech Hub', 'Demo Contact', 'Type: Sponsor | Status: in_discussion | Mock data for presentation'),
  ('[DEMO] Demo Print Shop', 'Demo Contact', 'Type: Printing | Status: confirmed | Mock data for presentation')
) AS v(name, contact_person, notes)
CROSS JOIN (SELECT id FROM public.academic_terms WHERE is_active = TRUE LIMIT 1) t;

COMMIT;

-- ============================================================================
-- CLEANUP AFTER PRESENTATION (uncomment and run to remove all [DEMO] data)
-- ============================================================================
/*
BEGIN;
DELETE FROM public.tasks WHERE title LIKE '[DEMO] %';
DELETE FROM public.deliverables WHERE title LIKE '[DEMO] %';
DELETE FROM public.term_objectives WHERE title = '[DEMO] Presentation Showcase Objective';
DELETE FROM public.events WHERE title LIKE '[DEMO] %';
DELETE FROM public.bulletins WHERE title LIKE '[DEMO] %';
DELETE FROM public.partner_organizations WHERE name LIKE '[DEMO] %';
COMMIT;
*/
