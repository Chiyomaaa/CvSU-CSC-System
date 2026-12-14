-- Phase 2: org_settings, members write policies, and event_attendance write policies

CREATE TABLE public.org_settings (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    key VARCHAR(100) NOT NULL UNIQUE,
    value_json JSONB NOT NULL,
    updated_by UUID REFERENCES public.users(id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.org_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.org_settings FROM anon;

CREATE POLICY "org_settings_select" ON public.org_settings FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "org_settings_admin_write" ON public.org_settings FOR ALL TO authenticated
USING (
    (SELECT public.is_current_user_steward())
    OR EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile = 'EXEC_BOARD'
    )
)
WITH CHECK (
    (SELECT public.is_current_user_steward())
    OR EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile = 'EXEC_BOARD'
    )
);

CREATE TRIGGER trg_audit_org_settings
AFTER INSERT OR UPDATE OR DELETE ON public.org_settings
FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();

INSERT INTO public.org_settings (key, value_json)
VALUES ('standing_thresholds', '{"good_standing_percent": 75}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Members import policy
CREATE POLICY "members_officer_insert" ON public.members FOR INSERT TO authenticated
WITH CHECK (
    (SELECT public.is_current_user_steward())
    OR EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile IN ('EXEC_BOARD', 'SECRETARIAT', 'FINANCE_STAFF')
    )
);

-- Event attendance write policies (for Secretariat & Exec Board)
CREATE POLICY "event_attendance_write" ON public.event_attendance FOR ALL TO authenticated
USING (
    (SELECT public.is_current_user_steward())
    OR EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile IN ('EXEC_BOARD', 'SECRETARIAT')
    )
)
WITH CHECK (
    (SELECT public.is_current_user_steward())
    OR EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile IN ('EXEC_BOARD', 'SECRETARIAT')
    )
);
