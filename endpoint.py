import hmac
import hashlib
import json
import os
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException, Request

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(dotenv_path=BASE_DIR / ".env")

WEBHOOK_SECRET = os.environ.get("PEY_WEBHOOK_SECRET", "").strip() #Clave exclusivamente entre el Pey y el servidor para verificar que las notificaciones entrantes
PEY_API_KEY = os.environ.get("PEY_API_KEY", "").strip() #llave de autenticación para hacer peticiones salientes hacia Pey.
PEY_BASE_URL = os.environ.get("PEY_BASE_URL", "https://api.pey.com.mx").strip() #URL base del API de Pey
BACKEND_URL = os.environ.get("BACKEND_URL", "http://localhost:8000").strip() #URL base de nuestro backend  

app = FastAPI()


def leer_cobros(ruta: Path) -> dict:
    if not ruta.exists():
        return {}
    contenido = ruta.read_text(encoding="utf-8").strip()
    return json.loads(contenido) if contenido else {}


def guardar_cobros(ruta: Path, registros: dict) -> None:
    ruta.write_text(
        json.dumps(registros, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )


def firma_valida(raw_body: bytes, firma_recibida: str | None, secreto: str) -> bool:
    if not firma_recibida:
        return False
    firma_limpia = firma_recibida.strip().removeprefix("sha256=")
    esperada = hmac.new(secreto.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(esperada.lower(), firma_limpia.lower())


def marcar_cobro_pagado(
    registros: dict,
    cobro_id: str | None = None,
    num_ref: str | None = None,
) -> bool:
    actualizado = False

    if cobro_id and str(cobro_id) in registros:
        registros[str(cobro_id)]["estado"] = "pagado"
        actualizado = True

    if num_ref:
        for item in registros.values():
            if str(item.get("numRef")) == str(num_ref):
                item["estado"] = "pagado"
                actualizado = True

    return actualizado

async def procesar_pago_confirmado(transaction_id: str, order_id: str | None):
    """Tarea en segundo plano: verifica con Pey y avisa al backend principal."""
    headers = {"Authorization": f"Bearer {PEY_API_KEY}"}
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        # 1. Verificación directa contra Pey 
        resp_pey = await client.get(f"{PEY_BASE_URL}/transaction/{transaction_id}", headers=headers)
        if resp_pey.status_code != 200:
            return
        
        tx_data = resp_pey.json()
        if tx_data.get("status") not in ("PAID", "COMPLETED", "SUCCESS"):
            return

        # 2. Notificar al backend de la app 
        referencia = order_id or tx_data.get("clientReferenceId")
        if referencia:
            await client.patch(
                f"{BACKEND_URL}/api/orders/{referencia}/confirm-payment",
                json={"transactionId": transaction_id, "status": "LISTO_PARA_RECOGER"}
            )

@app.post("/webhooks/pey")
async def recibir_webhook_pey(
    request: Request,
    x_pey_signature: str | None = Header(default=None),
):
    raw_body = await request.body()

    if WEBHOOK_SECRET and not firma_valida(raw_body, x_pey_signature, WEBHOOK_SECRET):
        raise HTTPException(status_code=401, detail="Firma de webhook inválida")

    if not raw_body.strip():
        raise HTTPException(status_code=400, detail="Cuerpo de petición vacío")

    evento = json.loads(raw_body.decode("utf-8"))
    print("Evento recibido:", evento)

    # Ajusta estas claves según la estructura exacta del payload que envíe Pey
    data = evento.get("data", evento)
    cobro_id = data.get("codiQrId") or data.get("id")
    num_ref = data.get("numRef")

    registros = leer_cobros(RUTA_COBROS)
    actualizado = marcar_cobro_pagado(registros, cobro_id=cobro_id, num_ref=num_ref)

    if actualizado:
        guardar_cobros(RUTA_COBROS, registros)

    return {"recibido": True, "actualizado": actualizado}