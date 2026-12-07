import json
import asyncpg
from .config import DATABASE_URL

pool: asyncpg.Pool | None = None


async def _init_conn(conn):
    # para que json_agg nos regrese listas y no texto
    await conn.set_type_codec("json", encoder=json.dumps, decoder=json.loads, schema="pg_catalog")


async def conectar():
    global pool
    pool = await asyncpg.create_pool(DATABASE_URL, min_size=2, max_size=15, init=_init_conn)


async def cerrar():
    if pool:
        await pool.close()


async def es_dueno(conn, establecimiento_id: int, usuario_id: int) -> bool:
    return await conn.fetchval(
        "SELECT EXISTS(SELECT 1 FROM establecimientos WHERE id = $1 AND usuario_id = $2)",
        establecimiento_id, usuario_id,
    )


async def liberar_stock(conn, pedido_id: int):
    # regresa al inventario lo que tenia reservado el pedido
    await conn.execute(
        """
        UPDATE productos p SET stock = p.stock + i.cantidad
        FROM pedido_items i
        WHERE i.pedido_id = $1 AND i.producto_id = p.id
        """,
        pedido_id,
    )
