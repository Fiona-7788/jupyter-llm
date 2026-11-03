"""Serve the shared design spec to the local Figma development plugin."""

from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SPEC_PATH = ROOT / "shared" / "ai_first_spec.json"
ITERATIONS_PATH = ROOT / "shared" / "ai_first_iterations.json"


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):  # noqa: N802 - required by BaseHTTPRequestHandler
        if self.path not in {"/", "/health", "/spec", "/iterations"}:
            self.send_error(404)
            return
        if self.path == "/health":
            payload = {"ok": True, "service": "ai-first-notebook-bridge"}
        elif self.path == "/spec":
            payload = json.loads(SPEC_PATH.read_text())
        elif self.path == "/iterations":
            payload = json.loads(ITERATIONS_PATH.read_text())
        else:
            payload = {"ok": True, "endpoints": ["/health", "/spec", "/iterations"]}

        encoded = json.dumps(payload).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(encoded)))
        self.end_headers()
        self.wfile.write(encoded)

    def log_message(self, format, *args):  # noqa: A002 - stdlib signature
        print(f"[bridge] {format % args}")


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 8765), Handler)
    print("AI-first bridge listening at http://localhost:8765")
    print("Serving shared/ai_first_spec.json")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping bridge")
        server.server_close()
