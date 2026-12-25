-- Make public.users.student_number nullable (keep UNIQUE constraint; PostgreSQL allows multiple NULLs)
-- and record when the officer confirmed their student number.

ALTER TABLE public.users
    ALTER COLUMN student_number DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS student_number_confirmed_at TIMESTAMPTZ;

-- Normalize any empty strings to NULL if present (safe no-op if none exist)
UPDATE public.users
SET student_number = NULL
WHERE student_number IS NOT NULL AND BTRIM(student_number) = '';

-- Prevent empty/whitespace-only strings going forward
ALTER TABLE public.users
    DROP CONSTRAINT IF EXISTS chk_users_student_number_nonempty;

ALTER TABLE public.users
    ADD CONSTRAINT chk_users_student_number_nonempty
    CHECK (student_number IS NULL OR BTRIM(student_number) <> '');
