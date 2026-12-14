-- Phase 4: Report Snapshots & Public Verification RPC
CREATE TABLE public.report_snapshots (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
    report_type VARCHAR(50) NOT NULL,
    verification_code VARCHAR(16) NOT NULL UNIQUE,
    content_hash TEXT NOT NULL,
    generated_by_user_id UUID NOT NULL REFERENCES public.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.report_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.report_snapshots FROM anon;

CREATE POLICY "report_snapshots_select" ON public.report_snapshots FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "report_snapshots_insert" ON public.report_snapshots FOR INSERT TO authenticated
WITH CHECK (generated_by_user_id = (SELECT public.current_app_user_id()));

CREATE TRIGGER trg_audit_report_snapshots
AFTER INSERT OR UPDATE OR DELETE ON public.report_snapshots
FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();

CREATE OR REPLACE FUNCTION public.verify_report_code(p_code TEXT)
RETURNS TABLE (
    report_type VARCHAR(50),
    created_at TIMESTAMPTZ,
    content_hash TEXT
) AS $$
    SELECT rs.report_type, rs.created_at, rs.content_hash
    FROM public.report_snapshots rs
    WHERE rs.verification_code = UPPER(TRIM(p_code))
    LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '';

GRANT EXECUTE ON FUNCTION public.verify_report_code(TEXT) TO anon, authenticated;
