-- Validate task assignees belong to the task's committee or EXEC_BOARD for the deliverable's term
CREATE OR REPLACE FUNCTION public.trg_validate_task_assignee()
RETURNS TRIGGER AS $$
DECLARE
    v_term_id UUID;
    v_is_valid BOOLEAN;
BEGIN
    IF NEW.assigned_to_user_id IS NULL THEN
        RETURN NEW;
    END IF;

    -- On UPDATE, skip when assignee, committee, and deliverable are unchanged
    -- so existing historical tasks can still advance status without data changes.
    IF TG_OP = 'UPDATE'
       AND NEW.assigned_to_user_id IS NOT DISTINCT FROM OLD.assigned_to_user_id
       AND NEW.committee_id IS NOT DISTINCT FROM OLD.committee_id
       AND NEW.deliverable_id IS NOT DISTINCT FROM OLD.deliverable_id THEN
        RETURN NEW;
    END IF;

    SELECT o.academic_term_id INTO v_term_id
    FROM public.deliverables d
    JOIN public.term_objectives o ON o.id = d.objective_id
    WHERE d.id = NEW.deliverable_id;

    SELECT EXISTS (
        SELECT 1
        FROM public.term_role_assignments ra
        WHERE ra.academic_term_id = v_term_id
          AND ra.user_id = NEW.assigned_to_user_id
          AND (
              ra.committee_id = NEW.committee_id
              OR ra.profile = 'EXEC_BOARD'
          )
    ) INTO v_is_valid;

    IF NOT v_is_valid THEN
        RAISE EXCEPTION 'Invalid task assignee: user must be a member of the task''s committee or EXEC_BOARD for this term.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE ALL ON FUNCTION public.trg_validate_task_assignee() FROM anon;

DROP TRIGGER IF EXISTS trg_tasks_validate_assignee ON public.tasks;
CREATE TRIGGER trg_tasks_validate_assignee
BEFORE INSERT OR UPDATE ON public.tasks
FOR EACH ROW EXECUTE FUNCTION public.trg_validate_task_assignee();
