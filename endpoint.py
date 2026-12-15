from datetime import datetime, timezone
import hashlib
import hmac
import json
import os
from pathlib import Path
from dotenv import load_dotenv
import requests
from fastapi import APIRouter, BackgroundTasks, Body, Header, HTTPException, Request


# ---- RUTAS Y VARIABLES DE ENTORNO .ENV ------
CARPETA_DIR = Path(__file__).resolve().parent
load_dotenv(dotenv_path=CARPETA_DIR / ".env")

BACKEND_NOTIFY_URL = os.environ.get("BACKEND_NOTIFY_URL", "").strip()  # A dónde avisar cuando se confirme el pago
API_KEY_PAGOS = os.environ.get("API_KEY_PAGOS", "").strip()  # Token opcional para autorizar la llamada al backend.
RUTA_NOTIF_PENDIENTES = CARPETA_DIR / "notificaciones_pendientes.json"
WEBHOOK_SECRET = os.environ.get("PEY_WEBHOOK_SECRET", "").strip()  # Clave secreta para verificar que el webhook lo envió Pey
DATABASE_URL = os.environ.get("DATABASE_URL", "").strip()

RUTA_COBROS = CARPETA_DIR / "cobros_qr.json"
router = APIRouter(tags=["Webhooks"])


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
    if API_KEY_PAGOS:
        headers["X-API-Key"] = API_KEY_PAGOS

    for intento in range(2):
        try:
            resp = requests.post(
                BACKEND_NOTIFY_URL,
                json=payload,
                headers=headers,
                timeout=10,
            )
            resp.raise_for_status()
            print(f"[BACKEND NOTIFY] Confirmado en backend ({resp.status_code}): {resp.json()}")
            return
        except requests.RequestException as err:
            print(f"[BACKEND NOTIFY] Intento {intento + 1} fallido: {err}")

    guardar_notificacion_pendiente(payload)


def notificar_backend_fallo(pedido_id: int | str | None) -> None:
    if not BACKEND_NOTIFY_URL or pedido_id is None:
        return

    # Cambia "/confirmar" al final de BACKEND_NOTIFY_URL por "/fallido"
    url_fallido = BACKEND_NOTIFY_URL.rsplit("/", 1)[0] + "/fallido"
    headers = {"Content-Type": "application/json"}
    if API_KEY_PAGOS:
        headers["X-API-Key"] = API_KEY_PAGOS

    try:
        resp = requests.post(
            url_fallido,
            json={"pedido_id": pedido_id},
            headers=headers,
            timeout=10,
        )
        resp.raise_for_status()
        print(f"[BACKEND FALLIDO] Stock liberado para pedido {pedido_id}: {resp.json()}")
    except requests.RequestException as err:
        print(f"[BACKEND FALLIDO ERROR] No se pudo avisar fallo del pedido {pedido_id}: {err}")


def leer_cobros(ruta: Path) -> dict:
    # si cobros_qr.json no existe o está vacío, devuelve {} vacío.
    if not ruta.exists():
        return {}
    # si tiene contenido, lo convierte de JSON a diccionario de Python.
    contenido = ruta.read_text(encoding="utf-8-sig").strip()
    return json.loads(contenido) if contenido else {}


def guardar_cobros(ruta: Path, registros: dict) -> None:
    # Guarda los cambios con sangría (indent=2) y conserva caracteres en español.
    ruta.write_text(
        json.dumps(registros, indent=2, ensure_ascii=False),
        encoding="utf-8-sig",
    )


# toma el valor de x-pey-signature o webhook-signature y extrae el código final aunque venga con prefijos como v1
def extraer_firma_hmac(valor_header: str | None) -> str:
    if not valor_header:
        return ""
    limpio = valor_header.strip().removeprefix("sha256=")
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


async def ejecutar_accion_en_vivo(
    claves_pagadas: list[str],
    tx_id: str | None = None,
    pedido_id_webhook: int | str | None = None,
):
    registros = leer_cobros(RUTA_COBROS)
    cambio_en_disco = False

    for clave in claves_pagadas:
        llave_real = clave if clave in registros else next(
            (k for k, v in registros.items() if isinstance(v, dict) and str(v.get("cobro_id") or v.get("cobroId")) == str(clave)),
            None,
        )
        if llave_real:
            item = registros[llave_real]
            item["activado"] = True
            item["activado_en"] = datetime.now(timezone.utc).isoformat()
            if tx_id:
                item["transactionId"] = tx_id
            cambio_en_disco = True

            meta = item.get("metadata")
            meta_dict = meta if isinstance(meta, dict) else {}
            raw_pedido_id = (
                meta_dict.get("pedido_id")
                or meta_dict.get("orderId")
                or item.get("pedido_id")
                or item.get("orderId")
                or pedido_id_webhook
            )
            pedido_id_final = (
                int(raw_pedido_id)
                if raw_pedido_id is not None and str(raw_pedido_id).isdigit()
                else raw_pedido_id
            )

            payload_backend = {
                "pedido_id": pedido_id_final,
                "monto": item.get("amount") or item.get("monto"),
                "referencia": tx_id or item.get("numRef") or llave_real,
            }
            notificar_backend_pago(payload_backend)

            print(
                f"[ACCION EN VIVO] Cobro {llave_real} (numRef={item.get('numRef')}) "
                f"activado al instante."
            )

    if cambio_en_disco:
        guardar_cobros(RUTA_COBROS, registros)


@router.post("/webhooks/pey")
async def recibir_webhook_pey(
    request: Request,
    background_tasks: BackgroundTasks,
    payload: dict = Body(
        default={
            "event": "codi.qr.payment_received",
            "data": {
                "numRef": "1234567",
                "status": "PAID",
                "transactionId": "TX-DEMO-001",
            },
        }
    ),
    x_pey_signature: str | None = Header(default=None),
    webhook_signature: str | None = Header(default=None),
):
    # Lee el cuerpo crudo y rechaza cuerpos vacíos (400) o firmas inválidas mientras PEY_WEBHOOK_SECRET este activo.
    raw_body = await request.body()

    if not raw_body.strip():
        raise HTTPException(status_code=400, detail="Cuerpo de petición vacío")

    print("HEADERS PEY:", dict(request.headers))
    firma_header = (
        x_pey_signature
        or webhook_signature
        or request.headers.get("x-signature")
        or request.headers.get("signature")
    )
    if WEBHOOK_SECRET and firma_header and not firma_valida(raw_body, firma_header, WEBHOOK_SECRET):
        print("AVISO FIRMA:", firma_header)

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

    # Obtiene codiQrId o id, num_ref y transactionId
    cobro_id = data.get("codiQrId") or data.get("id")
    num_ref = data.get("numRef")
    tx_id = data.get("transactionId") or cobro_id
    registros = leer_cobros(RUTA_COBROS)

    estado = str(data.get("status", "")).upper()
    if estado in {"FAILED", "EXPIRED", "CANCELLED", "REJECTED"}:
        # Busca el pedido_id en la metadata del evento o en cobros_qr.json
        meta_evento = data.get("metadata") or {}
        raw_id = meta_evento.get("pedido_id") or meta_evento.get("orderId")
        if raw_id is None and cobro_id and str(cobro_id) in registros:
            raw_id = (registros[str(cobro_id)].get("metadata") or {}).get("pedido_id")

        pedido_id_fallo = int(raw_id) if raw_id is not None and str(raw_id).isdigit() else raw_id
        background_tasks.add_task(notificar_backend_fallo, pedido_id_fallo)
        return {"recibido": True, "actualizado": False, "motivo": f"Pago {estado}, fallo notificado"}

    if estado and estado not in {"PAID", "COMPLETED", "APPROVED", "PAGADO"}:
        return {"recibido": True, "actualizado": False, "motivo": f"Estado {estado} no pagado"}

    claves_actualizadas = marcar_cobro_pagado(
        registros,
        cobro_id=cobro_id,
        num_ref=num_ref,
    )
    # Guarda el JSON si hubo cambios y programa ejecutar_accion_en_vivo en segundo plano
    if claves_actualizadas:
        guardar_cobros(RUTA_COBROS, registros)
        meta_wh = data.get("metadata") if isinstance(data.get("metadata"), dict) else {}
        background_tasks.add_task(
            ejecutar_accion_en_vivo,
            claves_actualizadas,
            tx_id,
            meta_wh.get("pedido_id") or meta_wh.get("orderId"),
        )

    return {
        "recibido": True,
        "actualizado": bool(claves_actualizadas),
        "cobros_actualizados": claves_actualizadas,
    }
@router.post("/pagos/simular", tags=["Demo"])
async def simular_pago_codi(
    background_tasks: BackgroundTasks,
    num_ref: str | None = Body(default=None, embed=True),
    cobro_id: str | None = Body(default=None, embed=True),
):
    registros = leer_cobros(RUTA_COBROS)
    claves_actualizadas = marcar_cobro_pagado(
        registros,
        cobro_id=cobro_id,
        num_ref=num_ref,
    )
    if not claves_actualizadas:
        raise HTTPException(status_code=404, detail="Cobro no encontrado o ya pagado")

    guardar_cobros(RUTA_COBROS, registros)
    background_tasks.add_task(
        ejecutar_accion_en_vivo,
        claves_actualizadas,
        f"TX-DEMO-{num_ref or cobro_id}",
        None,
    )
    return {
        "recibido": True,
        "actualizado": True,
        "cobros_actualizados": claves_actualizadas,
    }