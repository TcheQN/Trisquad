// Reads the text in a screenshot, inside the browser. The picture is not sent anywhere.
import { readStat as genshinStat } from "./games/genshin/artifact-scan.js";
import { readStat } from "./games/hsr/relic-scan.js";
import { readStat as zenlessStat } from "./games/zzz/disc-scan.js";
import Tesseract from "../vendor/tesseract/tesseract.esm.min.js";

const VENDOR = new URL("../vendor/tesseract/", import.meta.url).href;
/** The panel's part of the screen, as a share of its height, and how wide to draw it so that the recognizer reads the text well. */
const LAYOUTS = { hsr: { share: 0.5, width: 1000 }, zzz: { share: 0.5, width: 1200 }, genshin: { share: 0.58, width: 1200 } };

let worker = null;
function getWorker() {
  worker ||= (async () => {
    const { default: base64 } = await import("../vendor/tesseract/eng-data.js");
    const w = await Tesseract.createWorker("eng", 1, {
      // The recognizer appends "/eng.traineddata.gz" to this address. After the # that is ignored.
      langPath: `data:application/gzip;base64,${base64}#`,
      workerPath: `${VENDOR}worker.min.js`, corePath: `${VENDOR}tesseract-core-simd-lstm.wasm.js`, workerBlobURL: false, cacheMethod: "none",
    });
    return w;
  })().catch((err) => { worker = null; throw err; });
  return worker;
}

/** The details panel is on the right of the relic screen. A narrow picture is taken to be the panel alone. */
export function panelArea(width, height, share = 0.5) {
  if (width <= height * 1.2) return { x: 0, y: 0, w: width, h: height };
  const w = Math.round(Math.max(height * share, width * 0.28));
  return { x: width - w, y: 0, w, h: height };
}

/**
 * The panel at reading size, as brightness maps. Gold text stands out in the
 * brightest color channel, and white text on the art in the darkest one.
 */
function loadPanel(bitmap, { share, width }) {
  const area = panelArea(bitmap.width, bitmap.height, share), height = Math.round((area.h * width) / area.w);
  const ctx = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, area.x, area.y, area.w, area.h, 0, 0, width, height);
  const px = ctx.getImageData(0, 0, width, height).data;
  const bright = new Uint8Array(width * height), white = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < bright.length; i++, j += 4) {
    bright[i] = Math.max(px[j], px[j + 1], px[j + 2]);
    white[i] = Math.min(px[j], px[j + 1], px[j + 2]);
  }
  return { width, height, bright, white };
}

/**
 * Dark text on white from part of a map, with its contrast stretched and a white border.
 * `floor` (0 to 1) drops everything darker than that share of the brightest point. `zoom` draws the part larger.
 */
function cut({ width, height }, map, x0, y0, x1, y1, floor = 0, zoom = 1) {
  x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0)); x1 = Math.min(width, Math.round(x1)); y1 = Math.min(height, Math.round(y1));
  const w = x1 - x0, h = y1 - y0, pad = 20;
  let low = 255, high = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = map[y * width + x]; if (v < low) low = v; if (v > high) high = v; }
  low += (high - low) * floor;
  const canvas = new OffscreenCanvas(w + 2 * pad, h + 2 * pad), ctx = canvas.getContext("2d");
  const image = ctx.createImageData(w, h), scale = 255 / Math.max(1, high - low);
  for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j += 4) {
    image.data[j] = image.data[j + 1] = image.data[j + 2] = 255 - (map[(y + y0) * width + x + x0] - low) * scale;
    image.data[j + 3] = 255;
  }
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.putImageData(image, pad, pad);
  if (zoom === 1) return { canvas, x: x0 - pad, y: y0 - pad };
  const large = new OffscreenCanvas(canvas.width * zoom, canvas.height * zoom), to = large.getContext("2d");
  to.imageSmoothingQuality = "high";
  to.drawImage(canvas, 0, 0, large.width, large.height);
  return { canvas: large, x: x0 - pad, y: y0 - pad }; // only the text of a zoomed part is used, not its place
}

async function recognize(part, mode, only = "") {
  const w = await getWorker();
  await w.setParameters({ tessedit_pageseg_mode: mode, tessedit_char_whitelist: only, user_defined_dpi: "150" });
  const { data } = await w.recognize(await part.canvas.convertToBlob({ type: "image/png" }), {}, { blocks: true, text: false });
  const words = [];
  for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) for (const { text, bbox: o } of l.words) {
    words.push({ text, x: o.x0 + part.x, x1: o.x1 + part.x, y: (o.y0 + o.y1) / 2 + part.y, h: o.y1 - o.y0 });
  }
  return words;
}

/** Joins words that sit on the same row, since a stat's name and value are far apart. */
export function toLines(words) {
  const lines = [];
  for (const w of [...words].sort((a, b) => a.y - b.y)) {
    const line = lines.find((l) => Math.abs(l.y - w.y) < Math.max(l.h, w.h) * 0.5);
    if (line) line.words.push(w); else lines.push({ y: w.y, h: w.h, words: [w] });
  }
  return lines.map(({ y, h, words: row }) => {
    row.sort((a, b) => a.x - b.x);
    return { text: row.map((w) => w.text).join(" "), y, h, x0: row[0].x, x1: Math.max(...row.map((w) => w.x1)) };
  });
}

/** Brightness of a line's text. */
function lightOf(panel, line) {
  const values = [];
  for (let y = Math.max(0, Math.round(line.y - line.h / 2)); y < Math.min(panel.height, line.y + line.h / 2); y++) {
    for (let x = Math.round(panel.width * 0.15); x < panel.width * 0.6; x++) values.push(panel.bright[y * panel.width + x]);
  }
  values.sort((a, b) => a - b);
  return values[Math.max(0, values.length - 30)] || 0; // even a short label has this many bright points
}

let queue = Promise.resolve();
/** Rows of the panel in a picture (Blob), for the parsePanel of the game that `layout` names. One picture is read at a time. */
export function readPanel(blob, layout = "hsr") {
  const result = queue.then(async () => {
    const bitmap = await createImageBitmap(blob).catch(() => { throw new Error("That file is not a picture."); });
    const panel = loadPanel(bitmap, LAYOUTS[layout]);
    bitmap.close();
    return READERS[layout](panel);
  });
  queue = result.catch(() => {});
  return result;
}

const DIGITS = "0123456789.,%", joined = (words) => words.sort((p, q) => p.x - q.x).map((w) => w.text);
/** Places where a row is missing from evenly spaced ones: in a gap between two, and right below the last. */
function missing(rows, most) {
  if (rows.length < 2) return [];
  const gaps = rows.slice(1).map((r, i) => r.y - rows[i].y), step = Math.min(...gaps), out = [];
  rows.forEach((r, i) => { const n = i < gaps.length ? Math.round(gaps[i] / step) - 1 : 1; for (let k = 1; k <= Math.min(n, 3); k++) out.push(r.y + step * k); });
  return rows.length < most ? out.map((y) => ({ y, step })) : [];
}

/** Zenless: white text on black, a stat's name on the left and its number on the right. */
async function readZenless(panel) {
  const { width, height } = panel, words = await recognize(cut(panel, panel.bright, 0, 0, width, height), "11");
  // The disc's picture is right of its name, and the letters on it would end up in the name's rows.
  const label = words.filter((w) => /^main$/i.test(w.text)).sort((a, b) => a.y - b.y)[0], lines = toLines(words.filter((w) => !label || w.y > label.y || w.x < width * 0.56)), isStat = (l) => zenlessStat(l.text), first = lines.findIndex(isStat);
  if (first < 0) return lines;
  const band = (y, half, x0, floor = 0, zoom = 1) => cut(panel, panel.bright, x0, y - half, width, y + half, floor, zoom);
  const end = lines.findIndex((l, i) => i > first && /set\s*effect|piece\s*set/i.test(l.text)), bottom = end < 0 ? Infinity : lines[end].y;
  const subs = lines.filter((l, i) => i > first && isStat(l) && l.y < bottom).slice(0, 4);
  for (const { y, step } of missing(subs, 4)) {
    if (y + step * 0.3 > bottom) continue;
    const text = joined(await recognize(band(y, step * 0.4, 0), "7")).join(" ");
    if (zenlessStat(text)) lines.push({ text, y, h: subs[0].h, x0: 0, x1: width }), subs.push(lines.at(-1));
  }
  for (const l of [lines[first], ...subs]) {
    const half = Math.max(26, l.h * 0.8);
    l.numbers = [];
    for (const [x0, floor, zoom] of [[0.68, 0.2, 1], [0.78, 0.45, 1], [0.68, 0.3, 2]]) l.numbers.push(joined(await recognize(band(l.y, half, width * x0, floor, zoom), "7", DIGITS)).join("") || joined(await recognize(band(l.y, half, width * x0, floor), "10", DIGITS)).join(""));
    // The orange +1 is easy to lose next to the white text.
    l.again = [joined(await recognize(band(l.y, half, 0, 0.3), "7")).join(" ")];
  }
  // The level, when "06/15" didn't come out as numbers. It has its own place above the main stat.
  if (subs.length > 1 && !lines.some((l) => l.y < lines[first].y && /\d{2}\s*\/\s*\d{2}/.test(l.text))) {
    const { y } = lines[first], x = Math.min(...subs.map((l) => l.x0)), step = Math.min(...subs.slice(1).map((l, i) => Math.abs(l.y - subs[i].y))), again = [];
    for (const [map, floor, zoom] of [[panel.white, 0.4, 1], [panel.bright, 0.2, 2]]) again.push(joined(await recognize(cut(panel, map, x + step * 1.5, y - step * 2.15, x + step * 3.4, y - step * 1.3, floor, zoom), "7", "0123456789/")).join(""));
    lines.splice(first, 0, { text: again[0], again, y: y - step * 1.7, h: step / 2, x0: x, x1: x + step * 3 });
  }
  // The slot's number is one digit in brackets, so it's read twice.
  for (const l of lines.slice(0, first)) if (/[[({|]\s*\S\s*[\])}|]/.test(l.text)) l.again = [joined(await recognize(cut(panel, panel.white, l.x0 - 10, l.y - l.h, Math.max(l.x1 + 30, width * 0.5), l.y + l.h, 0.4), "7")).join(" ")];
  return lines.sort((a, b) => a.y - b.y);
}

/** Genshin: light text on dark in one half of the panel and dark text on light in the other. The recognizer takes both. */
async function readGenshin(panel) {
  const { width, height } = panel, whole = async (map) => toLines(await recognize(cut(panel, map, 0, 0, width, height), "11"));
  const lines = await whole(panel.bright);
  for (const l of lines) l.again = [];
  for (const l of await whole(panel.white)) {
    const same = lines.find((o) => Math.abs(o.y - l.y) < Math.max(o.h, l.h) * 0.5);
    if (same) same.again.push(l.text); else lines.push({ ...l, again: [] });
  }
  const sort = () => lines.sort((a, b) => a.y - b.y), all = (l) => [l.text, ...l.again], stat = (l) => all(l).map(genshinStat).find(Boolean), isSub = (l) => all(l).some((t) => genshinStat(t)?.sub);
  sort();
  const start = lines.findIndex(isSub);
  if (start < 0) return lines;
  const subs = [];
  for (const l of lines.slice(start)) { if (isSub(l)) subs.push(l); else if (stat(l) || all(l).some((t) => /piece\s*set/i.test(t))) break; if (subs.length === 4) break; }
  const left = Math.max(0, Math.min(...subs.map((l) => l.x0)) - width * 0.05), band = (y, half, map, floor = 0, x1 = width) => cut(panel, map, left, y - half, x1, y + half, floor);
  for (const { y, step } of missing(subs, 4)) {
    const text = joined(await recognize(band(y, step * 0.45, panel.bright), "7")).join(" ");
    if (genshinStat(text)?.sub && !lines.some((l) => isSub(l) && Math.abs(l.y - y) < step * 0.4)) lines.push({ text, y, h: subs[0].h, x0: left, x1: width, again: [] }), subs.push(lines.at(-1));
  }
  for (const l of subs) for (const map of [panel.bright, panel.white]) l.again.push(joined(await recognize(band(l.y, Math.max(22, l.h * 0.75), map), "7")).join(" "));
  subs.sort((a, b) => a.y - b.y);
  const top = subs[0].y, step = subs.length > 1 ? Math.min(...subs.slice(1).map((l, i) => l.y - subs[i].y)) : subs[0].h * 2;
  // The level is on a dark badge right above the substats. In the bag that badge is on a light card, and only the card is read.
  if (!lines.some((l) => l.y < top && l.y > top - step * 3 && all(l).some((t) => /^\D{0,4}\+\s*\d{1,2}\D*$/.test(t)))) {
    const box = badge(panel, left, top - step * 2.4, left + width * 0.22, top - step * 0.6);
    if (box) for (const [map, floor] of [[panel.white, 0], [panel.white, 0.4]]) lines.push({ text: joined(await recognize(cut(panel, map, ...box, floor), "7", "+0123456789")).join(""), y: (box[1] + box[3]) / 2, h: step / 2, x0: box[0], x1: box[2], again: [] });
  }
  sort();
  // The main stat: next to its name on the character's screen, and in the bag below its name, which is dim.
  const place = lines.find((l) => l.y < top && all(l).some((t) => /\bof\s*(life|death|eon|logos)/i.test(t))), main = lines.find((l) => l.y < top && (!place || l.y > place.y) && stat(l)?.values.length);
  if (main) { const half = Math.max(26, main.h * 0.8); for (const map of [panel.bright, panel.white]) for (const zoom of [1, 2]) main.again.push(`${stat(main).name} ${joined(await recognize(cut(panel, map, left + width * 0.3, main.y - half, width, main.y + half, 0.3, zoom), "7", DIGITS)).join("")}`); }
  else if (place) for (const [map, floor] of [[panel.bright, 0], [panel.white, 0], [panel.bright, 0.45], [panel.white, 0.45]])
    lines.push(...toLines(await recognize(cut(panel, map, left, place.y + place.h, left + width * 0.5, top - step * 1.9, floor), "6")).map((l) => ({ ...l, again: [] })));
  if (!main && place && !lines.some((l) => l.y < top && l.y > place.y && stat(l))) {
    const value = lines.find((l) => l.y > place.y + place.h && l.y < top - step * 1.9 && all(l).some((t) => /^\W{0,3}\d[\d.,]+\s*%?\W*$/.test(t)));
    if (value) for (const [map, floor] of [[panel.white, 0.35], [panel.bright, 0.35], [panel.bright, 0.55]]) lines.push({ text: joined(await recognize(cut(panel, map, left, value.y - step * 1.4, left + width * 0.4, value.y - step * 0.6, floor, 2), "7")).join(" "), y: value.y - step, h: step / 2, x0: left, x1: width / 2, again: [] });
  }
  return sort();
}
/** The box of a dark badge with light text on a light card, or null. */
function badge({ width, height, bright }, x0, y0, x1, y1) {
  let l = Infinity, r = 0, t = Infinity, b = 0;
  x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0));
  for (let y = y0; y < Math.min(height, y1); y++) for (let x = x0; x < Math.min(width, x1); x++) if (bright[y * width + x] < 130) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
  return r - l > 30 && b - t > 20 ? [l + 3, t + 3, r - 3, b - 3] : null;
}

const READERS = { hsr: readStarRail, zzz: readZenless, genshin: readGenshin };
async function readStarRail(panel) {
  const { width, height } = panel;
  const lines = toLines(await recognize(cut(panel, panel.bright, 0, 0, width, height), "11"));
  const stats = [];
  for (const l of lines) {
    if (readStat(l.text)) stats.push(l);
    else if (stats.length) break;
  }
  if (!stats.length) return lines;
  const right = Math.min(width, Math.max(...stats.map((l) => l.x1)) + 14);
  const row = (y, half, x0, floor) => cut(panel, panel.bright, x0, y - half, right, y + half, floor);
  // A stat that is still locked is dim enough to be missed above. Look for it one row further down.
  const last = stats.at(-1), step = stats.length > 2 ? last.y - stats.at(-2).y : 0;
  if (step && stats.length < 5) {
    const y = last.y + step, text = joined(await recognize(row(y, step * 0.45, 0), "7")).join(" ");
    if (readStat(text)) { const found = { text, y, h: last.h, x1: right }; stats.push(found); lines.splice(lines.indexOf(last) + 1, 0, found); }
  }
  // Numbers matter most, so each is read again on its own, in three versions. The
  // parser keeps the reading that the game's own values allow.
  for (const l of stats) {
    l.light = lightOf(panel, l);
    l.again = [];
    for (const [x0, floor] of [[0.68, 0], [0.68, 0.45], [0.8, 0.25]]) {
      const part = row(l.y, Math.max(24, l.h * 0.8), width * x0, floor);
      l.again.push(joined(await recognize(part, "7", DIGITS)).join("") || joined(await recognize(part, "10", DIGITS)).join(""));
    }
  }
  // The level is white text on the relic's picture, right above the first stat.
  const top = stats[0].y, isLevel = (l) => /\+\s*\d/.test(l.text);
  let level = [];
  for (const [floor, mode] of [[0.7, "11"], [0.7, "6"], [0.55, "6"]]) {
    if (level.length) break;
    level = toLines(await recognize(cut(panel, panel.white, 0, top - width * 0.42, width * 0.4, top - 40, floor), mode)).filter(isLevel);
  }
  return [...lines.filter((l) => l.y < top && !isLevel(l)), ...level, ...lines.filter((l) => l.y >= top)];
}
