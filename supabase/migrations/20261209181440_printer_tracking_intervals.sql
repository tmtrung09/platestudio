alter table public.workspaces
  add column printer_tracking_enabled boolean not null default true;

alter table public.printer_cloud_connections
  add column last_sample_started_at timestamptz;

create function public.reset_printer_tracking_lease()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.printer_cloud_connections
  set lease_token = null, lease_until = null
  where workspace_id = new.id;
  return new;
end
$$;

create trigger reset_printer_tracking_lease
after update of printer_tracking_enabled on public.workspaces
for each row when (old.printer_tracking_enabled is distinct from new.printer_tracking_enabled)
execute function public.reset_printer_tracking_lease();

revoke all on function public.reset_printer_tracking_lease() from public, anon, authenticated;

create or replace function public.claim_printer_monitor(p_workspace uuid, p_token uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  perform 1 from public.workspaces where id = p_workspace and printer_tracking_enabled for share;
  if not found then return false; end if;

  update public.printer_cloud_connections
  set lease_token = p_token, lease_until = now() + interval '105 seconds', last_sample_started_at = now()
  where workspace_id = p_workspace
    and (lease_until is null or lease_until < now())
    and (last_sample_started_at is null or last_sample_started_at <= now() - interval '5 minutes');
  return found;
end
$$;

create or replace function public.commit_printer_monitor(p_workspace uuid, p_token uuid, p_state jsonb, p_events jsonb, p_runs jsonb)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare item jsonb;
begin
  perform 1 from public.workspaces where id = p_workspace and printer_tracking_enabled for share;
  if not found then raise exception 'Theo dõi máy in đã tắt' using errcode = 'PT409'; end if;

  perform 1 from public.printer_cloud_connections
  where workspace_id = p_workspace and lease_token = p_token and lease_until > now() for update;
  if not found then raise exception 'Phiên thu trạng thái đã hết hiệu lực' using errcode = 'PT409'; end if;

  insert into public.printer_monitor_states(workspace_id, data) values (p_workspace, p_state)
  on conflict(workspace_id) do update set data = excluded.data, updated_at = now();
  for item in select value from jsonb_array_elements(p_events) loop
    insert into public.printer_monitor_events(workspace_id, id, data) values (p_workspace, item->>'id', item)
    on conflict(workspace_id, id) do nothing;
  end loop;
  for item in select value from jsonb_array_elements(p_runs) loop
    insert into public.printer_monitor_runs(workspace_id, id, data) values (p_workspace, item->>'id', item)
    on conflict(workspace_id, id) do update set data = excluded.data, updated_at = now();
  end loop;
end
$$;
