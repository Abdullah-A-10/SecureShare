import uvicorn
from app.config import settings

if __name__ == "__main__":
    tls = bool(settings.TLS_CERTFILE and settings.TLS_KEYFILE)
    port = 8443 if tls else 8000
    kwargs = dict(app="app.main:app", host="0.0.0.0", port=port, reload=True)
    if tls:
        kwargs.update(ssl_certfile=settings.TLS_CERTFILE, ssl_keyfile=settings.TLS_KEYFILE)
        print(f"HTTPS enabled on port {port}")
    else:
        print(f"HTTP (dev only, no encryption in transit) on port {port}")
    uvicorn.run(**kwargs)
