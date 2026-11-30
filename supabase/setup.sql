-- =====================================================================
-- Chengetai database setup (Stage 1)
--
-- How to use: open your Supabase project, go to "SQL Editor", paste this
-- whole file in, and press "Run". It is safe to run again later: it only
-- adds what is missing and refreshes the functions.
--
-- What it creates:
--   profiles              one row per customer (ID number, name, phone)
--   cars                  each customer's cars, by number plate
--   sms_outbox            text messages waiting to be sent (password reset codes)
--   password_reset_codes  one-time codes for "Forgot password?"
--   request_password_reset / reset_password_with_code   the reset steps
--   rate_limit_hits       speed limits against guessing and SMS spam
--   app_settings          switches, e.g. test_payments (turn 'off' before launch)
--
-- Customers log in with their national ID number. Behind the scenes the
-- login service needs an email-style username, so the app turns the ID
-- into one: id-<id number>@users.insurance-app.internal. Nobody ever sees
-- it and no email is ever sent to it.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  national_id text not null unique check (national_id ~ '^[0-9]{8,9}[A-Z][0-9]{2}$'),
  full_name   text not null check (length(trim(full_name)) between 2 and 100),
  phone       text not null check (phone ~ '^\+2637[1-9][0-9]{7}$'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Customers can read their own profile" on public.profiles;
create policy "Customers can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Customers can update their own profile" on public.profiles;
create policy "Customers can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Customers may change their name and phone, but never their ID number.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

-- When someone creates an account, make their profile from the details
-- the app sent with it, and refuse the account if they don't add up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    text := upper(regexp_replace(coalesce(new.raw_user_meta_data ->> 'national_id', ''), '[^0-9A-Za-z]', '', 'g'));
  v_name  text := trim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  v_phone text := coalesce(new.raw_user_meta_data ->> 'phone', '');
begin
  -- Only customer accounts (ID-number logins) get a profile. Staff accounts
  -- made later with real email addresses are left alone.
  if new.email is null or new.email not like '%@users.insurance-app.internal' then
    return new;
  end if;

  if new.email <> 'id-' || lower(v_id) || '@users.insurance-app.internal' then
    raise exception 'National ID does not match the account' using errcode = 'check_violation';
  end if;

  insert into public.profiles (id, national_id, full_name, phone)
  values (new.id, v_id, v_name, v_phone);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- A customer's login is their ID number, so it can never be swapped for
-- someone else's (for example to take an ID number before its owner joins).
create or replace function public.block_login_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.email like '%@users.insurance-app.internal'
     and (new.email is distinct from old.email
          or (coalesce(new.email_change, '') <> '' and new.email_change is distinct from old.email_change)) then
    raise exception 'The ID number on an account cannot be changed' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function public.block_login_change() from public, anon, authenticated;

drop trigger if exists on_auth_user_login_change on auth.users;
create trigger on_auth_user_login_change
  before update of email, email_change on auth.users
  for each row execute function public.block_login_change();

-- ---------------------------------------------------------------------
-- Cars
-- ---------------------------------------------------------------------

create table if not exists public.cars (
  id                   uuid primary key default gen_random_uuid(),
  owner_id             uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plate                text not null check (plate ~ '^[A-Z0-9]{2,10}$'),
  make                 text not null check (length(trim(make)) between 1 and 40),
  model                text not null check (length(trim(model)) between 1 and 40),
  year                 integer check (year between 1950 and 2100),
  value_usd            numeric(12, 2) check (value_usd >= 0),
  current_insurer      text check (length(current_insurer) <= 80),
  insurance_expires_on date,
  licence_expires_on   date,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (owner_id, plate)
);

create index if not exists cars_owner_id_idx on public.cars (owner_id);
create index if not exists cars_plate_idx on public.cars (plate);

alter table public.cars enable row level security;

drop policy if exists "Customers can see their own cars" on public.cars;
create policy "Customers can see their own cars"
  on public.cars for select to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists "Customers can add their own cars" on public.cars;
create policy "Customers can add their own cars"
  on public.cars for insert to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Customers can change their own cars" on public.cars;
create policy "Customers can change their own cars"
  on public.cars for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Customers can remove their own cars" on public.cars;
create policy "Customers can remove their own cars"
  on public.cars for delete to authenticated
  using ((select auth.uid()) = owner_id);

revoke all on public.cars from anon, authenticated;
grant select, insert, update, delete on public.cars to authenticated;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists cars_touch_updated_at on public.cars;
create trigger cars_touch_updated_at before update on public.cars
  for each row execute function public.touch_updated_at();

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Text messages waiting to be sent
--
-- Until an SMS company is connected (a later stage), messages wait here.
-- You can read them in Supabase under "Table Editor" > "sms_outbox".
-- Only you (in the Supabase dashboard) can see this table, not customers.
-- ---------------------------------------------------------------------

create table if not exists public.sms_outbox (
  id         bigint generated always as identity primary key,
  phone      text not null,
  body       text not null,
  purpose    text not null,
  created_at timestamptz not null default now(),
  sent_at    timestamptz
);

alter table public.sms_outbox enable row level security;
revoke all on public.sms_outbox from anon, authenticated;

-- ---------------------------------------------------------------------
-- Speed limits, so nobody can hammer the app: guessing ID numbers,
-- sending thousands of SMS messages (which cost money), or listing every
-- number plate. Only the database itself uses this table.
-- ---------------------------------------------------------------------

create table if not exists public.rate_limit_hits (
  id         bigint generated always as identity primary key,
  bucket     text not null,
  created_at timestamptz not null default now()
);

create index if not exists rate_limit_hits_bucket_idx on public.rate_limit_hits (bucket, created_at desc);
alter table public.rate_limit_hits enable row level security;
revoke all on public.rate_limit_hits from anon, authenticated;

-- The internet address the request came from (best effort: it can be
-- faked, so every limit by address also has a limit for everyone together).
create or replace function public.request_ip()
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    nullif(trim(split_part(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''), ',', 1)), ''),
    'unknown');
$$;

-- True (and counts this try) when `p_bucket` has had fewer than `p_max`
-- tries in the last `p_window`; false when it is over the limit.
create or replace function public.rate_ok(p_bucket text, p_max integer, p_window interval)
returns boolean
language plpgsql
volatile
set search_path = ''
as $$
begin
  if (select count(*) from public.rate_limit_hits
      where bucket = p_bucket and created_at > now() - p_window) >= p_max then
    return false;
  end if;
  insert into public.rate_limit_hits (bucket) values (p_bucket);
  delete from public.rate_limit_hits where bucket = p_bucket and created_at < now() - interval '2 days';
  return true;
end;
$$;

revoke all on function public.request_ip() from public, anon, authenticated;
revoke all on function public.rate_ok(text, integer, interval) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Switches you can flip without changing the app.
--   test_payments  'on' lets the app pretend to pay (no real money).
--                  Set it to 'off' BEFORE real customers use the app,
--                  otherwise anyone could make free "paid" documents.
-- ---------------------------------------------------------------------

create table if not exists public.app_settings (
  key   text primary key,
  value text not null,
  note  text
);

insert into public.app_settings (key, value, note) values
  ('test_payments', 'on', 'Test payments with no real money. Set to off before real customers use the app.')
on conflict (key) do nothing;

alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;

-- ---------------------------------------------------------------------
-- Forgot password: one-time SMS codes
-- ---------------------------------------------------------------------

create table if not exists public.password_reset_codes (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  code_hash  text not null,
  expires_at timestamptz not null,
  attempts   integer not null default 0,
  used_at    timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists password_reset_codes_user_idx on public.password_reset_codes (user_id, created_at desc);

alter table public.password_reset_codes enable row level security;
revoke all on public.password_reset_codes from anon, authenticated;

-- Step 1: the customer types their ID number. We make a 6-digit code, keep
-- a scrambled copy of it, and queue an SMS to the phone on their account.
-- Returns the phone number with most of it hidden, e.g. "+263 77 *** **67",
-- or the reason it didn't work: ERR:NO_ACCOUNT, ERR:TOO_SOON, ERR:TOO_MANY
-- or ERR:BUSY. (It returns a reason instead of stopping with an error so
-- that every try is counted towards the speed limits.)
create or replace function public.request_password_reset(p_national_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id      text := upper(regexp_replace(coalesce(p_national_id, ''), '[^0-9A-Za-z]', '', 'g'));
  v_profile public.profiles%rowtype;
  v_code    text;
  v_recent  integer;
begin
  -- Stop anyone trying lots of ID numbers to see who has an account, and
  -- cap the SMS messages this can send in an hour.
  if not public.rate_ok('reset-ip:' || public.request_ip(), 10, interval '1 hour')
     or not public.rate_ok('reset-all', 300, interval '1 hour') then
    return 'ERR:BUSY';
  end if;

  select * into v_profile from public.profiles where national_id = v_id;
  if not found then
    return 'ERR:NO_ACCOUNT';
  end if;

  -- Slow down anyone trying lots of codes: one every minute, five a day.
  if exists (
    select 1 from public.password_reset_codes
    where user_id = v_profile.id and created_at > now() - interval '1 minute'
  ) then
    return 'ERR:TOO_SOON';
  end if;

  select count(*) into v_recent from public.password_reset_codes
  where user_id = v_profile.id and created_at > now() - interval '1 day';
  if v_recent >= 5 then
    return 'ERR:TOO_MANY';
  end if;

  -- Any earlier codes stop working once a new one is sent.
  update public.password_reset_codes set used_at = now()
  where user_id = v_profile.id and used_at is null;

  v_code := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');

  insert into public.password_reset_codes (user_id, code_hash, expires_at)
  values (v_profile.id, extensions.crypt(v_code, extensions.gen_salt('bf')), now() + interval '15 minutes');

  insert into public.sms_outbox (phone, body, purpose)
  values (
    v_profile.phone,
    'Your password reset code is ' || v_code || '. It works for 15 minutes. Never share it with anyone.',
    'password_reset'
  );

  return '+263 ' || substr(v_profile.phone, 5, 2) || ' *** **' || right(v_profile.phone, 2);
end;
$$;

drop function if exists public.check_reset_code(text, text);

-- Step 2: the customer types the code and a new password. If the code is
-- right and still fresh, the password changes and they are logged out on
-- every other phone.
-- Returns 'OK', or the reason it didn't work: NO_ACCOUNT, WEAK_PASSWORD,
-- CODE_EXPIRED, CODE_LOCKED, WRONG_CODE or BUSY. (It returns a reason instead of
-- stopping with an error so that wrong tries are counted and saved: after
-- 5 wrong tries the code stops working.)
create or replace function public.reset_password_with_code(p_national_id text, p_code text, p_new_password text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id      text := upper(regexp_replace(coalesce(p_national_id, ''), '[^0-9A-Za-z]', '', 'g'));
  v_user_id uuid;
  v_row     public.password_reset_codes%rowtype;
begin
  if not public.rate_ok('resetcode-ip:' || public.request_ip(), 30, interval '1 hour') then
    return 'BUSY';
  end if;

  select id into v_user_id from public.profiles where national_id = v_id;
  if v_user_id is null then
    return 'NO_ACCOUNT';
  end if;

  if p_new_password is null or length(p_new_password) < 8 or length(p_new_password) > 72
     or p_new_password !~ '[0-9]' or p_new_password !~ '[A-Za-z]' then
    return 'WEAK_PASSWORD';
  end if;

  select * into v_row from public.password_reset_codes
  where user_id = v_user_id and used_at is null and expires_at > now()
  order by created_at desc
  limit 1
  for update;

  if not found then
    return 'CODE_EXPIRED';
  end if;

  if v_row.attempts >= 5 then
    return 'CODE_LOCKED';
  end if;

  if extensions.crypt(coalesce(p_code, ''), v_row.code_hash) <> v_row.code_hash then
    update public.password_reset_codes set attempts = attempts + 1 where id = v_row.id;
    return 'WRONG_CODE';
  end if;

  update public.password_reset_codes set used_at = now() where id = v_row.id;

  update auth.users
  set encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf', 10)),
      updated_at = now()
  where id = v_user_id;

  -- Log the account out everywhere, in case someone else was using it.
  delete from auth.sessions where user_id = v_user_id;

  return 'OK';
end;
$$;

revoke all on function public.request_password_reset(text) from public;
revoke all on function public.reset_password_with_code(text, text, text) from public;
revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.request_password_reset(text) to anon, authenticated;
grant execute on function public.reset_password_with_code(text, text, text) to anon, authenticated;

-- =====================================================================
-- STAGE 2: quotes, payments (test mode), digital copies, collection codes
-- =====================================================================

-- ---------------------------------------------------------------------
-- Prices. These are SAMPLE numbers until real insurer agreements and
-- ZINARA/ZBC fees are confirmed. Change them in Supabase's Table Editor
-- (tables "insurers" and "vehicle_classes"); the app picks them up.
-- ---------------------------------------------------------------------

create table if not exists public.vehicle_classes (
  id            text primary key,
  name          text not null,
  zinara_4m     numeric(10, 2) not null,  -- ZINARA licence fee for 4 months
  radio_4m      numeric(10, 2) not null,  -- ZBC radio licence fee for 4 months
  tp_multiplier numeric(6, 3) not null,   -- third party price compared with a light vehicle
  sort          integer not null default 0
);

insert into public.vehicle_classes (id, name, zinara_4m, radio_4m, tp_multiplier, sort) values
  ('motorcycle', 'Motorcycle',                  10, 0,  0.6, 1),
  ('light',      'Light vehicle (car, bakkie)', 20, 10, 1.0, 2),
  ('minibus',    'Minibus or kombi',            30, 10, 1.6, 3),
  ('heavy',      'Truck or bus',                50, 10, 2.4, 4)
on conflict (id) do nothing;

create table if not exists public.insurers (
  id           text primary key,
  name         text not null,
  color        text not null default '#1F47C9',
  rating       numeric(2, 1),
  tp_4m        numeric(10, 2) not null,      -- third party, light vehicle, 4 months
  tpft_factor  numeric(6, 3) not null default 1.8,  -- fire & theft = third party x this
  comp_rate    numeric(6, 4) not null,       -- comprehensive: % of car value per year
  comp_min_factor numeric(6, 3) not null default 2.5, -- comprehensive at least third party x this
  excess_tp    text not null default '',
  excess_comp  text not null default '',
  perks        text[] not null default '{}',
  active       boolean not null default true,
  sort         integer not null default 0
);

insert into public.insurers (id, name, color, rating, tp_4m, comp_rate, excess_tp, excess_comp, perks, sort) values
  ('msasa',   'Msasa General',    '#1F7A4D', 4.4, 15, 0.045, 'US$100', '10% of claim, min US$250', '{"Free towing up to 50 km","Claims paid in 7 days"}', 1),
  ('kopje',   'Kopje Assurance',  '#8A3FFC', 4.1, 16, 0.050, 'US$80',  '10% of claim, min US$200', '{"Courtesy car for 5 days","24/7 claims line"}', 2),
  ('baobab',  'Baobab Cover',     '#B5522B', 3.8, 14, 0.042, 'US$120', '15% of claim, min US$300', '{"Lowest price on most cars"}', 3),
  ('mopane',  'Mopane Insurance', '#C28A00', 4.6, 18, 0.055, 'US$50',  '5% of claim, min US$150',  '{"Windscreen cover included","Branches in 30 towns"}', 4),
  ('granite', 'Granite Shield',   '#3A5A8C', 4.0, 17, 0.048, 'US$100', '10% of claim, min US$250', '{"Cover for SADC travel"}', 5)
on conflict (id) do nothing;

alter table public.vehicle_classes enable row level security;
alter table public.insurers enable row level security;
drop policy if exists "Anyone can read vehicle classes" on public.vehicle_classes;
create policy "Anyone can read vehicle classes" on public.vehicle_classes for select to anon, authenticated using (true);
drop policy if exists "Anyone can read insurers" on public.insurers;
create policy "Anyone can read insurers" on public.insurers for select to anon, authenticated using (true);
revoke all on public.vehicle_classes, public.insurers from anon, authenticated;
grant select on public.vehicle_classes, public.insurers to anon, authenticated;

-- Cars get a vehicle type, an insurer from the list, and the type of cover.
alter table public.cars add column if not exists vehicle_class text not null default 'light' references public.vehicle_classes (id);
alter table public.cars add column if not exists insurer_id text references public.insurers (id);
alter table public.cars add column if not exists cover text check (cover in ('tp', 'tpft', 'comp'));

-- ---------------------------------------------------------------------
-- Price calculation (done in the database so nobody can change a price
-- on their phone before paying).
-- ---------------------------------------------------------------------

-- When a renewal of `p_months` starting after `p_current` would end:
-- from the 1st of the month after the current one runs out (or this month
-- if it already ran out), to the last day of the final month.
create or replace function public.renewal_until(p_current date, p_months integer)
returns date
language sql
stable
set search_path = ''
as $$
  select (
    (case
       when p_current is not null and p_current >= current_date
         then (date_trunc('month', p_current) + interval '1 month')
       else date_trunc('month', current_date)
     end + make_interval(months => p_months) - interval '1 day')::date
  );
$$;

create or replace function public.insurance_price(p_insurer text, p_cover text, p_months integer, p_class text, p_value numeric)
returns numeric
language plpgsql
stable
set search_path = ''
as $$
declare
  v_ins public.insurers%rowtype;
  v_mult numeric;
  v_tp numeric;
begin
  select * into v_ins from public.insurers where id = p_insurer and active;
  if not found then raise exception 'UNKNOWN_INSURER'; end if;
  select tp_multiplier into v_mult from public.vehicle_classes where id = coalesce(p_class, 'light');
  v_tp := round(v_ins.tp_4m * coalesce(v_mult, 1) * p_months / 4.0, 2);
  if p_cover = 'tp' then return v_tp; end if;
  if p_cover = 'tpft' then return round(v_tp * v_ins.tpft_factor, 2); end if;
  if p_cover = 'comp' then
    return greatest(round(coalesce(p_value, 0) * v_ins.comp_rate * p_months / 12.0, 2), round(v_tp * v_ins.comp_min_factor, 2));
  end if;
  raise exception 'UNKNOWN_COVER';
end;
$$;

-- The list of things to pay for one car. Used to show prices and again,
-- unchanged, to make the order.
create or replace function public.build_items(p_car public.cars, p_months integer, p_licence boolean, p_insurer text, p_cover text)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_class public.vehicle_classes%rowtype;
  v_ins_name text;
  v_items jsonb := '[]'::jsonb;
  v_cover_name text;
begin
  if p_months not in (4, 8, 12) then raise exception 'BAD_TERM'; end if;
  select * into v_class from public.vehicle_classes where id = coalesce(p_car.vehicle_class, 'light');

  if p_insurer is not null then
    select name into v_ins_name from public.insurers where id = p_insurer and active;
    if v_ins_name is null then raise exception 'UNKNOWN_INSURER'; end if;
    v_cover_name := case p_cover when 'tp' then 'Third party' when 'tpft' then 'Third party, fire & theft' when 'comp' then 'Comprehensive' end;
    if v_cover_name is null then raise exception 'UNKNOWN_COVER'; end if;
    v_items := v_items || jsonb_build_object(
      'kind', 'insurance',
      'label', v_ins_name || ' insurance',
      'detail', v_cover_name || ', ' || p_months || ' months',
      'amount', public.insurance_price(p_insurer, p_cover, p_months, p_car.vehicle_class, p_car.value_usd),
      'months', p_months,
      'insurer_id', p_insurer,
      'cover', p_cover,
      -- Staying with the same insurer continues the policy; a new insurer starts now.
      'until', public.renewal_until(case when p_insurer = p_car.insurer_id then p_car.insurance_expires_on end, p_months)
    );
  end if;

  if p_licence then
    v_items := v_items || jsonb_build_object(
      'kind', 'zinara', 'label', 'ZINARA vehicle licence',
      'detail', p_months || ' months, ' || lower(v_class.name),
      'amount', round(v_class.zinara_4m * p_months / 4.0, 2), 'months', p_months,
      'until', public.renewal_until(p_car.licence_expires_on, p_months));
    if p_car.licence_expires_on is not null and p_car.licence_expires_on < current_date then
      v_items := v_items || jsonb_build_object(
        'kind', 'penalty', 'label', 'ZINARA late penalty',
        'detail', 'Licence ran out on ' || to_char(p_car.licence_expires_on, 'FMDD Mon YYYY'),
        'amount', 10, 'months', null, 'until', null);
    end if;
    if v_class.radio_4m > 0 then
      v_items := v_items || jsonb_build_object(
        'kind', 'radio', 'label', 'ZBC radio licence', 'detail', p_months || ' months',
        'amount', round(v_class.radio_4m * p_months / 4.0, 2), 'months', p_months,
        'until', public.renewal_until(p_car.licence_expires_on, p_months));
    end if;
  end if;

  return v_items;
end;
$$;

-- Prices for the app to show. Works for your own cars, and for a car you
-- found with "Pay for someone else".
create or replace function public.get_quote(p_car_id uuid, p_months integer, p_licence boolean, p_insurer text default null, p_cover text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_car public.cars%rowtype;
  v_items jsonb;
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  select * into v_car from public.cars where id = p_car_id;
  if not found then raise exception 'NO_CAR'; end if;
  v_items := public.build_items(v_car, p_months, p_licence, p_insurer, p_cover);
  return jsonb_build_object(
    'items', v_items,
    'total', (select coalesce(sum((i ->> 'amount')::numeric), 0) from jsonb_array_elements(v_items) i));
end;
$$;

-- Every insurer's price for one car, cheapest first.
create or replace function public.compare_quotes(p_car_id uuid, p_months integer, p_cover text)
returns table (insurer_id text, name text, color text, rating numeric, excess text, perks text[], price numeric, is_current boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_car public.cars%rowtype;
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  select * into v_car from public.cars where id = p_car_id and owner_id = auth.uid();
  if not found then raise exception 'NO_CAR'; end if;
  if p_months not in (4, 8, 12) then raise exception 'BAD_TERM'; end if;
  return query
    select i.id, i.name, i.color, i.rating,
           case when p_cover = 'comp' then i.excess_comp else i.excess_tp end,
           i.perks,
           public.insurance_price(i.id, p_cover, p_months, v_car.vehicle_class, v_car.value_usd) as p,
           i.id = v_car.insurer_id
    from public.insurers i
    where i.active
    order by 7, i.sort;
end;
$$;

-- ---------------------------------------------------------------------
-- Orders, payments and documents
-- ---------------------------------------------------------------------

create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  ref             text not null unique,
  plate           text not null,
  vehicle         text not null,
  car_id          uuid references public.cars (id) on delete set null,  -- empty if the car was removed later
  owner_id        uuid not null references auth.users (id) on delete cascade,  -- the car's owner
  payer_id        uuid not null references auth.users (id) on delete cascade,  -- who paid
  for_other       boolean not null default false,
  items           jsonb not null,
  total           numeric(10, 2) not null check (total > 0),
  status          text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  method          text check (method in ('ecocash', 'innbucks', 'card')),
  pay_phone       text,
  payment_ref     text,
  test_mode       boolean not null default true,
  collection_code text unique,
  paid_at         timestamptz,
  created_at      timestamptz not null default now()
);

create index if not exists orders_owner_idx on public.orders (owner_id, created_at desc);
create index if not exists orders_payer_idx on public.orders (payer_id, created_at desc);

create table if not exists public.documents (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders (id) on delete cascade,
  car_id          uuid references public.cars (id) on delete set null,
  owner_id        uuid not null references auth.users (id) on delete cascade,
  kind            text not null check (kind in ('insurance', 'zinara', 'radio')),
  title           text not null,
  detail          text not null,
  plate           text not null,
  vehicle         text not null,
  insurer_id      text references public.insurers (id),
  cover           text,
  valid_from      date not null,
  valid_until     date not null,
  verify_code     text not null unique,
  collection_code text not null,
  collected_at    timestamptz,
  created_at      timestamptz not null default now()
);

create index if not exists documents_owner_idx on public.documents (owner_id, created_at desc);

alter table public.orders enable row level security;
alter table public.documents enable row level security;

drop policy if exists "Payers and owners can see orders" on public.orders;
create policy "Payers and owners can see orders" on public.orders for select to authenticated
  using ((select auth.uid()) = payer_id or ((select auth.uid()) = owner_id and status = 'paid'));

drop policy if exists "Owners can see their documents" on public.documents;
create policy "Owners can see their documents" on public.documents for select to authenticated
  using ((select auth.uid()) = owner_id);

-- Test-mode documents must never pass as real ones at a roadblock.
alter table public.documents add column if not exists test_mode boolean not null default true;

-- Orders and documents are only made by the functions below, never directly.
-- The car owner can see an order someone else paid, but not the payer's
-- account or the phone number they paid with.
revoke all on public.orders, public.documents from anon, authenticated;
grant select (id, ref, plate, vehicle, car_id, for_other, items, total, status, method,
              payment_ref, test_mode, collection_code, paid_at, created_at) on public.orders to authenticated;
grant select on public.documents to authenticated;

-- Short random codes using letters and numbers that are hard to mix up.
create or replace function public.random_code(p_len integer)
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) % 31), 1), '')
  from (select extensions.gen_random_bytes(p_len) as b) r, generate_series(0, p_len - 1) as i;
$$;

-- The letters at the start of collection codes. Change 'CHG' here if the
-- app is renamed.
create or replace function public.code_prefix()
returns text language sql immutable set search_path = '' as $$ select 'CHG' $$;

-- Step 1 of paying: make an order with the prices worked out here.
-- For your own car you can pick any insurer. For someone else's car you
-- can only renew the insurer and cover they already have.
create or replace function public.create_order(p_car_id uuid, p_months integer, p_licence boolean, p_insurer text default null, p_cover text default null)
returns public.orders
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_car public.cars%rowtype;
  v_items jsonb;
  v_total numeric;
  v_order public.orders%rowtype;
  v_other boolean;
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  select * into v_car from public.cars where id = p_car_id;
  if not found then raise exception 'NO_CAR'; end if;
  v_other := v_car.owner_id <> auth.uid();
  if v_other and p_insurer is not null and (p_insurer is distinct from v_car.insurer_id or p_cover is distinct from v_car.cover) then
    raise exception 'OTHER_SAME_INSURER' using hint = 'For someone else''s car you can only renew their current insurance.';
  end if;
  if not p_licence and p_insurer is null then raise exception 'NOTHING_TO_PAY'; end if;

  v_items := public.build_items(v_car, p_months, p_licence, p_insurer, p_cover);
  select sum((i ->> 'amount')::numeric) into v_total from jsonb_array_elements(v_items) i;

  insert into public.orders (ref, plate, vehicle, car_id, owner_id, payer_id, for_other, items, total)
  values (public.code_prefix() || '-ORD-' || public.random_code(8), v_car.plate, trim(v_car.make || ' ' || v_car.model),
          v_car.id, v_car.owner_id, auth.uid(), v_other, v_items, v_total)
  returning * into v_order;
  return v_order;
end;
$$;

-- Step 2 of paying, TEST MODE: pretends the payment went through, with no
-- real money. When Paynow is connected (a later stage) this is replaced by
-- Paynow telling us the payment succeeded.
-- Makes the digital copies and the collection code, updates the car's
-- dates, and queues SMS messages.
create or replace function public.pay_order_test(p_order_id uuid, p_method text, p_phone text default null)
returns public.orders
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_car public.cars%rowtype;
  v_item jsonb;
  v_code text;
  v_owner_phone text;
  v_payer_phone text;
  v_until date;
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  if coalesce((select value from public.app_settings where key = 'test_payments'), 'off') <> 'on' then
    raise exception 'TEST_PAYMENTS_OFF' using hint = 'Test payments are switched off.';
  end if;
  select * into v_order from public.orders where id = p_order_id and payer_id = auth.uid() for update;
  if not found then raise exception 'NO_ORDER'; end if;
  if v_order.status = 'paid' then return v_order; end if;
  if v_order.status <> 'pending' then raise exception 'ORDER_CLOSED'; end if;
  if p_method not in ('ecocash', 'innbucks', 'card') then raise exception 'BAD_METHOD'; end if;
  if p_method in ('ecocash', 'innbucks') and coalesce(p_phone, '') !~ '^\+2637[1-9][0-9]{7}$' then
    raise exception 'BAD_PHONE' using hint = 'Type the mobile number that will pay, like 077 123 4567.';
  end if;

  select * into v_car from public.cars where id = v_order.car_id for update;
  if not found then raise exception 'NO_CAR' using hint = 'This car was removed. Please start again.'; end if;

  -- A collection code nobody else has.
  loop
    v_code := public.code_prefix() || '-' || public.random_code(4) || '-' || lpad((10 + floor(random() * 90))::int::text, 2, '0');
    exit when not exists (select 1 from public.orders where collection_code = v_code);
  end loop;

  update public.orders
  set status = 'paid', method = p_method, pay_phone = p_phone, paid_at = now(),
      payment_ref = 'TEST-' || public.random_code(8), collection_code = v_code
  where id = v_order.id
  returning * into v_order;

  for v_item in select * from jsonb_array_elements(v_order.items) loop
    continue when v_item ->> 'kind' = 'penalty';
    v_until := (v_item ->> 'until')::date;
    insert into public.documents (order_id, car_id, owner_id, kind, title, detail, plate, vehicle, insurer_id, cover,
                                  valid_from, valid_until, verify_code, collection_code, test_mode)
    values (
      v_order.id, v_car.id, v_car.owner_id, v_item ->> 'kind',
      case v_item ->> 'kind' when 'insurance' then 'Motor insurance certificate' when 'zinara' then 'ZINARA vehicle licence' else 'ZBC radio licence' end,
      v_item ->> 'label' || ' · ' || (v_item ->> 'detail'),
      v_car.plate, trim(v_car.make || ' ' || v_car.model),
      v_item ->> 'insurer_id', v_item ->> 'cover',
      (date_trunc('month', v_until) - make_interval(months => (v_item ->> 'months')::int - 1))::date,
      v_until,
      public.random_code(10),
      v_code,
      v_order.test_mode
    );
    if v_item ->> 'kind' = 'insurance' then
      update public.cars set insurance_expires_on = v_until, insurer_id = v_item ->> 'insurer_id', cover = v_item ->> 'cover',
        current_insurer = (select name from public.insurers where id = v_item ->> 'insurer_id')
      where id = v_car.id;
    elsif v_item ->> 'kind' = 'zinara' then
      update public.cars set licence_expires_on = v_until where id = v_car.id;
    end if;
  end loop;

  select phone into v_owner_phone from public.profiles where id = v_order.owner_id;
  select phone into v_payer_phone from public.profiles where id = v_order.payer_id;
  insert into public.sms_outbox (phone, body, purpose)
  values (v_owner_phone,
          case when v_order.for_other then 'Someone paid for your car ' || v_car.plate || '. ' else '' end ||
          'Payment of US$' || to_char(v_order.total, 'FM999990.00') || ' received for ' || v_car.plate ||
          '. Your digital copies are in the app. Collect the paper copies at the insurer''s branch with code ' || v_code || '.',
          'documents');
  if v_order.for_other then
    insert into public.sms_outbox (phone, body, purpose)
    values (v_payer_phone, 'Receipt ' || v_order.ref || ': US$' || to_char(v_order.total, 'FM999990.00') ||
            ' paid for ' || v_car.plate || '. The owner has been sent the documents.', 'receipt');
  end if;

  return v_order;
end;
$$;

-- For police, tollgates and branch staff: check a digital copy by its QR
-- code. Anyone can do this, and it shows nothing about the owner.
create or replace function public.verify_document(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'title', d.title, 'detail', d.detail, 'plate', d.plate, 'vehicle', d.vehicle,
    'insurer', i.name, 'cover', d.cover, 'valid_from', d.valid_from, 'valid_until', d.valid_until,
    'valid', not d.test_mode and current_date between d.valid_from and d.valid_until,
    'test', d.test_mode,
    'starts_later', current_date < d.valid_from,
    'collected', d.collected_at is not null)
  from public.documents d
  left join public.insurers i on i.id = d.insurer_id
  where d.verify_code = upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g'));
$$;

-- "Pay for someone else": find a car by its number plate. Shows only what
-- the payer needs (make, model, what's due), never the owner's details.
create or replace function public.lookup_plate(p_plate text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null then return null; end if;
  -- Enough for real use, too few to list every car in the country.
  if not public.rate_ok('plate:' || auth.uid(), 30, interval '1 hour') then
    raise exception 'TOO_MANY' using hint = 'You have looked up a lot of number plates. Please try again in an hour.';
  end if;
  select jsonb_build_object(
      'car_id', c.id, 'plate', c.plate, 'make', c.make, 'model', c.model, 'year', c.year,
      'vehicle_class', c.vehicle_class, 'insurer_id', c.insurer_id, 'insurer_name', i.name, 'cover', c.cover,
      'insurance_expires_on', c.insurance_expires_on, 'licence_expires_on', c.licence_expires_on,
      'is_mine', c.owner_id = auth.uid())
    into v_result
    from public.cars c
    left join public.insurers i on i.id = c.insurer_id
    where c.plate = upper(regexp_replace(coalesce(p_plate, ''), '[^0-9A-Za-z]', '', 'g'))
    order by (c.owner_id = auth.uid()) desc, c.updated_at desc
    limit 1;
  return v_result;
end;
$$;

-- When a car isn't found: text the owner an invitation to join.
create or replace function public.invite_owner(p_plate text, p_phone text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  if auth.uid() is null then raise exception 'NOT_LOGGED_IN'; end if;
  if coalesce(p_phone, '') !~ '^\+2637[1-9][0-9]{7}$' then raise exception 'BAD_PHONE'; end if;
  if (select count(*) from public.sms_outbox where purpose = 'invite:' || auth.uid() and created_at > now() - interval '1 day') >= 5 then
    raise exception 'TOO_MANY' using hint = 'You can send 5 invites a day.';
  end if;
  if not public.rate_ok('invite-all', 300, interval '1 day') then
    raise exception 'TOO_MANY' using hint = 'Invites are busy right now. Please try again tomorrow.';
  end if;
  select split_part(full_name, ' ', 1) into v_name from public.profiles where id = auth.uid();
  -- The name goes into an SMS to a stranger, so allow only a plain first
  -- name (no links or phone numbers someone could use to trick people).
  if v_name !~ '^[A-Za-z][A-Za-z''-]{0,29}$' then v_name := null; end if;
  insert into public.sms_outbox (phone, body, purpose)
  values (p_phone,
          coalesce(v_name, 'Someone') || ' wants to pay the licence or insurance for your car ' ||
          upper(regexp_replace(coalesce(p_plate, ''), '[^0-9A-Za-z]', '', 'g')) ||
          '. Add your car in the ' || public.code_prefix() || ' app so they can find it.',
          'invite:' || auth.uid());
end;
$$;

-- Supabase lets every visitor run new functions by default, so first take
-- that away, then allow each one only for who needs it.
revoke all on function public.renewal_until(date, integer) from public, anon, authenticated;
revoke all on function public.insurance_price(text, text, integer, text, numeric) from public, anon, authenticated;
revoke all on function public.build_items(public.cars, integer, boolean, text, text) from public, anon, authenticated;
revoke all on function public.random_code(integer) from public, anon, authenticated;
revoke all on function public.code_prefix() from public, anon, authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.get_quote(uuid, integer, boolean, text, text) from public, anon;
revoke all on function public.compare_quotes(uuid, integer, text) from public, anon;
revoke all on function public.create_order(uuid, integer, boolean, text, text) from public, anon;
revoke all on function public.pay_order_test(uuid, text, text) from public, anon;
revoke all on function public.lookup_plate(text) from public, anon;
revoke all on function public.invite_owner(text, text) from public, anon;
revoke all on function public.verify_document(text) from public;
grant execute on function public.get_quote(uuid, integer, boolean, text, text) to authenticated;
grant execute on function public.compare_quotes(uuid, integer, text) to authenticated;
grant execute on function public.create_order(uuid, integer, boolean, text, text) to authenticated;
grant execute on function public.pay_order_test(uuid, text, text) to authenticated;
grant execute on function public.lookup_plate(text) to authenticated;
grant execute on function public.invite_owner(text, text) to authenticated;
grant execute on function public.verify_document(text) to anon, authenticated;
