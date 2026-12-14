---
name: explorers-local-setup
description: Instala, configura, ejecuta y diagnostica Mondria Explorers of Destiny desde cero en Windows PowerShell con PostgreSQL nativo, Go y Vite, sin Docker ni dependencia de Mondria Games.
---

# Instalación local de Explorers

Usa esta guía para instalar o ejecutar este repositorio, configurar su base de datos, solucionar errores de arranque o enseñar a un desarrollador nuevo. Responde en español y proporciona comandos PowerShell listos para copiar. No supongas que la instalación local ya se ejecutó.

## Arranque recomendado (Windows)

Con Go, Node y PostgreSQL instalados, y el rol explorers y la base mondria_explorers disponibles con permisos correctos, la vía predeterminada es `npm start` desde la raíz. El lanzador `start.ps1` comprueba dependencias, solicita la contraseña sin guardarla, instala pnpm 10 aislado, compila el cliente y ejecuta Go. No requiere Corepack, PATH global de pnpm ni npm install en la raíz. Para reutilizar el cliente compilado, usa `npm run start:fast`. Consulta `/health` y prueba el registro local. Usa los pasos manuales de esta guía solo si falta la base o hay un fallo que diagnosticar.

## Reglas del agente

- Antes de dar comandos, revisa README.md, server/go.mod, client/package.json, client/vite.config.ts, server/src/main.go, server/src/app/bootstrap.go, server/src/persistence/schema.sql y server/src/auth/service.go en la revisión actual. Si cambian versiones, rutas, puertos o variables, prevalece el código actual.
- Windows y PostgreSQL instalado directamente en el equipo son el entorno predeterminado. No instales ni uses Docker, WSL o una segunda instancia de PostgreSQL salvo solicitud explícita. No reinstales herramientas que ya funcionan.
- Mantén Explorers independiente: no requieras Mondria Chronicles, Mondria Games ni Google para registro local. Reutiliza la base existente mondria_explorers; no crees otra si ya existe ni reutilices bases de otros juegos.
- No pidas contraseñas en el chat; usa el prompt de psql y Read-Host -AsSecureString localmente. No guardes secretos en Git, archivos de ejemplo, logs o comandos literales. No uses DROP, TRUNCATE, reset de Git, cambios de pg_hba.conf a trust o cambios de firewall como solución automática.
- Entrega el flujo completo en una respuesta, con puntos de comprobación, sin pedir confirmaciones repetidas. Si solo puedes leer el repositorio remoto, distingue instrucciones de acciones realmente ejecutadas.
- Go carga server/.env y server/.env.local desde la raíz, sin reemplazar variables del proceso. Vite carga sus propios archivos en client. Nunca mezcles secretos del servidor en archivos del cliente. Usa los scripts existentes de package.json raíz para el arranque; las dependencias del cliente siguen en client.

## 1. Comprobar herramientas y obtener el código

```powershell
git --version
go version
node --version
pnpm --version
Get-Service *postgres* | Format-Table Name, Status
```

Para herramientas faltantes: instala Git, Go y Node mediante winget (Git.Git, GoLang.Go, OpenJS.NodeJS.LTS), verificando después versiones contra server/go.mod y el Dockerfile. En la revisión de referencia se usan Go 1.27.5, Node 24 y pnpm 10. Si falta pnpm o aparece MODULE_NOT_FOUND de corepack/dist/pnpm.js o EEXIST de pnpm.cmd, usa npm start: instala una copia aislada sin tocar los shims globales. Para diagnóstico manual usa la ruta explícita $env:LOCALAPPDATA\mondria-tools\pnpm\node_modules\.bin\pnpm.cmd. Si Go instalado es anterior, comprueba GOTOOLCHAIN con go env GOTOOLCHAIN y el error real antes de sugerir una actualización. No afirmes que una versión está disponible sin verificarlo.

```powershell
cd "$HOME\OneDrive\Escritorio\developer"
git clone https://github.com/saitamOsirb/mondria-explorers-of-destiny.git
cd mondria-explorers-of-destiny
git branch --show-current
```

Si el repositorio existe, entra en él, revisa git status --short y usa git pull --ff-only origin main cuando estés en main. No borres cambios locales.

## 2. PostgreSQL nativo

Usa el servidor instalado. El puerto habitual es 5432, pero comprueba el puerto real y no cambies la configuración global sin necesidad. Si el servicio está detenido, identifica su nombre exacto con Get-Service *postgres* y usa Start-Service con permisos adecuados.

```powershell
$PgPort = 5432
Test-NetConnection 127.0.0.1 -Port $PgPort
Get-Command psql -ErrorAction SilentlyContinue
```

Si psql no está en PATH, localiza el ejecutable en la instalación existente:

```powershell
Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty FullName
```

Elige la ruta correspondiente a tu instalación; ejecuta con el operador & de PowerShell, o agrega su carpeta bin al PATH de esta sesión. Si se instaló en otra ruta, usa esa ubicación o pgAdmin.

Conecta como administrador (postgres es el nombre habitual, sustituir si es distinto):

```powershell
psql -h 127.0.0.1 -p $PgPort -U postgres -d postgres -W
```

Dentro de psql comprueba las bases y roles existentes:

```sql
\du
\l
```

Solo si el rol no existe:

```sql
CREATE ROLE explorers LOGIN;
\password explorers
```

Solo si la base no existe:

```sql
CREATE DATABASE mondria_explorers OWNER explorers;
```

Si ya existen, comprueba su propiedad y permisos; no cambies su contraseña, propietario ni datos sin necesidad. Sal con \q. Alternativa pgAdmin: crear Login/Group Role explorers con LOGIN, contraseña y sin privilegios administrativos; crear base mondria_explorers con propietario explorers. El servidor ejecuta schema.sql automáticamente, por lo que el rol necesita poder crear y alterar sus propias tablas en el esquema utilizado.

Si ya existe `mondria_explorers`, no crees otra base ni la reemplaces. En el entorno conocido, PostgreSQL 18 escucha en 5432, la base existente pertenece a postgres y el rol explorers ya fue creado. No asumas que ese rol posee las tablas anteriores.

Antes de arrancar por primera vez sobre una base existente, detén el servidor anterior y crea un respaldo con pg_dump desde PowerShell (ajusta la ruta a la instalación real):

```powershell
$backup = Join-Path $HOME ("mondria_explorers-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + ".dump")
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -h 127.0.0.1 -p 5432 -U postgres -W -Fc -f $backup mondria_explorers
if ($LASTEXITCODE -ne 0) { throw "Backup failed" }
```

Conecta como administrador específicamente a mondria_explorers y revisa `\dt public.*` y la propiedad de las tablas. Si están en public, concede los permisos necesarios y transfiere únicamente las cuatro tablas que gestiona schema.sql, si existen. No uses REASSIGN OWNED BY postgres. Ejecuta este bloque solamente después de confirmar que son las tablas de Explorers y que el respaldo fue correcto:

```sql
BEGIN;
GRANT CONNECT ON DATABASE mondria_explorers TO explorers;
GRANT USAGE, CREATE ON SCHEMA public TO explorers;
ALTER TABLE IF EXISTS public.explorers_accounts OWNER TO explorers;
ALTER TABLE IF EXISTS public.explorers_sessions OWNER TO explorers;
ALTER TABLE IF EXISTS public.mondria_explorers_campaigns OWNER TO explorers;
ALTER TABLE IF EXISTS public.mondria_explorers_campaign_expeditions OWNER TO explorers;
COMMIT;
```

Si el esquema no es public o hay incompatibilidad histórica, audita antes de ejecutar cambios. El arranque aplica migraciones SQL y puede modificar checkpoints antiguos. Las cuentas vinculadas a Platform pueden requerir su identidad original; reutilizar la base no garantiza que aparezcan al iniciar una cuenta local nueva. Conserva cualquier base alternativa explorers; para seleccionarla explícitamente usa `npm start -- -PgDatabase explorers`.

Verifica la conexión del usuario de juego:

```powershell
psql -h 127.0.0.1 -p $PgPort -U explorers -d mondria_explorers -W -c "SELECT current_database(), current_user;"
```

## 3. Dependencias y cliente

Desde la raíz:

```powershell
go -C server mod download
pnpm --dir client install --frozen-lockfile
pnpm --dir client build
Test-Path client/dist/index.html
```

Detente ante cualquier código de salida distinto de cero; no arranques un build obsoleto. No instales dependencias en la raíz: package.json raíz solo contiene scripts de arranque.

## 4. Servidor Go (terminal 1, raíz)

```powershell
$PgPort = 5432
$secret = Read-Host "Contrasena del rol explorers" -AsSecureString
$env:PGPASSWORD = ([pscredential]::new('explorers', $secret)).GetNetworkCredential().Password
Remove-Variable secret
$env:MONDRIA_EXPLORERS_DATABASE_URL = "host=127.0.0.1 port=$PgPort user=explorers dbname=mondria_explorers sslmode=disable"
$env:EXPLORERS_ADDR = "127.0.0.1:4001"
$env:EXPLORERS_WEB_DIR = "client/dist"
Remove-Item Env:MONDRIA_PLATFORM_INTERNAL_URL -ErrorAction SilentlyContinue
go -C server build -o bin/explorers.exe ./src
if ($LASTEXITCODE -ne 0) { throw 'Go build failed' }
& ./server/bin/explorers.exe
```

pgx utiliza PGPASSWORD si no hay contraseña explícita en la cadena de conexión. sslmode=disable es únicamente para PostgreSQL local de loopback; no trasladar esta configuración a producción. Las variables solo se aplican al proceso y sus hijos. Al detener el servidor con Ctrl+C, elimina PGPASSWORD de la sesión con Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue.

## 5. Validación y desarrollo

En otra terminal:

```powershell
Invoke-RestMethod http://127.0.0.1:4001/health
Start-Process "http://127.0.0.1:4001/"
```

Se espera health = ok. Crea una cuenta local (usuario 3–24 caracteres válidos y contraseña de al menos 10 caracteres según server/src/auth/service.go), inicia sesión, crea una campaña y verifica la persistencia después de reiniciar. Health solo comprueba la conexión a la base, no toda la jugabilidad. Para comprobar tablas, ejecuta psql con el usuario de juego y \dt; deberían aparecer explorers_accounts, explorers_sessions, mondria_explorers_campaigns y mondria_explorers_campaign_expeditions.

Para hot reload, en la segunda terminal desde la raíz:

```powershell
pnpm --dir client dev --host 127.0.0.1 --port 5173 --strictPort
```

Abre http://127.0.0.1:5173/. Vite reenvía /auth/ y /explorers-campaign hacia 127.0.0.1:4001. Conserva un único hostname para evitar mezclar cookies de localhost y 127.0.0.1. Si cambias el puerto del backend, también debes ajustar el proxy.

Google opcional: usa client/.env con VITE_GOOGLE_CLIENT_ID y server/.env con GOOGLE_CLIENT_ID, ambos con el mismo Web Client ID existente de Mondria. Copia las plantillas por componente si faltan los archivos; no sobrescribas archivos existentes. El lanzador valida ambos IDs antes de compilar. No lee .env de la raíz ni existe plantilla raíz. Si quedan archivos antiguos ignorados por Git, migra los valores por componente y archívalos fuera del repositorio tras validar el arranque, sin borrar credenciales. No guardes el client secret ni contraseñas en el frontend. Las variables del proceso tienen prioridad, luego los overrides locales de cada componente. Usa npm start tras modificar OAuth, no start:fast. Registra http://localhost:4001 y http://localhost:5173 como orígenes autorizados de JavaScript en Google Cloud. Para Vite directo, usa client/.env; para Go directo, usa server/.env y un DSN válido. Platform sigue siendo opcional.

## 6. Pruebas y diagnóstico

El codigo productivo vive exclusivamente en server/src; los tests unitarios y de integracion viven en server/test/unit y server/test/integration. El punto de entrada desde la raiz es go -C server build -o bin/explorers.exe ./src` y ejecuta `server/bin/explorers.exe.

```powershell
go -C server test ./test/...
pnpm --dir server/test/compat install --frozen-lockfile
pnpm --dir server/test/compat test
```

Usa EXPLORERS_TEST_DATABASE_URL y DUNGEON_TEST_DATABASE_URL solo con bases de prueba desechables, nunca la base de juego. La suite histórica TypeScript en server/test/compat es independiente del arranque y no sustituye las pruebas Go. Algunas pruebas históricas necesitan catálogos locales; usa rutas absolutas. No exijas ROM ni extracción de assets para el primer arranque salvo que el código o un error real lo requiera.

- connection refused / timeout: estado del servicio, puerto, Test-NetConnection y psql.
- password authentication failed (28P01): usuario, contraseña local, PGPASSWORD y conexión psql; no relajes autenticación.
- database does not exist (3D000): comprobar nombre de base, puerto e instancia.
- permission denied (42501): revisar propiedad de base, esquema y tablas; usar rol dedicado y permisos mínimos.
- Set MONDRIA_EXPLORERS_DATABASE_URL: variable ausente en la terminal del backend.
- bind / address already in use: Get-NetTCPConnection -LocalPort 4001 -State Listen; identificar proceso sin finalizarlo automáticamente.
- error de Go/toolchain o pnpm: registrar versión, salida completa y archivo que fija la versión; no editar dependencias para ocultar un fallo.
- pantalla 404 o en blanco: revisar client/dist/index.html, salida de build, consola del navegador y directorio de ejecución.
- auth 403 o WebSocket: verificar Origin, hostname, proxy y servidor; 401 sin sesión es normal; cookie de Explorers es independiente.
- origin_mismatch: comprobar ID web y origen exacto en Google; el registro local debe seguir disponible.

Al finalizar entrega resultados confirmados y pendientes (compilación, health, registro, campaña, persistencia) y no declares éxito sin evidencia.

## 7. Paridad y recursos de campaña

Para desarrollar historia o mecánicas desde el despertar, aplicar también [.agents/skills/explorers-gba-parity/SKILL.md](../explorers-gba-parity/SKILL.md) y PARITY.md. La ROM local D:\pmd.gba y las herramientas de tools/mystery-dungeon no son requisitos del arranque normal, pero sí fuentes de validación de paridad. Los catálogos locales se configuran en server/.env según server/.env.example; comprobar presencia y consumidor real, no afirmar fidelidad porque el servidor arrancó. Si la campaña carga recursos antiguos, verificar client/dist, manifest y paquete de awakening realmente servido, recompilar con npm start y no confundir previews con el juego autenticado.
