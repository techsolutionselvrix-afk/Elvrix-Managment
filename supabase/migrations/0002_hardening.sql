-- 0002: small hardening on top of the initial schema.

-- A profile photo must be a file the person uploaded into their own folder.
create or replace function public.update_my_profile(
  p_full_name text, p_contact_email text, p_phone text, p_avatar_path text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_use_app() then raise exception 'SITE_CLOSED'; end if;
  if coalesce(trim(p_full_name), '') = '' then raise exception 'NAME_REQUIRED'; end if;
  if p_avatar_path is not null and split_part(p_avatar_path, '/', 1) <> auth.uid()::text then
    raise exception 'INVALID_PHOTO';
  end if;
  update public.profiles set full_name = trim(p_full_name), contact_email = p_contact_email,
    phone = p_phone, avatar_path = p_avatar_path where id = auth.uid();
end $$;
revoke execute on function public.update_my_profile(text, text, text, text) from public, anon;
grant execute on function public.update_my_profile(text, text, text, text) to authenticated;

-- finalized_days is internal bookkeeping for run_clock(); say so explicitly.
comment on table public.finalized_days is
  'Internal: days already closed by run_clock(). No API access by design.';
