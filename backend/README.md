# Backend - Excedentes (rol 2)

API en FastAPI + PostgreSQL (asyncpg).

## Arrancar

```
python -m venv venv
venv\Scripts\activate        # Linux/Mac: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env       # y editar los datos
psql -U postgres -c "CREATE DATABASE excedentes;"
psql -U postgres -d excedentes -f schema.sql
python seed.py               # datos de prueba (opcional)
uvicorn app.main:app --reload
```

Documentación de todos los endpoints: http://localhost:8000/docs

## Notas para el equipo

- Los frontends mandan `Authorization: Bearer <token>` (sale de `/api/auth/login`).
- Pagos usa el header `X-API-Key` (valor de `API_KEY_PAGOS` en el .env).
- Flujo: `POST /api/pedidos` -> pago -> `POST /api/pagos/confirmar` -> código de recolección -> `POST /api/pedidos/validar-codigo`.
- Los pedidos sin pagar se liberan solos a los 10 min (`MINUTOS_RESERVA`).
- Descuento dinámico en la función `descuento_actual` de `schema.sql`.
- 
