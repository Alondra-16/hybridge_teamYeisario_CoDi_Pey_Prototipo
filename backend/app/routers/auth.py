import asyncpg
from fastapi import APIRouter, Depends, HTTPException

from .. import db
from ..schemas import LoginIn, RegistroIn, PerfilUpdate, PasswordUpdate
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


async def _verificar_actual(password, hash_guardado):
    if not password:
        return False
    try:
        return await verificar(password, hash_guardado)
    except ValueError:
        return False


@router.put("/me")
async def actualizar_perfil(body: PerfilUpdate, user: dict = Depends(usuario_actual)):
    email = body.email.lower()
    actual = await db.pool.fetchrow(
        "SELECT email, password_hash FROM usuarios WHERE id = $1", user["id"]
    )
    if not actual:
        raise HTTPException(404, "Usuario no encontrado")
    cambia_email = email != actual["email"]
    if cambia_email and not await _verificar_actual(body.password_actual, actual["password_hash"]):
        raise HTTPException(400, "Confirma tu contraseña actual para cambiar el correo")
    try:
        # El correo y el hash anteriores evitan aplicar una modificación concurrente obsoleta.
        fila = await db.pool.fetchrow(
            """UPDATE usuarios SET nombre = $2, email = $3
               WHERE id = $1 AND email = $4 AND password_hash = $5
               RETURNING id, nombre, email, rol""",
            user["id"], body.nombre, email, actual["email"], actual["password_hash"],
        )
    except asyncpg.UniqueViolationError:
        raise HTTPException(409, "Ese correo ya está registrado")
    if not fila:
        raise HTTPException(409, "La cuenta cambió. Vuelve a cargar tu perfil e inténtalo de nuevo")
    return dict(fila)


@router.put("/password")
async def cambiar_password(body: PasswordUpdate, user: dict = Depends(usuario_actual)):
    actual = await db.pool.fetchrow(
        "SELECT password_hash FROM usuarios WHERE id = $1", user["id"]
    )
    if not actual:
        raise HTTPException(404, "Usuario no encontrado")
    anterior = actual["password_hash"]
    if not await _verificar_actual(body.password_actual, anterior):
        raise HTTPException(400, "La contraseña actual es incorrecta")
    if await _verificar_actual(body.password_nueva, anterior):
        raise HTTPException(400, "La nueva contraseña debe ser diferente de la actual")
    nuevo = await hashear(body.password_nueva)
    uid = await db.pool.fetchval(
        "UPDATE usuarios SET password_hash = $2 WHERE id = $1 AND password_hash = $3 RETURNING id",
        user["id"], nuevo, anterior,
    )
    if uid is None:
        raise HTTPException(409, "La contraseña cambió. Inténtalo de nuevo")
    return {"ok": True}
