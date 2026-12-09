import json
import os
from threading import BoundedSemaphore
import urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from runtime import ROOT, SPEC, evaluate, investigate


MODEL = None
MODEL_SLOT = BoundedSemaphore(1)


class Handler(BaseHTTPRequestHandler):
    def reply(self, code, body, mime="application/json"):
        if mime == "application/json":
            body = json.dumps(body, allow_nan=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path in ("/", "/ui.js", "/style.css"):
            name, mime = {"/": ("index.html","text/html"), "/ui.js": ("ui.js","text/javascript"),
                          "/style.css": ("style.css","text/css")}[path]
            self.reply(200, (ROOT / name).read_bytes(), mime)
        elif path == "/api/example":
            self.reply(200, dict(SPEC, analyst_enabled=bool(MODEL)))
        elif path == "/health":
            self.reply(200, {"status": "ok"})
        else:
            self.reply(404, {"error": "Unknown route."})

    def do_POST(self):
        if self.path not in ("/api/run", "/api/ask"):
            return self.reply(404, {"error": "Unknown route."})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 32768:
                return self.reply(413, {"error": "Use a scenario under 32 KB."})
            payload = json.loads(self.rfile.read(length))
            if self.path == "/api/ask":
                if not MODEL:
                    return self.reply(404, {"error": "Start the dashboard with --chat-model first."})
                if not isinstance(payload, dict) or not isinstance(payload.get("goal"), str) or not 1 <= len(payload["goal"]) <= 1000:
                    return self.reply(400, {"error": "Enter a question under 1001 characters."})
                if not MODEL_SLOT.acquire(blocking=False):
                    return self.reply(429, {"error": "The local analyst is busy."})
                try:
                    result = investigate(payload["input"], payload["goal"], MODEL)
                except (OSError, urllib.error.URLError):
                    return self.reply(503, {"error": "Check your local Ollama server and installed model tag."})
                finally:
                    MODEL_SLOT.release()
            else:
                result = evaluate(payload)
            self.reply(200, result)
        except (ValueError, KeyError, IndexError, TypeError, ArithmeticError, RecursionError) as exc:
            self.reply(400, {"error": f"Check scenario data. {exc}"})


def serve(port, model=None):
    global MODEL
    MODEL = model
    host = os.environ.get("HOST", "127.0.0.1")
    server = ThreadingHTTPServer((host, port), Handler)
    print(f"Open http://{host}:{server.server_port}", flush=True)
    server.serve_forever()
