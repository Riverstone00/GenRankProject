begin;
do $$
declare
  a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid();
  s uuid; r uuid; i uuid;
  opts text[]:=array['a','b','c','d'];
  w date:=date '2000-01-02';
begin
  insert into auth.users(id) values(a),(b);
  insert into public.profiles(id,nickname) values(a,'fixture-a'),(b,'fixture-b');
  insert into public.questions(slug,category_key,prompt,source_url) values('fixture','test','?','https://www.genrank.com');
  insert into public.snapshots(slug,week_start,measured_at,methodology,status,responses)
    values('fixture',w,now(),'test','valid','{}') returning id into s;
  insert into public.rounds(mode,base_week,target_week,opens_at,closes_at,status,rules_version)
    values('quiz',w,w,now()-interval '1 day',now()+interval '1 day','open','v1') returning id into r;
  insert into public.items(round_id,slug,candidates,services,base_snapshot,result_snapshot,answers,points)
    values(r,'fixture',opts,opts,s,s,array['a'],10) returning id into i;
  insert into public.plays(user_id,item_id,choice,display_order,eligible,verdict)
    values(a,i,'a',opts,true,'hit'),(b,i,'a',opts,true,'hit');
  begin
    insert into public.plays(user_id,item_id,choice,display_order) values(a,i,'a',opts);
    raise exception 'duplicate play accepted';
  exception when unique_violation then null; end;
  insert into public.ledger values(a,i,1,10,w,'quiz'),(b,i,1,10,w,'quiz');
  begin
    insert into public.ledger values(a,i,1,10,w,'quiz');
    raise exception 'duplicate award accepted';
  exception
    when unique_violation then null;
    when raise_exception then
      if sqlerrm <> 'invalid ledger sequence or total' then raise; end if;
  end;
  if (select sum(delta) from public.ledger where user_id=a and item_id=i) is distinct from 10
    then raise exception 'duplicate award changed points'; end if;
  perform set_config('request.jwt.claim.sub',a::text,true);
  set local role authenticated;
  if (select count(*) from public.plays)<>1 or (select count(*) from public.ledger)<>1
    or exists(select from public.profiles where id=b) then raise exception 'RLS failure'; end if;
  begin
    update public.ledger set delta=500;
    raise exception 'write allowed';
  exception when insufficient_privilege then null; end;
  begin
    perform answers from public.items;
    raise exception 'answers leaked';
  exception when insufficient_privilege then null; end;
  reset role;
  insert into public.rounds(mode,base_week,target_week,opens_at,closes_at,status,rules_version)
    values('prediction',w+36400,w+36407,now()-interval '1 hour',(w+36407)::timestamp at time zone 'Asia/Seoul','open','v1') returning id into r;
  insert into public.items(round_id,slug,candidates,services,base_snapshot,points)
    values(r,'fixture',opts,opts,s,20) returning id into i;
  insert into public.plays(user_id,item_id,choice,display_order,eligible) values(a,i,'a',opts,true);
  update public.plays set choice='b' where item_id=i;
  update public.rounds set opens_at=(w-7)::timestamp at time zone 'Asia/Seoul',base_week=w-7,target_week=w,
    closes_at=w::timestamp at time zone 'Asia/Seoul' where id=r;
  begin
    update public.plays set choice='c' where item_id=i;
    raise exception 'late edit accepted';
  exception when raise_exception then if sqlerrm<>'submission unavailable' then raise; end if; end;
end $$;
rollback;
