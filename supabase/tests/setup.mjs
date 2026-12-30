export async function setup(db,id,other){
await db.exec(`create role anon;create role service_role;create role authenticated;alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
alter default privileges in schema public grant all on functions to anon,authenticated,service_role;
create publication supabase_realtime;
create schema auth;create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_app_meta_data jsonb);
create table auth.identities(user_id uuid,provider text,identity_data jsonb);
insert into auth.users values('${id}','user@example.org',now(),'{}'),('${other}','nemb.minwoo@gmail.com',now(),'{"provider":"google"}');
insert into auth.identities values('${other}','google','{"email_verified":true,"email":"nemb.minwoo@gmail.com"}');
set test.uid='${id}';`)
}
