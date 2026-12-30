create extension if not exists pgcrypto;

create table if not exists public.region_servers (
  id text primary key,
  display_name text not null,
  status text not null default 'preparing' check (status in ('open', 'preparing', 'closed')),
  capacity_target integer not null default 100 check (capacity_target between 1 and 1000),
  created_at timestamptz not null default now()
);

insert into public.region_servers (id, display_name, status, capacity_target)
values ('suwon-1', '수원 · 제1채널', 'open', 100)
on conflict (id) do nothing;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null unique,
  gender text not null check (gender in ('male', 'female')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profile_nickname_shape check (
    nickname ~ '^[가-힣A-Za-z0-9]+$'
    and case when nickname ~ '[가-힣]' then length(nickname) between 1 and 6 else length(nickname) between 1 and 10 end
  )
);

create table if not exists public.player_state (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  region_server_id text not null references public.region_servers(id),
  level integer not null default 1 check (level >= 1),
  xp bigint not null default 0 check (xp >= 0),
  coins bigint not null default 0 check (coins >= 0),
  active_tool text not null default 'hoe',
  updated_at timestamptz not null default now()
);

create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  region_server_id text not null references public.region_servers(id),
  name text not null,
  leader_user_id uuid not null references public.profiles(user_id),
  level integer not null default 1 check (level >= 1),
  created_at timestamptz not null default now(),
  unique (region_server_id, name),
  constraint family_name_shape check (
    name ~ '^[가-힣A-Za-z0-9]+$'
    and case when name ~ '[가-힣]' then length(name) between 1 and 6 else length(name) between 1 and 10 end
  )
);

create table if not exists public.family_members (
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  role text not null default 'member' check (role in ('leader', 'member')),
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id),
  unique (user_id)
);

create table if not exists public.plots (
  id text primary key,
  region_server_id text not null references public.region_servers(id),
  plot_group_id text not null,
  x numeric(7,2) not null,
  z numeric(7,2) not null,
  size_m numeric(5,2) not null default 14 check (size_m = 14),
  owner_family_id uuid references public.families(id),
  created_at timestamptz not null default now(),
  unique (region_server_id, x, z)
);

create table if not exists public.resource_inventory (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  location text not null check (location in ('backpack', 'bank')),
  resource_kind text not null check (resource_kind in ('stone', 'brick', 'granite', 'marble')),
  amount integer not null default 0 check (amount between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (user_id, location, resource_kind)
);

create table if not exists public.plot_bricks (
  id uuid primary key default gen_random_uuid(),
  plot_id text not null references public.plots(id) on delete cascade,
  placed_by uuid not null references public.profiles(user_id),
  slot_index integer not null check (slot_index >= 0),
  material text not null check (material in ('stone', 'brick', 'granite', 'marble')),
  created_at timestamptz not null default now(),
  unique (plot_id, slot_index)
);

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  region_server_id text not null references public.region_servers(id),
  channel_kind text not null check (channel_kind in ('server', 'family', 'whisper')),
  sender_user_id uuid not null references public.profiles(user_id),
  family_id uuid references public.families(id),
  recipient_user_id uuid references public.profiles(user_id),
  body text not null check (char_length(body) between 1 and 120),
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id bigint generated always as identity primary key,
  reporter_user_id uuid not null references public.profiles(user_id),
  target_kind text not null check (target_kind in ('user', 'chat', 'family', 'shop', 'plot')),
  target_id text not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

alter table public.region_servers enable row level security;
alter table public.profiles enable row level security;
alter table public.player_state enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.plots enable row level security;
alter table public.resource_inventory enable row level security;
alter table public.plot_bricks enable row level security;
alter table public.chat_messages enable row level security;
alter table public.reports enable row level security;

drop policy if exists region_servers_public_read on public.region_servers;
create policy region_servers_public_read on public.region_servers for select using (true);

drop policy if exists profiles_public_read on public.profiles;
create policy profiles_public_read on public.profiles for select using (true);
drop policy if exists player_state_read_self on public.player_state;
create policy player_state_read_self on public.player_state for select using (auth.uid() = user_id);
drop policy if exists families_public_read on public.families;
create policy families_public_read on public.families for select using (true);
drop policy if exists family_members_public_read on public.family_members;
create policy family_members_public_read on public.family_members for select using (true);
drop policy if exists plots_public_read on public.plots;
create policy plots_public_read on public.plots for select using (true);
drop policy if exists resource_inventory_read_self on public.resource_inventory;
create policy resource_inventory_read_self on public.resource_inventory for select using (auth.uid() = user_id);
drop policy if exists plot_bricks_public_read on public.plot_bricks;
create policy plot_bricks_public_read on public.plot_bricks for select using (true);
drop policy if exists chat_messages_server_read on public.chat_messages;
create policy chat_messages_server_read on public.chat_messages for select using (
  auth.uid() is not null
  and (
    channel_kind = 'server'
    or sender_user_id = auth.uid()
    or recipient_user_id = auth.uid()
    or (
      channel_kind = 'family'
      and family_id is not null
      and exists (
        select 1 from public.family_members member
        where member.family_id = chat_messages.family_id and member.user_id = auth.uid()
      )
    )
  )
);

-- No client INSERT/UPDATE/DELETE policies are provided for economy, plots, bricks,
-- chat or reports. Add authenticated Edge Functions and transactional RPCs first.
