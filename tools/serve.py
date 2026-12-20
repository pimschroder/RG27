#!/usr/bin/env python3
"""Lokale testserver: serveert app/ en haalt /images/... uit assets/.

Online staat alleen app/ en komen de afbeeldingen uit de afgeschermde opslag in Supabase.
Gebruik: python3 tools/serve.py   (daarna http://127.0.0.1:8127)
"""
import http.server, os, posixpath, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP, ASSETS = os.path.join(ROOT, 'app'), os.path.join(ROOT, 'assets')

class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        path = posixpath.normpath(urllib.parse.unquote(urllib.parse.urlsplit(path).path))
        parts = [p for p in path.split('/') if p and p not in ('.', '..')]
        if parts[:1] == ['images']:
            return os.path.join(ASSETS, *parts[1:])
        return os.path.join(APP, *parts)

if __name__ == '__main__':
    http.server.ThreadingHTTPServer(('127.0.0.1', 8127), Handler).serve_forever()
