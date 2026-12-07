import asyncpg
from fastapi import APIRouter, Depends, HTTPException

from .. import db
from ..schemas import LoginIn, RegistroIn
from ..seguridad import crear_token, hashear, usuario_actual, verificar

router = APIRouter()


@router.post("/registro", status_code=201)
async def registro(body: RegistroIn):
    hash_pw = await hashear(body.password)
    try:
        uid = await db.pool.fetchval(
            "INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ($1, $2, $3, $4) RETURNING id",
            body.nombre, body.email.lower(), hash_pw, body.rol,
        )
    except asyncpg.UniqueViolationError:
        raise HTTPException(409, "Ese correo ya está registrado")
    return {
        "token": crear_token(uid, body.rol),
        "usuario": {"id": uid, "nombre": body.nombre, "email": body.email.lower(), "rol": body.rol},
    }


@router.post("/login")
async def login(body: LoginIn):
    u = await db.pool.fetchrow(
        "SELECT id, nombre, email, rol, password_hash FROM usuarios WHERE email = $1",
        body.email.lower(),
    )
    if not u or not await verificar(body.password, u["password_hash"]):
        raise HTTPException(401, "Correo o contraseña incorrectos")
    return {
        "token": crear_token(u["id"], u["rol"]),
        "usuario": {"id": u["id"], "nombre": u["nombre"], "email": u["email"], "rol": u["rol"]},
    }


@router.get("/me")
async def me(user: dict = Depends(usuario_actual)):
    u = await db.pool.fetchrow("SELECT id, nombre, email, rol FROM usuarios WHERE id = $1", user["id"])
    if not u:
        raise HTTPException(404, "Usuario no encontrado")
    return dict(u)
