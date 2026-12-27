"""Liefert die Installer-Seite auf Port 80 (HTTP) und 443 (HTTPS, selbstsigniert)."""
import http.server
import ssl
import threading
import time

with open("index.html", "rb") as f:
    PAGE = f.read()


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        # Egal welcher Pfad: immer die eine Seite.
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(PAGE)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(PAGE)

    def do_POST(self):
        # Sicherung der App-Liste des TVs entgegennehmen (höchstens 2 MB).
        length = min(int(self.headers.get("Content-Length") or 0), 2 * 1024 * 1024)
        data = self.rfile.read(length)
        name = "/tmp/appinfo-%s.json" % time.strftime("%Y%m%d-%H%M%S")
        with open(name, "wb") as f:
            f.write(data)
        print("Sicherung gespeichert: %s (%d Bytes)" % (name, len(data)))
        self.send_response(204)
        self.end_headers()


def serve(port, tls):
    httpd = http.server.ThreadingHTTPServer(("0.0.0.0", port), Handler)
    if tls:
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.load_cert_chain("/tmp/cert.pem", "/tmp/key.pem")
        httpd.socket = ctx.wrap_socket(httpd.socket, server_side=True)
    print("Web:  %s://vidaahub.com/ (Port %d)" % ("https" if tls else "http", port))
    httpd.serve_forever()


threading.Thread(target=serve, args=(80, False), daemon=True).start()
serve(443, True)
