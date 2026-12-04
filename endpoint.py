from datetime import datetime, timezone
import hashlib
import hmac
import json
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import BackgroundTasks, FastAPI, Header, HTTPException, Request
from pydantic import BaseModel, Field
import requests

from Generar_QR import crear_cobro_codi

# ---- RUTAS Y VARIABLES DE ENTORNO .ENV ------
CARPETA_DIR = Path(__file__).resolve().parent
load_dotenv(dotenv_path=CARPETA_DIR / ".env")

BACKEND_NOTIFY_URL = os.environ.get("BACKEND_NOTIFY_URL", "").strip()  # A dónde avisar cuando se confirme el pago
BACKEND_NOTIFY_TOKEN = os.environ.get("BACKEND_NOTIFY_TOKEN", "").strip()  # Token opcional para autorizar la llamada al backend.
RUTA_NOTIF_PENDIENTES = CARPETA_DIR / "notificaciones_pendientes.json"
WEBHOOK_SECRET = os.environ.get("PEY_WEBHOOK_SECRET", "").strip() # Clave secreta para verificar que el webhook lo envió Pey

RUTA_COBROS = CARPETA_DIR / "cobros_qr.json"

def guardar_notificacion_pendiente(payload: dict) -> None:
    pendientes = leer_cobros(RUTA_NOTIF_PENDIENTES)
    clave = str(payload.get("cobro_id") or payload.get("numRef") or datetime.now(timezone.utc).timestamp())
    pendientes[clave] = {
        "payload": payload,
        "guardado_en": datetime.now(timezone.utc).isoformat(),
    }
    guardar_cobros(RUTA_NOTIF_PENDIENTES, pendientes)


def notificar_backend_pago(payload: dict) -> None:
    if not BACKEND_NOTIFY_URL:
        print("[BACKEND NOTIFY] BACKEND_NOTIFY_URL no configurada; se guarda como pendiente.")
        guardar_notificacion_pendiente(payload)
        return

    headers = {"Content-Type": "application/json"}
    if BACKEND_NOTIFY_TOKEN:
        headers["Authorization"] = f"Bearer {BACKEND_NOTIFY_TOKEN}"

    for intento in range(2):
        try:
            resp = requests.post(
                BACKEND_NOTIFY_URL,
                json=payload,
                headers=headers,
                timeout=10,
            )
            resp.raise_for_status()
            print(f"[BACKEND NOTIFY] Notificado correctamente ({resp.status_code}): {payload}")
            return
        except requests.RequestException as err:
            print(f"[BACKEND NOTIFY] Intento {intento + 1} fallido: {err}")

    guardar_notificacion_pendiente(payload)
app = FastAPI()
class SolicitudCobroCoDi(BaseModel):
    # Validar los datos que llegan al crear un cobro CoDi
    amount: float = Field(..., gt=0, description="Monto del cobro CoDi")
    concept: str | None = Field(default=None, description="Concepto o folio del pedido")
    pedido_id: str | None = Field(default=None, description="ID del pedido en el backend")
    expiration: int = Field(default=360, gt=0, description="Vigencia en segundos")
    generar_png: bool = Field(default=False, description="Guardar codi-qr.png en disco")

def leer_cobros(ruta: Path) -> dict:
    # si cobros_qr.json no existe o está vacío, devuelve {} vacío.
    if not ruta.exists():
        return {}
    # si tiene contenido, lo convierte de JSON a diccionario de Python.
    contenido = ruta.read_text(encoding="utf-8").strip()
    return json.loads(contenido) if contenido else {}


def guardar_cobros(ruta: Path, registros: dict) -> None:
    # Guarda los cambios con sangría (indent=2) y conserva caracteres en español.
    ruta.write_text(
        json.dumps(registros, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

#toma el valor de x-pey-signature o webhook-signature y extrae el código final aunque venga con prefijos como v1
def extraer_firma_hmac(valor_header: str | None) -> str | None:
    if not valor_header:
        return None
    limpio = valor_header.strip()
    # Si viene como "v1=abc123..." o "t=...,v1=abc123...", toma el último segmento tras '='
    if "=" in limpio:
        candidato = limpio.split(",")[-1].split("=")[-1].strip()
        return candidato or None
    return limpio

def firma_valida(raw_body: bytes, firma_recibida: str | None, secreto: str) -> bool:
    firma_limpia = extraer_firma_hmac(firma_recibida)
    if not secreto or not firma_limpia:
        return False
    # calcula el hash HMAC-SHA256 del cuerpo crudo (raw_body) usando PEY_WEBHOOK_SECRET
    esperada = hmac.new(secreto.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    # lo compara con hmac.compare_digest para evitar ataques de temporización.
    return hmac.compare_digest(esperada, firma_limpia)


def marcar_cobro_pagado(
    registros: dict,
    cobro_id: str | None = None,
    num_ref: str | None = None,
) -> list[str]:
    # Revisa si el cobro existe en 'registros' por su clave (cobro_id) o su referencia (num_ref - 7 dígitos).
    claves_actualizadas: list[str] = []
    ahora_iso = datetime.now(timezone.utc).isoformat()

    if cobro_id and str(cobro_id) in registros:
        item = registros[str(cobro_id)]
        # Solo cambia el estado a "pagado" y guarda "pagado_en" si aún no está pagado.
        if item.get("estado") != "pagado":
            item["estado"] = "pagado"
            item["pagado_en"] = ahora_iso
            claves_actualizadas.append(str(cobro_id))

    if num_ref:
        for clave, item in registros.items():
            # Si ya estaba pagado, no cumple la condición y no se agrega a claves_actualizadas.
            if str(item.get("numRef")) == str(num_ref) and item.get("estado") != "pagado":
                item["estado"] = "pagado"
                item["pagado_en"] = ahora_iso
                if clave not in claves_actualizadas:
                    claves_actualizadas.append(clave)

    return claves_actualizadas


async def ejecutar_accion_en_vivo(claves_cobro: list[str], tx_id: str | None = None) -> None:
    registros = leer_cobros(RUTA_COBROS)
    cambio_en_disco = False

    # Lee cobros_qr.json y por cada cobro confirmado pone "activado": True, "activado_en" y "transactionId" (si viene).
    for clave in claves_cobro:
        if clave in registros:
            item = registros[clave]
            item["activado"] = True
            item["activado_en"] = datetime.now(timezone.utc).isoformat()
            if tx_id:
                item["transactionId"] = tx_id
            cambio_en_disco = True

            # Toma pedido_id desde metadata y llama a notificar_backend_pago con las claves antes de guardarlo en disco
            pedido_id = (item.get("metadata") or {}).get("pedido_id")
            payload_backend = {
                "pedido_id": pedido_id,
                "cobro_id": clave,
                "numRef": item.get("numRef"),
                "transactionId": tx_id,
                "amount": item.get("amount"),
                "estado": item.get("estado"),
            }
            notificar_backend_pago(payload_backend)

            print(
                f"[ACCION EN VIVO] Cobro {clave} (numRef={item.get('numRef')}) "
                f"activado al instante."
            )

    if cambio_en_disco:
        guardar_cobros(RUTA_COBROS, registros)

#Llama a crear_cobro_codi (Generar_QR.py) con datos validados y devuelve 201
@app.post("/pagos/codi/crear", status_code=201)
def endpoint_crear_cobro_codi(datos: SolicitudCobroCoDi):
    # Si hay error de validación (ValueError), error HTTP de Pey o fallo de red, lo traduce a un HTTPException limpio.
    try:
        return crear_cobro_codi(
            monto=datos.amount,
            concepto=datos.concept,
            pedido_id=datos.pedido_id,
            expiracion=datos.expiration,
            generar_png=datos.generar_png,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except requests.exceptions.HTTPError as exc:
        status_code = exc.response.status_code if exc.response is not None else 502
        detalle = exc.response.text if exc.response is not None else str(exc)
        raise HTTPException(status_code=status_code, detail=f"Error de Pey API: {detalle}")
    except requests.exceptions.RequestException as exc:
        raise HTTPException(status_code=502, detail=f"Fallo de conexión con Pey API: {exc}")


@app.post("/webhooks/pey")
async def recibir_webhook_pey(
    request: Request,
    background_tasks: BackgroundTasks,
    x_pey_signature: str | None = Header(default=None),
    webhook_signature: str | None = Header(default=None),
):
    #Lee el cuerpo crudo y rechaza cuerpos vacíos (400) o firmas inválidas (401) mientras PEY_WEBHOOK_SECRET este activo.
    raw_body = await request.body()

    if not raw_body.strip():
        raise HTTPException(status_code=400, detail="Cuerpo de petición vacío")

    firma_header = x_pey_signature or webhook_signature
    if WEBHOOK_SECRET and not firma_valida(raw_body, firma_header, WEBHOOK_SECRET):
        raise HTTPException(status_code=401, detail="Firma de webhook inválida")
    # Devuelve 400 si el cuerpo no es JSON válido
    try:
        evento = json.loads(raw_body.decode("utf-8"))
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="JSON malformado")

    print("Evento recibido:", evento)

    data = evento.get("data", evento)
    tipo_evento = evento.get("event") or evento.get("type")
    eventos_validos = {
        "payment_link.status_updated",
        "codi.qr.payment_received",
        "codi.pn.payment_received",
    }

    if tipo_evento and tipo_evento not in eventos_validos:
        return {"recibido": True, "actualizado": False, "motivo": "Evento ignorado"}

    estado = str(data.get("status", "")).upper()
    if estado and estado not in {"PAID", "COMPLETED", "APPROVED", "PAGADO"}:
        return {"recibido": True, "actualizado": False, "motivo": f"Estado {estado} no pagado"}

    # Obtiene codiQrId o id, num_ref y transactionId
    cobro_id = data.get("codiQrId") or data.get("id")
    num_ref = data.get("numRef")
    tx_id = data.get("transactionId") or cobro_id
    registros = leer_cobros(RUTA_COBROS)
    claves_actualizadas = marcar_cobro_pagado(
        registros,
        cobro_id=cobro_id,
        num_ref=num_ref,
    )
    # Guarda el JSON si hubo cambios y programa ejecutar_accion_en_vivo en segundo plano
    if claves_actualizadas:
        guardar_cobros(RUTA_COBROS, registros)
        background_tasks.add_task(
            ejecutar_accion_en_vivo,
            claves_actualizadas,
            str(tx_id) if tx_id else None,
        )

    return{
        "recibido": True,
        "actualizado": bool(claves_actualizadas),
        "cobros_actualizados": claves_actualizadas,
    }