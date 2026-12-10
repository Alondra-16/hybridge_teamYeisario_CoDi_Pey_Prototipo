import httpx #Envía peticiones HTTP de forma asíncrona a APIs externas.
from fastapi import APIRouter, HTTPException # Importa herramientas para crear rutas y manejar errores en una API FastAPI.
from pydantic import BaseModel, Field # Importa herramientas para crear modelos de datos y campos en una API FastAPI.
from Generar_QR import *

#Ubica la carpeta donde se encuentra este archivo y carga las variables definidas en el archivo .env
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(dotenv_path=BASE_DIR / ".env")

PEY_API_KEY = os.environ.get("PEY_API_KEY", "").strip()
PEY_BASE_URL = os.environ.get("PEY_BASE_URL", "https://api.pey.mx").strip()

router = APIRouter(prefix="/pagos", tags=["Pagos Pey"])

#Modelos de entrada (Validación con Pydantic)
# Acepta int, str, None (como en la DB) en order_id y pedido_id, mantiene numRef de 7 dígitos intacto para Pey
class SolicitudCobroBase(BaseModel):
    order_id: int | str | None = Field(default=None, description="ID del pedido en el backend")
    pedido_id: int | str | None = Field(default=None, description="Alias compatible para pedido_id")
    monto: float = Field(..., gt=0, description="Monto a cobrar en MXN")
    concepto: str = Field(..., max_length=40, description="Concepto visible para el usuario")

    def obtener_pedido_id(self) -> int | str | None:
        val = self.pedido_id if self.pedido_id is not None else self.order_id
        if val is None:
            return None
        return int(val) if str(val).isdigit() else str(val)


class SolicitudCobroPush(SolicitudCobroBase):
    telefono: str = Field(
        ...,
        pattern=r"^\d{10}$",
        description="Número celular a 10 dígitos registrado en CoDi",
    )

class SolicitudLinkPago(SolicitudCobroBase):
    vigencia_minutos: int = Field(default=60, gt=0, description="Vigencia del link en minutos")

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

#CoDi QR

@router.post("/codi/qr", status_code=201)
async def crear_cobro_qr(datos: SolicitudCobroBase):
    id_pedido = datos.obtener_pedido_id()
    resultado = crear_cobro_codi(
        monto=datos.monto,
        concepto=datos.concepto,
        pedido_id=id_pedido,
        expiracion=360,
        generar_png=False,
    )
    return {
        "metodo": "CODI_QR",
        "cobroId": resultado["cobro_id"],
        "numRef": resultado["numRef"],
        "qrString": resultado["qrString"],
        "pedido_id": id_pedido,
        "orderId": id_pedido,
    }

@router.post("/codi/push", status_code=201)
async def crear_cobro_push(datos: SolicitudCobroPush):
    id_pedido = datos.obtener_pedido_id()
    num_ref = f"{secrets.randbelow(10_000_000):07d}"
    payload = {
        "amount": datos.monto,
        "concept": datos.concepto,
        "phoneNumber": datos.telefono,
        "expiration": 360,
        "numRef": num_ref,
        "metadata": {"orderId": id_pedido, "pedido_id": id_pedido} if id_pedido is not None else{},
    }

    data_pey = await enviar_peticion_pey("/codi/pn", payload)
    cobro_id = str(data_pey.get("id"))
    registrar_cobro_externo(cobro_id, num_ref, datos.monto, datos.concepto, id_pedido, "CODI_PUSH")

    return {
        "metodo": "CODI_PUSH",
        "cobroId": cobro_id,
        "numRef": num_ref,
        "estado": data_pey.get("status", "ENVIADO"),
        "pedido_id": id_pedido,
        "orderId": id_pedido,
    }

#Link de Pago

@router.post("/link", status_code=201)
async def crear_link_pago(datos: SolicitudLinkPago):
    id_pedido = datos.obtener_pedido_id()
    num_ref = f"{secrets.randbelow(10_000_000):07d}"
    payload = {
        "amount": datos.monto,
        "concept": datos.concepto,
        "expiration": datos.vigencia_minutos * 60,
        "numRef": num_ref,
        "clientReferenceId": id_pedido,
        "metadata": {"orderId": id_pedido, "pedido_id": id_pedido} if id_pedido else {},
    }

    data_pey = await enviar_peticion_pey("/payment-link", payload)
    cobro_id = str(data_pey.get("id"))
    registrar_cobro_externo(cobro_id, num_ref, datos.monto, datos.concepto, id_pedido, "PAYMENT_LINK")

    return {
        "metodo": "PAYMENT_LINK",
        "cobroId": cobro_id,
        "numRef": num_ref,
        "urlPago": data_pey.get("url") or data_pey.get("paymentUrl") or data_pey.get("link"),
        "pedido_id": id_pedido,
        "orderId": id_pedido,
    }
