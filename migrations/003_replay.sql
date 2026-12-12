alter table omni.events add boxes jsonb;
create index replay_window on omni.events(project_id,received desc) where boxes is not null;
