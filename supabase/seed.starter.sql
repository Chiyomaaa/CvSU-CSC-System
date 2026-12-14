-- Idempotent Starter Data (Safe to run on a fresh database)
-- Includes the 6 standing committees and 2 EXAMPLE objectives you can edit or delete.

BEGIN;

INSERT INTO public.academic_terms (id, name, short_code, start_date, end_date, is_active, is_frozen)
VALUES ('11111111-1111-1111-1111-111111112627', 'AY 2026-2027', 'AY2627', '2026-08-01', '2027-06-30', TRUE, FALSE)
ON CONFLICT (short_code) DO NOTHING;

INSERT INTO public.committees (id, name, slug, description)
VALUES
    ('22222222-2222-2222-2222-222222220001', 'Media & Event', 'media-event', 'Event blueprints, operational run sheets, photo/video coverage, and staging.'),
    ('22222222-2222-2222-2222-222222220002', 'Publicity', 'publicity', 'Campaign timelines, social media distribution, pubmat design, and copy.'),
    ('22222222-2222-2222-2222-222222220003', 'Secretariat', 'secretariat', 'Minutes, motions/resolutions, paper control registers, and attendance.'),
    ('22222222-2222-2222-2222-222222220004', 'Finance', 'finance', 'Sponsorship pipelines, membership dues, disbursements, and property custody.'),
    ('22222222-2222-2222-2222-222222220005', 'Internal Affairs', 'internal-affairs', 'Grievance registries, officer welfare monitoring, and constitution review.'),
    ('22222222-2222-2222-2222-222222220006', 'External Affairs', 'external-affairs', 'Partner organization directory, industry liaisons, and external proposals.')
ON CONFLICT (slug) DO NOTHING;

-- EXAMPLE OBJECTIVES (Delete or rename these once your term planning is finalized)
INSERT INTO public.term_objectives (id, academic_term_id, title, description)
SELECT
    '33333333-3333-3333-3333-333333330001',
    t.id,
    '[EXAMPLE] Institutionalize Technical Flagship Events',
    'Example objective: deliver major symposiums/hackathons with complete paper trails.'
FROM public.academic_terms t
WHERE t.is_active = TRUE
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.term_objectives (id, academic_term_id, title, description)
SELECT
    '33333333-3333-3333-3333-333333330002',
    t.id,
    '[EXAMPLE] Zero-Leakage Financial & Asset Governance',
    'Example objective: 100% receipt-backed disbursements and reconciled property logs.'
FROM public.academic_terms t
WHERE t.is_active = TRUE
ON CONFLICT (id) DO NOTHING;

COMMIT;
