/*
 * Łącznościówka — serwer terminala tłumacza (Cloudflare Worker + D1).
 * Strona systemu (GitHub Pages) wysyła tu propozycje tłumaczeń i głosy.
 * Raz w tygodniu .github/workflows/tlumaczenia.yml pobiera /api/export i otwiera JEDEN zbiorczy PR.
 * Wiązania: DB (D1 foe-tlumaczenia), sekrety SALT (sól do skrótów IP) i TURNSTILE_SECRET; SOURCE (opcjonalnie, do testów).
 */
const LANGS = ["de", "es", "fr", "pt", "cs", "ru", "uk", "ja", "zh", "ko"];
const ORIGINS = ["https://v-cancrosa.github.io", "http://localhost:8080", "http://127.0.0.1:8080"];
const SOURCE = "https://v-cancrosa.github.io/Fallout-Equestria-Forge-System/tlumaczenia/zrodlo.json";
const DAILY = 120;           // propozycji + głosów na adres dziennie
const MAX_TEXT = 1500;

let srcCache = null, srcAt = 0;
async function sourceKeys(env) {
  if (srcCache && Date.now() - srcAt < 3600e3) return srcCache;
  const r = await fetch(env.SOURCE || SOURCE, { cf: { cacheTtl: 3600 } });
  if (!r.ok) throw new Error("source " + r.status);
  const j = await r.json();
  srcCache = new Set(j.items.map(i => i[0]));
  srcAt = Date.now();
  return srcCache;
}

const holes = s => [...new Set(s.match(/\{[a-zA-Z0-9_]+\}/g) || [])].sort().join(",");

function cors(req) {
  const o = req.headers.get("Origin");
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(o) ? o : ORIGINS[0],
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}
const json = (req, data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...cors(req), ...extra } });

async function ipHash(req, env) {
  const ip = req.headers.get("CF-Connecting-IP") || "0";
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode((env.SALT || "") + ip));
  return [...new Uint8Array(d)].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function spend(env, ip) {
  const day = new Date().toISOString().slice(0, 10);
  const r = await env.DB.prepare(
    "INSERT INTO quota (ip, day, n) VALUES (?1, ?2, 1) ON CONFLICT (ip, day) DO UPDATE SET n = n + 1 RETURNING n"
  ).bind(ip, day).first();
  return r.n <= DAILY;
}

async function turnstile(env, token, req) {
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const f = new FormData();
  f.append("secret", env.TURNSTILE_SECRET);
  f.append("response", token);
  f.append("remoteip", req.headers.get("CF-Connecting-IP") || "");
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: f });
  return (await r.json()).success === true;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(req) });
    try {
      // postęp języków na tablicy: ile kluczy ma choć jedną propozycję
      if (p === "/api/stats" && req.method === "GET") {
        const { results } = await env.DB.prepare(
          "SELECT lang, COUNT(DISTINCT skey) AS keys, COUNT(*) AS total FROM suggestions WHERE hidden = 0 GROUP BY lang"
        ).all();
        return json(req, { langs: LANGS, stats: results }, 200, { "Cache-Control": "public, max-age=60" });
      }
      // klucze, które w danym języku już mają propozycję (terminal podsuwa najpierw puste)
      if (p === "/api/done" && req.method === "GET") {
        const lang = url.searchParams.get("lang");
        if (!LANGS.includes(lang)) return json(req, { error: "lang" }, 400);
        const { results } = await env.DB.prepare(
          "SELECT DISTINCT skey FROM suggestions WHERE lang = ?1 AND hidden = 0"
        ).bind(lang).all();
        return json(req, { keys: results.map(r => r.skey) });
      }
      // propozycje dla jednego tekstu
      if (p === "/api/key" && req.method === "GET") {
        const lang = url.searchParams.get("lang"), key = url.searchParams.get("key") || "";
        if (!LANGS.includes(lang)) return json(req, { error: "lang" }, 400);
        const { results } = await env.DB.prepare(
          "SELECT id, text, votes FROM suggestions WHERE lang = ?1 AND skey = ?2 AND hidden = 0 ORDER BY votes DESC, id LIMIT 20"
        ).bind(lang, key).all();
        return json(req, { items: results });
      }
      if (p === "/api/suggest" && req.method === "POST") {
        const b = await req.json();
        if (b.hp) return json(req, { ok: true });                       // pułapka na boty
        const lang = b.lang, key = String(b.key || ""), text = String(b.text || "").trim();
        if (!LANGS.includes(lang)) return json(req, { error: "lang" }, 400);
        if (!text || text.length > MAX_TEXT) return json(req, { error: "length" }, 400);
        if (!(await sourceKeys(env)).has(key)) return json(req, { error: "key" }, 400);
        if (holes(key.replace(/^[a-z]+\|/, "")) !== holes(text)) return json(req, { error: "placeholders", need: holes(key) }, 400);
        if (!(await turnstile(env, b.ts, req))) return json(req, { error: "turnstile" }, 403);
        const ip = await ipHash(req, env);
        if (!(await spend(env, ip))) return json(req, { error: "quota" }, 429);
        const r = await env.DB.prepare(
          "INSERT INTO suggestions (lang, skey, text, ip) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (lang, skey, text) DO NOTHING RETURNING id"
        ).bind(lang, key, text, ip).first();
        return json(req, { ok: true, id: r?.id ?? null, dup: !r });
      }
      if (p === "/api/vote" && req.method === "POST") {
        const b = await req.json();
        const sid = Number(b.id);
        if (!Number.isInteger(sid)) return json(req, { error: "id" }, 400);
        if (!(await turnstile(env, b.ts, req))) return json(req, { error: "turnstile" }, 403);
        const ip = await ipHash(req, env);
        if (!(await spend(env, ip))) return json(req, { error: "quota" }, 429);
        const own = await env.DB.prepare("SELECT ip FROM suggestions WHERE id = ?1").bind(sid).first();
        if (!own) return json(req, { error: "id" }, 404);
        if (own.ip === ip) return json(req, { error: "own" }, 400);
        const v = await env.DB.prepare("INSERT INTO votes (sid, ip) VALUES (?1, ?2) ON CONFLICT DO NOTHING RETURNING sid").bind(sid, ip).first();
        if (v) await env.DB.prepare("UPDATE suggestions SET votes = votes + 1 WHERE id = ?1").bind(sid).run();
        return json(req, { ok: true, counted: !!v });
      }
      // dla zbiorczego PR: najlepsza propozycja na klucz (najwięcej głosów, przy remisie najstarsza)
      if (p === "/api/export" && req.method === "GET") {
        const lang = url.searchParams.get("lang");
        if (!LANGS.includes(lang)) return json(req, { error: "lang" }, 400);
        const { results } = await env.DB.prepare(
          `SELECT skey, text, votes FROM (
             SELECT skey, text, votes, ROW_NUMBER() OVER (PARTITION BY skey ORDER BY votes DESC, id) AS rn
             FROM suggestions WHERE lang = ?1 AND hidden = 0) WHERE rn = 1 ORDER BY skey`
        ).bind(lang).all();
        return json(req, { lang, items: results });
      }
      if (p === "/" || p === "/api") return json(req, { name: "FoE Łącznościówka", langs: LANGS });
      return json(req, { error: "not found" }, 404);
    } catch (e) {
      return json(req, { error: "server", detail: String(e.message || e) }, 500);
    }
  },
};
