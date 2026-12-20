#!/usr/bin/env python3
"""
WealthCheck 360 - Local PWA Development Server
Runs zero-dependency HTTP server with correct MIME types for Service Worker and PWA Manifest.
"""
import http.server
import socketserver
import os
import sys

PORT = 5173

class PWAHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # Enable CORS and PWA friendly caching
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'X-Requested-With, Content-Type')
        self.send_header('Cache-Control', 'no-cache, must-revalidate')
        super().end_headers()

    def guess_type(self, path):
        if path.endswith('.json') or path.endswith('.webmanifest'):
            return 'application/manifest+json'
        if path.endswith('.js'):
            return 'application/javascript'
        if path.endswith('.css'):
            return 'text/css'
        return super().guess_type(path)

def run():
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    socketserver.TCPServer.allow_reuse_address = True
    
    port = PORT
    for attempt in range(5):
        try:
            with socketserver.TCPServer(("", port), PWAHandler) as httpd:
                print(f"============================================================")
                print(f"  WealthCheck 360 PWA Server Online")
                print(f"  URL: http://localhost:{port}")
                print(f"  PWA Manifest & Service Worker Ready")
                print(f"============================================================")
                httpd.serve_forever()
                break
        except OSError:
            port += 1

if __name__ == '__main__':
    run()
