# Mondria: Explorers of Destiny

Cliente web y servidor de Explorers extraídos de `mondria-chronicles` en `dde4d584`. El servidor Go sirve el cliente, valida sesiones propias y gestiona campañas, expediciones y la plaza por WebSocket. La plaza, la validación de comandos de expedición, la generación base de pisos y el cálculo de daño de Red Rescue se ejecutan en Go. Las reglas restantes de las expediciones usan Goja. Node y pnpm se usan para compilar el cliente TypeScript.


**Remasterización gráfica:** [estado, arquitectura y plan de reanudación](docs/GRAPHICS-REMASTER.md).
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

Usa el arranque normal tras cambiar el cliente. El lanzador respeta una cadena de conexión explícita en `MONDRIA_EXPLORERS_DATABASE_URL`; por defecto usa PostgreSQL en 127.0.0.1:5432, base `mondria_explorers` y usuario `explorers`. No crea bases ni cambia propietarios automáticamente. Para usar otra base, por ejemplo la base limpia `explorers`, ejecuta `npm start -- -PgDatabase explorers`. Para cambiar el rol, usa `-PgUser` (solo un rol con los permisos necesarios). No almacena contraseñas ni cambia el PATH global. Para otro puerto local: `npm start -- -PgPort 5433`. Google es opcional; consulta la sección de configuración independiente para configurarlo una sola vez. Para hot reload, mantén el servidor activo y ejecuta en otra terminal:

```powershell
$pnpm = "$env:LOCALAPPDATA\mondria-tools\pnpm\node_modules\.bin\pnpm.cmd"
& $pnpm --dir client dev --host 127.0.0.1 --port 5173 --strictPort
```

Abre `http://127.0.0.1:5173/`. Para otros sistemas o configuración manual, usa Go 1.27.5, Node 24 como referencia y pnpm 10: instala y compila con `pnpm --dir client install --frozen-lockfile` y `pnpm --dir client build`, configura el DSN y ejecuta `go -C server build -o bin/explorers.exe ./src` y ejecuta `server/bin/explorers.exe` desde la raíz. Para recuperar partidas anteriores consulta la sección Platform opcional.

## Configuracion independiente de cliente y servidor

Cada componente tiene su propio archivo, ignorado por Git. Solo las plantillas dentro de client/ y server/ se versionan:

```powershell
if (-not (Test-Path client/.env)) { Copy-Item client/.env.example client/.env }
if (-not (Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
```

- `client/.env`: configuracion publica de Vite, incluido VITE_GOOGLE_CLIENT_ID, VITE_MONDRIA_SSO y el override opcional de iconografia. Nunca poner contrasenas, DSN, secretos ni tokens en variables VITE_*.
- `server/.env`: GOOGLE_CLIENT_ID, PostgreSQL (MONDRIA_EXPLORERS_DATABASE_URL y PGPASSWORD si se necesita), escucha, directorio web, origenes autorizados e integracion opcional Platform. Para `npm start` se puede omitir el DSN y la contrasena: usa la base local mondria_explorers y el prompt existente. Con un DSN personalizado, configura sus credenciales en el servidor o en el entorno de proceso.
- Vite carga sus archivos nativamente. Go carga server/.env y server/.env.local al arrancar desde la raiz; el entorno de proceso tiene prioridad. Los archivos del servidor admiten KEY=value y comillas simples o dobles alrededor de valores literales, sin interpolacion ni comentarios al final de una asignacion.
- El lanzador lee ambos archivos y comprueba que los Client IDs coincidan antes de compilar. Las variables de servidor leidas del archivo se aplican despues del build del cliente. Para produccion sigue siendo posible inyectar variables de entorno sin archivos.

### Google OAuth local

Configura el mismo Web Client ID existente de Mondria en los dos archivos:

```dotenv
# client/.env
VITE_GOOGLE_CLIENT_ID=TU_ID.apps.googleusercontent.com
```

```dotenv
# server/.env
GOOGLE_CLIENT_ID=TU_ID.apps.googleusercontent.com
```

No hace falta client secret. Conserva los origenes JavaScript autorizados en Google Cloud: `http://localhost:4001` y `http://localhost:5173` para Vite. Ejecuta `npm start` (no start:fast) al cambiar el ID y abre `http://localhost:4001/`. Si los dos IDs estan vacios, el login local sigue funcionando. Si no coinciden, el lanzador informa del error sin imprimir los valores.

No existe un archivo .env ni una plantilla .env.example en la raiz del repositorio. El lanzador no lee configuracion desde la raiz. Si tienes archivos antiguos en tu copia local, traslada cada variable a su componente sin sobrescribir valores existentes, valida el arranque y archiva los archivos antiguos fuera del repositorio. Git no puede retirar archivos locales ignorados. Para Vite directo usa client/.env; para Go directo usa server/.env y configura un DSN valido. Las variables de proceso prevalecen sobre los archivos; .env.local prevalece sobre .env, y Vite admite sus overrides de modo de produccion.

## Arquitectura del servidor Go

El punto de entrada es `go -C server build -o bin/explorers.exe ./src` y ejecuta `server/bin/explorers.exe` desde la raíz. El servidor está organizado por contexto bajo `server/src`, con paquetes Go reales:

- `app`: arranque, composición, HTTP y transporte WebSocket.
- `auth`: cuentas locales, Google, sesiones y validación de identidad de Platform.
- `campaign`: campañas, selección, persistencia de expediciones y progresión narrativa.
- `expedition`: validación de comandos y runtime Goja con las reglas existentes.
- `dungeon/layout`: generación determinista de pisos y líquidos.
- `dungeon/combat`: cálculo de daño nativo.
- `town`: plaza, terreno, NPC, presencia, movimiento y chat.
- `persistence`: esquema PostgreSQL embebido.
- `config`: lectura de configuración del servidor.
- `protocol`: mensajes y validaciones compartidas.

Las pruebas no se mezclan con el código productivo: `server/test/unit/` replica los contextos y `server/test/integration/app/` contiene las pruebas HTTP/WebSocket/PostgreSQL. Usa `go -C server test ./test/unit/...` para las unitarias y `go -C server test ./test/...` para todas las pruebas Go. Las pruebas importan los paquetes de `server/src/` como consumidores externos. Los assets embebidos están junto al paquete propietario. El esquema y las reglas no cambian en esta reorganización. `server/.env` sigue siendo privado y separado de `client/.env`.

## Despliegue y pruebas

Compila con `go -C server build -o bin/explorers ./src` y distribuye el ejecutable con `client/dist`. Configura `EXPLORERS_WEB_DIR` para cambiar esa ruta, `EXPLORERS_ADDR` para cambiar la escucha y `MONDRIA_PUBLIC_ORIGINS` con los orígenes autorizados separados por comas. Registra el origen web en Google. Para Platform remoto usa HTTPS. El proxy frontal debe admitir WebSocket en `/explorers-campaign`. `/health` verifica PostgreSQL. La plaza mantiene los visitantes en memoria en una única instancia.

`go -C server test ./test/...` valida el servidor; `go -C server test ./...` ejecuta todo el módulo desde la raíz. Define `EXPLORERS_TEST_DATABASE_URL` únicamente con una base desechable para ejecutar también la prueba WebSocket con Platform simulado y PostgreSQL real.

## Servicio independiente

Para crear un servidor con PostgreSQL exclusivo y volumen persistente, define `EXPLORERS_DB_PASSWORD` y ejecuta `docker compose up --build -d`. El servicio escucha en 127.0.0.1:4001. Define `GOOGLE_CLIENT_ID` antes de compilar si quieres habilitar Google.

Las cuentas locales y de Google creadas aquí pertenecen a Explorers. Las sesiones duran siete días y se revocan al salir. Las cuentas propias utilizan identificadores desde 8000000000000000. Los números inferiores se reservan para partidas vinculadas a Platform.

## Platform opcional

Para reconocer una cookie compartida válida al iniciar sesión, configura `MONDRIA_PLATFORM_INTERNAL_URL` con la URL HTTPS de Platform o su dirección local HTTP. Explorers valida la identidad y emite su propia sesión. Para recuperar partidas antiguas debes importar las dos tablas de campaña en la base dedicada y acceder con la identidad original. Registrar un nombre igual o usar Google directamente crea una identidad independiente. El servidor no copia credenciales entre juegos.
## Pruebas históricas de Explorers

La suite `server/test/compat/` conserva el motor histórico TypeScript y sus pruebas de referencia: combate, movimientos, IA, rescates, progresión, plaza, cooperativo y persistencia. Sus módulos de `src/`, migraciones SQL y fixtures pertenecen exclusivamente a esa suite; no son un segundo servidor ni migraciones de producción. Las pruebas históricas prueban principalmente esa implementación de referencia, no certifican por sí solas la paridad del backend Go. Se conservan para orientar la migración y evitar perder casos conocidos de Pokémon Mystery Dungeon: Red Rescue Team. No se instalan ni se cargan al ejecutar `npm start` ni se incluyen en la distribución del servidor. No existe una carpeta de pruebas versionada en la raíz. Las pruebas nativas Go se ejecutan con `go -C server test ./test/...`.

Con Node 24 y pnpm 10, ejecuta desde la raíz. Si el pnpm global está dañado en Windows, usa la copia aislada de `npm start` (`$env:LOCALAPPDATA\mondria-tools\pnpm\node_modules\.bin\pnpm.cmd`) en lugar de pnpm. Para los catálogos ROM opcionales, usa rutas absolutas.

```sh
pnpm --dir server/test/compat install --frozen-lockfile
pnpm --dir server/test/compat test
```

Usa una base desechable en `DUNGEON_TEST_DATABASE_URL` para las pruebas SQL. Las pruebas que requieren catálogos locales se omiten cuando faltan sus archivos. El flujo de GitHub Actions crea su propia base PostgreSQL temporal.

## Herramientas locales de paridad GBA

Las herramientas históricas de Explorers se recuperaron desde Mondria Chronicles y viven en `tools/mystery-dungeon/`. Consulta [la guía de herramientas y recuperación local](tools/mystery-dungeon/README.md). La ROM europea se mantiene en el equipo del desarrollador (por ejemplo `D:\pmd.gba`), nunca en Git. Las utilidades Node/Python no son parte del servidor Go ni del arranque. Para recuperar la investigación local previa, copia los directorios ignorados desde la antigua instalación sin sobrescribir archivos existentes. No actives las cinemáticas extraídas hasta verificar sus evidencias y tiempos.

## Paridad de la campaña desde el despertar

El objetivo obligatorio es reproducir la campaña original desde el despertar, incluyendo diálogos, posiciones, secuencias, audio, transiciones y mecánicas. Consulta [PARITY.md](PARITY.md) para el estado real de integración. Configura las rutas de catálogos locales en `server/.env` según su plantilla; el arranque reporta su presencia y rechaza archivos configurados que no existan. Solo el catálogo de especies tiene un consumidor confirmado en el motor productivo actual; aceptar las demás rutas no certifica su uso. No se cambia automáticamente el perfil de una partida existente.

Para tareas de paridad y desarrollo de campaña, usar el [agente explorers-gba-parity](.github/agents/explorers-gba-parity.agent.md), con su [skill](.agents/skills/explorers-gba-parity/SKILL.md). El agente de instalación permanece especializado en arranque y diagnóstico.
