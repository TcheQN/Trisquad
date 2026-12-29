// Zenless artwork. Pictures load from Enka.Network, which republishes the game's own.
import { ELEMENT_ART, STAT_ART } from "./art.js";
import { SETS, W_ENGINES } from "./gear-names.js";

const UI = "https://enka.network/ui/zzz/";
const COLORS = { Physical: "#f0c23c", Fire: "#ff6a3d", Ice: "#7fe6ee", Electric: "#4fb0ff", Ether: "#ff5b8f", Wind: "#7cc4fb", Lumiflux: "#fee08a" };
/** The badges the game gives for clearing each mode. */
const MODES = { "shiyu-defense": "Shiyu01", "deadly-assault": "Assault01" };
const draw = ([box, shapes], color) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" fill="${color}">${shapes}</svg>`)}`;
const at = (file) => (file ? [`${UI}${encodeURIComponent(file)}.png`] : []);

export const icons = {
  element: (el) => (ELEMENT_ART[el] ? [draw(ELEMENT_ART[el], COLORS[el])] : []),
  type: (specialty) => at(`Icon${specialty}`),
  mode: (id) => at(MODES[id]),
  enemy: () => [],
  character: (c) => at(c.face),
  portrait: (c) => at(c.face),
  splash: (c) => at(c.art),
  /** Discs differ by number only, so this is a disc with its number. */
  slot: (n) => (n >= 1 && n <= 6 ? [`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="#e8ebff" stroke-width="2.2"/><text x="12" y="16.8" text-anchor="middle" font-family="Arial,sans-serif" font-size="13.5" font-weight="700" fill="#e8ebff">${Number(n)}</text></svg>`)}`] : []),
  set: (id) => icons.relic({ set: id }),
  relic: (r) => at(SETS[r.set]?.pic),
  cone: (w) => at(W_ENGINES[w.id]?.pic),
  stat: (name) => { const el = name.replace(/ DMG$/, ""), art = STAT_ART[name] || ELEMENT_ART[el]; return art ? [draw(art, COLORS[el] || "#e8ebff")] : []; },
};
