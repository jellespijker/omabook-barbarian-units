"""A stand-in for an AI server on this computer, of the OpenAI-compatible API: it answers each chat with
the next reply in its queue and keeps what it was sent. The scratch config.json is pointed at it, so
nothing leaves the computer. After the one Omabook Notebooks' tests use.
"""

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class FakeServer:
    def __init__(self):
        self.replies = []
        self.received = []
        self.lock = threading.Lock()
        server = self

        class Handler(BaseHTTPRequestHandler):
            def serve(self):
                length = int(self.headers.get("Content-Length") or 0)
                body = self.rfile.read(length) if length else b""
                with server.lock:
                    if self.command == "POST":
                        server.received.append(json.loads(body))
                    nothing = (500, json.dumps({"error": {"message": "nothing queued"}}).encode())
                    status, data = server.replies.pop(0) if self.command == "POST" and server.replies else nothing
                self.send_response(status)
                self.send_header("Content-Type", "text/event-stream" if status == 200 else "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Connection", "close")
                self.end_headers()
                self.wfile.write(data)

            do_GET = serve
            do_POST = serve

            def log_message(self, *_):
                pass

        self.http = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=self.http.serve_forever, daemon=True).start()

    @property
    def url(self):
        return f"http://127.0.0.1:{self.http.server_address[1]}/v1"

    def answer(self, text):
        """Queues the next answer to a chat, streamed as `data:` events and `[DONE]`."""
        event = {"model": "chat-model", "choices": [{"delta": {"content": text}}]}
        with self.lock:
            self.replies.append((200, f"data: {json.dumps(event)}\n\ndata: [DONE]\n\n".encode()))

    def asked(self):
        """The requests it was sent."""
        with self.lock:
            return list(self.received)

    def close(self):
        self.http.shutdown()
        self.http.server_close()
