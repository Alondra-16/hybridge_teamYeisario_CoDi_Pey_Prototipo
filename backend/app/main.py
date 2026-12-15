import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import db
from .config import FRONTEND_ORIGINS
from .routers import auth, carrito, establecimientos, pagos, pedidos, productos


async def limpiar_expirados():
    # cada 30s soltamos los pedidos que no se pagaron a tiempo
    while True:
        try:
            async with db.pool.acquire() as conn:
                async with conn.transaction():
                    filas = await conn.fetch(
                        """
                        UPDATE pedidos SET estado = 'expirado'
                        WHERE estado = 'pendiente_pago' AND expira_en < now()
                        RETURNING id
                        """
                    )
                    for f in filas:
                        await db.liberar_stock(conn, f["id"])
        except Exception as e:
            print("error limpiando pedidos:", e)
        await asyncio.sleep(30)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await db.conectar()
    tarea = asyncio.create_task(limpiar_expirados())
    yield
    tarea.cancel()
    await db.cerrar()


app = FastAPI(title="API Excedentes", version="1.0", lifespan=lifespan)

origins = (
    ["*"]
    if FRONTEND_ORIGINS.strip() == "*"
    else [o.strip() for o in FRONTEND_ORIGINS.split(",") if o.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
app.include_router(establecimientos.router, prefix="/api/establecimientos", tags=["Establecimientos"])
app.include_router(productos.router, prefix="/api/productos", tags=["Productos"])
app.include_router(pedidos.router, prefix="/api/pedidos", tags=["Pedidos"])
app.include_router(pagos.router, prefix="/api/pagos", tags=["Pagos (uso interno)"])
app.include_router(carrito.router, prefix="/api/carrito", tags=["Carrito"])


@app.get("/api/health")
async def health():
    return {"ok": True}