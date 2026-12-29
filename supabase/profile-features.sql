-- ============================================================================
-- Profile self-service
--
-- Lets signed-in customers update their own first_name / last_name from the
-- /profile page. Email, role and all other columns stay read-only for customers
-- (enforced with column-level UPDATE privileges + RLS).
--
-- Run this in the Supabase Dashboard -> SQL Editor, or apply it with:
--   node scripts/apply-supabase-setup.mjs supabase/profile-features.sql
-- (supabase/setup.sql already includes this for fresh installs.)
-- ============================================================================

alter table public.profiles enable row level security;

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

revoke update on table public.profiles from anon, authenticated;
grant update (first_name, last_name) on table public.profiles to authenticated;

-- Ask PostgREST to pick up the new policy and column privileges immediately.
notify pgrst, 'reload schema';
