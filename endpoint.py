import hashlib
import hmac
import json
import os
from pathlib import Path
import httpx
from dotenv import load_dotenv
from fastapi import APIRouter, BackgroundTasks, Header, HTTPException, Request

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(dotenv_path=BASE_DIR / ".env")

# Configuracion
WEBHOOK_SECRET = os.environ.get("PEY_WEBHOOK_SECRET", "").strip()
PEY_API_KEY = os.environ.get("PEY_API_KEY", "").strip()
PEY_BASE_URL = os.environ.get("PEY_BASE_URL", "https://api.pey.mx").strip()
BACKEND_URL = os.environ.get("BACKEND_URL", "http://localhost:8000").strip()
API_KEY_PAGOS = os.environ.get("API_KEY_PAGOS", "").strip()

router = APIRouter(tags=["Webhooks"])

# Validar firma
def firma_valida(raw_body: bytes, firma_recibida: str | None, secreto: str) -> bool:
    if not firma_recibida:
        return False
    firma_limpia = firma_recibida.strip().removeprefix("sha256=")
    esperada = hmac.new(secreto.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(esperada.lower(), firma_limpia.lower())


async def procesar_pago_confirmado(transaction_id: str, order_id: str | None, monto_evento: float | None):
    """Verifica el pago con Pey y lo confirma en el backend principal (ConfirmarPagoIn)."""
    headers_pey = {"Authorization": f"Bearer {PEY_API_KEY}"}

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp_pey = await client.get(f"{PEY_BASE_URL}/transaction/{transaction_id}", headers=headers_pey)
            if resp_pey.status_code != 200:
                print("Error consultando Pey:", resp_pey.status_code, resp_pey.text)
                return

            tx_data = resp_pey.json()
            if str(tx_data.get("status", "")).upper() not in ("PAID", "COMPLETED", "SUCCESS", "APPROVED"):
                return

            referencia_pedido = order_id or tx_data.get("clientReferenceId")
            monto_pagado = tx_data.get("amount") or monto_evento

            if not referencia_pedido or monto_pagado is None:
                return

            resp_back = await client.post(
                f"{BACKEND_URL}/api/pagos/confirmar",
                headers={"X-API-Key": API_KEY_PAGOS},
                json={
                    "pedido_id": int(referencia_pedido),
                    "referencia": str(transaction_id),
                    "monto": float(monto_pagado),
                },
            )
            resp_back.raise_for_status()
    except Exception as e:
        print("Error confirmando pago en backend:", e)

async def procesar_pago_fallido(order_id: str | None):
    """Notifica al backend principal si el pago fue rechazado o expiró (PagoFallidoIn)."""
    if not order_id:
        return

    async with httpx.AsyncClient(timeout=10.0) as client:
        await client.post(
            f"{BACKEND_URL}/api/pagos/fallido",
            headers={"X-API-Key": API_KEY_PAGOS},
            json={"pedido_id": int(order_id)},
        ) 

# El endpoint

@router.post("/webhook")

async def recibir_webhook_pey(
    request: Request,
    background_tasks: BackgroundTasks,
    x_pey_signature: str | None = Header(default=None),
):
    if not WEBHOOK_SECRET:
        raise HTTPException(status_code=500, detail="Falta configurar PEY_WEBHOOK_SECRET")

    raw_body = await request.body()

    if not firma_valida(raw_body, x_pey_signature, WEBHOOK_SECRET):
        raise HTTPException(status_code=401, detail="Firma inválida")

    try:
        evento = json.loads(raw_body.decode("utf-8"))
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="JSON malformado")

    tipo_evento = evento.get("event") or evento.get("type")
    eventos_validos = {
        "payment_link.status_updated",
        "codi.qr.payment_received",
        "codi.pn.payment_received",
    }

    if tipo_evento not in eventos_validos:
        return {"recibido": True, "procesado": False, "motivo": "Evento ignorado"}

    data = evento.get("data", evento)
    estado = str(data.get("status", "")).upper()
    tx_id = data.get("transactionId") or data.get("codiQrId") or data.get("id")
    order_id = data.get("clientReferenceId") or data.get("orderId") or data.get("metadata", {}).get("orderId")
    monto_evento = data.get("amount")

    if estado in ("PAID", "COMPLETED", "APPROVED", "") and tx_id:
        background_tasks.add_task(procesar_pago_confirmado, str(tx_id), order_id, monto_evento)
    elif estado in ("FAILED", "EXPIRED", "CANCELLED", "REJECTED") and order_id:
        background_tasks.add_task(procesar_pago_fallido, order_id)

    return {"recibido": True, "procesado": True}