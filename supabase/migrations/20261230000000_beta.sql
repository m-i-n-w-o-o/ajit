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
-- Fresh project only. No grants from the earlier preview schema are assumed.
alter table public.profiles add column xp bigint not null default 0 check(xp>=0),
 add column tickets int not null default 0 check(tickets>=0),
 add column mined_at timestamptz;
create unique index profile_names on public.profiles(lower(nickname));
create function public.google_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auth.users u join auth.identities i on i.user_id=u.id
 where u.id=auth.uid() and lower(u.email)='nemb.minwoo@gmail.com' and u.email_confirmed_at is not null
 and i.provider='google' and lower(i.identity_data->>'email')=lower(u.email)
 and i.identity_data->>'email_verified'='true' and u.raw_app_meta_data->>'provider'='google')
$$;
create or replace function public.assign_default_admin_role() returns trigger language plpgsql security definer set search_path='' as $$
begin
 new.role:=case when new.id=auth.uid() and public.google_admin() then 'admin' else 'user' end;
 return new;
end $$;
create function public.is_impersonation(value text) returns boolean language sql immutable
 set search_path='' as $$select lower(value)~'(피클|아지트|땅콩|행동|피코|아띠|공식|안내원|보람|다온|소담|윤슬|이든|운영자|관리자|운영진|어드민|admin|gm|시발|씨발|병신|개새끼)'$$;
create or replace function public.check_nickname_policy() returns trigger language plpgsql set search_path='' as $$
begin
 if new.nickname !~ '^[가-힣A-Za-z0-9]{2,8}$' or
    (new.role<>'admin' and public.is_impersonation(new.nickname)) then
   raise exception '사용할 수 없는 닉네임이에요.';
 end if;
 new.updated_at:=now();return new;
end $$;
create trigger trg_profiles_nickname_policy before insert or update of nickname on public.profiles
for each row execute function public.check_nickname_policy();
create function public.guard_profiles_privileged_columns() returns trigger language plpgsql set search_path='' as $$
begin
 if old.role is distinct from new.role then raise exception 'immutable role';end if;
 if current_user in ('authenticated','anon') and
   (to_jsonb(new)-'nickname'-'updated_at') is distinct from (to_jsonb(old)-'nickname'-'updated_at')
 then raise exception 'privileged profile fields';end if;
 return new;
end $$;
create trigger privileged_columns before update on public.profiles for each row execute function public.guard_profiles_privileged_columns();
create trigger trg_profiles_assign_admin before insert on public.profiles
for each row execute function public.assign_default_admin_role();
revoke all on public.profiles,public.inventory,public.families,public.family_members,public.plots,public.auction_bids,public.deals,public.license_passes,public.stunt_scores,public.gm_audit_logs from public,anon,authenticated;
grant select on public.profiles,public.inventory,public.families,public.family_members,public.plots,public.deals,public.license_passes,public.stunt_scores to authenticated;
grant update(nickname) on public.profiles to authenticated;
create policy profiles_read on public.profiles for select to authenticated using(auth.uid()=id);
create policy profiles_update_self_safe on public.profiles for update to authenticated using(auth.uid()=id) with check(auth.uid()=id);
create policy inventory_read on public.inventory for select to authenticated using(auth.uid()=user_id);
create policy families_read on public.families for select to authenticated using(true);
create policy members_read on public.family_members for select to authenticated using(true);
create policy plots_read on public.plots for select to authenticated using(true);
create policy license_read on public.license_passes for select to authenticated using(true);
create policy score_read on public.stunt_scores for select to authenticated using(true);
create policy deals_read on public.deals for select to authenticated using(auth.uid() in(user_a,user_b));
create or replace function public.beta_ready() returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select to_regclass('public.profiles') is not null
  and to_regclass('public.family_members') is not null
  and to_regclass('public.exchange_lots') is not null
  and to_regclass('public.ai_usage') is not null
  and to_regclass('public.stunt_rewards') is not null
  and (select count(distinct p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
        where n.nspname='public' and p.proname in
        ('register_player','my_profile','name_available','skin_ticket','set_face','player_action','equip_player',
         'market_action','race_action','say','consume_ai','close_plots','gm_task','rename_player','bank_move',
         'family_status','family_action','google_admin','beta_ready','box_action')) = 20
$$;
grant execute on function public.beta_ready() to anon, authenticated;
create function public.name_available(nick text) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select not exists(select from profiles where lower(nickname)=lower(nick) and id<>auth.uid())
$$;
create function public.my_profile() returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce((select to_jsonb(p) || jsonb_build_object(
 'items',coalesce((select jsonb_agg(to_jsonb(i)) from inventory i where user_id=p.id and qty>0),'[]'),
 'pack',coalesce((select jsonb_agg(jsonb_build_object('kind',item_id,'amount',qty)) from inventory where user_id=p.id and item_id not like '%:%' and qty>0),'[]'))
 from profiles p where p.id=auth.uid()),jsonb_build_object('role',case when google_admin() then 'admin' else 'user' end))
$$;
create function public.register_player(nick text,look jsonb) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); ids int[]:=array_fill(-1,array[12]);
begin
 if (look->>'gender' in ('male','female') and look->>'hair' ~ '^[01]$' and look->>'skin' ~ '^[0-3]$'
 and look->>'face' ~ '^[01]$' and look->>'top' in ('396','397') and look->>'pants' in ('398','399')
 and look->>'shoes' in ('400','401')) is not true then raise exception 'invalid appearance';end if;
 ids[1]:=(look->>'shoes')::int; ids[2]:=(look->>'top')::int; ids[12]:=(look->>'pants')::int;
 insert into profiles(id,nickname,appearance,equipped) values(u,nick,
   jsonb_build_object('gender',look->>'gender','hair',(look->>'hair')::int,'skin',(look->>'skin')::int,'face',(look->>'face')::int),
   jsonb_build_object('selected',ids,'equipped',array[true,true,true,false,false,false,false,false,false,false,false,true]));
 insert into inventory(user_id,item_id,qty) select u,'i:'||n,1 from unnest(ids) n where n>=0;
end $$;
create function public.skin_ticket(tone integer) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if tone is null then
   update profiles set money=money-30000,tickets=tickets+1 where id=auth.uid() and money>=30000;
 else
   update profiles set tickets=tickets-1,appearance=jsonb_set(appearance,'{skin}',to_jsonb(tone))
   where id=auth.uid() and tickets>0 and tone between 0 and 3 and (appearance->>'skin')::int<>tone;
 end if;
 if not found then raise exception '잔액 또는 변경권을 확인하세요.';end if;
end $$;
create function public.set_face(mood integer) returns void language sql security definer set search_path=public,pg_temp as $$
 update profiles set appearance=jsonb_set(appearance,'{face}',to_jsonb(mood)) where id=auth.uid() and mood between 0 and 11
$$;
create table public.catalog_prices(item text primary key,price bigint not null,weight int not null,slot int);
alter table public.catalog_prices enable row level security;
revoke all on public.catalog_prices from public,anon,authenticated;
insert into catalog_prices values
('weed',3,2264,null),
('stone',8,3000,null),
('bug',12,1100,null),
('brick',25,1800,null),
('ochre',45,900,null),
('blue',45,450,null),
('marble',120,200,null),
('glass',200,100,null),
('crystal',500,25,null),
('beetle',200,30,null),
('stag',200,30,null),
('jewel',200,30,null),
('firefly',200,30,null),
('goldStag',900,5,null),
('rainbow',900,5,null),
('ginseng',6000,10,null),
('gold',7500,10,null),
('legend',9000,11,null),
('i:0',3000,0,0),
('i:1',3000,0,0),
('i:2',3000,0,0),
('i:3',3500,0,1),
('i:4',3500,0,1),
('i:5',3500,0,1),
('i:6',4000,0,2),
('i:7',4000,0,2),
('i:8',4000,0,2),
('i:9',4500,0,3),
('i:10',4500,0,3),
('i:11',4500,0,3),
('i:12',5000,0,4),
('i:13',5000,0,4),
('i:14',5000,0,4),
('i:53',25000,0,6),
('i:54',150000,0,6),
('i:55',3500,0,0),
('i:56',3800,0,1),
('i:57',4100,0,2),
('i:58',4400,0,3),
('i:59',4700,0,4),
('i:60',5000,0,7),
('i:61',5300,0,8),
('i:62',5600,0,9),
('i:63',3500,0,0),
('i:64',3800,0,1),
('i:65',4100,0,2),
('i:66',4400,0,3),
('i:67',4700,0,4),
('i:68',5000,0,7),
('i:69',5300,0,8),
('i:70',5600,0,9),
('i:71',7000,0,0),
('i:72',7300,0,1),
('i:73',7600,0,2),
('i:74',7900,0,3),
('i:75',8200,0,4),
('i:76',8500,0,7),
('i:77',8800,0,8),
('i:78',9100,0,9),
('i:79',7000,0,0),
('i:80',7300,0,1),
('i:81',7600,0,2),
('i:82',7900,0,3),
('i:83',8200,0,4),
('i:84',8500,0,7),
('i:85',8800,0,8),
('i:86',9100,0,9),
('i:87',10500,0,0),
('i:88',10800,0,1),
('i:89',11100,0,2),
('i:90',11400,0,3),
('i:91',11700,0,4),
('i:92',12000,0,7),
('i:93',12300,0,8),
('i:94',12600,0,9),
('i:95',10500,0,0),
('i:96',10800,0,1),
('i:97',11100,0,2),
('i:98',11400,0,3),
('i:99',11700,0,4),
('i:100',12000,0,7),
('i:101',12300,0,8),
('i:102',12600,0,9),
('i:103',14000,0,0),
('i:104',14300,0,1),
('i:105',14600,0,2),
('i:106',14900,0,3),
('i:107',15200,0,4),
('i:108',15500,0,7),
('i:109',15800,0,8),
('i:110',16100,0,9),
('i:111',14000,0,0),
('i:112',14300,0,1),
('i:113',14600,0,2),
('i:114',14900,0,3),
('i:115',15200,0,4),
('i:116',15500,0,7),
('i:117',15800,0,8),
('i:118',16100,0,9),
('i:119',17500,0,0),
('i:120',17800,0,1),
('i:121',18100,0,2),
('i:122',18400,0,3),
('i:123',18700,0,4),
('i:124',19000,0,7),
('i:125',19300,0,8),
('i:126',19600,0,9),
('i:127',17500,0,0),
('i:128',17800,0,1),
('i:129',18100,0,2),
('i:130',18400,0,3),
('i:131',18700,0,4),
('i:132',19000,0,7),
('i:133',19300,0,8),
('i:134',19600,0,9),
('i:135',21000,0,0),
('i:136',21300,0,1),
('i:137',21600,0,2),
('i:138',21900,0,3),
('i:139',22200,0,4),
('i:140',22500,0,7),
('i:141',22800,0,8),
('i:142',23100,0,9),
('i:143',21000,0,0),
('i:144',21300,0,1),
('i:145',21600,0,2),
('i:146',21900,0,3),
('i:147',22200,0,4),
('i:148',22500,0,7),
('i:149',22800,0,8),
('i:150',23100,0,9),
('i:151',24500,0,0),
('i:152',24800,0,1),
('i:153',25100,0,2),
('i:154',25400,0,3),
('i:155',25700,0,4),
('i:156',26000,0,7),
('i:157',26300,0,8),
('i:158',26600,0,9),
('i:159',24500,0,0),
('i:160',24800,0,1),
('i:161',25100,0,2),
('i:162',25400,0,3),
('i:163',25700,0,4),
('i:164',26000,0,7),
('i:165',26300,0,8),
('i:166',26600,0,9),
('i:167',28000,0,0),
('i:168',28300,0,1),
('i:169',28600,0,2),
('i:170',28900,0,3),
('i:171',29200,0,4),
('i:172',29500,0,7),
('i:173',29800,0,8),
('i:174',30100,0,9),
('i:175',28000,0,0),
('i:176',28300,0,1),
('i:177',28600,0,2),
('i:178',28900,0,3),
('i:179',29200,0,4),
('i:180',29500,0,7),
('i:181',29800,0,8),
('i:182',30100,0,9),
('i:183',31500,0,0),
('i:184',31800,0,1),
('i:185',32100,0,2),
('i:186',32400,0,3),
('i:187',32700,0,4),
('i:188',33000,0,7),
('i:189',33300,0,8),
('i:190',33600,0,9),
('i:191',31500,0,0),
('i:192',31800,0,1),
('i:193',32100,0,2),
('i:194',32400,0,3),
('i:195',32700,0,4),
('i:196',33000,0,7),
('i:197',33300,0,8),
('i:198',33600,0,9),
('i:199',35000,0,0),
('i:200',35300,0,1),
('i:201',35600,0,2),
('i:202',35900,0,3),
('i:203',36200,0,4),
('i:204',36500,0,7),
('i:205',36800,0,8),
('i:206',37100,0,9),
('i:207',35000,0,0),
('i:208',35300,0,1),
('i:209',35600,0,2),
('i:210',35900,0,3),
('i:211',36200,0,4),
('i:212',36500,0,7),
('i:213',36800,0,8),
('i:214',37100,0,9),
('i:215',38500,0,0),
('i:216',38800,0,1),
('i:217',39100,0,2),
('i:218',39400,0,3),
('i:219',39700,0,4),
('i:220',40000,0,7),
('i:221',40300,0,8),
('i:222',40600,0,9),
('i:223',38500,0,0),
('i:224',38800,0,1),
('i:225',39100,0,2),
('i:226',39400,0,3),
('i:227',39700,0,4),
('i:228',40000,0,7),
('i:229',40300,0,8),
('i:230',40600,0,9),
('i:231',42000,0,0),
('i:232',42300,0,1),
('i:233',42600,0,2),
('i:234',42900,0,3),
('i:235',43200,0,4),
('i:236',43500,0,7),
('i:237',43800,0,8),
('i:238',44100,0,9),
('i:239',42000,0,0),
('i:240',42300,0,1),
('i:241',42600,0,2),
('i:242',42900,0,3),
('i:243',43200,0,4),
('i:244',43500,0,7),
('i:245',43800,0,8),
('i:246',44100,0,9),
('i:247',45500,0,0),
('i:248',45800,0,1),
('i:249',46100,0,2),
('i:250',46400,0,3),
('i:251',46700,0,4),
('i:252',47000,0,7),
('i:253',47300,0,8),
('i:254',47600,0,9),
('i:255',45500,0,0),
('i:256',45800,0,1),
('i:257',46100,0,2),
('i:258',46400,0,3),
('i:259',46700,0,4),
('i:260',47000,0,7),
('i:261',47300,0,8),
('i:262',47600,0,9),
('i:263',49000,0,0),
('i:264',49300,0,1),
('i:265',49600,0,2),
('i:266',49900,0,3),
('i:267',50200,0,4),
('i:268',50500,0,7),
('i:269',50800,0,8),
('i:270',51100,0,9),
('i:271',49000,0,0),
('i:272',49300,0,1),
('i:273',49600,0,2),
('i:274',49900,0,3),
('i:275',50200,0,4),
('i:276',50500,0,7),
('i:277',50800,0,8),
('i:278',51100,0,9),
('i:375',4000,0,2),
('i:376',4200,0,10),
('i:393',260000,0,6),
('i:394',420000,0,6),
('i:395',750000,0,6);

-- Registration, box and workshop items are never direct purchases.
alter table catalog_prices add column box_tier int check(box_tier between 1 and 5);
insert into catalog_prices(item,price,weight,slot,box_tier) values
('i:15',12000,0,0,1),
('i:16',12000,0,0,1),
('i:17',12000,0,0,1),
('i:18',12500,0,1,1),
('i:19',12500,0,1,1),
('i:20',12500,0,1,1),
('i:21',13000,0,2,1),
('i:22',13000,0,2,1),
('i:23',13000,0,2,1),
('i:24',13500,0,3,1),
('i:25',13500,0,3,1),
('i:26',13500,0,3,1),
('i:27',14000,0,4,1),
('i:28',14000,0,4,1),
('i:29',14000,0,4,1),
('i:30',30000,0,0,2),
('i:31',30000,0,0,2),
('i:32',30000,0,0,2),
('i:33',30500,0,1,2),
('i:34',30500,0,1,2),
('i:35',30500,0,1,2),
('i:36',31000,0,2,2),
('i:37',31000,0,2,2),
('i:38',31000,0,2,2),
('i:39',31500,0,3,2),
('i:40',31500,0,3,2),
('i:41',31500,0,3,2),
('i:42',32000,0,4,2),
('i:43',32000,0,4,2),
('i:44',32000,0,4,2),
('i:279',52500,0,0,4),
('i:280',52800,0,1,4),
('i:281',53100,0,2,4),
('i:282',53400,0,3,4),
('i:283',53700,0,4,4),
('i:284',54000,0,7,4),
('i:285',54300,0,8,4),
('i:286',54600,0,9,4),
('i:287',52500,0,0,4),
('i:288',52800,0,1,4),
('i:289',53100,0,2,4),
('i:290',53400,0,3,4),
('i:291',53700,0,4,4),
('i:292',54000,0,7,4),
('i:293',54300,0,8,4),
('i:294',54600,0,9,4),
('i:295',56000,0,0,4),
('i:296',56300,0,1,4),
('i:297',56600,0,2,4),
('i:298',56900,0,3,4),
('i:299',57200,0,4,4),
('i:300',57500,0,7,4),
('i:301',57800,0,8,4),
('i:302',58100,0,9,4),
('i:303',56000,0,0,4),
('i:304',56300,0,1,4),
('i:305',56600,0,2,4),
('i:306',56900,0,3,4),
('i:307',57200,0,4,4),
('i:308',57500,0,7,4),
('i:309',57800,0,8,4),
('i:310',58100,0,9,4),
('i:311',59500,0,0,4),
('i:312',59800,0,1,4),
('i:313',60100,0,2,4),
('i:314',60400,0,3,4),
('i:315',60700,0,4,4),
('i:316',61000,0,7,4),
('i:317',61300,0,8,4),
('i:318',61600,0,9,4),
('i:319',59500,0,0,4),
('i:320',59800,0,1,4),
('i:321',60100,0,2,4),
('i:322',60400,0,3,4),
('i:323',60700,0,4,4),
('i:324',61000,0,7,4),
('i:325',61300,0,8,4),
('i:326',61600,0,9,4),
('i:327',63000,0,0,5),
('i:328',63300,0,1,5),
('i:329',63600,0,2,5),
('i:330',63900,0,3,5),
('i:331',64200,0,4,5),
('i:332',64500,0,7,5),
('i:333',64800,0,8,5),
('i:334',65100,0,9,5),
('i:335',63000,0,0,5),
('i:336',63300,0,1,5),
('i:337',63600,0,2,5),
('i:338',63900,0,3,5),
('i:339',64200,0,4,5),
('i:340',64500,0,7,5),
('i:341',64800,0,8,5),
('i:342',65100,0,9,5),
('i:343',66500,0,0,5),
('i:344',66800,0,1,5),
('i:345',67100,0,2,5),
('i:346',67400,0,3,5),
('i:347',67700,0,4,5),
('i:348',68000,0,7,5),
('i:349',68300,0,8,5),
('i:350',68600,0,9,5),
('i:351',66500,0,0,5),
('i:352',66800,0,1,5),
('i:353',67100,0,2,5),
('i:354',67400,0,3,5),
('i:355',67700,0,4,5),
('i:356',68000,0,7,5),
('i:357',68300,0,8,5),
('i:358',68600,0,9,5),
('i:359',150000,0,0,null),
('i:360',150000,0,1,null),
('i:361',150000,0,2,null),
('i:362',150000,0,3,null),
('i:363',150000,0,4,null),
('i:364',150000,0,7,null),
('i:365',150000,0,8,null),
('i:366',150000,0,9,null),
('i:367',150000,0,0,null),
('i:368',150000,0,1,null),
('i:369',150000,0,2,null),
('i:370',150000,0,3,null),
('i:371',150000,0,4,null),
('i:372',150000,0,7,null),
('i:373',150000,0,8,null),
('i:374',150000,0,9,null),
('i:377',35000,0,11,3),
('i:378',35000,0,11,3),
('i:379',35000,0,11,3),
('i:380',35000,0,11,3),
('i:381',35000,0,11,3),
('i:382',35000,0,11,3),
('i:383',35000,0,11,3),
('i:384',35000,0,11,3),
('i:385',35000,0,11,3),
('i:386',35000,0,11,3),
('i:387',35000,0,11,3),
('i:388',35000,0,11,3),
('i:389',35000,0,11,3),
('i:390',35000,0,11,3),
('i:391',35000,0,11,3),
('i:392',35000,0,11,3),
('i:396',0,0,1,null),
('i:397',0,0,1,null),
('i:398',0,0,11,null),
('i:399',0,0,11,null),
('i:400',0,0,0,null),
('i:401',0,0,0,null);
insert into catalog_prices(item,price,weight) select 'b:'||i,0,0 from generate_series(1,5) i;
-- All inventory mutations run inside the calling transaction.
create function public.adjust_item(who uuid, item text, quantity int) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if quantity>0 then
  insert into inventory(user_id,item_id,qty) values(who,item,quantity)
  on conflict(user_id,item_id) do update set qty=inventory.qty+excluded.qty,updated_at=now();
 else
  update inventory set qty=qty+quantity,updated_at=now() where user_id=who and item_id=item and qty>=-quantity;
  if not found then raise exception '수량이 부족해요.';end if;
 end if;
end $$;
revoke all on function public.adjust_item from public,anon,authenticated;

create function public.player_action(op text,sku text default '') returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 u uuid:=auth.uid(); p profiles; item catalog_prices; roll int:=floor(random()*10000);
begin
 select * into strict p from profiles where id=u for update;
 if op='mine' then
  if p.mined_at>now()-interval '11 seconds' then raise exception '다음 채굴을 기다려 주세요.';end if;
  select item_id into strict sku from (select cp.item as item_id,sum(weight) over(order by cp.item) total from catalog_prices cp where weight>0) s where total>roll order by total limit 1;
  perform adjust_item(u,sku,1);
  update profiles set mined_at=now(),xp=xp+1 where id=u;
 else
  select * into strict item from catalog_prices where catalog_prices.item=sku;
  if op='sell' and item.weight>0 then
   perform adjust_item(u,sku,-1);
   update profiles set money=money+item.price where id=u;
  elsif op='buy' and item.slot is not null and item.price>0 and coalesce((item.flags->>'shop')::boolean,true) then
   if item.slot=6 and sku<>'i:53' and not p.has_motorcycle_license then raise exception '오토바이 면허를 먼저 취득하세요.';end if;
   if p.money<item.price then raise exception '잔액이 부족해요.';end if;
   update profiles set money=money-item.price where id=u;
   perform adjust_item(u,sku,1);
  else raise exception '허용되지 않는 요청이에요.';
  end if;
 end if;
 return my_profile()||jsonb_build_object('reward',sku);
end $$;

create function public.equip_player(ids int[],active boolean[]) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if ids is null or active is null or array_dims(ids)<>'[1:12]' or array_dims(active)<>'[1:12]'
   or cardinality(ids)<>12 or cardinality(active)<>12 or array_position(ids,null) is not null
   or array_position(active,null) is not null or -1>any(ids) or exists(
   select from unnest(ids) with ordinality v(item_no,slot_no) where v.item_no>=0 and not exists(
    select from inventory i join catalog_prices c on c.item=i.item_id
    where i.user_id=auth.uid() and i.qty>0 and c.slot=v.slot_no-1 and i.item_id='i:'||v.item_no))
 then raise exception '장비를 확인해 주세요.';end if;
 update profiles set equipped=jsonb_build_object('selected',ids,'equipped',active) where id=auth.uid();
end $$;

create table public.exchange_lots(id uuid primary key default gen_random_uuid(), seller uuid references profiles not null,
 item text not null, current_price bigint not null, bidder uuid references profiles, ends timestamptz default now()+interval '24 hours');
alter table public.exchange_lots enable row level security;
grant select on public.exchange_lots to authenticated;
create policy public_list on public.exchange_lots for select to authenticated using(true);
revoke insert,update,delete,truncate,references,trigger on exchange_lots from public,anon,authenticated;
create function public.market_action(op text, target uuid default null, sku text default null, amount bigint default 0) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); a exchange_lots; d deals; own boolean; f uuid; k text;
begin
 if u is null then raise exception 'login required';end if;
 perform pg_advisory_xact_lock(21134);
 perform close_plots(date_trunc('month',now(),'Asia/Seoul'));
 update deals set status='expired' where status='open' and expires_at<=now();
 for a in select * from exchange_lots where ends<=now() for update loop
  perform adjust_item(coalesce(a.bidder,a.seller),a.item,1);
  if a.bidder is not null then update profiles set money=money+floor(a.current_price*.95) where id=a.seller;end if;
  delete from exchange_lots where id=a.id;
 end loop;
 if op='refresh' then return;end if;
 if op='list' and amount>=1 and exists(select from catalog_prices where item=sku and amount>=ceil(price*.30)) then
  perform adjust_item(u,sku,-1);
  insert into exchange_lots(seller,item,current_price) values(u,sku,amount);
 elsif op='bid' then
  select * into strict a from exchange_lots where id=target and seller<>u and ends>now() for update;
  if amount is null or amount<a.current_price+greatest(100,ceil(a.current_price*.05)) then raise exception '최소 입찰액을 확인하세요.';end if;
  update profiles set money=money+a.current_price where id=a.bidder;
  update profiles set money=money-amount where id=u;
  update exchange_lots set current_price=amount,bidder=u,ends=ends+case when ends-now()<interval '5 minutes' then interval '5 minutes' else interval '0' end where id=target;
 elsif op='invite' and u<>target then
  if exists(select from deals where status='open' and (u in(user_a,user_b) or target in(user_a,user_b))) then raise exception '거래 중이에요.';end if;
  insert into deals(user_a,user_b) values(u,target);
 elsif op in ('cancel','offer','approve') then
  select * into strict d from deals where id=target and status='open' and u in (user_a,user_b) for update;
  own:=d.user_a=u;
  if op='cancel' then update deals set status='cancelled' where id=target;return;end if;
  if op='offer' then
   if amount not between 1 and 1000000 or not exists(select from inventory where user_id=u and item_id=sku and qty>=amount) then raise exception '보유 수량을 확인해 주세요.';end if;
   update deals set approve_a=false,approve_b=false,
    offer_a=case when own then jsonb_build_object(sku,amount) else offer_a end,
    offer_b=case when not own then jsonb_build_object(sku,amount) else offer_b end where id=target;
  else
   if sku is distinct from md5(d.offer_a::text||d.offer_b::text) then raise exception '조건 변경 · 다시 확인하세요.';end if;
   update deals set approve_a=approve_a or own,approve_b=approve_b or not own where id=target returning * into d;
   if d.approve_a and d.approve_b then
    for k in select jsonb_object_keys(d.offer_a) loop
      perform adjust_item(d.user_a,k,-(d.offer_a->>k)::int);perform adjust_item(d.user_b,k,(d.offer_a->>k)::int);
    end loop;
    for k in select jsonb_object_keys(d.offer_b) loop
      perform adjust_item(d.user_b,k,-(d.offer_b->>k)::int);perform adjust_item(d.user_a,k,(d.offer_b->>k)::int);
    end loop;
    update deals set status='done' where id=target;
   end if;
  end if;
 elsif op='family' and sku ~ '^[가-힣A-Za-z0-9]{2,16}$' and not exists(select from family_members where user_id=u) then
  if is_impersonation(sku) and not exists(select from profiles where id=u and role='admin') then raise exception '사용할 수 없는 팸명이에요.';end if;
  update profiles set money=money-50000 where id=u;
  insert into families(name,owner_id) values(sku,u) returning id into f;
  insert into family_members(family_id,user_id,can_build) values(f,u,true);
 elsif op='plot' and amount>=10000 and sku::int between 1 and 50 then
  select id into strict f from families where owner_id=u;
  if exists(select from auction_bids where family_id=f and plot_no=sku::int) or (select count(*) from auction_bids where family_id=f)>=3 then raise exception '최대 3지망까지 가능해요.';end if;
  insert into plots(plot_no) values(sku::int) on conflict do nothing;
  update profiles set money=money-amount where id=u;
  insert into auction_bids(family_id,plot_no,bid_amount,preference) values(f,sku::int,amount,(select count(*)+1 from auction_bids where family_id=f));
 else raise exception '요청을 확인해 주세요.';end if;
end $$;
alter table deals add column revision text generated always as (md5(offer_a::text||offer_b::text)) stored;
create function public.box_action(op text,tier int default null,design text default null,
  pos_x double precision default null,pos_z double precision default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
 u uuid:=auth.uid(); p profiles; recipe jsonb; fee int; reward text; k text; need int; used int;
begin
 select * into strict p from profiles where id=u for update;
 if op='workshop' then
  -- Local axes after rotating the shop on the west side of the avenue.
  if (design ~ '^i:(359|36[0-9]|37[0-4])$' and pos_x is not null and pos_z is not null and
    least(greatest(abs(pos_x+27)-6,0)^2+greatest(abs(pos_z-6)-7.5,0)^2,
          (pos_x+19.05)^2+(pos_z-7.65)^2)<=49) is not true then
    raise exception '상점 위치와 제작 대상을 확인하세요.';
  end if;
  foreach k in array array['crystal','gold','ginseng','goldStag','rainbow','legend'] loop
   perform adjust_item(u,k,-3);
  end loop;
  reward:=design;
 elsif tier is null or tier not between 1 and 5 then raise exception 'invalid tier';
 elsif op='craft' then
  select cost,materials::jsonb into strict fee,recipe from (values
   (1,10000,'{"brick":150}'),(2,25000,'{"brick":100,"ochre":100}'),
   (3,28000,'{"ochre":100,"blue":100,"bug":5}'),
   (4,51000,'{"blue":2,"marble":2,"glass":1,"insects":1,"ginseng":1}'),
   (5,46000,'{"crystal":2,"gold":1,"insects":2,"ginseng":2}')
  ) as v(no,cost,materials) where no=tier;
  if p.money<fee then raise exception '잔액이 부족해요.';end if;
  for k,need in select key,value::int from jsonb_each_text(recipe-'insects') loop
   perform adjust_item(u,k,-need);
  end loop;
  need:=coalesce((recipe->>'insects')::int,0);
  foreach k in array array['beetle','stag','jewel','firefly','goldStag','rainbow','legend'] loop
   exit when need=0;
   select least(need,qty) into used from inventory where user_id=u and item_id=k for update;
   if used>0 then perform adjust_item(u,k,-used); need:=need-used; end if;
  end loop;
  if need>0 then raise exception '희귀 곤충이 부족해요.';end if;
  update profiles set money=money-fee where id=u;
  reward:='b:'||tier;
 elsif op='open' then
  perform adjust_item(u,'b:'||tier,-1);
  select item into strict reward from catalog_prices where box_tier=tier order by random() limit 1;
 else raise exception 'invalid operation';end if;
 perform adjust_item(u,reward,1);
 return my_profile()||jsonb_build_object('reward',reward);
end $$;

create table public.sessions_race(
 user_id uuid primary key references profiles, stunt boolean not null, bike text,
 token uuid unique not null default gen_random_uuid(), started timestamptz not null default now(),
 checkpoint int not null default 0, checked_at timestamptz not null default now(),
 guest uuid references profiles, passenger uuid unique references profiles, confirmed_at timestamptz,
 dismounted boolean not null default false, check(passenger<>user_id));
create table public.stunt_rewards(
 id uuid primary key,driver_id uuid not null references profiles, passenger_id uuid not null references profiles,
 amount bigint not null check(amount=50000),week_key text not null, awarded_at timestamptz not null default now());
create index rewards_by_driver on stunt_rewards(driver_id,awarded_at);
alter table public.sessions_race enable row level security;
alter table public.stunt_rewards enable row level security;
revoke all on sessions_race,stunt_rewards from public,anon,authenticated,service_role;

create function public.race_action(op text,bike text default null,duo boolean default false,
 run_id uuid default null,stage int default null,guest_id uuid default null,driver uuid default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); p profiles; r sessions_race; ms bigint; paired boolean; prize int:=0;
 wk text:=to_char((now() at time zone 'Asia/Seoul')+interval '4 hours','IYYY-IW');
 msg text:='완주 기록 저장';
begin
 -- duo is retained for older callers but never authorizes a ride.
 select * into strict p from profiles where id=u for update;
 if op='start' then
  if bike is not null and (not p.has_motorcycle_license or bike not in ('i:54','i:393','i:394','i:395') or not exists(select from inventory where user_id=u and item_id=bike and qty>0)) then raise exception '면허와 오토바이가 필요해요.';end if;
  if guest_id=u or (guest_id is not null and bike is null) then raise exception '잘못된 동승자';end if;
  if p.money<1000 then raise exception '접수비 1,000원이 필요해요.';end if;
  delete from sessions_race where user_id=u;
  update profiles set money=money-1000 where id=u;
  insert into sessions_race(user_id,stunt,bike,guest) values(u,bike is not null,bike,guest_id) returning * into r;
  return jsonb_build_object('token',r.token);
 elsif op='cancel' then
  delete from sessions_race where user_id=u and (run_id is null or token=run_id);
  return '{}';
 elsif op in ('ride','leave') then
  delete from sessions_race where passenger=u and started<now()-interval '60 seconds';
  select * into strict r from sessions_race where token=run_id and stunt and guest=u and user_id=driver and user_id<>u for update;
  if op='leave' then
   update sessions_race set passenger=null,dismounted=true where token=r.token;
  elsif not r.dismounted and r.started>=now()-interval '60 seconds' and (r.checkpoint=0 or r.passenger=u) then
   update sessions_race set passenger=u,confirmed_at=now() where token=r.token;
  else raise exception '동승 확인 시간이 지났어요.';end if;
  return '{}';
 end if;
 select * into strict r from sessions_race where user_id=u and token=run_id for update;
 ms:=floor(extract(epoch from (now()-r.started))*1000);
 if ms>60000 then raise exception '시간 초과';end if;
 if op='checkpoint' then
  if stage is distinct from r.checkpoint+1 or stage>4 or
     now()-r.checked_at < (case when r.stunt then interval '150 milliseconds' else interval '4 seconds' end)
     or ms < stage*(case when r.stunt then 450 else 6000 end) then raise exception '주행 구간을 확인하세요.';end if;
  update sessions_race set checkpoint=stage,checked_at=now() where token=r.token;
  return '{}';
 elsif op<>'finish' or op is null or r.checkpoint<>4 then raise exception '완주 증거가 부족해요.';end if;
 if r.stunt then
  if not p.has_motorcycle_license or not exists(select from inventory where user_id=u and item_id=r.bike and qty>0) then raise exception '면허 또는 기종 오류';end if;
  paired:=r.passenger is not null and not r.dismounted and r.confirmed_at>=now()-interval '2 seconds';
  insert into stunt_scores(week_key,user_id,nickname,bike_id,is_duo,elapsed_ms)
    values(wk,u,p.nickname,r.bike,paired,ms);
  if not paired or r.bike<>'i:395' then msg:='완주 · 슈퍼바이크 2인 탑승 조건 미충족';
  elsif exists(select from stunt_rewards where driver_id=u and awarded_at>now()-interval '1 hour') then
   msg:='2인 완주 · 1시간 보상 대기 중';
  else
   prize:=50000;msg:='2인 완주 +50,000원';
   insert into stunt_rewards values(r.token,u,r.passenger,prize,wk,now());
   update profiles set money=money+prize where id=u;
  end if;
 else
  insert into license_passes(user_id,nickname,elapsed_ms) values(u,p.nickname,ms);
  update profiles set has_motorcycle_license=true where id=u;
  msg:='오토바이 면허 합격!';
 end if;
 delete from sessions_race where token=r.token;
 return my_profile()||jsonb_build_object('reward',prize,'message',msg);
end $$;
do $$declare fn text;
begin
 foreach fn in array array['register_player','my_profile','name_available','skin_ticket','set_face','player_action','equip_player','market_action','race_action','box_action','google_admin'] loop
  execute format('revoke all on function public.%I from public,anon',fn);
  execute format('grant execute on function public.%I to authenticated',fn);
 end loop;
end $$;

create table public.channel_messages(
 id bigint generated always as identity primary key, channel text not null, sender uuid not null references profiles,
 name text not null, body text not null check(length(body) between 1 and 120),
 room text not null, recipient text, family uuid, sent_at timestamptz not null default now());
alter table public.channel_messages enable row level security;
revoke all on public.channel_messages from public,anon,authenticated;
grant select on public.channel_messages to authenticated;
create policy messages_read on public.channel_messages for select to authenticated using(
 channel=(select channel_code from profiles where id=auth.uid()) and
 (room='전체' or sender=auth.uid() or (room='귓속말' and recipient=(select nickname from profiles where id=auth.uid()))
 or (room='팸채팅' and family in(select family_id from family_members where user_id=auth.uid()))));
create function public.say(room_name text,body_text text,recipient_name text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 insert into channel_messages(channel,sender,name,body,room,recipient,family)
 select channel_code,id,nickname,body_text,room_name,recipient_name,(select family_id from family_members where user_id=auth.uid() limit 1)
 from profiles where id=auth.uid() and room_name in ('전체','귓속말','팸채팅');
end $$;
revoke all on function public.say from public,anon;
grant execute on function public.say to authenticated;
do $$begin
 if exists(select from pg_publication where pubname='supabase_realtime') then
  alter publication supabase_realtime add table public.channel_messages,public.deals,public.plots,public.stunt_scores,public.license_passes;
 end if;
end $$;
