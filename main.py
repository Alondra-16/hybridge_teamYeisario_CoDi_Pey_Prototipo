from fastapi import FastAPI
from pagos import router as pagos_router
from endpoint import router as webhooks_router
from establecimientos import router as establecimientos_router

app = FastAPI(
    title="API de Pagos CoDi - Yeison",
    description="No se pero hay que ponerle algo",
    version="1.0.0",
)

# Conecta las rutas de cobros 
app.include_router(pagos_router)

# Conecta la ruta del webhook (endpoint jaja)
app.include_router(webhooks_router)

app.include_router(establecimientos_router)

@app.get("/", tags=["Estado"])
def health_check():
    return {"status": "activo", "servicio": "pagos-pey"}


# pip install fastapi uvicorn httpx python-dotenv

#python -m uvicorn main:app --reload     <---- Para arrancar el servidor usando el entorno virtual