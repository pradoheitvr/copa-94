"""Local-only preview. Open index.html directly for offline use, or run this."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',4185),partial(SimpleHTTPRequestHandler,directory=str(root)))
print('Game: http://127.0.0.1:4185/',flush=True)
try:server.serve_forever()
except KeyboardInterrupt:server.server_close()
