-- 0003: a temporary password opens nothing until it is replaced.
-- The screens already asked for a new password first; now the database insists.

-- Active, and the founder or within site hours: enough to see your own profile.
create function public.can_sign_in() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p cross join public.settings s
    where p.id = auth.uid() and p.is_active
      and (p.role = 'founder'
           or (public.ist_time() >= s.site_open and public.ist_time() < s.site_close))
  ) $$;
revoke execute on function public.can_sign_in() from public, anon;
grant execute on function public.can_sign_in() to authenticated;

-- Every other rule and function builds on this one.
create or replace function public.can_use_app() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.can_sign_in() and exists (
    select 1 from public.profiles
    where id = auth.uid() and (role = 'founder' or not must_change_password)
  ) $$;

-- The new-password screen still needs the person's own profile.
create policy read_self on public.profiles for select to authenticated
  using (id = (select auth.uid()) and (select public.can_sign_in()));

-- Anyone could call this without changing their password. The API now clears the
-- flag with its secret key, only after Supabase Auth accepts the new password.
revoke execute on function public.password_changed() from public, anon, authenticated;
