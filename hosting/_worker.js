// Cloudflare Pages: everything is a static file except one lookup,
// /api/<game>/uid/<uid>, which Enka.Network does not let browsers call directly.
// It does what server.py does on a PC, and nothing else is forwarded.
// Zenless Zone Zero asks for the profile alone (?info). The others include the showcase.
const ENKA = {
  hsr: (uid) => `https://enka.network/api/hsr/uid/${uid}`,
  zzz: (uid) => `https://enka.network/api/zzz/uid/${uid}?info`,
  genshin: (uid) => `https://enka.network/api/uid/${uid}`,
};
const PATH = /^\/api\/(hsr|zzz|genshin)\/uid\/(\d{9,10})$/;
const CACHE_SECONDS = 60;

const json = (status, body, extra = {}) => new Response(body, {
  status,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...extra },
});

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname !== "/api" && !url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (request.method !== "GET") return json(405, '{"error":"method"}', { Allow: "GET" });
    const [, game, uid] = PATH.exec(url.pathname) || [];
    if (!uid) return json(400, '{"error":"bad request"}');
    // Other websites can't use this lookup from a visitor's browser.
    const site = request.headers.get("Sec-Fetch-Site");
    if (site && site !== "same-origin" && site !== "none") return json(403, '{"error":"forbidden"}');

    // The query string is dropped, so it can't be used to get around the cache.
    const key = new Request(`${url.origin}/api/${game}/uid/${uid}`);
    const hit = await caches.default.match(key);
    if (hit) return json(200, hit.body);

    let res;
    try {
      res = await fetch(ENKA[game](uid), {
        headers: { "User-Agent": "SquadPlanner/1.0", Accept: "application/json" }, signal: AbortSignal.timeout(20000),
      });
    } catch { return json(502, '{"error":"could not reach enka.network"}'); }
    if (!res.ok) return json(res.status >= 400 ? res.status : 502, '{"error":"enka"}');
    if (!(res.headers.get("Content-Type") || "").includes("json")) return json(502, '{"error":"enka"}');
    const body = await res.text();
    ctx.waitUntil(caches.default.put(key, json(200, body, { "Cache-Control": `public, max-age=${CACHE_SECONDS}` })));
    return json(200, body);
  },
};
