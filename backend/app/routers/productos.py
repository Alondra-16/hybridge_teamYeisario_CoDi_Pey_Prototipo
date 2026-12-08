from fastapi import APIRouter, Depends, HTTPException, Query

from .. import db
from ..schemas import ProductoIn, ProductoUpdate
from ..seguridad import comerciante

router = APIRouter()

# el descuento se calcula al momento con la hora de caducidad
PRECIO = "ROUND(p.precio_original * (100 - descuento_actual(p.caduca_en)) / 100.0, 2)"

CAMPOS_EDITABLES = {
    "nombre", "descripcion", "categoria", "imagen_url",
    "precio_original", "stock", "caduca_en", "activo",
}


@router.get("")
async def catalogo(
    q: str | None = None,
    categoria: str | None = None,
    establecimiento_id: int | None = None,
    precio_max: float | None = None,
    pagina: int = Query(1, ge=1),
    limite: int = Query(20, ge=1, le=50),
):
    cond = ["p.activo", "p.stock > 0", "p.caduca_en > now()", "e.activo"]
    args: list = []

    if q:
        args.append(f"%{q}%")
        cond.append(f"p.nombre ILIKE ${len(args)}")
    if categoria:
        args.append(categoria)
        cond.append(f"p.categoria = ${len(args)}")
    if establecimiento_id:
        args.append(establecimiento_id)
        cond.append(f"p.establecimiento_id = ${len(args)}")
    if precio_max is not None:
        args.append(precio_max)
        cond.append(f"{PRECIO} <= ${len(args)}")

    args.append(limite)
    args.append((pagina - 1) * limite)

    sql = f"""
        SELECT p.id, p.nombre, p.descripcion, p.categoria, p.imagen_url,
               p.precio_original, p.stock, p.caduca_en,
               descuento_actual(p.caduca_en) AS descuento_pct,
               {PRECIO} AS precio_actual,
               e.id AS establecimiento_id, e.nombre AS establecimiento
        FROM productos p
        JOIN establecimientos e ON e.id = p.establecimiento_id
        WHERE {' AND '.join(cond)}
        ORDER BY p.caduca_en
        LIMIT ${len(args) - 1} OFFSET ${len(args)}
    """
    filas = await db.pool.fetch(sql, *args)
    return {"pagina": pagina, "limite": limite, "productos": [dict(f) for f in filas]}


# esta ruta va antes de /{producto_id} para que no se confunda
@router.get("/inventario/{establecimiento_id}")
async def inventario(establecimiento_id: int, user: dict = Depends(comerciante)):
    async with db.pool.acquire() as conn:
        if not await db.es_dueno(conn, establecimiento_id, user["id"]):
            raise HTTPException(403, "Ese establecimiento no es tuyo")
        filas = await conn.fetch(
            f"""
            SELECT p.id, p.nombre, p.descripcion, p.categoria, p.imagen_url,
                   p.precio_original, p.stock, p.caduca_en, p.activo,
                   descuento_actual(p.caduca_en) AS descuento_pct,
                   {PRECIO} AS precio_actual
            FROM productos p
            WHERE p.establecimiento_id = $1
            ORDER BY p.id DESC
            """,
            establecimiento_id,
        )
    return [dict(f) for f in filas]


@router.get("/{producto_id}")
async def detalle(producto_id: int):
    fila = await db.pool.fetchrow(
        f"""
        SELECT p.id, p.nombre, p.descripcion, p.categoria, p.imagen_url,
               p.precio_original, p.stock, p.caduca_en,
               descuento_actual(p.caduca_en) AS descuento_pct,
               {PRECIO} AS precio_actual,
               e.id AS establecimiento_id, e.nombre AS establecimiento,
               e.direccion, e.lat, e.lng
        FROM productos p
        JOIN establecimientos e ON e.id = p.establecimiento_id
        WHERE p.id = $1 AND p.activo
        """,
        producto_id,
    )
    if not fila:
        raise HTTPException(404, "Producto no encontrado")
    return dict(fila)


@router.post("", status_code=201)
async def crear(body: ProductoIn, user: dict = Depends(comerciante)):
    async with db.pool.acquire() as conn:
        if not await db.es_dueno(conn, body.establecimiento_id, user["id"]):
            raise HTTPException(403, "Ese establecimiento no es tuyo")
        pid = await conn.fetchval(
            """
            INSERT INTO productos
              (establecimiento_id, nombre, descripcion, categoria, imagen_url,
               precio_original, stock, caduca_en)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING id
            """,
            body.establecimiento_id, body.nombre, body.descripcion, body.categoria,
            body.imagen_url, body.precio_original, body.stock, body.caduca_en,
        )
    return {"id": pid}


@router.put("/{producto_id}")
async def actualizar(producto_id: int, body: ProductoUpdate, user: dict = Depends(comerciante)):
    datos = {k: v for k, v in body.model_dump(exclude_unset=True).items() if k in CAMPOS_EDITABLES}
    if not datos:
        raise HTTPException(400, "No mandaste nada para actualizar")

    sets = []
    args: list = [producto_id, user["id"]]
    for campo, valor in datos.items():
        args.append(valor)
        sets.append(f"{campo} = ${len(args)}")

    # el UPDATE ya valida que el producto sea de un local del usuario
    sql = f"""
        UPDATE productos p SET {', '.join(sets)}
        FROM establecimientos e
        WHERE p.id = $1 AND e.id = p.establecimiento_id AND e.usuario_id = $2
        RETURNING p.id
    """
    pid = await db.pool.fetchval(sql, *args)
    if not pid:
        raise HTTPException(404, "Producto no encontrado o no es tuyo")
    return {"id": pid, "actualizado": True}


@router.delete("/{producto_id}")
async def eliminar(producto_id: int, user: dict = Depends(comerciante)):
    # no lo borramos de verdad, solo lo ocultamos (hay pedidos que lo usan)
    pid = await db.pool.fetchval(
        """
        UPDATE productos p SET activo = FALSE
        FROM establecimientos e
        WHERE p.id = $1 AND e.id = p.establecimiento_id AND e.usuario_id = $2
        RETURNING p.id
        """,
        producto_id, user["id"],
    )
    if not pid:
        raise HTTPException(404, "Producto no encontrado o no es tuyo")
    return {"id": pid, "eliminado": True}
