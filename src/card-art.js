// Pictures behind the character cards: placing them, reading their colors, and
// keeping the player's own ones in this browser. The controls are in card-art-ui.js.
const DB = "squad-planner-art", STORE = "art";
const TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp"];
const LONGEST = 2560, HEAVIEST = 40e6;
export const ZOOM = { min: 0.5, max: 6 };

const between = (v, a, b) => Math.min(Math.max(v, a), b);

/**
 * Where a picture goes in a box. `at` is { x, y, zoom }: the point of the picture
 * (0 to 1 each way) in the middle of the box, and its size, where 1 just covers
 * the box. Answers the picture's place in pixels and the nearest `at` that leaves
 * no gap, or keeps the picture in the box where it is smaller than the box.
 * A `loose` picture may leave gaps, for splash art with see-through edges.
 */
export function place(picture, box, at, loose = false) {
  const zoom = between(at.zoom || 1, ZOOM.min, ZOOM.max), scale = zoom * Math.max(box.width / picture.width, box.height / picture.height);
  const width = picture.width * scale, height = picture.height * scale;
  const hold = (v, size, room) => { if (loose) return between(v, 0, 1); const half = room / size / 2; return between(v, Math.min(half, 1 - half), Math.max(half, 1 - half)); };
  const x = hold(at.x ?? 0.5, width, box.width), y = hold(at.y ?? 0.5, height, box.height);
  return { width, height, left: box.width / 2 - x * width, top: box.height / 2 - y * height, at: { x, y, zoom } };
}

/** The picture point in the middle after dragging by (dx, dy) pixels. */
export const drag = (picture, box, at, dx, dy, loose = false) => {
  const p = place(picture, box, at, loose);
  return place(picture, box, { ...p.at, x: p.at.x - dx / p.width, y: p.at.y - dy / p.height }, loose).at;
};

/**
 * Three colors, top to bottom, from pixels as canvas gives them. Strong colors
 * count more than grey ones. Each gets a middling lightness, so text on a tint
 * of it stays readable. null when the picture is empty.
 */
export function tones(data, width, height) {
  const out = [];
  for (let band = 0; band < 3; band++) {
    const sum = [0, 0, 0]; let weight = 0;
    for (let y = Math.floor(band * height / 3); y < Math.floor((band + 1) * height / 3); y++) for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4, [r, g, b, a] = data.slice(i, i + 4);
      if (a < 40) continue;
      const w = (0.08 + (Math.max(r, g, b) - Math.min(r, g, b)) / 255) * a;
      sum[0] += r * w; sum[1] += g * w; sum[2] += b * w; weight += w;
    }
    out.push(weight ? sum.map((v) => v / weight) : null);
  }
  const some = out.find(Boolean);
  return some ? out.map((c) => level(c || some)) : null;
}
function level(rgb) {
  const max = Math.max(...rgb), min = Math.min(...rgb), l = (max + min) / 510, to = between(l, 0.38, 0.52) * 255, mid = (max + min) / 2;
  const range = Math.min(1, Math.min(to, 255 - to) / Math.max(1, Math.max(max - mid, mid - min)));
  return rgb.map((v) => Math.round(to + (v - mid) * range));
}

/** A picked, dropped or pasted file as a picture worth keeping. Big ones are made smaller. */
export async function readPicture(file) {
  if (!TYPES.includes(file?.type)) throw new Error("Use a PNG, JPG, WebP, GIF or BMP picture.");
  if (file.size > HEAVIEST) throw new Error("That picture is over 40 MB. Use a smaller one.");
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error("That picture could not be read. Try another one."); }
  const ratio = LONGEST / Math.max(bitmap.width, bitmap.height);
  if (file.type === "image/gif" || (ratio >= 1 && file.size < 4e6 && file.type !== "image/bmp")) { bitmap.close(); return file; }
  const c = document.createElement("canvas"), s = Math.min(1, ratio);
  c.width = Math.round(bitmap.width * s); c.height = Math.round(bitmap.height * s);
  c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height); bitmap.close();
  return new Promise((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error("That picture could not be saved. Try another one."))), "image/webp", 0.92));
}

/** Saved choices by card, such as "hsr:acheron". With `temporary`, nothing is read or kept. */
export function artStore(temporary = false) {
  const all = new Map(); let db = null;
  const ask = (mode, work) => new Promise((done, fail) => {
    const t = db.transaction(STORE, mode), r = work(t.objectStore(STORE));
    t.oncomplete = () => done(r.result); t.onerror = t.onabort = () => fail(t.error || r.error);
  });
  const ready = temporary || typeof indexedDB === "undefined" ? Promise.resolve() : (async () => {
    db = await new Promise((done, fail) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => done(r.result); r.onerror = r.onblocked = () => fail(r.error);
    });
    const [keys, values] = [await ask("readonly", (s) => s.getAllKeys()), await ask("readonly", (s) => s.getAll())];
    keys.forEach((k, i) => all.set(k, values[i]));
  })().catch((err) => { console.warn("Saved card pictures could not be read", err); db = null; });
  return {
    ready, get: (key) => all.get(key) || null,
    /** Keeps a card's choices, or forgets them when `value` is null. Throws when the browser won't save. */
    async set(key, value) {
      await ready;
      if (db) await ask("readwrite", (s) => (value ? s.put(value, key) : s.delete(key))).catch(() => { throw new Error("This browser wouldn't save the picture. It may be out of space or in a private window."); });
      if (value) all.set(key, value); else all.delete(key);
      return !!db || temporary;
    },
  };
}
