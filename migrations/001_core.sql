create schema omni;
create role omni_reader nologin;
grant omni_reader to current_user;
grant usage on schema omni to omni_reader;
create table omni.sessions(
 token text primary key, owner_id uuid not null, expires timestamptz not null
);
create table omni.workspaces(
 id uuid primary key default gen_random_uuid(), owner_id uuid unique not null
);
create table omni.projects(
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references omni.workspaces,
 name text not null, origin text not null, created timestamptz default now(),
 unique(workspace_id,origin)
);
create table omni.events(
 project_id uuid references omni.projects on delete cascade, id uuid,
 kind text not null, path text not null, duration integer,
 occurred timestamptz not null, received timestamptz default clock_timestamp(),
 primary key(project_id,id)
);
create index on omni.events(project_id, received desc);
alter table omni.sessions enable row level security;
alter table omni.workspaces enable row level security;
alter table omni.projects enable row level security;
alter table omni.events enable row level security;
grant select on omni.workspaces,omni.projects,omni.events to omni_reader;
grant insert on omni.projects to omni_reader;
create policy personal on omni.workspaces to omni_reader using(owner_id=current_setting('omni.uid')::uuid);
create policy owned on omni.projects to omni_reader using(workspace_id in(select id from omni.workspaces));
create policy visible on omni.events for select to omni_reader using(project_id in(select id from omni.projects));
