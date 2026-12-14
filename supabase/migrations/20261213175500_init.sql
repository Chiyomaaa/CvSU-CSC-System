-- Computer Science Clique (CSC) Organization System
-- Hardened Schema Migration

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA extensions;

-- Revoke all default public privileges from anon
REVOKE ALL ON SCHEMA public FROM anon;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;

-- ============================================================================
-- 1. ENUMS
-- ============================================================================
CREATE TYPE public.permission_profile_type AS ENUM (
    'EXEC_BOARD',
    'COMMITTEE_LEAD',
    'CREATIVE_STAFF',
    'SECRETARIAT',
    'FINANCE_STAFF',
    'AFFAIRS_STAFF'
);

CREATE TYPE public.position_type AS ENUM (
    'PRESIDENT',
    'VP_INTERNAL',
    'VP_EXTERNAL',
    'SECRETARY',
    'TREASURER',
    'AUDITOR',
    'EVENT_COORDINATOR',
    'EVENT_DESIGNER',
    'PHOTOGRAPHER',
    'VIDEOGRAPHER',
    'SOCIAL_MEDIA_MANAGER',
    'SCA_MANAGER',
    'LAYOUT_ARTIST',
    'CAPTION_WRITER',
    'SECRETARIAT_OFFICER',
    'FINANCE_STAFF',
    'SPONSORSHIP_OFFICER',
    'MEMBERSHIP_OFFICER',
    'PROPERTY_MANAGER',
    'INTERNAL_AFFAIRS_OFFICER',
    'EXTERNAL_AFFAIRS_OFFICER',
    'FACULTY_ADVISER'
);

CREATE TYPE public.deliverable_status AS ENUM ('DRAFT', 'IN_PROGRESS', 'FOR_VERIFICATION', 'VERIFIED', 'CANCELLED');
CREATE TYPE public.task_status AS ENUM ('TODO', 'IN_PROGRESS', 'FOR_REVIEW', 'VERIFIED', 'CANCELLED');
CREATE TYPE public.meeting_type AS ENUM ('REGULAR', 'SPECIAL', 'EXECOM', 'GENERAL_ASSEMBLY');
CREATE TYPE public.minute_status AS ENUM ('DRAFT', 'LOCKED');
CREATE TYPE public.motion_status AS ENUM ('CARRIED', 'DEFEATED', 'TABLED');
CREATE TYPE public.vote_choice AS ENUM ('FOR', 'AGAINST', 'ABSTAIN');
CREATE TYPE public.paper_type AS ENUM ('ACTIVITY_PROPOSAL', 'EXCUSE_LETTER', 'RESOLUTION', 'ACCOMPLISHMENT_REPORT');
CREATE TYPE public.paper_status AS ENUM ('DRAFT', 'FOR_SEC_REVIEW', 'FOR_EXEC_SIGN', 'APPROVED', 'NEEDS_REVISION');
CREATE TYPE public.event_status AS ENUM ('DRAFT', 'SCHEDULED', 'CONCLUDED', 'CANCELLED');
CREATE TYPE public.attendance_status AS ENUM ('PRESENT', 'LATE', 'EXCUSED', 'UNEXCUSED');
CREATE TYPE public.transaction_type AS ENUM ('MEMBERSHIP_DUE', 'SPONSORSHIP', 'DISBURSEMENT_EXPENSE');
CREATE TYPE public.transaction_status AS ENUM ('PENDING', 'PLEDGED', 'RECEIVED', 'APPROVED', 'REJECTED', 'SETTLED');
CREATE TYPE public.asset_status AS ENUM ('AVAILABLE', 'CHECKED_OUT', 'NEEDS_REPAIR', 'LOST');
CREATE TYPE public.grievance_status AS ENUM ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED');

-- ============================================================================
-- 2. CORE SYSTEM TABLES
-- ============================================================================
CREATE TABLE public.academic_terms (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    name VARCHAR(50) NOT NULL UNIQUE,
    short_code VARCHAR(10) NOT NULL UNIQUE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    is_frozen BOOLEAN NOT NULL DEFAULT FALSE,
    frozen_at TIMESTAMPTZ,
    frozen_by_user_id UUID,
    steward_override_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_term_dates CHECK (end_date > start_date)
);
CREATE UNIQUE INDEX idx_single_active_term ON public.academic_terms (is_active) WHERE is_active = TRUE;
ALTER TABLE public.academic_terms ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.users (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    supabase_auth_id UUID UNIQUE,
    student_number VARCHAR(30) NOT NULL UNIQUE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    is_steward BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.members (
    student_number VARCHAR(30) PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE,
    year_level SMALLINT CHECK (year_level BETWEEN 1 AND 5),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.committees (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    slug VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.committees ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.term_role_assignments (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    committee_id UUID REFERENCES public.committees(id) ON DELETE RESTRICT,
    position public.position_type NOT NULL,
    profile public.permission_profile_type NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (academic_term_id, user_id, position)
);
ALTER TABLE public.term_role_assignments ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. RLS HELPER FUNCTIONS (SECURITY DEFINER + search_path = '')
-- ============================================================================
CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS UUID AS $$
    SELECT id FROM public.users WHERE supabase_auth_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '';

CREATE OR REPLACE FUNCTION public.is_current_user_steward()
RETURNS BOOLEAN AS $$
    SELECT COALESCE(
        (SELECT is_steward FROM public.users WHERE supabase_auth_id = auth.uid() LIMIT 1),
        FALSE
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '';

CREATE OR REPLACE FUNCTION public.is_term_writable(p_term_id UUID)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.academic_terms
        WHERE id = p_term_id AND is_active = TRUE AND is_frozen = FALSE
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '';

CREATE OR REPLACE FUNCTION public.has_term_profile(
    p_term_id UUID,
    p_profiles public.permission_profile_type[],
    p_committee_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE academic_term_id = p_term_id
          AND user_id = public.current_app_user_id()
          AND profile = ANY(p_profiles)
          AND (p_committee_id IS NULL OR committee_id = p_committee_id OR profile = 'EXEC_BOARD')
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '';

CREATE OR REPLACE FUNCTION public.has_term_position(
    p_term_id UUID,
    p_positions public.position_type[]
)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE academic_term_id = p_term_id
          AND user_id = public.current_app_user_id()
          AND position = ANY(p_positions)
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '';

-- ============================================================================
-- 4. GOAL & EXECUTION ENGINE
-- ============================================================================
CREATE TABLE public.term_objectives (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.term_objectives ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.deliverables (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    objective_id UUID NOT NULL REFERENCES public.term_objectives(id) ON DELETE RESTRICT,
    committee_id UUID NOT NULL REFERENCES public.committees(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    final_artifact_url TEXT,
    status public.deliverable_status NOT NULL DEFAULT 'DRAFT',
    verified_by_user_id UUID REFERENCES public.users(id),
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.deliverables ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.tasks (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    deliverable_id UUID NOT NULL REFERENCES public.deliverables(id) ON DELETE RESTRICT,
    committee_id UUID NOT NULL REFERENCES public.committees(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    assigned_to_user_id UUID REFERENCES public.users(id),
    proof_attachment_url TEXT,
    status public.task_status NOT NULL DEFAULT 'TODO',
    verified_by_user_id UUID REFERENCES public.users(id),
    verified_at TIMESTAMPTZ,
    due_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

-- Progress Views (security_invoker = true, safe against division by zero)
CREATE OR REPLACE VIEW public.v_deliverable_readiness
WITH (security_invoker = true) AS
SELECT
    d.id AS deliverable_id,
    d.objective_id,
    d.committee_id,
    d.title,
    d.status,
    COUNT(t.id) FILTER (WHERE t.status != 'CANCELLED') AS total_active_tasks,
    COUNT(t.id) FILTER (WHERE t.status = 'VERIFIED') AS verified_tasks,
    CASE
        WHEN COUNT(t.id) FILTER (WHERE t.status != 'CANCELLED') = 0 THEN 0.00
        ELSE ROUND(
            (COUNT(t.id) FILTER (WHERE t.status = 'VERIFIED')::NUMERIC /
             COUNT(t.id) FILTER (WHERE t.status != 'CANCELLED')::NUMERIC) * 100,
            2
        )
    END AS readiness_percentage
FROM public.deliverables d
LEFT JOIN public.tasks t ON t.deliverable_id = d.id
GROUP BY d.id, d.objective_id, d.committee_id, d.title, d.status;

CREATE OR REPLACE VIEW public.v_objective_progress
WITH (security_invoker = true) AS
SELECT
    obj.id AS objective_id,
    obj.academic_term_id,
    obj.title,
    COUNT(d.id) FILTER (WHERE d.status != 'CANCELLED') AS total_deliverables,
    COUNT(d.id) FILTER (WHERE d.status = 'VERIFIED') AS verified_deliverables,
    CASE
        WHEN COUNT(d.id) FILTER (WHERE d.status != 'CANCELLED') = 0 THEN 0.00
        ELSE ROUND(
            (COUNT(d.id) FILTER (WHERE d.status = 'VERIFIED')::NUMERIC /
             COUNT(d.id) FILTER (WHERE d.status != 'CANCELLED')::NUMERIC) * 100,
            2
        )
    END AS completion_percentage
FROM public.term_objectives obj
LEFT JOIN public.deliverables d ON d.objective_id = obj.id
GROUP BY obj.id, obj.academic_term_id, obj.title;

-- ============================================================================
-- 5. SECRETARIAT, EVENTS & ATTENDANCE
-- ============================================================================
CREATE TABLE public.events (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    event_date TIMESTAMPTZ NOT NULL,
    location TEXT NOT NULL,
    status public.event_status NOT NULL DEFAULT 'DRAFT',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.paper_control_counters (
    academic_term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
    paper_type public.paper_type NOT NULL,
    last_seq INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (academic_term_id, paper_type)
);
ALTER TABLE public.paper_control_counters ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.running_papers (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
    control_number VARCHAR(50) NOT NULL UNIQUE,
    paper_type public.paper_type NOT NULL,
    title VARCHAR(255) NOT NULL,
    google_doc_url TEXT NOT NULL,
    signed_pdf_url TEXT,
    status public.paper_status NOT NULL DEFAULT 'DRAFT',
    revision_remarks TEXT,
    submitted_by_user_id UUID NOT NULL REFERENCES public.users(id),
    event_id UUID REFERENCES public.events(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.running_papers ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.meeting_minutes (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
    meeting_type public.meeting_type NOT NULL,
    session_title VARCHAR(255) NOT NULL,
    meeting_date TIMESTAMPTZ NOT NULL,
    location TEXT NOT NULL,
    quorum_achieved BOOLEAN NOT NULL DEFAULT FALSE,
    content_notes TEXT NOT NULL,
    status public.minute_status NOT NULL DEFAULT 'DRAFT',
    locked_by_user_id UUID REFERENCES public.users(id),
    locked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.meeting_minutes ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.meeting_roll_call (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    meeting_minute_id UUID NOT NULL REFERENCES public.meeting_minutes(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id),
    is_present BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (meeting_minute_id, user_id)
);
ALTER TABLE public.meeting_roll_call ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.meeting_motions (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    meeting_minute_id UUID NOT NULL REFERENCES public.meeting_minutes(id) ON DELETE CASCADE,
    motion_text TEXT NOT NULL,
    moved_by_user_id UUID NOT NULL REFERENCES public.users(id),
    seconded_by_user_id UUID NOT NULL REFERENCES public.users(id),
    status public.motion_status NOT NULL DEFAULT 'CARRIED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.meeting_motions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.motion_votes (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    motion_id UUID NOT NULL REFERENCES public.meeting_motions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id),
    vote public.vote_choice NOT NULL,
    UNIQUE (motion_id, user_id)
);
ALTER TABLE public.motion_votes ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.minute_signatures (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    meeting_minute_id UUID NOT NULL REFERENCES public.meeting_minutes(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id),
    position public.position_type NOT NULL CHECK (position IN ('PRESIDENT', 'SECRETARY')),
    signed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (meeting_minute_id, position)
);
ALTER TABLE public.minute_signatures ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.minute_addendums (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    meeting_minute_id UUID NOT NULL REFERENCES public.meeting_minutes(id) ON DELETE RESTRICT,
    author_user_id UUID NOT NULL REFERENCES public.users(id),
    note TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.minute_addendums ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.event_attendance (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    student_number VARCHAR(30) NOT NULL REFERENCES public.members(student_number) ON DELETE RESTRICT,
    user_id UUID REFERENCES public.users(id),
    status public.attendance_status NOT NULL DEFAULT 'UNEXCUSED',
    linked_excuse_paper_id UUID REFERENCES public.running_papers(id),
    check_in_time TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (event_id, student_number),
    CONSTRAINT chk_excused_letter CHECK (
        (status != 'EXCUSED') OR (linked_excuse_paper_id IS NOT NULL)
    )
);
ALTER TABLE public.event_attendance ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.org_templates (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    template_type public.paper_type NOT NULL,
    google_doc_template_url TEXT NOT NULL,
    version VARCHAR(20) NOT NULL,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.org_templates ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 6. FINANCE, PROPERTY & EXTRA SPEC TABLES
-- ============================================================================
CREATE TABLE public.finance_ledger (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
    transaction_type public.transaction_type NOT NULL,
    description TEXT NOT NULL,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    receipt_url TEXT,
    status public.transaction_status NOT NULL DEFAULT 'PENDING',
    semester SMALLINT CHECK (semester IN (1, 2)),
    student_number VARCHAR(30) REFERENCES public.members(student_number) ON DELETE RESTRICT,
    reverses_entry_id UUID REFERENCES public.finance_ledger(id) ON DELETE RESTRICT,
    recorded_by_user_id UUID NOT NULL REFERENCES public.users(id),
    approved_by_user_id UUID REFERENCES public.users(id),
    audited_by_user_id UUID REFERENCES public.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_expense_receipt CHECK (
        (transaction_type != 'DISBURSEMENT_EXPENSE') OR
        (receipt_url IS NOT NULL AND LENGTH(TRIM(receipt_url)) > 0)
    )
);
CREATE UNIQUE INDEX idx_unique_membership_dues
ON public.finance_ledger (academic_term_id, semester, student_number)
WHERE transaction_type = 'MEMBERSHIP_DUE' AND status != 'REJECTED';
ALTER TABLE public.finance_ledger ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.org_assets (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    asset_tag VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    current_status public.asset_status NOT NULL DEFAULT 'AVAILABLE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.org_assets ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.asset_custody_logs (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    asset_id UUID NOT NULL REFERENCES public.org_assets(id) ON DELETE RESTRICT,
    borrower_user_id UUID NOT NULL REFERENCES public.users(id),
    event_id UUID REFERENCES public.events(id),
    checked_out_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expected_return_at TIMESTAMPTZ NOT NULL,
    returned_at TIMESTAMPTZ,
    condition_out TEXT NOT NULL,
    condition_in TEXT,
    verified_by_user_id UUID REFERENCES public.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.asset_custody_logs ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bulletins (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    author_user_id UUID NOT NULL REFERENCES public.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.bulletins ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.grievances (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
    submitted_by_user_id UUID NOT NULL REFERENCES public.users(id),
    subject VARCHAR(255) NOT NULL,
    details TEXT NOT NULL,
    status public.grievance_status NOT NULL DEFAULT 'OPEN',
    resolution_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.grievances ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.partner_organizations (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
    name VARCHAR(255) NOT NULL,
    contact_person VARCHAR(255),
    contact_email VARCHAR(255),
    partnership_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.partner_organizations ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.wiki_pages (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    slug VARCHAR(100) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    content_markdown TEXT NOT NULL,
    google_drive_url TEXT,
    updated_by_user_id UUID REFERENCES public.users(id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.wiki_pages ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 7. IMMUTABLE AUDIT LOG WITH HASH CHAIN
-- ============================================================================
CREATE TABLE public.immutable_audit_log (
    id BIGSERIAL PRIMARY KEY,
    table_name VARCHAR(100) NOT NULL,
    record_id UUID NOT NULL,
    action VARCHAR(20) NOT NULL,
    performed_by_user_id UUID,
    old_state JSONB,
    new_state JSONB,
    prev_hash TEXT NOT NULL,
    row_hash TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.immutable_audit_log ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.trg_block_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Audit records are immutable and cannot be updated, deleted, or truncated.';
END;
$$ LANGUAGE plpgsql SET search_path = '';

CREATE TRIGGER trg_audit_freeze_row
BEFORE UPDATE OR DELETE ON public.immutable_audit_log
FOR EACH ROW EXECUTE FUNCTION public.trg_block_audit_mutation();

CREATE TRIGGER trg_audit_freeze_truncate
BEFORE TRUNCATE ON public.immutable_audit_log
FOR EACH STATEMENT EXECUTE FUNCTION public.trg_block_audit_mutation();

CREATE OR REPLACE FUNCTION public.trg_write_audit_log()
RETURNS TRIGGER AS $$
DECLARE
    v_prev_hash TEXT;
    v_record_id UUID;
    v_old JSONB;
    v_new JSONB;
    v_actor UUID;
    v_payload TEXT;
    v_row_hash TEXT;
BEGIN
    v_actor := public.current_app_user_id();
    IF TG_OP = 'DELETE' THEN
        v_record_id := OLD.id;
        v_old := to_jsonb(OLD);
        v_new := NULL;
    ELSIF TG_OP = 'INSERT' THEN
        v_record_id := NEW.id;
        v_old := NULL;
        v_new := to_jsonb(NEW);
    ELSE
        v_record_id := NEW.id;
        v_old := to_jsonb(OLD);
        v_new := to_jsonb(NEW);
    END IF;

    SELECT COALESCE(row_hash, 'GENESIS') INTO v_prev_hash
    FROM public.immutable_audit_log
    ORDER BY id DESC
    LIMIT 1;

    IF v_prev_hash IS NULL THEN
        v_prev_hash := 'GENESIS';
    END IF;

    v_payload := v_prev_hash || '|' || TG_TABLE_NAME || '|' || v_record_id::TEXT || '|' || TG_OP || '|' || COALESCE(v_new::TEXT, v_old::TEXT);
    v_row_hash := encode(extensions.digest(v_payload, 'sha256'), 'hex');

    INSERT INTO public.immutable_audit_log (
        table_name, record_id, action, performed_by_user_id, old_state, new_state, prev_hash, row_hash
    ) VALUES (
        TG_TABLE_NAME, v_record_id, TG_OP, v_actor, v_old, v_new, v_prev_hash, v_row_hash
    );

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- ============================================================================
-- 8. STATE-MACHINE & INTEGRITY TRIGGERS
-- ============================================================================
-- Term freeze immutability
CREATE OR REPLACE FUNCTION public.trg_protect_frozen_term()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.is_frozen = TRUE AND NEW.is_frozen = FALSE THEN
        RAISE EXCEPTION 'Frozen academic terms cannot be unfrozen.';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = '';

CREATE TRIGGER trg_academic_terms_freeze_lock
BEFORE UPDATE ON public.academic_terms
FOR EACH ROW EXECUTE FUNCTION public.trg_protect_frozen_term();

-- Generic writable-term defense-in-depth trigger
CREATE OR REPLACE FUNCTION public.trg_require_writable_term()
RETURNS TRIGGER AS $$
DECLARE
    v_term_id UUID;
    v_row JSONB;
BEGIN
    v_row := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;

    IF v_row ? 'academic_term_id' THEN
        v_term_id := (v_row->>'academic_term_id')::UUID;
    ELSIF TG_TABLE_NAME = 'deliverables' THEN
        SELECT academic_term_id INTO v_term_id FROM public.term_objectives WHERE id = (v_row->>'objective_id')::UUID;
    ELSIF TG_TABLE_NAME = 'tasks' THEN
        SELECT o.academic_term_id INTO v_term_id
        FROM public.deliverables d
        JOIN public.term_objectives o ON o.id = d.objective_id
        WHERE d.id = (v_row->>'deliverable_id')::UUID;
    ELSIF TG_TABLE_NAME IN ('event_attendance', 'asset_custody_logs') THEN
        IF (v_row->>'event_id') IS NOT NULL THEN
            SELECT academic_term_id INTO v_term_id FROM public.events WHERE id = (v_row->>'event_id')::UUID;
        ELSE
            SELECT id INTO v_term_id FROM public.academic_terms WHERE is_active = TRUE LIMIT 1;
        END IF;
    ELSIF TG_TABLE_NAME = 'minute_addendums' THEN
        SELECT academic_term_id INTO v_term_id FROM public.meeting_minutes WHERE id = (v_row->>'meeting_minute_id')::UUID;
    END IF;

    IF v_term_id IS NOT NULL AND NOT public.is_term_writable(v_term_id) THEN
        RAISE EXCEPTION 'Academic term % is frozen or inactive. Modifications are blocked.', v_term_id;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- Tasks state machine
CREATE OR REPLACE FUNCTION public.trg_tasks_state_machine()
RETURNS TRIGGER AS $$
DECLARE
    v_actor UUID := public.current_app_user_id();
    v_term_id UUID;
    v_is_lead_or_exec BOOLEAN;
BEGIN
    SELECT o.academic_term_id INTO v_term_id
    FROM public.deliverables d
    JOIN public.term_objectives o ON o.id = d.objective_id
    WHERE d.id = NEW.deliverable_id;

    IF NEW.status IN ('FOR_REVIEW', 'VERIFIED') THEN
        IF NEW.proof_attachment_url IS NULL OR NEW.proof_attachment_url !~ '^https://(drive|docs)\.google\.com/' THEN
            RAISE EXCEPTION 'Task requires a valid https://drive.google.com/ or https://docs.google.com/ proof URL.';
        END IF;
    END IF;

    IF TG_OP = 'UPDATE' AND NEW.status != OLD.status THEN
        IF NEW.status = 'VERIFIED' THEN
            IF NEW.assigned_to_user_id = v_actor THEN
                RAISE EXCEPTION 'Assignee cannot verify their own task.';
            END IF;
            v_is_lead_or_exec := public.has_term_profile(
                v_term_id,
                ARRAY['EXEC_BOARD'::public.permission_profile_type, 'COMMITTEE_LEAD'::public.permission_profile_type],
                NEW.committee_id
            );
            IF NOT v_is_lead_or_exec THEN
                RAISE EXCEPTION 'Only a Committee Lead or Exec Board member can verify tasks.';
            END IF;
            NEW.verified_by_user_id := v_actor;
            NEW.verified_at := NOW();
        ELSIF NEW.status IN ('IN_PROGRESS', 'FOR_REVIEW') THEN
            IF OLD.status = 'VERIFIED' THEN
                RAISE EXCEPTION 'Verified tasks cannot revert to %.', NEW.status;
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

CREATE TRIGGER trg_tasks_sm
BEFORE INSERT OR UPDATE ON public.tasks
FOR EACH ROW EXECUTE FUNCTION public.trg_tasks_state_machine();

-- Deliverables state machine
CREATE OR REPLACE FUNCTION public.trg_deliverables_state_machine()
RETURNS TRIGGER AS $$
DECLARE
    v_actor UUID := public.current_app_user_id();
    v_term_id UUID;
    v_total_active INTEGER;
    v_verified INTEGER;
BEGIN
    SELECT academic_term_id INTO v_term_id FROM public.term_objectives WHERE id = NEW.objective_id;

    IF TG_OP = 'UPDATE' AND NEW.status = 'VERIFIED' AND OLD.status != 'VERIFIED' THEN
        IF NOT public.has_term_profile(v_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type], NULL) THEN
            RAISE EXCEPTION 'Only EXEC_BOARD can verify deliverables.';
        END IF;
        IF NEW.final_artifact_url IS NULL OR NEW.final_artifact_url !~ '^https://(drive|docs)\.google\.com/' THEN
            RAISE EXCEPTION 'Deliverable verification requires a valid Google Drive/Docs final_artifact_url.';
        END IF;
        SELECT
            COUNT(*) FILTER (WHERE status != 'CANCELLED'),
            COUNT(*) FILTER (WHERE status = 'VERIFIED')
        INTO v_total_active, v_verified
        FROM public.tasks
        WHERE deliverable_id = NEW.id;

        IF v_total_active = 0 OR v_verified < v_total_active THEN
            RAISE EXCEPTION 'Deliverable readiness must be 100%% (all non-cancelled tasks VERIFIED) before verification.';
        END IF;

        NEW.verified_by_user_id := v_actor;
        NEW.verified_at := NOW();
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

CREATE TRIGGER trg_deliverables_sm
BEFORE INSERT OR UPDATE ON public.deliverables
FOR EACH ROW EXECUTE FUNCTION public.trg_deliverables_state_machine();

-- Atomic control number generator
CREATE OR REPLACE FUNCTION public.generate_paper_control_number(
    p_term_id UUID,
    p_paper_type public.paper_type
)
RETURNS VARCHAR AS $$
DECLARE
    v_short_code VARCHAR(10);
    v_type_code VARCHAR(10);
    v_seq INTEGER;
BEGIN
    SELECT short_code INTO v_short_code FROM public.academic_terms WHERE id = p_term_id;
    IF v_short_code IS NULL THEN
        RAISE EXCEPTION 'Invalid academic_term_id.';
    END IF;

    v_type_code := CASE p_paper_type
        WHEN 'ACTIVITY_PROPOSAL' THEN 'PROP'
        WHEN 'EXCUSE_LETTER' THEN 'EXC'
        WHEN 'RESOLUTION' THEN 'RES'
        WHEN 'ACCOMPLISHMENT_REPORT' THEN 'ACC'
    END;

    INSERT INTO public.paper_control_counters (academic_term_id, paper_type, last_seq)
    VALUES (p_term_id, p_paper_type, 1)
    ON CONFLICT (academic_term_id, paper_type)
    DO UPDATE SET last_seq = public.paper_control_counters.last_seq + 1
    RETURNING last_seq INTO v_seq;

    RETURN 'CSC-' || v_short_code || '-' || v_type_code || '-' || LPAD(v_seq::TEXT, 3, '0');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- Running papers state machine
CREATE OR REPLACE FUNCTION public.trg_running_papers_state_machine()
RETURNS TRIGGER AS $$
DECLARE
    v_actor UUID := public.current_app_user_id();
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.control_number IS NULL OR LENGTH(TRIM(NEW.control_number)) = 0 THEN
            NEW.control_number := public.generate_paper_control_number(NEW.academic_term_id, NEW.paper_type);
        END IF;
        RETURN NEW;
    END IF;

    IF NEW.status != OLD.status THEN
        IF NEW.status = 'NEEDS_REVISION' AND (NEW.revision_remarks IS NULL OR LENGTH(TRIM(NEW.revision_remarks)) = 0) THEN
            RAISE EXCEPTION 'NEEDS_REVISION requires revision_remarks.';
        END IF;

        IF OLD.status = 'DRAFT' AND NEW.status = 'FOR_SEC_REVIEW' THEN
            IF v_actor != OLD.submitted_by_user_id THEN
                RAISE EXCEPTION 'Only submitter can submit DRAFT for review.';
            END IF;
        ELSIF OLD.status = 'NEEDS_REVISION' AND NEW.status = 'FOR_SEC_REVIEW' THEN
            IF v_actor != OLD.submitted_by_user_id THEN
                RAISE EXCEPTION 'Only submitter can resubmit after revision.';
            END IF;
        ELSIF OLD.status = 'FOR_SEC_REVIEW' AND NEW.status IN ('FOR_EXEC_SIGN', 'NEEDS_REVISION') THEN
            IF NOT public.has_term_profile(NEW.academic_term_id, ARRAY['SECRETARIAT'::public.permission_profile_type, 'EXEC_BOARD'::public.permission_profile_type], NULL) THEN
                RAISE EXCEPTION 'Only Secretariat or Exec Board can review FOR_SEC_REVIEW papers.';
            END IF;
        ELSIF OLD.status = 'FOR_EXEC_SIGN' AND NEW.status IN ('APPROVED', 'NEEDS_REVISION') THEN
            IF v_actor = OLD.submitted_by_user_id THEN
                RAISE EXCEPTION 'Submitter cannot approve their own paper.';
            END IF;
            IF NOT public.has_term_profile(NEW.academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type], NULL) THEN
                RAISE EXCEPTION 'Only EXEC_BOARD can approve papers.';
            END IF;
        ELSE
            RAISE EXCEPTION 'Invalid running_papers status transition: % -> %', OLD.status, NEW.status;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

CREATE TRIGGER trg_running_papers_sm
BEFORE INSERT OR UPDATE ON public.running_papers
FOR EACH ROW EXECUTE FUNCTION public.trg_running_papers_state_machine();

-- Events dependency gate
CREATE OR REPLACE FUNCTION public.trg_events_dependency_gate()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.status = 'DRAFT' AND NEW.status = 'SCHEDULED' THEN
        IF NOT EXISTS (
            SELECT 1 FROM public.running_papers
            WHERE event_id = NEW.id
              AND paper_type = 'ACTIVITY_PROPOSAL'
              AND status = 'APPROVED'
        ) THEN
            RAISE EXCEPTION 'Event cannot transition to SCHEDULED without an APPROVED ACTIVITY_PROPOSAL.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

CREATE TRIGGER trg_events_gate
BEFORE UPDATE ON public.events
FOR EACH ROW EXECUTE FUNCTION public.trg_events_dependency_gate();

-- Finance ledger state machine & separation of duties
CREATE OR REPLACE FUNCTION public.trg_finance_state_machine()
RETURNS TRIGGER AS $$
DECLARE
    v_actor UUID := public.current_app_user_id();
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.status IN ('APPROVED', 'SETTLED') AND (NEW.amount != OLD.amount OR NEW.transaction_type != OLD.transaction_type) THEN
            RAISE EXCEPTION 'Amount and transaction_type cannot be edited after APPROVED or SETTLED. Use a reversing entry.';
        END IF;

        IF NEW.status != OLD.status THEN
            IF NEW.status = 'APPROVED' THEN
                IF NOT public.has_term_position(NEW.academic_term_id, ARRAY['TREASURER'::public.position_type]) THEN
                    RAISE EXCEPTION 'Only TREASURER can approve finance entries.';
                END IF;
                IF v_actor = OLD.recorded_by_user_id THEN
                    RAISE EXCEPTION 'Separation of duties: recorder cannot approve their own entry.';
                END IF;
                NEW.approved_by_user_id := v_actor;
            ELSIF NEW.status = 'SETTLED' THEN
                IF NEW.transaction_type = 'SPONSORSHIP' AND OLD.status != 'RECEIVED' AND (NEW.receipt_url IS NULL OR LENGTH(TRIM(NEW.receipt_url)) = 0) THEN
                    RAISE EXCEPTION 'Sponsorships must be RECEIVED with a receipt_url before SETTLED.';
                END IF;
                IF NOT public.has_term_position(NEW.academic_term_id, ARRAY['AUDITOR'::public.position_type]) THEN
                    RAISE EXCEPTION 'Only AUDITOR can settle finance entries.';
                END IF;
                IF v_actor = OLD.recorded_by_user_id OR v_actor = OLD.approved_by_user_id THEN
                    RAISE EXCEPTION 'Separation of duties: auditor must be different from recorder and approver.';
                END IF;
                IF NEW.approved_by_user_id IS NULL THEN
                    RAISE EXCEPTION 'Entry must be APPROVED by Treasurer before SETTLED by Auditor.';
                END IF;
                NEW.audited_by_user_id := v_actor;
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

CREATE TRIGGER trg_finance_sm
BEFORE UPDATE ON public.finance_ledger
FOR EACH ROW EXECUTE FUNCTION public.trg_finance_state_machine();

-- Meeting minutes quorum computation & locking
CREATE OR REPLACE FUNCTION public.trg_recompute_quorum()
RETURNS TRIGGER AS $$
DECLARE
    v_minute_id UUID;
    v_total INTEGER;
    v_present INTEGER;
BEGIN
    v_minute_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.meeting_minute_id ELSE NEW.meeting_minute_id END;
    SELECT COUNT(*), COUNT(*) FILTER (WHERE is_present = TRUE)
    INTO v_total, v_present
    FROM public.meeting_roll_call
    WHERE meeting_minute_id = v_minute_id;

    UPDATE public.meeting_minutes
    SET quorum_achieved = (v_total > 0 AND v_present > (v_total / 2.0))
    WHERE id = v_minute_id AND status = 'DRAFT';

    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

CREATE TRIGGER trg_roll_call_quorum
AFTER INSERT OR UPDATE OR DELETE ON public.meeting_roll_call
FOR EACH ROW EXECUTE FUNCTION public.trg_recompute_quorum();

CREATE OR REPLACE FUNCTION public.trg_minutes_lock_guard()
RETURNS TRIGGER AS $$
DECLARE
    v_has_pres BOOLEAN;
    v_has_sec BOOLEAN;
BEGIN
    IF OLD.status = 'LOCKED' THEN
        RAISE EXCEPTION 'Locked meeting minutes are immutable. Use minute_addendums.';
    END IF;
    IF NEW.status = 'LOCKED' AND OLD.status = 'DRAFT' THEN
        SELECT EXISTS (SELECT 1 FROM public.minute_signatures WHERE meeting_minute_id = NEW.id AND position = 'PRESIDENT') INTO v_has_pres;
        SELECT EXISTS (SELECT 1 FROM public.minute_signatures WHERE meeting_minute_id = NEW.id AND position = 'SECRETARY') INTO v_has_sec;
        IF NOT (v_has_pres AND v_has_sec) THEN
            RAISE EXCEPTION 'Locking minutes requires signatures from both PRESIDENT and SECRETARY.';
        END IF;
        NEW.locked_by_user_id := public.current_app_user_id();
        NEW.locked_at := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

CREATE TRIGGER trg_minutes_lock
BEFORE UPDATE ON public.meeting_minutes
FOR EACH ROW EXECUTE FUNCTION public.trg_minutes_lock_guard();

-- Year-end freeze function
CREATE OR REPLACE FUNCTION public.freeze_term(
    p_term_id UUID,
    p_steward_override_reason TEXT DEFAULT NULL
)
RETURNS VOID AS $$
DECLARE
    v_open_tasks INTEGER;
    v_checked_out INTEGER;
    v_pending_fin INTEGER;
    v_unlocked_min INTEGER;
BEGIN
    IF NOT public.is_current_user_steward() THEN
        RAISE EXCEPTION 'Only a System Steward can freeze an academic term.';
    END IF;

    IF p_steward_override_reason IS NULL OR LENGTH(TRIM(p_steward_override_reason)) = 0 THEN
        SELECT COUNT(*) INTO v_open_tasks
        FROM public.tasks t
        JOIN public.deliverables d ON d.id = t.deliverable_id
        JOIN public.term_objectives o ON o.id = d.objective_id
        WHERE o.academic_term_id = p_term_id AND t.status NOT IN ('VERIFIED', 'CANCELLED');
        IF v_open_tasks > 0 THEN
            RAISE EXCEPTION 'Cannot freeze term: % open task(s) remain.', v_open_tasks;
        END IF;

        SELECT COUNT(*) INTO v_checked_out FROM public.org_assets WHERE current_status = 'CHECKED_OUT';
        IF v_checked_out > 0 THEN
            RAISE EXCEPTION 'Cannot freeze term: % asset(s) still CHECKED_OUT.', v_checked_out;
        END IF;

        SELECT COUNT(*) INTO v_pending_fin
        FROM public.finance_ledger
        WHERE academic_term_id = p_term_id AND status IN ('PENDING', 'PLEDGED', 'RECEIVED', 'APPROVED');
        IF v_pending_fin > 0 THEN
            RAISE EXCEPTION 'Cannot freeze term: % unsettled finance entry/entries remain.', v_pending_fin;
        END IF;

        SELECT COUNT(*) INTO v_unlocked_min
        FROM public.meeting_minutes
        WHERE academic_term_id = p_term_id AND status != 'LOCKED';
        IF v_unlocked_min > 0 THEN
            RAISE EXCEPTION 'Cannot freeze term: % unlocked meeting minute(s) remain.', v_unlocked_min;
        END IF;
    END IF;

    UPDATE public.academic_terms
    SET is_frozen = TRUE,
        is_active = FALSE,
        frozen_at = NOW(),
        frozen_by_user_id = public.current_app_user_id(),
        steward_override_reason = p_steward_override_reason
    WHERE id = p_term_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- Attach writable-term triggers
CREATE TRIGGER trg_writable_term_objectives BEFORE INSERT OR UPDATE OR DELETE ON public.term_objectives FOR EACH ROW EXECUTE FUNCTION public.trg_require_writable_term();
CREATE TRIGGER trg_writable_deliverables BEFORE INSERT OR UPDATE OR DELETE ON public.deliverables FOR EACH ROW EXECUTE FUNCTION public.trg_require_writable_term();
CREATE TRIGGER trg_writable_tasks BEFORE INSERT OR UPDATE OR DELETE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.trg_require_writable_term();
CREATE TRIGGER trg_writable_events BEFORE INSERT OR UPDATE OR DELETE ON public.events FOR EACH ROW EXECUTE FUNCTION public.trg_require_writable_term();
CREATE TRIGGER trg_writable_running_papers BEFORE INSERT OR UPDATE OR DELETE ON public.running_papers FOR EACH ROW EXECUTE FUNCTION public.trg_require_writable_term();
CREATE TRIGGER trg_writable_meeting_minutes BEFORE INSERT OR UPDATE OR DELETE ON public.meeting_minutes FOR EACH ROW EXECUTE FUNCTION public.trg_require_writable_term();
CREATE TRIGGER trg_writable_minute_addendums BEFORE INSERT OR UPDATE OR DELETE ON public.minute_addendums FOR EACH ROW EXECUTE FUNCTION public.trg_require_writable_term();
CREATE TRIGGER trg_writable_event_attendance BEFORE INSERT OR UPDATE OR DELETE ON public.event_attendance FOR EACH ROW EXECUTE FUNCTION public.trg_require_writable_term();
CREATE TRIGGER trg_writable_finance_ledger BEFORE INSERT OR UPDATE OR DELETE ON public.finance_ledger FOR EACH ROW EXECUTE FUNCTION public.trg_require_writable_term();
CREATE TRIGGER trg_writable_asset_custody BEFORE INSERT OR UPDATE OR DELETE ON public.asset_custody_logs FOR EACH ROW EXECUTE FUNCTION public.trg_require_writable_term();
CREATE TRIGGER trg_writable_bulletins BEFORE INSERT OR UPDATE OR DELETE ON public.bulletins FOR EACH ROW EXECUTE FUNCTION public.trg_require_writable_term();
CREATE TRIGGER trg_writable_grievances BEFORE INSERT OR UPDATE OR DELETE ON public.grievances FOR EACH ROW EXECUTE FUNCTION public.trg_require_writable_term();
CREATE TRIGGER trg_writable_partners BEFORE INSERT OR UPDATE OR DELETE ON public.partner_organizations FOR EACH ROW EXECUTE FUNCTION public.trg_require_writable_term();

-- Attach audit triggers to governed tables
CREATE TRIGGER trg_audit_deliverables AFTER INSERT OR UPDATE OR DELETE ON public.deliverables FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();
CREATE TRIGGER trg_audit_tasks AFTER INSERT OR UPDATE OR DELETE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();
CREATE TRIGGER trg_audit_events AFTER INSERT OR UPDATE OR DELETE ON public.events FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();
CREATE TRIGGER trg_audit_running_papers AFTER INSERT OR UPDATE OR DELETE ON public.running_papers FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();
CREATE TRIGGER trg_audit_meeting_minutes AFTER INSERT OR UPDATE OR DELETE ON public.meeting_minutes FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();
CREATE TRIGGER trg_audit_minute_addendums AFTER INSERT OR UPDATE OR DELETE ON public.minute_addendums FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();
CREATE TRIGGER trg_audit_finance_ledger AFTER INSERT OR UPDATE OR DELETE ON public.finance_ledger FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();
CREATE TRIGGER trg_audit_asset_custody AFTER INSERT OR UPDATE OR DELETE ON public.asset_custody_logs FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();
CREATE TRIGGER trg_audit_academic_terms AFTER INSERT OR UPDATE OR DELETE ON public.academic_terms FOR EACH ROW EXECUTE FUNCTION public.trg_write_audit_log();

-- ============================================================================
-- 9. ROW-LEVEL SECURITY POLICIES (TO authenticated ONLY)
-- ============================================================================
CREATE POLICY "academic_terms_select" ON public.academic_terms FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "academic_terms_steward_write" ON public.academic_terms FOR ALL TO authenticated USING ((SELECT public.is_current_user_steward())) WITH CHECK ((SELECT public.is_current_user_steward()));

CREATE POLICY "users_select" ON public.users FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "members_select" ON public.members FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "committees_select" ON public.committees FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "term_role_assignments_select" ON public.term_role_assignments FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "term_objectives_select" ON public.term_objectives FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "term_objectives_exec_write" ON public.term_objectives FOR ALL TO authenticated
USING ((SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type], NULL)))
WITH CHECK ((SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type], NULL)));

CREATE POLICY "deliverables_select" ON public.deliverables FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "deliverables_write" ON public.deliverables FOR ALL TO authenticated
USING ((SELECT public.has_term_profile((SELECT academic_term_id FROM public.term_objectives WHERE id = deliverables.objective_id), ARRAY['EXEC_BOARD'::public.permission_profile_type, 'COMMITTEE_LEAD'::public.permission_profile_type], deliverables.committee_id)))
WITH CHECK ((SELECT public.has_term_profile((SELECT academic_term_id FROM public.term_objectives WHERE id = deliverables.objective_id), ARRAY['EXEC_BOARD'::public.permission_profile_type, 'COMMITTEE_LEAD'::public.permission_profile_type], deliverables.committee_id)));

CREATE POLICY "tasks_select" ON public.tasks FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "tasks_insert" ON public.tasks FOR INSERT TO authenticated
WITH CHECK ((SELECT public.has_term_profile((SELECT o.academic_term_id FROM public.deliverables d JOIN public.term_objectives o ON o.id = d.objective_id WHERE d.id = tasks.deliverable_id), ARRAY['EXEC_BOARD'::public.permission_profile_type, 'COMMITTEE_LEAD'::public.permission_profile_type, 'CREATIVE_STAFF'::public.permission_profile_type, 'SECRETARIAT'::public.permission_profile_type, 'FINANCE_STAFF'::public.permission_profile_type, 'AFFAIRS_STAFF'::public.permission_profile_type], tasks.committee_id)));
CREATE POLICY "tasks_update" ON public.tasks FOR UPDATE TO authenticated
USING (
    assigned_to_user_id = (SELECT public.current_app_user_id())
    OR (SELECT public.has_term_profile((SELECT o.academic_term_id FROM public.deliverables d JOIN public.term_objectives o ON o.id = d.objective_id WHERE d.id = tasks.deliverable_id), ARRAY['EXEC_BOARD'::public.permission_profile_type, 'COMMITTEE_LEAD'::public.permission_profile_type], tasks.committee_id))
);

CREATE POLICY "events_select" ON public.events FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "events_write" ON public.events FOR ALL TO authenticated
USING ((SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type, 'COMMITTEE_LEAD'::public.permission_profile_type], NULL)))
WITH CHECK ((SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type, 'COMMITTEE_LEAD'::public.permission_profile_type], NULL)));

CREATE POLICY "running_papers_select" ON public.running_papers FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "running_papers_insert" ON public.running_papers FOR INSERT TO authenticated WITH CHECK (submitted_by_user_id = (SELECT public.current_app_user_id()));
CREATE POLICY "running_papers_update" ON public.running_papers FOR UPDATE TO authenticated
USING (
    submitted_by_user_id = (SELECT public.current_app_user_id())
    OR (SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type, 'SECRETARIAT'::public.permission_profile_type], NULL))
);

CREATE POLICY "meeting_minutes_select" ON public.meeting_minutes FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "meeting_minutes_write" ON public.meeting_minutes FOR ALL TO authenticated
USING ((SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type, 'SECRETARIAT'::public.permission_profile_type], NULL)))
WITH CHECK ((SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type, 'SECRETARIAT'::public.permission_profile_type], NULL)));

CREATE POLICY "minute_signatures_select" ON public.minute_signatures FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "minute_signatures_insert" ON public.minute_signatures FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT public.current_app_user_id()));

CREATE POLICY "minute_addendums_select" ON public.minute_addendums FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "minute_addendums_insert" ON public.minute_addendums FOR INSERT TO authenticated WITH CHECK (author_user_id = (SELECT public.current_app_user_id()));

CREATE POLICY "meeting_roll_call_select" ON public.meeting_roll_call FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "meeting_motions_select" ON public.meeting_motions FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "motion_votes_select" ON public.motion_votes FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "event_attendance_select" ON public.event_attendance FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "org_templates_select" ON public.org_templates FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "finance_select" ON public.finance_ledger FOR SELECT TO authenticated
USING (
    (SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type, 'FINANCE_STAFF'::public.permission_profile_type], NULL))
    OR (SELECT public.is_current_user_steward())
);
CREATE POLICY "finance_insert" ON public.finance_ledger FOR INSERT TO authenticated
WITH CHECK (
    recorded_by_user_id = (SELECT public.current_app_user_id())
    AND (SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type, 'FINANCE_STAFF'::public.permission_profile_type], NULL))
);
CREATE POLICY "finance_update" ON public.finance_ledger FOR UPDATE TO authenticated
USING ((SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type], NULL)));

CREATE POLICY "org_assets_select" ON public.org_assets FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "asset_custody_select" ON public.asset_custody_logs FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "bulletins_select" ON public.bulletins FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "grievances_confidential_select" ON public.grievances FOR SELECT TO authenticated
USING (
    submitted_by_user_id = (SELECT public.current_app_user_id())
    OR (SELECT public.has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::public.permission_profile_type], NULL))
    OR (SELECT public.has_term_position(academic_term_id, ARRAY['INTERNAL_AFFAIRS_OFFICER'::public.position_type]))
);
CREATE POLICY "grievances_insert" ON public.grievances FOR INSERT TO authenticated WITH CHECK (submitted_by_user_id = (SELECT public.current_app_user_id()));

CREATE POLICY "partner_organizations_select" ON public.partner_organizations FOR SELECT TO authenticated USING (TRUE);
CREATE POLICY "wiki_pages_select" ON public.wiki_pages FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "audit_log_select" ON public.immutable_audit_log FOR SELECT TO authenticated
USING (
    (SELECT public.is_current_user_steward())
    OR EXISTS (
        SELECT 1 FROM public.term_role_assignments
        WHERE user_id = (SELECT public.current_app_user_id())
          AND profile = 'EXEC_BOARD'
    )
);

-- ============================================================================
-- 10. REVOKE ALL FROM ANON (After all tables/views/functions are created)
-- ============================================================================
REVOKE ALL ON SCHEMA public FROM anon;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;
