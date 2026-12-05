import os #para leer variables de entorno
from pathlib import Path # para manejar rutas de archivos
import asyncpg #el driver de PostgreSQL
from dotenv import load_dotenv #lee un archivo .env y carga su contenido como variables de entorno.
from fastapi import APIRouter, HTTPException #deja dividir la API en archivos y poder devolver errores HTTP
from pydantic import BaseModel, Field #para definir la forma de los datos que entran y salen

#Ruta base
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(dotenv_path=BASE_DIR / ".env")

#URL de la BD
DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "postgresql://postgres:postgres@localhost:5432/excedentes"
).strip()

router = APIRouter(prefix="/establecimientos", tags=["Establecimientos"])

# Modelos Pydantic 

class EstablecimientoCrear(BaseModel):
    usuario_id: int = Field(..., gt=0, description="ID del usuario (comerciante)")
    nombre: str = Field(..., min_length=2, description="Nombre de la panadería, fonda o tienda")
    direccion: str = Field(..., min_length=5, description="Dirección para recoger pedidos")
    telefono: str | None = Field(default=None, description="Teléfono de contacto")
    lat: float | None = Field(default=None, description="Latitud para el mapa")
    lng: float | None = Field(default=None, description="Longitud para el mapa")

#Conexión a PostgreSQL 

async def get_db_connection():
    try:
        return await asyncpg.connect(DATABASE_URL)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error conectando a PostgreSQL: {e}")

# Listar establecimientos activos (Para el catálogo del comprador) 

@router.get("/")
async def listar_establecimientos():
    conn = await get_db_connection()
    try:
        filas = await conn.fetch(
            """
            SELECT id, usuario_id, nombre, direccion, telefono, lat, lng, creado_en
            FROM establecimientos
            WHERE activo = TRUE
            ORDER BY id DESC;
            """
        )
        return [dict(fila) for fila in filas]
    finally:
        await conn.close()