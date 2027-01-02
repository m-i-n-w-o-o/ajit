-- Operator-only incremental upgrade 39d5b36 -> 1a61379. Never part of automatic deployment.
-- Do not use on unknown or partially migrated schemas. Test in a disposable clone.
-- Stop client writes and finish races first. Rehearse with ROLLBACK before approval.
begin;
set local search_path=public,pg_temp;
set local lock_timeout='3s';
set local statement_timeout='60s';
lock table public.sessions_race, public.catalog_prices in access exclusive mode;
do $guard$
declare f record;
begin
 if to_regclass('public.stunt_rewards') is not null
    or exists(select from information_schema.columns where table_schema='public' and
        ((table_name='sessions_race' and column_name in ('token','checkpoint','guest','checked_at','passenger','confirmed_at','dismounted'))
        or (table_name='catalog_prices' and column_name='box_tier')))
    or not exists(select from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='family_left_at')
    or to_regprocedure('public.family_status()') is null then
   raise exception 'Unexpected version: inspect schema before migration';end if;
 if exists(select from sessions_race where started>=now()-interval '65 seconds' or started is null) then
   raise exception 'Active or unrecognized session; stop races and retry later';end if;
 for f in select * from (values
 ('beta_ready','c3217d3441e0a7e5de42e3955cd32e94','05f42e16db233290db2f62239b8b6270'),
 ('race_action','416090bfb20fcd31e914bdcdc1b1af67','6c19bb41d2242e49eaed028250a721c3'),
 ('box_action',null,'b7a590862d388aac78b50043b6caa5da'),
 ('register_player','52b8ea4978bae65826496d6345162648','231c416e5bbb1589105c5c5587965add'),
 ('equip_player','3997375474f10733a260a0cc55b5ca2d','67b941b54b37ecc2c3adbcbd555672d2'),
 ('market_action','1887077f0217ae5085fab71ee454f4a9','917c9c7ac9aa6d246bca7272a8323a29'),
 ('check_nickname_policy','e2df817be01bd98c9d869af4568cfedf','aebd0ee04530d7cf21c8ccd7730b7be7'),
 ('is_impersonation',null,'1fa54708e43e12b0beb1830374e145b9'),
 ('player_action','79364c89094b3a87c517e009665f97b3','d3fec122c9c99df231de6ff5f112d7ed'),
 ('gm_task','c44b8afd8d28403676f63320e5a1b4a3','ea9a754298a9c8c9bd6313ec3010c87b')
 ) as baseline(name,previous,target) loop
  if (select count(*) from pg_proc where pronamespace='public'::regnamespace and proname=f.name)
      <> (case when f.previous is null then 0 else 1 end)
     or exists(select from pg_proc p where p.pronamespace='public'::regnamespace and p.proname=f.name
       and md5(replace(p.prosrc,chr(13),'')) is distinct from f.previous)
  then raise exception 'Unexpected function: % (missing, overload, or custom definition)', f.name;end if;
 end loop;
end $guard$;

-- Keep an exact multiset of existing records only inside this transaction.
lock table profiles, inventory, families, family_members, plots, auction_bids, deals, exchange_lots, license_passes, stunt_scores, gm_audit_logs in share mode;
create temporary view ajit_assets as
select 'profiles' as source,to_jsonb(r) as payload from public.profiles r
union all
select 'inventory' as source,to_jsonb(r) as payload from public.inventory r
union all
select 'families' as source,to_jsonb(r) as payload from public.families r
union all
select 'family_members' as source,to_jsonb(r) as payload from public.family_members r
union all
select 'plots' as source,to_jsonb(r) as payload from public.plots r
union all
select 'auction_bids' as source,to_jsonb(r) as payload from public.auction_bids r
union all
select 'deals' as source,to_jsonb(r) as payload from public.deals r
union all
select 'exchange_lots' as source,to_jsonb(r) as payload from public.exchange_lots r
union all
select 'license_passes' as source,to_jsonb(r) as payload from public.license_passes r
union all
select 'stunt_scores' as source,to_jsonb(r) as payload from public.stunt_scores r
union all
select 'gm_audit_logs' as source,to_jsonb(r) as payload from public.gm_audit_logs r
union all
select 'sessions_race',jsonb_build_array(user_id,stunt,bike,started) from public.sessions_race;
create temporary table ajit_before on commit drop as select * from pg_temp.ajit_assets;


-- No historical grants, skins, balances or inventory are rewritten.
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
update catalog_prices set flags=flags||'{"shop":false}'::jsonb
where box_tier is not null or item ~ '^b:[1-5]$|^i:(359|36[0-9]|37[0-4]|39[6-9]|40[01])$';
alter table sessions_race
 add column token uuid not null unique default gen_random_uuid(),
 add column checkpoint int not null default 0,
 add column checked_at timestamptz not null default now(),
 add column guest uuid references profiles,
 add column passenger uuid unique references profiles,
 add column confirmed_at timestamptz,
 add column dismounted boolean not null default false,
 add check(passenger<>user_id);
alter table sessions_race alter column started set not null;
create table public.stunt_rewards(
 id uuid primary key,driver_id uuid not null references profiles, passenger_id uuid not null references profiles,
 amount bigint not null check(amount=50000),week_key text not null, awarded_at timestamptz not null default now());
create index rewards_by_driver on stunt_rewards(driver_id,awarded_at);
alter table public.sessions_race enable row level security;
alter table public.stunt_rewards enable row level security;
revoke all on sessions_race,stunt_rewards from public,anon,authenticated,service_role;
revoke insert,update,delete,truncate,references,trigger on exchange_lots from public,anon,authenticated;
revoke all on public.channel_messages from public,anon,authenticated;
grant select on public.channel_messages to authenticated;
create or replace function public.register_player(nick text,look jsonb) returns void language plpgsql security definer set search_path=public,pg_temp as $$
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
create or replace function public.player_action(op text,sku text default '') returns jsonb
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
create or replace function public.equip_player(ids int[],active boolean[]) returns void language plpgsql security definer set search_path=public,pg_temp as $$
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
create or replace function public.market_action(op text, target uuid default null, sku text default null, amount bigint default 0) returns void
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
create or replace function public.gm_task(op text, task bigint, params jsonb, prompt text) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 u uuid:=auth.uid(); a gm_audit_logs; fn text:=params->>'fn'; v jsonb; old_v jsonb; new_v jsonb;
 dest uuid; sku text; n int; lot int; undo boolean:=op='undo';
begin
 if not exists(select from profiles where id=u and role='admin') or not google_admin() then raise exception 'forbidden';end if;
 perform pg_advisory_xact_lock(21134);
 if op='plan' then
  if fn is null or fn not in ('buildHouse','clearPlot','grantMoney','grantItem','setItemDistribution','closeAuction','sendNotice')
     or length(prompt)>120 or length(params::text)>1024 then raise exception 'invalid';end if;
  insert into gm_audit_logs(admin_id,prompt_text,action_name,args) values(u,prompt,fn,params) returning id into task;
  return jsonb_build_object('planId',task::text,'fn',fn,'summary',fn||' · '||(params-'fn')::text);
 end if;
 select * into strict a from gm_audit_logs where id=task and admin_id=u and not reverted for update;
 if op is null or op not in ('apply','undo') or undo<>(a.applied_at is not null) or now()>a.created_at+interval '5 minutes' then raise exception 'stale';end if;
 fn:=a.action_name;v:=a.args;sku:=v->>'itemId';
 if fn in ('grantMoney','grantItem') then
   select id into strict dest from profiles where nickname=v->>'userId' or id::text=v->>'userId' for update;
   if fn='grantMoney' then
    n:=(v->>'amount')::int;
    if n is null or n=0 or abs(n)>10000000 then raise exception 'amount';end if;
    select to_jsonb(money) into old_v from profiles where id=dest;
    update profiles set money=money+case when undo then -n else n end where id=dest returning to_jsonb(money) into new_v;
   else
    n:=(v->>'qty')::int;
    if n is null or n not between 1 and 100 or not exists(select from catalog_prices where item=sku and price>0) then raise exception 'item';end if;
    old_v:=to_jsonb(coalesce((select qty from inventory where user_id=dest and item_id=sku),0));
    perform adjust_item(dest,sku,case when undo then -n else n end);
    select to_jsonb(qty) into new_v from inventory where user_id=dest and item_id=sku;
   end if;
 elsif fn in ('buildHouse','clearPlot') then
   lot:=(v->>'plot')::int;
   insert into plots(plot_no) values(lot) on conflict do nothing;
   select building_data into strict old_v from plots where plot_no=lot for update;
   if fn='buildHouse' and not coalesce((v->>'floors')::int between 1 and 5 and v->>'brick' in ('red','yellow','blue','marble','glass','crystal'),false) then raise exception 'building';end if;
   new_v:=case when undo then a.before_snapshot when fn='clearPlot' then '{}'::jsonb else v-'fn' end;
   update plots set building_data=new_v,updated_at=now() where plot_no=lot;
 elsif fn='setItemDistribution' then
   select flags into strict old_v from catalog_prices where item=sku and price>0 for update;
   new_v:=case when undo then a.before_snapshot else v->'flags' end;
   if exists(select from jsonb_each(new_v) where key not in ('shop','mining','luckyBox','admin','event') or jsonb_typeof(value)<>'boolean') then raise exception 'flags';end if;
   update catalog_prices set flags=new_v where item=sku;
 elsif fn='sendNotice' then
   if undo then
    delete from channel_messages where sender=u and id=(a.after_snapshot::text)::bigint returning to_jsonb(id) into strict old_v;
   else
    insert into channel_messages(channel,sender,name,body,room) select channel_code,id,'공지',v->>'body','전체' from profiles where id=u returning to_jsonb(id) into new_v;
   end if;
 elsif fn='closeAuction' then
   if undo then raise exception 'already settled';end if;
   select jsonb_agg(to_jsonb(b)) into old_v from auction_bids b;
   perform close_plots(now());
 end if;
 if undo then
   if old_v is distinct from a.after_snapshot then raise exception 'state changed';end if;
   update gm_audit_logs set reverted=true where id=task;
 else
   update gm_audit_logs set before_snapshot=old_v,after_snapshot=new_v,applied_at=now() where id=task;
 end if;
 return jsonb_build_object('applied',not undo);
end $$;
revoke all on function gm_task from public,anon;
grant execute on function gm_task to authenticated;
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

-- The new signature would otherwise coexist with the old finish path.
drop function public.race_action(text,text,boolean);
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

do $verify$
begin
 if public.beta_ready() is not true or to_regprocedure('public.race_action(text,text,boolean)') is not null
    or (select array_agg(n order by box_tier) from (select box_tier,count(*)::int n from catalog_prices
          where box_tier is not null group by box_tier) t) is distinct from array[15,15,16,48,32]
    or (select count(*) from catalog_prices where item ~ '^b:[1-5]$' and price=0 and weight=0 and slot is null and flags->>'shop'='false')<>5
    or has_function_privilege('anon','public.box_action(text,integer,text,double precision,double precision)','execute')
    or has_function_privilege('anon','public.race_action(text,text,boolean,uuid,integer,uuid,uuid)','execute')
 then raise exception 'Post-migration checks failed'; end if;
 if exists (select * from pg_temp.ajit_before except all select * from pg_temp.ajit_assets)
    or exists (select * from pg_temp.ajit_assets except all select * from pg_temp.ajit_before)
 then raise exception 'Existing account or asset data changed'; end if;
end $verify$;
drop view pg_temp.ajit_assets;
notify pgrst,'reload schema';
commit;
