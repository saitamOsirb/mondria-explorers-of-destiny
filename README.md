# Mondria: Explorers of Destiny

Cliente web y servidor de Explorers extraídos de `mondria-chronicles` en `dde4d584`. El servidor Go sirve el cliente, valida sesiones propias y gestiona campañas, expediciones y la plaza por WebSocket. La plaza, la validación de comandos de expedición, la generación base de pisos y el cálculo de daño de Red Rescue se ejecutan en Go. Las reglas restantes de las expediciones usan Goja. Node y pnpm se usan para compilar el cliente TypeScript.

## Inicio local (Windows, sin Docker)

Con PostgreSQL nativo, Go y Node instalados, reutiliza la base `mondria_explorers` si ya existe. Crea el rol dedicado `explorers` y la base con ese propietario solo si faltan. Si la base existente pertenece a `postgres`, revisa el procedimiento de respaldo y permisos de la guía antes del primer arranque; el servidor aplica migraciones de esquema. Consulta la [guía y skill de instalación desde cero](.agents/skills/explorers-local-setup/SKILL.md) o el [agente de instalación](.github/agents/explorers-local-setup.agent.md) si aún no existen.

Desde la raíz:

```powershell
npm start
```

El lanzador comprueba Go y PostgreSQL, solicita la contraseña local si hace falta, instala pnpm 10 aislado en el perfil del usuario (sin Corepack), instala y compila el cliente y ejecuta el servidor Go. Abre `http://127.0.0.1:4001/`; detén el servidor con Ctrl+C. No hace falta instalar dependencias npm en la raíz.

Para arrancar con el cliente ya compilado:

```powershell
npm run start:fast
```

Usa el arranque normal tras cambiar el cliente. El lanzador respeta una cadena de conexión explícita en `MONDRIA_EXPLORERS_DATABASE_URL`; por defecto usa PostgreSQL en 127.0.0.1:5432, base `mondria_explorers` y usuario `explorers`. No crea bases ni cambia propietarios automáticamente. Para usar otra base, por ejemplo la base limpia `explorers`, ejecuta `npm start -- -PgDatabase explorers`. Para cambiar el rol, usa `-PgUser` (solo un rol con los permisos necesarios). No almacena contraseñas ni cambia el PATH global. Para otro puerto local: `npm start -- -PgPort 5433`. Google es opcional; consulta la sección Google OAuth local para configurarlo una sola vez. Para hot reload, mantén el servidor activo y ejecuta en otra terminal:

```powershell
$pnpm = "$env:LOCALAPPDATA\mondria-tools\pnpm\node_modules\.bin\pnpm.cmd"
& $pnpm --dir client dev --host 127.0.0.1 --port 5173 --strictPort
```

Abre `http://127.0.0.1:5173/`. Para otros sistemas o configuración manual, usa Go 1.27.5, Node 24 como referencia y pnpm 10: instala y compila con `pnpm --dir client install --frozen-lockfile` y `pnpm --dir client build`, configura el DSN y ejecuta `go run ./server` desde la raíz. Para recuperar partidas anteriores consulta la sección Platform opcional.

## Google OAuth local

El registro local funciona sin Google. El botón Google solo aparece si el cliente web recibe un Client ID al compilar. Para habilitarlo:

1. Usa el `.env` existente en la raíz; si no existe, copia `.env.example` a `.env`. También se admite `.env.local` como configuración de mayor prioridad.
2. Configura `GOOGLE_CLIENT_ID=TU_ID.apps.googleusercontent.com` con el Client ID OAuth de tipo aplicación web existente de Mondria. No uses el client secret.
3. En Google Cloud autoriza el origen JavaScript exacto `http://localhost:4001` (y `http://localhost:5173` si usas Vite). No incluyas rutas ni barras finales.
4. Ejecuta `npm start` para recompilar y abre `http://localhost:4001/`. No uses start:fast al cambiar el Client ID.

El lanzador busca primero GOOGLE_CLIENT_ID en el entorno del proceso, después en .env.local y finalmente en .env de la raíz. En cada archivo admite VITE_GOOGLE_CLIENT_ID como alternativa. Copia el ID seleccionado a ambas variables para Go y Vite e indica su origen en la consola sin imprimir el valor. Los archivos locales no se versionan. Para Vite en otra terminal, configura VITE_GOOGLE_CLIENT_ID con el mismo ID antes de iniciar el cliente. Google valida el ID token y Explorers crea su propia sesión; no requiere Mondria Games.

## Despliegue y pruebas

Compila con `go build -o explorers ./server` y distribuye el ejecutable con `client/dist`. Configura `EXPLORERS_WEB_DIR` para cambiar esa ruta, `EXPLORERS_ADDR` para cambiar la escucha y `MONDRIA_PUBLIC_ORIGINS` con los orígenes autorizados separados por comas. Registra el origen web en Google. Para Platform remoto usa HTTPS. El proxy frontal debe admitir WebSocket en `/explorers-campaign`. `/health` verifica PostgreSQL. La plaza mantiene los visitantes en memoria en una única instancia.

`go test ./...` valida las reglas de expedición y la plaza. Define `EXPLORERS_TEST_DATABASE_URL` únicamente con una base desechable para ejecutar también la prueba WebSocket con Platform simulado y PostgreSQL real.

## Servicio independiente

Para crear un servidor con PostgreSQL exclusivo y volumen persistente, define `EXPLORERS_DB_PASSWORD` y ejecuta `docker compose up --build -d`. El servicio escucha en 127.0.0.1:4001. Define `GOOGLE_CLIENT_ID` antes de compilar si quieres habilitar Google.

Las cuentas locales y de Google creadas aquí pertenecen a Explorers. Las sesiones duran siete días y se revocan al salir. Las cuentas propias utilizan identificadores desde 8000000000000000. Los números inferiores se reservan para partidas vinculadas a Platform.

## Platform opcional

Para reconocer una cookie compartida válida al iniciar sesión, configura `MONDRIA_PLATFORM_INTERNAL_URL` con la URL HTTPS de Platform o su dirección local HTTP. Explorers valida la identidad y emite su propia sesión. Para recuperar partidas antiguas debes importar las dos tablas de campaña en la base dedicada y acceder con la identidad original. Registrar un nombre igual o usar Google directamente crea una identidad independiente. El servidor no copia credenciales entre juegos.
## Pruebas históricas de Explorers

Las pruebas de `tests/compat/test` conservan referencias históricas de las reglas propias de Explorers. Sus módulos de apoyo se encuentran en `tests/compat/src` y se usan únicamente en esta suite. Las pruebas del servidor Go se ejecutan con `go test ./...`.

Con Node 24 y pnpm 10, ejecuta desde la raíz

```sh
pnpm --dir tests/compat install --frozen-lockfile
pnpm --dir tests/compat test
```

Usa una base desechable en `DUNGEON_TEST_DATABASE_URL` para las pruebas SQL. Las pruebas que requieren catálogos locales se omiten cuando faltan sus archivos. El flujo de GitHub Actions crea su propia base PostgreSQL temporal.
