-- Computer Science Clique (CSC) Organization System
-- Migration 0001: Core Schema, Views, Triggers, and Row-Level Security (RLS)

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Academic Terms
CREATE TABLE academic_terms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) NOT NULL UNIQUE,
    short_code VARCHAR(10) NOT NULL UNIQUE,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    is_frozen BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_term_dates CHECK (end_date > start_date)
);

-- 2. Users (Single-org internal profile mapped to Supabase Auth)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    supabase_auth_id UUID UNIQUE,
    student_number VARCHAR(30) NOT NULL UNIQUE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    is_steward BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Committees
CREATE TABLE committees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    slug VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Term-Scoped Role Assignments (RBAC Mapping)
CREATE TYPE permission_profile_type AS ENUM (
    'EXEC_BOARD',
    'COMMITTEE_LEAD',
    'CREATIVE_STAFF',
    'SECRETARIAT',
    'FINANCE_STAFF',
    'AFFAIRS_STAFF',
    'STEWARD'
);

CREATE TABLE term_role_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES academic_terms(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    committee_id UUID REFERENCES committees(id) ON DELETE RESTRICT,
    position_title VARCHAR(100) NOT NULL,
    profile permission_profile_type NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (academic_term_id, user_id, position_title)
);

-- 5. Term Objectives
CREATE TABLE term_objectives (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES academic_terms(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Deliverables
CREATE TYPE deliverable_status AS ENUM ('DRAFT', 'IN_PROGRESS', 'FOR_VERIFICATION', 'VERIFIED');

CREATE TABLE deliverables (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    objective_id UUID NOT NULL REFERENCES term_objectives(id) ON DELETE RESTRICT,
    committee_id UUID NOT NULL REFERENCES committees(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    final_artifact_url TEXT,
    status deliverable_status NOT NULL DEFAULT 'DRAFT',
    verified_by_user_id UUID REFERENCES users(id),
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Atomic Tasks
CREATE TYPE task_status AS ENUM ('TODO', 'IN_PROGRESS', 'FOR_REVIEW', 'VERIFIED', 'CANCELLED');

CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    deliverable_id UUID NOT NULL REFERENCES deliverables(id) ON DELETE RESTRICT,
    committee_id UUID NOT NULL REFERENCES committees(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    assigned_to_user_id UUID REFERENCES users(id),
    proof_attachment_url TEXT,
    status task_status NOT NULL DEFAULT 'TODO',
    verified_by_user_id UUID REFERENCES users(id),
    verified_at TIMESTAMPTZ,
    due_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_proof_for_review CHECK (
        (status NOT IN ('FOR_REVIEW', 'VERIFIED')) OR 
        (proof_attachment_url IS NOT NULL AND LENGTH(TRIM(proof_attachment_url)) > 0)
    )
);

-- 8. Objective Progress View (Calculates completion bottom-up)
CREATE OR REPLACE VIEW v_objective_progress AS
SELECT 
    obj.id AS objective_id,
    obj.academic_term_id,
    obj.title,
    COUNT(d.id) AS total_deliverables,
    COUNT(d.id) FILTER (WHERE d.status = 'VERIFIED') AS verified_deliverables,
    CASE 
        WHEN COUNT(d.id) = 0 THEN 0.0
        ELSE ROUND(
            (COUNT(d.id) FILTER (WHERE d.status = 'VERIFIED')::NUMERIC / COUNT(d.id)::NUMERIC) * 100, 
            2
        )
    END AS completion_percentage
FROM term_objectives obj
LEFT JOIN deliverables d ON d.objective_id = obj.id
GROUP BY obj.id, obj.academic_term_id, obj.title;

-- 9. Meeting Minutes
CREATE TYPE meeting_type AS ENUM ('REGULAR', 'SPECIAL', 'EXECOM', 'GENERAL_ASSEMBLY');
CREATE TYPE minute_status AS ENUM ('DRAFT', 'LOCKED');

CREATE TABLE meeting_minutes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES academic_terms(id) ON DELETE RESTRICT,
    meeting_type meeting_type NOT NULL,
    session_title VARCHAR(255) NOT NULL,
    meeting_date TIMESTAMPTZ NOT NULL,
    location TEXT NOT NULL,
    quorum_achieved BOOLEAN NOT NULL DEFAULT FALSE,
    content_notes TEXT NOT NULL,
    status minute_status NOT NULL DEFAULT 'DRAFT',
    locked_by_user_id UUID REFERENCES users(id),
    locked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Minute Addendums
CREATE TABLE minute_addendums (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    meeting_minute_id UUID NOT NULL REFERENCES meeting_minutes(id) ON DELETE RESTRICT,
    author_user_id UUID NOT NULL REFERENCES users(id),
    note TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Running Papers
CREATE TYPE paper_type AS ENUM ('ACTIVITY_PROPOSAL', 'EXCUSE_LETTER', 'RESOLUTION', 'ACCOMPLISHMENT_REPORT');
CREATE TYPE paper_status AS ENUM ('DRAFT', 'FOR_SEC_REVIEW', 'FOR_EXEC_SIGN', 'APPROVED', 'NEEDS_REVISION');

CREATE TABLE running_papers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES academic_terms(id) ON DELETE RESTRICT,
    control_number VARCHAR(50) NOT NULL UNIQUE,
    paper_type paper_type NOT NULL,
    title VARCHAR(255) NOT NULL,
    google_doc_url TEXT NOT NULL,
    signed_pdf_url TEXT,
    status paper_status NOT NULL DEFAULT 'DRAFT',
    revision_remarks TEXT,
    submitted_by_user_id UUID NOT NULL REFERENCES users(id),
    event_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Events & Attendance Tracking
CREATE TYPE event_status AS ENUM ('DRAFT', 'SCHEDULED', 'CONCLUDED', 'CANCELLED');

CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES academic_terms(id) ON DELETE RESTRICT,
    title VARCHAR(255) NOT NULL,
    event_date TIMESTAMPTZ NOT NULL,
    location TEXT NOT NULL,
    status event_status NOT NULL DEFAULT 'DRAFT',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TYPE attendance_status AS ENUM ('PRESENT', 'LATE', 'EXCUSED', 'UNEXCUSED');

CREATE TABLE event_attendance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    student_number VARCHAR(30) NOT NULL,
    user_id UUID REFERENCES users(id),
    status attendance_status NOT NULL DEFAULT 'UNEXCUSED',
    linked_excuse_paper_id UUID REFERENCES running_papers(id),
    check_in_time TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (event_id, student_number),
    CONSTRAINT chk_excused_letter CHECK (
        (status != 'EXCUSED') OR (linked_excuse_paper_id IS NOT NULL)
    )
);

-- 13. Organization Templates Vault
CREATE TABLE org_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    template_type paper_type NOT NULL,
    google_doc_template_url TEXT NOT NULL,
    version VARCHAR(20) NOT NULL,
    is_current BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Finance Ledger
CREATE TYPE transaction_type AS ENUM ('MEMBERSHIP_DUE', 'SPONSORSHIP', 'DISBURSEMENT_EXPENSE');
CREATE TYPE transaction_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SETTLED');

CREATE TABLE finance_ledger (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    academic_term_id UUID NOT NULL REFERENCES academic_terms(id) ON DELETE RESTRICT,
    transaction_type transaction_type NOT NULL,
    description TEXT NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    receipt_url TEXT,
    status transaction_status NOT NULL DEFAULT 'PENDING',
    semester SMALLINT CHECK (semester IN (1, 2)),
    student_number VARCHAR(30),
    recorded_by_user_id UUID NOT NULL REFERENCES users(id),
    approved_by_user_id UUID REFERENCES users(id),
    audited_by_user_id UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_expense_receipt CHECK (
        (transaction_type != 'DISBURSEMENT_EXPENSE') OR 
        (receipt_url IS NOT NULL AND LENGTH(TRIM(receipt_url)) > 0)
    )
);

CREATE UNIQUE INDEX idx_unique_membership_dues 
ON finance_ledger (academic_term_id, semester, student_number) 
WHERE transaction_type = 'MEMBERSHIP_DUE';

-- 15. Property Registry & Custody
CREATE TYPE asset_status AS ENUM ('AVAILABLE', 'CHECKED_OUT', 'NEEDS_REPAIR', 'LOST');

CREATE TABLE org_assets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    asset_tag VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    current_status asset_status NOT NULL DEFAULT 'AVAILABLE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE asset_custody_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    asset_id UUID NOT NULL REFERENCES org_assets(id) ON DELETE RESTRICT,
    borrower_user_id UUID NOT NULL REFERENCES users(id),
    event_id UUID REFERENCES events(id),
    checked_out_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expected_return_at TIMESTAMPTZ NOT NULL,
    returned_at TIMESTAMPTZ,
    condition_out TEXT NOT NULL,
    condition_in TEXT,
    verified_by_user_id UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Immutable Audit Log
CREATE TABLE immutable_audit_log (
    id BIGSERIAL PRIMARY KEY,
    table_name VARCHAR(100) NOT NULL,
    record_id UUID NOT NULL,
    action VARCHAR(20) NOT NULL,
    performed_by_auth_id UUID,
    old_state JSONB,
    new_state JSONB,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION trg_block_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Audit records are immutable and cannot be updated or deleted.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_freeze
BEFORE UPDATE OR DELETE ON immutable_audit_log
FOR EACH ROW EXECUTE FUNCTION trg_block_audit_mutation();

-- RLS Helper Functions
CREATE OR REPLACE FUNCTION current_app_user_id()
RETURNS UUID AS $$
    SELECT id FROM users WHERE supabase_auth_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION is_term_writable(p_term_id UUID)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM academic_terms 
        WHERE id = p_term_id AND is_active = TRUE AND is_frozen = FALSE
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION has_term_profile(
    p_term_id UUID, 
    p_profiles permission_profile_type[], 
    p_committee_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM term_role_assignments
        WHERE academic_term_id = p_term_id
          AND user_id = current_app_user_id()
          AND profile = ANY(p_profiles)
          AND (p_committee_id IS NULL OR committee_id = p_committee_id OR profile = 'EXEC_BOARD')
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

ALTER TABLE deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE meeting_minutes ENABLE ROW LEVEL SECURITY;
ALTER TABLE running_papers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Deliverables: Read Access across Terms"
ON deliverables FOR SELECT USING (TRUE);

CREATE POLICY "Deliverables: Exec Board and Leads mutate deliverables"
ON deliverables FOR ALL
USING (
    is_term_writable((SELECT academic_term_id FROM term_objectives WHERE id = deliverables.objective_id))
    AND has_term_profile(
        (SELECT academic_term_id FROM term_objectives WHERE id = deliverables.objective_id),
        ARRAY['EXEC_BOARD'::permission_profile_type, 'COMMITTEE_LEAD'::permission_profile_type],
        deliverables.committee_id
    )
);

CREATE POLICY "Tasks: Universal Select"
ON tasks FOR SELECT USING (TRUE);

CREATE POLICY "Tasks: Insert/Update by Committee Members"
ON tasks FOR INSERT WITH CHECK (
    is_term_writable((
        SELECT obj.academic_term_id 
        FROM deliverables d 
        JOIN term_objectives obj ON obj.id = d.objective_id 
        WHERE d.id = tasks.deliverable_id
    ))
);

CREATE POLICY "Tasks: Committee verification rules"
ON tasks FOR UPDATE USING (
    is_term_writable((
        SELECT obj.academic_term_id 
        FROM deliverables d 
        JOIN term_objectives obj ON obj.id = d.objective_id 
        WHERE d.id = tasks.deliverable_id
    ))
    AND (
        assigned_to_user_id = current_app_user_id()
        OR has_term_profile(
            (SELECT obj.academic_term_id FROM deliverables d JOIN term_objectives obj ON obj.id = d.objective_id WHERE d.id = tasks.deliverable_id),
            ARRAY['EXEC_BOARD'::permission_profile_type, 'COMMITTEE_LEAD'::permission_profile_type],
            tasks.committee_id
        )
    )
);

CREATE POLICY "Finance: Scoped View"
ON finance_ledger FOR SELECT USING (
    has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::permission_profile_type, 'FINANCE_STAFF'::permission_profile_type])
    OR (SELECT is_steward FROM users WHERE id = current_app_user_id()) = TRUE
);

CREATE POLICY "Finance: Insert by Finance Staff and Exec"
ON finance_ledger FOR INSERT WITH CHECK (
    is_term_writable(academic_term_id)
    AND has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::permission_profile_type, 'FINANCE_STAFF'::permission_profile_type])
);

CREATE POLICY "Finance: Exec verification and settlement"
ON finance_ledger FOR UPDATE USING (
    is_term_writable(academic_term_id)
    AND has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::permission_profile_type])
);

CREATE POLICY "Minutes: Read Access"
ON meeting_minutes FOR SELECT USING (TRUE);

CREATE POLICY "Minutes: Secretariat & Exec drafting"
ON meeting_minutes FOR INSERT WITH CHECK (
    is_term_writable(academic_term_id)
    AND has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::permission_profile_type, 'SECRETARIAT'::permission_profile_type])
);

CREATE POLICY "Minutes: Locking and update access"
ON meeting_minutes FOR UPDATE USING (
    is_term_writable(academic_term_id)
    AND status = 'DRAFT'
    AND has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::permission_profile_type, 'SECRETARIAT'::permission_profile_type])
);

CREATE POLICY "Running Papers: Universal Read Access"
ON running_papers FOR SELECT USING (TRUE);

CREATE POLICY "Running Papers: Submission"
ON running_papers FOR INSERT WITH CHECK (
    is_term_writable(academic_term_id)
);

CREATE POLICY "Running Papers: Secretariat Review and Exec Approval"
ON running_papers FOR UPDATE USING (
    is_term_writable(academic_term_id)
    AND (
        submitted_by_user_id = current_app_user_id()
        OR has_term_profile(academic_term_id, ARRAY['EXEC_BOARD'::permission_profile_type, 'SECRETARIAT'::permission_profile_type])
    )
);
