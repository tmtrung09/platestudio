-- Preserve the installed permission, revision, tombstone and idempotency checks.
-- A committed request may be replayed, including an ACK lost by an older client.
do $migration$
declare
  original text := pg_get_functiondef('public.commit_production_sync(uuid,uuid,jsonb)'::regprocedure);
  marker text := 'desired:=nullif(change->''data'',''null''::jsonb);';
  guard text := $guard$
    if desired is null and change->'confirmedDelete' is distinct from 'true'::jsonb then
      raise exception 'Thiếu xác nhận xoá đơn, plate hoặc part. Hãy kiểm tra lại trên bản mới.' using errcode='PT409';
    end if;$guard$;
begin
  if position(guard in original)=0 then
    if array_length(string_to_array(original,marker),1)<>2 or position('return prior.result;' in original)=0
      or position('return prior.result;' in original)>position(marker in original) then
      raise exception 'Unexpected production sync definition';
    end if;
    execute replace(original,marker,marker||guard);
  end if;
end;
$migration$;

-- Only scoped RPCs may remove records. In particular, a paged batch gallery
-- is never the complete set of reports owned by a workshop.
revoke delete on public.orders, public.plates, public.plate_items, public.projects,
  public.filaments, public.batch_reports, public.settings from public, anon, authenticated;

create or replace function public.delete_confirmed_record(
  w uuid, collection text, record_id text, expected jsonb, only_uploading boolean default false
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  permissions jsonb;
  removed integer;
begin
  if actor is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
     or public.is_custom_counter_account(w) or nullif(record_id,'') is null then
    raise exception 'Không có quyền xoá.' using errcode='42501';
  end if;
  select m.permissions into permissions from public.workspace_members m
    where m.workspace_id=w and m.user_id=actor and m.role<>'store_custom';
  if not coalesce(public.is_workspace_owner(w),false) and not coalesce(
    permissions ? 'data.manage' or case collection
      when 'projects' then permissions ? 'projects.manage'
      when 'filaments' then permissions ? 'models.manage'
      when 'batch_reports' then permissions ? 'batches.manage' or (only_uploading and permissions ? 'batches.report')
      else false end,false) then
    raise exception 'Không có quyền xoá trong xưởng.' using errcode='42501';
  end if;
  if collection='batch_reports' then
    delete from public.batch_reports where workspace_id=w and id=record_id
      and (only_uploading=false or (data->>'status'='uploading'
        and (expected is null or updated_at <= least((expected->>'cutoff')::timestamptz,now()-interval '30 minutes'))));
  elsif collection in ('projects','filaments') and expected->>'id'=record_id then
    execute format('delete from public.%I where workspace_id=$1 and id=$2 and data=$3',collection)
      using w,record_id,expected;
    get diagnostics removed=row_count;
    if removed=0 then
      execute format('select count(*) from public.%I where workspace_id=$1 and id=$2',collection)
        into removed using w,record_id;
      if removed>0 then
        raise exception 'Dữ liệu đã thay đổi, cần đối chiếu trước khi xoá.' using errcode='PT409';
      end if;
    end if;
    return true;
  else
    raise exception 'Thiếu bản ghi đã chọn.' using errcode='22023';
  end if;
  get diagnostics removed=row_count;
  return removed=1;
end;
$$;
revoke all on function public.delete_confirmed_record(uuid,text,text,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.delete_confirmed_record(uuid,text,text,jsonb,boolean) to authenticated;
