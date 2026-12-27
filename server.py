"""Local server for Squad Planner: static files plus a proxy for Enka.Network.

Run: python server.py [port]    then open http://localhost:8000
Listens on this computer only.
"""
import os
import re
import sys
import time
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
# The only lookups that are forwarded. Star Rail's answer includes the showcase.
# The other two ask for the profile alone.
ENKA = {"hsr": "https://enka.network/api/hsr/uid/{}", "zzz": "https://enka.network/api/zzz/uid/{}?info",
        "genshin": "https://enka.network/api/uid/{}?info"}
UID = re.compile(r"/api/(hsr|zzz|genshin)/uid/(\d{9,10})")
CACHE_SECONDS = 60
cache = {}


class Handler(SimpleHTTPRequestHandler):
    # Windows can map .js to text/plain, which browsers refuse for modules.
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        if not self.path.startswith("/api/"):
            return super().do_GET()
        match = UID.fullmatch(self.path)
        if not match:
            return self.reply(400, b'{"error":"bad request"}')
        self.reply(*fetch_player(*match.groups()))

    def reply(self, status, body):
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def fetch_player(game, uid):
    hit = cache.get((game, uid))
    if hit and time.time() - hit[0] < CACHE_SECONDS:
        return 200, hit[1]
    request = urllib.request.Request(
        ENKA[game].format(uid), headers={"User-Agent": "SquadPlanner/1.0"})
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            body = response.read()
    except urllib.error.HTTPError as error:
        return error.code, b'{"error":"enka"}'
    except OSError:
        return 502, b'{"error":"could not reach enka.network"}'
    cache[game, uid] = (time.time(), body)
    return 200, body


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f"Squad Planner: http://localhost:{port}  (Ctrl+C to stop)")
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
