-- Computer Science Clique (CSC) Organization System
-- Seed Data for AY 2026-2027 (Active) and AY 2025-2026 (Frozen)

INSERT INTO public.academic_terms (id, name, short_code, start_date, end_date, is_active, is_frozen)
VALUES
    ('11111111-1111-1111-1111-111111112627', 'AY 2026-2027', 'AY2627', '2026-08-01', '2027-06-30', TRUE, FALSE),
    ('11111111-1111-1111-1111-111111112526', 'AY 2025-2026', 'AY2526', '2025-08-01', '2026-06-30', FALSE, TRUE)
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

INSERT INTO public.org_assets (asset_tag, name, category, current_status)
VALUES
    ('CSC-AST-001', 'Epson EB-X06 Projector', 'AV Hardware', 'AVAILABLE'),
    ('CSC-AST-002', 'Sony Alpha A6400 Body + 18-105mm', 'Camera', 'AVAILABLE'),
    ('CSC-AST-003', 'Anker 20m HDMI Fiber Cable', 'Cables', 'AVAILABLE'),
    ('CSC-AST-004', 'Behringer Wireless Mic Set', 'Audio', 'NEEDS_REPAIR')
ON CONFLICT (asset_tag) DO NOTHING;
