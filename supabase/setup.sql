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
revoke insert, update, delete on public.profiles from anon, authenticated;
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

revoke all on public.cars from anon;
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
-- Returns the phone number with the middle hidden, e.g. "+263 77 *** 4567".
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
  select * into v_profile from public.profiles where national_id = v_id;
  if not found then
    raise exception 'NO_ACCOUNT' using hint = 'There is no account with this ID number.';
  end if;

  -- Slow down anyone trying lots of codes: one every minute, five a day.
  if exists (
    select 1 from public.password_reset_codes
    where user_id = v_profile.id and created_at > now() - interval '1 minute'
  ) then
    raise exception 'TOO_SOON' using hint = 'Please wait a minute before asking for another code.';
  end if;

  select count(*) into v_recent from public.password_reset_codes
  where user_id = v_profile.id and created_at > now() - interval '1 day';
  if v_recent >= 5 then
    raise exception 'TOO_MANY' using hint = 'Too many codes today. Please try again tomorrow or contact us.';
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

  return '+263 ' || substr(v_profile.phone, 5, 2) || ' *** ' || right(v_profile.phone, 4);
end;
$$;

drop function if exists public.check_reset_code(text, text);

-- Step 2: the customer types the code and a new password. If the code is
-- right and still fresh, the password changes and they are logged out on
-- every other phone.
-- Returns 'OK', or the reason it didn't work: NO_ACCOUNT, WEAK_PASSWORD,
-- CODE_EXPIRED, CODE_LOCKED or WRONG_CODE. (It returns a reason instead of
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
  set encrypted_password = extensions.crypt(p_new_password, extensions.gen_salt('bf')),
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
