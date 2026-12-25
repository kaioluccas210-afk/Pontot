-- Ponto dos Amigos | Execute integralmente no SQL Editor do Supabase.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_target_minutes integer not null default 480 check (daily_target_minutes between 1 and 1440),
  timezone text not null default 'America/Bahia',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.work_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  work_date date not null,
  arrival_at time,
  break_start_at time,
  break_end_at time,
  departure_at time,
  is_holiday_worked boolean not null default false,
  holiday_name text,
  daily_target_minutes integer not null default 480 check (daily_target_minutes between 1 and 1440),
  overtime_minutes integer not null default 0 check (overtime_minutes >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint work_logs_user_date_unique unique (user_id, work_date),
  constraint holiday_name_only_when_holiday check (is_holiday_worked or holiday_name is null)
);

create index if not exists work_logs_user_date_idx on public.work_logs(user_id, work_date desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists settings_updated_at on public.user_settings;
create trigger settings_updated_at before update on public.user_settings
for each row execute function public.set_updated_at();

drop trigger if exists work_logs_updated_at on public.work_logs;
create trigger work_logs_updated_at before update on public.work_logs
for each row execute function public.set_updated_at();

-- Cria perfil e configurações iniciais no cadastro do Auth.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.work_logs enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles for delete using (auth.uid() = id);

drop policy if exists "settings_select_own" on public.user_settings;
create policy "settings_select_own" on public.user_settings for select using (auth.uid() = user_id);
drop policy if exists "settings_insert_own" on public.user_settings;
create policy "settings_insert_own" on public.user_settings for insert with check (auth.uid() = user_id);
drop policy if exists "settings_update_own" on public.user_settings;
create policy "settings_update_own" on public.user_settings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "settings_delete_own" on public.user_settings;
create policy "settings_delete_own" on public.user_settings for delete using (auth.uid() = user_id);

drop policy if exists "work_logs_select_own" on public.work_logs;
create policy "work_logs_select_own" on public.work_logs for select using (auth.uid() = user_id);
drop policy if exists "work_logs_insert_own" on public.work_logs;
create policy "work_logs_insert_own" on public.work_logs for insert with check (auth.uid() = user_id);
drop policy if exists "work_logs_update_own" on public.work_logs;
create policy "work_logs_update_own" on public.work_logs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "work_logs_delete_own" on public.work_logs;
create policy "work_logs_delete_own" on public.work_logs for delete using (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.user_settings, public.work_logs to authenticated;
