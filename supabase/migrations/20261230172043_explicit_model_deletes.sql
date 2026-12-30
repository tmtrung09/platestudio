-- Older clients infer deletes from missing cache entries. Require a confirmed selection.
revoke delete on public.models from public, anon, authenticated;

create or replace function public.delete_confirmed_models(p_workspace_id uuid, p_models jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_custom_counter_account(p_workspace_id)
    or not (coalesce(public.is_workspace_owner(p_workspace_id), false) or exists (
      select 1 from public.workspace_members
      where workspace_id = p_workspace_id and user_id = auth.uid()
        and role <> 'store_custom' and permissions ? 'models.manage'
    )) then
    raise exception 'Bạn không có quyền xoá model.' using errcode = '42501';
  end if;

  if jsonb_typeof(p_models) is distinct from 'array' or jsonb_array_length(p_models) = 0
    or exists (select 1 from jsonb_array_elements(p_models) m
               where nullif(m->>'id', '') is null) then
    raise exception 'Thiếu danh sách model đã xác nhận.' using errcode = '22023';
  end if;

  -- A retry may find rows already deleted. Roll back the whole selection on a newer edit.
  perform 1 from public.models
    where workspace_id = p_workspace_id and id in (select m->>'id' from jsonb_array_elements(p_models) m)
    order by id for update;
  if exists (
    select 1 from public.models t join jsonb_array_elements(p_models) m on t.id = m->>'id'
    where t.workspace_id = p_workspace_id and t.data is distinct from m
  ) then
    raise exception 'Model đã thay đổi. Hãy tải lại và kiểm tra trước khi xoá.' using errcode = 'PT409';
  end if;
  delete from public.models t using jsonb_array_elements(p_models) m
    where t.workspace_id = p_workspace_id and t.id = m->>'id' and t.data = m;
end;
$$;
revoke all on function public.delete_confirmed_models(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.delete_confirmed_models(uuid,jsonb) to authenticated;
