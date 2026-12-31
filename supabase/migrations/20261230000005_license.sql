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
