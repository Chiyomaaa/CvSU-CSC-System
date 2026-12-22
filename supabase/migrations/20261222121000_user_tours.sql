-- Onboarding tutorial persistence
CREATE TABLE IF NOT EXISTS public.user_tours (
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    tour_id TEXT NOT NULL,
    completed_at TIMESTAMPTZ,
    skipped BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (user_id, tour_id)
);

ALTER TABLE public.user_tours ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_tours FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.user_tours TO authenticated;

CREATE POLICY "user_tours_select_own"
ON public.user_tours FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "user_tours_insert_own"
ON public.user_tours FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "user_tours_update_own"
ON public.user_tours FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());
