"""Builds the Cloudflare upload from a release zip.

Run: python3 -I build.py <release.zip> <output folder>
Leaves out tests and local start files, and stops if anything personal is found.
"""
import json, pathlib, re, shutil, sys, zipfile

HERE = pathlib.Path(__file__).resolve().parent
release, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
site = out / "trisquad"
shutil.rmtree(site, ignore_errors=True)
KEEP = ("index.html", "logo.svg", "styles.css", "src/", "vendor/", "scripts/")
SCRIPTS = ("warp", "wish", "signal")  # short addresses for PowerShell, as in: iwr -useb https://trisquad.pages.dev/warp | iex

with zipfile.ZipFile(release) as z:
    for name in z.namelist():
        rel = name.split("/", 1)[1] if "/" in name else name
        if name.endswith("/") or not rel.startswith(KEEP) or "/build/" in rel or ".." in rel:
            continue
        target = site / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(z.read(name))


def swap(path, old, new):
    p = site / path
    text = p.read_text("utf-8")
    assert text.count(old) == 1, f"{path}: expected once: {old[:50]}"
    p.write_text(text.replace(old, new), "utf-8")


swap("src/games/hsr/enka.js", "Import needs the planner's own server. Start it with start.bat, or with server.py.",
     "The import service isn't answering. Try again later.")
swap("index.html", "A fan project, not affiliated with HoYoverse.",
     "An unofficial, non-commercial fan project, not affiliated with or endorsed by HoYoverse.")
swap("index.html", "Everything you enter stays in this browser.</footer>",
     "What you enter is saved only in this browser. A saved UID is sent to Enka.Network, through this site, to show your name and picture and to import your showcase, and to StarDB when you import a pull history. "
     '<a href="notices.txt">Licences and credits</a></footer>')
swap("index.html", '<link rel="icon"',
     '<meta name="robots" content="noindex">\n<meta name="description" content="Unofficial fan-made endgame squad planner for Honkai: Star Rail, Zenless Zone Zero and Genshin Impact.">\n<link rel="icon"')

lic = lambda n: (HERE / "lic" / n).read_text("utf-8").strip()
rule = "\n\n" + "-" * 70 + "\n\n"
parts = [
    "Trisquad is an unofficial, non-commercial fan project. It is not affiliated with or\nendorsed by HoYoverse. Game names and art belong to HoYoverse.\n\n"
    "Squad data: MocDataProcessed by LvlUrArti, used by Prydwen.\nGame data and icons load from public community repositories when you use the planner:\n"
    "Fribbels' HSR Optimizer, StarRailRes by Mar-7th, StarRailTextures by umaichanuwu, and\nTurnBasedGameData by DimbreathBot. Some enemy pictures load from static.nanoka.cc.\nSome Genshin pictures load from Enka.Network and Genshin Optimizer.\nPlayer names, showcases, and Genshin and Zenless Zone Zero profile and banner pictures:\nEnka.Network and its API-docs repository. Pull histories: StarDB.",
    "Character, light cone and relic names, and the damage engine where included:\nFribbels' HSR Optimizer, https://github.com/fribbels/hsr-optimizer\n\n" + lic("fribbels.txt"),
    "Character roles and names:\nMocStats, https://github.com/LvlUrArti/MocStats\n\n" + lic("mocstats.txt"),
    "Genshin item names:\nPaimon.moe, https://github.com/MadeBaruna/paimon-moe\n\n" + lic("paimon.txt"),
    "Genshin damage engine: Genshin Optimizer by frzyc,\nhttps://github.com/frzyc/genshin-optimizer, with skill numbers from Enka.Network's API-docs.\n\n" + lic("genshin-optimizer.txt"),
    "Text recognition: tesseract.js, tesseract.js-core and the English model from\n@tesseract.js-data/eng (Apache-2.0). Full texts: vendor/tesseract/LICENSE-tesseract.js.md\nand vendor/tesseract/LICENSE-tesseract-core",
]
(site / "notices.txt").write_text(rule.join(parts) + "\n", "utf-8")

(site / "404.html").write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Not found</title><p>There is nothing here. <a href="/">Open Trisquad</a></p></html>\n')
shutil.copy(HERE / "_worker.js", site)
(site / "_routes.json").write_text(json.dumps({"version": 1, "include": ["/api/*"], "exclude": []}))
headers = "/*\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  X-Robots-Tag: noindex\n"
if (site / "scripts").exists():
    for s in SCRIPTS:
        shutil.move(site / "scripts" / f"{s}.ps1", site / s)
        headers += f"/{s}\n  Content-Type: text/plain; charset=utf-8\n  Cache-Control: no-cache\n"
    (site / "scripts").rmdir()  # fails if the release has a script that isn't listed above
(site / "_headers").write_text(headers)

# Personal details. Extra words come from the command line, so they are never saved in a file.
words = [w.lower() for w in sys.argv[3:]]
bad = []
for p in site.rglob("*"):
    if not p.is_file():
        continue
    assert p.stat().st_size < 25 * 1024 * 1024, f"too large: {p}"
    if p.stat().st_size > 3_000_000:
        continue
    text = p.read_text("utf-8")
    rel = p.relative_to(site).as_posix()
    if any(w in text.lower() for w in words) or re.search(r"[A-Za-z]:\\\\?Claude|/mnt/|/home/\w", text):
        bad.append((rel, "personal word or path"))
    if not rel.startswith("vendor/"):
        # 9-10 digit numbers in quotes or after "uid" look like a UID.
        bad += [(rel, m) for m in re.findall(r"""["'`](\d{9,10})["'`]|uid\W{0,4}(\d{9,10})""", text) if any(m)]
        bad += [(rel, m) for m in re.findall(r"[\w.+-]+@(?:gmail|hotmail|outlook|yahoo)\.\w+", text)]
if [b for b in bad if b[1] != ("0123456789", "")]:
    sys.exit(f"STOP, check these: {bad}")

target = out / "trisquad-upload.zip"
with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for p in sorted(site.rglob("*")):
        if p.is_file():
            z.write(p, p.relative_to(site).as_posix())
print(f"{target}: {sum(p.is_file() for p in site.rglob('*'))} files, {target.stat().st_size / 1e6:.1f} MB")
