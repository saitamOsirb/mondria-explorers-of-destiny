# Mondria: Explorers of Destiny

Cliente web y servidor de Explorers extraídos de `mondria-chronicles` en `dde4d584`. El servidor Go sirve el cliente, valida la sesión con Mondria Platform y gestiona campañas, expediciones y la plaza por WebSocket. El binario incluye las reglas existentes de mazmorras y los datos de la plaza en `server/rules.js`, ejecutados con Goja. Node y pnpm se usan para compilar el cliente TypeScript.

## Inicio local

Desde la raíz, con Go 1.27.5, Node, pnpm 10 y PostgreSQL instalados, prepara una base de datos para Explorers. El usuario de la base necesita permiso para inicializar `server/schema.sql`. Para recuperar partidas existentes usa las dos tablas `mondria_explorers_campaigns` y `mondria_explorers_campaign_expeditions` conservando los identificadores de cuenta de Platform.

```powershell
$env:VITE_GOOGLE_CLIENT_ID = '<ID web de Google registrado en Platform>'
corepack pnpm@10 --dir client install --frozen-lockfile
corepack pnpm@10 --dir client build
$env:MONDRIA_EXPLORERS_DATABASE_URL = 'postgres://usuario:clave@127.0.0.1:5432/explorers'
$env:MONDRIA_PLATFORM_INTERNAL_URL = 'http://127.0.0.1:4004'
go run ./server
```

Abre `http://127.0.0.1:4001/`. Platform debe estar disponible para Google y cuentas locales. Para desarrollo del cliente usa `corepack pnpm@10 --dir client dev` con el servidor Go en ejecución.

## Despliegue y pruebas

Compila con `go build -o explorers ./server` y distribuye el ejecutable con `client/dist`. Configura `EXPLORERS_WEB_DIR` para cambiar esa ruta, `EXPLORERS_ADDR` para cambiar la escucha y `MONDRIA_PUBLIC_ORIGINS` con los orígenes autorizados separados por comas. Registra los mismos orígenes en Platform y Google. Para Platform remoto usa HTTPS. El proxy frontal debe admitir WebSocket en `/explorers-campaign`. `/health` verifica PostgreSQL. La plaza mantiene los visitantes en memoria en una única instancia.

`go test ./...` valida las reglas de expedición y la plaza. Define `EXPLORERS_TEST_DATABASE_URL` únicamente con una base desechable para ejecutar también la prueba WebSocket con Platform simulado y PostgreSQL real.
