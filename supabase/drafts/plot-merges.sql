-- Review only. One bridge per family, no write grants to clients. Requires the
-- two-lease auction policy and an authoritative builder RPC before activation.
create table public.plot_merges(
  family_id uuid primary key references public.families(id) on delete cascade,
  left_no int not null unique references public.plots(plot_no) on delete cascade,
  right_no int not null unique references public.plots(plot_no) on delete cascade,
  tiles jsonb not null default '{}' check(jsonb_typeof(tiles)='object'),
  -- world.buildPlots stable distance ranks, not PLOT ids.
  check ((left_no,right_no) in ((3,11),(7,15),(9,1),(11,19),(13,5),(15,23),(17,9),(19,26),(21,13),(23,28),(25,17),(27,21),(34,42),(36,44),(41,33),(42,48),(43,35),(44,50),(47,41),(49,43)))
);
alter table public.plot_merges enable row level security;
revoke all on public.plot_merges from public,anon,authenticated;
create function public.check_bridge() returns trigger language plpgsql set search_path=public,pg_temp as $$
declare k text; material jsonb; n int; col int; layer int; complete int;
begin
  perform 1 from plots where plot_no in(new.left_no,new.right_no) and family_id=new.family_id
    order by plot_no for update;
  select count(*) into complete from plots where plot_no in(new.left_no,new.right_no)
    and family_id=new.family_id and coalesce((building_data->>'floors')::int,0)>=1;
  if (select count(*) from plots where plot_no in(new.left_no,new.right_no) and family_id=new.family_id)<>2
     or (new.tiles<>'{}' and complete<>2) then raise exception 'invalid owner or roofs';end if;
  for k,material in select * from jsonb_each(new.tiles) loop
    if k !~ '^[1-9][0-9]{6}$' or material::text !~ '^[0-5]$' then raise exception 'invalid tile';end if;
    n:=k::int-1658880; layer:=n/792; col:=n%11;
    if layer not between 32 and 159 then raise exception 'public road clearance';end if;
    if layer>32 then
      if not (new.tiles ? ((k::int-792)::text)) then raise exception 'unsupported';end if;
    elsif exists(select from generate_series(1,col) i where not(new.tiles ? ((k::int-i)::text)))
      and exists(select from generate_series(1,10-col) i where not(new.tiles ? ((k::int+i)::text)))
      then raise exception 'missing roof bearing';end if;
  end loop;
  return new;
end $$;
create trigger bridge_bounds before insert or update on public.plot_merges
  for each row execute function public.check_bridge();
create function public.detach_bridge() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
  if new.family_id is distinct from old.family_id or coalesce((new.building_data->>'floors')::int,0)<1 then
    delete from plot_merges where new.plot_no in(left_no,right_no);
  end if;
  return new;
end $$;
create trigger detach_bridge after update of family_id,building_data on public.plots
  for each row execute function public.detach_bridge();
-- Corridor cells have exactly one store. Do not allow bypass via plot JSON.
alter table public.plots add constraint separate_bridge check (
  jsonb_typeof(building_data)='object' and not building_data ?| array['bridge','corridor','merged','tiles']
  and not jsonb_path_exists(building_data,'$.cells[*] ? (@ >= 1658880 || @ < 0 || @.type() != "number")')
);
