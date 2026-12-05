import os  # Lee variables de entorno del sistema operativo.
import secrets  # Genera números aleatorios seguros para las referencias de pago.
from pathlib import Path  # Maneja rutas de archivos y carpetas de forma limpia entre sistemas operativos.
from dotenv import load_dotenv  # Carga variables desde un archivo .env hacia el entorno del programa.
import json  # Who is Json?? AJAJAJJA
import httpx  # Envía peticiones HTTP de forma asíncrona a APIs externas.
from fastapi import APIRouter, HTTPException  # Importa herramientas para crear rutas y manejar errores en una API FastAPI.
from pydantic import BaseModel, Field  # Importa herramientas para crear modelos de datos y campos en una API FastAPI.

# Ubica la carpeta donde se encuentra este archivo y carga las variables definidas en el archivo
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(dotenv_path=BASE_DIR / ".env")

PEY_API_KEY = os.environ.get("PEY_API_KEY", "").strip()
PEY_BASE_URL = os.environ.get("PEY_BASE_URL", "https://api.pey.mx").strip()

router = APIRouter(prefix="/pagos", tags=["Pagos Pey"])

# Modelos de entrada (Validación con Pydantic)


class SolicitudCobroBase(BaseModel):
    order_id: str = Field(..., description="ID único del pedido en la base de datos")
    monto: float = Field(..., gt=0, description="Monto a cobrar en MXN")
    concepto: str = Field(..., max_length=40, description="Concepto visible para el usuario")


class SolicitudCobroPush(SolicitudCobroBase):
    telefono: str = Field(
        ...,
        pattern=r"^\d{10}$",
        description="Número celular a 10 dígitos del comprador registrado en CoDi"
    )


class SolicitudLinkPago(SolicitudCobroBase):
    vigencia_minutos: int = Field(default=60, gt=0, description="Tiempo de vida del link en minutos")


async def enviar_peticion_pey(endpoint: str, payload: dict) -> dict:
    if not PEY_API_KEY:
        raise HTTPException(status_code=500, detail="Falta configurar PEY_API_KEY")

    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Authorization": f"Bearer {PEY_API_KEY}",
    }

    async with httpx.AsyncClient(timeout=15.0) as client:
        try:
            resp = await client.post(f"{PEY_BASE_URL}{endpoint}", headers=headers, json=payload)
            resp.raise_for_status()
            return resp.json()
        except httpx.HTTPStatusError as err:
            raise HTTPException(status_code=err.response.status_code, detail=err.response.text)
        except httpx.RequestError:
            raise HTTPException(status_code=502, detail="Error de conexión con la API de Pey")


# CoDi QR


@router.post("/codi/qr")
async def crear_cobro_qr(datos: SolicitudCobroBase):
    num_ref = f"{secrets.randbelow(10_000_000):07d}"
    payload = {
        "amount": datos.monto,
        "concept": datos.concepto,
        "expiration": 360,
        "numRef": num_ref,
        "metadata": {"orderId": datos.order_id},
    }

    data_pey = await enviar_peticion_pey("/codi/qr", payload)

    return {
        "metodo": "CODI_QR",
        "cobroId": data_pey.get("id"),
        "numRef": num_ref,
        "qrString": data_pey.get("qrString"),
        "orderId": datos.order_id,
    }


@router.post("/codi/push")
async def crear_cobro_push(datos: SolicitudCobroPush):
    num_ref = f"{secrets.randbelow(10_000_000):07d}"
    payload = {
        "amount": datos.monto,
        "concept": datos.concepto,
        "phoneNumber": datos.telefono,
        "expiration": 360,
        "numRef": num_ref,
        "metadata": {"orderId": datos.order_id},
    }

    data_pey = await enviar_peticion_pey("/codi/pn", payload)

    return {
        "metodo": "CODI_PUSH",
        "cobroId": data_pey.get("id"),
        "numRef": num_ref,
        "estado": data_pey.get("status", "ENVIADO"),
        "orderId": datos.order_id,
    }


# Link de Pago


@router.post("/link")
async def crear_link_pago(datos: SolicitudLinkPago):
    num_ref = f"{secrets.randbelow(10_000_000):07d}"
    payload = {
        "amount": datos.monto,
        "concept": datos.concepto,
        "expiration": datos.vigencia_minutos * 60,
        "numRef": num_ref,
        "clientReferenceId": datos.order_id,
        "metadata": {"orderId": datos.order_id},
    }

    data_pey = await enviar_peticion_pey("/payment-link", payload)

    return {
        "metodo": "PAYMENT_LINK",
        "cobroId": data_pey.get("id"),
        "numRef": num_ref,
        "urlPago": data_pey.get("url") or data_pey.get("paymentUrl") or data_pey.get("link"),
        "orderId": datos.order_id,
    }