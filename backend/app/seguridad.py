import secrets
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, Header, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import API_KEY_PAGOS, JWT_HORAS, JWT_SECRET

bearer = HTTPBearer(auto_error=False)


def _hash(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt(rounds=10)).decode()


# bcrypt es pesado, lo mandamos a un hilo para no trabar el servidor
async def hashear(password: str) -> str:
    return await run_in_threadpool(_hash, password)


async def verificar(password: str, hash_guardado: str) -> bool:
    return await run_in_threadpool(bcrypt.checkpw, password.encode(), hash_guardado.encode())


def crear_token(usuario_id: int, rol: str) -> str:
    payload = {
        "sub": str(usuario_id),
        "rol": rol,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_HORAS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


async def usuario_actual(cred: HTTPAuthorizationCredentials = Depends(bearer)) -> dict:
    if not cred:
        raise HTTPException(401, "Falta el token")
    try:
        data = jwt.decode(cred.credentials, JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Token inválido o vencido")
    return {"id": int(data["sub"]), "rol": data["rol"]}


async def comerciante(user: dict = Depends(usuario_actual)) -> dict:
    if user["rol"] != "comerciante":
        raise HTTPException(403, "Solo para comerciantes")
    return user


async def comprador(user: dict = Depends(usuario_actual)) -> dict:
    if user["rol"] != "comprador":
        raise HTTPException(403, "Solo para compradores")
    return user


# para los endpoints que usa el compa de pagos
async def api_key_pagos(x_api_key: str = Header(default="")):
    if not secrets.compare_digest(x_api_key, API_KEY_PAGOS):
        raise HTTPException(401, "API key incorrecta")
