alter table giggle.memes add column removed boolean not null default false,
 add column edits integer not null default 0;
do $$
begin
 if exists(select from pg_roles where rolname='giggle_api') then
 grant update(tags,removed,edits) on giggle.memes to giggle_api;
 create policy manage_upload on giggle.memes for update to giggle_api using(asset is not null) with check(asset is not null);
 end if;
end $$;
