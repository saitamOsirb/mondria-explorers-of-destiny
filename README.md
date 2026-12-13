# Mondria: Explorers of Destiny

Cliente web y servidor de Explorers extraídos de `mondria-chronicles` en `dde4d584`. El servidor Go sirve el cliente, valida sesiones propias y gestiona campañas, expediciones y la plaza por WebSocket. La plaza, la validación de comandos de expedición, la generación base de pisos y el cálculo de daño de Red Rescue se ejecutan en Go. Las reglas restantes de las expediciones usan Goja. Node y pnpm se usan para compilar el cliente TypeScript.

## Inicio local

Para Windows con PostgreSQL instalado directamente, sigue la [guía y skill de instalación desde cero](.agents/skills/explorers-local-setup/SKILL.md). El [agente de instalación](.github/agents/explorers-local-setup.agent.md) cubre las dependencias, creación de base y rol, arranque, validaciones y diagnóstico. No se requiere Docker ni Mondria Games para esta modalidad.

Desde la raíz, con Go 1.27.5, Node, pnpm 10 y PostgreSQL instalados, prepara una base de datos para Explorers. El usuario de la base necesita permiso para inicializar `server/schema.sql`. Para recuperar partidas existentes usa las dos tablas `mondria_explorers_campaigns` y `mondria_explorers_campaign_expeditions` conservando los identificadores de cuenta de Platform.

```powershell
$env:GOOGLE_CLIENT_ID = '<ID web de Google de Explorers>'
$env:VITE_GOOGLE_CLIENT_ID = $env:GOOGLE_CLIENT_ID
corepack pnpm@10 --dir client install --frozen-lockfile
corepack pnpm@10 --dir client build
$env:MONDRIA_EXPLORERS_DATABASE_URL = 'postgres://usuario:clave@127.0.0.1:5432/explorers'
go run ./server
```

Abre `http://127.0.0.1:4001/`. El registro local funciona con PostgreSQL. Para Google, registra el origen en Google y usa el mismo ID de cliente en el servidor y al compilar la web. Para desarrollo del cliente usa `corepack pnpm@10 --dir client dev` con el servidor Go en ejecución.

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
