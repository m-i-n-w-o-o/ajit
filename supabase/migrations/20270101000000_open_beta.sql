-- Open beta extensions for protocol 1 / contract 241.

begin;

alter table public.profiles
  add column bag_stage integer not null default 0 check (bag_stage between 0 and 3),
  add column bag_small boolean not null default false,
  add column bag_large boolean not null default false;
revoke update(bag_stage,bag_small,bag_large) on public.profiles from public,anon,authenticated;

-- The expected stage is a compare-and-set key. A stale retry cannot buy the following stage.
create function public.expand_bag(expected_stage integer) returns integer
language plpgsql security definer set search_path=pg_catalog as $$
declare price integer := case when expected_stage between 0 and 2 then (array[30000,80000,180000])[expected_stage+1] end; result integer;
begin
  if price is null or auth.uid() is null then raise exception '확장 단계가 올바르지 않아요.'; end if;
  update public.profiles set money=money-price,bag_stage=bag_stage+1
    where id=auth.uid() and money>=price and bag_stage=expected_stage
    returning bag_stage into result;
  if not found then raise exception '잔액과 현재 확장 단계를 확인해 주세요.'; end if;
  return result;
end $$;
revoke all on function public.expand_bag(integer) from public,anon;
grant execute on function public.expand_bag(integer) to authenticated;

-- Empty until reviewed ASC products are mapped by an operator.
create table public.bag_products(product text primary key, pack text unique not null check(pack in ('small','large')));
create table public.bag_grants(transaction_id text primary key check(length(transaction_id)>0),
  account uuid not null references public.profiles(id), product text not null references public.bag_products(product),
  created_at timestamptz not null default now(),unique(account,product));
alter table public.bag_products enable row level security;
alter table public.bag_grants enable row level security;
revoke all on public.bag_products,public.bag_grants from public,anon,authenticated,service_role;
-- Trusted backend only, AFTER Apple JWS, bundle/environment, non-revocation,
-- ownership, original transaction ID and appAccountToken have been verified.
create function public.grant_verified_bag(account_id uuid,sku text,original_tx text) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare kind text;
begin
  select pack into strict kind from public.bag_products where product=sku for share;
  insert into public.bag_grants(transaction_id,account,product) values(original_tx,account_id,sku);
  update public.profiles set bag_small=bag_small or kind='small',bag_large=bag_large or kind='large'
    where id=account_id;
end $$;
revoke all on function public.grant_verified_bag(uuid,text,text) from public,anon,authenticated;
grant execute on function public.grant_verified_bag(uuid,text,text) to service_role;

-- Serialize competing new stacks on the owner row. Existing over-limit users can
-- still consume, sell and stack. Check the final row after INSERT ON CONFLICT.
create function public.check_bag_space() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare p public.profiles; occupied int;
begin
  if tg_table_name='profiles' then
    if new.tickets<=0 or old.tickets>0 then return new; end if;
    p:=new;
  else
    if new.qty<=0 or (tg_op='UPDATE' and old.qty>0 and old.user_id=new.user_id) then return new; end if;
    select * into strict p from public.profiles where id=new.user_id for update;
  end if;
  select count(*) into occupied from public.inventory where user_id=p.id and qty>0;
  if occupied+(p.tickets>0)::int>30+10*p.bag_stage+20*p.bag_small::int+40*p.bag_large::int
    then raise exception '가방에 빈칸이 필요해요.'; end if;
  return new;
end $$;
revoke all on function public.check_bag_space() from public,anon,authenticated,service_role;
create trigger inventory_space after insert or update on public.inventory for each row execute function public.check_bag_space();
create trigger ticket_space after update of tickets on public.profiles for each row execute function public.check_bag_space();

create or replace function public.commerce_action(op text,target uuid default null,sku text default null,
 amount bigint default null,instant bigint default null) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); a exchange_lots; w purchase_wishes; m parcels; payment bigint; received int:=0; capacity int; occupied int;
begin
 if u is null or not exists(select from profiles where id=u) then raise exception '로그인이 필요해요.';end if;
 perform pg_advisory_xact_lock(21134);
 perform 1 from profiles where id=u for update;
 if op in ('list','wish','gift') then
  if not exists(select from catalog_prices where item=sku and price>0) then raise exception '거래할 수 없는 물품이에요.';end if;
  if amount is null or amount not between 1 and 1000000000 then raise exception '금액 또는 수량을 확인하세요.';end if;
 end if;
 if op='list' then
  if instant is null or instant<amount or instant>1000000000 or amount<(select ceil(price*.30) from catalog_prices where item=sku)
   then raise exception '시작가와 즉시 구매가를 확인하세요.';end if;
  perform adjust_item(u,sku,-1);
  insert into exchange_lots(seller,item,current_price,buyout) values(u,sku,amount,instant);
 elsif op in ('buyout','bid') then
  select * into a from exchange_lots where id=target and seller<>u for update;
  if not found or a.ends<=clock_timestamp() then raise exception '종료됐거나 참여할 수 없는 경매예요.';end if;
  payment:=case when op='buyout' then a.buyout else amount end;
  if payment is null or payment>1000000000 or payment<a.current_price or
    (op='bid' and ((a.bidder is not null and payment<a.current_price+greatest(100,ceil(a.current_price*.05))) or payment>=a.buyout))
    then raise exception '입찰 금액을 확인하세요.';end if;
  update profiles set money=money+a.current_price where id=a.bidder;
  update profiles set money=money-payment where id=u and money>=payment;
  if not found then raise exception '잔액이 부족해요.';end if;
  update exchange_lots set bidder=u,current_price=payment where id=target returning * into a;
  if op='buyout' then perform settle_lot(a);end if;
 elsif op='wish' then
  update profiles set money=money-amount where id=u and money>=amount;
  if not found then raise exception '잔액이 부족해요.';end if;
  insert into purchase_wishes(buyer,item,amount) values(u,sku,amount);
 elsif op in ('fulfil','withdraw') then
  delete from purchase_wishes where id=target and (buyer=u)=(op='withdraw') returning * into w;
  if not found then raise exception '종료됐거나 처리할 수 없는 요청이에요.';end if;
  if op='fulfil' then
   perform adjust_item(u,w.item,-1);
   insert into parcels(recipient,item,reason) values(w.buyer,w.item,'구매 희망 체결');
  end if;
  update profiles set money=money+w.amount where id=u;
 elsif op='gift' then
  if not exists(select from profiles where id=u and role='admin') or amount>100 then raise exception 'forbidden';end if;
  insert into parcels(recipient,item,qty,reason) values(target,sku,amount,'운영자 선물');
 elsif op in ('claim','all') then
  select 30+10*bag_stage+20*bag_small::int+40*bag_large::int,
         (tickets>0)::int+(select count(*) from inventory where user_id=u and qty>0)
    into capacity,occupied from profiles where id=u;
  for m in select * from parcels where recipient=u and (op='all' or id=target) order by created_at,id for update loop
   if m.item is null then update profiles set money=money+m.cash where id=u;
   else
    if not exists(select from inventory where user_id=u and item_id=m.item and qty>0)
    then
      if occupied+1>capacity then continue;end if;
      occupied:=occupied+1;
    end if;
    perform adjust_item(u,m.item,m.qty);
   end if;
   delete from parcels where id=m.id;
   received:=received+1;
  end loop;
  if received=0 then raise exception '수령할 우편이나 가방 여유 공간을 확인하세요.';end if;
 else raise exception '잘못된 요청이에요.';end if;
 return my_profile()||jsonb_build_object('received',received);
end $$;

insert into public.catalog_prices(item,slot,weight,price,flags)
select 'i:'||i,2,0,(array[8000,48000,180000])[(i-402)%3+1],'{"shop":true}'::jsonb
from generate_series(402,422) i;
update public.catalog_prices set flags=flags||'{"shop":false}'::jsonb where item='i:375';

alter table public.families add column join_mode text not null default 'auto' check(join_mode in ('auto','manual'));
create table public.family_join_requests(
 family_id uuid references public.families on delete cascade,user_id uuid references public.profiles,
 created_at timestamptz not null default now(),primary key(family_id,user_id)
);
alter table public.family_join_requests enable row level security;
revoke all on public.family_join_requests from public,anon,authenticated;

create or replace function public.family_status() returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object('id',f.id,'name',f.name,'leader',f.owner_id=p.id,'build',m.can_build,
  'count',(select count(*) from family_members where family_id=f.id),
  'join_mode',f.join_mode,
  'requested',exists(select from family_join_requests where user_id=p.id),
  'pending',case when f.owner_id=p.id then coalesce((
    select jsonb_agg(jsonb_build_object('id',a.id,'nickname',a.nickname) order by q.created_at,a.id)
    from family_join_requests q join profiles a on a.id=q.user_id where q.family_id=f.id
  ),'[]'::jsonb) else '[]'::jsonb end,
  'remaining',greatest(0,ceil(extract(epoch from (p.family_left_at + interval '12 hours' - now()))*1000)))
 from profiles p left join family_members m on m.user_id=p.id left join families f on f.id=m.family_id
 where p.id=auth.uid()
$$;

create or replace function public.family_action(op text,target uuid) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); f families; successor uuid;
begin
 perform pg_advisory_xact_lock(21134);
 if op in ('approve','reject') then
   select * into f from families where owner_id=u for update;
   if not found then raise exception '팸장만 처리할 수 있어요.';end if;
   delete from family_join_requests where family_id=f.id and user_id=target;
   if not found then raise exception '가입 신청을 확인하세요.';end if;
   if op='approve' then
     insert into family_members(family_id,user_id) values(f.id,target);
     delete from family_join_requests where user_id=target;
   end if;
   return family_status();
 end if;
 select * into strict f from families where id=target for update;
 if op='join' then
   if exists(select from family_members where user_id=u) then raise exception '이미 팸에 속해 있어요.';end if;
   if f.join_mode='manual' then
     if exists(select from profiles where id=u and family_left_at+interval '12 hours'>now()) then
       raise exception '팸 탈퇴 후 12시간 동안 가입하거나 생성할 수 없어요.';
     end if;
     insert into family_join_requests(family_id,user_id) values(target,u) on conflict do nothing;
   else
     insert into family_members(family_id,user_id) values(target,u);
     delete from family_join_requests where user_id=u;
   end if;
 elsif op in ('leave','dissolve') then
   if not exists(select from family_members where family_id=target and user_id=u) then raise exception '팸 소속을 확인하세요.';end if;
   select user_id into successor from family_members where family_id=target and user_id<>u order by joined_at,user_id limit 1;
   if (op='dissolve') is distinct from (f.owner_id=u and successor is null) then raise exception '멤버가 바뀌었어요. 다시 확인하세요.';end if;
   delete from family_members where family_id=target and user_id=u;
   if f.owner_id=u and successor is not null then
     update families set owner_id=successor where id=target;
     update family_members set role='leader',can_build=true where family_id=target and user_id=successor;
   elsif f.owner_id=u then
     update profiles set money=money+coalesce((select sum(bid_amount) from auction_bids where family_id=target),0) where id=u;
     update plots set family_id=null,winning_bid=0,building_data='{}',updated_at=now() where family_id=target;
     delete from families where id=target;
   end if;
   update profiles set family_left_at=now() where id=u;
 else raise exception 'invalid operation';end if;
 return family_status();
end $$;

create function public.create_charter(name text,plot_no integer,sign_tier integer,approval boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); p profiles; lot plots; f uuid; fee int; title text:=btrim($1); n int:=$2;
begin
 perform pg_advisory_xact_lock(21134);
 select * into p from profiles where id=u for update;
 if not found then raise exception '로그인이 필요해요.';end if;
 if title is null or title !~ '^[가-힣A-Za-z0-9 ]{2,16}$' then raise exception '팸 이름을 확인해 주세요.';end if;
 if p.role<>'admin' and is_impersonation(replace(title,' ','')) then raise exception '사용할 수 없는 팸명이에요.';end if;
 if exists(select from families a where lower(a.name)=lower(title)) then raise exception '이미 사용 중인 팸명이에요.';end if;
 if sign_tier is null or sign_tier not in (0,1,2) then raise exception '간판 등급을 확인해 주세요.';end if;
 if approval is null then raise exception '가입 방식을 확인해 주세요.';end if;
 if n is null or n not between 1 and 50 then raise exception '부지를 선택해 주세요.';end if;
 if exists(select from family_members where user_id=u) then raise exception '이미 팸에 속해 있어요.';end if;
 if p.family_left_at+interval '12 hours'>now() then raise exception '팸 탈퇴 후 12시간 동안 가입하거나 생성할 수 없어요.';end if;
 insert into plots(plot_no) values(n) on conflict do nothing;
 select * into strict lot from plots a where a.plot_no=n for update;
 if lot.family_id is not null then raise exception '이미 주인이 있는 부지예요.';end if;
 if exists(select from auction_bids a where a.plot_no=n) then raise exception '경매 입찰이 진행 중인 부지예요.';end if;
 fee:=case when p.role='admin' then 0 else 50000+(array[0,50000,150000])[sign_tier+1] end;
 if p.money<fee then raise exception '잔액이 부족해요.';end if;
 if fee>0 then update profiles set money=money-fee where id=u;end if;
 insert into families(name,owner_id,join_mode) values(title,u,case when approval then 'manual' else 'auto' end) returning id into f;
 insert into family_members(family_id,user_id,can_build) values(f,u,true);
 delete from family_join_requests where user_id=u;
 update plots a set family_id=f,winning_bid=10000,
   building_data=coalesce(a.building_data,'{}')||jsonb_build_object('signTier',sign_tier),updated_at=now()
   where a.plot_no=n;
 return family_status()||jsonb_build_object('plot_no',n,'sign_tier',sign_tier,'fee',fee);
end $$;
revoke all on function public.create_charter(text,integer,integer,boolean) from public,anon;
grant execute on function public.create_charter(text,integer,integer,boolean) to authenticated;

alter table public.profiles add column license_acquired_at timestamptz;
update public.profiles p set license_acquired_at=l.first_pass
 from (select user_id,min(passed_at) first_pass from public.license_passes group by user_id) l
 where p.id=l.user_id and p.has_motorcycle_license;
alter table public.license_passes drop constraint license_passes_elapsed_ms_check,
 add constraint license_passes_elapsed_ms_check check(elapsed_ms>0 and elapsed_ms<=75000);
drop function public.race_action(text,text,boolean,uuid,integer,uuid,uuid);

create or replace function public.my_profile() returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce((select to_jsonb(p) || jsonb_build_object(
 'license_at',p.license_acquired_at,
 'has_motorcycle_license',p.has_motorcycle_license or p.role='admin',
 'items',coalesce((select jsonb_agg(to_jsonb(i)) from inventory i where user_id=p.id and qty>0),'[]'),
 'pack',coalesce((select jsonb_agg(jsonb_build_object('kind',item_id,'amount',qty)) from inventory where user_id=p.id and item_id not like '%:%' and qty>0),'[]'))
 from profiles p where p.id=auth.uid()),jsonb_build_object('role',case when google_admin() then 'admin' else 'user' end))
$$;

create or replace function public.race_action(op text,bike text default null,duo boolean default false,
 run_id uuid default null,stage int default null,guest_id uuid default null,driver uuid default null,hits integer default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); p profiles; r sessions_race; ms bigint; paired boolean; prize int:=0;
 wk text:=to_char((now() at time zone 'Asia/Seoul')+interval '4 hours','IYYY-IW');
 msg text:='완주 기록 저장';
begin
 -- duo is retained for older callers but never authorizes a ride.
 select * into strict p from profiles where id=u for update;
 if op='start' then
  if bike is not null and (not (p.has_motorcycle_license or p.role='admin') or bike not in ('i:54','i:393','i:394','i:395') or not exists(select from inventory where user_id=u and item_id=bike and qty>0)) then raise exception '면허와 오토바이가 필요해요.';end if;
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
 if ms>=(case when r.stunt then 60000 else 75000 end) then raise exception '시간 초과';end if;
 if op='checkpoint' then
  if stage is distinct from r.checkpoint+1 or stage>4 or
     now()-r.checked_at < (case when r.stunt then interval '150 milliseconds' else interval '4 seconds' end)
     or ms < stage*(case when r.stunt then 450 else 6000 end) then raise exception '주행 구간을 확인하세요.';end if;
  update sessions_race set checkpoint=stage,checked_at=now() where token=r.token;
  return '{}';
 elsif op<>'finish' or op is null or r.checkpoint<>4 then raise exception '완주 증거가 부족해요.';end if;
 if hits not between 0 and 99 then raise exception '접촉 횟수를 확인하세요.';end if;
 if hits>=3 then raise exception '선·콘 접촉 3회 · 탈락';end if;
 if r.stunt then
  if not (p.has_motorcycle_license or p.role='admin') or not exists(select from inventory where user_id=u and item_id=r.bike and qty>0) then raise exception '면허 또는 기종 오류';end if;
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
  update profiles set has_motorcycle_license=true,license_acquired_at=coalesce(license_acquired_at,now()) where id=u;
  msg:='오토바이 면허 합격!';
 end if;
 delete from sessions_race where token=r.token;
 return my_profile()||jsonb_build_object('reward',prize,'message',msg);
end $$;

revoke all on function public.race_action(text,text,boolean,uuid,integer,uuid,uuid,integer) from public,anon;
grant execute on function public.race_action(text,text,boolean,uuid,integer,uuid,uuid,integer) to authenticated;

create table public.cash_accounts(owner_id uuid primary key references public.profiles(id) on delete cascade,
 balance bigint not null default 0 check(balance>=0));
create table public.cash_journal(owner_id uuid references public.cash_accounts on delete cascade,
 request_id uuid,delta bigint not null check(delta<>0),at timestamptz not null default clock_timestamp(),
 primary key(owner_id,request_id));
create index cash_history on public.cash_journal(owner_id,at desc);
alter table public.cash_accounts enable row level security;
alter table public.cash_journal enable row level security;
revoke all on public.cash_accounts,public.cash_journal from public,anon,authenticated;
create function public.cash_bank(delta bigint,request_id uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare u uuid:=auth.uid(); cash bigint; savings bigint;
begin
 if delta is null or delta not between -9007199254740991 and 9007199254740991 then raise exception '금액 오류';end if;
 select money into strict cash from public.profiles where id=u for update;
 if delta<>0 then
  if request_id is null then raise exception '요청 번호가 필요해요.';end if;
  insert into public.cash_accounts(owner_id) values(u) on conflict do nothing;
  -- The owner lock serializes transfers, including calls within one clock tick.
  insert into public.cash_journal(owner_id,request_id,delta,at)
    select u,$2,$1,greatest(clock_timestamp(),max(j.at)+interval '1 microsecond')
    from public.cash_journal j where j.owner_id=u on conflict do nothing;
  if not found then raise exception '이미 처리한 요청이에요.';end if;
  update public.profiles set money=money-delta where id=u and money-delta between 0 and 9007199254740991 returning money into cash;
  if not found then raise exception '보유 현금이 부족해요.';end if;
  update public.cash_accounts set balance=balance+delta where owner_id=u and balance+delta between 0 and 9007199254740991;
  if not found then raise exception '은행 예금이 부족해요.';end if;
 end if;
 select balance into savings from public.cash_accounts where owner_id=u;
 return jsonb_build_object('money',cash,'deposit',coalesce(savings,0),'history',coalesce((select jsonb_agg(j order by j.at desc)
   from (select h.at,h.delta from public.cash_journal h where owner_id=u order by h.at desc limit 20) j),'[]'::jsonb));
end $$;

-- Current race_action debits exactly 1000. Fail closed if the fee changes.
create function public.admin_race(bike text,guest_id uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare u uuid:=auth.uid(); prev bigint; result jsonb;
begin
 select money into prev from public.profiles where id=u and role='admin' for update;
 if not found then raise exception '운영자만 무료 접수할 수 있어요.';end if;
 update public.profiles set money=money+1000 where id=u;
 result:=public.race_action('start',bike,false,null,null,guest_id,null);
 if (select money from public.profiles where id=u)<>prev then raise exception '접수비가 바뀌어 무료 접수를 확인할 수 없어요.';end if;
 return result;
end $$;
revoke all on function public.cash_bank(bigint,uuid),public.admin_race(text,uuid) from public,anon;
grant execute on function public.cash_bank(bigint,uuid),public.admin_race(text,uuid) to authenticated;

create or replace function public.ajit_capabilities() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare
  tools boolean:=false; bag_checks boolean; complete boolean; t jsonb; f jsonb; base boolean; market boolean; policy boolean; production boolean;
  pools boolean:=false; kits boolean:=false; studio boolean:=false; boxes boolean:=false;
begin
  with spec(rel,cols) as (values
    ('cash_accounts','owner_id:uuid balance:int8'),
    ('cash_journal','owner_id:uuid request_id:uuid delta:int8 at:timestamptz'),
    ('bag_products','product:text pack:text'),
    ('bag_grants','transaction_id:text account:uuid product:text created_at:timestamptz'),
    ('family_join_requests','family_id:uuid user_id:uuid created_at:timestamptz'),
    ('ai_usage','actor:uuid at_time:timestamptz'),
    ('auction_bids','id:int8 plot_no:int4 family_id:uuid preference:int4 bid_amount:int8 created_at:timestamptz'),
    ('catalog_prices','item:text price:int8 weight:int4 slot:int4 flags:jsonb stock:int8'),
    ('channel_messages','id:int8 channel:text sender:uuid name:text body:text room:text recipient:text family:uuid sent_at:timestamptz'),
    ('deals','id:uuid user_a:uuid user_b:uuid offer_a:jsonb offer_b:jsonb approve_a:bool approve_b:bool status:text expires_at:timestamptz created_at:timestamptz revision:text'),
    ('exchange_lots','id:uuid seller:uuid item:text current_price:int8 bidder:uuid ends:timestamptz'),
    ('families','id:uuid name:text owner_id:uuid warehouse:jsonb join_mode:text rename_count:int4 created_at:timestamptz'),
    ('family_members','family_id:uuid user_id:uuid can_build:bool joined_at:timestamptz role:text'),
    ('gm_audit_logs','id:int8 admin_id:uuid prompt_text:text action_name:text args:jsonb before_snapshot:jsonb after_snapshot:jsonb reverted:bool created_at:timestamptz applied_at:timestamptz'),
    ('inventory','id:int8 user_id:uuid item_id:text qty:int4 updated_at:timestamptz'),
    ('license_passes','id:int8 user_id:uuid nickname:text elapsed_ms:int4 passed_at:timestamptz'),
    ('plots','plot_no:int4 family_id:uuid winning_bid:int8 building_data:jsonb updated_at:timestamptz'),
    ('profiles','id:uuid nickname:text role:text money:int8 has_motorcycle_license:bool equipped:jsonb appearance:jsonb channel_code:text created_at:timestamptz updated_at:timestamptz xp:int8 tickets:int4 mined_at:timestamptz bank:jsonb name_changes:int4 family_left_at:timestamptz bag_stage:int4 bag_small:bool bag_large:bool license_acquired_at:timestamptz'),
    ('sessions_race','user_id:uuid stunt:bool bike:text token:uuid started:timestamptz checkpoint:int4 checked_at:timestamptz guest:uuid passenger:uuid confirmed_at:timestamptz dismounted:bool'),
    ('stunt_rewards','id:uuid driver_id:uuid passenger_id:uuid amount:int8 week_key:text awarded_at:timestamptz'),
    ('stunt_scores','id:int8 week_key:text user_id:uuid nickname:text bike_id:text is_duo:bool elapsed_ms:int4 created_at:timestamptz')
  )
  select jsonb_object_agg(rel,ok) into t from (
    select rel,bool_and(a.attnum is not null) ok from spec
    cross join lateral unnest(string_to_array(cols,' ')) c
    left join pg_attribute a on a.attrelid=to_regclass('public.'||rel)
      and a.attname=split_part(c,':',1) and not a.attisdropped
      and a.atttypid=to_regtype('pg_catalog.'||split_part(c,':',2))
    group by rel
  ) required;

  -- Argument names matter for PostgREST. Even same-signature legacy bodies can be incompatible.
  with spec(fn,sig,args,ret,defaults,definer,client,body) as (values
    ('expand_bag','public.expand_bag(integer)','expected_stage','int4',0,true,true,'209f34d58f742e3b9eadd665d9f8f39a'),
    ('cash_bank','public.cash_bank(bigint,uuid)','delta,request_id','jsonb',0,true,true,'bd2f90781cbb0730d8fca976cb9472d9'),
    ('admin_race','public.admin_race(text,uuid)','bike,guest_id','jsonb',0,true,true,'e23f2c997ecd65fc6a873118cdf2e809'),
    ('create_charter','public.create_charter(text,integer,integer,boolean)','name,plot_no,sign_tier,approval','jsonb',0,true,true,'a2f02632c338faf4a5ea33830ff75984'),
    ('check_bag_space','public.check_bag_space()','','trigger',0,true,false,'1af4b4419487c5f54d0de9f0cf48b147'),
    ('grant_verified_bag','public.grant_verified_bag(uuid,text,text)','account_id,sku,original_tx','void',0,true,false,'bd634465f68719c6b69cc0aa52459743'),
    ('assign_default_admin_role','public.assign_default_admin_role()','','trigger',0,true,true,'72fe9d7c1f40bbda45b2b39536494d34'),
    ('is_impersonation','public.is_impersonation(text)','value','boolean',0,false,true,'1fa54708e43e12b0beb1830374e145b9'),
    ('check_nickname_policy','public.check_nickname_policy()','','trigger',0,false,true,'aebd0ee04530d7cf21c8ccd7730b7be7'),
    ('name_available','public.name_available(text)','nick','boolean',0,true,true,'620b2c661cd4670514c1e3babaa71385'),
    ('guard_profiles_privileged_columns','public.guard_profiles_privileged_columns()','','trigger',0,false,true,'f8f9a63ce36d6a8de4fc74296e210c46'),
    ('set_face','public.set_face(integer)','mood','void',0,true,true,'e837795a9130dacfb2abb8fe2966ee85'),
    ('adjust_item','public.adjust_item(uuid,text,integer)','who,item,quantity','void',0,true,false,'977f93231d8e67306705db8627afeda1'),
    ('skin_ticket','public.skin_ticket(integer)','tone','void',0,true,true,'2bfa1b47e8d805875b9fd2ef5a3fa13b'),
    ('register_player','public.register_player(text,jsonb)','nick,look','void',0,true,true,'231c416e5bbb1589105c5c5587965add'),
    ('my_profile','public.my_profile()','','jsonb',0,true,true,'927b03d4b9deb19947854ebfca0a1657'),
    ('player_action','public.player_action(text,text)','op,sku','jsonb',1,true,true,'134821124a707d195ef54bbb31ffce47'),
    ('equip_player','public.equip_player(integer[],boolean[])','ids,active','void',0,true,true,'b624c5062942faaf94b6d545c2113799'),
    ('market_action','public.market_action(text,uuid,text,bigint)','op,target,sku,amount','void',3,true,true,'916abf64a02941ecd7439b80a240f4b0'),
    ('race_action','public.race_action(text,text,boolean,uuid,integer,uuid,uuid,integer)','op,bike,duo,run_id,stage,guest_id,driver,hits','jsonb',7,true,true,'c889a7c45a1fff8438e8dc7b0514415a'),
    ('box_action','public.box_action(text,integer,text,double precision,double precision)','op,tier,design,pos_x,pos_z','jsonb',4,true,true,'b7a590862d388aac78b50043b6caa5da'),
    ('google_admin','public.google_admin()','','boolean',0,true,true,'205e07299e8e418ce05014091438c050'),
    ('say','public.say(text,text,text)','room_name,body_text,recipient_name','void',0,true,true,'6ad9afaa88bd16c7f9f05dcc2522f135'),
    ('consume_ai','public.consume_ai()','','boolean',0,true,true,'27a8f90239fa62f5a2b59d4e7bbe3422'),
    ('close_plots','public.close_plots(timestamp with time zone)','cutoff','void',0,true,false,'863f0ea8879e43e11f294f25143efb93'),
    ('gm_task','public.gm_task(text,bigint,jsonb,text)','op,task,params,prompt','jsonb',0,true,true,'ea9a754298a9c8c9bd6313ec3010c87b'),
    ('rename_player','public.rename_player(text)','nick','void',0,true,true,'58d7a200a0be41d0a1177a81211ca7bf'),
    ('bank_move','public.bank_move(boolean,text)','withdraw,sku','void',1,true,true,'315eb9c9b245b2a175ff9bbe7bd3a0b1'),
    ('check_membership','public.check_membership()','','trigger',0,true,true,'61a3abb4c7b02aa9ae307095b3abd4be'),
    ('family_action','public.family_action(text,uuid)','op,target','jsonb',0,true,true,'85adc85a6642c1188649bef1f2e0c46f'),
    ('family_status','public.family_status()','','jsonb',0,true,true,'452297a128d7d00a956a0380c0a858ce'),
    ('beta_ready','public.beta_ready()','','boolean',0,true,true,'71f46638b07ba24a35833af3303b12f0')
  )
  select jsonb_object_agg(fn,coalesce(
    p.oid is not null and p.prosecdef=definer and p.prorettype=to_regtype(ret)
    and coalesce(array_to_string(p.proargnames,','),'')=args and p.pronargdefaults=defaults
    and (md5(replace(p.prosrc,chr(13),''))=body
      or (fn='player_action' and md5(replace(p.prosrc,chr(13),''))='79364c89094b3a87c517e009665f97b3')
      or (fn='market_action' and md5(replace(p.prosrc,chr(13),''))='1887077f0217ae5085fab71ee454f4a9'))
    and (not client or has_function_privilege('authenticated',p.oid,'execute'))
    and (select count(*) from pg_proc x where x.pronamespace=p.pronamespace and x.proname=p.proname)=1,
    false)) into f
  from spec left join pg_proc p on p.oid=to_regprocedure(sig);

  -- Older versions have no box_tier. Do not plan the query until its type is known.
  if t @> '{"catalog_prices":true}' then
    select count(*)=21 and exists(select from public.catalog_prices
      where item='i:375' and coalesce(flags->>'shop','true')='false')
      into tools from generate_series(402,422) i join public.catalog_prices c
      on c.item='i:'||i and c.slot=2 and c.weight=0 and c.price=(array[8000,48000,180000])[(i-402)%3+1]
      and coalesce(c.flags->>'shop','true')='true';
    select count(*) filter(where item ~ '^b:[1-5]$' and price=0 and weight=0)=5,
           count(*) filter(where item ~ '^i:(39[6-9]|40[01])$' and slot is not null)=6,
           count(*) filter(where item ~ '^i:(359|36[0-9]|37[0-4])$')=16
      into boxes,kits,studio from public.catalog_prices;
    if exists(select from pg_attribute where attrelid=to_regclass('public.catalog_prices')
              and attname='box_tier' and atttypid='int4'::regtype and not attisdropped) then
      select coalesce(array_agg(n order by box_tier)=array[15,15,16,48,32],false) into pools
      from (select box_tier,count(*)::int n from public.catalog_prices where box_tier is not null group by box_tier) tiers;
    end if;
  end if;
  f:=f || jsonb_build_object('commerce_api',exists(select from pg_proc p
    where p.oid=to_regprocedure('public.commerce_action(text,uuid,text,bigint,bigint)')
    and p.proargnames=array['op','target','sku','amount','instant']
    and has_function_privilege('authenticated',p.oid,'execute') and p.prosecdef
    and md5(replace(p.prosrc,chr(13),''))='7b208589a9d3f6afad71ff25f79c1117'));
  -- Legacy market and mining calls remain valid, but never authorize new family policy.
  select f || coalesce(jsonb_object_agg(proname||'_current',md5(replace(prosrc,chr(13),''))=
    case proname when 'market_action' then '916abf64a02941ecd7439b80a240f4b0'
      else '134821124a707d195ef54bbb31ffce47' end),'{}'::jsonb)
    into f from pg_proc where pronamespace='public'::regnamespace and proname in ('market_action','player_action');
  base:=t @> '{"profiles":true,"inventory":true}' and f @> '{"my_profile":true,"google_admin":true}';
  market:=base and t @> '{"exchange_lots":true,"deals":true}' and f @> '{"adjust_item":true}';
  policy:=f @> '{"check_nickname_policy":true,"is_impersonation":true}' and exists(
    select from pg_trigger where tgrelid=to_regclass('public.profiles') and tgname='trg_profiles_nickname_policy'
    and tgfoid=to_regprocedure('public.check_nickname_policy()') and tgenabled in ('O','A'));
  production:=base and f @> '{"box_action":true,"adjust_item":true}';
  t:=t || jsonb_build_object('commerce',
    to_regprocedure('public.commerce_action(text,uuid,text,bigint,bigint)') is not null
    and to_regprocedure('public.settle_lot(public.exchange_lots)') is not null
    and not exists (
      select from (values ('parcels','id recipient item qty cash reason created_at'),
        ('purchase_wishes','id buyer item amount created_at')) q(rel,cols)
      cross join lateral unnest(string_to_array(cols,' ')) col
      where not exists(select from pg_attribute where attrelid=to_regclass('public.'||rel)
        and attname=col and not attisdropped))
    and exists(select from pg_attribute where attrelid=to_regclass('public.exchange_lots') and attname='buyout' and atttypid='int8'::regtype)
    and to_regclass('public.parcels') is not null and to_regclass('public.purchase_wishes') is not null);
  select count(*)=2 into bag_checks from pg_trigger
    where tgfoid=to_regprocedure('public.check_bag_space()') and tgenabled in ('O','A')
    and ((tgrelid=to_regclass('public.inventory') and tgname='inventory_space')
      or (tgrelid=to_regclass('public.profiles') and tgname='ticket_space'));
  complete:=tools and bag_checks
    and not exists(select from pg_class where relnamespace='public'::regnamespace
      and relname in ('bag_products','bag_grants','cash_accounts','cash_journal','family_join_requests') and not relrowsecurity)
    and has_function_privilege('service_role',to_regprocedure('public.grant_verified_bag(uuid,text,text)'),'execute') is true
    and has_function_privilege('authenticated',to_regprocedure('public.grant_verified_bag(uuid,text,text)'),'execute') is false
    and not exists(select from jsonb_each_text(t||f) where value<>'true') and pools and kits and studio and boxes and policy;
  return jsonb_build_object('protocol',1,'contract_version',241,
    'schema_version',case when complete then 241 end,'features',jsonb_build_object(
    'bagExpand',complete and bag_checks and f @> '{"expand_bag":true}',
    'cashBank',complete and f @> '{"cash_bank":true}',
    'raceFree',complete and f @> '{"admin_race":true}',
    'toolTiers',complete and tools,
    'familyCharter',complete and f @> '{"create_charter":true}',
    'profile',base,
    'commerce',market and t @> '{"commerce":true}' and f @> '{"market_action_current":true,"commerce_api":true}',
    'adminShop',base and f @> '{"player_action_current":true,"equip_player":true}',
    'register',base and kits and policy and f @> '{"register_player":true,"name_available":true,"assign_default_admin_role":true}',
    'equip',base and kits and f @> '{"equip_player":true}',
    'rename',base and policy and f @> '{"rename_player":true}',
    'createFamily',market and t @> '{"families":true,"family_members":true}' and f @> '{"market_action":true,"market_action_current":true,"is_impersonation":true,"check_membership":true}',
    'race',base and t @> '{"sessions_race":true,"license_passes":true,"stunt_rewards":true,"stunt_scores":true}' and f @> '{"race_action":true}',
    'craft',production and boxes, 'open',production and boxes and pools, 'workshop',production and studio,
    'gm',base and t @> '{"gm_audit_logs":true,"auction_bids":true,"plots":true,"families":true,"catalog_prices":true,"channel_messages":true}'
      and f @> '{"gm_task":true,"close_plots":true,"google_admin":true,"adjust_item":true}',
    'bank',base and f @> '{"bank_move":true,"adjust_item":true}',
    'player',base and t @> '{"catalog_prices":true}' and f @> '{"player_action":true,"adjust_item":true}',
    'market',market and f @> '{"market_action":true}',
    'membership',base and t @> '{"family_members":true,"families":true,"auction_bids":true,"plots":true}' and f @> '{"family_action":true,"family_status":true,"check_membership":true}',
    'chat',t @> '{"profiles":true,"channel_messages":true,"family_members":true}' and f @> '{"say":true}',
    'face',base and f @> '{"set_face":true}', 'skin',base and f @> '{"skin_ticket":true}',
    'guide',t @> '{"ai_usage":true}' and f @> '{"consume_ai":true}'
  ),'complete',complete);
end $$;
revoke all on function public.ajit_capabilities() from public,anon;
grant execute on function public.ajit_capabilities() to authenticated;
notify pgrst,'reload schema';

commit;
