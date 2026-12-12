create table omni.members(
 workspace_id uuid references omni.workspaces on delete cascade,
 uid uuid not null, role text not null check(role in ('admin','analyst','viewer')),
 primary key(workspace_id,uid)
);
alter table omni.members enable row level security;
grant select on omni.members to omni_reader;
create policy self on omni.members for select to omni_reader using(uid=current_setting('omni.uid')::uuid);
create policy shared on omni.workspaces for select to omni_reader using(id in(select workspace_id from omni.members));
create table omni.accounts(uid uuid primary key default gen_random_uuid(),email text unique not null,secret text not null);
alter table omni.accounts enable row level security;
alter table omni.projects add archived boolean default false not null,
add behavior boolean default false not null,add monitoring boolean default false not null,
add challenge uuid default gen_random_uuid() not null,add verified timestamptz,
add funnel text[] not null default '{}';
create view omni.access with(security_invoker=true) as
select w.id,case when w.owner_id=current_setting('omni.uid')::uuid then 'owner' else m.role end as role
from omni.workspaces w left join omni.members m on m.workspace_id=w.id;
grant select on omni.access to omni_reader;
drop policy owned on omni.projects;
create policy readable on omni.projects for select to omni_reader using(workspace_id in(select id from omni.workspaces));
create policy manage on omni.projects for all to omni_reader using(workspace_id in(select id from omni.access where role in ('owner','admin')));
grant update(name,archived,behavior,monitoring,funnel),delete on omni.projects to omni_reader;
alter table omni.events add visitor uuid,add visit uuid,add device text,add source text,add country text,add city text,add browser text,add value real,add x real,add y real,add label text;
create index on omni.events(project_id,visit,received);
create table omni.checks(project_id uuid references omni.projects on delete cascade,checked timestamptz default now(), status integer,ms integer,issues text[],primary key(project_id,checked));
alter table omni.checks enable row level security;
grant select on omni.checks to omni_reader;
create policy visible on omni.checks for select to omni_reader using(project_id in(select id from omni.projects));
