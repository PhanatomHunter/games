#!/usr/bin/env python3
"""Local-only Start & Play launcher. Python 3.8+, no third-party dependencies."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit
import argparse, threading, webbrowser, socket
ROOT=Path(__file__).resolve().parent
class GameHandler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(ROOT),**kw)
    def send_head(self):
        route=urlsplit(self.path).path
        if route=='/favicon.ico':
            self.send_response(204);self.end_headers();return None
        if route not in ('/','/Nightrook.html','/Corvus.html','/Rooftops.html'):
            self.send_error(404);return None
        self.path='/Nightrook.html' if route=='/' else route;return super().send_head()
    def end_headers(self):
        self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');super().end_headers()
    def log_message(self,*a):pass
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--port',type=int,default=8776);p.add_argument('--no-browser',action='store_true');p.add_argument('--lan',action='store_true',help='Opt-in: expose only this game on your trusted local network for phone play.');a=p.parse_args()
    if not (ROOT/'Nightrook.html').is_file():raise SystemExit('Extract the whole ZIP first. Nightrook.html is missing.')
    try:s=ThreadingHTTPServer(('0.0.0.0' if a.lan else '127.0.0.1',a.port),GameHandler)
    except OSError as e:raise SystemExit('Cannot start server: '+str(e)+'\nClose another launcher or choose --port 8777.')
    url='http://127.0.0.1:%d/Nightrook.html'%s.server_port
    print('NIGHTROOK - Phone Edition\nPlay here: '+url+'\nKeep this window open. Ctrl+C stops the server.',flush=True)
    if a.lan:
        print('LAN mode: use trusted Wi-Fi only. Allow private-network access if your firewall asks.',flush=True)
        try:
            for ip in set(socket.gethostbyname_ex(socket.gethostname())[2]):
                if not ip.startswith('127.'):
                    print('Phone URL: http://%s:%d/Nightrook.html'%(ip,s.server_port),flush=True)
        except OSError:pass
        print('If no useful address appears, find this computer IPv4 address in network settings.',flush=True)
    if not a.no_browser:threading.Timer(.4,lambda:webbrowser.open(url)).start()
    try:s.serve_forever()
    except KeyboardInterrupt:pass
    finally:s.server_close()
