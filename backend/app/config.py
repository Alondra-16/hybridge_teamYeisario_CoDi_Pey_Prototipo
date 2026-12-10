import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/excedentes")
JWT_SECRET = os.getenv("JWT_SECRET", "cambiame-en-produccion")
JWT_HORAS = int(os.getenv("JWT_HORAS", "24"))
API_KEY_PAGOS = os.getenv("API_KEY_PAGOS", "clave-pagos")
MINUTOS_RESERVA = int(os.getenv("MINUTOS_RESERVA", "10"))
PAGOS_SERVICE_URL = os.getenv("PAGOS_SERVICE_URL", "http://127.0.0.1:8000").rstrip("/")
FRONTEND_ORIGINS = os.getenv("FRONTEND_ORIGINS", "*")