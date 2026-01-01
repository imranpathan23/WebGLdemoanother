import http.server
import socketserver
import os

PORT = 8000

class CORSRequestHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # Allow requests from any origin
        self.send_header('Access-Control-Allow-Origin', '*')
        # Disable caching so you see changes immediately
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        return super().end_headers()

# Change directory to the script's location (ensures it serves the right files)
os.chdir(os.path.dirname(os.path.abspath(__file__)))

print(f"-------------------------------------------------------")
print(f" Serving HTTP on http://localhost:{PORT}")
print(f"-------------------------------------------------------")

try:
    # Allow address reuse prevents 'Address already in use' errors on restart
    socketserver.TCPServer.allow_reuse_address = True
    
    with socketserver.TCPServer(("", PORT), CORSRequestHandler) as httpd:
        httpd.serve_forever()
except KeyboardInterrupt:
    print("\nServer stopped.")
    