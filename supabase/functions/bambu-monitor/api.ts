import { createClient } from "npm:@supabase/supabase-js@2.117.0";
import {
  applyTelemetry,
  applyPresence,
  comparePrinterProgress,
  issueFor,
  matchTask,
} from "../../../printer-core.mjs";
import { monitorMqtt } from "./mqtt.mjs";
import catalog from "./hms-en.json" with { type: "json" };
import translations from "./hms-vi.json" with { type: "json" };
import attribution from "./catalog-attribution.json" with {type:"json"};

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      ...cors,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
const enc = new TextEncoder();
const key = async () =>
  crypto.subtle.importKey(
    "raw",
    await crypto.subtle.digest(
      "SHA-256",
      enc.encode(
        "plate-printer-session-v1:" + Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
      ),
    ),
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
const base64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unbase64 = (s: string) =>
  Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function seal(session: unknown, workspace: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return {
    iv: base64(iv),
    cipher: base64(
      new Uint8Array(
        await crypto.subtle.encrypt(
          { name: "AES-GCM", iv, additionalData: enc.encode(workspace) },
          await key(),
          enc.encode(JSON.stringify(session)),
        ),
      ),
    ),
  };
}
async function unseal(data: any, workspace: string) {
  return JSON.parse(
    new TextDecoder().decode(
      await crypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: unbase64(data.iv),
          additionalData: enc.encode(workspace),
        },
        await key(),
        unbase64(data.cipher),
      ),
    ),
  );
}
const base = (region: string) =>
  region === "China" ? "https://api.bambulab.cn" : "https://api.bambulab.com";
const cloudStep = (path: string) =>
  path.endsWith('/sendemail/code') ? 'Gửi mã email' :
  path.endsWith('/user/login') ? 'Xác nhận mã email' :
  path.endsWith('/my/preference') ? 'Đọc định danh Bambu' :
  path.endsWith('/user/bind') ? 'Đọc danh sách máy' : 'Đọc dữ liệu Bambu';
// Never echo arbitrary upstream messages: they can include account/token details.
const safeCloudCode = (value: unknown) =>
  /^(?:\d{1,10}|[A-Z][A-Z0-9_]{0,31})$/.test(String(value)) ? String(value) : 'không xác định';
function tokenUsername(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    let payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    payload = payload.padEnd(Math.ceil(payload.length / 4) * 4, '=');
    const value = JSON.parse(new TextDecoder().decode(unbase64(payload))).username;
    return typeof value === 'string' && /^u_[A-Za-z0-9_-]{1,100}$/.test(value) ? value : null;
  } catch { return null; }
}
async function cloud(
  region: string,
  path: string,
  body?: unknown,
  token?: string,
  empty = false,
) {
  const step = cloudStep(path);
  let response: Response;
  try { response = await fetch(base(region) + path, {
    method: body ? "POST" : "GET",
    headers: {
      "User-Agent": "PlateStudio/1.0 (personal-printer-monitor)",
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  }); } catch { throw new Error(`${step}: không nhận được phản hồi Bambu. Thử lại sau.`); }
  const raw = (await response.text()).trim().replace(/^\uFEFF/, '').trim();
  if (raw.length > 2_000_000) throw new Error(`${step}: phản hồi Bambu quá lớn.`);
  let data: any;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = null; }
  const businessFailure = data && typeof data === 'object' && !Array.isArray(data) && (
    (data.code != null && !['0','200',''].includes(String(data.code))) ||
    data.success === false || data.success === 'false' ||
    (data.error != null && data.error !== '' && data.error !== false)
  );
  if (path.endsWith('/user/login') && (!response.ok || businessFailure)) {
    if (String(data?.code) === '1') throw new Error(`${step}: mã email đã hết hạn. Hãy gửi mã mới.`);
    if (String(data?.code) === '2') throw new Error(`${step}: mã email chưa đúng. Nhập mã mới nhất Bambu gửi.`);
  }
  if (!response.ok) throw new Error(`${step}: ` + (
    response.status === 401 ? 'Bambu từ chối phiên hoặc thông tin đăng nhập (HTTP 401).' :
    response.status === 403 ? 'Bambu từ chối quyền truy cập (HTTP 403). Không thể tự vượt xác thực.' :
    response.status === 429 ? 'Bambu giới hạn yêu cầu (HTTP 429). Chờ một lúc rồi thử lại.' :
    `Bambu trả HTTP ${response.status}${data?.code != null ? ' · mã '+safeCloudCode(data.code) : ''}.`
  ));
  if (!raw && empty) return { accepted: true };
  if (!data || typeof data !== 'object' || Array.isArray(data))
    throw new Error(`${step}: Bambu trả dữ liệu khác dự kiến (HTTP ${response.status}).`);
  if (businessFailure) throw new Error(`${step}: Bambu từ chối yêu cầu${data.code != null ? ' · mã '+safeCloudCode(data.code) : ''}.`);
  return data;
}
async function devices(session: any) {
  const data = await cloud(
    session.region,
    "/v1/iot-service/api/user/bind",
    undefined,
    session.token,
  );
  if (!Array.isArray(data.devices))
    throw new Error("Bambu chưa trả danh sách máy.");
  return data.devices
    .map((d: any) => ({
      id: String(d.dev_id || ""),
      name: String(d.name || "Máy in").slice(0, 120),
      model: String(
        d.dev_product_name ||
          ({ C12: "P1S", C11: "P1P", N2S: "A1", N1: "A1 mini" } as any)[
            d.dev_model_name
          ] ||
          d.dev_model_name ||
          "Bambu",
      ).replace("Bambu Lab ", ""),
      online: typeof d.online==='boolean'?d.online:null,
    }))
    .filter((d: any) => /^[\w-]{1,100}$/.test(d.id))
    .slice(0, 64);
}
const check = (result: any) => {
  if (result.error)
    throw new Error(
      "Chưa lưu được dữ liệu theo dõi. Giữ trạng thái cũ và thử lại.",
    );
  return result.data;
};
async function monitorData(admin: any, workspace: string, connection: any, body: any, trackingEnabled: boolean) {
  const state = check(await admin.from("printer_monitor_states").select("data,updated_at").eq("workspace_id", workspace).maybeSingle());
  const cursor = Math.max(0, Number(body.cursor) || 0);
  const [eventsResult, historyResult] = await Promise.all([
    admin.from("printer_monitor_events").select("seq,data").eq("workspace_id", workspace)
      .gt("seq", cursor).order("seq", { ascending: !body.initial }).limit(100),
    body.history === false ? null : admin.from("printer_monitor_runs")
      .select("id,data,linked_models,links_revision,updated_at").eq("workspace_id", workspace)
      .order("updated_at", { ascending: false })
      .range(Math.max(0, Number(body.offset) || 0), Math.max(0, Number(body.offset) || 0) + 49),
  ]);
  const events = check(eventsResult);
  const history = historyResult ? check(historyResult) : null;
  return {
    connected: !!connection, trackingEnabled,
    state: state?.data || { devices: {} }, updatedAt: state?.updated_at || null,
    events, history, moreEvents: events.length === 100,
    moreHistory: history ? history.length === 50 : undefined,
  };
}

export async function handle(req: Request, readMqtt = monitorMqtt) {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    if (Number(req.headers.get("content-length") || 0) > 8192)
      return json({ error: "Yêu cầu quá lớn" }, 413);
    const auth = req.headers.get("Authorization") || "";
    if (!auth.startsWith("Bearer "))
      return json({ error: "Cần đăng nhập Plate Studio" }, 401);
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data: userData, error: userError } = await admin.auth.getUser(
      auth.slice(7),
    );
    if (userError || !userData.user)
      return json({ error: "Phiên Plate Studio đã hết hạn" }, 401);
    const body = await req.json(),
      workspace = String(body.workspaceId || "");
    if (!/^[a-f0-9-]{36}$/.test(workspace))
      return json({ error: "Thiếu workspace" }, 400);
    const ws = check(
      await admin
        .from("workspaces")
      .select("owner_user_id,printer_tracking_enabled")
        .eq("id", workspace)
        .maybeSingle(),
    );
    const member = check(
      await admin
        .from("workspace_members")
        .select("permissions")
        .eq("workspace_id", workspace)
        .eq("user_id", userData.user.id)
        .maybeSingle(),
    );
    const owner = ws?.owner_user_id === userData.user.id;
    if (
      !owner &&
      (!member ||
        !["progress.view", "plates.plan"].some((p) =>
          member.permissions?.includes(p),
        ))
    )
      return json({ error: "Không có quyền xem máy của workspace này" }, 403);
    const action = String(body.action || "read");
    if(action==='about')return json({attribution});
    const trackingEnabled = ws?.printer_tracking_enabled !== false;
    if (action === "tracking") {
      if (body.enabled === undefined) return json({ trackingEnabled });
      if (!owner) return json({ error: "Chỉ chủ xưởng thay đổi theo dõi máy in." }, 403);
      if (typeof body.enabled !== "boolean") return json({ error: "Trạng thái theo dõi không hợp lệ." }, 400);
      const updated = check(await admin.from("workspaces")
        .update({ printer_tracking_enabled: body.enabled }).eq("id", workspace)
        .eq("owner_user_id", userData.user.id).select("printer_tracking_enabled").single());
      return json({ trackingEnabled: updated.printer_tracking_enabled });
    }
    if (["email", "connect", "disconnect"].includes(action) && !owner)
      return json({ error: "Chỉ chủ xưởng kết nối tài khoản Bambu" }, 403);
    if (action === "email") {
      const email = String(body.email || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
        return json({ error: "Email không hợp lệ" }, 400);
      if (
        !check(
          await admin.rpc("claim_printer_login_code", {
            p_workspace: workspace,
          }),
        )
      )
        return json({ error: "Chờ 60 giây trước khi gửi mã email mới." }, 429);
      await cloud(
        body.region === "China" ? "China" : "Global",
        "/v1/user-service/user/sendemail/code",
        { email, type: "codeLogin" },
        undefined,
        true,
      );
      return json({ ok: true });
    }
    if (action === "connect") {
      const email = String(body.email || "").trim(),
        code = String(body.code || "").trim(),
        region = body.region === "China" ? "China" : "Global";
      if (
        !email.includes("@") ||
        email.length > 254 ||
        !/^\d{4,12}$/.test(code)
      )
        return json({ error: "Kiểm tra email và mã xác nhận" }, 400);
      const login = await cloud(region, "/v1/user-service/user/login", {
        account: email,
        code,
      });
      if (typeof login.accessToken !== "string" || !login.accessToken)
        return json({ error: "Bambu chưa cấp phiên đăng nhập" }, 401);
      // Like PrintPeek: prefer the username already in the token. This is only
      // a MQTT identifier, not proof of auth; MQTT still validates the token.
      let username = tokenUsername(login.accessToken);
      if (!username) {
        const preference = await cloud(region, "/v1/design-user-service/my/preference", undefined, login.accessToken);
        const uid = String(preference.uid ?? '');
        if (!/^[A-Za-z0-9_-]{1,100}$/.test(uid))
          return json({ error: "Đọc định danh Bambu: phản hồi chưa có UID hợp lệ." }, 502);
        username = 'u_' + uid;
      }
      const session = {
        token: login.accessToken,
        username,
        region,
      };
      const list = await devices(session);
      // Confirm the actual MQTT reading permission before replacing a working login.
      if (list.length) {
        const probe = new AbortController(),
          timer = setTimeout(() => probe.abort(), 25000);
        let ready = false;
        try {
          await monitorMqtt(
            (options: any) => Deno.connectTls(options),
            session,
            list.map((d: any) => d.id),
            async () => {},
            probe.signal,
            {
              onReady: async () => {
                ready = true;
                probe.abort();
              },
            },
          );
        } finally {
          clearTimeout(timer);
        }
        if (!ready)
          throw new Error(
            "Bambu Cloud chưa xác nhận quyền đọc máy. Liên kết cũ vẫn được giữ.",
          );
      }
      // Do not replace the working connection until authentication AND devices succeeded.
      check(
        await admin
          .from("printer_cloud_connections")
          .upsert({
            workspace_id: workspace,
            sealed_session: await seal(session, workspace),
            connected_by: userData.user.id,
            updated_at: new Date().toISOString(),
            lease_token: null,
            lease_until: null,
          }),
      );
      return json({ ok: true, devices: list });
    }
    if (action === "disconnect") {
      check(
        await admin
          .from("printer_cloud_connections")
          .delete()
          .eq("workspace_id", workspace),
      );
      return json({ ok: true });
    }
    if (action === "models") {
      if (!owner && !member?.permissions?.includes("plates.plan"))
        return json({ error: "Không có quyền ghép model cho mẻ" }, 403);
      const id = String(body.runId || ""),
        items = body.models;
      if (!id || !Array.isArray(items) || items.length > 100)
        return json({ error: "Danh sách model không hợp lệ" }, 400);
      const ids = [
        ...new Set(items.map((item: any) => String(item.modelId || ""))),
      ];
      const available = ids.length
        ? check(
            await admin
              .from("models")
              .select("id,data")
              .eq("workspace_id", workspace)
              .in("id", ids),
          )
        : [];
      const linked = [];
      for (const item of items) {
        const model = available.find(
            (row: any) => row.id === item.modelId,
          )?.data,
          variant = item.variantId
            ? model?.variants?.find((v: any) => v.id === item.variantId)
            : null;
        if (
          !model ||
          (item.variantId && !variant) ||
          !Number.isInteger(item.qty) ||
          item.qty < 1 ||
          item.qty > 99999
        )
          return json(
            { error: "Model/biến thể/số lượng không hợp lệ trong workspace" },
            400,
          );
        linked.push({
          modelId: item.modelId,
          modelName: model.name,
          variantId: variant?.id || null,
          variantName: variant?.name || "",
          qty: item.qty,
          image: model.images?.[0] || null,
        });
      }
      if (!body.revision || !Number.isFinite(Date.parse(body.revision)))
        return json({ error: "Cần tải lại mẻ trước khi lưu" }, 400);
      const saved = check(
        await admin
          .from("printer_monitor_runs")
          .update({
            linked_models: linked,
            links_revision: new Date().toISOString(),
          })
          .eq("workspace_id", workspace)
          .eq("id", id)
          .eq("links_revision", body.revision)
          .select("id"),
      );
      if (!saved.length)
        return json(
          {
            error:
              "Mẻ đã đổi trên thiết bị khác. Giữ lựa chọn, tải lại mẻ rồi lưu lại.",
          },
          409,
        );
      return json({ ok: true });
    }
    const connection = check(await admin.from("printer_cloud_connections")
      .select("sealed_session").eq("workspace_id", workspace).maybeSingle());
    if (action === "read" && body.runId) {
      const run = check(await admin.from("printer_monitor_runs").select("id,data,linked_models,links_revision,updated_at")
        .eq("workspace_id", workspace).eq("id", String(body.runId)).maybeSingle());
      return run ? json({ run }) : json({ error: "Mẻ chưa có trong workspace này" }, 404);
    }
    if (action === "read") return json(await monitorData(admin, workspace, connection, body, trackingEnabled));
    if (action !== "sample" && action !== "stream") return json({ error: "Thao tác không hợp lệ" }, 400);
    if (action === "stream" && !connection) return json({ error: "Chưa kết nối Bambu Cloud" }, 409);

    const token = crypto.randomUUID();
    const claimed = trackingEnabled && connection && check(await admin.rpc("claim_printer_monitor", {
      p_workspace: workspace, p_token: token,
    }));
    if (!claimed) {
      if (action === "stream") return json({ busy: true, trackingEnabled });
      return json(await monitorData(admin, workspace, connection, body, trackingEnabled));
    }
    const abort = new AbortController();
    const cancel = () => abort.abort();
    req.signal.addEventListener("abort", cancel, { once: true });
    if (req.signal.aborted) cancel();
    try {
      if (req.signal.aborted) return json({ cancelled: true });
      const session = await unseal(connection.sealed_session, workspace);
      const [list, stored] = await Promise.all([
        devices(session),
        admin.from("printer_monitor_states").select("data").eq("workspace_id", workspace).maybeSingle().then(check),
      ]);
      const snapshot = stored?.data || { devices: {} };
      snapshot.devices ||= {};
      const previous = { ...snapshot.devices };
      const events: any[] = [];
      const runs = new Map<string, any>();
      const startedAt = new Date().toISOString();
      snapshot.boundDevices = list;
      snapshot.connectionObservedAt = startedAt;
      const byId = new Map<string, any>();
      for (const d of list) {
        byId.set(d.id, d);
        const state = previous[d.id];
        if (state) {
          const result = applyPresence(state, d.online, startedAt);
          snapshot.devices[d.id] = result.state;
          events.push(...result.events);
        } else {
          snapshot.devices[d.id] = { ...d, phase: "UNKNOWN", issues: [], serial: 0 };
        }
      }
      const onlineIds = list.filter((d: any) => d.online !== false).map((d: any) => d.id);
      const requests = onlineIds.filter((id: string) => Date.now() -
        Date.parse(previous[id]?.lastSnapshotRequest || "1970-01-01") >= 300000);
      let ready = !onlineIds.length;
      const reported = new Set<string>();
      if (onlineIds.length && !req.signal.aborted) {
        const timeout = setTimeout(cancel, 20000);
        try {
          await readMqtt((options: any) => Deno.connectTls(options), session, onlineIds, async (id: string, payload: any) => {
            if (abort.signal.aborted || !payload?.print || !byId.has(id)) return;
            const at = new Date().toISOString();
            const result = applyTelemetry(snapshot.devices[id], byId.get(id), payload, at,
              (kind: string, code: string, model: string) => issueFor(kind, code, model, catalog, translations));
            if (!result.state) return;
            const data = payload.print;
            if (data.mc_percent != null && data.mc_percent !== "" && Number.isFinite(Number(data.mc_percent))) {
              result.state.percentObservedAt = at;
              reported.add(id);
            }
            if (data.mc_remaining_time != null && data.mc_remaining_time !== "" && Number.isFinite(Number(data.mc_remaining_time))) {
              result.state.etaObservedAt = at;
            }
            snapshot.devices[id] = result.state;
            events.push(...result.events);
            for (const run of result.runs) runs.set(run.id, run);
          }, abort.signal, {
            requestSnapshots: requests,
            onReady: async () => {
              ready = true;
              for (const id of requests) snapshot.devices[id].lastSnapshotRequest = new Date().toISOString();
            },
          });
        } catch (error) {
          if (!abort.signal.aborted && (!ready || !reported.size)) throw error;
        } finally {
          clearTimeout(timeout);
        }
      }
      if (req.signal.aborted) return json({ cancelled: true });
      if (!ready) return json({ error: "Bambu chưa trả dữ liệu máy trong lượt kiểm tra." }, 504);

      if ([...runs.values()].some(run => run.result === "running" && !run.thumbnail)) {
        try {
          const tasks = await cloud(session.region, "/v1/user-service/my/tasks?limit=50", undefined, session.token);
          for (const id of reported) {
            const state = snapshot.devices[id];
            const task = matchTask(tasks, state);
            if (!task || !state.run) continue;
            const cover = String(task.cover || "");
            if (cover.startsWith("https://")) {
              const url = new URL(cover);
              if (!url.username && !url.password) state.run.thumbnail = url.href;
            }
            state.run.cloudTask = { id: String(task.id), deviceId: String(task.deviceId), taskId: String(task.taskId) };
            runs.set(state.run.id, state.run);
          }
        } catch {
          // A missing cover must never interrupt sampling.
        }
      }
      for (const id of reported) {
        const state = snapshot.devices[id];
        state.progressCheck = comparePrinterProgress(previous[id], state);
      }
      if (req.signal.aborted) return json({ cancelled: true });
      const commit = await admin.rpc("commit_printer_monitor", {
        p_workspace: workspace, p_token: token, p_state: snapshot,
        p_events: events, p_runs: [...runs.values()],
      });
      if (commit.error?.code === "PT409") {
        const current = check(await admin.from("workspaces").select("printer_tracking_enabled").eq("id", workspace).maybeSingle());
        if (action === "stream") return json({ busy: true, trackingEnabled: current?.printer_tracking_enabled !== false });
        return json(await monitorData(admin, workspace, connection, body, current?.printer_tracking_enabled !== false));
      }
      check(commit);
      if (action === "stream") {
        return new Response('{"kind":"update"}\n', { headers: { ...cors, "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
      }
      return json(await monitorData(admin, workspace, connection, body, trackingEnabled));
    } finally {
      req.signal.removeEventListener("abort", cancel);
      await admin.from("printer_cloud_connections").update({ lease_until: null }).eq("workspace_id", workspace).eq("lease_token", token);
    }
  } catch (error) {
    return json(
      {
        error:
          error instanceof Error ? error.message : "Không kết nối được máy in",
      },
      502,
    );
  }
}
