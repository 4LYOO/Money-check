/**
 * Relais de synchro Money Check — version en un seul fichier, à coller dans l’éditeur
 * de Cloudflare (Workers › Modifier le code). Généré depuis worker/src (ne pas modifier ici :
 * relancer « npm run relais »).
 * Il ne stocke que des blocs CHIFFRÉS : il ne connaît ni la clé du couple, ni le contenu.
 */
// worker/src/relay.ts
var MAX_BODY = 4 * 1024 * 1024;
var PAGE = 50;
var COMPACTION_MARGIN_MS = 5 * 60 * 1e3;
var SPACE_RE = /^[0-9a-f]{32}$/;
var pad = (n) => String(Math.max(0, Math.floor(n))).padStart(15, "0");
async function sha256hex(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function cors(request, env) {
  const origin = request.headers.get("Origin") ?? "";
  const allowed = (env.ALLOWED_ORIGIN ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const ok = allowed.length === 0 || allowed.includes(origin);
  return ok && origin ? {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin"
  } : {};
}
function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers }
  });
}
async function handle(request, env) {
  const h = cors(request, env);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (request.headers.get("Origin") && !h["Access-Control-Allow-Origin"]) return json({ error: "origine refus\xE9e" }, 403, {});
  const url = new URL(request.url);
  const m = /^\/v1\/spaces\/([^/]+)\/(events|snapshot)$/.exec(url.pathname);
  if (!m) return json({ error: "introuvable" }, 404, h);
  const [, space, resource] = m;
  if (!SPACE_RE.test(space)) return json({ error: "espace invalide" }, 400, h);
  const token = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (!token) return json({ error: "jeton manquant" }, 401, h);
  const tokenHash = await sha256hex(token);
  const stored = await env.RELAY.get(`${space}:auth`);
  const isWrite = request.method !== "GET";
  if (stored === null) {
    if (!isWrite) return json({ events: [], next: null, snapshot: null }, 200, h);
  } else if (stored !== tokenHash) {
    return json({ error: "jeton refus\xE9" }, 403, h);
  }
  const readBody = async () => {
    const len = Number(request.headers.get("Content-Length") ?? 0);
    if (len > MAX_BODY) throw new Error("trop gros");
    const text = await request.text();
    if (text.length > MAX_BODY) throw new Error("trop gros");
    const b = JSON.parse(text);
    if (typeof b.iv !== "string" || typeof b.data !== "string" || b.iv.length > 64) throw new Error("bloc invalide");
    return b;
  };
  try {
    if (resource === "events" && request.method === "POST") {
      const b = await readBody();
      if (stored === null) await env.RELAY.put(`${space}:auth`, tokenHash);
      const ts = Date.now();
      const id = crypto.randomUUID().slice(0, 8);
      const device = typeof b.device === "string" ? b.device.slice(0, 64) : "";
      await env.RELAY.put(`${space}:e:${pad(ts)}:${id}`, JSON.stringify({ ts, iv: b.iv, data: b.data, device }));
      return json({ ok: true, ts }, 201, h);
    }
    if (resource === "events" && request.method === "GET") {
      const since = Math.max(0, Number(url.searchParams.get("since") ?? 0) || 0);
      const meta = JSON.parse(await env.RELAY.get(`${space}:meta`) ?? '{"compactedUntil":0}');
      let snapshot = null;
      if (since < meta.compactedUntil) snapshot = JSON.parse(await env.RELAY.get(`${space}:snapshot`) ?? "null");
      const prefix = `${space}:e:`;
      const listed = await env.RELAY.list({ prefix, cursor: url.searchParams.get("cursor") ?? void 0, limit: 1e3 });
      const keys = listed.keys.map((k) => k.name).filter((k) => Number(k.slice(prefix.length, prefix.length + 15)) >= since);
      const page = keys.slice(0, PAGE);
      const events = (await Promise.all(page.map((k) => env.RELAY.get(k)))).filter(Boolean).map((v) => JSON.parse(v));
      const more = keys.length > PAGE || !listed.list_complete;
      const next = more ? keys.length > PAGE ? events[events.length - 1].ts : null : null;
      return json({ events, next, cursor: keys.length > PAGE ? null : listed.cursor ?? null, more, snapshot }, 200, h);
    }
    if (resource === "snapshot" && request.method === "PUT") {
      const b = await readBody();
      if (stored === null) await env.RELAY.put(`${space}:auth`, tokenHash);
      const upTo = Math.min(Date.now(), Number(b.upTo) || 0);
      const compactedUntil = upTo - COMPACTION_MARGIN_MS;
      if (compactedUntil <= 0) return json({ error: "instantan\xE9 trop r\xE9cent" }, 400, h);
      await env.RELAY.put(`${space}:snapshot`, JSON.stringify({ ts: upTo, iv: b.iv, data: b.data }));
      await env.RELAY.put(`${space}:meta`, JSON.stringify({ compactedUntil }));
      const prefix = `${space}:e:`;
      let cursor;
      let deleted = 0;
      do {
        const l = await env.RELAY.list({ prefix, cursor, limit: 1e3 });
        for (const k of l.keys) {
          if (Number(k.name.slice(prefix.length, prefix.length + 15)) < compactedUntil) {
            await env.RELAY.delete(k.name);
            deleted++;
          }
        }
        cursor = l.list_complete ? void 0 : l.cursor;
      } while (cursor);
      return json({ ok: true, deleted, compactedUntil }, 200, h);
    }
    return json({ error: "m\xE9thode non prise en charge" }, 405, h);
  } catch (e) {
    return json({ error: e.message }, 400, h);
  }
}

// worker/src/index.ts
var index_default = {
  fetch(request, env) {
    return handle(request, env);
  }
};
export {
  index_default as default
};
