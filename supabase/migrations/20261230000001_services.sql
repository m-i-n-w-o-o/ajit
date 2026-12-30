-- Quotas count model calls only. All time boundaries are Korean local time.
create table public.ai_usage(actor uuid references profiles, at_time timestamptz default now());
alter table ai_usage enable row level security;
revoke all on ai_usage from public,anon,authenticated;
create function public.consume_ai() returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); daily constant int:=40; monthly constant int:=10000; cooldown constant interval:='1500 milliseconds';
begin
 perform pg_advisory_xact_lock(21135);
 delete from ai_usage where at_time<date_trunc('month',now(),'Asia/Seoul')-cooldown;
 if (select count(*) from ai_usage)>=monthly or exists(select from ai_usage where actor=u and at_time>now()-cooldown)
 or (select count(*) from ai_usage where actor=u and at_time>=date_trunc('day',now(),'Asia/Seoul'))>=daily then return false;end if;
 insert into ai_usage(actor) values(u);return true;
end $$;
revoke all on function consume_ai from public,anon;
grant execute on function consume_ai to authenticated;

-- Bid escrow is charged on entry. A family can win at most one plot.
create function public.close_plots(cutoff timestamptz) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare b auction_bids; won uuid[]:='{}'; taken int[]:='{}'; lot plots;
begin
 perform pg_advisory_xact_lock(21134);
 for b in select * from auction_bids where created_at<cutoff order by preference,bid_amount desc,id for update loop
  select * into strict lot from plots where plot_no=b.plot_no for update;
  if b.family_id=any(won) or b.plot_no=any(taken) or (lot.family_id is not null and lot.winning_bid>=b.bid_amount and lot.family_id<>b.family_id) then
    update profiles set money=money+b.bid_amount where id=(select owner_id from families where id=b.family_id);
  else
    if lot.family_id is distinct from b.family_id then
      update families set warehouse=warehouse||jsonb_build_object('returned-'||b.id,lot.building_data) where id=lot.family_id;
      update plots set family_id=null,winning_bid=0,building_data='{}' where family_id=b.family_id;
    end if;
    update plots set family_id=b.family_id,winning_bid=b.bid_amount,updated_at=now(),
      building_data=case when family_id=b.family_id then building_data else '{}'::jsonb end where plot_no=b.plot_no;
    won:=array_append(won,b.family_id);taken:=array_append(taken,b.plot_no);
  end if;
  delete from auction_bids where id=b.id;
 end loop;
end $$;
revoke all on function close_plots from public,anon,authenticated;

alter table gm_audit_logs add column applied_at timestamptz;
alter table catalog_prices add column flags jsonb not null default '{}';
update catalog_prices set flags='{"shop":false}' where box_tier is not null or price=0 or item like 'b:%' or item ~ '^i:(359|36[0-9]|37[0-4])$';
create function public.gm_task(op text, task bigint, params jsonb, prompt text) returns jsonb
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

alter table profiles add column bank jsonb not null default '[]', add column name_changes int not null default 0;
-- Renaming cannot bypass payment through the REST table endpoint.
revoke update(nickname) on profiles from authenticated;
create function public.rename_player(nick text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update profiles set nickname=nick,name_changes=1,money=money-50000
 where id=auth.uid() and name_changes=0 and money>=50000 and nickname<>nick;
 if not found then raise exception '이름 변경 조건을 확인하세요.';end if;
end $$;
create function public.bank_move(withdraw boolean,sku text default null) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); holdings jsonb; i inventory; n int;
begin
 select coalesce(jsonb_object_agg(x->>'kind',(x->>'amount')::int),'{}') into holdings
 from jsonb_array_elements((select bank from profiles where id=u for update)) x;
 if withdraw then
   n:=(holdings->>sku)::int;
   if n is null then raise exception '보관 수량을 확인하세요.';end if;
   perform adjust_item(u,sku,n);
   holdings:=holdings-sku;
 else
   for i in select * from inventory where user_id=u and item_id not like '%:%' and qty>0 and (sku is null or item_id=sku) for update loop
     perform adjust_item(u,i.item_id,-i.qty);
     holdings:=holdings||jsonb_build_object(i.item_id,coalesce((holdings->>i.item_id)::int,0)+i.qty);
   end loop;
 end if;
 update profiles set bank=(select coalesce(jsonb_agg(jsonb_build_object('kind',key,'amount',value)),'[]') from jsonb_each(holdings)) where id=u;
end $$;
revoke all on function rename_player,bank_move from public,anon;
grant execute on function rename_player,bank_move to authenticated;
