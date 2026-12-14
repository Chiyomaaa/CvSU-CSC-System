-- Phase 3: Governance Pages (Bulletins write, Grievances workflow, Cross-term Partners)

-- 1. Bulletins write policy (EXEC_BOARD and SECRETARIAT)
CREATE POLICY "bulletins_write" ON public.bulletins FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE academic_term_id = bulletins.academic_term_id
          AND user_id = (SELECT public.current_app_user_id())
          AND profile IN ('EXEC_BOARD', 'SECRETARIAT')
    )
)
WITH CHECK (
    author_user_id = (SELECT public.current_app_user_id())
    AND EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE academic_term_id = bulletins.academic_term_id
          AND user_id = (SELECT public.current_app_user_id())
          AND profile IN ('EXEC_BOARD', 'SECRETARIAT')
    )
);

-- 2. Grievances update policy + resolution_notes trigger
CREATE POLICY "grievances_review_update" ON public.grievances FOR UPDATE TO authenticated
USING (
    (SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type], NULL))
    OR (SELECT public.has_term_position(academic_term_id, ARRAY['INTERNAL_AFFAIRS_OFFICER'::public.position_type]))
);

CREATE OR REPLACE FUNCTION public.trg_grievances_close_guard()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status IN ('RESOLVED', 'DISMISSED') AND (NEW.resolution_notes IS NULL OR LENGTH(TRIM(NEW.resolution_notes)) = 0) THEN
        RAISE EXCEPTION 'resolution_notes are required to close a grievance.';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

DROP TRIGGER IF EXISTS trg_grievances_close ON public.grievances;
CREATE TRIGGER trg_grievances_close
BEFORE UPDATE ON public.grievances
FOR EACH ROW EXECUTE FUNCTION public.trg_grievances_close_guard();

-- 3. Cross-term Partners: make academic_term_id optional on partner_organizations & add partner_term_activity
ALTER TABLE public.partner_organizations
    ALTER COLUMN academic_term_id DROP NOT NULL;

CREATE TYPE public.partner_status AS ENUM ('prospect', 'active', 'past');

CREATE TABLE public.partner_term_activity (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    partner_id UUID NOT NULL REFERENCES public.partner_organizations(id) ON DELETE CASCADE,
    academic_term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
    status public.partner_status NOT NULL DEFAULT 'prospect',
    notes TEXT,
    event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
    agreement_doc_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (partner_id, academic_term_id)
);

ALTER TABLE public.partner_term_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.partner_term_activity FROM anon;

CREATE POLICY "partner_term_activity_select" ON public.partner_term_activity FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "partner_term_activity_write" ON public.partner_term_activity FOR ALL TO authenticated
USING (
    (SELECT public.is_current_user_steward())
    OR (SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type], NULL))
    OR (SELECT public.has_term_position(academic_term_id, ARRAY['EXTERNAL_AFFAIRS_OFFICER'::public.position_type]))
)
WITH CHECK (
    (SELECT public.is_current_user_steward())
    OR (SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type], NULL))
    OR (SELECT public.has_term_position(academic_term_id, ARRAY['EXTERNAL_AFFAIRS_OFFICER'::public.position_type]))
);

CREATE TRIGGER trg_audit_partner_term_activity
AFTER INSERT OR UPDATE OR DELETE ON public.partner_term_activity
FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();
