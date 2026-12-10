from decimal import Decimal

import httpx
from fastapi import APIRouter, Depends, HTTPException

from .. import db
from ..config import MINUTOS_RESERVA, PAGOS_SERVICE_URL
from ..schemas import CarritoCantidadIn, CarritoCheckoutIn, ItemIn
from ..seguridad import comprador
from .pedidos import RESERVAR_SQL

router = APIRouter()

PRECIO = "ROUND(p.precio_original * (100 - descuento_actual(p.caduca_en)) / 100.0, 2)"


@router.get("")
async def ver_carrito(user: dict = Depends(comprador)):
    filas = await db.pool.fetch(
        f"""
        SELECT c.producto_id, c.cantidad,
               p.nombre, p.imagen_url, p.stock, p.caduca_en, p.activo,
               p.precio_original,
               descuento_actual(p.caduca_en) AS descuento_pct,
               {PRECIO} AS precio_actual,
               e.id AS establecimiento_id, e.nombre AS establecimiento,
               (p.activo AND e.activo AND p.caduca_en > now() AND p.stock >= c.cantidad) AS disponible
        FROM carrito_items c
        JOIN productos p ON p.id = c.producto_id
        JOIN establecimientos e ON e.id = p.establecimiento_id
        WHERE c.usuario_id = $1
        ORDER BY e.id, c.id
        """,
        user["id"],
    )

    grupos: dict[int, dict] = {}
    total_general = Decimal("0")

    for f in filas:
        est_id = f["establecimiento_id"]
        if est_id not in grupos:
            grupos[est_id] = {
                "establecimiento_id": est_id,
                "establecimiento": f["establecimiento"],
                "subtotal": Decimal("0"),
                "items": [],
            }

        disponible = bool(f["disponible"])
        subtotal_item = Decimal(str(f["precio_actual"])) * f["cantidad"]

        if disponible:
            grupos[est_id]["subtotal"] += subtotal_item
            total_general += subtotal_item

        grupos[est_id]["items"].append(
            {
                "producto_id": f["producto_id"],
                "nombre": f["nombre"],
                "imagen_url": f["imagen_url"],
                "cantidad": f["cantidad"],
                "stock": f["stock"],
                "precio_original": f["precio_original"],
                "descuento_pct": f["descuento_pct"],
                "precio_actual": f["precio_actual"],
                "subtotal": subtotal_item if disponible else Decimal("0"),
                "caduca_en": f["caduca_en"],
                "disponible": disponible,
            }
        )
    return {"total_general": total_general, "grupos": list(grupos.values())}

@router.post("/items", status_code=201)
async def agregar_item(body: ItemIn, user: dict = Depends(comprador)):
    async with db.pool.acquire() as conn:
        p = await conn.fetchrow(
            """
            SELECT p.stock, p.activo, (p.caduca_en > now()) AS vigente, e.activo AS est_activo
            FROM productos p
            JOIN establecimientos e ON e.id = p.establecimiento_id
            WHERE p.id = $1
            """,
            body.producto_id,
        )
        if not p or not p["activo"] or not p["est_activo"] or not p["vigente"]:
            raise HTTPException(404, "Producto no disponible o caducado")

        actual = await conn.fetchval(
            "SELECT cantidad FROM carrito_items WHERE usuario_id = $1 AND producto_id = $2",
            user["id"],
            body.producto_id,
        )
        nueva_cant = (actual or 0) + body.cantidad
        if nueva_cant > 50:
            raise HTTPException(400, "Máximo 50 unidades por producto en el carrito")
        if nueva_cant > p["stock"]:
            raise HTTPException(409, f"Stock insuficiente (disponible: {p['stock']})")

        await conn.execute(
            """
            INSERT INTO carrito_items (usuario_id, producto_id, cantidad)
            VALUES ($1, $2, $3)
            ON CONFLICT (usuario_id, producto_id)
            DO UPDATE SET cantidad = EXCLUDED.cantidad
            """,
            user["id"],
            body.producto_id,
            nueva_cant,
        )

    return {"ok": True, "producto_id": body.producto_id, "cantidad": nueva_cant}


@router.put("/items/{producto_id}")
async def actualizar_cantidad(producto_id: int, body: CarritoCantidadIn, user: dict = Depends(comprador)):
    async with db.pool.acquire() as conn:
        p = await conn.fetchrow(
            """
            SELECT p.stock, p.activo, (p.caduca_en > now()) AS vigente, e.activo AS est_activo
            FROM productos p
            JOIN establecimientos e ON e.id = p.establecimiento_id
            WHERE p.id = $1
            """,
            producto_id,
        )
        if not p or not p["activo"] or not p["est_activo"] or not p["vigente"]:
            raise HTTPException(404, "Producto no disponible o caducado")
        if body.cantidad > p["stock"]:
            raise HTTPException(409, f"Stock insuficiente (disponible: {p['stock']})")

        ok = await conn.fetchval(
            """
            UPDATE carrito_items SET cantidad = $3
            WHERE usuario_id = $1 AND producto_id = $2
            RETURNING id
            """,
            user["id"],
            producto_id,
            body.cantidad,
        )
        if not ok:
            raise HTTPException(404, "Ese producto no está en tu carrito")

    return {"ok": True, "producto_id": producto_id, "cantidad": body.cantidad}


@router.delete("/items/{producto_id}")
async def quitar_item(producto_id: int, user: dict = Depends(comprador)):
    ok = await db.pool.fetchval(
        "DELETE FROM carrito_items WHERE usuario_id = $1 AND producto_id = $2 RETURNING id",
        user["id"],
        producto_id,
    )
    if not ok:
        raise HTTPException(404, "Ese producto no está en tu carrito")
    return {"ok": True, "eliminado": producto_id}


@router.delete("")
async def vaciar_carrito(user: dict = Depends(comprador)):
    await db.pool.execute("DELETE FROM carrito_items WHERE usuario_id = $1", user["id"])
    return {"ok": True}


@router.post("/checkout", status_code=201)
async def checkout(body: CarritoCheckoutIn | None = None, user: dict = Depends(comprador)):
    """Convierte el carrito en uno o varios pedidos (uno por establecimiento) y los limpia del carrito."""
    est_filtro = body.establecimiento_id if body else None

    async with db.pool.acquire() as conn:
        async with conn.transaction():
            if est_filtro is not None:
                filas = await conn.fetch(
                    """
                    SELECT c.producto_id, c.cantidad, p.establecimiento_id, e.nombre AS establecimiento
                    FROM carrito_items c
                    JOIN productos p ON p.id = c.producto_id
                    JOIN establecimientos e ON e.id = p.establecimiento_id
                    WHERE c.usuario_id = $1 AND p.establecimiento_id = $2
                    ORDER BY c.producto_id
                    """,
                    user["id"],
                    est_filtro,
                )
            else:
                filas = await conn.fetch(
                    """
                    SELECT c.producto_id, c.cantidad, p.establecimiento_id, e.nombre AS establecimiento
                    FROM carrito_items c
                    JOIN productos p ON p.id = c.producto_id
                    JOIN establecimientos e ON e.id = p.establecimiento_id
                    WHERE c.usuario_id = $1
                    ORDER BY p.establecimiento_id, c.producto_id
                    """,
                    user["id"],
                )

            if not filas:
                raise HTTPException(400, "No hay productos en el carrito para procesar")

            por_est: dict[int, list] = {}
            nombres_est: dict[int, str] = {}
            for f in filas:
                eid = f["establecimiento_id"]
                nombres_est[eid] = f["establecimiento"]
                por_est.setdefault(eid, []).append((f["producto_id"], f["cantidad"]))

            pedidos_creados = []
            productos_procesados = []

            for eid in sorted(por_est):
                lineas = []
                for pid, cant in sorted(por_est[eid]):
                    p = await conn.fetchrow(RESERVAR_SQL, pid, cant)
                    if not p:
                        raise HTTPException(
                            409, f"El producto {pid} se agotó, venció o no tiene stock suficiente"
                        )
                    lineas.append((pid, cant, p["precio_unitario"], p["descuento"], p["nombre"]))
                    productos_procesados.append(pid)

                total = sum((Decimal(l[2]) * l[1] for l in lineas), Decimal("0"))
                pedido = await conn.fetchrow(
                    """
                    INSERT INTO pedidos (comprador_id, establecimiento_id, total, expira_en)
                    VALUES ($1, $2, $3, now() + make_interval(mins => $4))
                    RETURNING id, expira_en
                    """,
                    user["id"],
                    eid,
                    total,
                    MINUTOS_RESERVA,
                )
                await conn.executemany(
                    """
                    INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario, descuento_pct)
                    VALUES ($1, $2, $3, $4, $5)
                    """,
                    [(pedido["id"], l[0], l[1], l[2], l[3]) for l in lineas],
                )
                pedidos_creados.append(
                    {
                        "pedido_id": pedido["id"],
                        "establecimiento_id": eid,
                        "establecimiento": nombres_est[eid],
                        "estado": "pendiente_pago",
                        "total": total,
                        "expira_en": pedido["expira_en"],
                        "items": [
                            {
                                "producto_id": l[0],
                                "nombre": l[4],
                                "cantidad": l[1],
                                "precio_unitario": l[2],
                                "descuento_pct": l[3],
                            }
                            for l in lineas
                        ],
                    }
                )

            await conn.execute(
                "DELETE FROM carrito_items WHERE usuario_id = $1 AND producto_id = ANY($2::bigint[])",
                user["id"],
                productos_procesados,
            )

        # Aquí ya terminó `async with conn.transaction():` y seguimos dentro de `async with db.pool.acquire() as conn:`
        async with httpx.AsyncClient(timeout=15.0) as client:
            for p in pedidos_creados:
                try:
                    resp_qr = await client.post(
                        f"{PAGOS_SERVICE_URL}/pagos/codi/qr",
                        json={
                            "order_id": p["pedido_id"],
                            "monto": float(p["total"]),
                            "concepto": f"BiteBack #{p['pedido_id']}"[:35],
                        },
                    )
                    resp_qr.raise_for_status()
                    data_qr = resp_qr.json()

                    cobro_id = data_qr.get("cobroId") or data_qr.get("cobro_id")
                    if cobro_id:
                        await conn.execute(
                            "UPDATE pedidos SET referencia_pago = $1 WHERE id = $2",
                            cobro_id,
                            p["pedido_id"],
                        )

                    p["referencia_pago"] = cobro_id
                    p["pago"] = data_qr
                except Exception as exc:
                    p["pago"] = None
                    p["pago_error"] = f"No se pudo generar el QR automático: {exc}"

    return {"pedidos": pedidos_creados}