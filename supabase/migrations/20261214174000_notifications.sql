-- Phase 1: In-app notifications table
CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    href VARCHAR(255),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_unread ON public.notifications (user_id, is_read, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notifications FROM anon;

CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT TO authenticated
USING (user_id = (SELECT public.current_app_user_id()));

CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE TO authenticated
USING (user_id = (SELECT public.current_app_user_id()))
WITH CHECK (user_id = (SELECT public.current_app_user_id()));

CREATE POLICY "notifications_insert_authenticated" ON public.notifications FOR INSERT TO authenticated
WITH CHECK (TRUE);

CREATE TRIGGER trg_audit_notifications
AFTER INSERT OR UPDATE OR DELETE ON public.notifications
FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();
