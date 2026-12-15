# Declaración de Componentes Previos y de Terceros

**Equipo:** Unknowns bin
**Proyecto:** BiteBack
**Hackatón:** Pey | Hackatón México 2026

**Fecha:** 15/12/2026

## 1. Declaración de Código Previo Propio
Queremos dejar constancia de que todo el código fuente de BiteBack lo escribimos desde cero durante las horas oficiales del hackatón. Esto incluye tanto la lógica de negocio y el diseño de la base de datos como los endpoints del servidor, el microservicio de cobros con CoDi/Pey y toda la interfaz web.

No reciclamos ni reutilizamos proyectos o código previo de nuestro equipo, lo único pregenerado que usamos como punto de partida fue la plantilla básica de `create-vite` para arrancar el proyecto en React.

---

## 2. Librerías, Frameworks y Servicios de Terceros
Para el desarrollo, ejecución y despliegue de la aplicación se emplearon las siguientes herramientas de código abierto, APIs y servicios externos, respetando sus licencias y terminos de uso:

### Backend Principal y Microservicio de Pagos CoDi/Pey
* **Python 3.x:** Lenguaje de programación principal tanto del backend (`backend/`) como del microservicio de pagos (`main.py`, `pagos.py`, `endpoint.py`, `Generar_QR.py`).
* **FastAPI (`0.115.6`):** Nos sirvió para levantar las APIs REST y recibir los webhooks de confirmacion.
* **Uvicorn (`0.34.0`):** Servidor ASGI para la ejecución de ambos servicios.
* **Pydantic (`2.10.4`):** Lo usamos para validar y serializar los esquemas de datos que entran y salen de la API.
* **HTTPX (`0.28.1`):** Cliente HTTP asíncrono empleado para la comunicación entre el backend, el microservicio de pagos y la API de Pey.
* **Requests:** Lo empleamos dentro de `Generar_QR.py` y `endpoint.py` para hacer peticiones directas a Pey y enviar notificaciones de webhook hacia nuestro backend.
* **python-dotenv (`1.0.1`):** Manejo de forma segura nuestras variables de entorno y llaves de acceso.
* **PyJWT (`2.10.1`):** Generacion y verificación de tokens JWT (`HS256`) para autenticación y control de acceso por roles.
* **bcrypt (`4.2.1`):** Cifrado y verificación segura de contraseñas de usuarios.
* **qrcode y Pillow (`pillow`):** Con estas dos generamos las imágenes de los códigos QR de CoDi en formato PNG y Base64 dentro de `Generar_QR.py`.

### Frontend
* **React (`^19.3.1`) y React DOM (`^19.3.1`):** Biblioteca principal para la construcción de la interfaz de usuario.
* **Vite (`^8.4.0`) y `@vitejs/plugin-react` (`^6.3.0`):** Nuestro entorno de desarrollo y empaquetado web.
* **React Router DOM (`^7.18.7`):** Enrutamiento del lado del cliente (SPA) para las vistas de consumidor y vendedor.
* **CSS puro modular (sin framework CSS):** Escribimos nuestras propias hojas de estilo por página y componente, usando variables CSS para soportar modo claro y oscuro (`DarkMode.css`).
* **qrcode.react (`^4.2.0`):** Generación y renderizado de codigos QR en SVG para comprobantes y códigos de recolección (`Carrito.jsx` y `Home.jsx`).
* **jsQR (`^1.4.0`):** Lectura y decodificación de códigos QR desde la cámara web en el panel del vendedor (`EscanerQR.jsx`).
* **Leaflet (`^1.9.4`) y React-Leaflet (`^5.0.0`):** Mapas interactivos para la selección y visualización de ubicación de establecimientos (`MapaUbicacion.jsx`).
* **Lucide React (`^1.89.0`):** Paquete de iconos SVG que usamos en toda la interfaz.
* **Fetch API (nativa del navegador):** Consumo de los endpoints REST del backend y del microservicio de pagos.
* **ESLint (`^10.15.0`) y plugins (`@eslint/js`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`):** Para mantener el código limpio y detectar errores mientras desarrollábamos.

### Base de Datos
* **PostgreSQL (con extensión `pg_trgm`):** Nuestro motor de base de datos relacional. Aprovechamos la extensión de trigramas para mejorar la búsqueda de productos (`backend/schema.sql`).
* **asyncpg (`0.30.0`):** Driver asíncrono de PostgreSQL utilizado con consultas SQL directas (sin ORM).

### APIs, Servicios Externos y Recursos de Terceros
* **API de Pey (`https://api.pey.mx`):** Pasarela de pagos utilizada para la generación de cobros mediante CoDi (QR y notificaciones Push), enlaces de pago y recibir confirmación vía webhooks.
* **OpenStreetMap (`tile.openstreetmap.org`):** Proveedor de los mapas base (tiles) que cargamos dentro de Leaflet.
* **Geoapify Geocoding API (`api.geoapify.com`):** Servicio que usamos para convertir direcciones en coordenadas y viceversa dentro de `MapaUbicacion.jsx`.
* **Google Fonts (`fonts.googleapis.com`):** Tipografías **DM Sans** (`index.css`) e **Inter** (`HomeVendedor.css`).
 * **Canva (y recursos gráficos de prueba):** Lo usamos para diseñar elementos visuales de la interfaz y preparar imágenes de muestra para los productos demo cargados en la plataforma, respetando las licencias de uso de sus elementos.

### Infraestructura y Despliegue
* **Hospedaje Backend (API principal y microservicio de pagos CoDi):** Microsoft Azure App Service (`*.azurewebsites.net`).
* **Hospedaje Base de Datos:** Azure Database for PostgreSQL.
* **Hospedaje Frontend:** Vercel
* **Control de Versiones:** Git y GitHub.
