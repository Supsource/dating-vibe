alter table giggle.messages
 add column attachment uuid references giggle.media(id) on delete set null,
 add column quoted integer references giggle.messages(id) on delete set null,
 add column reactions jsonb not null default '{}'::jsonb;
create index message_media on giggle.messages(attachment) where attachment is not null;
create index message_quotes on giggle.messages(quoted) where quoted is not null;
