create table plate_dispatch.floor_state(
 ws uuid primary key references plate_dispatch.hubs(ws) on delete cascade,
 data jsonb not null default '{}',seen timestamptz, command jsonb,reply jsonb
);
alter table plate_dispatch.floor_state enable row level security;
revoke all on plate_dispatch.floor_state from public,anon,authenticated;
create function plate_dispatch.floor_api(w uuid,op text,p jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare
 f plate_dispatch.floor_state; u uuid:=auth.uid(); cmd jsonb; a jsonb; n uuid;
begin
 if jsonb_typeof(p) is distinct from 'object' then raise exception 'Invalid payload';end if;
 if op='sync' then
  if not exists(select 1 from plate_dispatch.hubs where ws=w and key_hash=encode(sha256(convert_to(p->>'key','UTF8')),'hex')) then raise exception 'Invalid controller';end if;
  insert into plate_dispatch.floor_state(ws) values(w) on conflict do nothing;
  select * into f from plate_dispatch.floor_state where ws=w for update;
  if p?'snapshot' then f.data:=p->'snapshot';end if;
  if f.command is not null then
   if f.command->>'nonce'=p#>>'{receipt,nonce}' then f.reply:=p->'receipt';f.command:=null;
   elsif (f.command->>'expires')::timestamptz<now() or not exists(select 1 from public.workspaces where id=w and owner_user_id=(f.command->>'owner')::uuid) then
    f.reply:=jsonb_build_object('nonce',f.command->>'nonce','message','Lệnh hết hạn. Kiểm tra lại lịch.');f.command:=null;
   end if;
  end if;
  update plate_dispatch.floor_state set data=f.data,command=f.command,reply=f.reply,seen=now() where ws=w;
  return jsonb_build_object('command',f.command-'owner','hash',f.data->>'hash');
 end if;
 if u is null or not exists(select 1 from public.workspaces where id=w and owner_user_id=u) then raise exception 'Chỉ chủ xưởng được quản lý.';end if;
 select * into f from plate_dispatch.floor_state where ws=w for update;
 if not found then raise exception 'Đang chờ xưởng đồng bộ.';end if;
 if op='list' then
  return (f.data-'photos')||jsonb_build_object('seen',f.seen,'pending',f.command-'owner','reply',f.reply,
   'bindings',(select coalesce(jsonb_object_agg('ps-'||r.id,jsonb_build_object('model',r.model,'variant',r.variant,'origin',r.origin)),'{}') from plate_dispatch.requests r where r.ws=w and f.data->'orders'?('ps-'||r.id)));
 end if;
 if op='photos' then
  return (select coalesce(jsonb_object_agg(k,f.data->'photos'->k),'{}') from (select distinct value k from jsonb_array_elements_text(p->'keys') limit 20) t where f.data->'photos'?k);
 end if;
 if op not in ('skip','resize','cancel','qc','issue','done','delay','failed') or op is null or p->>'confirmed' is distinct from 'true' then raise exception 'Thiếu xác nhận.';end if;
 n:=(p->>'nonce')::uuid;
 if n is null then raise exception 'Thiếu mã thao tác.';end if;
 if n::text in (f.command->>'nonce',f.reply->>'nonce') then return to_jsonb(n);end if;
 if f.command is not null or f.seen is null or f.seen<now()-interval '90 seconds' or f.data->>'tag' is distinct from p->>'tag' then raise exception 'Xưởng bận hoặc dữ liệu đã đổi. Làm mới trước khi tiếp tục.';end if;
 if op='qc' then
  a:=f.data->'orders'->(p->>'id');
  if a is null or not exists(select 1 from plate_dispatch.requests r where r.ws=w and 'ps-'||r.id=p->>'id' and r.model=p->>'model' and r.variant=p->>'variant' and coalesce(r.origin,'') not like 'qa-%'
    union all select 1 from plate_dispatch.links l join plate_dispatch.hubs h on h.ws=l.ws where l.ws=w and l.model=p->>'model' and l.variant=p->>'variant' and (p->>'id') not like 'ps-%' and exists(select 1 from jsonb_array_elements(h.files) x where x->>'name'=l.filename and x->>'id'=a->>'standard')) then raise exception 'Kiểm tra liên kết model và phiên bản file.';end if;
 end if;
 if octet_length(p::text)>4096 then raise exception 'Lệnh quá dài.';end if;
 cmd:=p||jsonb_build_object('op',op,'owner',u,'expires',now()+interval '90 seconds');
 update plate_dispatch.floor_state set command=cmd where ws=w;
 return to_jsonb(n);
end $$;
revoke all on function plate_dispatch.floor_api(uuid,text,jsonb) from public;
grant execute on function plate_dispatch.floor_api(uuid,text,jsonb) to anon,authenticated;
create function public.workshop_floor(w uuid,op text,p jsonb) returns jsonb language sql security invoker set search_path='' as $$ select plate_dispatch.floor_api(w,op,p) $$;
revoke all on function public.workshop_floor(uuid,text,jsonb) from public;
grant execute on function public.workshop_floor(uuid,text,jsonb) to anon,authenticated;
