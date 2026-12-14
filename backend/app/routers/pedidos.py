import json
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException

from .. import db
from ..config import MINUTOS_RESERVA
from ..schemas import PedidoIn, ValidarCodigoIn
from ..seguridad import comerciante, comprador, usuario_actual

router = APIRouter()

# descuenta el stock solo si todavia alcanza, todo en un solo UPDATE (sin carreras)
RESERVAR_SQL = """
    UPDATE productos SET stock = stock - $2
    WHERE id = $1 AND activo AND stock >= $2 AND caduca_en > now()
    RETURNING establecimiento_id, nombre,
              descuento_actual(caduca_en) AS descuento,
              ROUND(precio_original * (100 - descuento_actual(caduca_en)) / 100.0, 2) AS precio_unitario
"""

PEDIDO_SQL = """
    SELECT pe.id, pe.estado, pe.total, pe.codigo_recoleccion, pe.expira_en,
           pe.creado_en, pe.pagado_en, pe.recogido_en, pe.comprador_id, u.nombre AS comprador_nombre,
           e.id AS establecimiento_id, e.nombre AS establecimiento, e.usuario_id AS dueno_id,
           COALESCE(json_agg(json_build_object(
               'producto_id', i.producto_id,
               'nombre', pr.nombre,
               'cantidad', i.cantidad,
               'precio_unitario', i.precio_unitario,
               'descuento_pct', i.descuento_pct
           )) FILTER (WHERE i.id IS NOT NULL), '[]'::json) AS items
    FROM pedidos pe
    JOIN establecimientos e ON e.id = pe.establecimiento_id
    JOIN usuarios u ON u.id = pe.comprador_id
    LEFT JOIN pedido_items i ON i.pedido_id = pe.id
    LEFT JOIN productos pr ON pr.id = i.producto_id
    WHERE {where}
    GROUP BY pe.id, e.id, u.id
    ORDER BY pe.id DESC
    {limite}
"""


def _limpiar(fila, uid: int) -> dict:
    # el comerciante no debe ver el codigo, solo el comprador
    d = dict(fila)
    if isinstance(d["items"], str):
        d["items"] = json.loads(d["items"])
    if d["comprador_id"] != uid or d["estado"] not in ("pagado", "recogido"):
        d.pop("codigo_recoleccion", None)
    d.pop("dueno_id", None)
    return d


@router.post("", status_code=201)
async def crear_pedido(body: PedidoIn, user: dict = Depends(comprador)):
    # juntamos repetidos y ordenamos por id para evitar deadlocks
    cantidades: dict[int, int] = {}
    for it in body.items:
        cantidades[it.producto_id] = cantidades.get(it.producto_id, 0) + it.cantidad

    async with db.pool.acquire() as conn:
        # si algo falla dentro, se hace rollback de todo (incluido el stock)
        async with conn.transaction():
            lineas = []
            est_id = None
            for pid in sorted(cantidades):
                cant = cantidades[pid]
                p = await conn.fetchrow(RESERVAR_SQL, pid, cant)
                if not p:
                    raise HTTPException(409, f"El producto {pid} se agotó, venció o no hay suficiente stock")
                if est_id is None:
                    est_id = p["establecimiento_id"]
                elif est_id != p["establecimiento_id"]:
                    raise HTTPException(400, "Todos los productos deben ser del mismo establecimiento")
                lineas.append((pid, cant, p["precio_unitario"], p["descuento"], p["nombre"]))

            total = sum((Decimal(l[2]) * l[1] for l in lineas), Decimal("0"))

            pedido = await conn.fetchrow(
                """
                INSERT INTO pedidos (comprador_id, establecimiento_id, total, expira_en)
                VALUES ($1, $2, $3, now() + make_interval(mins => $4))
                RETURNING id, expira_en
                """,
                user["id"], est_id, total, MINUTOS_RESERVA,
            )
            await conn.executemany(
                """
                INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario, descuento_pct)
                VALUES ($1, $2, $3, $4, $5)
                """,
                [(pedido["id"], l[0], l[1], l[2], l[3]) for l in lineas],
            )

    return {
        "pedido_id": pedido["id"],
        "estado": "pendiente_pago",
        "total": total,
        "expira_en": pedido["expira_en"],
        "items": [
            {"producto_id": l[0], "nombre": l[4], "cantidad": l[1],
             "precio_unitario": l[2], "descuento_pct": l[3]}
            for l in lineas
        ],
    }


@router.get("/mios")
async def mis_pedidos(user: dict = Depends(comprador)):
    filas = await db.pool.fetch(
        PEDIDO_SQL.format(where="pe.comprador_id = $1", limite="LIMIT 50"), user["id"]
    )
    return [_limpiar(f, user["id"]) for f in filas]


@router.get("/establecimiento/{establecimiento_id}")
async def pedidos_recibidos(
    establecimiento_id: int, estado: str | None = None, user: dict = Depends(comerciante)
):
    async with db.pool.acquire() as conn:
        if not await db.es_dueno(conn, establecimiento_id, user["id"]):
            raise HTTPException(403, "Ese establecimiento no es tuyo")
        if estado:
            filas = await conn.fetch(
                PEDIDO_SQL.format(where="pe.establecimiento_id = $1 AND pe.estado = $2", limite="LIMIT 100"),
                establecimiento_id, estado,
            )
        else:
            filas = await conn.fetch(
                PEDIDO_SQL.format(where="pe.establecimiento_id = $1", limite="LIMIT 100"),
                establecimiento_id,
            )
    return [_limpiar(f, user["id"]) for f in filas]


@router.post("/validar-codigo")
async def validar_codigo(body: ValidarCodigoIn, user: dict = Depends(comerciante)):
    # marca como recogido solo si el codigo es de ese local y ya esta pagado
    fila = await db.pool.fetchrow(
        """
        UPDATE pedidos pe SET estado = 'recogido', recogido_en = now()
        FROM establecimientos e
        WHERE e.id = pe.establecimiento_id AND e.usuario_id = $1
          AND pe.establecimiento_id = $2
          AND pe.codigo_recoleccion = $3 AND pe.estado = 'pagado'
        RETURNING pe.id, pe.total
        """,
        user["id"], body.establecimiento_id, body.codigo.strip().upper(),
    )
    if not fila:
        raise HTTPException(404, "Código inválido, ya usado o de otro establecimiento")
    return {"valido": True, "pedido_id": fila["id"], "total": fila["total"]}


# esta va despues de las rutas fijas para que /mios no caiga aqui
@router.get("/{pedido_id}")
async def detalle(pedido_id: int, user: dict = Depends(usuario_actual)):
    fila = await db.pool.fetchrow(PEDIDO_SQL.format(where="pe.id = $1", limite=""), pedido_id)
    if not fila or user["id"] not in (fila["comprador_id"], fila["dueno_id"]):
        raise HTTPException(404, "Pedido no encontrado")
    return _limpiar(fila, user["id"])


@router.post("/{pedido_id}/cancelar")
async def cancelar(pedido_id: int, user: dict = Depends(comprador)):
    async with db.pool.acquire() as conn:
        async with conn.transaction():
            ok = await conn.fetchval(
                """
                UPDATE pedidos SET estado = 'cancelado'
                WHERE id = $1 AND comprador_id = $2 AND estado = 'pendiente_pago'
                RETURNING id
                """,
                pedido_id, user["id"],
            )
            if not ok:
                raise HTTPException(409, "El pedido no existe o ya no se puede cancelar")
            await db.liberar_stock(conn, pedido_id)
    return {"pedido_id": pedido_id, "estado": "cancelado"}
