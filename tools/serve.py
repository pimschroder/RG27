#!/usr/bin/env python3
"""Lokale testserver: serveert app/ precies zoals online.

Gebruik: python3 tools/serve.py   (daarna http://127.0.0.1:8127)
"""
import functools, http.server, os

APP = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'app')

if __name__ == '__main__':
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=APP)
    http.server.ThreadingHTTPServer(('127.0.0.1', 8127), handler).serve_forever()
