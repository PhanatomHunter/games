#!/usr/bin/env python3
"""Chromaburn local-only launcher. Python 3.8+; no extra packages."""
import argparse
import functools
import http.server
from pathlib import Path
import sys
import threading
import webbrowser
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
DEFAULT_PORT = 8769

class GameHandler(http.server.SimpleHTTPRequestHandler):
    # Only expose the playable HTML, never the rest of the user's files.
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_head(self):
        route = urlsplit(self.path).path
        if route == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
            return None
        if route not in ('/', '/CHROMABURN.html'):
            self.send_error(404, 'Not found')
            return None
        self.path = '/CHROMABURN.html'
        return super().send_head()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()

    def log_message(self, fmt, *args):
        # Keep the launcher console simple.
        pass


def main(argv=None):
    parser = argparse.ArgumentParser(description='Start Chromaburn and open your browser. Close this window or press Ctrl+C to stop.')
    parser.add_argument('--port', type=int, default=DEFAULT_PORT, help='Default: 8769. Changing the port creates a different browser save location.')
    parser.add_argument('--no-browser', action='store_true', help='Print the URL without opening it automatically.')
    args = parser.parse_args(argv)
    if not 0 <= args.port <= 65535:
        parser.error('Port must be between 0 and 65535.')
    if not (ROOT/'CHROMABURN.html').is_file():
        print('CHROMABURN.html is missing. Extract the whole ZIP first.', file=sys.stderr)
        return 1
    try:
        # Loopback binding deliberately keeps the downloaded launcher private
        # to this computer. This is not an internet/LAN server.
        server = http.server.ThreadingHTTPServer(('127.0.0.1', args.port), GameHandler)
    except OSError as exc:
        print('Could not start Chromaburn: {}'.format(exc), file=sys.stderr)
        print('Close another running copy and try again. No existing process was stopped.', file=sys.stderr)
        return 1
    url = 'http://127.0.0.1:{}/CHROMABURN.html'.format(server.server_port)
    print('\nCHROMABURN - Start & Play\n', flush=True)
    print('Play here: '+url, flush=True)
    print('Keep this window open while playing. Press Ctrl+C to stop.', flush=True)
    print('No internet connection is needed. Saves stay in this browser.', flush=True)
    if not args.no_browser:
        def open_browser():
            try:
                if not webbrowser.open(url, new=2):
                    print('Open the Play here address above in your browser.', flush=True)
            except Exception:
                print('Open the Play here address above in your browser.', flush=True)
        timer = threading.Timer(0.3, open_browser)
        timer.daemon = True
        timer.start()
    try:
        server.serve_forever(poll_interval=0.2)
    except KeyboardInterrupt:
        print('\nChromaburn server stopped.', flush=True)
    finally:
        server.server_close()
    return 0

if __name__ == '__main__':
    sys.exit(main())
