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
BACKEND_URL = os.environ.get("BACKEND_URL", "http://localhost:8000").strip()
API_KEY_PAGOS = os.environ.get("API_KEY_PAGOS", "").strip()

router = APIRouter(prefix="/pagos", tags=["Pagos Pey"])

# Modelos de entrada (Validación con Pydantic)


class SolicitudCobroBase(BaseModel):
    order_id: int = Field(..., gt=0, description="ID numérico del pedido en PostgreSQL")
    concepto: str = Field(..., max_length=40, description="Concepto visible para el usuario")


class SolicitudCobroPush(SolicitudCobroBase):
    telefono: str = Field(..., pattern=r"^\d{10}$", description="Celular a 10 dígitos en CoDi")


class SolicitudLinkPago(SolicitudCobroBase):
    vigencia_minutos: int = Field(default=10, gt=0, le=10, description="Tiempo de vida del link en minutos")

async def obtener_pedido_backend(order_id: int) -> dict:
    """Consulta el total real y estado del pedido en el backend principal."""
    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            resp = await client.get(
                f"{BACKEND_URL}/api/pagos/pedido/{order_id}",
                headers={"X-API-Key": API_KEY_PAGOS},
            )
        except httpx.RequestError:
            raise HTTPException(status_code=502, detail="No se pudo conectar con el backend principal")

        if resp.status_code != 200:
            raise HTTPException(status_code=resp.status_code, detail=resp.text)

        pedido = resp.json()
        if pedido.get("estado") != "pendiente_pago":
            raise HTTPException(status_code=409, detail=f"El pedido está en estado '{pedido.get('estado')}'")
        return pedido

async def registrar_referencia_backend(order_id: int, cobro_id: str):
    """Guarda el ID de cobro de Pey en la tabla pedidos."""
    if not cobro_id:
        return
    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            resp = await client.post(
                f"{BACKEND_URL}/api/pagos/referencia",
                headers={"X-API-Key": API_KEY_PAGOS},
                json={"pedido_id": order_id, "referencia": str(cobro_id)},
            )
            resp.raise_for_status()
        except Exception as e:
            print(f"No se pudo guardar referencia para pedido {order_id}: {e}")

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
    pedido = await obtener_pedido_backend(datos.order_id)
    monto_real = float(pedido["total"])
    num_ref = f"{secrets.randbelow(10_000_000):07d}"

    data_pey = await enviar_peticion_pey(
        "/codi/qr",
        {
            "amount": monto_real,
            "concept": datos.concepto,
            "expiration": 360,
            "numRef": num_ref,
            "metadata": {"orderId": str(datos.order_id)},
        },
    )

    cobro_id = data_pey.get("id")
    await registrar_referencia_backend(datos.order_id, cobro_id)

    return {
        "metodo": "CODI_QR",
        "cobroId": cobro_id,
        "numRef": num_ref,
        "monto": monto_real,
        "qrString": data_pey.get("qrString"),
        "orderId": datos.order_id,
    }

@router.post("/codi/push")
async def crear_cobro_push(datos: SolicitudCobroPush):
    pedido = await obtener_pedido_backend(datos.order_id)
    monto_real = float(pedido["total"])
    num_ref = f"{secrets.randbelow(10_000_000):07d}"

    data_pey = await enviar_peticion_pey(
        "/codi/pn",
        {
            "amount": monto_real,
            "concept": datos.concepto,
            "phoneNumber": datos.telefono,
            "expiration": 360,
            "numRef": num_ref,
            "metadata": {"orderId": str(datos.order_id)},
        },
    )

    cobro_id = data_pey.get("id")
    await registrar_referencia_backend(datos.order_id, cobro_id)

    return {
        "metodo": "CODI_PUSH",
        "cobroId": cobro_id,
        "numRef": num_ref,
        "monto": monto_real,
        "estado": data_pey.get("status", "ENVIADO"),
        "orderId": datos.order_id,
    }

# Link de Pago


@router.post("/link")
async def crear_link_pago(datos: SolicitudLinkPago):
    pedido = await obtener_pedido_backend(datos.order_id)
    monto_real = float(pedido["total"])
    num_ref = f"{secrets.randbelow(10_000_000):07d}"

    data_pey = await enviar_peticion_pey(
        "/payment-link",
        {
            "amount": monto_real,
            "concept": datos.concepto,
            "expiration": datos.vigencia_minutos * 60,
            "numRef": num_ref,
            "clientReferenceId": str(datos.order_id),
            "metadata": {"orderId": str(datos.order_id)},
        },
    )

    cobro_id = data_pey.get("id")
    await registrar_referencia_backend(datos.order_id, cobro_id)

    return {
        "metodo": "PAYMENT_LINK",
        "cobroId": cobro_id,
        "numRef": num_ref,
        "monto": monto_real,
        "urlPago": data_pey.get("url") or data_pey.get("paymentUrl") or data_pey.get("link"),
        "orderId": datos.order_id,
    }