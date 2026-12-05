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

