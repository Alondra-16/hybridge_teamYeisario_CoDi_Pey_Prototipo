from datetime import datetime, timezone
from pydantic import Field
from fastapi import APIRouter, Depends, HTTPException, Query

from .. import db
from ..schemas import ProductoIn, ProductoUpdate
from ..seguridad import comerciante

router = APIRouter()

class PublicacionIn(ProductoIn):
    fotos: list[str] = Field(default_factory=list, max_length=3)
    recogida_desde: datetime | None = None

class PublicacionUpdate(ProductoUpdate):
    fotos: list[str] | None = Field(default=None, max_length=3)
    recogida_desde: datetime | None = None

def validar_horario(desde, hasta):
    if desde is not None and (desde.tzinfo is None or hasta.tzinfo is None or desde >= hasta):
        raise HTTPException(422, "Horario de recogida inválido")
    if hasta <= datetime.now(timezone.utc):
        raise HTTPException(422, "La fecha de caducidad debe ser futura")

def validar_fotos(fotos):
    if any(not f.startswith(("data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,")) or len(f) > 2_000_000 for f in fotos):
        raise HTTPException(422, "Fotografía inválida o demasiado grande")


# el descuento se calcula al momento con la hora de caducidad
PRECIO = "ROUND(p.precio_original * (100 - descuento_actual(p.caduca_en)) / 100.0, 2)"

CAMPOS_EDITABLES = {
    "nombre", "descripcion", "categoria", "imagen_url",
    "precio_original", "stock", "caduca_en", "activo", "fotos", "recogida_desde",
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
    cond = ["p.activo", "NOT p.eliminado", "p.stock > 0", "p.caduca_en > now()", "e.activo"]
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
        SELECT p.id, p.nombre, p.descripcion, p.categoria, p.imagen_url, p.recogida_desde,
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
            SELECT p.id, p.nombre, p.descripcion, p.categoria, p.imagen_url, p.recogida_desde,
                   p.precio_original, p.stock, p.caduca_en, p.activo, p.fotos,
                   descuento_actual(p.caduca_en) AS descuento_pct,
                   {PRECIO} AS precio_actual
            FROM productos p
            WHERE p.establecimiento_id = $1 AND NOT p.eliminado
            ORDER BY p.id DESC
            """,
            establecimiento_id,
        )
    return [dict(f) for f in filas]


@router.get("/{producto_id}")
async def detalle(producto_id: int):
    fila = await db.pool.fetchrow(
        f"""
        SELECT p.id, p.nombre, p.descripcion, p.categoria, p.imagen_url, p.recogida_desde,
               p.precio_original, p.stock, p.caduca_en,
               descuento_actual(p.caduca_en) AS descuento_pct,
               {PRECIO} AS precio_actual,
               e.id AS establecimiento_id, e.nombre AS establecimiento,
               e.direccion, e.lat, e.lng
        FROM productos p
        JOIN establecimientos e ON e.id = p.establecimiento_id
        WHERE p.id = $1 AND p.activo AND NOT p.eliminado AND e.activo
        """,
        producto_id,
    )
    if not fila:
        raise HTTPException(404, "Producto no encontrado")
    return dict(fila)


@router.post("", status_code=201)
async def crear(body: PublicacionIn, user: dict = Depends(comerciante)):
    validar_horario(body.recogida_desde, body.caduca_en)
    validar_fotos(body.fotos)
    async with db.pool.acquire() as conn:
        if not await db.es_dueno(conn, body.establecimiento_id, user["id"]):
            raise HTTPException(403, "Ese establecimiento no es tuyo")
        pid = await conn.fetchval(
            """
            INSERT INTO productos
              (establecimiento_id, nombre, descripcion, categoria, imagen_url,
               precio_original, stock, caduca_en, fotos, recogida_desde)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING id
            """,
            body.establecimiento_id, body.nombre, body.descripcion, body.categoria,
            body.fotos[0] if body.fotos else body.imagen_url, body.precio_original, body.stock, body.caduca_en, body.fotos, body.recogida_desde,
        )
    return {"id": pid}


@router.put("/{producto_id}")
async def actualizar(producto_id: int, body: PublicacionUpdate, user: dict = Depends(comerciante)):
    datos = {k: v for k, v in body.model_dump(exclude_unset=True).items() if k in CAMPOS_EDITABLES}
    if not datos:
        raise HTTPException(400, "No mandaste nada para actualizar")

    if "fotos" in datos:
        if datos["fotos"] is None:
            raise HTTPException(422, "Fotografías inválidas")
        validar_fotos(datos["fotos"])
        datos["imagen_url"] = datos["fotos"][0] if datos["fotos"] else None
    if any(datos.get(k, True) is None for k in ("nombre", "precio_original", "stock", "caduca_en", "activo")):
        raise HTTPException(422, "Campo obligatorio vacío")
    if "caduca_en" in datos or "recogida_desde" in datos:
        previo = await db.pool.fetchrow("SELECT p.caduca_en, p.recogida_desde FROM productos p JOIN establecimientos e ON e.id=p.establecimiento_id WHERE p.id=$1 AND e.usuario_id=$2 AND NOT p.eliminado", producto_id, user["id"])
        if not previo:
            raise HTTPException(404, "Producto no encontrado o no es tuyo")
        validar_horario(datos.get("recogida_desde", previo["recogida_desde"]), datos.get("caduca_en", previo["caduca_en"]))
    sets = []
    args: list = [producto_id, user["id"]]
    for campo, valor in datos.items():
        args.append(valor)
        sets.append(f"{campo} = ${len(args)}")

    # el UPDATE ya valida que el producto sea de un local del usuario
    sql = f"""
        UPDATE productos p SET {', '.join(sets)}
        FROM establecimientos e
        WHERE p.id = $1 AND e.id = p.establecimiento_id AND e.usuario_id = $2 AND NOT p.eliminado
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
        UPDATE productos p SET activo = FALSE, eliminado = TRUE
        FROM establecimientos e
        WHERE p.id = $1 AND e.id = p.establecimiento_id AND e.usuario_id = $2 AND NOT p.eliminado
        RETURNING p.id
        """,
        producto_id, user["id"],
    )
    if not pid:
        raise HTTPException(404, "Producto no encontrado o no es tuyo")
    return {"id": pid, "eliminado": True}
