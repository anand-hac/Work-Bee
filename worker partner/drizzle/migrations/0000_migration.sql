create table public.workers (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  city text,
  profession text,
  skills text[] not null default '{}',
  experience_years int,
  languages text,
  starting_price int,
  service_radius_km int not null default 15 check (service_radius_km between 1 and 30),
  is_online boolean not null default false,
  verification_status text not null default 'unverified' check (verification_status in ('unverified','in_review','verified','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.workers to authenticated;
grant all on public.workers to service_role;
alter table public.workers enable row level security;
create policy "own worker read" on public.workers for select to authenticated using (id = auth.uid());
create policy "own worker insert" on public.workers for insert to authenticated with check (id = auth.uid() and verification_status = 'unverified');
create policy "own worker update" on public.workers for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- workers cannot change their own verification status
create or replace function public.protect_worker_verification() returns trigger language plpgsql set search_path = public as $$
begin
  if new.verification_status is distinct from old.verification_status and auth.role() <> 'service_role' then
    if not (old.verification_status = 'unverified' and new.verification_status = 'in_review') then
      raise exception 'verification status cannot be changed by the worker';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger workers_protect before update on public.workers for each row execute function public.protect_worker_verification();

create or replace function public.handle_new_worker() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.workers (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created_worker after insert on auth.users for each row execute function public.handle_new_worker();

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null unique default ('WB-' || lpad((floor(random()*90000)+10000)::text, 5, '0')),
  customer_id uuid,
  customer_first_name text not null,
  category text not null,
  title text not null,
  description text not null default '',
  area text not null default '',
  address text not null default '',
  instructions text not null default '',
  scheduled_at timestamptz not null,
  estimated_amount int not null check (estimated_amount >= 0),
  distance_km numeric(5,1),
  status text not null default 'pending' check (status in ('pending','accepted','ongoing','completed','cancelled','rejected')),
  step int not null default 0 check (step between 0 and 5),
  offered_worker_id uuid,
  assigned_worker_id uuid,
  completion_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index jobs_offered_idx on public.jobs(offered_worker_id) where status = 'pending';
create index jobs_assigned_idx on public.jobs(assigned_worker_id);
grant select on public.jobs to authenticated;
grant all on public.jobs to service_role;
alter table public.jobs enable row level security;
create policy "worker sees offered or assigned jobs" on public.jobs for select to authenticated
  using (offered_worker_id = auth.uid() or assigned_worker_id = auth.uid());

create table public.job_status_history (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  worker_id uuid,
  status text not null,
  step int not null,
  note text,
  created_at timestamptz not null default now()
);
create index on public.job_status_history(job_id);
grant select on public.job_status_history to authenticated;
grant all on public.job_status_history to service_role;
alter table public.job_status_history enable row level security;
create policy "worker reads own history" on public.job_status_history for select to authenticated using (worker_id = auth.uid());

create table public.arrival_verifications (
  job_id uuid primary key references public.jobs(id) on delete cascade,
  otp_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  verified_at timestamptz
);
grant all on public.arrival_verifications to service_role;
alter table public.arrival_verifications enable row level security;
-- no policies: never readable by app users

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  kind text not null default 'job',
  title text not null,
  body text not null default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notifications(user_id, created_at desc);
grant select, update on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "own notifications read" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "own notifications update" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create extension if not exists pgcrypto with schema extensions;

-- atomic accept / reject
create or replace function public.respond_to_job(_job uuid, _accept boolean, _reason text default null)
returns public.jobs language plpgsql security definer set search_path = public as $$
declare j public.jobs;
begin
  select * into j from public.jobs where id = _job for update;
  if j.id is null or j.offered_worker_id is distinct from auth.uid() or j.status <> 'pending' then
    raise exception 'This request is no longer available';
  end if;
  if _accept then
    update public.jobs set status='accepted', step=0, assigned_worker_id=auth.uid(), updated_at=now() where id=_job returning * into j;
  else
    update public.jobs set offered_worker_id=null, updated_at=now() where id=_job returning * into j;
  end if;
  insert into public.job_status_history(job_id, worker_id, status, step, note)
    values (_job, auth.uid(), case when _accept then 'accepted' else 'rejected' end, 0, _reason);
  return j;
end $$;

-- validated status transitions (OTP step excluded)
create or replace function public.advance_job(_job uuid, _to int, _note text default null)
returns public.jobs language plpgsql security definer set search_path = public as $$
declare j public.jobs;
begin
  select * into j from public.jobs where id=_job for update;
  if j.id is null or j.assigned_worker_id is distinct from auth.uid() then raise exception 'Not your job'; end if;
  if _to = 3 then raise exception 'Use arrival verification'; end if;
  if _to <> j.step + 1 or j.status not in ('accepted','ongoing') then raise exception 'Invalid status change'; end if;
  if _to = 5 and coalesce(length(trim(_note)),0) < 3 then raise exception 'Add completion notes'; end if;
  update public.jobs set step=_to,
    status = case when _to=5 then 'completed' else 'ongoing' end,
    completion_note = case when _to=5 then _note else completion_note end,
    updated_at=now() where id=_job returning * into j;
  insert into public.job_status_history(job_id, worker_id, status, step, note) values (_job, auth.uid(), j.status, _to, _note);
  return j;
end $$;

create or replace function public.verify_arrival(_job uuid, _otp text)
returns public.jobs language plpgsql security definer set search_path = public, extensions as $$
declare j public.jobs; v public.arrival_verifications;
begin
  select * into j from public.jobs where id=_job for update;
  if j.id is null or j.assigned_worker_id is distinct from auth.uid() or j.step <> 2 then raise exception 'Not ready for verification'; end if;
  select * into v from public.arrival_verifications where job_id=_job for update;
  if v.job_id is null then raise exception 'Customer has not generated a code yet'; end if;
  if v.verified_at is not null then raise exception 'Code already used'; end if;
  if v.expires_at < now() then raise exception 'Code expired. Ask the customer for a new one'; end if;
  if v.attempts >= 3 then raise exception 'Too many attempts. Ask the customer for a new code'; end if;
  if v.otp_hash <> encode(digest(_otp, 'sha256'), 'hex') then
    update public.arrival_verifications set attempts = attempts + 1 where job_id=_job;
    return null;
  end if;
  update public.arrival_verifications set verified_at = now() where job_id=_job;
  update public.jobs set step=3, status='ongoing', updated_at=now() where id=_job returning * into j;
  insert into public.job_status_history(job_id, worker_id, status, step) values (_job, auth.uid(), 'ongoing', 3);
  return j;
end $$;

revoke execute on function public.respond_to_job(uuid, boolean, text), public.advance_job(uuid, int, text), public.verify_arrival(uuid, text) from public, anon;
grant execute on function public.respond_to_job(uuid, boolean, text), public.advance_job(uuid, int, text), public.verify_arrival(uuid, text) to authenticated;