import secrets

import asyncpg
from fastapi import APIRouter, Depends, HTTPException

from .. import db
from ..schemas import ConfirmarPagoIn, PagoFallidoIn, ReferenciaIn
from ..seguridad import api_key_pagos

# todos estos endpoints piden el header X-API-Key
router = APIRouter(dependencies=[Depends(api_key_pagos)])

# sin letras confusas (0/O, 1/I)
ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def nuevo_codigo() -> str:
    return "".join(secrets.choice(ALFABETO) for _ in range(6))


@router.get("/pedido/{pedido_id}")
async def datos_cobro(pedido_id: int):
    # lo que necesita pagos para generar el cobro
    fila = await db.pool.fetchrow(
        "SELECT id, total, estado, expira_en FROM pedidos WHERE id = $1", pedido_id
    )
    if not fila:
        raise HTTPException(404, "Pedido no encontrado")
    return dict(fila)


@router.post("/referencia")
async def guardar_referencia(body: ReferenciaIn):
    ok = await db.pool.fetchval(
        """
        UPDATE pedidos SET referencia_pago = $2
        WHERE id = $1 AND estado = 'pendiente_pago' RETURNING id
        """,
        body.pedido_id, body.referencia,
    )
    if not ok:
        raise HTTPException(409, "El pedido no está pendiente de pago")
    return {"ok": True}


@router.post("/confirmar")
async def confirmar(body: ConfirmarPagoIn):
    async with db.pool.acquire() as conn:
        async with conn.transaction():
            # bloqueamos la fila para que el webhook repetido no choque
            p = await conn.fetchrow(
                "SELECT id, estado, total, codigo_recoleccion FROM pedidos WHERE id = $1 FOR UPDATE",
                body.pedido_id,
            )
            if not p:
                raise HTTPException(404, "Pedido no encontrado")

            # si el webhook llega dos veces regresamos lo mismo
            if p["estado"] in ("pagado", "recogido"):
                return {"ok": True, "repetido": True, "estado": p["estado"],
                        "codigo_recoleccion": p["codigo_recoleccion"]}

            if p["estado"] != "pendiente_pago":
                raise HTTPException(409, f"El pedido está {p['estado']}, hay que reembolsar")

            if abs(float(p["total"]) - body.monto) > 0.01:
                raise HTTPException(400, "El monto no coincide con el total del pedido")

            codigo = None
            for _ in range(5):
                intento = nuevo_codigo()
                try:
                    async with conn.transaction():  # savepoint por si el codigo se repite
                        await conn.execute(
                            """
                            UPDATE pedidos SET estado = 'pagado', pagado_en = now(),
                                   codigo_recoleccion = $2,
                                   referencia_pago = COALESCE($3, referencia_pago)
                            WHERE id = $1
                            """,
                            body.pedido_id, intento, body.referencia,
                        )
                    codigo = intento
                    break
                except asyncpg.UniqueViolationError:
                    continue
            if not codigo:
                raise HTTPException(500, "No se pudo generar el código, intenta de nuevo")

    return {"ok": True, "repetido": False, "estado": "pagado", "codigo_recoleccion": codigo}


@router.post("/fallido")
async def pago_fallido(body: PagoFallidoIn):
    # si el pago se rechaza, cancelamos y regresamos el stock
    async with db.pool.acquire() as conn:
        async with conn.transaction():
            ok = await conn.fetchval(
                """
                UPDATE pedidos SET estado = 'cancelado'
                WHERE id = $1 AND estado = 'pendiente_pago' RETURNING id
                """,
                body.pedido_id,
            )
            if not ok:
                raise HTTPException(409, "El pedido no está pendiente de pago")
            await db.liberar_stock(conn, body.pedido_id)
    return {"ok": True, "estado": "cancelado"}
