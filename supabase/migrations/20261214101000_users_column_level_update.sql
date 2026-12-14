-- Column-level privilege restriction on public.users:
-- authenticated users may ONLY update must_change_password (enforced alongside trg_users_self_update_guard)
REVOKE UPDATE ON public.users FROM authenticated;
GRANT UPDATE (must_change_password) ON public.users TO authenticated;
