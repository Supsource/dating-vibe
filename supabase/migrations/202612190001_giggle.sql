-- Access through the API's database connection only.
create schema giggle;
revoke all on schema giggle from public, anon, authenticated;

create table giggle.profiles (
 uid uuid primary key references auth.users on delete cascade,
 profile jsonb not null,
 preferences jsonb not null default '{"min":"18","max":"100","distance":"50"}',
 alerts boolean not null default true,
 visible boolean not null default true,
 activity boolean not null default true,
 seen timestamptz not null default now(),
 queued timestamptz
);
create table giggle.media (
 id uuid primary key,
 owner uuid not null references giggle.profiles on delete cascade,
 kind text not null check (kind in ('photo','voice')),
 created timestamptz not null default now()
);
create index media_owner on giggle.media(owner);
create table giggle.reactions (
 seq serial primary key,
 uid uuid not null references giggle.profiles on delete cascade,
 meme integer not null check (meme between 0 and 19),
 liked boolean not null,
 unique(uid,meme)
);
create index shared_likes on giggle.reactions(meme,uid) where liked;
create table giggle.rooms (
 id serial primary key,
 a uuid not null references giggle.profiles on delete cascade,
 b uuid not null references giggle.profiles on delete cascade,
 blind boolean not null,
 reveal_a boolean not null default false,
 reveal_b boolean not null default false,
 ended boolean not null default false,
 cause integer references giggle.reactions on delete set null,
 check(a<b),
 unique(a,b)
);
alter sequence giggle.rooms_id_seq restart with 100;
create index rooms_b on giggle.rooms(b);
create table giggle.messages (
 id serial primary key,
 room integer not null references giggle.rooms on delete cascade,
 sender uuid not null references giggle.profiles on delete cascade,
 body text not null,
 meme integer check(meme between 0 and 19),
 reply jsonb,
 sent timestamptz not null default now(),
 seen boolean not null default false
);
create index room_history on giggle.messages(room,id desc);
create table giggle.safety (
 room integer not null references giggle.rooms on delete cascade,
 actor uuid not null references giggle.profiles on delete cascade,
 blocked boolean not null default false,
 report text,
 updated timestamptz not null default now(),
 primary key(room,actor)
);
alter table giggle.profiles enable row level security;
alter table giggle.media enable row level security;
alter table giggle.rooms enable row level security;
alter table giggle.reactions enable row level security;
alter table giggle.messages enable row level security;
alter table giggle.safety enable row level security;
