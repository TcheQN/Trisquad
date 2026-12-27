import assert from "node:assert/strict";
import { artStore, drag, place, readPicture, tones, ZOOM } from "../src/card-art.js";
const near = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);
const box = { width: 800, height: 300 }, wide = { width: 1600, height: 900 }, tall = { width: 500, height: 1000 };

// At zoom 1 a picture just covers the box, wherever the player drags it
for (const pic of [wide, tall]) for (const at of [{ x: 0, y: 0, zoom: 1 }, { x: 1, y: 1, zoom: 1 }, { x: 0.5, y: 0.3, zoom: 2.5 }]) {
  const p = place(pic, box, at);
  assert.ok(p.left <= 1e-6 && p.top <= 1e-6 && p.left + p.width >= box.width - 1e-6 && p.top + p.height >= box.height - 1e-6, "no gaps");
  near(p.width / p.height, pic.width / pic.height);
}
// Smaller than the box, it stays inside
{ const p = place(tall, box, { x: 0, y: 0.5, zoom: 0.5 }); assert.ok(p.left >= -1e-6 && p.left + p.width <= box.width + 1e-6); }
// Loose art may leave gaps, but its middle stays reachable
{ const p = place(wide, box, { x: 0.1, y: 0.5, zoom: 1 }, true); near(p.left, 400 - 0.1 * p.width); near(place(wide, box, { x: -3, y: 9, zoom: 1 }, true).at.x, 0); }
// Dragging moves the picture by the same number of pixels, and stops at the edge
{ const at = { x: 0.5, y: 0.5, zoom: 2 }, a = place(wide, box, at), b = place(wide, box, drag(wide, box, at, 40, -25)); near(b.left - a.left, 40); near(b.top - a.top, -25);
  near(place(wide, box, drag(wide, box, at, 1e5, 0)).left, 0); }
near(place(wide, box, { zoom: 99 }).at.zoom, ZOOM.max); near(place(wide, box, { zoom: 0.01 }).at.zoom, ZOOM.min);

// Colors: three bands, strong colors win over grey, see-through pixels don't count
const image = (rows) => new Uint8ClampedArray(rows.flatMap((c) => [...c, ...c, ...c]));
{ const t = tones(image([[250, 20, 20, 255], [20, 200, 40, 255], [30, 40, 240, 255]]), 3, 3); assert.ok(t[0][0] > t[0][1] && t[1][1] > t[1][0] && t[2][2] > t[2][0]);
  for (const c of t) { const l = (Math.max(...c) + Math.min(...c)) / 510; assert.ok(l > 0.36 && l < 0.54, `lightness ${l}`); assert.ok(c.every((v) => v >= 0 && v <= 255)); } }
assert.equal(tones(image([[9, 9, 9, 0], [9, 9, 9, 0], [9, 9, 9, 0]]), 3, 3), null);
{ const t = tones(image([[9, 9, 9, 0], [200, 60, 60, 255], [9, 9, 9, 0]]), 3, 3); assert.deepEqual(t[0], t[1]); }
for (const v of [0, 255]) assert.ok(tones(image(Array(3).fill([v, v, v, 255])), 3, 3).flat().every((x) => x > 90 && x < 140), "black and white become a middle grey");

await assert.rejects(readPicture({ type: "image/svg+xml", size: 10 }), /PNG, JPG/);
await assert.rejects(readPicture({ type: "image/png", size: 5e7 }), /40 MB/);
const s = artStore(true); await s.set("hsr:a", { mode: "plain" }); assert.equal(s.get("hsr:a").mode, "plain"); await s.set("hsr:a", null); assert.equal(s.get("hsr:a"), null);
console.log("all card art checks passed");
