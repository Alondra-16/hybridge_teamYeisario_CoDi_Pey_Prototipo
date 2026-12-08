from fastapi import FastAPI
from endpoint import router as webhooks_router
from pagos import router as pagos_router

app = FastAPI(
    title="API de Pagos CoDi - Hackatón",
    description="Generación de cobros CoDi (QR, Push, Link) y recepción de webhooks Pey",
    version="1.0.0",
)

app.include_router(pagos_router)
app.include_router(webhooks_router)


@app.get("/", tags=["Estado"])
def health_check():
    return {"status": "activo", "servicio": "pagos-pey"}