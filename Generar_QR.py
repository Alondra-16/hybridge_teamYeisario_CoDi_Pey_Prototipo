import base64
from io import BytesIO
import json
import os
from pathlib import Path
import secrets
from dotenv import load_dotenv
import qrcode
import requests


CARPETA_DIR = Path(__file__).resolve().parent
RUTA_COBROS = CARPETA_DIR / "cobros_qr.json"
RUTA_QR_PNG = CARPETA_DIR / "codi-qr.png"
URL_PEY_CODI_QR = "https://api.pey.mx/codi/qr"


def leer_cobros(ruta: Path = RUTA_COBROS) -> dict:
    if not ruta.exists():
        return {}
    contenido = ruta.read_text(encoding="utf-8-sig").strip()
    return json.loads(contenido) if contenido else {}


def guardar_cobros(ruta: Path, registros: dict) -> None:
    ruta.write_text(
        json.dumps(registros, indent=2, ensure_ascii=False),
        encoding="utf-8-sig",
    )


def generar_qr_base64(qr_string: str) -> str:
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(qr_string)
    qr.make(fit=True)
    imagen_qr = qr.make_image(fill_color="black", back_color="white")
    buffer = BytesIO()
    imagen_qr.save(buffer, format="PNG")
    b64 = base64.b64encode(buffer.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{b64}"


def guardar_imagen_qr(qr_string: str, ruta_salida: Path = RUTA_QR_PNG) -> Path:
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(qr_string)
    qr.make(fit=True)
    imagen_qr = qr.make_image(fill_color="black", back_color="white")
    imagen_qr.save(ruta_salida)
    return ruta_salida


def crear_cobro_codi(
    monto: float,
    concepto: str | None = None,
    api_key: str | None = None,
    pedido_id: int | str | None = None,
    expiracion: int = 360,
    generar_png: bool = True,
) -> dict:
    load_dotenv(dotenv_path=CARPETA_DIR / ".env")
    clave = (api_key or os.environ.get("PEY_API_KEY", "")).strip()
    if not clave:
        raise ValueError("No se encontró PEY_API_KEY en el entorno ni en el archivo .env")

    num_ref = f"{secrets.randbelow(10_000_000):07d}"
    concepto_final = concepto or f"Order #{num_ref}"

    payload = {
        "amount": monto,
        "concept": concepto_final,
        "expiration": expiracion,
        "numRef": num_ref,
    }
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Authorization": f"Bearer {clave}",
    }

    respuesta = requests.post(
        URL_PEY_CODI_QR,
        headers=headers,
        json=payload,
        timeout=15,
    )
    respuesta.raise_for_status()

    datos = respuesta.json()
    qr_string = datos.get("qrString")
    cobro_id = datos.get("id")

    if not qr_string or not cobro_id:
        raise ValueError(f"Respuesta incompleta de Pey: {datos}")

    cobro_id_str = str(cobro_id)
    metadata = {"pedido_id": pedido_id} if pedido_id is not None else {}

    registros = leer_cobros(RUTA_COBROS)
    registros[cobro_id_str] = {
        "numRef": num_ref,
        "amount": monto,
        "concept": concepto_final,
        "estado": "pendiente",
        "qrString": qr_string,
        "metadata": metadata,
    }
    guardar_cobros(RUTA_COBROS, registros)

    ruta_qr = guardar_imagen_qr(qr_string, RUTA_QR_PNG) if generar_png else None
    qr_base64 = generar_qr_base64(qr_string)

    return {
        "cobro_id": cobro_id_str,
        "numRef": num_ref,
        "amount": monto,
        "concept": concepto_final,
        "estado": "pendiente",
        "pedido_id": pedido_id,
        "qrString": qr_string,
        "qr_base64": qr_base64,
        "qr_image_path": str(ruta_qr) if ruta_qr else None,
    }


def registrar_cobro_externo(
    cobro_id: str,
    num_ref: str,
    monto: float,
    concepto: str,
    pedido_id: int | str | None = None,
    metodo: str = "CODI_QR",
) -> None:
    registros = leer_cobros(RUTA_COBROS)
    registros[str(cobro_id)] = {
        "numRef": num_ref,
        "amount": monto,
        "concept": concepto,
        "metodo": metodo,
        "estado": "pendiente",
        "metadata": {"pedido_id": pedido_id} if pedido_id is not None else {},
    }
    guardar_cobros(RUTA_COBROS, registros)