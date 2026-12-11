-- Roles
create type public.app_role as enum ('admin', 'moderator', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users read their own roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  phone text not null default '',
  language text not null default 'English',
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Read own profile or all as admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Insert own profile" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "Update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    insert into public.profiles (id, name)
    values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(coalesce(new.email, ''), '@', 1), ''))
    on conflict (id) do nothing;
  exception when others then
    null; -- never block sign-up
  end;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Catalogue
create table public.service_categories (
  id text primary key,
  name text not null,
  blurb text not null default '',
  from_price integer not null default 0,
  image_key text not null default '',
  skills text[] not null default '{}',
  sort integer not null default 0
);
create table public.workers (
  id text primary key,
  name text not null,
  category_id text not null references public.service_categories(id),
  profession text not null,
  photo_key text not null default '',
  verified boolean not null default false,
  rating numeric(2,1) not null default 0,
  review_count integer not null default 0,
  experience_years integer not null default 0,
  completed_jobs integer not null default 0,
  lat double precision not null,
  lng double precision not null,
  service_radius_km integer not null default 10,
  available_now boolean not null default false,
  starting_price integer not null default 0,
  skills text[] not null default '{}',
  languages text[] not null default '{}',
  areas text[] not null default '{}',
  about text not null default '',
  working_days integer[] not null default '{1,2,3,4,5,6}',
  slots text[] not null default '{}',
  reliability numeric(3,2) not null default 0.9,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);
create index workers_category_id_idx on public.workers (category_id);
create table public.worker_portfolios (
  id uuid primary key default gen_random_uuid(),
  worker_id text not null references public.workers(id) on delete cascade,
  title text not null,
  description text not null default '',
  image_key text not null,
  before_key text,
  sort integer not null default 0
);
create index worker_portfolios_worker_id_idx on public.worker_portfolios (worker_id);
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  worker_id text not null references public.workers(id) on delete cascade,
  job_id text unique,
  customer_id uuid,
  author_name text not null default 'Customer',
  rating integer not null check (rating between 1 and 5),
  body text not null default '',
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);
create index reviews_worker_id_idx on public.reviews (worker_id, created_at desc);
create table public.app_config (key text primary key, value text not null default '');

grant select on public.service_categories, public.workers, public.worker_portfolios, public.reviews, public.app_config to anon, authenticated;
grant all on public.service_categories, public.workers, public.worker_portfolios, public.reviews, public.app_config to service_role;
alter table public.service_categories enable row level security;
alter table public.workers enable row level security;
alter table public.worker_portfolios enable row level security;
alter table public.reviews enable row level security;
alter table public.app_config enable row level security;
create policy "Anyone can read categories" on public.service_categories for select to anon, authenticated using (true);
create policy "Anyone can read workers" on public.workers for select to anon, authenticated using (true);
create policy "Anyone can read portfolios" on public.worker_portfolios for select to anon, authenticated using (true);
create policy "Anyone can read reviews" on public.reviews for select to anon, authenticated using (true);
create policy "Anyone can read app config" on public.app_config for select to anon, authenticated using (true);

-- Customer data
create table public.saved_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  label text not null,
  line text not null,
  lat double precision not null,
  lng double precision not null,
  created_at timestamptz not null default now()
);
create index saved_addresses_user_id_idx on public.saved_addresses (user_id, created_at);
grant select, insert, delete on public.saved_addresses to authenticated;
grant all on public.saved_addresses to service_role;
alter table public.saved_addresses enable row level security;
create policy "Read own addresses" on public.saved_addresses for select to authenticated using (user_id = (select auth.uid()));
create policy "Add own addresses" on public.saved_addresses for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Remove own addresses" on public.saved_addresses for delete to authenticated using (user_id = (select auth.uid()));

create table public.favorites (
  user_id uuid not null default auth.uid(),
  worker_id text not null references public.workers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, worker_id)
);
create index favorites_worker_id_idx on public.favorites (worker_id);
grant select, insert, delete on public.favorites to authenticated;
grant all on public.favorites to service_role;
alter table public.favorites enable row level security;
create policy "Read own favourites" on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "Add own favourites" on public.favorites for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Remove own favourites" on public.favorites for delete to authenticated using (user_id = (select auth.uid()));

create table public.jobs (
  id text primary key,
  customer_id uuid not null,
  worker_id text not null references public.workers(id),
  category_id text not null references public.service_categories(id),
  skill text not null default '',
  description text not null,
  instructions text not null default '',
  address_label text not null,
  address_line text not null,
  lat double precision not null,
  lng double precision not null,
  job_date date not null,
  slot text not null,
  method text not null check (method in ('specific', 'auto')),
  status text not null check (status in ('finding','request_sent','accepted','preparing','on_the_way','nearby','arrived','verifying','in_progress','completed','cancelled')),
  candidates text[] not null default '{}',
  estimate integer not null,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'cash_due', 'paid')),
  payment_method text,
  paid_at timestamptz,
  cancel_reason text,
  created_at timestamptz not null default now()
);
create index jobs_customer_idx on public.jobs (customer_id, created_at desc);
create index jobs_worker_idx on public.jobs (worker_id);
create index jobs_category_idx on public.jobs (category_id);
-- A professional's slot can be held by one live booking only.
create unique index jobs_active_slot on public.jobs (worker_id, job_date, slot) where status not in ('cancelled', 'completed');
grant select on public.jobs to authenticated;
grant all on public.jobs to service_role;
alter table public.jobs enable row level security;
create policy "Read own jobs or all as admin" on public.jobs for select to authenticated
  using (customer_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create table public.job_status_history (
  id bigint generated always as identity primary key,
  job_id text not null references public.jobs(id) on delete cascade,
  status text not null,
  at timestamptz not null default now()
);
create index job_status_history_job_idx on public.job_status_history (job_id, at);
grant select on public.job_status_history to authenticated;
grant all on public.job_status_history to service_role;
alter table public.job_status_history enable row level security;
create policy "Read history of visible jobs" on public.job_status_history for select to authenticated
  using (job_id in (select id from public.jobs));

create table public.arrival_verifications (
  job_id text primary key references public.jobs(id) on delete cascade,
  code text not null,
  issued_at timestamptz not null default now(),
  attempts integer not null default 0,
  verified_at timestamptz
);
grant select on public.arrival_verifications to authenticated;
grant all on public.arrival_verifications to service_role;
alter table public.arrival_verifications enable row level security;
create policy "Customer reads own arrival code" on public.arrival_verifications for select to authenticated
  using (job_id in (select id from public.jobs where customer_id = (select auth.uid())));

create table public.support_tickets (
  id text primary key default ('TKT-' || lpad((floor(random() * 1000000))::int::text, 6, '0')),
  user_id uuid not null default auth.uid(),
  type text not null check (type in ('booking', 'payment', 'worker', 'problem')),
  subject text not null,
  description text not null,
  job_id text,
  status text not null default 'open' check (status in ('open', 'in_review', 'resolved')),
  created_at timestamptz not null default now()
);
create index support_tickets_user_idx on public.support_tickets (user_id, created_at desc);
grant select, insert on public.support_tickets to authenticated;
grant all on public.support_tickets to service_role;
alter table public.support_tickets enable row level security;
create policy "Read own tickets or all as admin" on public.support_tickets for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Create own tickets" on public.support_tickets for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'open');

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  title text not null,
  body text not null default '',
  job_id text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
grant select, update on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "Read own notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "Mark own notifications read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Helpers
create or replace function public.wb_km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable set search_path = public as $$
  select 2 * 6371 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2) + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

create or replace function public.wb_log(p_job text, p_status text, p_title text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare v_customer uuid;
begin
  select customer_id into v_customer from public.jobs where id = p_job;
  insert into public.job_status_history (job_id, status) values (p_job, p_status);
  insert into public.notifications (user_id, title, body, job_id) values (v_customer, p_title, p_body, p_job);
end $$;
revoke execute on function public.wb_log(text, text, text, text) from public, anon, authenticated;

create or replace function public.wb_require_admin()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then
    raise exception 'NOT_ALLOWED';
  end if;
end $$;
revoke execute on function public.wb_require_admin() from public, anon, authenticated;

-- Slots already held, without exposing who booked them.
create or replace function public.busy_slots()
returns table (worker_id text, job_date date, slot text)
language sql stable security definer set search_path = public as $$
  select j.worker_id, j.job_date, j.slot from public.jobs j
  where j.status not in ('cancelled', 'completed') and j.job_date >= current_date - 1
$$;
revoke execute on function public.busy_slots() from public;
grant execute on function public.busy_slots() to anon, authenticated, service_role;

-- Customer actions
create or replace function public.create_job(
  p_worker text, p_category text, p_skill text, p_description text, p_instructions text,
  p_label text, p_line text, p_lat double precision, p_lng double precision,
  p_date date, p_slot text, p_method text, p_candidates text[]
) returns text language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  w public.workers%rowtype;
  v_id text;
begin
  if v_uid is null then raise exception 'NOT_SIGNED_IN'; end if;
  select * into w from public.workers where id = p_worker;
  if not found or w.category_id <> p_category then raise exception 'WORKER_INVALID'; end if;
  if length(trim(coalesce(p_description, ''))) < 10 then raise exception 'DESCRIPTION_TOO_SHORT'; end if;
  if length(trim(coalesce(p_line, ''))) < 5 then raise exception 'ADDRESS_MISSING'; end if;
  if p_method not in ('specific', 'auto') then raise exception 'METHOD_INVALID'; end if;
  if p_date < current_date - 1 then raise exception 'DATE_PAST'; end if;
  if not (p_slot = any (w.slots)) or not (extract(dow from p_date)::int = any (w.working_days)) then raise exception 'SLOT_TAKEN'; end if;
  if p_skill <> '' and not (p_skill = any (w.skills)) then raise exception 'WORKER_INVALID'; end if;
  if public.wb_km(w.lat, w.lng, p_lat, p_lng) > w.service_radius_km then raise exception 'OUT_OF_RANGE'; end if;

  loop
    v_id := 'WB-' || lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from public.jobs where id = v_id);
  end loop;

  begin
    insert into public.jobs (id, customer_id, worker_id, category_id, skill, description, instructions,
      address_label, address_line, lat, lng, job_date, slot, method, status, candidates, estimate)
    values (v_id, v_uid, p_worker, p_category, p_skill, trim(p_description), trim(coalesce(p_instructions, '')),
      p_label, trim(p_line), p_lat, p_lng, p_date, p_slot, p_method, 'request_sent', coalesce(p_candidates, '{}'), w.starting_price);
  exception when unique_violation then
    raise exception 'SLOT_TAKEN';
  end;

  insert into public.job_status_history (job_id, status) values (v_id, 'finding');
  perform public.wb_log(v_id, 'request_sent', 'Request sent', 'Your request was sent to ' || w.name || '. We will tell you when they reply.');
  return v_id;
end $$;
revoke execute on function public.create_job(text, text, text, text, text, text, text, double precision, double precision, date, text, text, text[]) from public, anon;
grant execute on function public.create_job(text, text, text, text, text, text, text, double precision, double precision, date, text, text, text[]) to authenticated, service_role;

create or replace function public.cancel_job(p_id text, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.jobs set status = 'cancelled', cancel_reason = left(coalesce(p_reason, ''), 200)
  where id = p_id and customer_id = auth.uid() and status not in ('in_progress', 'completed', 'cancelled');
  if not found then raise exception 'CANNOT_CANCEL'; end if;
  perform public.wb_log(p_id, 'cancelled', 'Booking cancelled', 'You cancelled booking ' || p_id || '.');
end $$;
revoke execute on function public.cancel_job(text, text) from public, anon;
grant execute on function public.cancel_job(text, text) to authenticated, service_role;

create or replace function public.choose_cash(p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.jobs set payment_status = 'cash_due', payment_method = 'cash'
  where id = p_id and customer_id = auth.uid() and status in ('in_progress', 'completed') and payment_status = 'unpaid';
  if not found then raise exception 'CANNOT_PAY'; end if;
end $$;
revoke execute on function public.choose_cash(text) from public, anon;
grant execute on function public.choose_cash(text) to authenticated, service_role;

create or replace function public.add_review(p_job text, p_rating integer, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare j public.jobs%rowtype; v_name text;
begin
  select * into j from public.jobs where id = p_job and customer_id = auth.uid() and status = 'completed';
  if not found then raise exception 'CANNOT_REVIEW'; end if;
  if p_rating not between 1 and 5 then raise exception 'RATING_INVALID'; end if;
  select nullif(trim(name), '') into v_name from public.profiles where id = auth.uid();
  insert into public.reviews (worker_id, job_id, customer_id, author_name, rating, body)
  values (j.worker_id, j.id, auth.uid(), coalesce(v_name, 'Customer'), p_rating, left(coalesce(p_body, ''), 300));
  update public.workers
  set rating = round(((rating * review_count + p_rating) / (review_count + 1))::numeric, 1), review_count = review_count + 1
  where id = j.worker_id;
end $$;
revoke execute on function public.add_review(text, integer, text) from public, anon;
grant execute on function public.add_review(text, integer, text) to authenticated, service_role;

create or replace function public.reissue_code(p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.jobs where id = p_id and customer_id = auth.uid() and status = 'verifying') then
    raise exception 'CANNOT_REISSUE';
  end if;
  update public.arrival_verifications
  set code = lpad((floor(random() * 10000))::int::text, 4, '0'), issued_at = now(), attempts = 0
  where job_id = p_id;
end $$;
revoke execute on function public.reissue_code(text) from public, anon;
grant execute on function public.reissue_code(text) to authenticated, service_role;

-- Operations desk (admin role)
create or replace function public.ops_respond(p_id text, p_accept boolean)
returns text language plpgsql security definer set search_path = public as $$
declare j public.jobs%rowtype; w public.workers%rowtype; v_pos int; c text;
begin
  perform public.wb_require_admin();
  select * into j from public.jobs where id = p_id for update;
  if not found or j.status <> 'request_sent' then raise exception 'NOT_PENDING'; end if;
  select * into w from public.workers where id = j.worker_id;
  if p_accept then
    update public.jobs set status = 'accepted' where id = p_id;
    perform public.wb_log(p_id, 'accepted', 'Booking confirmed', w.name || ' accepted your request.');
    return 'accepted';
  end if;
  -- Declined: try the next ranked professional who is still free in that slot.
  v_pos := coalesce(array_position(j.candidates, j.worker_id), 0);
  for i in v_pos + 1 .. coalesce(array_length(j.candidates, 1), 0) loop
    c := j.candidates[i];
    select * into w from public.workers where id = c and category_id = j.category_id;
    if found and not exists (
      select 1 from public.jobs o where o.worker_id = c and o.job_date = j.job_date and o.slot = j.slot and o.status not in ('cancelled', 'completed')
    ) then
      update public.jobs set worker_id = c, estimate = w.starting_price where id = p_id;
      perform public.wb_log(p_id, 'request_sent', 'Trying another professional', 'The first professional was unavailable, so your request went to ' || w.name || '.');
      return 'reassigned';
    end if;
  end loop;
  update public.jobs set status = 'cancelled', cancel_reason = 'No professional was available for this time' where id = p_id;
  perform public.wb_log(p_id, 'cancelled', 'No professional available', 'Nobody could take booking ' || p_id || '. Nothing was charged. Please try another time.');
  return 'cancelled';
end $$;

create or replace function public.ops_advance(p_id text)
returns text language plpgsql security definer set search_path = public as $$
declare j public.jobs%rowtype; w public.workers%rowtype; v_next text; v_title text; v_body text;
begin
  perform public.wb_require_admin();
  select * into j from public.jobs where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into w from public.workers where id = j.worker_id;
  case j.status
    when 'accepted' then v_next := 'preparing'; v_title := 'Getting ready'; v_body := w.name || ' is preparing for your job.';
    when 'preparing' then v_next := 'on_the_way'; v_title := 'On the way'; v_body := w.name || ' is heading to your address.';
    when 'on_the_way' then v_next := 'nearby'; v_title := 'Almost there'; v_body := w.name || ' is nearby.';
    when 'nearby' then v_next := 'arrived'; v_title := 'Arrived'; v_body := w.name || ' has arrived.';
    when 'arrived' then v_next := 'verifying'; v_title := 'Share your arrival code'; v_body := 'Open the booking to see the code for ' || w.name || '.';
    when 'in_progress' then v_next := 'completed'; v_title := 'Work completed'; v_body := w.name || ' marked the work as done.';
    else raise exception 'CANNOT_ADVANCE';
  end case;
  update public.jobs set status = v_next where id = p_id;
  if v_next = 'verifying' then
    insert into public.arrival_verifications (job_id, code)
    values (p_id, lpad((floor(random() * 10000))::int::text, 4, '0'))
    on conflict (job_id) do update set code = excluded.code, issued_at = now(), attempts = 0, verified_at = null;
  elsif v_next = 'completed' then
    update public.workers set completed_jobs = completed_jobs + 1 where id = j.worker_id;
  end if;
  perform public.wb_log(p_id, v_next, v_title, v_body);
  return v_next;
end $$;

-- Work starts only after the right code: 10-minute expiry, 3 tries.
create or replace function public.ops_verify_arrival(p_id text, p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare v public.arrival_verifications%rowtype;
begin
  perform public.wb_require_admin();
  if not exists (select 1 from public.jobs where id = p_id and status = 'verifying') then raise exception 'NOT_VERIFYING'; end if;
  select * into v from public.arrival_verifications where job_id = p_id for update;
  if not found then raise exception 'NOT_VERIFYING'; end if;
  if now() - v.issued_at > interval '10 minutes' then return 'expired'; end if;
  if v.attempts >= 3 then return 'locked'; end if;
  if v.code = p_code then
    update public.arrival_verifications set verified_at = now() where job_id = p_id;
    update public.jobs set status = 'in_progress' where id = p_id;
    perform public.wb_log(p_id, 'in_progress', 'Work started', 'Arrival verified. Work is under way.');
    return 'ok';
  end if;
  update public.arrival_verifications set attempts = attempts + 1 where job_id = p_id;
  return case when v.attempts + 1 >= 3 then 'locked' else 'wrong' end;
end $$;

create or replace function public.ops_mark_paid(p_id text)
returns void language plpgsql security definer set search_path = public as $$
declare v_customer uuid;
begin
  perform public.wb_require_admin();
  update public.jobs set payment_status = 'paid', payment_method = coalesce(payment_method, 'cash'), paid_at = now()
  where id = p_id and status in ('in_progress', 'completed') and payment_status <> 'paid'
  returning customer_id into v_customer;
  if not found then raise exception 'CANNOT_MARK_PAID'; end if;
  insert into public.notifications (user_id, title, body, job_id)
  values (v_customer, 'Payment received', 'Your payment for booking ' || p_id || ' was received.', p_id);
end $$;

revoke execute on function public.ops_respond(text, boolean) from public, anon;
revoke execute on function public.ops_advance(text) from public, anon;
revoke execute on function public.ops_verify_arrival(text, text) from public, anon;
revoke execute on function public.ops_mark_paid(text) from public, anon;
grant execute on function public.ops_respond(text, boolean) to authenticated, service_role;
grant execute on function public.ops_advance(text) to authenticated, service_role;
grant execute on function public.ops_verify_arrival(text, text) to authenticated, service_role;
grant execute on function public.ops_mark_paid(text) to authenticated, service_role;