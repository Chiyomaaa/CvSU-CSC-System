-- Extended Timeline: calendar_entries (school_event, holiday, exam, presentation)
-- and optional month/day-only user_birthdays. No holidays are hardcoded.

CREATE TYPE public.calendar_entry_type AS ENUM (
  'school_event',
  'holiday',
  'exam',
  'presentation'
);

CREATE TABLE public.calendar_entries (
  id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  academic_term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
  entry_type public.calendar_entry_type NOT NULL,
  title TEXT NOT NULL,
  notes TEXT,
  start_date DATE NOT NULL,
  end_date DATE,
  owner_user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_calendar_entry_owner CHECK (
    (entry_type IN ('school_event', 'holiday') AND owner_user_id IS NULL)
    OR (entry_type IN ('exam', 'presentation') AND owner_user_id IS NOT NULL)
  ),
  CONSTRAINT chk_calendar_entry_dates CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE TABLE public.user_birthdays (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  birth_month SMALLINT NOT NULL CHECK (birth_month BETWEEN 1 AND 12),
  birth_day SMALLINT NOT NULL CHECK (birth_day BETWEEN 1 AND 31),
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.calendar_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_birthdays ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.calendar_entries, public.user_birthdays FROM anon;

CREATE POLICY "calendar_entries_select" ON public.calendar_entries FOR SELECT TO authenticated
USING (
  entry_type IN ('school_event', 'holiday')
  OR owner_user_id = (SELECT public.current_app_user_id())
  OR (SELECT public.is_current_user_steward())
  OR (SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type, 'COMMITTEE_LEAD'::public.permission_profile_type], NULL))
);

CREATE POLICY "calendar_entries_admin_write" ON public.calendar_entries FOR ALL TO authenticated
USING (
  entry_type IN ('school_event', 'holiday')
  AND (
    (SELECT public.is_current_user_steward())
    OR (SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type], NULL))
  )
)
WITH CHECK (
  entry_type IN ('school_event', 'holiday')
  AND owner_user_id IS NULL
  AND (
    (SELECT public.is_current_user_steward())
    OR (SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type], NULL))
  )
);

CREATE POLICY "calendar_entries_self_write" ON public.calendar_entries FOR ALL TO authenticated
USING (
  entry_type IN ('exam', 'presentation')
  AND owner_user_id = (SELECT public.current_app_user_id())
)
WITH CHECK (
  entry_type IN ('exam', 'presentation')
  AND owner_user_id = (SELECT public.current_app_user_id())
);

CREATE POLICY "user_birthdays_select" ON public.user_birthdays FOR SELECT TO authenticated
USING (
  is_hidden = FALSE
  OR user_id = (SELECT public.current_app_user_id())
);

CREATE POLICY "user_birthdays_self_write" ON public.user_birthdays FOR ALL TO authenticated
USING (user_id = (SELECT public.current_app_user_id()))
WITH CHECK (user_id = (SELECT public.current_app_user_id()));
