import json
import os
from pathlib import Path
import secrets
from dotenv import load_dotenv
import qrcode
import requests


# Rutas base del proyecto y endpoint de Pey para generar el QR de CoDi
CARPETA_DIR = Path(__file__).resolve().parent
RUTA_COBROS = CARPETA_DIR / "cobros_qr.json"
RUTA_QR_PNG = CARPETA_DIR / "codi-qr.png"
URL_PEY_CODI_QR = "https://api.pey.mx/codi/qr"


def leer_cobros(ruta: Path = RUTA_COBROS) -> dict:
    # Si todavía no existe el JSON o está vacío, regreso un diccionario vacío
    if not ruta.exists():
        return {}
    contenido = ruta.read_text(encoding="utf-8-sig").strip()
    return json.loads(contenido) if contenido else {}


def guardar_cobros(ruta: Path, registros: dict) -> None:
    # Guardo el JSON formateado
    ruta.write_text(
        json.dumps(registros, indent=2, ensure_ascii=False),
        encoding="utf-8-sig",
    )


def guardar_imagen_qr(qr_string: str, ruta_salida: Path = RUTA_QR_PNG) -> Path:
    # Armo el QR con la cadena qrString que regresa Pey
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
    pedido_id: str | None = None,
    expiracion: int = 360,
    generar_png: bool = True,
) -> dict:
    # Uso la PEY_API_KEY de mi variable de entorno .env
    load_dotenv(dotenv_path=CARPETA_DIR / ".env")
    clave = (api_key or os.environ.get("PEY_API_KEY", "")).strip()
    if not clave:
        raise ValueError("No se encontró PEY_API_KEY en el entorno ni en el archivo .env")

    # CoDi pide referencia numérica de 7 dígitos, uso librería secrets para que no se repita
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

    # Mando la petición a Pey y separo los errores 'comunes' para ver qué falló
    try:
        respuesta = requests.post(
            URL_PEY_CODI_QR,
            headers=headers,
            json=payload,
            timeout=15,
        )
        respuesta.raise_for_status()
    except requests.exceptions.HTTPError as err:
        print("Error HTTP de la API:", err)
        raise
    except requests.exceptions.Timeout:
        print("La petición tardó más del tiempo límite.")
        raise
    except requests.exceptions.RequestException as err:
        print("Error de conexión o de solicitud:", err)
        raise

    # Convierto la respuesta de Pey a JSON y verifico que traiga lo necesario
    try:
        datos = respuesta.json()
    except ValueError as err:
        raise ValueError(f"La respuesta de Pey no es un JSON válido: {respuesta.text}") from err

    qr_string = datos.get("qrString")
    cobro_id = datos.get("id")

    if not qr_string or not cobro_id:
        raise ValueError(f"Respuesta incompleta de Pey: {datos}")

    cobro_id_str = str(cobro_id)
    metadata = {"pedido_id": pedido_id}  if pedido_id is not None else {},

    # Guarda el cobro como 'pendiente' para que luego el webhook me lo cambie a 'pagado'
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

    # Genero el PNG si lo pide (desde el endpoint tiene predeterminado False)
    ruta_qr = guardar_imagen_qr(qr_string, RUTA_QR_PNG) if generar_png else None

    return {
        "cobro_id": cobro_id_str,
        "numRef": num_ref,
        "amount": monto,
        "concept": concepto_final,
        "estado": "pendiente",
        "pedido_id": pedido_id,
        "qrString": qr_string,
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
        "metadata": {"pedido_id": pedido_id}if pedido_id is not None else {},
    }
    guardar_cobros(RUTA_COBROS, registros)

if __name__ == "__main__":
    # Prueba rápida ejecutando el archivo directo en terminal
    resultado = crear_cobro_codi(monto=0.01, generar_png=True)
    print("Cobro creado:", json.dumps(resultado, indent=2, ensure_ascii=False))