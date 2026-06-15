from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError
from pathlib import Path
import json
import mimetypes

BUS_DATA_UPSTREAM = "https://maps.mo-bi.ro/api/busData"
LEGACY_VEHICLES_UPSTREAM = "https://mo-bi.ro/python_api/"
PASSENGER_DATA_UPSTREAM = "https://maps.mo-bi.ro/api/passenger-data"
ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"


class Handler(BaseHTTPRequestHandler):
    def _send(self, status, payload, content_type="application/json"):
        body = payload if isinstance(payload, bytes) else json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionAbortedError, ConnectionResetError):
            return

    def do_OPTIONS(self):
        self._send(204, b"")

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path in ("/api/vehicles", "/api/busData"):
            self._proxy_json(BUS_DATA_UPSTREAM, fallback=LEGACY_VEHICLES_UPSTREAM)
            return
        if path == "/api/passenger-data":
            self._proxy_json(PASSENGER_DATA_UPSTREAM)
            return

        self._serve_static()

    def _proxy_json(self, upstream, fallback=None):
        try:
            request = Request(upstream, headers={"User-Agent": "PedestrianBolt/0.1", "Accept": "application/json"})
            with urlopen(request, timeout=12) as response:
                body = response.read()
                self._send(200, body)
        except HTTPError as exc:
            if fallback:
                self._proxy_json(fallback)
                return
            self._send(exc.code, {"error": "Upstream HTTP error", "status": exc.code})
        except URLError as exc:
            if fallback:
                self._proxy_json(fallback)
                return
            self._send(502, {"error": "Upstream unavailable", "detail": str(exc.reason)})
        except TimeoutError:
            if fallback:
                self._proxy_json(fallback)
                return
            self._send(504, {"error": "Upstream timeout"})

    def _serve_static(self):
        path = self.path.split("?", 1)[0].lstrip("/")
        target = DIST / (path or "index.html")

        if not target.exists() or not target.is_file():
            target = DIST / "index.html"

        try:
            resolved = target.resolve()
            if DIST.resolve() not in resolved.parents and resolved != DIST.resolve():
                self._send(403, {"error": "Forbidden"})
                return
            content_type = mimetypes.guess_type(resolved.name)[0] or "application/octet-stream"
            self._send(200, resolved.read_bytes(), content_type)
        except OSError:
            self._send(404, {"error": "Not found"})

    def log_message(self, fmt, *args):
        return


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 8787), Handler)
    print("PWA and API proxy running on http://127.0.0.1:8787")
    server.serve_forever()
