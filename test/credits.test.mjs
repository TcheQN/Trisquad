// Every site that the planner's files mention is credited on the "Tools used" page.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { GUIDES, INCLUDED, SERVICES } from "../src/credits.js";
import { createPage } from "../src/credits-ui.js";
import { PAGES } from "../src/pages.js";

const at = (path) => new URL(`../${path}`, import.meta.url);
const urls = [...INCLUDED, ...SERVICES].flatMap((t) => [t.url, ...(t.more || []).map(([, url]) => url)]).concat(Object.values(GUIDES).flatMap((sites) => sites.flatMap(([, pages]) => pages.map(([, url]) => url))));
for (const url of urls) assert.equal(new URL(url).protocol, "https:", url);
for (const t of [...INCLUDED, ...SERVICES]) assert.ok(t.name && t.use, t.name);

/** A repository on GitHub, or the site without its subdomain. */
const source = (url) => {
  const { hostname, pathname } = new URL(url);
  return /^(raw\.githubusercontent|github)\.com$/.test(hostname) ? pathname.split("/").slice(1, 3).join("/").toLowerCase() : hostname.split(".").slice(-2).join(".");
};
const credited = new Set([...urls.map(source), "mzstatic.com", "googleapis.com", "gstatic.com"]); // Apple's and Google's
const OWN = new Set(["hoyoverse.com", "pages.dev", "w3.org", "localhost",
  "claude.ai", "chatgpt.com"]); // only opened with the player's own question, see src/ask-ai.js
const files = ["index.html", ...["src", "tools"].flatMap((dir) => readdirSync(at(dir), { recursive: true }).filter((f) => /\.m?js$/.test(f)).map((f) => `${dir}/${f}`))];
const missing = files.flatMap((f) => (readFileSync(at(f), "utf8").match(/https?:\/\/[\w-]+(?:\.[\w-]+)*(?:\/[\w.-]+)*/g) || [])
  .filter((url) => !OWN.has(source(url)) && !credited.has(source(url))).map((url) => `${f}: ${url}`));
assert.deepEqual(missing, [], "add these to src/credits.js");

// The page, right below What's new
const ids = PAGES.map((p) => p.id);
assert.equal(ids.indexOf("credits"), ids.indexOf("changelog") + 1);
const root = {};
createPage({ root, esc: (s) => String(s).replace(/&/g, "&amp;") }).render();
for (const url of urls) assert.ok(root.innerHTML.includes(`href="${url}"`), url);
assert.doesNotMatch(root.innerHTML, /undefined|null/);
console.log("all credits checks passed");
