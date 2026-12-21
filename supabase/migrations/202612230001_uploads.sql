-- Retain legacy IDs for referential integrity. Only uploaded images enter discovery.
alter table giggle.memes add column asset uuid unique,
 add column digest text unique,
 add column published timestamptz,
 add constraint uploaded_card check (asset is null or
   (digest is not null and published is not null and tags[1]<>tags[2]));
create sequence giggle.upload_ids start with 10020 owned by giggle.memes.id;
alter table giggle.memes alter column id set default nextval('giggle.upload_ids');
create index live_cards on giggle.memes(id) where asset is not null;
do $$
begin
 if exists(select from pg_roles where rolname='giggle_api') then
 grant usage on sequence giggle.upload_ids to giggle_api;
 grant insert(caption,punchline,tags,prop,asset,digest,published) on giggle.memes to giggle_api;
 create policy upload_card on giggle.memes for insert to giggle_api with check(asset is not null);
 end if;
end $$;
alter table giggle.memes drop constraint memes_check,
 add constraint card_metadata check(asset is null or
 (caption is not null and tags is not null and cardinality(tags)=2));
