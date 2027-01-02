-- Proposals are immutable snapshots. Live state and commands have a separate lifecycle.
alter table plate_dispatch.requests add column live jsonb, add column command jsonb, add column reply jsonb;
create index dispatch_pending_command on plate_dispatch.requests(ws,created) where command is not null;
create function plate_dispatch.control(w uuid, op text, p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 r plate_dispatch.requests; x jsonb; u uuid:=auth.uid(); nonce uuid; cmd jsonb;
begin
 if op='sync' then
   if not exists(select 1 from plate_dispatch.hubs where ws=w and key_hash=encode(sha256(convert_to(p->>'key','UTF8')),'hex')) then raise exception 'Invalid controller';end if;
   for x in select value from jsonb_array_elements(p->'changes') loop
     update plate_dispatch.requests set live=x->'live',updated=now()
       where ws=w and id=(x->>'id')::uuid and version=x->>'version' and live is distinct from x->'live';
   end loop;
   if p?'receipt' then
     update plate_dispatch.requests set command=null,reply=p->'receipt',updated=now()
      where ws=w and id=(p->'receipt'->>'id')::uuid and command->>'nonce'=p->'receipt'->>'nonce';
   end if;
   update plate_dispatch.requests set reply=jsonb_build_object('nonce',command->>'nonce','ok',false,'message','Yêu cầu hết hạn hoặc quyền đã đổi. Kiểm tra lại tiến độ.'),command=null
    where ws=w and command is not null and ((command->>'expires')::timestamptz<now() or not exists(select 1 from public.workspaces where id=w and owner_user_id=(command->>'owner')::uuid));
   select command into cmd from plate_dispatch.requests where ws=w and command is not null order by created limit 1;
   return jsonb_build_object('command',cmd-'owner');
 end if;
 if u is null or not exists(select 1 from public.workspaces where id=w and owner_user_id=u) then raise exception 'Chỉ chủ xưởng được duyệt và xác nhận tiến độ.';end if;
 if op is null or op not in ('approve','replan','done','failed','delay') or p->>'confirmed' is distinct from 'true' then raise exception 'Cần xác nhận thao tác.';end if;
 nonce:=(p->>'nonce')::uuid;
 select * into r from plate_dispatch.requests where ws=w and id=(p->>'id')::uuid for update;
 if not found or nonce is null or r.live is null or r.origin like 'qa-%' or r.creator='00000000-0000-0000-0000-000000000000' then raise exception 'Đơn thử hoặc chưa có dữ liệu xưởng.';end if;
 if r.reply->>'nonce'=nonce::text or r.command->>'nonce'=nonce::text then return to_jsonb(nonce);end if;
 if r.command is not null then raise exception 'Xưởng đang xử lý yêu cầu trước.';end if;
 if not exists(select 1 from plate_dispatch.hubs where ws=w and seen>now()-interval '110 seconds') then raise exception 'Máy chính đang ngoại tuyến. Chờ kết nối lại.';end if;
 if r.live->>'tag' is null or r.live->>'tag' is distinct from p->>'tag' then raise exception 'Lịch đã thay đổi. Làm mới để kiểm tra lại.';end if;
 if op='approve' and (r.live->>'canApprove' is distinct from 'true' or p->>'materialsReviewed' is distinct from 'true') then raise exception 'Cần kiểm tra lịch và vật liệu trước khi duyệt.';end if;
 if op='replan' and r.live->>'canReplan' is distinct from 'true' then raise exception 'Chưa thể tính lại lịch.';end if;
 if op in ('done','failed','delay') and not exists(select 1 from jsonb_array_elements(r.live->'runs') a where a->>'id'=p->>'run' and a->>'editable'='true' and (op<>'done' or a->>'canDone'='true')) then raise exception 'Chưa xác minh đúng mẻ hoặc trạng thái máy đã đổi.';end if;
 cmd:=jsonb_build_object('id',r.id,'nonce',nonce,'op',op,'tag',r.live->>'tag','run',p->>'run','owner',u,'expires',now()+interval '2 minutes','version',r.version,'reviewed',p->>'materialsReviewed'='true');
 update plate_dispatch.requests set command=cmd,reply=null where ws=w and id=r.id;
 return to_jsonb(nonce);
end $$;
revoke all on function plate_dispatch.control(uuid,text,jsonb) from public;
grant execute on function plate_dispatch.control(uuid,text,jsonb) to authenticated,anon;
create function public.workshop_control(w uuid,op text,p jsonb) returns jsonb language sql security invoker set search_path=''
 as $$select plate_dispatch.control(w,op,p)$$;
revoke all on function public.workshop_control(uuid,text,jsonb) from public;
grant execute on function public.workshop_control(uuid,text,jsonb) to authenticated,anon;
