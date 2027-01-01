-- The controller only receives file revisions and compute requests. No access to production writes.
create schema if not exists plate_dispatch;
revoke all on schema plate_dispatch from public;
grant usage on schema plate_dispatch to authenticated,anon;
create table plate_dispatch.hubs(
 ws uuid primary key references public.workspaces(id) on delete cascade,
 key_hash text unique not null, seen timestamptz, workers int default 0,
 files jsonb not null default '[]', rev text
);
create table plate_dispatch.links(
 ws uuid references plate_dispatch.hubs on delete cascade, model text, variant text,
 filename text not null, changed timestamptz default now(), primary key(ws,model,variant)
);
create table plate_dispatch.requests(
 ws uuid references plate_dispatch.hubs on delete cascade,id uuid, model text not null, variant text not null,
 title text not null, filename text not null, version text not null, qty int not null check(qty between 1 and 1000),
 machines jsonb not null, origin text, creator uuid not null, status text not null default 'queued',
 result jsonb, created timestamptz not null default now(), updated timestamptz not null default now(),
 primary key(ws,id)
);
create index dispatch_recent on plate_dispatch.requests(ws,created desc,id);
create unique index dispatch_active on plate_dispatch.requests(ws,model,variant,origin) where status in ('queued','working');
alter table plate_dispatch.hubs enable row level security;
alter table plate_dispatch.links enable row level security;
alter table plate_dispatch.requests enable row level security;
revoke all on all tables in schema plate_dispatch from anon,authenticated,public;

create function plate_dispatch.exchange(w uuid,op text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); own boolean; h plate_dispatch.hubs; r plate_dispatch.requests;
 m text:=p->>'model'; v text:=coalesce(p->>'variant',''); f text; src jsonb; foundfile jsonb;
begin
 if op='tick' then
   select * into h from plate_dispatch.hubs where ws=w and key_hash=encode(sha256(convert_to(p->>'key','UTF8')),'hex');
   if not found then raise exception 'Invalid controller'; end if;
   if p?'files' then
     if jsonb_typeof(p->'files')<>'array' then raise exception 'Invalid files';end if;
     update plate_dispatch.hubs set files=p->'files',rev=p->>'rev' where ws=w;
   end if;
   if h.seen is null or h.seen<now()-interval '40 seconds' or h.workers is distinct from (p->>'workers')::int then
     update plate_dispatch.hubs set seen=now(),workers=(p->>'workers')::int where ws=w;
   end if;
   if p?'result' then
     if p->>'status' not in ('working','finished','partial','failed') then raise exception 'Invalid status';end if;
     update plate_dispatch.requests set result=p->'result',status=p->>'status',updated=now()
       where ws=w and id=(p->>'id')::uuid and status in ('queued','working')
       and (status is distinct from p->>'status' or result is distinct from p->'result');
   end if;
   select * into r from plate_dispatch.requests where ws=w and status in ('queued','working') order by created limit 1;
   return jsonb_build_object('rev',coalesce(case when p?'files' then p->>'rev' end,h.rev),'job',
     case when r.id is not null then jsonb_build_object('id',r.id,'version',r.version,'qty',r.qty,'machines',r.machines,'filename',r.filename) end);
 end if;
 own:=exists(select 1 from public.workspaces where id=w and owner_user_id=u);
 if u is null or not (own or exists(select 1 from public.workspace_members where workspace_id=w and user_id=u and permissions ? 'plates.plan')) then raise exception 'Không có quyền lập kế hoạch tại xưởng này.'; end if;
 select * into h from plate_dispatch.hubs where ws=w;
 if not found then raise exception 'Workspace chưa ghép nối máy điều phối.'; end if;
 if op='list' then
   return jsonb_build_object('seen',h.seen,'workers',h.workers,'files',h.files,'owner',own,
    'links',coalesce((select jsonb_agg(jsonb_build_object('model',model,'variant',variant,'filename',filename)) from plate_dispatch.links where ws=w),'[]'),
    'requests',coalesce((select jsonb_agg(to_jsonb(t)-'ws'-'creator' order by t.created desc,t.id) from
     (select * from plate_dispatch.requests where ws=w order by created desc,id limit 12 offset least(100000,greatest(0,coalesce((p->>'offset')::int,0)))) t),'[]'));
 end if;
 if op not in ('link','unlink','send') or op is null then raise exception 'Invalid action';end if;
 if op in ('link','unlink') and not own then raise exception 'Chỉ chủ xưởng được sửa liên kết.';end if;
 if op='send' then
   select * into r from plate_dispatch.requests where ws=w and id=(p->>'id')::uuid;
   if found then
     if r.creator=u and r.model=m and r.variant=v and r.qty=(p->>'qty')::int and r.version=p->>'version' and r.machines=p->'machines' then return to_jsonb(r.id);end if;
     raise exception 'Mã yêu cầu đã dùng.';
   end if;
 end if;
 if op='unlink' then
   delete from plate_dispatch.links where ws=w and model=m and variant=v and filename=p->>'filename';
   return 'true'::jsonb;
 end if;
 select data into src from public.models where workspace_id=w and id=m;
 if src is null or (v<>'' and not exists(select 1 from jsonb_array_elements(src->'variants') a where a->>'id'=v)) then raise exception 'Hãy đồng bộ model và biến thể trước.';end if;
 if op='link' then f:=p->>'filename';
 else select filename into f from plate_dispatch.links where ws=w and model=m and variant=v for share;end if;
 select a into foundfile from jsonb_array_elements(h.files) a where a->>'name'=f and a->>'state'='ready' and a->>'id'=p->>'version';
 if foundfile is null then raise exception 'File chưa sẵn sàng hoặc đã đổi. Làm mới để kiểm tra.';end if;
 if op='link' then
   insert into plate_dispatch.links(ws,model,variant,filename) values(w,m,v,f)
    on conflict(ws,model,variant) do update set filename=excluded.filename,changed=now();
   return 'true'::jsonb;
 end if;
 if jsonb_typeof(p->'machines') is distinct from 'array' or jsonb_array_length(p->'machines') not between 1 and 4
   or not (p->'machines' <@ '["A1","P1S","P2S","H2S"]'::jsonb) then raise exception 'Chọn dòng máy hợp lệ.';end if;
 if exists(select 1 from plate_dispatch.requests where ws=w and status in ('queued','working') and model=m and variant=v and origin=left(coalesce(p->>'origin',''),300)) then raise exception 'Nhu cầu này đã có yêu cầu đang chờ. Xem danh sách phương án.';end if;
 insert into plate_dispatch.requests(ws,id,model,variant,title,filename,version,qty,machines,origin,creator)
 values(w,(p->>'id')::uuid,m,v,coalesce(src->>'name',m),f,foundfile->>'id',(p->>'qty')::int,p->'machines',left(coalesce(p->>'origin',''),300),u);
 return to_jsonb(p->>'id');
end $$;
revoke all on function plate_dispatch.exchange(uuid,text,jsonb) from public;
grant execute on function plate_dispatch.exchange(uuid,text,jsonb) to authenticated,anon;
create function public.workshop_proposal(w uuid,op text,p jsonb) returns jsonb language sql security invoker set search_path=''
 as $$select plate_dispatch.exchange(w,op,p)$$;
revoke all on function public.workshop_proposal(uuid,text,jsonb) from public;
grant execute on function public.workshop_proposal(uuid,text,jsonb) to authenticated,anon;
