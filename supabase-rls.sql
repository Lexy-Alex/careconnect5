-- CareConnect step 3: table security (RLS)
-- Run in Supabase > SQL Editor AFTER the first two SQL files. Safe to re-run.
-- Emergency undo is at the very bottom of this file.

-- 0. Columns the new code relies on
alter table public.caregivers add column if not exists qualifications text,
                              add column if not exists rating numeric,
                              add column if not exists photo_url text;
alter table public.bookings   add column if not exists parent_name text,
                              add column if not exists caregiver_name text;

update public.bookings b set parent_name = p.full_name
  from public.profiles p where p.id = b.parent_id and b.parent_name is null;
update public.bookings b set caregiver_name = c.full_name
  from public.caregivers c where c.id = b.caregiver_id and b.caregiver_name is null;

-- 1. Helper checks (run with elevated rights so policies don't loop on themselves)
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() $$;

create or replace function public.is_approved_parent() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and role = 'Parent / Guardian' and parent_status = 'approved') $$;

create or replace function public.is_unlocked() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_approved_parent() $$;

create or replace function public.my_caregiver_id() returns text
language sql stable security definer set search_path = public as $$
  select id::text from public.caregivers where profile_id = auth.uid() limit 1 $$;

create or replace function public.caregiver_is_approved(cid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.caregivers where id::text = cid and status = 'approved') $$;

-- 2. New accounts: the database creates the profile (works even before email confirmation)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text;
begin
  r := new.raw_user_meta_data->>'role';
  if r is null or r not in ('Parent / Guardian', 'Caregiver') then r := 'Parent / Guardian'; end if;
  insert into public.profiles (id, full_name, email, phone, role, parent_status)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), new.email,
          new.raw_user_meta_data->>'phone', r, 'unpaid')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Bookings: store both names on the booking, and lock fields users must not edit
create or replace function public.bookings_fill_names() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.parent_name    := (select full_name from public.profiles   where id = new.parent_id);
  new.caregiver_name := (select full_name from public.caregivers where id = new.caregiver_id);
  return new;
end $$;

drop trigger if exists bookings_fill_names on public.bookings;
create trigger bookings_fill_names before insert on public.bookings
  for each row execute function public.bookings_fill_names();

create or replace function public.bookings_protect() returns trigger
language plpgsql as $$
begin
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    new.parent_id := old.parent_id;
    new.caregiver_id := old.caregiver_id;
    new.parent_name := old.parent_name;
    new.caregiver_name := old.caregiver_name;
    new.payment_received_at := old.payment_received_at;
    new.caregiver_paid_at := old.caregiver_paid_at;
  end if;
  return new;
end $$;

drop trigger if exists bookings_protect on public.bookings;
create trigger bookings_protect before update on public.bookings
  for each row execute function public.bookings_protect();

-- 4. Public caregiver list: everyone gets the teaser, approved parents and admins get full details
drop view if exists public.caregiver_public;
create view public.caregiver_public as
select c.id,
       case when public.is_unlocked() then c.full_name else split_part(c.full_name, ' ', 1) end as full_name,
       c.location,
       c.experience,
       c.status,
       case when public.is_unlocked() then c.bio end            as bio,
       case when public.is_unlocked() then c.qualifications end as qualifications,
       case when public.is_unlocked() then c.availability end   as availability,
       case when public.is_unlocked() then c.rating end         as rating,
       case when public.is_unlocked() then c.photo_url end      as photo_url
from public.caregivers c
where c.status = 'approved';
grant select on public.caregiver_public to anon, authenticated;

-- 5. Turn on RLS and add the rules
alter table public.profiles   enable row level security;
alter table public.caregivers enable row level security;
alter table public.bookings   enable row level security;

-- profiles
drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own" on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists "profiles admin read" on public.profiles;
create policy "profiles admin read" on public.profiles for select to authenticated using (public.is_admin());
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update" on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- caregivers
drop policy if exists "caregivers read own" on public.caregivers;
create policy "caregivers read own" on public.caregivers for select to authenticated using (profile_id = auth.uid());
drop policy if exists "caregivers admin all" on public.caregivers;
create policy "caregivers admin all" on public.caregivers for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "caregivers apply" on public.caregivers;
create policy "caregivers apply" on public.caregivers for insert to authenticated
  with check (profile_id = auth.uid() and status = 'pending' and public.my_role() = 'Caregiver');

-- bookings
drop policy if exists "bookings parent read" on public.bookings;
create policy "bookings parent read" on public.bookings for select to authenticated using (parent_id = auth.uid());
drop policy if exists "bookings caregiver read" on public.bookings;
create policy "bookings caregiver read" on public.bookings for select to authenticated
  using (caregiver_id::text = public.my_caregiver_id() and status in ('admin_approved', 'accepted', 'declined'));
drop policy if exists "bookings admin all" on public.bookings;
create policy "bookings admin all" on public.bookings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "bookings parent request" on public.bookings;
create policy "bookings parent request" on public.bookings for insert to authenticated
  with check (parent_id = auth.uid() and status = 'pending'
              and public.is_approved_parent() and public.caregiver_is_approved(caregiver_id::text));
drop policy if exists "bookings caregiver respond" on public.bookings;
create policy "bookings caregiver respond" on public.bookings for update to authenticated
  using (caregiver_id::text = public.my_caregiver_id() and status = 'admin_approved')
  with check (caregiver_id::text = public.my_caregiver_id() and status in ('accepted', 'declined'));

-- EMERGENCY UNDO (only if something breaks and you need the site back while we fix it):
-- alter table public.profiles   disable row level security;
-- alter table public.caregivers disable row level security;
-- alter table public.bookings   disable row level security;
