-- Account-wide lockout. Inserting membership is the common write path for
-- direct joins, approvals and market_action('family') including older clients.
alter table public.profiles add column family_left_at timestamptz;
alter table public.family_members add column role text not null default 'member'
  check (role in ('member','leader'));
update public.family_members m set role='leader' from public.families f
where m.family_id=f.id and m.user_id=f.owner_id;
create unique index one_membership on public.family_members(user_id);
create unique index one_leader on public.family_members(family_id) where role='leader';

create function public.check_membership() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare last_exit timestamptz;
begin
 select family_left_at into strict last_exit from profiles where id=new.user_id for update;
 if last_exit + interval '12 hours' > now() then raise exception '팸 탈퇴 후 12시간 동안 가입하거나 생성할 수 없어요.';end if;
 if exists(select from families where id=new.family_id and owner_id=new.user_id) then new.role='leader';
 else new.role='member';end if;
 return new;
end $$;
create trigger membership_lock before insert on family_members
for each row execute function check_membership();

create function public.family_status() returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object('id',f.id,'name',f.name,'leader',f.owner_id=p.id,'build',m.can_build,
  'count',(select count(*) from family_members where family_id=f.id),
  'remaining',greatest(0,ceil(extract(epoch from (p.family_left_at + interval '12 hours' - now()))*1000)))
 from profiles p left join family_members m on m.user_id=p.id left join families f on f.id=m.family_id
 where p.id=auth.uid()
$$;

create function public.family_action(op text,target uuid) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); f families; successor uuid;
begin
 perform pg_advisory_xact_lock(21134);
 select * into strict f from families where id=target for update;
 if op='join' then
   insert into family_members(family_id,user_id) values(target,u);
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
revoke all on function family_action,family_status from public,anon;
grant execute on function family_action,family_status to authenticated;

-- Retain the function signature used by register_player, my_profile and gm_task.
-- Never trust a client-supplied email or user_metadata.
create or replace function public.google_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auth.users u where u.id=auth.uid() and lower(u.email)='nemb.minwoo@gmail.com'
 and u.email_confirmed_at is not null and (u.raw_app_meta_data->>'provider'='email' or exists(
 select from auth.identities i where i.user_id=u.id and i.provider='google'
 and lower(i.identity_data->>'email')=lower(u.email) and i.identity_data->>'email_verified'='true')))
$$;
-- Existing verified email registrations predate the expanded policy.
do $$
begin
 alter table public.profiles disable trigger privileged_columns;
update public.profiles p set role='admin' from auth.users u where u.id=p.id
 and lower(u.email)='nemb.minwoo@gmail.com' and u.email_confirmed_at is not null
 and u.raw_app_meta_data->>'provider'='email' and p.role='user';
 alter table public.profiles enable trigger privileged_columns;
end $$;

do $$
begin
 if exists(select from pg_publication where pubname='supabase_realtime')
 and not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='family_members') then
  alter publication supabase_realtime add table public.family_members;
 end if;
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
