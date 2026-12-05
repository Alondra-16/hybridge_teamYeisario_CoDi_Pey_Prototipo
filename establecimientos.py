from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from database import get_db

router = APIRouter(prefix="/establecimientos", tags=["Establecimientos"])


class EstablecimientoCrear(BaseModel):
    usuario_id: int = Field(..., gt=0, description="ID del usuario (comerciante)")
    nombre: str = Field(..., min_length=2, description="Nombre de la panadería, fonda o tienda")
    direccion: str = Field(..., min_length=5, description="Dirección para recoger pedidos")
    telefono: str | None = Field(default=None, description="Teléfono de contacto")
    lat: float | None = Field(default=None, description="Latitud para el mapa")
    lng: float | None = Field(default=None, description="Longitud para el mapa")


@router.get("/")
async def listar_establecimientos():
    conn = await get_db()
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


@router.post("/", status_code=201)
async def crear_establecimiento(datos: EstablecimientoCrear):
    conn = await get_db()
    try:
        usuario = await conn.fetchrow(
            "SELECT rol FROM usuarios WHERE id = $1;",
            datos.usuario_id,
        )
        if not usuario:
            raise HTTPException(status_code=404, detail="El usuario_id no existe")
        if usuario["rol"] != "comerciante":
            raise HTTPException(status_code=403, detail="Solo usuarios con rol 'comerciante' pueden crear establecimientos")

        nuevo = await conn.fetchrow(
            """
            INSERT INTO establecimientos (usuario_id, nombre, direccion, telefono, lat, lng)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id, usuario_id, nombre, direccion, telefono, lat, lng, activo, creado_en;
            """,
            datos.usuario_id,
            datos.nombre,
            datos.direccion,
            datos.telefono,
            datos.lat,
            datos.lng,
        )
        return dict(nuevo)
    finally:
        await conn.close()