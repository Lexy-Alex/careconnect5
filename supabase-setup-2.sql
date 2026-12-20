-- CareConnect step 2: parent approval + booking payment tracking
-- Run once in Supabase > SQL Editor, BEFORE using the new site files. Safe to re-run.

alter table public.profiles  add column if not exists parent_status text not null default 'unpaid';
alter table public.bookings  add column if not exists payment_received_at timestamptz,
                             add column if not exists caregiver_paid_at timestamptz;
alter table public.caregivers add column if not exists fee_terms_accepted_at timestamptz;

-- Parents cannot approve themselves from the browser (only an admin, the dashboard,
-- or the future payment webhook can change parent_status)
create or replace function public.protect_parent_status()
returns trigger language plpgsql as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.parent_status := 'unpaid';
    elsif new.parent_status is distinct from old.parent_status and not public.is_admin() then
      new.parent_status := old.parent_status;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists protect_parent_status on public.profiles;
create trigger protect_parent_status before insert or update on public.profiles
  for each row execute function public.protect_parent_status();
