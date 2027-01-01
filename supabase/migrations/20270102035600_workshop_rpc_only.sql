create policy controller_rpc_only on plate_dispatch.hubs as restrictive for all to public using (false) with check (false);
create policy controller_rpc_only on plate_dispatch.links as restrictive for all to public using (false) with check (false);
create policy controller_rpc_only on plate_dispatch.requests as restrictive for all to public using (false) with check (false);
