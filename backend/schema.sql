-- correr: psql -U postgres -c "CREATE DATABASE excedentes;"
--         psql -U postgres -d excedentes -f schema.sql

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE usuarios (
    id BIGSERIAL PRIMARY KEY,
    nombre TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    rol TEXT NOT NULL CHECK (rol IN ('comprador', 'comerciante')),
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE establecimientos (
    id BIGSERIAL PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    direccion TEXT NOT NULL,
    telefono TEXT,
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_est_usuario ON establecimientos(usuario_id);

CREATE TABLE productos (
    id BIGSERIAL PRIMARY KEY,
    establecimiento_id BIGINT NOT NULL REFERENCES establecimientos(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    descripcion TEXT,
    categoria TEXT,
    imagen_url TEXT,
    precio_original NUMERIC(10,2) NOT NULL CHECK (precio_original > 0),
    stock INT NOT NULL CHECK (stock >= 0),
    caduca_en TIMESTAMPTZ NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- el catalogo solo mira lo que tiene stock
CREATE INDEX idx_prod_catalogo ON productos(caduca_en) WHERE activo AND stock > 0;
CREATE INDEX idx_prod_est ON productos(establecimiento_id);
CREATE INDEX idx_prod_nombre ON productos USING gin (nombre gin_trgm_ops);

CREATE TABLE pedidos (
    id BIGSERIAL PRIMARY KEY,
    comprador_id BIGINT NOT NULL REFERENCES usuarios(id),
    establecimiento_id BIGINT NOT NULL REFERENCES establecimientos(id),
    estado TEXT NOT NULL DEFAULT 'pendiente_pago'
        CHECK (estado IN ('pendiente_pago', 'pagado', 'recogido', 'cancelado', 'expirado')),
    total NUMERIC(10,2) NOT NULL,
    codigo_recoleccion VARCHAR(8) UNIQUE,
    referencia_pago TEXT,
    expira_en TIMESTAMPTZ NOT NULL,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    pagado_en TIMESTAMPTZ,
    recogido_en TIMESTAMPTZ
);
CREATE INDEX idx_ped_comprador ON pedidos(comprador_id, id DESC);
CREATE INDEX idx_ped_est ON pedidos(establecimiento_id, estado);
CREATE INDEX idx_ped_pendientes ON pedidos(expira_en) WHERE estado = 'pendiente_pago';

CREATE TABLE pedido_items (
    id BIGSERIAL PRIMARY KEY,
    pedido_id BIGINT NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    producto_id BIGINT NOT NULL REFERENCES productos(id),
    cantidad INT NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(10,2) NOT NULL,
    descuento_pct INT NOT NULL
);
CREATE INDEX idx_items_pedido ON pedido_items(pedido_id);

-- descuento dinamico: entre mas cerca de caducar, mas barato
CREATE OR REPLACE FUNCTION descuento_actual(caduca TIMESTAMPTZ) RETURNS INT AS $$
    SELECT CASE
        WHEN caduca - now() <= interval '2 hours' THEN 70
        WHEN caduca - now() <= interval '5 hours' THEN 50
        ELSE 30
    END;
$$ LANGUAGE sql STABLE;

CREATE TABLE IF NOT EXISTS carrito_items (
    id BIGSERIAL PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    producto_id BIGINT NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
    cantidad INT NOT NULL CHECK (cantidad > 0),
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (usuario_id, producto_id)
);
CREATE INDEX IF NOT EXISTS idx_carrito_usuario ON carrito_items(usuario_id);
BEGIN;
ALTER TABLE productos ADD COLUMN IF NOT EXISTS fotos TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE productos ADD COLUMN IF NOT EXISTS recogida_desde TIMESTAMPTZ;
ALTER TABLE productos ADD COLUMN IF NOT EXISTS eliminado BOOLEAN NOT NULL DEFAULT FALSE;
COMMIT;
