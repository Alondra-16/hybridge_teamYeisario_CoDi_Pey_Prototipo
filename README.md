# BiteBack 🍽️♻️
Plataforma de rescate de excedentes de alimentos conectando comercios locales con consumidores mediante pagos digitales inmediatos vía CoDi.

**Equipo:** Unknowns bin — PEY HACKATÓN MÉXICO 2026

---

## 🔗 Enlaces del Proyecto
- **Aplicación Web (Frontend - Vercel):** https://bite-back-chi.vercel.app
- **Documentación API Principal (Backend/Swagger - Azure):** https://biteback-api-buc5ezbnfrgjd8bk.brazilsouth-01.azurewebsites.net/docs
- **Documentación Microservicio Pagos CoDi / Pey:** https://biteback-codi-gze4e3frh8hvapen.brazilsouth-01.azurewebsites.net/docs
- **Video Demo:** https://www.youtube.com/watch?v=i1zN787DCck

---

## 🧪 Instrucciones para Jueces (Cómo probar la app)

### 1. Credenciales de Prueba (Cuentas Demo)
Para evitar el registro manual, puedes iniciar sesión directamente con estas cuentas precargadas (también es posible registrar cuentas nuevas):
- **Rol Consumidor:**
  - **Correo:** `cliente.demo@biteback.mx`
  - **Contraseña:** `DemoBite2026!`
- **Rol Comerciante / Vendedor (Panadería y Café La Espiga — ID 5):**
  - **Correo:** `vendedor.demo@biteback.mx`
  - **Contraseña:** `DemoBite2026!`

### 2. Flujo de Compra y Simulación de Pago CoDi
1. Entra a la aplicación web e inicia sesión con la cuenta de **Consumidor**.
2. Explora el catálogo de **Panadería y Café La Espiga** y agrega uno o varios productos al carrito.
3. Procede al pago para generar la orden, el código **QR CoDi** (vía **Pey API**) y su número de referencia (`numRef` de 7 dígitos).
4. **Simulación sin transferencia bancaria real:** Aunque la integración soporta pagos reales con cualquier app bancaria mexicana, habilitamos un endpoint de prueba para confirmar el webhook al instante:
   - Abre el Swagger en: https://biteback-codi-gze4e3frh8hvapen.brazilsouth-01.azurewebsites.net/docs
   - Despliega el endpoint `POST /pagos/simular`, haz clic en **Try it out**, deja únicamente el campo `num_ref` con los 7 dígitos mostrados junto a tu QR (elimina `cobro_id`) y presiona **Execute**:
     ```json
     {
       "num_ref": "1234567"
     }
     ```
5. Regresa a la app: el estado cambiará automáticamente a **Pago Confirmado** y mostrará el **Código de Recolección** único para entregar en tienda.
6. *(Opcional)* Inicia sesión con la cuenta de **Comerciante** (`vendedor.demo@biteback.mx`) para ver el pedido pagado en su panel y validar la entrega.

---

## 🛠️ Arquitectura y Stack Tecnológico
- **Frontend:** React 19, Vite, Geoapify Maps API (alojado en Vercel).
- **Backend & Microservicio de Pagos:** Python, FastAPI, Uvicorn, Pydantic, HTTPX (alojado en Microsoft Azure App Service).
- **Base de Datos:** PostgreSQL con extensión `pg_trgm` (alojado en Azure Database for PostgreSQL).
- **Pagos:** CoDi (Cobro Digital) mediante Pey API (`https://api.pey.mx`) y Webhooks en tiempo real.

---

## ⚙️ Instalación Local (Opcional)
1. Clona el repositorio y crea un entorno virtual de Python.
2. Instala dependencias: `pip install -r requirements.txt` (backend) y `npm install` (frontend).
3. Duplica `.env.example` a `.env` y completa tus credenciales (`DATABASE_URL`, `PEY_API_KEY`, `VITE_GEOAPIFY_KEY`).
4. Inicia los servidores con `uvicorn main:app --reload` y `npm run dev`.
---

## 📦 Declaración de Componentes Previos y de Terceros

### 1. Declaración de Código Previo Propio
Queremos dejar constancia de que todo el código fuente de BiteBack lo escribimos desde cero durante las horas oficiales del hackatón. Esto incluye tanto la lógica de negocio y el diseño de la base de datos como los endpoints del servidor, el microservicio de cobros con CoDi/Pey y toda la interfaz web.

No reciclamos ni reutilizamos proyectos o código previo de nuestro equipo; lo único pregenerado que usamos como punto de partida fue la plantilla básica de `create-vite` para arrancar el proyecto en React.

### 2. Librerías, Frameworks y Servicios de Terceros
Para el desarrollo, ejecución y despliegue de la aplicación se emplearon las siguientes herramientas de código abierto, APIs y servicios externos, respetando sus licencias y términos de uso:

#### Backend Principal y Microservicio de Pagos CoDi/Pey
- **Python 3.x:** Lenguaje de programación principal tanto del backend (`backend/`) como del microservicio de pagos (`main.py`, `pagos.py`, `endpoint.py`, `Generar_QR.py`).
- **FastAPI (`0.115.6`):** Nos sirvió para levantar las APIs REST y recibir los webhooks de confirmación.
- **Uvicorn (`0.34.0`):** Servidor ASGI para la ejecución de ambos servicios.
- **Pydantic (`2.10.4`):** Lo usamos para validar y serializar los esquemas de datos que entran y salen de la API.
- **HTTPX (`0.28.1`):** Cliente HTTP asíncrono empleado para la comunicación entre el backend, el microservicio de pagos y la API de Pey.
- **Requests:** Lo empleamos dentro de `Generar_QR.py` y `endpoint.py` para hacer peticiones directas a Pey y enviar notificaciones de webhook hacia nuestro backend.
- **python-dotenv (`1.0.1`):** Manejo seguro de nuestras variables de entorno y llaves de acceso.
- **PyJWT (`2.10.1`):** Generación y verificación de tokens JWT (`HS256`) para autenticación y control de acceso por roles.
- **bcrypt (`4.2.1`):** Cifrado y verificación segura de contraseñas de usuarios.
- **qrcode y Pillow (`pillow`):** Con estas dos librerías generamos las imágenes de los códigos QR de CoDi en formato PNG y Base64 dentro de `Generar_QR.py`.

#### Frontend
- **React (`^19.3.1`) y React DOM (`^19.3.1`):** Biblioteca principal para la construcción de la interfaz de usuario (incluyendo portales con `createPortal`).
- **Vite (`^8.4.0`) y `@vitejs/plugin-react` (`^6.3.0`):** Nuestro entorno de desarrollo y empaquetado web.
- **React Router DOM (`^7.18.7`):** Enrutamiento del lado del cliente (SPA) para las vistas de consumidor y vendedor.
- **CSS puro modular (sin framework CSS):** Escribimos nuestras propias hojas de estilo por página y componente, usando variables CSS para soportar modo claro y oscuro (`DarkMode.css`).
- **qrcode.react (`^4.2.0`):** Generación y renderizado de códigos QR en SVG para comprobantes y códigos de recolección (`Carrito.jsx` y `Home.jsx`).
- **jsQR (`^1.4.0`):** Lectura y decodificación de códigos QR desde la cámara web en el panel del vendedor (`EscanerQR.jsx`).
- **Leaflet (`^1.9.4`) y React-Leaflet (`^5.0.0`):** Mapas interactivos para la selección y visualización de ubicación de establecimientos (`MapaUbicacion.jsx`).
- **Lucide React (`^1.89.0`):** Paquete de iconos SVG que usamos en toda la interfaz.
- **APIs Web nativas del navegador:** Fetch API (consumo de los endpoints REST), **MediaDevices** (`getUserMedia`) y **Canvas API** (escaneo QR y captura/compresión de fotografías en cliente) y **Geolocation API** (ubicación del establecimiento en `MapaUbicacion.jsx`).
- **ESLint (`^10.15.0`) y plugins (`@eslint/js`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`):** Para mantener el código limpio y detectar errores mientras desarrollábamos.

#### Base de Datos
- **PostgreSQL (con extensión `pg_trgm`):** Nuestro motor de base de datos relacional. Aprovechamos la extensión de trigramas para mejorar la búsqueda de productos (`backend/schema.sql`).
- **asyncpg (`0.30.0`):** Driver asíncrono de PostgreSQL utilizado con consultas SQL directas (sin ORM).

#### APIs, Servicios Externos y Recursos de Terceros
- **API de Pey (`https://api.pey.mx`):** Pasarela de pagos utilizada para la generación de cobros mediante CoDi (QR y notificaciones Push), enlaces de pago y recepción de confirmación vía webhooks.
- **OpenStreetMap (`tile.openstreetmap.org`):** Proveedor de los mapas base (tiles) que cargamos dentro de Leaflet.
- **Geoapify Geocoding API (`api.geoapify.com`):** Servicio que usamos para convertir direcciones en coordenadas y viceversa dentro de `MapaUbicacion.jsx`.
- **Google Fonts (`fonts.googleapis.com`):** Tipografías **DM Sans** (`index.css`) e **Inter** (`HomeVendedor.css`).
- **Unsplash (`unsplash.com`):** Banco de fotografías libres de derechos utilizado para ilustrar los productos de prueba (demo) cargados en la plataforma.
- **Canva:** Herramienta de diseño empleada para crear recursos gráficos e identidad visual propios de la interfaz (logotipos `BiteBackClaro.png` y `BiteBackOscuro.png`).
- **ElevenLabs:** Utilizado exclusivamente para generar la narración de voz (text-to-speech) del video de demostración del proyecto (no integrado en el código de la aplicación).

#### Infraestructura y Despliegue
- **Hospedaje Backend (API principal y microservicio de pagos CoDi):** Microsoft Azure App Service (`*.azurewebsites.net`).
- **Hospedaje Base de Datos:** Azure Database for PostgreSQL.
- **Hospedaje Frontend:** Vercel.
- **Control de Versiones:** Git y GitHub.
