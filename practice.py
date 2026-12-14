from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from functools import partial

if __name__ == '__main__':
    docs = Path(__file__).resolve().parent / 'docs'
    handler = partial(SimpleHTTPRequestHandler, directory=str(docs))
    with ThreadingHTTPServer(('127.0.0.1', 8765), handler) as server:
        print('Open http://127.0.0.1:8765')
        server.serve_forever()
