-- TheVigilantProtocol project manager — run in Supabase SQL Editor.
-- 1) Create your admin user in Supabase Authentication manually.
-- 2) Disable public sign-ups in Authentication settings.
-- 3) Add your Auth user's UUID to public.tvp_admins (SQL shown below).
-- 4) This schema lets public visitors SELECT only published projects.
--    Only allowlisted admins can manage rows, and only their own rows.

create extension if not exists pgcrypto;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  category text not null check (category in ('soc','vulnerability','offensive','data','grc','ai','engineering')),
  summary text not null check (char_length(summary) between 1 and 1200),
  tools text[] not null default '{}',
  repo_url text,
  documentation_url text,
  demo_url text,
  image_url text,
  status text not null default 'draft' check (status in ('draft','published')),
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_repo_url_scheme check (repo_url is null or repo_url ~ '^https?://'),
  constraint projects_documentation_url_scheme check (documentation_url is null or documentation_url ~ '^https?://'),
  constraint projects_demo_url_scheme check (demo_url is null or demo_url ~ '^https?://'),
  constraint projects_image_url_scheme check (image_url is null or image_url ~ '^https?://')
);

create index if not exists projects_public_listing_idx on public.projects(status, featured desc, updated_at desc);
create index if not exists projects_owner_idx on public.projects(owner_id);

alter table public.projects enable row level security;
revoke all on public.projects from anon, authenticated;
grant select on public.projects to anon, authenticated;
grant insert, update, delete on public.projects to authenticated;

-- Explicit allowlist: authentication alone is not enough to administer projects.
create table if not exists public.tvp_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.tvp_admins enable row level security;
revoke all on public.tvp_admins from anon, authenticated;

create or replace function public.is_tvp_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tvp_admins where user_id = auth.uid());
$$;
revoke all on function public.is_tvp_admin() from public;
grant execute on function public.is_tvp_admin() to anon, authenticated;

drop policy if exists "Public can view published projects" on public.projects;
create policy "Public can view published projects" on public.projects
for select to anon, authenticated using (status = 'published' or (public.is_tvp_admin() and owner_id = auth.uid()));

drop policy if exists "Owner can insert own projects" on public.projects;
create policy "Allowlisted admin can insert own projects" on public.projects
for insert to authenticated with check (public.is_tvp_admin() and owner_id = auth.uid());

drop policy if exists "Owner can update own projects" on public.projects;
create policy "Allowlisted admin can update own projects" on public.projects
for update to authenticated using (public.is_tvp_admin() and owner_id = auth.uid()) with check (public.is_tvp_admin() and owner_id = auth.uid());

drop policy if exists "Owner can delete own projects" on public.projects;
create policy "Allowlisted admin can delete own projects" on public.projects
for delete to authenticated using (public.is_tvp_admin() and owner_id = auth.uid());

create or replace function public.set_project_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists set_projects_updated_at on public.projects;
create trigger set_projects_updated_at before update on public.projects
for each row execute function public.set_project_updated_at();

-- Audit records are written by a SECURITY DEFINER trigger, not by client input.
create table if not exists public.project_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid not null,
  project_id uuid,
  project_title text,
  action text not null check (action in ('INSERT','UPDATE','DELETE')),
  created_at timestamptz not null default now()
);
alter table public.project_audit_log enable row level security;
revoke all on public.project_audit_log from anon, authenticated;
grant select on public.project_audit_log to authenticated;
drop policy if exists "Owner can read own audit log" on public.project_audit_log;
create policy "Allowlisted admin can read own audit log" on public.project_audit_log
for select to authenticated using (public.is_tvp_admin() and actor_id = auth.uid());

create or replace function public.audit_project_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'DELETE') then
    insert into public.project_audit_log(actor_id, project_id, project_title, action)
    values (old.owner_id, old.id, old.title, 'DELETE');
    return old;
  elsif (tg_op = 'UPDATE') then
    insert into public.project_audit_log(actor_id, project_id, project_title, action)
    values (new.owner_id, new.id, new.title, 'UPDATE');
    return new;
  else
    insert into public.project_audit_log(actor_id, project_id, project_title, action)
    values (new.owner_id, new.id, new.title, 'INSERT');
    return new;
  end if;
end; $$;
drop trigger if exists audit_projects on public.projects;
create trigger audit_projects after insert or update or delete on public.projects
for each row execute function public.audit_project_change();

-- Optional: restrict the table API surface to the columns used by this app.
comment on table public.projects is 'Portfolio project records; RLS restricts draft access and writes to the owner.';
