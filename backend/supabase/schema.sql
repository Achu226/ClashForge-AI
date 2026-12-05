-- ClashForge user data in Supabase. Only the War Room backend (laptop, secret key) reads and writes these tables:
-- RLS is on with no policies, so the public (publishable/anon) key sees nothing. user_id = the Firebase uid.

create table if not exists public.app_users (
  id text primary key,
  email text,
  name text,
  photo_url text,
  created_at timestamptz not null default now(),
  last_login_at timestamptz not null default now()
);

create table if not exists public.linked_accounts (   -- Clash of Clans accounts and their last fetched player data
  user_id text not null references public.app_users(id) on delete cascade,
  tag text not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, tag)
);

create table if not exists public.village_huds (      -- bubble readings of the home village
  user_id text not null references public.app_users(id) on delete cascade,
  upload_id text not null,
  payload jsonb not null,
  created_at timestamptz not null,
  primary key (user_id, upload_id)
);

create table if not exists public.attack_reviews (
  review_id text primary key,
  user_id text not null references public.app_users(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null
);

create table if not exists public.battle_runs (       -- battle plans from the 5 agents
  run_id text primary key,
  user_id text not null references public.app_users(id) on delete cascade,
  filename text not null,
  payload jsonb not null,
  created_at timestamptz not null
);

create table if not exists public.village_profiles (
  user_id text not null references public.app_users(id) on delete cascade,
  profile_id text not null,
  payload jsonb not null,
  updated_at timestamptz not null,
  primary key (user_id, profile_id)
);

create table if not exists public.village_runs (
  run_id text primary key,
  user_id text not null references public.app_users(id) on delete cascade,
  profile_id text not null,
  payload jsonb not null,
  created_at timestamptz not null
);

create index if not exists village_huds_user_time on public.village_huds (user_id, created_at desc);
create index if not exists attack_reviews_user_time on public.attack_reviews (user_id, created_at desc);
create index if not exists battle_runs_user_time on public.battle_runs (user_id, created_at desc);
create index if not exists village_runs_user_time on public.village_runs (user_id, profile_id, created_at desc);

alter table public.app_users enable row level security;
alter table public.linked_accounts enable row level security;
alter table public.village_huds enable row level security;
alter table public.attack_reviews enable row level security;
alter table public.battle_runs enable row level security;
alter table public.village_profiles enable row level security;
alter table public.village_runs enable row level security;
