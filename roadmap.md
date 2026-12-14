# CSC Organization System: Feature Roadmap

You are extending the existing CSC Organization System (Next.js 16 App Router, TypeScript, Tailwind 4, Supabase with RLS, Vercel free tier, Supabase free plan). Read AGENTS.md and the installed Next docs before writing Next.js code. Follow every rule below in every phase.

## GLOBAL RULES
- Work phase by phase. After each phase STOP and report: files changed, migrations to run (in order), env vars to add, tests run with results, and anything unverified. Wait for me to say "continue".
- New migrations only; never edit applied migrations. Check every migration for DROP/DELETE/TRUNCATE and list any destructive statements in your report.
- Every new table: RLS enabled in the same migration, no privileges for anon, policies TO authenticated only, audit trigger attached, SQL tests added. Authenticated users get only the column and table privileges they need; sensitive writes go through server-only code (service-role client in modules marked server-only, never reachable from client code).
- Enforce state machines and permissions with triggers or server-side checks, not only UI. Separation of duties: nobody verifies, approves or signs their own work.
- When an action is blocked, tell the user why in plain language (for example "Only the committee lead or an Exec member can add tasks here"). Log the real database error server-side; show a generic but useful message in the UI. Never fail silently.
- Never log passwords, tokens or secrets. Keep public error messages generic.
- Don't weaken existing protections (column grants on public.users, audit hash chain, term-freeze triggers, rate limits, steward-only steward grants).
- Mobile-first responsive layouts, visible input text and focus rings, WCAG AA contrast, loading and empty states on every page.
- Stay within free-tier limits: no heavy dependencies, no background workers; use Vercel cron only if free-tier compatible, otherwise note it as optional.
- Update README.md and .env.example after each phase. Do not add service workers.

## PHASE 0: AUDIT (read-only)
Report, per page and route: real data or not, read-only or has create/edit/delete, who can access it, and whether it works on a phone. State specifically whether I can create an objective, a deliverable, a task and an event from the UI today. List which tables have no page. Report what /secretariat/minutes, /secretariat/papers and /secretariat/attendance can actually do. Change nothing.

## PHASE 1: DAILY-USE CORE
1. Create/edit/cancel flows in this order: term objective, then deliverable (pick objective and committee), then task (pick deliverable, committee, assignee from active officers, due date), then event. Wire them to the existing state-machine triggers. The UI shows only the transitions the user is allowed to make and explains why when one is blocked.
2. Starter data: an idempotent supabase/seed.starter.sql with the 6 committees and two example objectives, clearly marked as examples I can delete, so a fresh database is not empty.
3. Verify the INSERT policies and triggers: a committee lead can add tasks for their own committee, EXEC_BOARD can add tasks for any committee, nobody can create anything in a frozen or inactive term. Add SQL tests for each case.
4. Due dates everywhere: overdue and due-soon badges; a "Needs my attention" queue on the dashboard (tasks to review, papers to sign, ledger entries to approve, my overdue tasks) shown per role.
5. In-app notifications (notifications table, bell icon, mark read) for assignments, review requests, approvals and rejections. Optional email digest behind ENABLE_EMAIL_NOTIFICATIONS=false by default, using the project's SMTP; never email unprovisioned addresses.
6. Global search across tasks, papers and wiki pages the user may read.
7. Show how each dashboard percentage is calculated, and show "100% ready, awaiting Exec verification" instead of a bare 0%.

## PHASE 1.5: WEBSITE BASICS
8. Account page (/account): change own password (minimum 12 characters, clears must_change_password, signs out other sessions), view own role and linked emails (read-only), logout.
9. Custom 404, 403 ("no access") and error pages with a link back to the dashboard. Never reveal which resources exist.
10. Loading skeletons and empty states on every page.
11. Reusable table component with search, sort, filters and pagination, used on roster, ledger, papers, attendance and logs.
12. Form feedback: field-level validation messages, success and error toasts, and confirm dialogs for destructive or irreversible actions.
13. /help page: how to use the system, the approval workflow in plain language, and who to contact.
14. Idle session timeout (for example 30 minutes, longer when "Remember me" is checked) with a warning before logout.
15. robots.txt disallowing all, and noindex meta on all pages. Security headers in next.config.ts (X-Frame-Options, X-Content-Type-Options, Referrer-Policy, and a CSP compatible with Supabase). Document enabling Vercel deployment protection for previews.
16. Data privacy notice page and a first-login acknowledgement that is recorded (user, timestamp, version). The wording is a placeholder I will replace after the school's data privacy officer confirms it.
17. Favicon, page titles and branding consistency.

## PHASE 2: PEOPLE AND ATTENDANCE
18. Officer management on /admin/officers: deactivate and reactivate (is_active; keep history), change position and profile, and a visible role history. Only stewards may grant or remove steward status. All actions audited.
19. Roster CSV import for members: preview with row-level validation, duplicate detection by student_number, import only after confirmation, audited, and a downloadable error report. Members are roster entries without logins.
20. Dues tracking: record membership dues through finance_ledger (existing separation-of-duties rules apply), one payment per member per semester, with a paid/unpaid view per semester.
21. Event QR check-in: officers open a check-in screen showing a QR code that rotates every 60 seconds (HMAC-signed token). A member scans it and enters their student number; the server checks the token, that they are an active member, no duplicate check-in, and rate limits per IP and per student number. Writes happen server-side only. Members need no account.
22. Attendance records page with excuse letters linked to approved running papers (EXCUSE_LETTER type), attendance status updating automatically, and a computed member standing using thresholds stored in an org_settings table (editable by EXEC_BOARD and stewards, audited).

## PHASE 2.5: SECRETARIAT COMPLETENESS
23. Minutes workflow end to end: create meeting (type, date, location), agenda, roll call, motions with moved/seconded/votes, quorum computed from the roll call (not a manual flag), draft editing, signatures by PRESIDENT and SECRETARY, lock only after both signatures, immutable after lock, addenda after lock. Enforce in triggers, not only UI.
24. Fix general-assembly roll call: allow roll call by member (student_number) as well as by officer (user), with quorum computed against the right base for each meeting type. New migration, no edits to applied ones.
25. Meeting action items: a table linked to a minute with optional assignee and due date, and a "Create task from this action item" button that creates a task under a chosen deliverable and links back. Audited.
26. Running papers end to end: submit with template and Google Doc link, Secretariat review, Exec sign-off, NEEDS_REVISION with required remarks, signed PDF link, unique control number shown. The submitter cannot approve their own paper.
27. Templates page: list current org_templates by type and version, a "Use template" link that opens the Google Doc copy, and EXEC_BOARD and Secretariat can add new versions.
28. Records archive: search and filter papers and minutes by control number, type, date and committee; export to CSV.
29. Meeting calendar: upcoming and past meetings, with in-app notifications to invited officers.
30. SQL tests: a Secretariat-only user cannot read finance_ledger or grievances, cannot approve their own paper, and cannot edit locked minutes.

## PHASE 3: GOVERNANCE PAGES
31. Audit log viewer (EXEC_BOARD and stewards only) with filters, plus a "Verify integrity" button that walks the hash chain server-side and reports the first broken link, if any.
32. Bulletins page: pinned and dated announcements; EXEC_BOARD and Secretariat can post; everyone can read.
33. Grievances page, strictly confidential. Visible only to Internal Affairs leads, EXEC_BOARD and the submitter. Workflow OPEN, UNDER_REVIEW, then RESOLVED or DISMISSED, with resolution notes required to close. SQL tests proving other roles cannot read them.
34. Partners page (External Affairs; EXEC_BOARD and stewards edit; others read-only). Make partners persist across terms: remove term scoping from partner_organizations, add partner_term_activity (partner_id, academic_term_id, notes, optional event_id), a status (prospect, active, past), contact details and an agreement document link.

## PHASE 4: YEAR-END AND REPORTING
35. Term rollover wizard (stewards and EXEC_BOARD): create the next term; carry over committees, partners and members; optionally copy objectives as drafts; assign incoming officers; list unresolved tasks, open ledger entries, unlocked minutes and borrowed assets as a checklist; allow a logged steward override with a required reason; then freeze the old term. Frozen terms stay read-only everywhere.
36. Printable official reports (accomplishment summary, financial summary, attendance summary) as print-styled pages, each stamped with a verification code stored in a report_snapshots table (content hash, generated by, timestamp). A public /verify/[code] page shows only the report type, date and whether the hash matches, never any private data.

## PHASE 5: HARDENING AND QUALITY
37. Optional TOTP MFA (Supabase MFA), required for stewards and for finance and audit access: enrollment page, recovery instructions, and enforcement in server guards plus an aal2 check on finance write policies where feasible.
38. App-level tests: Vitest for server actions and guards, Playwright smoke tests for login, forced password change, Add Officer and permission denials. Add a "test" script to package.json.
39. GitHub Action CI: lint, typecheck, build and unit tests on every push. SQL tests run against a local Supabase if feasible; otherwise document how to run them.
40. Final README pass: roles matrix, every workflow, env vars for Vercel (Production and Preview), backups and restore drill, and a "security checklist before onboarding officers".

## DEFINITION OF DONE (every phase)
Lint, build and all tests pass; RLS is on for every table; the Supabase Security Advisor has no warnings; a low-privilege test officer cannot reach anything above their role.