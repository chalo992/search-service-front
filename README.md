# search-service-front

Panel en Next.js (App Router) + TypeScript para el backend `search-service-back` (NestJS).

## Qué permite hacer

- **Login con Google** (Single Sign On vía Auth0).
- **Sitios**: alta, edición, pausa/reanudación y baja. En el formulario se pueden **probar los scripts**
  (extractor y page resolver) contra una URL antes de guardar.
- **Crawling**: estado de la última corrida, próxima ejecución según la frecuencia del sitio, botón
  "Crawlear ahora" y refresco automático del estado.
- **Snapshots ("fotos")**: historial de corridas de cada sitio (páginas, documentos, errores, duración) y
  navegación por los documentos extraídos de cada foto.
- **Buscar**: búsqueda por keyphrase con la API Key (`GET /search`), resaltado de resultados y ejemplos para
  integrarlo en otros sitios.
- **Cuenta y API Key**: generar, regenerar y revocar la API Key de la cuenta.

## Levantar la aplicación completa (recomendado)

El front se levanta **junto con el back** desde el `docker-compose.yml` de
[search-service-back](https://github.com/chalo992/search-service-back): clonar los dos repos uno al lado
del otro y seguir los pasos de "Desde cero con Docker" de su README. Queda en http://localhost:3001.

En ese caso no hace falta `.env.local`: el compose le pasa al build la URL del gateway
(`http://localhost`) y los datos de Auth0.

## Desarrollo sin Docker

Con el back corriendo en http://localhost:3000 (`npm run start:dev` en el back):

```bash
npm install
cp .env.example .env.local   # ya trae los valores de Auth0 del proyecto
npm run dev                  # http://localhost:3001
```

## Variables de entorno

| Variable | Descripción |
|---|---|
| `NEXT_PUBLIC_API_URL` | URL del backend (por defecto `http://localhost:3000`) |
| `NEXT_PUBLIC_AUTH0_DOMAIN` | Dominio del tenant de Auth0 (sin `https://`) |
| `NEXT_PUBLIC_AUTH0_CLIENT_ID` | Client ID de la *Single Page Application* de Auth0 |
| `NEXT_PUBLIC_AUTH0_AUDIENCE` | Identifier de la API de Auth0 (= `AUTH0_AUDIENCE` del back) |
| `NEXT_PUBLIC_AUTH0_CONNECTION` | Opcional: `google-oauth2` para ir directo al login de Google |
| `NEXT_PUBLIC_AUTH_DISABLED` | Solo desarrollo: `true` entra sin login (el back necesita `AUTH_DISABLED=true`) |

## Configurar Auth0

1. **Applications → APIs → Create API**: Identifier = `https://search-service-api` (RS256).
2. **Applications → Create Application → Single Page Application**:
   - Allowed Callback URLs: `http://localhost:3001`
   - Allowed Logout URLs: `http://localhost:3001`
   - Allowed Web Origins: `http://localhost:3001`
   - Pestaña *Connections*: habilitar **google-oauth2**.
3. Copiar Domain y Client ID al `.env.local` del front, y Domain + Identifier al `.env` del back
   (`AUTH0_DOMAIN`, `AUTH0_AUDIENCE`).

## Roles

El rol (`user` / `admin`) lo define el back según la base de datos y llega en `GET /accounts/me`.
Los administradores ven en el menú la sección **Administración**:

- `/admin`: métricas globales y usuarios (buscar, filtrar por rol, habilitar/deshabilitar).
- `/admin/sites`: los sitios de todos los usuarios con su dueño (ver, crawlear, pausar, editar).

El front solo muestra u oculta opciones: la protección real está en el back (403 para quien no es admin).
Para crear un admin, ver la sección *Roles* del README del back.

## Rutas

| Ruta | Pantalla |
|---|---|
| `/sites` | Panel de sitios con estado del crawler |
| `/sites/new` | Alta de sitio (con prueba de scripts) |
| `/sites/[id]` | Detalle del sitio e historial de snapshots |
| `/sites/[id]/edit` | Edición del sitio |
| `/snapshots/[id]` | Documentos extraídos en un snapshot |
| `/search` | Búsqueda con API Key |
| `/account` | Perfil y gestión de la API Key |
| `/admin` | (admin) Métricas y usuarios |
| `/admin/sites` | (admin) Sitios de todos los usuarios |
