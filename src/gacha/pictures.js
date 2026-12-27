// Addresses of character and weapon pictures, to pass to img() in ../icons.js.
import { icons } from "../games/hsr/icons.js";
import { GENSHIN, ZZZ } from "./pictures-data.js";

const UI = "https://enka.network/ui/";
const byName = Object.fromEntries(Object.values(GENSHIN).map(([name, file]) => [name.toLowerCase(), file]));

/** `id` is the item's number in the game. `name` is used when a history has no number. `large` asks for a portrait where there is one. */
export function picture(gameId, { id = "", name = "" }, large = false) {
  if (gameId === "hsr") return /^2\d{4}$/.test(id) ? icons.cone({ id }) : /^\d{4}$/.test(id) ? icons[large ? "portrait" : "character"]({ avatar: id }) : [];
  if (gameId === "zzz") return ZZZ[id] ? [`${UI}zzz/${ZZZ[id]}.png`] : [];
  const file = GENSHIN[id]?.[1] || byName[name.toLowerCase()];
  return file ? [`${UI}${file}.png`] : [];
}
