# Computer Science Clique (CSC) Organization System

Internal operations engine for the Computer Science Clique (CSC) built with **Next.js 16 (App Router, TypeScript, Tailwind CSS 4)** and **Supabase (PostgreSQL, Auth, RLS)**.

## 1. Prerequisites & Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Environment variables**: Copy `.env.example` to `.env.local` and fill in your Supabase project values:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` (`http://localhost:3001` locally; `https://cv-su-csc-system.vercel.app` in production)
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only, never `NEXT_PUBLIC_`)
3. **Run database migrations & seed**:
   - In Supabase Studio SQL Editor (or via `supabase db push` / `psql`), run in order:
     1. `supabase/migrations/20261213175500_init.sql`
     2. `supabase/migrations/20261214075000_auth_user_emails.sql`
     3. `supabase/migrations/20261214092500_auth_rate_limits.sql`
     4. `supabase/migrations/20261214093500_link_verified_auth_user_rpc.sql`
     5. `supabase/migrations/20261214095500_must_change_password_and_admin_audit.sql`
     6. `supabase/migrations/20261214095800_login_failures.sql`
     7. `supabase/migrations/20261214100500_harden_users_update_and_audit.sql`
     8. `supabase/migrations/20261214101000_users_column_level_update.sql`
     9. `supabase/migrations/20261214174000_notifications.sql`
     10. `supabase/migrations/20261214175500_privacy_acknowledgements.sql`
     11. `supabase/migrations/20261214180500_org_settings_and_member_policies.sql`
     12. `supabase/seed.starter.sql` (6 committees + 2 example objectives)
4. **Configure Supabase Auth (Invite-Only)**:
   - **URL Configuration** (**Authentication → URL Configuration**):
     - **Site URL**: `https://cv-su-csc-system.vercel.app`
     - **Redirect URLs**:
       - `https://cv-su-csc-system.vercel.app/**`
       - `http://localhost:3001/**`
   - **Magic Link Email Template**: Must include `{{ .Token }}` so users receive the 6-digit OTP code.
   - Disable public signups in **Authentication → Providers → Email**.
   - **Password** and **6-digit Email OTP** are the two login methods (Google OAuth is hidden behind `NEXT_PUBLIC_ENABLE_GOOGLE=false` by default). Email OTP is optional until Custom SMTP is configured.
   - **How to create a user**:
     - Use the **Add Officer** page (`/admin/officers`, available to `EXEC_BOARD` and System Stewards), which creates the auth account with a temporary password, `public.users`, `public.user_emails`, and `public.term_role_assignments` in one step.
   - **How to reset a password**:
     - **Self-service (invite-only safe)**: Visit `/forgot-password`. Only active, provisioned emails in `user_emails` receive a reset link (requires `SUPABASE_SERVICE_ROLE_KEY` on the server and Custom SMTP). Add these **Redirect URLs** in **Supabase Studio → Authentication → URL Configuration**:
       - `http://localhost:3000/reset-password`
       - `https://<your-vercel-domain>/reset-password`
     - **Admin fallback**: An admin can always set a new password directly in **Supabase Studio → Authentication → Users**.
   - **Custom SMTP (Required before production OTP)**: Supabase's built-in email sender is strictly rate-limited and **not enough for production**. Configure custom SMTP in **Authentication → SMTP Settings** using a Gmail App Password:
     1. Enable **2-Step Verification** on the organization's Google/Gmail account.
     2. Create an **App Password** (Google Account → Security → App passwords).
     3. In Supabase **SMTP Settings**, enable Custom SMTP with:
        - **Host**: `smtp.gmail.com`
        - **Port**: `465` (SSL) or `587` (TLS)
        - **Username**: your Gmail address
        - **Password**: the 16-character App Password

## 2. Roles & Access Control

- **Single-org, term-scoped RBAC**: Roles are assigned per academic term in `term_role_assignments` (`EXEC_BOARD`, `COMMITTEE_LEAD`, `CREATIVE_STAFF`, `SECRETARIAT`, `FINANCE_STAFF`, `AFFAIRS_STAFF`) with specific `position` enums (`PRESIDENT`, `SECRETARY`, `TREASURER`, `AUDITOR`, etc.).
- **System Steward** (`users.is_steward = TRUE`): Global read-only visibility and term freeze administration.
- **RLS & State-Machine Triggers**: All tables have RLS enabled (`TO authenticated` only; `anon` has zero privileges).

## 3. Approval Workflows

- **Tasks**: `TODO` → `IN_PROGRESS` → `FOR_REVIEW` (requires `https://drive.google.com/` or `https://docs.google.com/` proof URL) → `VERIFIED` (Lead/Exec sign-off; assignee cannot verify their own task).
- **Deliverables**: `VERIFIED` requires 100% task readiness, a valid `final_artifact_url`, and `EXEC_BOARD` sign-off.
- **Running Papers**: `DRAFT` → `FOR_SEC_REVIEW` → `FOR_EXEC_SIGN` → `APPROVED` (submitter cannot approve their own paper; `NEEDS_REVISION` requires remarks).
- **Events**: `DRAFT` → `SCHEDULED` is blocked unless an `ACTIVITY_PROPOSAL` for that event is `APPROVED`.
- **Finance Ledger**: Separation of duties — recorder, `TREASURER` approver, and `AUDITOR` settler must be three distinct users.

## 4. Running SQL Tests

Run inside a transaction that rolls back cleanly:
```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/01_security_and_state_machine_tests.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/02_auth_tests.sql
```

## 5. Vercel Environment Variables

Set these in **Vercel Project Settings → Environment Variables** (Production & Preview):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL` (`https://cv-su-csc-system.vercel.app`)
- `SUPABASE_SERVICE_ROLE_KEY` (Server-only, required for Add Officer, Reset Temp Password, Rate Limiting, and Forgot Password)

## 6. Backups & Restore

> **Note**: The Supabase Free Tier has **no automatic daily backups** and **may pause after 7 days of inactivity**.

- A weekly GitHub Action (`.github/workflows/db-backup.yml`) runs `pg_dump`, encrypts the dump with AES-256-CBC, and stores it as a 30-day artifact.
- **Required GitHub Secrets**: `SUPABASE_DB_URL` and `BACKUP_ENCRYPTION_KEY`.
- **Restore**:
  ```bash
  openssl enc -d -aes-256-cbc -pbkdf2 -in csc_backup_YYYYMMDD_HHMMSS.dump.enc -out restore.dump -pass env:BACKUP_ENCRYPTION_KEY
  pg_restore --no-owner --no-acl -d "$SUPABASE_DB_URL" restore.dump
  ```

## Phase 1.6: UI system and responsiveness (partial)
- Responsive shell: phone/tablet drawer with backdrop, Escape to close, closes on navigation. Touch targets 44px on coarse pointers.
- Skip-to-content link, visible focus rings, reduced-motion support, print styles.
- `src/components/ui/`: `Skeleton`, `PageSkeleton`, `EmptyState`, `PageHeader`, `StatusChip`.
- `DataTable`: stacked labelled cards below `md`, table from `md` up.
- Smoke test: start app, then `PORT=3001 node tests/ui/responsive-smoke.mjs`. Screenshots go to `tests/ui/screenshots/`.
- Not yet: dark mode, Button/Input/Dialog components, form sticky bar, dashboard charts, Lighthouse, data-page tests with logged-in data.
