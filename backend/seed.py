import asyncio
import sys
from datetime import datetime, timedelta, timezone

import asyncpg
import bcrypt

from app.config import DATABASE_URL

PASSWORD = "123456"  # la misma para todos los usuarios de prueba


def hash_pw(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt(rounds=10)).decode()


async def main():
    reset = "--reset" in sys.argv
    conn = await asyncpg.connect(DATABASE_URL)

    if reset:
        # ojo: borra TODO, solo usar en desarrollo
        await conn.execute(
            "TRUNCATE pedido_items, pedidos, productos, establecimientos, usuarios RESTART IDENTITY CASCADE"
        )
        print("Tablas limpiadas")

    ya = await conn.fetchval("SELECT COUNT(*) FROM usuarios WHERE email = 'panaderia@demo.com'")
    if ya:
        print("Los datos de prueba ya existen. Usa: python seed.py --reset")
        await conn.close()
        return

    ahora = datetime.now(timezone.utc)
    h = hash_pw(PASSWORD)

    async with conn.transaction():
        # usuarios
        ids = {}
        usuarios = [
            ("Panadería La Espiga", "panaderia@demo.com", "comerciante"),
            ("Restaurante Doña Chela", "restaurante@demo.com", "comerciante"),
            ("Ana Comprador", "ana@demo.com", "comprador"),
            ("Luis Comprador", "luis@demo.com", "comprador"),
        ]
        for nombre, email, rol in usuarios:
            ids[email] = await conn.fetchval(
                "INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ($1, $2, $3, $4) RETURNING id",
                nombre, email, h, rol,
            )

        # establecimientos
        est_pan = await conn.fetchval(
            """
            INSERT INTO establecimientos (usuario_id, nombre, direccion, telefono, lat, lng)
            VALUES ($1, 'Panadería La Espiga', 'Av. Juárez 120, Centro', '5551230001', 19.4326, -99.1332)
            RETURNING id
            """,
            ids["panaderia@demo.com"],
        )
        est_res = await conn.fetchval(
            """
            INSERT INTO establecimientos (usuario_id, nombre, direccion, telefono, lat, lng)
            VALUES ($1, 'Restaurante Doña Chela', 'Calle Hidalgo 45, Centro', '5551230002', 19.4350, -99.1410)
            RETURNING id
            """,
            ids["restaurante@demo.com"],
        )

        # (est, nombre, descripcion, categoria, precio, stock, horas para caducar)
        # las horas van variadas para ver los tres niveles de descuento
        productos = [
            (est_pan, "Pan dulce surtido (6 pzas)", "Conchas, orejas y cuernitos del día", "panaderia", 60, 12, 8),
            (est_pan, "Baguette artesanal", "Horneada esta mañana", "panaderia", 45, 8, 4),
            (est_pan, "Pastel de tres leches (rebanada)", "Rebanadas individuales", "postres", 55, 6, 1.5),
            (est_pan, "Bolillos (10 pzas)", "Bolsa de bolillos", "panaderia", 35, 20, 6),
            (est_res, "Comida corrida del día", "Sopa, guisado y arroz", "comida", 90, 10, 3),
            (est_res, "Tacos de guisado (5 pzas)", "Surtidos, con salsa", "comida", 70, 15, 1),
            (est_res, "Ensalada fresca", "Lechuga, jitomate y aderezo", "saludable", 50, 7, 5.5),
            (est_res, "Caldo de pollo", "Porción individual", "comida", 65, 9, 2.5),
            (est_res, "Agua de horchata (1 L)", "Preparada hoy", "bebidas", 30, 14, 7),
        ]
        for est, nombre, desc, cat, precio, stock, horas in productos:
            await conn.execute(
                """
                INSERT INTO productos
                  (establecimiento_id, nombre, descripcion, categoria, precio_original, stock, caduca_en)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                """,
                est, nombre, desc, cat, precio, stock, ahora + timedelta(hours=horas),
            )

    await conn.close()

    print("Listo, datos de prueba creados.")
    print(f"Contraseña de todos: {PASSWORD}")
    print("Comerciantes: , ")
    print("Compradores:  , ")


asyncio.run(main())
