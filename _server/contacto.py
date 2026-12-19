"""WSGI endpoint for /api/contacto. Keep credentials outside the web root."""
import json
import os
import re
import smtplib
import ssl
import time
from collections import deque
from email.message import EmailMessage
from threading import Lock

recent = deque()
lock = Lock()
limits = {"nombre": 90, "email": 200, "producto": 100, "mensaje": 800, "presupuesto": 60, "plazo": 60, "empresa": 100, "telefono": 35, "origen": 40}


def application(environ, start_response):
    def reply(status, **data):
        start_response(status, [("Content-Type", "application/json"), ("Cache-Control", "no-store")])
        return [json.dumps(data).encode()]

    ready = all(os.getenv(key) for key in ("SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"))
    if environ["REQUEST_METHOD"] == "GET":
        return reply("200 OK", ready=ready)
    if environ["REQUEST_METHOD"] != "POST" or not ready:
        return reply("503 Service Unavailable", sent=False)
    if environ.get("CONTENT_TYPE", "").split(";")[0] != "application/json":
        return reply("415 Unsupported Media Type", sent=False)
    try:
        size = int(environ.get("CONTENT_LENGTH") or 0)
        if not 0 < size <= 10000:
            raise ValueError()
        data = json.loads(environ["wsgi.input"].read(size))
        if not isinstance(data, dict) or data.get("website"):
            raise ValueError()
        for key, limit in limits.items():
            value = data.get(key, "")
            if not isinstance(value, str) or len(value) > limit or (key in ("nombre", "email", "producto", "mensaje") and not value.strip()):
                raise ValueError()
            if key != "mensaje" and any(ord(c) < 32 for c in value):
                raise ValueError()
        if not re.fullmatch(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}", data["email"]):
            raise ValueError()
    except (ValueError, RecursionError):
        return reply("400 Bad Request", sent=False)
    with lock:
        now = time.monotonic()
        while recent and recent[0] < now - 60:
            recent.popleft()
        if len(recent) >= 10:
            return reply("429 Too Many Requests", sent=False)
        recent.append(now)
    message = EmailMessage()
    message["From"] = os.environ["SMTP_FROM"]
    message["To"] = "info@gomadez.com"
    message["Reply-To"] = data["email"]
    message["Subject"] = "Consulta de Gomadez · " + data["producto"]
    message.set_content("\n".join(f"{key}: {data.get(key, '')}" for key in limits))
    try:
        with smtplib.SMTP_SSL(os.environ["SMTP_HOST"], 465, context=ssl.create_default_context(), timeout=10) as smtp:
            smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException):
        return reply("502 Bad Gateway", sent=False)
    return reply("200 OK", sent=True)
