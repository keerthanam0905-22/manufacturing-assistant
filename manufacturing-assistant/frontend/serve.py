"""
serve.py — Unified Multithreaded HTTP/1.1 Dev Server with Range Streaming
Serves the complete Manufacturing Assistant frontend:
  - Common Login Portal : /admin/index.html (or root /)
  - Admin Dashboard     : /admin/pages/dashboard.html
  - Engineer Dashboard  : /engineer/index.html
  - Supervisor Dashboard: /supervisor/index.html

Usage:
  python serve.py          # Port 3000 (default)
  python serve.py 8080     # Custom port
"""

import sys
import os
import mimetypes
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
SERVE_DIR = os.path.dirname(os.path.abspath(__file__))



class UnifiedHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_HEAD(self):
        self._serve(send_body=False)

    def do_GET(self):
        self._serve(send_body=True)

    def _serve(self, send_body=True):
        url_path = self.path.split("?")[0].split("#")[0]
        url_path = url_path.lstrip("/")

        # Automatically redirect root / to the common login portal
        if url_path == "":
            self.send_response(302)
            self.send_header("Location", "/admin/index.html")
            self.send_header("Connection", "close")
            self.end_headers()
            return

        fs_path = os.path.normpath(os.path.join(SERVE_DIR, url_path))

        # Handle directory default to index.html
        if os.path.isdir(fs_path):
            fs_path = os.path.join(fs_path, "index.html")

        # Security check: must remain within SERVE_DIR
        if not fs_path.startswith(SERVE_DIR):
            self._send_error(403, "Forbidden")
            return

        if not os.path.isfile(fs_path):
            # Fallback for video double-extension variations if any
            if fs_path.endswith("login-background.mp4.mp4") and os.path.isfile(fs_path[:-4]):
                fs_path = fs_path[:-4]
            elif fs_path.endswith("login-background.mp4") and os.path.isfile(fs_path + ".mp4"):
                fs_path = fs_path + ".mp4"
            else:
                self._send_error(404, f"Not found: {url_path}")
                return

        file_size = os.path.getsize(fs_path)
        content_type = mimetypes.guess_type(fs_path)[0] or "application/octet-stream"

        range_header = self.headers.get("Range")
        if range_header:
            self._serve_range(fs_path, file_size, content_type, range_header, send_body)
        else:
            self._serve_full(fs_path, file_size, content_type, send_body)

    def _serve_full(self, fs_path, file_size, content_type, send_body):
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(file_size))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Connection", "close")
        self.end_headers()

        if send_body:
            try:
                with open(fs_path, "rb") as f:
                    self._write_stream(f, file_size)
            except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
                pass

    def _serve_range(self, fs_path, file_size, content_type, range_header, send_body):
        try:
            spec = range_header.strip().replace("bytes=", "")
            raw_start, raw_end = spec.split("-", 1)
            start = int(raw_start) if raw_start else 0
            end   = int(raw_end)   if raw_end   else file_size - 1
        except Exception:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{file_size}")
            self.send_header("Content-Length", "0")
            self.send_header("Connection", "close")
            self.end_headers()
            return

        start = max(0, start)
        end   = min(end, file_size - 1)

        if start > end:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{file_size}")
            self.send_header("Content-Length", "0")
            self.send_header("Connection", "close")
            self.end_headers()
            return

        length = end - start + 1

        self.send_response(206)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(length))
        self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Connection", "close")
        self.end_headers()

        if send_body:
            try:
                with open(fs_path, "rb") as f:
                    f.seek(start)
                    self._write_stream(f, length)
            except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
                pass

    def _write_stream(self, file_obj, total_bytes, chunk_size=65536):
        remaining = total_bytes
        try:
            while remaining > 0:
                to_read = min(remaining, chunk_size)
                chunk = file_obj.read(to_read)
                if not chunk:
                    break
                self.wfile.write(chunk)
                remaining -= len(chunk)
        except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
            pass

    def _send_error(self, code, message):
        body = message.encode()
        self.send_response(code)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Connection", "close")
        self.end_headers()
        try:
            self.wfile.write(body)
        except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
            pass

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    os.chdir(SERVE_DIR)
    httpd = ThreadingHTTPServer(("", PORT), UnifiedHandler)
    print(f"\n  ================================================================")
    print(f"  Manufacturing Manual Intelligence Assistant — Complete Frontend")
    print(f"  Serving Directory : {SERVE_DIR}")
    print(f"  Main URL          : http://localhost:{PORT}")
    print(f"  - Login Portal    : http://localhost:{PORT}/admin/index.html")
    print(f"  - Admin Hub       : http://localhost:{PORT}/admin/pages/dashboard.html")
    print(f"  - Engineer Hub    : http://localhost:{PORT}/engineer/index.html")
    print(f"  - Supervisor Hub  : http://localhost:{PORT}/supervisor/index.html")
    print(f"  ================================================================\n")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n  Server stopped.")

