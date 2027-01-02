-- Read-only, append-only contract. Installable independently on the legacy baseline.
-- Return booleans only. Resolve catalog objects at call time, even on partial installs.
create function public.ajit_capabilities() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare
  complete boolean; t jsonb; f jsonb; base boolean; market boolean; policy boolean; production boolean;
  pools boolean:=false; kits boolean:=false; studio boolean:=false; boxes boolean:=false;
begin
  with spec(rel,cols) as (values
    ('ai_usage','actor:uuid at_time:timestamptz'),
    ('auction_bids','id:int8 plot_no:int4 family_id:uuid preference:int4 bid_amount:int8 created_at:timestamptz'),
    ('catalog_prices','item:text price:int8 weight:int4 slot:int4 flags:jsonb'),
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
    ('skin_ticket','public.skin_ticket(integer)','tone','void',0,true,true,'0abf72014a7e14c9f964124131ccfa99'),
    ('register_player','public.register_player(text,jsonb)','nick,look','void',0,true,true,'231c416e5bbb1589105c5c5587965add'),
    ('my_profile','public.my_profile()','','jsonb',0,true,true,'6af6cc2d9e6ba0246bd8f317e2ffb2b7'),
    ('player_action','public.player_action(text,text)','op,sku','jsonb',1,true,true,'d3fec122c9c99df231de6ff5f112d7ed'),
    ('equip_player','public.equip_player(integer[],boolean[])','ids,active','void',0,true,true,'67b941b54b37ecc2c3adbcbd555672d2'),
    ('market_action','public.market_action(text,uuid,text,bigint)','op,target,sku,amount','void',3,true,true,'917c9c7ac9aa6d246bca7272a8323a29'),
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
  -- Legacy market and mining calls remain valid, but never authorize new family policy.
  select f || coalesce(jsonb_object_agg(proname||'_current',md5(replace(prosrc,chr(13),''))=
    case proname when 'market_action' then '917c9c7ac9aa6d246bca7272a8323a29'
      else 'd3fec122c9c99df231de6ff5f112d7ed' end),'{}'::jsonb)
    into f from pg_proc where pronamespace='public'::regnamespace and proname in ('market_action','player_action');
  base:=t @> '{"profiles":true,"inventory":true}' and f @> '{"my_profile":true,"google_admin":true}';
  market:=base and t @> '{"exchange_lots":true,"deals":true}' and f @> '{"adjust_item":true}';
  policy:=f @> '{"check_nickname_policy":true,"is_impersonation":true}' and exists(
    select from pg_trigger where tgrelid=to_regclass('public.profiles') and tgname='trg_profiles_nickname_policy'
    and tgfoid=to_regprocedure('public.check_nickname_policy()') and tgenabled in ('O','A'));
  production:=base and f @> '{"box_action":true,"adjust_item":true}';
  complete:=not exists(select from jsonb_each_text(t||f) where value<>'true') and pools and kits and studio and boxes and policy;
  return jsonb_build_object('protocol',1,'contract_version',220,
    'schema_version',case when complete then 220 end,'features',jsonb_build_object(
    'profile',base,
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
