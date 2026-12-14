from fastapi import APIRouter, Depends, HTTPException

from .. import db
from ..schemas import EstablecimientoIn
from ..seguridad import comerciante

router = APIRouter()


@router.post("", status_code=201)
async def crear(body: EstablecimientoIn, user: dict = Depends(comerciante)):
    fila = await db.pool.fetchrow(
        """
        INSERT INTO establecimientos (usuario_id, nombre, direccion, telefono, lat, lng)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, nombre, direccion, telefono, lat, lng
        """,
        user["id"], body.nombre, body.direccion, body.telefono, body.lat, body.lng,
    )
    return dict(fila)


@router.get("/mios")
async def mis_establecimientos(user: dict = Depends(comerciante)):
    filas = await db.pool.fetch(
        """
        SELECT id, nombre, direccion, telefono, lat, lng
        FROM establecimientos WHERE usuario_id = $1 AND activo ORDER BY id
        """,
        user["id"],
    )
    return [dict(f) for f in filas]


@router.put("/{establecimiento_id}")
async def actualizar(establecimiento_id: int, body: EstablecimientoIn, user: dict = Depends(comerciante)):
    # La propiedad se comprueba en la misma consulta que actualiza los datos.
    fila = await db.pool.fetchrow(
        """
        UPDATE establecimientos
        SET nombre = $1, direccion = $2, telefono = $3, lat = $4, lng = $5
        WHERE id = $6 AND usuario_id = $7 AND activo
        RETURNING id, nombre, direccion, telefono, lat, lng
        """,
        body.nombre, body.direccion, body.telefono, body.lat, body.lng,
        establecimiento_id, user["id"],
    )
    if not fila:
        raise HTTPException(404, "Establecimiento no encontrado o no autorizado")
    return dict(fila)


@router.get("/{establecimiento_id}")
async def detalle(establecimiento_id: int):
    fila = await db.pool.fetchrow(
        """
        SELECT id, nombre, direccion, telefono, lat, lng
        FROM establecimientos WHERE id = $1 AND activo
        """,
        establecimiento_id,
    )
    if not fila:
        raise HTTPException(404, "Establecimiento no encontrado")
    return dict(fila)


@router.get("/{establecimiento_id}/estadisticas")
async def estadisticas(establecimiento_id: int, user: dict = Depends(comerciante)):
    async with db.pool.acquire() as conn:
        if not await db.es_dueno(conn, establecimiento_id, user["id"]):
            raise HTTPException(403, "Ese establecimiento no es tuyo")
        # todo en una sola consulta para que sea rápido
        fila = await conn.fetchrow(
            """
            SELECT
              (SELECT COUNT(*) FROM pedidos
                 WHERE establecimiento_id = $1 AND estado IN ('pagado', 'recogido')) AS pedidos_pagados,
              (SELECT COALESCE(SUM(total), 0) FROM pedidos
                 WHERE establecimiento_id = $1 AND estado IN ('pagado', 'recogido')) AS ingresos_recuperados,
              (SELECT COALESCE(SUM(i.cantidad), 0) FROM pedido_items i
                 JOIN pedidos pe ON pe.id = i.pedido_id
                 WHERE pe.establecimiento_id = $1 AND pe.estado IN ('pagado', 'recogido')) AS unidades_salvadas,
              (SELECT COUNT(*) FROM pedidos
                 WHERE establecimiento_id = $1 AND estado = 'pagado') AS por_recoger,
              (SELECT COUNT(*) FROM pedidos
                 WHERE establecimiento_id = $1 AND estado = 'recogido') AS recogidos
            """,
            establecimiento_id,
        )
    return dict(fila)
