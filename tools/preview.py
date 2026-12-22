"""Loopback-only preview with clean URLs and the deployment's security headers."""
import json
import mimetypes
import shutil
import time
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import unquote, urlsplit

mimetypes.add_type('image/webp', '.webp')

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = (ROOT / 'dist').resolve()
HEADERS = json.loads((ROOT / 'vercel.json').read_text())['headers'][0]['headers']
REQUESTS = deque()
LOCK = Lock()


class Preview(BaseHTTPRequestHandler):
    server_version = 'YetBuiltPreview'
    sys_version = ''

    def end_headers(self):
        for header in HEADERS:
            # HSTS applies to the HTTPS deployment, not this HTTP preview.
            if header['key'] != 'Strict-Transport-Security':
                self.send_header(header['key'], header['value'])
        # Match the browser cache used by the public plan images on Vercel.
        plan_asset = urlsplit(self.path).path.startswith('/assets/plans/')
        self.send_header('Cache-Control', 'public, max-age=3600' if plan_asset else 'no-store')
        super().end_headers()

    def do_GET(self):
        self.serve()

    def do_HEAD(self):
        self.serve(head=True)

    def do_POST(self):
        self.reply(405, 'Method not allowed', allow='GET, HEAD')

    do_PUT = do_PATCH = do_DELETE = do_OPTIONS = do_POST

    def reply(self, status, message, *, allow=None):
        body = message.encode()
        self.send_response(status)
        self.send_header('Content-Type', 'text/plain; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        if allow:
            self.send_header('Allow', allow)
        if status == 429:
            self.send_header('Retry-After', '60')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def serve(self, head=False):
        now = time.monotonic()
        with LOCK:
            while REQUESTS and REQUESTS[0] <= now - 60:
                REQUESTS.popleft()
            limited = len(REQUESTS) >= 240
            if not limited:
                REQUESTS.append(now)
        if limited:
            return self.reply(429, 'Too many requests')
        try:
            pathname = unquote(urlsplit(self.path).path, errors='strict')
            parts = pathname.lstrip('/').split('/')
            if any(part.startswith('.') for part in parts) or '\\' in pathname or '\x00' in pathname:
                return self.reply(404, 'Not found')
            relative = pathname.lstrip('/') or 'index.html'
            if relative in ('floor-plan', 'gallery'):
                relative += '.html'
            target = (PUBLIC / relative).resolve()
            if not target.is_relative_to(PUBLIC) or not target.is_file():
                return self.reply(404, 'Not found')
            # Serve only the entry points and the public asset directories.
            if relative not in ('index.html', 'floor-plan.html', 'gallery.html') and parts[0] not in ('src', 'assets'):
                return self.reply(404, 'Not found')
            with target.open('rb') as stream:
                self.send_response(200)
                mime = mimetypes.guess_type(target.name)[0] or 'application/octet-stream'
                self.send_header('Content-Type', mime)
                self.send_header('Content-Length', str(target.stat().st_size))
                self.end_headers()
                if not head:
                    shutil.copyfileobj(stream, self.wfile)
        except (ValueError, UnicodeError, OSError):
            self.reply(404, 'Not found')


if __name__ == '__main__':
    if not (PUBLIC / 'index.html').is_file():
        raise SystemExit('Run node tools/build.mjs first')
    print('Preview: http://127.0.0.1:4173', flush=True)
    ThreadingHTTPServer(('127.0.0.1', 4173), Preview).serve_forever()
