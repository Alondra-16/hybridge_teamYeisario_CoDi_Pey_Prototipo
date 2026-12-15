import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from endpoint import router as webhooks_router
from pagos import router as pagos_router

app = FastAPI(
    title="API de Pagos CoDi - Hackatón",
    description="Generación de cobros CoDi (QR, Push, Link) y recepción de webhooks Pey",
    version="1.0.0",
)

origins = [o.strip() for o in os.getenv(
    "PEY_FRONTEND_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5176,http://127.0.0.1:5176",
).split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(pagos_router)
app.include_router(webhooks_router)


@app.get("/", tags=["Estado"])
def health_check():
    return {"status": "activo", "servicio": "pagos-pey"}