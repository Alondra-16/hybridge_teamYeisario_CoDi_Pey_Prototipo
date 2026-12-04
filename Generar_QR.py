import os  # Lee variables de entorno del sistema operativo.
from pathlib import Path  #Maneja rutas de archivos y carpetas de forma limpia entre sistemas operativos.
from dotenv import load_dotenv #Carga variables desde un archivo .env hacia el entorno del programa.
import qrcode #Genera imágenes de códigos QR a partir de texto o datos.
import requests #Envía peticiones HTTP a APIs externas .(reemplaza libreria http client de documentacion de pey)
import secrets # como libreria random, para generar un numRef seguro de 7 dígitos aleatorios
import json # Who is Json?? AJAJAJJA

# función para registrar los cobros en un archivo json (cobros_qr.json)
def registrar_cobro(
        cobro_id: str,
        num_ref: str,
        monto: int | float,
        concepto: str,
        qr_string: str,
        metadata: dict | None = None,
) -> Path:
    ruta_cobros = Path(__file__).resolve().parent / "cobros_qr.json"

    if ruta_cobros.exists():
        contenido = ruta_cobros.read_text(encoding="utf-8").strip()
        registros = json.loads(contenido) if contenido else {}
    else:
        registros = {}

    registros[cobro_id] = {
        "numRef": num_ref,
        "amount": monto,
        "concept": concepto,
        "estado": "pendiente",
        "qrString": qr_string,
        "metadata": metadata or {},
    }

    ruta_cobros.write_text(
        json.dumps(registros, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    return ruta_cobros

# Cargar variables de entorno desde el .env
env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=env_path)

# Obtiene la API key de la variable de entorno que creé "PEY_API_KEY"
api_key = os.environ.get("PEY_API_KEY", "").strip()
print("Llave cargada:", bool(api_key))

# Si no pudo acceder a la api_key
if not api_key:
    raise ValueError("No se encontró PEY_API_KEY en el archivo .env")

# Configurar la petición HTTP a Pey con una url
url = "https://api.pey.mx/codi/qr"

# Genera un número seguro entre 0 y 9,999,999 ( como random pero más segura, creo)
num_ref = f"{secrets.randbelow(10_000_000):07d}"
payload = {
    "amount": 0.01,
    "concept": f"Order #{num_ref}",
    "expiration": 360,
    "numRef": num_ref,
}

# Petición que se envia para indicar al servidor qué formato de datos envías, qué respuesta esperas
# y quién eres. Dentro de un diccionario en vez de un json para que se vea más limpio el código
headers = {
    "Content-Type": "application/json",
    "Accept": "application/json",
    # Envía tu credencial de acceso (tu API de pey)
    "Authorization": f"Bearer {api_key}",
}
print(payload["numRef"])

#Enviar petición HTTP. Leer la respuesta y usar try/except para distintos escenarios
try:
    respuesta_http = requests.post(url, headers=headers, json=payload, timeout=15)
    print("Código de estado:", respuesta_http.status_code)
    print("Respuesta API:", respuesta_http.text)
    # revisa el código de estado HTTP de la respuesta (200,401,500,...)
    # y lanza una excepción (HTTPError) que detiene el programa si la petición falló.
    respuesta_http.raise_for_status()

except requests.exceptions.HTTPError as err:
    print("Error HTTP de la API:", err)
except requests.exceptions.Timeout:
    print("La petición tardó más del tiempo límite.")
except requests.exceptions.RequestException as err:
    print("Error de conexión o de solicitud:", err)
else:
    datos_de_solicitud = respuesta_http.json()
    print("Petición correcta:", datos_de_solicitud)
    qr_string = datos_de_solicitud.get("qrString")

    # Validar por si no te da el QR
    if not qr_string:
        raise KeyError(f"No se encontró 'qrString' en la respuesta: {datos_de_solicitud}")
    else:
        cobro_id = datos_de_solicitud.get("id")
        if not cobro_id:
            raise KeyError(f"No se encontró 'id' en la respuesta: {datos_de_solicitud}")


        # guarda cada cobro realizado en el archivo cobros_qr.json
        ruta_registro = registrar_cobro(
            cobro_id=str(cobro_id),
            num_ref=payload["numRef"],
            monto=payload["amount"],
            concepto=payload["concept"],
            qr_string=qr_string,
            metadata=payload.get("metadata"),
        )
        print(f"Cobro registrado en: {ruta_registro}")

        # Genera el QR y lo guarda en el archivo (codi-qr.png) en la misma carpeta (CoDi Hackaton binarioyeison )
        qr = qrcode.QRCode(
            version=None,
            error_correction=qrcode.constants.ERROR_CORRECT_M,
            box_size=10,
            border=4,
        )

        #Carga el contenido del QR y ajusta el tamaño (fit=True) para que quepa el texto.
        qr.add_data(qr_string)
        qr.make(fit=True)

        # Usa libreria Path para obtener la ruta absoluta del script actual (__file__),
        # sube a su carpeta contenedora (.parent) y une el nombre "codi-qr.png".
        ruta_de_salida = Path(__file__).resolve().parent / "codi-qr.png"

        #Genera la imagen en blanco y negro (con Pillow/PIL) y la escribe en disco dentro de output_path.
        imagen_qr = qr.make_image(fill_color="black", back_color="white")
        imagen_qr.save(ruta_de_salida)

        print(f"QR guardado en: {ruta_de_salida}")


