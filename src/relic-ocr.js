// Reads the text in a screenshot, inside the browser. The picture is not sent anywhere.
import { readStat } from "./games/hsr/relic-scan.js";
import Tesseract from "../vendor/tesseract/tesseract.esm.min.js";

const VENDOR = new URL("../vendor/tesseract/", import.meta.url).href;
const PANEL_WIDTH = 1000; // text size the recognizer reads well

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
export function panelArea(width, height) {
  if (width <= height * 1.2) return { x: 0, y: 0, w: width, h: height };
  const w = Math.round(Math.max(height * 0.5, width * 0.28));
  return { x: width - w, y: 0, w, h: height };
}

/**
 * The panel at reading size, as brightness maps. Gold text stands out in the
 * brightest color channel, and white text on the art in the darkest one.
 */
function loadPanel(bitmap) {
  const area = panelArea(bitmap.width, bitmap.height);
  const width = PANEL_WIDTH, height = Math.round((area.h * PANEL_WIDTH) / area.w);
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
 * `floor` (0 to 1) drops everything darker than that share of the brightest point.
 */
function cut({ width, height }, map, x0, y0, x1, y1, floor = 0) {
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
  return { canvas, x: x0 - pad, y: y0 - pad };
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
    return { text: row.map((w) => w.text).join(" "), y, h, x1: Math.max(...row.map((w) => w.x1)) };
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
/** Lines of the relic panel in a picture (Blob), for parsePanel. One picture is read at a time. */
export function readPanel(blob) {
  const result = queue.then(() => read(blob));
  queue = result.catch(() => {});
  return result;
}

async function read(blob) {
  const bitmap = await createImageBitmap(blob).catch(() => { throw new Error("That file is not a picture."); });
  const panel = loadPanel(bitmap);
  bitmap.close();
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
  const joined = (words) => words.sort((p, q) => p.x - q.x).map((w) => w.text);
  // A stat that is still locked is dim enough to be missed above. Look for it one row further down.
  const last = stats.at(-1), step = stats.length > 2 ? last.y - stats.at(-2).y : 0;
  if (step && stats.length < 5) {
    const y = last.y + step, text = joined(await recognize(row(y, step * 0.45, 0), "7")).join(" ");
    if (readStat(text)) { const found = { text, y, h: last.h, x1: right }; stats.push(found); lines.splice(lines.indexOf(last) + 1, 0, found); }
  }
  // Numbers matter most, so each is read again on its own, in three versions. The
  // parser keeps the reading that the game's own values allow.
  const digits = "0123456789.,%";
  for (const l of stats) {
    l.light = lightOf(panel, l);
    l.again = [];
    for (const [x0, floor] of [[0.68, 0], [0.68, 0.45], [0.8, 0.25]]) {
      const part = row(l.y, Math.max(24, l.h * 0.8), width * x0, floor);
      l.again.push(joined(await recognize(part, "7", digits)).join("") || joined(await recognize(part, "10", digits)).join(""));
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
