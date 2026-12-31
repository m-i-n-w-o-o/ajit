-- Review only. No migration or production deployment.
begin;
create table public.cash_accounts(owner_id uuid primary key references public.profiles(id) on delete cascade,
 balance bigint not null default 0 check(balance>=0));
create table public.cash_journal(owner_id uuid references public.cash_accounts on delete cascade,
 request_id uuid,delta bigint not null check(delta<>0),at timestamptz not null default clock_timestamp(),
 primary key(owner_id,request_id));
revoke all on public.cash_accounts,public.cash_journal from public,anon,authenticated;
create function public.cash_bank(delta bigint,request_id uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare u uuid:=auth.uid(); cash bigint; savings bigint;
begin
 if delta is null or delta not between -9007199254740991 and 9007199254740991 then raise exception '금액 오류';end if;
 select money into strict cash from public.profiles where id=u for update;
 if delta<>0 then
  insert into public.cash_accounts(owner_id) values(u) on conflict do nothing;
  insert into public.cash_journal(owner_id,request_id,delta) values(u,request_id,delta);
  update public.profiles set money=money-delta where id=u and money-delta between 0 and 9007199254740991 returning money into cash;
  if not found then raise exception '현금 잔액 오류';end if;
  update public.cash_accounts set balance=balance+delta where owner_id=u and balance+delta between 0 and 9007199254740991;
  if not found then raise exception '예금 잔액 오류';end if;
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
 select money into strict prev from public.profiles where id=u and role='admin' for update;
 update public.profiles set money=money+1000 where id=u;
 result:=public.race_action('start',bike,false,null,null,guest_id,null);
 if (select money from public.profiles where id=u)<>prev then raise exception '접수비 변경';end if;
 return result;
end $$;
revoke all on function public.cash_bank(bigint,uuid),public.admin_race(text,uuid) from public,anon;
grant execute on function public.cash_bank(bigint,uuid),public.admin_race(text,uuid) to authenticated;
alter function public.ajit_capabilities() rename to before_cash_bank;
revoke all on function public.before_cash_bank() from public,anon,authenticated;
create function public.ajit_capabilities() returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_set(r,'{features}',(r->'features')||jsonb_build_object(
 'cashBank',r->'features'->>'bank'='true' and has_function_privilege('authenticated',to_regprocedure('public.cash_bank(bigint,uuid)'),'execute'),
 'raceFree',r->'features'->>'race'='true' and has_function_privilege('authenticated',to_regprocedure('public.admin_race(text,uuid)'),'execute')))
 from public.before_cash_bank() r
$$;
revoke all on function public.ajit_capabilities() from public,anon;
grant execute on function public.ajit_capabilities() to authenticated;
commit;
