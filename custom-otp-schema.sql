-- Apply this in the Supabase SQL Editor for the same project where send-otp is deployed.
-- OTP codes are stored as hashes; only the service role can access this table and its RPCs.

create table if not exists public.custom_otps (
  email text primary key check (char_length(email) between 3 and 254),
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  attempts integer not null default 0 check (attempts between 0 and 5),
  last_sent_at timestamptz not null default now()
);

alter table public.custom_otps enable row level security;
revoke all on table public.custom_otps from public, anon, authenticated;
grant all on table public.custom_otps to service_role;

create or replace function public.issue_custom_otp(
  p_email text,
  p_code_hash text,
  p_expires_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'Server authorization required.' using errcode = '42501';
  end if;
  if p_email is null or char_length(p_email) not between 3 and 254
    or p_code_hash !~ '^[0-9a-f]{64}$'
    or p_expires_at <= now() or p_expires_at > now() + interval '15 minutes' then
    raise exception 'Invalid OTP request.' using errcode = '22023';
  end if;

  insert into public.custom_otps (email, code_hash, expires_at, attempts, last_sent_at)
  values (lower(p_email), p_code_hash, p_expires_at, 0, now())
  on conflict (email) do update
    set code_hash = excluded.code_hash,
        expires_at = excluded.expires_at,
        attempts = 0,
        last_sent_at = now()
    where public.custom_otps.last_sent_at <= now() - interval '60 seconds';

  return found;
end;
$$;

create or replace function public.consume_custom_otp(p_email text, p_code_hash text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  stored public.custom_otps%rowtype;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Server authorization required.' using errcode = '42501';
  end if;
  if p_email is null or p_code_hash !~ '^[0-9a-f]{64}$' then return false; end if;

  select * into stored from public.custom_otps where email = lower(p_email) for update;
  if not found then return false; end if;
  if stored.expires_at <= now() or stored.attempts >= 5 then
    delete from public.custom_otps where email = stored.email;
    return false;
  end if;
  if stored.code_hash = p_code_hash then
    delete from public.custom_otps where email = stored.email;
    return true;
  end if;
  if stored.attempts >= 4 then
    delete from public.custom_otps where email = stored.email;
  else
    update public.custom_otps set attempts = attempts + 1 where email = stored.email;
  end if;
  return false;
end;
$$;

revoke all on function public.issue_custom_otp(text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.consume_custom_otp(text, text) from public, anon, authenticated;
grant execute on function public.issue_custom_otp(text, text, timestamptz) to service_role;
grant execute on function public.consume_custom_otp(text, text) to service_role;
