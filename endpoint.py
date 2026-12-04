from datetime import datetime, timezone
# calculan la firma criptográfica SHA-256 para comprobar que la petición realmente es de quien tiene el secreto:
import hmac
import hashlib
# leen/escriben el archivo JSON y consultan variables de entorno del sistema:
import json
import os
# maneja rutas de archivos de forma limpia en Windows (C:\...) y otros sistemas.
from pathlib import Path
# carga las variables de entorno definidas en tu archivo .env hacia el entorno de ejecución:
from dotenv import load_dotenv
# recibe notificaciones (webhooks) confirmando un pago:
# crea app web, lee encabezados HTTP (firma), devuelve errores HTTP (400)y accede al cuerpo crudo de la petición.
from fastapi import BackgroundTasks, FastAPI, Header, HTTPException, Request


# ----- LAS RUTAS Y SECRETO: -----
# obtiene la carpeta exacta donde vive este archivo .py y lee el archivo .env de la carpeta del proyecto
CARPETA_DIR = Path(__file__).resolve().parent
load_dotenv(dotenv_path=CARPETA_DIR / ".env")

# toma el secreto del webhook desde .env. (si aun no lo configuras se ponde vacio -> "")
WEBHOOK_SECRET = os.environ.get("PEY_WEBHOOK_SECRET", "").strip()
RUTA_COBROS = CARPETA_DIR / "cobros_qr.json"  # archivo donde guardas tus cobros.
app = FastAPI()

# ----- FUNCIONES AUXILIARES DE LECTURA, ESCRITURA Y FIRMA ------
def leer_cobros(ruta: Path) -> dict:
    if not ruta.exists():
        return {}    # Si cobros_qr.json no existe, devuelve {} sin tronar.
    contenido = ruta.read_text(encoding="utf-8").strip()
    return json.loads(contenido) if contenido else {}  #convierte el contenido (si hay) de JSON a dicc. Python.


def guardar_cobros(ruta: Path, registros: dict) -> None:
    # Convierte el diccionario 'registros' a JSON. Lo escribe en cobros_qr.json
    ruta.write_text(
        json.dumps(registros, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

def firma_valida(raw_body: bytes, firma_recibida: str | None, secreto: str) -> bool:
    if not secreto or not firma_recibida:  # Calcula el HMAC-SHA256 usando secreto (bytes)
        return False
    # raw_body -> los bytes exactos que llegaron en la petición, antes de pasar a JSON (hexadecimal)
    esperada = hmac.new(secreto.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(esperada, firma_recibida.strip()) #compara firmas y evita ataques de tiempo

# :dict (type hint) indica que esta variable debe ser un diccionario de Python.
# -> list[str] Es una anotación de retorno. Indica que la función devolverá una lista con str
def marcar_cobro_pagado(
    registros: dict,
    cobro_id: str | None = None,
    num_ref: str | None = None,
) -> list[str]:
    claves_actualizadas: list[str] = []
    ahora_iso = datetime.now(timezone.utc).isoformat()

# si viene cobro_id y str(cobro_id) existe como llave en registros
    if cobro_id and str(cobro_id) in registros:
        item = registros[str(cobro_id)]
        if item.get("estado") != "pagado":
            item["estado"] = "pagado"
            item["pagado_en"] = ahora_iso
            claves_actualizadas.append(str(cobro_id))

    if num_ref:
        for clave, item in registros.items():
            if str(item.get("numRef")) == str(num_ref) and item.get("estado") != "pagado":
                item["estado"] = "pagado"
                item["pagado_en"] = ahora_iso
                if clave not in claves_actualizadas:
                    claves_actualizadas.append(clave)

    return claves_actualizadas


async def ejecutar_accion_en_vivo(claves_cobro: list[str], tx_id: str | None = None) -> None:
    registros = leer_cobros(RUTA_COBROS)
    cambio_en_disco = False

    for clave in claves_cobro:
        if clave in registros:
            registros[clave]["activado"] = True
            registros[clave]["activado_en"] = datetime.now(timezone.utc).isoformat()
            if tx_id:
                registros[clave]["transactionId"] = tx_id
            cambio_en_disco = True
            print(
                f"[ACCION EN VIVO] Cobro {clave} (numRef={registros[clave].get('numRef')}) "
                f"activado al instante."
            )

    if cambio_en_disco:
        guardar_cobros(RUTA_COBROS, registros)
@app.post("/webhooks/pey")
async def recibir_webhook_pey(
        request: Request,
        background_tasks: BackgroundTasks,
        x_pey_signature: str | None = Header(default=None),
):
    raw_body = await request.body()

    if not raw_body.strip():
        raise HTTPException(status_code=400, detail="Cuerpo de petición vacío")

    # Solo exige firma si configuraste PEY_WEBHOOK_SECRET en .env, así no bloquea pruebas locales vacías
    if WEBHOOK_SECRET and not firma_valida(raw_body, x_pey_signature, WEBHOOK_SECRET):
        raise HTTPException(status_code=401, detail="Firma de webhook inválida")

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

    # Si viene un nombre de evento explícito y no es de pago, responde 200 sin alterar cobros
    if tipo_evento and tipo_evento not in eventos_validos:
        return {"recibido": True, "actualizado": False, "motivo": "Evento ignorado"}

    estado = str(data.get("status", "")).upper()
    if estado and estado not in {"PAID", "COMPLETED", "APPROVED", "PAGADO"}:
        return {"recibido": True, "actualizado": False, "motivo": f"Estado {estado} no pagado"}

    cobro_id = data.get("codiQrId") or data.get("id")
    num_ref = data.get("numRef")
    tx_id = data.get("transactionId") or cobro_id

    registros = leer_cobros(RUTA_COBROS)
    claves_actualizadas = marcar_cobro_pagado(
        registros,
        cobro_id=cobro_id,
        num_ref=num_ref,
    )

    if claves_actualizadas:
        guardar_cobros(RUTA_COBROS, registros)
        background_tasks.add_task(ejecutar_accion_en_vivo, claves_actualizadas, str(tx_id) if tx_id else None)

    return {
        "recibido": True,
        "actualizado": bool(claves_actualizadas),
        "cobros_actualizados": claves_actualizadas,
    }