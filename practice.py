import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from table import Table, root
from web.session import Session


class Handler(BaseHTTPRequestHandler):
    session = Session()
    lock = threading.Lock()

    def send(self, data, mime='application/json', status=200):
        self.send_response(status)
        self.send_header('Content-Type', mime + '; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == '/':
            self.send((root / 'practice.html').read_bytes(), 'text/html')
        elif self.path == '/state':
            with self.lock:
                table = self.session.table
                self.send(json.dumps(dict(game=table.state() if table else None)).encode())
        else:
            self.send_error(404)

    def do_POST(self):
        if (self.path != '/move' or self.headers.get('Content-Type') != 'application/json'
                or self.headers.get('Host') not in ('127.0.0.1:8765', 'localhost:8765')):
            return self.send_error(403)
        try:
            size = int(self.headers['Content-Length'])
            if not 0 < size <= 65536:
                return self.send_error(413)
            payload = self.rfile.read(size)
            with self.lock:
                self.send(self.session.handle(payload).encode())
        except (ValueError, TypeError, IndexError, KeyError, AttributeError):
            self.send(b'{"error":"Invalid action"}', status=400)


if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', 8765), Handler).serve_forever()
