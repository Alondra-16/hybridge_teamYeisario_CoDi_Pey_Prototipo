from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pagos import router as pagos_router
from endpoint import router as webhooks_router

app = FastAPI(
    title="API de Pagos CoDi - Yeison",
    description="No se, chambea Alondra",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# pip install fastapi uvicorn httpx python-dotenv

#python -m uvicorn main:app --reload     <---- Para arrancar el servidor usando el entorno virtual