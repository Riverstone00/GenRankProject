begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
begin
  insert into auth.users(id) values(a),(b);
  set local role service_role;
  insert into public.profiles(id,nickname) values(a,'profile-fixture');
  begin
    insert into public.profiles(id,nickname) values(b,'profile-fixture');
    raise exception 'duplicate nickname accepted';
  exception when unique_violation then null; end;
  begin
    insert into public.profiles(id,nickname) values(a,'different');
    raise exception 'second profile accepted';
  exception when unique_violation then null; end;
  reset role;
  perform set_config('request.jwt.claim.sub',b::text,true);
  set local role authenticated;
  if exists(select 1 from public.profiles where id=a) then raise exception 'read another profile'; end if;
  begin
    insert into public.profiles(id,nickname) values(b,'direct');
    raise exception 'direct insert accepted';
  exception when insufficient_privilege then null; end;
  reset role;
end $$;
rollback;
