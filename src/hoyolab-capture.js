// Runs on the HoYoLAB battle records page, started by the user from a bookmark.
// It watches the answers the page itself loads and keeps endgame results and
// characters with their gear. It hands them only to the planner page that made the
// bookmark, when the user presses the button, or to the clipboard. It never reads
// cookies, tokens or request headers.
//
// This function is turned into text, so it must not use anything outside itself.

export function capture(planner) {
  if (window.__squadPlanner) { window.__squadPlanner.show(); return; }
  const NAMES = { challenge: "Memory of Chaos", challenge_story: "Pure Fiction", challenge_boss: "Apocalyptic Shadow", challenge_peak: "Anomaly Arbitration", avatars: "Characters" };
  const out = { kind: "squad-planner-hoyolab", server: null, records: {}, avatars: [] };
  const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o?.[k] !== undefined).map((k) => [k, o[k]]));
  const group = (g) => pick(g, ["begin_time", "end_time"]);

  const relic = (r) => ({
    ...pick(r, ["id", "name", "level", "rarity", "icon"]), main_property: pick(r.main_property, ["property_type", "value"]),
    properties: (r.properties || []).map((p) => pick(p, ["property_type", "value", "times"])),
  });
  const team = (n) => ({ avatars: (n?.avatars || []).map((a) => pick(a, ["id"])) });
  const floor = (f) => Object.fromEntries(Object.entries(f || {}).filter(([k]) => /^node_\d$/.test(k)).map(([k, n]) => [k, team(n)]));

  function take(url, body) {
    const m = /\/hkrpg\/[\w/]*?\b(challenge_story|challenge_boss|challenge_peak|challenge|avatar\/info)(?:\?|$)/.exec(url);
    if (!m) return;
    const query = new URL(url, location.href).searchParams;
    // 2 is the previous cycle.
    if (query.get("schedule_type") === "2") return;
    let d;
    try { d = (typeof body === "string" ? JSON.parse(body) : body)?.data; } catch { return; }
    if (!d) return;
    out.server = query.get("server") || out.server;
    if (m[1] === "avatar/info") {
      out.avatars = (d.avatar_list || []).map((a) => ({
        ...pick(a, ["id", "name", "element", "base_type", "level", "rank", "rarity", "icon"]),
        equip: a.equip ? pick(a.equip, ["id", "name", "level", "rank", "icon"]) : null,
        relics: (a.relics || []).map(relic), ornaments: (a.ornaments || []).map(relic),
        properties: (a.properties || []).map((p) => pick(p, ["property_type", "final"])),
      }));
    } else if (m[1] === "challenge_peak") {
      out.records.challenge_peak = { challenge_peak_records: (d.challenge_peak_records || []).map((r) => ({ group: group(r.group), ...pick(r, ["mob_stars", "boss_stars"]),
        mob_records: (r.mob_records || []).map(team), boss_record: team(r.boss_record) })) };
    } else {
      out.records[m[1]] = { ...pick(d, ["star_num", "extra_star_num", "has_data"]), groups: (d.groups || []).map(group), all_floor_detail: (d.all_floor_detail || []).slice(0, 1).map(floor) };
    }
    draw();
  }

  const realFetch = window.fetch;
  window.fetch = async function (...args) {
    const res = await realFetch.apply(this, args);
    try { const url = String(args[0]?.url || args[0]); res.clone().text().then((t) => take(url, t), () => {}); } catch { /* the page goes on */ }
    return res;
  };
  const realOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.addEventListener("load", () => {
      try { take(String(url), this.responseType === "" || this.responseType === "text" ? this.responseText : this.response); } catch { /* the page goes on */ }
    });
    return realOpen.call(this, method, url, ...rest);
  };

  const box = document.createElement("div");
  box.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:2147483647;width:250px;padding:14px;border-radius:12px;background:#171b30;color:#e8eaf7;font:14px/1.45 system-ui,sans-serif;box-shadow:0 6px 24px #0009";
  const head = document.createElement("b"), help = document.createElement("div"), list = document.createElement("div"), copy = document.createElement("button"), close = document.createElement("button"), send = document.createElement("button");
  head.textContent = "Squad Planner";
  help.textContent = "Open your characters and each endgame mode on this page. They tick off as they load.";
  help.style.margin = "4px 0 8px";
  for (const b of [send, copy, close]) b.style.cssText = "margin:10px 8px 0 0;padding:6px 12px;border:0;border-radius:8px;cursor:pointer;font:inherit;background:#8f95ff;color:#0e1121";
  for (const b of [copy, close]) { b.style.background = "#2a3054"; b.style.color = "#e8eaf7"; }
  send.textContent = "Send to planner"; copy.textContent = "Copy instead"; close.textContent = "Hide";
  close.onclick = () => { box.style.display = "none"; };
  let tab = null, timer = 0;
  send.onclick = () => {
    tab = window.open(`${planner}#hoyolab-import`, "squad-planner-import");
    send.textContent = tab ? "Opening the planner…" : "The browser blocked the window. Use Copy instead";
    clearTimeout(timer);
    if (tab) timer = setTimeout(() => { send.textContent = "It didn't arrive. Use Copy instead"; }, 12000);
  };
  // The planner says when it is ready. Only that window, on that address, gets the data.
  addEventListener("message", (e) => {
    if (!tab || e.source !== tab || e.origin !== new URL(planner).origin || e.data !== "squad-planner-ready") return;
    clearTimeout(timer);
    tab.postMessage({ kind: "squad-planner-data", text: JSON.stringify(out) }, e.origin);
    send.textContent = "Sent. Confirm it in the planner";
  });
  copy.onclick = async () => {
    const text = JSON.stringify(out);
    try { await navigator.clipboard.writeText(text); }
    catch {
      const area = document.createElement("textarea");
      area.value = text; box.append(area); area.select(); document.execCommand("copy"); area.remove();
    }
    copy.textContent = "Copied. Paste it in the planner";
  };
  box.append(head, help, list, send, copy, close);
  function draw() {
    list.replaceChildren(...Object.entries(NAMES).map(([k, name]) => {
      const row = document.createElement("div");
      const got = k === "avatars" ? out.avatars.length : out.records[k];
      row.textContent = `${got ? "✓" : "○"} ${name}${k === "avatars" && got ? ` (${got})` : ""}`;
      return row;
    }));
    send.textContent = "Send to planner"; copy.textContent = "Copy instead";
  }
  draw();
  document.body.append(box);
  window.__squadPlanner = { show() { box.style.display = ""; } };
}

/** The script for one planner address, which is where "Send to planner" goes. */
export const script = (planner) => `(${capture.toString()})(${JSON.stringify(planner)})`;
export const bookmarklet = (planner) => `javascript:${encodeURIComponent(script(planner))}`;
