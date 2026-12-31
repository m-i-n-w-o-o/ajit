-- Review draft only. Run in disposable local tests against contract 241.
-- No migration, billing products or production credentials are registered by the web app.
begin;
alter table public.profiles
  add column bag_stage integer not null default 0 check (bag_stage between 0 and 3),
  add column bag_small boolean not null default false,
  add column bag_large boolean not null default false;
revoke update(bag_stage,bag_small,bag_large) on public.profiles from public,anon,authenticated;

-- The expected stage is a compare-and-set key. A stale retry cannot buy the following stage.
create function public.expand_bag(expected_stage integer) returns integer
language plpgsql security definer set search_path=pg_catalog as $$
declare price integer := (array[30000,80000,180000])[expected_stage+1]; result integer;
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
revoke all on function public.check_bag_space() from public,anon,authenticated;
create trigger inventory_space after insert or update on public.inventory for each row execute function public.check_bag_space();
create trigger ticket_space after update of tickets on public.profiles for each row execute function public.check_bag_space();

-- Preserve all current feature keys, including the fallback contract.
alter function public.ajit_capabilities() rename to capabilities_before_bag;
revoke all on function public.capabilities_before_bag() from public,anon,authenticated;
create function public.ajit_capabilities() returns jsonb language sql stable security definer set search_path=pg_catalog as $$
  select jsonb_set(report,'{features,bagExpand}',to_jsonb(coalesce(
    report->>'schema_version'='241' and has_function_privilege('authenticated',to_regprocedure('public.expand_bag(integer)'),'execute')
    and exists(select from pg_trigger where tgrelid='public.inventory'::regclass and tgname='inventory_space' and tgenabled='O')
    and exists(select from pg_trigger where tgrelid='public.profiles'::regclass and tgname='ticket_space' and tgenabled='O'),false)))
  from public.capabilities_before_bag() report
$$;
revoke all on function public.ajit_capabilities() from public,anon;
grant execute on function public.ajit_capabilities() to authenticated;
commit;
