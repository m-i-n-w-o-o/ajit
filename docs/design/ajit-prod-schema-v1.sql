-- 아지트(AJIT) ajit-prod (oxgqdzzwwjbybburqxkf) 클린 온라인 스키마 v1 (초안)
-- 2026-12-30 · #211 회원가입(소셜 4종+이메일) · 0원 시작 · 서버 권위 · RLS 적용
-- 주의: 실제 DB 적용 전 검토 후 Supabase SQL Editor/Migration으로 실행

create extension if not exists pgcrypto;

-- 1) 유저 프로필 (닉네임 중복 방지 + 사칭 차단 + 0원 시작)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text unique not null,
  role text not null default 'user' check (role in ('user', 'admin')),
  money bigint not null default 0 check (money >= 0),
  has_motorcycle_license boolean not null default false,
  equipped jsonb not null default '{}'::jsonb,
  appearance jsonb not null default '{}'::jsonb,
  channel_code text not null default 'suwon-gwonseon',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 사칭 금지어 트리거 (운영자 예외)
create or replace function public.check_nickname_policy()
returns trigger language plpgsql as $$
declare
  normalized text := lower(regexp_replace(new.nickname, '\s+', '', 'g'));
begin
  if new.role <> 'admin' then
    if normalized ~ '(아지트|땅콩|행동|운영자|관리자|어드민|admin|피코|아띠|gm)' then
      raise exception '사용할 수 없는 닉네임입니다.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_nickname_policy on public.profiles;
create trigger trg_profiles_nickname_policy
before insert or update of nickname on public.profiles
for each row execute function public.check_nickname_policy();

-- 운영자 계정 자동 지정 (Google: nemb.minwoo@gmail.com)
create or replace function public.assign_default_admin_role()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  user_email text;
begin
  select lower(email) into user_email from auth.users where id = new.id;
  if user_email = 'nemb.minwoo@gmail.com' then
    new.role := 'admin';
  else
    new.role := 'user';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_assign_admin on public.profiles;
create trigger trg_profiles_assign_admin
before insert on public.profiles
for each row execute function public.assign_default_admin_role();

-- 2) 인벤토리 (서버 권위)
create table if not exists public.inventory (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null,
  qty integer not null default 0 check (qty >= 0),
  updated_at timestamptz not null default now(),
  unique (user_id, item_id)
);

-- 3) 팸(가족) & 멤버 & 창고
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  owner_id uuid not null references public.profiles(id),
  warehouse jsonb not null default '{}'::jsonb,
  rename_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.family_members (
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  can_build boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);

-- 4) 부지(1~50) & 월간 경매
create table if not exists public.plots (
  plot_no integer primary key check (plot_no between 1 and 50),
  family_id uuid references public.families(id) on delete set null,
  winning_bid bigint not null default 0,
  building_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.auction_bids (
  id bigserial primary key,
  plot_no integer not null references public.plots(plot_no),
  family_id uuid not null references public.families(id) on delete cascade,
  preference integer not null check (preference between 1 and 3),
  bid_amount bigint not null check (bid_amount >= 10000),
  created_at timestamptz not null default now()
);

-- 5) 1:1 거래 (TTL 5분)
create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles(id),
  user_b uuid not null references public.profiles(id),
  offer_a jsonb not null default '{}'::jsonb,
  offer_b jsonb not null default '{}'::jsonb,
  approve_a boolean not null default false,
  approve_b boolean not null default false,
  status text not null default 'open' check (status in ('open','done','cancelled','expired')),
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  created_at timestamptz not null default now()
);

-- 6) 오토바이 면허 시험 최근 합격자 기록 (#208)
create table if not exists public.license_passes (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  nickname text not null,
  elapsed_ms integer not null check (elapsed_ms > 0 and elapsed_ms <= 60000),
  passed_at timestamptz not null default now()
);

-- 7) 88열차 묘기 대회 주간 순위 (#209, 매주 일요일 20:00 마감)
create table if not exists public.stunt_scores (
  id bigserial primary key,
  week_key text not null, -- 예: '2026-W53'
  user_id uuid not null references public.profiles(id) on delete cascade,
  nickname text not null,
  bike_id text not null,
  is_duo boolean not null default false,
  elapsed_ms integer not null check (elapsed_ms > 0),
  created_at timestamptz not null default now()
);

-- 8) 운영자 AI 감사 로그 (#202)
create table if not exists public.gm_audit_logs (
  id bigserial primary key,
  admin_id uuid not null references public.profiles(id),
  prompt_text text not null,
  action_name text not null,
  args jsonb not null default '{}'::jsonb,
  before_snapshot jsonb,
  after_snapshot jsonb,
  reverted boolean not null default false,
  created_at timestamptz not null default now()
);

-- RLS 기본 활성화
alter table public.profiles enable row level security;
alter table public.inventory enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.plots enable row level security;
alter table public.auction_bids enable row level security;
alter table public.deals enable row level security;
alter table public.license_passes enable row level security;
alter table public.stunt_scores enable row level security;
alter table public.gm_audit_logs enable row level security;

-- 공개 조회(기본 안전 정책) · 본인 쓰기 제한(경제/지갑은 RPC/Edge Function 전용 권장)
create policy "profiles_read_all" on public.profiles for select using (true);
create policy "profiles_update_self_safe" on public.profiles for update using (auth.uid() = id);
create policy "inventory_read_self" on public.inventory for select using (auth.uid() = user_id);
create policy "families_read_all" on public.families for select using (true);
create policy "family_members_read_all" on public.family_members for select using (true);
create policy "plots_read_all" on public.plots for select using (true);
create policy "license_passes_read_all" on public.license_passes for select using (true);
create policy "stunt_scores_read_all" on public.stunt_scores for select using (true);
create policy "deals_read_participant" on public.deals for select using (auth.uid() in (user_a, user_b));
create policy "gm_audit_admin_only" on public.gm_audit_logs for all using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);
