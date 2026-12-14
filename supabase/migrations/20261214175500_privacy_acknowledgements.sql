-- Phase 1.5: Data Privacy Acknowledgement
CREATE TABLE public.privacy_acknowledgements (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    notice_version VARCHAR(20) NOT NULL DEFAULT 'v1.0',
    acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, notice_version)
);

ALTER TABLE public.privacy_acknowledgements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.privacy_acknowledgements FROM anon;

CREATE POLICY "privacy_ack_select_own" ON public.privacy_acknowledgements FOR SELECT TO authenticated
USING (user_id = (SELECT public.current_app_user_id()));

CREATE POLICY "privacy_ack_insert_own" ON public.privacy_acknowledgements FOR INSERT TO authenticated
WITH CHECK (user_id = (SELECT public.current_app_user_id()));

CREATE TRIGGER trg_audit_privacy_ack
AFTER INSERT OR UPDATE OR DELETE ON public.privacy_acknowledgements
FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();
