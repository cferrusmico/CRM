-- CRM tables for a new Supabase project.
-- Run this once in the SQL editor. It has not been applied anywhere yet.
-- Do not put the service-role key in the app. The browser uses the publishable key,
-- and these policies are what decide which rows that key can touch.
--
-- A confirmed sign-up creates a profile, one workspace, and an owner membership.
-- Companies, opportunities, and tasks belong to that workspace.
-- No sample rows are inserted. Restore sample data in the app copies the
-- fictional sample into the signed-in workspace only.
--
-- The trigger reads the new auth.users row (NEW.id). It does not call auth.uid(),
-- because email confirmation updates that row without a user session.
-- The browser cannot call the trigger function, and it cannot insert memberships.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default ''
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  constraint workspaces_name_not_blank check (length(trim(name)) > 0)
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null,
  primary key (workspace_id, user_id),
  constraint workspace_members_role_known check (role in ('owner', 'member'))
);

create table public.companies (
  id text primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  contact_name text not null default '',
  email text not null default '',
  phone text not null default '',
  country text not null default '',
  city text not null default '',
  type text not null default 'Other',
  website text not null default '',
  notes text not null default '',
  unique (workspace_id, id),
  constraint companies_name_not_blank check (length(trim(name)) > 0),
  constraint companies_type_known check (type in ('Club', 'Retailer', 'Distributor', 'Other'))
);

create table public.opportunities (
  id text primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null,
  company_id text not null,
  channel text not null default '',
  stage text not null,
  position integer not null default 0,
  foreign key (workspace_id, company_id) references public.companies (workspace_id, id) on delete cascade,
  constraint opportunities_title_not_blank check (length(trim(title)) > 0),
  constraint opportunities_channel_known check (
    channel = ''
    or channel in ('Call', 'WhatsApp', 'SMS', 'Email', 'Web form', 'Instagram')
  ),
  constraint opportunities_stage_known check (
    stage in (
      'Lead',
      'Contact',
      'B2B registration pending',
      'Registered',
      'Won',
      'Lost'
    )
  ),
  constraint opportunities_position_nonnegative check (position >= 0)
);

create table public.tasks (
  id text primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  description text not null,
  company_id text,
  kind text not null,
  starts_at timestamp not null,
  ends_at timestamp not null,
  notes text not null default '',
  completed boolean not null default false,
  foreign key (workspace_id, company_id) references public.companies (workspace_id, id) on delete cascade,
  constraint tasks_description_not_blank check (length(trim(description)) > 0),
  constraint tasks_kind_known check (kind in ('Meeting', 'Call', 'Task')),
  constraint tasks_same_day check ((starts_at)::date = (ends_at)::date),
  constraint tasks_end_after_start check (ends_at > starts_at)
);

create index workspace_members_user_id_idx on public.workspace_members (user_id);
create index companies_workspace_id_idx on public.companies (workspace_id);
create index opportunities_workspace_id_idx on public.opportunities (workspace_id);
create index opportunities_company_id_idx on public.opportunities (company_id);
create index opportunities_stage_position_idx on public.opportunities (workspace_id, stage, position);
create index tasks_workspace_id_idx on public.tasks (workspace_id);
create index tasks_company_id_idx on public.tasks (company_id);
create index tasks_starts_at_idx on public.tasks (starts_at);

-- True when the signed-in user belongs to the workspace.
-- Security definer so the policies can read memberships without looping through RLS.
create function public.is_workspace_member(wid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members
    where workspace_id = wid
      and user_id = auth.uid()
  );
$$;

create function public.is_workspace_owner(wid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members
    where workspace_id = wid
      and user_id = auth.uid()
      and role = 'owner'
  );
$$;

-- Runs when email_confirmed_at is set. Creates the workspace once.
-- Table owner bypasses RLS, which is what lets this insert memberships.
-- Do not force RLS on these tables unless this function is given a matching policy.
create function public.handle_verified_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  person_name text;
  company_name text;
  wid uuid;
begin
  if new.email_confirmed_at is null then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(new.id::text), 0);

  person_name := trim(coalesce(new.raw_user_meta_data->>'full_name', ''));
  company_name := nullif(trim(coalesce(new.raw_user_meta_data->>'company_name', '')), '');
  if company_name is null then
    company_name := 'Workspace';
  end if;
  company_name := left(company_name, 200);

  insert into public.profiles (id, full_name, email)
  values (new.id, person_name, coalesce(new.email, ''))
  on conflict (id) do update set email = excluded.email;

  if exists (
    select 1 from public.workspace_members where user_id = new.id
  ) then
    return new;
  end if;

  insert into public.workspaces (name)
  values (company_name)
  returning id into wid;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (wid, new.id, 'owner');

  return new;
end;
$$;

create trigger on_auth_user_verified
  after insert or update of email_confirmed_at on auth.users
  for each row
  when (new.email_confirmed_at is not null)
  execute function public.handle_verified_user();

-- A signed-in user can change their name. They cannot change id or email here.
create function public.protect_profile()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.id := old.id;
  if auth.uid() is not null then
    new.email := old.email;
  end if;
  return new;
end;
$$;

create trigger profiles_protect
  before update on public.profiles
  for each row
  execute function public.protect_profile();

create function public.reject_workspace_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.workspace_id is distinct from old.workspace_id then
    raise exception 'workspace_id cannot be changed';
  end if;
  return new;
end;
$$;

create trigger companies_lock_workspace
  before update on public.companies
  for each row
  execute function public.reject_workspace_change();

create trigger opportunities_lock_workspace
  before update on public.opportunities
  for each row
  execute function public.reject_workspace_change();

create trigger tasks_lock_workspace
  before update on public.tasks
  for each row
  execute function public.reject_workspace_change();

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.companies enable row level security;
alter table public.opportunities enable row level security;
alter table public.tasks enable row level security;

create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid());

create policy profiles_update on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy workspaces_select on public.workspaces
  for select to authenticated
  using (public.is_workspace_member(id));

create policy workspaces_update on public.workspaces
  for update to authenticated
  using (public.is_workspace_owner(id))
  with check (public.is_workspace_owner(id));

create policy workspace_members_select on public.workspace_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_workspace_member(workspace_id));

create policy companies_member on public.companies
  for all to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy opportunities_member on public.opportunities
  for all to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy tasks_member on public.tasks
  for all to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

revoke all on table public.profiles from anon, PUBLIC;
revoke all on table public.workspaces from anon, PUBLIC;
revoke all on table public.workspace_members from anon, PUBLIC;
revoke all on table public.companies from anon, PUBLIC;
revoke all on table public.opportunities from anon, PUBLIC;
revoke all on table public.tasks from anon, PUBLIC;

revoke all on table public.profiles from authenticated;
revoke all on table public.workspaces from authenticated;
revoke all on table public.workspace_members from authenticated;
revoke all on table public.companies from authenticated;
revoke all on table public.opportunities from authenticated;
revoke all on table public.tasks from authenticated;

grant select, update on table public.profiles to authenticated;
grant select, update on table public.workspaces to authenticated;
grant select on table public.workspace_members to authenticated;
grant select, insert, update, delete on table public.companies to authenticated;
grant select, insert, update, delete on table public.opportunities to authenticated;
grant select, insert, update, delete on table public.tasks to authenticated;

revoke all on function public.handle_verified_user() from PUBLIC, anon, authenticated;
revoke all on function public.is_workspace_member(uuid) from PUBLIC, anon;
revoke all on function public.is_workspace_owner(uuid) from PUBLIC, anon;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.is_workspace_owner(uuid) to authenticated;
