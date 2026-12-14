-- Phase 2.5: Secretariat Completeness (GA roll call by member, meeting action items, write policies)

-- 1. Allow general-assembly roll call by member student_number as well as officer user_id
ALTER TABLE public.meeting_roll_call
    ALTER COLUMN user_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS student_number VARCHAR(30) REFERENCES public.members(student_number) ON DELETE RESTRICT;

ALTER TABLE public.meeting_roll_call
    ADD CONSTRAINT chk_roll_call_actor CHECK (user_id IS NOT NULL OR student_number IS NOT NULL);

CREATE UNIQUE INDEX IF NOT EXISTS idx_roll_call_member_unique
ON public.meeting_roll_call (meeting_minute_id, student_number)
WHERE student_number IS NOT NULL;

-- 2. Meeting action items table
CREATE TABLE public.meeting_action_items (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    meeting_minute_id UUID NOT NULL REFERENCES public.meeting_minutes(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    assigned_to_user_id UUID REFERENCES public.users(id),
    due_date DATE,
    linked_task_id UUID REFERENCES public.tasks(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.meeting_action_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.meeting_action_items FROM anon;

CREATE POLICY "meeting_action_items_select" ON public.meeting_action_items FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "meeting_action_items_write" ON public.meeting_action_items FOR ALL TO authenticated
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

CREATE TRIGGER trg_audit_meeting_action_items
AFTER INSERT OR UPDATE OR DELETE ON public.meeting_action_items
FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();

-- 3. Write policies for roll call, motions, votes, and templates
CREATE POLICY "meeting_roll_call_write" ON public.meeting_roll_call FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile IN ('EXEC_BOARD', 'SECRETARIAT')
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile IN ('EXEC_BOARD', 'SECRETARIAT')
    )
);

CREATE POLICY "meeting_motions_write" ON public.meeting_motions FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile IN ('EXEC_BOARD', 'SECRETARIAT')
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile IN ('EXEC_BOARD', 'SECRETARIAT')
    )
);

CREATE POLICY "motion_votes_write" ON public.motion_votes FOR ALL TO authenticated
USING (user_id = (SELECT public.current_app_user_id()))
WITH CHECK (user_id = (SELECT public.current_app_user_id()));

CREATE POLICY "org_templates_write" ON public.org_templates FOR ALL TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile IN ('EXEC_BOARD', 'SECRETARIAT')
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile IN ('EXEC_BOARD', 'SECRETARIAT')
    )
);
