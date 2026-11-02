"""
serve.py — Multithreaded HTTP/1.1 dev server with Range-request support.
Browsers require HTTP 206 Partial Content and concurrent streaming to play HTML5 <video>.

Usage:
    python serve.py           # port 8000 (default)
    python serve.py 3000      # custom port

Open: http://localhost:8000
"""

import sys
import os
import mimetypes
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
SERVE_DIR = os.path.dirname(os.path.abspath(__file__))


class RangeHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_HEAD(self):
        self._serve(send_body=False)

    def do_GET(self):
        self._serve(send_body=True)

    def _serve(self, send_body=True):
        url_path = self.path.split("?")[0].split("#")[0]
        url_path = url_path.lstrip("/")

        if url_path == "" or url_path.endswith("/"):
            url_path = url_path + "index.html"

        fs_path = os.path.normpath(os.path.join(SERVE_DIR, url_path))

        if not fs_path.startswith(SERVE_DIR):
            self._send_error(403, "Forbidden")
            return

        if not os.path.isfile(fs_path):
            # Fallback for video double-extension variations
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
        # Keep console output clean
        pass


if __name__ == "__main__":
    os.chdir(SERVE_DIR)
    httpd = ThreadingHTTPServer(("", PORT), RangeHandler)
    print(f"\n  Manufacturing Manual Intelligence Assistant — Dev Server")
    print(f"  Serving : {SERVE_DIR}")
    print(f"  URL     : http://localhost:{PORT}")
    print(f"  HTTP    : 1.1 Multithreaded | Range 206 Streaming Active\n")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n  Server stopped.")
