-- Offline rehearsal only. Run in a fresh session with ON_ERROR_STOP.
-- Never replay 000000..000003. Any mismatch needs a reviewed baseline.
begin;
set local lock_timeout='3s';
set local statement_timeout='60s';
set local search_path=public,pg_temp;
lock table profiles,inventory,families,family_members,plots,auction_bids,deals,
 exchange_lots,license_passes,stunt_scores,gm_audit_logs,sessions_race,
 catalog_prices,collab_messages in share row exclusive mode;

do $guard$
declare bad text;
begin
 if to_regclass('public.purchase_wishes') is not null or to_regclass('public.parcels') is not null
 or exists(select from pg_attribute where not attisdropped and
   ((attrelid='public.exchange_lots'::regclass and attname='buyout')
    or (attrelid='public.catalog_prices'::regclass and attname='stock')))
 then raise exception 'Partial commerce schema';end if;
 if exists(select from sessions_race) then raise exception 'Race in progress';end if;
 if (select count(*) from pg_policy where polrelid='public.collab_messages'::regclass)<>2
 or not exists(select from pg_trigger where tgrelid='public.profiles'::regclass
 and tgname='trg_profiles_assign_admin' and tgenabled='O')
 then raise exception 'Unexpected policies or profile trigger';end if;
 select sig into bad from (values
('adjust_item(uuid,text,integer)','977f93231d8e67306705db8627afeda1'),
('ajit_capabilities()','2f6fadca81f16b6e42664b8f7e5f161d'),
('assign_default_admin_role()','72fe9d7c1f40bbda45b2b39536494d34'),
('bank_move(boolean,text)','315eb9c9b245b2a175ff9bbe7bd3a0b1'),
('beta_ready()','05f42e16db233290db2f62239b8b6270'),
('box_action(text,integer,text,double precision,double precision)','b7a590862d388aac78b50043b6caa5da'),
('check_membership()','61a3abb4c7b02aa9ae307095b3abd4be'),
('check_nickname_policy()','aebd0ee04530d7cf21c8ccd7730b7be7'),
('close_plots(timestamp with time zone)','863f0ea8879e43e11f294f25143efb93'),
('consume_ai()','27a8f90239fa62f5a2b59d4e7bbe3422'),
('equip_player(integer[],boolean[])','67b941b54b37ecc2c3adbcbd555672d2'),
('family_action(text,uuid)','1f992c55bae13cdec30be9ef42829337'),
('family_status()','566f7ae25aac0ae224e33ee04277b897'),
('gm_task(text,bigint,jsonb,text)','ea9a754298a9c8c9bd6313ec3010c87b'),
('google_admin()','205e07299e8e418ce05014091438c050'),
('guard_profiles_privileged_columns()','f8f9a63ce36d6a8de4fc74296e210c46'),
('is_impersonation(text)','1fa54708e43e12b0beb1830374e145b9'),
('market_action(text,uuid,text,bigint)','917c9c7ac9aa6d246bca7272a8323a29'),
('my_profile()','6af6cc2d9e6ba0246bd8f317e2ffb2b7'),
('name_available(text)','620b2c661cd4670514c1e3babaa71385'),
('player_action(text,text)','d3fec122c9c99df231de6ff5f112d7ed'),
('race_action(text,text,boolean,uuid,integer,uuid,uuid)','6c19bb41d2242e49eaed028250a721c3'),
('register_player(text,jsonb)','231c416e5bbb1589105c5c5587965add'),
('rename_player(text)','58d7a200a0be41d0a1177a81211ca7bf'),
('say(text,text,text)','6ad9afaa88bd16c7f9f05dcc2522f135'),
('set_face(integer)','e837795a9130dacfb2abb8fe2966ee85'),
('skin_ticket(integer)','0abf72014a7e14c9f964124131ccfa99')
 ) expected(sig,hash) left join pg_proc p on p.oid=to_regprocedure('public.'||sig)
 where md5(replace(p.prosrc,chr(13),'')) is distinct from hash limit 1;
 if found then raise exception 'Unexpected 220 function: %',bad;end if;
 if beta_ready() is not true or (ajit_capabilities() @> '{"contract_version":220,"complete":true,"schema_version":220}') is not true
 then raise exception 'Incomplete contract 220';end if;
 if (select count(*) from catalog_prices)<264 or exists(select from catalog_prices where item ~ '^i:(4[5-9]|5[0-2])$')
 then raise exception 'Unexpected price catalog';end if;
end $guard$;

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
select 'exchange_lots' as source,(to_jsonb(r)-'buyout') as payload from public.exchange_lots r
union all
select 'license_passes' as source,to_jsonb(r) as payload from public.license_passes r
union all
select 'stunt_scores' as source,to_jsonb(r) as payload from public.stunt_scores r
union all
select 'gm_audit_logs' as source,to_jsonb(r) as payload from public.gm_audit_logs r
union all
select 'sessions_race',to_jsonb(r) from public.sessions_race r
union all select 'catalog_prices',to_jsonb(r)-'stock' from catalog_prices r where item !~ '^i:(4[5-9]|5[0-2])$'
union all select 'collab_messages',to_jsonb(r) from collab_messages r
union all select 'policies',to_jsonb(p) from pg_policy p where polrelid='public.collab_messages'::regclass
union all select 'trigger',to_jsonb(t) from pg_trigger t where tgrelid='public.profiles'::regclass and tgname='trg_profiles_assign_admin'
union all select 'admin',to_jsonb(pg_get_functiondef('public.google_admin()'::regprocedure));
create temporary table ajit_before on commit drop as select * from pg_temp.ajit_assets;

-- Incremental, after the complete 220 contract. No production targets or credentials.
alter table public.exchange_lots add column buyout bigint check(buyout>0),
  alter column ends set default now()+interval '3 hours';
alter table public.catalog_prices add column stock bigint not null default 0 check(stock>=0);
create function public.shop_stock() returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce(jsonb_object_agg(item,stock),'{}') from catalog_prices where weight>0
$$;
revoke all on function public.shop_stock from public,anon;
grant execute on function public.shop_stock to authenticated;
-- Keep already escrowed lots and their original deadlines.
create table public.purchase_wishes(
 id uuid primary key default gen_random_uuid(), buyer uuid not null references public.profiles,
 item text not null references public.catalog_prices, amount bigint not null check(amount>0),
 created_at timestamptz not null default now(), unique(buyer,item)
);
create table public.parcels(
 id uuid primary key default gen_random_uuid(), recipient uuid not null references public.profiles,
 item text references public.catalog_prices, qty int not null default 1 check(qty>0),
 cash bigint not null default 0, reason text not null, created_at timestamptz not null default now(),
 check((item is null and cash>0) or (item is not null and cash=0))
);
create index parcels_recipient on public.parcels(recipient);
alter table public.purchase_wishes enable row level security;
alter table public.parcels enable row level security;
revoke all on public.purchase_wishes,public.parcels from public,anon,authenticated;
grant select on public.purchase_wishes,public.parcels to authenticated;
create policy read_wishes on public.purchase_wishes for select to authenticated using(true);
create policy own_parcels on public.parcels for select to authenticated using(recipient=auth.uid());

insert into public.catalog_prices(item,slot,price,weight,flags)
 select 'i:'||id,slot,0,0,'{"shop":false}'::jsonb from
 (values (45,3),(46,1),(47,0),(48,2),(49,5),(50,5),(51,5),(52,5)) g(id,slot);

create function public.settle_lot(a public.exchange_lots) returns void
language plpgsql set search_path=public,pg_temp as $$
begin
 delete from exchange_lots where id=a.id;
 if not found then raise exception '이미 정산된 물품이에요.';end if;
 insert into parcels(recipient,item,reason) values(coalesce(a.bidder,a.seller),a.item,
   case when a.bidder is null then '미낙찰 반환' else '경매 낙찰' end);
 if a.bidder is not null then
  insert into parcels(recipient,cash,reason) values(a.seller,greatest(1,floor(a.current_price*.95)),'경매 판매');
 end if;
end $$;
revoke all on function public.settle_lot from public,anon,authenticated;

create function public.commerce_action(op text,target uuid default null,sku text default null,
 amount bigint default null,instant bigint default null) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); a exchange_lots; w purchase_wishes; m parcels; payment bigint; received int:=0;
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
  for m in select * from parcels where recipient=u and (op='all' or id=target) order by created_at,id for update loop
   if m.item is null then update profiles set money=money+m.cash where id=u;
   else
    if not exists(select from inventory where user_id=u and item_id=m.item and qty>0)
      and (select count(*) from inventory where user_id=u and qty>0 and (item_id like '%:%')=(m.item like '%:%'))
       >=(case when m.item like '%:%' then 100 else 20 end) then continue;end if;
    perform adjust_item(u,m.item,m.qty);
   end if;
   delete from parcels where id=m.id;
   received:=received+1;
  end loop;
  if received=0 then raise exception '수령할 우편이나 가방 여유 공간을 확인하세요.';end if;
 else raise exception '잘못된 요청이에요.';end if;
 return my_profile()||jsonb_build_object('received',received);
end $$;
revoke all on function public.commerce_action from public,anon;
grant execute on function public.commerce_action to authenticated;


create or replace function public.skin_ticket(tone integer) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if tone is null then
   update profiles set money=money-case when role='admin' then 0 else 30000 end,tickets=tickets+1
    where id=auth.uid() and (role='admin' or money>=30000);
 else
   update profiles set tickets=tickets-1,appearance=jsonb_set(appearance,'{skin}',to_jsonb(tone))
   where id=auth.uid() and tickets>0 and tone between 0 and 3 and (appearance->>'skin')::int<>tone;
 end if;
 if not found then raise exception '잔액 또는 변경권을 확인하세요.';end if;
end $$;

create or replace function public.player_action(op text,sku text default '') returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 u uuid:=auth.uid(); p profiles; item catalog_prices; roll int:=floor(random()*10000);
begin
 select * into strict p from profiles where id=u for update;
 if op='mine' then
  if p.mined_at>now()-(case when p.role='admin' then interval '2 seconds' else interval '11 seconds' end) then raise exception '다음 채굴을 기다려 주세요.';end if;
  if p.role='admin' then roll:=greatest(roll,floor(random()*10000)::int);end if;
  select item_id into strict sku from (select cp.item as item_id,sum(weight) over(order by case when p.role='admin' then -weight else 0 end,cp.item) total from catalog_prices cp where weight>0) s where total>roll order by total limit 1;
  perform adjust_item(u,sku,1);
  update profiles set mined_at=now(),xp=xp+1 where id=u;
 else
  select * into item from catalog_prices where catalog_prices.item=sku;
  if not found then raise exception '등록되지 않은 상품이에요.';end if;
  if op='buy' and p.role='admin' then
   perform adjust_item(u,sku,1);
  elsif op='buy' and item.weight>0 and item.price>0 and coalesce((item.flags->>'shop')::boolean,true) then
   if p.money<2*item.price then raise exception '잔액이 부족해요.';end if;
   update catalog_prices set stock=stock-1 where catalog_prices.item=sku and stock>0;
   if not found then raise exception '상점 재고가 없어요.';end if;
   update profiles set money=money-2*item.price where id=u;
   perform adjust_item(u,sku,1);
  elsif op='sell' and item.weight>0 then
   update catalog_prices set stock=stock+1 where catalog_prices.item=sku;
   perform adjust_item(u,sku,-1);
   update profiles set money=money+item.price where id=u;
  elsif op='buy' and item.slot is not null and item.price>0 and coalesce((item.flags->>'shop')::boolean,true) then
   if item.slot=6 and sku<>'i:53' and not p.has_motorcycle_license then raise exception '오토바이 면허를 먼저 취득하세요.';end if;
   if p.money<item.price then raise exception '잔액이 부족해요.';end if;
   if exists(select from inventory where user_id=u and item_id=sku and qty>0) then raise exception '이미 보유한 장비예요.';end if;
   update profiles set money=money-item.price where id=u;
   perform adjust_item(u,sku,1);
  else raise exception '상점에서 구매할 수 없는 상품이에요.';
  end if;
 end if;
 return my_profile()||jsonb_build_object('reward',sku);
end $$;

create or replace function public.equip_player(ids int[],active boolean[]) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare privileged boolean;
begin
 select role='admin' into strict privileged from profiles where id=auth.uid() for update;
 if ids is null or active is null or array_dims(ids)<>'[1:12]' or array_dims(active)<>'[1:12]'
   or cardinality(ids)<>12 or cardinality(active)<>12 or array_position(ids,null) is not null
   or array_position(active,null) is not null or -1>any(ids) or exists(
   select from unnest(ids) with ordinality v(item_no,slot_no) where v.item_no>=0 and not exists(
    select from catalog_prices c where c.slot=v.slot_no-1
    and (privileged or (v.item_no not between 45 and 52 and exists(
      select from inventory i where i.user_id=auth.uid() and i.qty>0 and i.item_id=c.item)))
    and c.item='i:'||v.item_no))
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
  perform settle_lot(a);
 end loop;
 if op='refresh' then return;end if;
 if op in ('list','bid') then raise exception '업데이트된 경매장을 이용하세요.';
 elsif op='offer' and sku ~ '^i:(4[5-9]|5[0-2])$' then raise exception '운영자 전용 장비예요.';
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

-- Read-only, append-only contract. Installable independently on the legacy baseline.
-- Return booleans only. Resolve catalog objects at call time, even on partial installs.
create or replace function public.ajit_capabilities() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare
  complete boolean; t jsonb; f jsonb; base boolean; market boolean; policy boolean; production boolean;
  pools boolean:=false; kits boolean:=false; studio boolean:=false; boxes boolean:=false;
begin
  with spec(rel,cols) as (values
    ('ai_usage','actor:uuid at_time:timestamptz'),
    ('auction_bids','id:int8 plot_no:int4 family_id:uuid preference:int4 bid_amount:int8 created_at:timestamptz'),
    ('catalog_prices','item:text price:int8 weight:int4 slot:int4 flags:jsonb stock:int8'),
    ('channel_messages','id:int8 channel:text sender:uuid name:text body:text room:text recipient:text family:uuid sent_at:timestamptz'),
    ('deals','id:uuid user_a:uuid user_b:uuid offer_a:jsonb offer_b:jsonb approve_a:bool approve_b:bool status:text expires_at:timestamptz created_at:timestamptz revision:text'),
    ('exchange_lots','id:uuid seller:uuid item:text current_price:int8 bidder:uuid ends:timestamptz'),
    ('families','id:uuid name:text owner_id:uuid warehouse:jsonb rename_count:int4 created_at:timestamptz'),
    ('family_members','family_id:uuid user_id:uuid can_build:bool joined_at:timestamptz role:text'),
    ('gm_audit_logs','id:int8 admin_id:uuid prompt_text:text action_name:text args:jsonb before_snapshot:jsonb after_snapshot:jsonb reverted:bool created_at:timestamptz applied_at:timestamptz'),
    ('inventory','id:int8 user_id:uuid item_id:text qty:int4 updated_at:timestamptz'),
    ('license_passes','id:int8 user_id:uuid nickname:text elapsed_ms:int4 passed_at:timestamptz'),
    ('plots','plot_no:int4 family_id:uuid winning_bid:int8 building_data:jsonb updated_at:timestamptz'),
    ('profiles','id:uuid nickname:text role:text money:int8 has_motorcycle_license:bool equipped:jsonb appearance:jsonb channel_code:text created_at:timestamptz updated_at:timestamptz xp:int8 tickets:int4 mined_at:timestamptz bank:jsonb name_changes:int4 family_left_at:timestamptz'),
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
    ('assign_default_admin_role','public.assign_default_admin_role()','','trigger',0,true,true,'72fe9d7c1f40bbda45b2b39536494d34'),
    ('is_impersonation','public.is_impersonation(text)','value','boolean',0,false,true,'1fa54708e43e12b0beb1830374e145b9'),
    ('check_nickname_policy','public.check_nickname_policy()','','trigger',0,false,true,'aebd0ee04530d7cf21c8ccd7730b7be7'),
    ('name_available','public.name_available(text)','nick','boolean',0,true,true,'620b2c661cd4670514c1e3babaa71385'),
    ('guard_profiles_privileged_columns','public.guard_profiles_privileged_columns()','','trigger',0,false,true,'f8f9a63ce36d6a8de4fc74296e210c46'),
    ('set_face','public.set_face(integer)','mood','void',0,true,true,'e837795a9130dacfb2abb8fe2966ee85'),
    ('adjust_item','public.adjust_item(uuid,text,integer)','who,item,quantity','void',0,true,false,'977f93231d8e67306705db8627afeda1'),
    ('skin_ticket','public.skin_ticket(integer)','tone','void',0,true,true,'2bfa1b47e8d805875b9fd2ef5a3fa13b'),
    ('register_player','public.register_player(text,jsonb)','nick,look','void',0,true,true,'231c416e5bbb1589105c5c5587965add'),
    ('my_profile','public.my_profile()','','jsonb',0,true,true,'6af6cc2d9e6ba0246bd8f317e2ffb2b7'),
    ('player_action','public.player_action(text,text)','op,sku','jsonb',1,true,true,'83ccb9af776023e07370dce109ecc2c0'),
    ('equip_player','public.equip_player(integer[],boolean[])','ids,active','void',0,true,true,'b624c5062942faaf94b6d545c2113799'),
    ('market_action','public.market_action(text,uuid,text,bigint)','op,target,sku,amount','void',3,true,true,'916abf64a02941ecd7439b80a240f4b0'),
    ('race_action','public.race_action(text,text,boolean,uuid,integer,uuid,uuid)','op,bike,duo,run_id,stage,guest_id,driver','jsonb',6,true,true,'6c19bb41d2242e49eaed028250a721c3'),
    ('box_action','public.box_action(text,integer,text,double precision,double precision)','op,tier,design,pos_x,pos_z','jsonb',4,true,true,'b7a590862d388aac78b50043b6caa5da'),
    ('google_admin','public.google_admin()','','boolean',0,true,true,'205e07299e8e418ce05014091438c050'),
    ('say','public.say(text,text,text)','room_name,body_text,recipient_name','void',0,true,true,'6ad9afaa88bd16c7f9f05dcc2522f135'),
    ('consume_ai','public.consume_ai()','','boolean',0,true,true,'27a8f90239fa62f5a2b59d4e7bbe3422'),
    ('close_plots','public.close_plots(timestamp with time zone)','cutoff','void',0,true,false,'863f0ea8879e43e11f294f25143efb93'),
    ('gm_task','public.gm_task(text,bigint,jsonb,text)','op,task,params,prompt','jsonb',0,true,true,'ea9a754298a9c8c9bd6313ec3010c87b'),
    ('rename_player','public.rename_player(text)','nick','void',0,true,true,'58d7a200a0be41d0a1177a81211ca7bf'),
    ('bank_move','public.bank_move(boolean,text)','withdraw,sku','void',1,true,true,'315eb9c9b245b2a175ff9bbe7bd3a0b1'),
    ('check_membership','public.check_membership()','','trigger',0,true,true,'61a3abb4c7b02aa9ae307095b3abd4be'),
    ('family_action','public.family_action(text,uuid)','op,target','jsonb',0,true,true,'1f992c55bae13cdec30be9ef42829337'),
    ('family_status','public.family_status()','','jsonb',0,true,true,'566f7ae25aac0ae224e33ee04277b897'),
    ('beta_ready','public.beta_ready()','','boolean',0,true,true,'05f42e16db233290db2f62239b8b6270')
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
    and md5(replace(p.prosrc,chr(13),''))='7dd5ca604e96d1a4212f316a6cc302e3'));
  -- Legacy market and mining calls remain valid, but never authorize new family policy.
  select f || coalesce(jsonb_object_agg(proname||'_current',md5(replace(prosrc,chr(13),''))=
    case proname when 'market_action' then '916abf64a02941ecd7439b80a240f4b0'
      else '83ccb9af776023e07370dce109ecc2c0' end),'{}'::jsonb)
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
  complete:=not exists(select from jsonb_each_text(t||f) where value<>'true') and pools and kits and studio and boxes and policy;
  return jsonb_build_object('protocol',1,'contract_version',236,
    'schema_version',case when complete then 236 end,'features',jsonb_build_object(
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
-- Incremental from 236. Entitlement follows role, never changes earned licenses.
create or replace function public.my_profile() returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce((select to_jsonb(p) || jsonb_build_object(
 'has_motorcycle_license',p.has_motorcycle_license or p.role='admin',
 'items',coalesce((select jsonb_agg(to_jsonb(i)) from inventory i where user_id=p.id and qty>0),'[]'),
 'pack',coalesce((select jsonb_agg(jsonb_build_object('kind',item_id,'amount',qty)) from inventory where user_id=p.id and item_id not like '%:%' and qty>0),'[]'))
 from profiles p where p.id=auth.uid()),jsonb_build_object('role',case when google_admin() then 'admin' else 'user' end))
$$;

create or replace function public.race_action(op text,bike text default null,duo boolean default false,
 run_id uuid default null,stage int default null,guest_id uuid default null,driver uuid default null)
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
 if ms>60000 then raise exception '시간 초과';end if;
 if op='checkpoint' then
  if stage is distinct from r.checkpoint+1 or stage>4 or
     now()-r.checked_at < (case when r.stunt then interval '150 milliseconds' else interval '4 seconds' end)
     or ms < stage*(case when r.stunt then 450 else 6000 end) then raise exception '주행 구간을 확인하세요.';end if;
  update sessions_race set checkpoint=stage,checked_at=now() where token=r.token;
  return '{}';
 elsif op<>'finish' or op is null or r.checkpoint<>4 then raise exception '완주 증거가 부족해요.';end if;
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
  update profiles set has_motorcycle_license=true where id=u;
  msg:='오토바이 면허 합격!';
 end if;
 delete from sessions_race where token=r.token;
 return my_profile()||jsonb_build_object('reward',prize,'message',msg);
end $$;

create or replace function public.player_action(op text,sku text default '') returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 u uuid:=auth.uid(); p profiles; item catalog_prices; roll int:=floor(random()*10000);
begin
 select * into strict p from profiles where id=u for update;
 if sku='s:rope' and op in ('buy','consume') then
  if op='buy' then
   if p.role<>'admin' then
    if p.money<2000 then raise exception '잔액이 부족해요.';end if;
    update profiles set money=money-2000 where id=u;
   end if;
   perform adjust_item(u,sku,1);
  else
   perform adjust_item(u,sku,-1);
  end if;
 elsif op='mine' then
  if p.mined_at>now()-(case when p.role='admin' then interval '2 seconds' else interval '11 seconds' end) then raise exception '다음 채굴을 기다려 주세요.';end if;
  if p.role='admin' then roll:=greatest(roll,floor(random()*10000)::int);end if;
  select item_id into strict sku from (select cp.item as item_id,sum(weight) over(order by case when p.role='admin' then -weight else 0 end,cp.item) total from catalog_prices cp where weight>0) s where total>roll order by total limit 1;
  perform adjust_item(u,sku,1);
  update profiles set mined_at=now(),xp=xp+1 where id=u;
 else
  select * into item from catalog_prices where catalog_prices.item=sku;
  if not found then raise exception '등록되지 않은 상품이에요.';end if;
  if op='buy' and p.role='admin' then
   perform adjust_item(u,sku,1);
  elsif op='buy' and item.weight>0 and item.price>0 and coalesce((item.flags->>'shop')::boolean,true) then
   if p.money<2*item.price then raise exception '잔액이 부족해요.';end if;
   update catalog_prices set stock=stock-1 where catalog_prices.item=sku and stock>0;
   if not found then raise exception '상점 재고가 없어요.';end if;
   update profiles set money=money-2*item.price where id=u;
   perform adjust_item(u,sku,1);
  elsif op='sell' and item.weight>0 then
   update catalog_prices set stock=stock+1 where catalog_prices.item=sku;
   perform adjust_item(u,sku,-1);
   update profiles set money=money+item.price where id=u;
  elsif op='buy' and item.slot is not null and item.price>0 and coalesce((item.flags->>'shop')::boolean,true) then
   if item.slot=6 and sku<>'i:53' and not (p.has_motorcycle_license or p.role='admin') then raise exception '오토바이 면허를 먼저 취득하세요.';end if;
   if p.money<item.price then raise exception '잔액이 부족해요.';end if;
   if exists(select from inventory where user_id=u and item_id=sku and qty>0) then raise exception '이미 보유한 장비예요.';end if;
   update profiles set money=money-item.price where id=u;
   perform adjust_item(u,sku,1);
  else raise exception '상점에서 구매할 수 없는 상품이에요.';
  end if;
 end if;
 return my_profile()||jsonb_build_object('reward',sku);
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
         'family_status','family_action','google_admin','beta_ready','box_action','commerce_action','shop_stock')) = 22
$$;

create or replace function public.ajit_capabilities() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare
  complete boolean; t jsonb; f jsonb; base boolean; market boolean; policy boolean; production boolean;
  pools boolean:=false; kits boolean:=false; studio boolean:=false; boxes boolean:=false;
begin
  with spec(rel,cols) as (values
    ('ai_usage','actor:uuid at_time:timestamptz'),
    ('auction_bids','id:int8 plot_no:int4 family_id:uuid preference:int4 bid_amount:int8 created_at:timestamptz'),
    ('catalog_prices','item:text price:int8 weight:int4 slot:int4 flags:jsonb stock:int8'),
    ('channel_messages','id:int8 channel:text sender:uuid name:text body:text room:text recipient:text family:uuid sent_at:timestamptz'),
    ('deals','id:uuid user_a:uuid user_b:uuid offer_a:jsonb offer_b:jsonb approve_a:bool approve_b:bool status:text expires_at:timestamptz created_at:timestamptz revision:text'),
    ('exchange_lots','id:uuid seller:uuid item:text current_price:int8 bidder:uuid ends:timestamptz'),
    ('families','id:uuid name:text owner_id:uuid warehouse:jsonb rename_count:int4 created_at:timestamptz'),
    ('family_members','family_id:uuid user_id:uuid can_build:bool joined_at:timestamptz role:text'),
    ('gm_audit_logs','id:int8 admin_id:uuid prompt_text:text action_name:text args:jsonb before_snapshot:jsonb after_snapshot:jsonb reverted:bool created_at:timestamptz applied_at:timestamptz'),
    ('inventory','id:int8 user_id:uuid item_id:text qty:int4 updated_at:timestamptz'),
    ('license_passes','id:int8 user_id:uuid nickname:text elapsed_ms:int4 passed_at:timestamptz'),
    ('plots','plot_no:int4 family_id:uuid winning_bid:int8 building_data:jsonb updated_at:timestamptz'),
    ('profiles','id:uuid nickname:text role:text money:int8 has_motorcycle_license:bool equipped:jsonb appearance:jsonb channel_code:text created_at:timestamptz updated_at:timestamptz xp:int8 tickets:int4 mined_at:timestamptz bank:jsonb name_changes:int4 family_left_at:timestamptz'),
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
    ('assign_default_admin_role','public.assign_default_admin_role()','','trigger',0,true,true,'72fe9d7c1f40bbda45b2b39536494d34'),
    ('is_impersonation','public.is_impersonation(text)','value','boolean',0,false,true,'1fa54708e43e12b0beb1830374e145b9'),
    ('check_nickname_policy','public.check_nickname_policy()','','trigger',0,false,true,'aebd0ee04530d7cf21c8ccd7730b7be7'),
    ('name_available','public.name_available(text)','nick','boolean',0,true,true,'620b2c661cd4670514c1e3babaa71385'),
    ('guard_profiles_privileged_columns','public.guard_profiles_privileged_columns()','','trigger',0,false,true,'f8f9a63ce36d6a8de4fc74296e210c46'),
    ('set_face','public.set_face(integer)','mood','void',0,true,true,'e837795a9130dacfb2abb8fe2966ee85'),
    ('adjust_item','public.adjust_item(uuid,text,integer)','who,item,quantity','void',0,true,false,'977f93231d8e67306705db8627afeda1'),
    ('skin_ticket','public.skin_ticket(integer)','tone','void',0,true,true,'2bfa1b47e8d805875b9fd2ef5a3fa13b'),
    ('register_player','public.register_player(text,jsonb)','nick,look','void',0,true,true,'231c416e5bbb1589105c5c5587965add'),
    ('my_profile','public.my_profile()','','jsonb',0,true,true,'4d267462c5213f14b154fc93d4186217'),
    ('player_action','public.player_action(text,text)','op,sku','jsonb',1,true,true,'134821124a707d195ef54bbb31ffce47'),
    ('equip_player','public.equip_player(integer[],boolean[])','ids,active','void',0,true,true,'b624c5062942faaf94b6d545c2113799'),
    ('market_action','public.market_action(text,uuid,text,bigint)','op,target,sku,amount','void',3,true,true,'916abf64a02941ecd7439b80a240f4b0'),
    ('race_action','public.race_action(text,text,boolean,uuid,integer,uuid,uuid)','op,bike,duo,run_id,stage,guest_id,driver','jsonb',6,true,true,'da9fb3fd4f6b4a186b1e8a266d997a96'),
    ('box_action','public.box_action(text,integer,text,double precision,double precision)','op,tier,design,pos_x,pos_z','jsonb',4,true,true,'b7a590862d388aac78b50043b6caa5da'),
    ('google_admin','public.google_admin()','','boolean',0,true,true,'205e07299e8e418ce05014091438c050'),
    ('say','public.say(text,text,text)','room_name,body_text,recipient_name','void',0,true,true,'6ad9afaa88bd16c7f9f05dcc2522f135'),
    ('consume_ai','public.consume_ai()','','boolean',0,true,true,'27a8f90239fa62f5a2b59d4e7bbe3422'),
    ('close_plots','public.close_plots(timestamp with time zone)','cutoff','void',0,true,false,'863f0ea8879e43e11f294f25143efb93'),
    ('gm_task','public.gm_task(text,bigint,jsonb,text)','op,task,params,prompt','jsonb',0,true,true,'ea9a754298a9c8c9bd6313ec3010c87b'),
    ('rename_player','public.rename_player(text)','nick','void',0,true,true,'58d7a200a0be41d0a1177a81211ca7bf'),
    ('bank_move','public.bank_move(boolean,text)','withdraw,sku','void',1,true,true,'315eb9c9b245b2a175ff9bbe7bd3a0b1'),
    ('check_membership','public.check_membership()','','trigger',0,true,true,'61a3abb4c7b02aa9ae307095b3abd4be'),
    ('family_action','public.family_action(text,uuid)','op,target','jsonb',0,true,true,'1f992c55bae13cdec30be9ef42829337'),
    ('family_status','public.family_status()','','jsonb',0,true,true,'566f7ae25aac0ae224e33ee04277b897'),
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
    and md5(replace(p.prosrc,chr(13),''))='7dd5ca604e96d1a4212f316a6cc302e3'));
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
  complete:=not exists(select from jsonb_each_text(t||f) where value<>'true') and pools and kits and studio and boxes and policy;
  return jsonb_build_object('protocol',1,'contract_version',241,
    'schema_version',case when complete then 241 end,'features',jsonb_build_object(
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

do $verify$
begin
 if (ajit_capabilities() @> '{"contract_version":241,"schema_version":241,"complete":true,"features":{"commerce":true,"adminShop":true}}') is not true
 or beta_ready() is not true then raise exception 'Incomplete contract 241';end if;
 if exists(select * from pg_temp.ajit_before except all select * from pg_temp.ajit_assets)
 or exists(select * from pg_temp.ajit_assets except all select * from pg_temp.ajit_before)
 or exists(select from catalog_prices where stock is distinct from 0)
 or exists(select from exchange_lots where buyout is not null)
 then raise exception 'Assets changed';end if;
end $verify$;
drop view pg_temp.ajit_assets;
notify pgrst,'reload schema';
rollback;
