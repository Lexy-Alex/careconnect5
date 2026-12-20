-- CareConnect: private document bucket + admin-only access
-- Run once in Supabase > SQL Editor. Safe to re-run.

-- 1. Extra columns for the application form
alter table public.caregivers
  add column if not exists date_of_birth date,
  add column if not exists availability text,
  add column if not exists cv_path text,
  add column if not exists id_path text,
  add column if not exists certificates_path text,
  add column if not exists birth_certificate_path text;

-- 2. Admin check (reads profiles.role = 'admin')
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- 3. Stop users from making themselves admin (browser requests only;
--    changes made in the Supabase dashboard still work)
create or replace function public.protect_role()
returns trigger language plpgsql as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if new.role is null or new.role not in ('Parent / Guardian', 'Caregiver') then
        new.role := 'Parent / Guardian';
      end if;
    elsif new.role is distinct from old.role and not public.is_admin() then
      new.role := old.role;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists protect_role on public.profiles;
create trigger protect_role before insert or update on public.profiles
  for each row execute function public.protect_role();

-- 4. Private bucket (skip if you already created it in the dashboard)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('caregiver-documents', 'caregiver-documents', false, 5242880,
  array['application/pdf','image/jpeg','image/png','image/webp',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false;

-- 5. Access rules: users upload into their own folder only; only admins can read
drop policy if exists "caregivers upload own documents" on storage.objects;
create policy "caregivers upload own documents" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'caregiver-documents'
              and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "admins read documents" on storage.objects;
create policy "admins read documents" on storage.objects
  for select to authenticated
  using (bucket_id = 'caregiver-documents' and public.is_admin());
