import hashlib
import hmac
import json
import os
import secrets
from pathlib import Path
import httpx
from dotenv import load_dotenv
from fastapi import APIRouter, BackgroundTasks, Header, HTTPException, Request
from database import get_db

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


async def procesar_pago_confirmado(transaction_id: str, order_id: str | None):
    """Tarea en segundo plano: verifica con Pey y actualiza PostgreSQL."""
    headers = {"Authorization": f"Bearer {PEY_API_KEY}"}

    async with httpx.AsyncClient(timeout=10.0) as client:
        # 1. Verificación contra Pey
        resp_pey = await client.get(f"{PEY_BASE_URL}/transaction/{transaction_id}", headers=headers)
        if resp_pey.status_code != 200:
            return

        tx_data = resp_pey.json()
        if tx_data.get("status") not in ("PAID", "COMPLETED", "SUCCESS"):
            return

        # 2. Actualizar PostgreSQL 
        referencia = order_id or tx_data.get("clientReferenceId")
        if not referencia:
            return

        try:
            pedido_id = int(referencia)
        except ValueError:
            return

        codigo_pin = secrets.token_hex(3).upper()

        conn = await get_db()
        try:
            async with conn.transaction():
                actualizado = await conn.fetchrow(
                    """
                    UPDATE pedidos
                    SET estado = 'pagado',
                        referencia_pago = $1,
                        pagado_en = now(),
                        codigo_recoleccion = $2
                    WHERE id = $3 AND estado = 'pendiente_pago'
                    RETURNING id;
                    """,
                    str(transaction_id),
                    codigo_pin,
                    pedido_id,
                )

                if actualizado:
                    await conn.execute(
                        """
                        UPDATE productos p
                        SET stock = p.stock - pi.cantidad
                        FROM pedido_items pi
                        WHERE pi.pedido_id = $1
                          AND pi.producto_id = p.id;
                        """,
                        pedido_id,
                    )
        finally:
            await conn.close()

# El endpoint
@router.post("/webhooks/pey")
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

    if estado in ("PAID", "COMPLETED", "APPROVED", ""):
        tx_id = data.get("transactionId") or data.get("codiQrId") or data.get("id")
        order_id = data.get("clientReferenceId") or data.get("orderId") or data.get("metadata", {}).get("orderId")

        if tx_id:
            background_tasks.add_task(procesar_pago_confirmado, str(tx_id), order_id)

    return {"recibido": True, "procesado": True}