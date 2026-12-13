# PMDO GroundMap → Mondria (fase 1)

## Registro de cambios — 2026-11-19

Se incorporó un importador de datos `.rsground` sin ejecución de scripts externos.
Se validó el esquema de `Data/Ground/base_camp.rsground` de `audinowho/DumpAsset`:
63×72 colisiones de 8 píxeles, capas visuales de 21×24 y entidades con posiciones en píxeles.

```bash
node tools/mystery-dungeon/pmdo-ground-import.mjs /ruta/base_camp.rsground /ruta/salida
node --test tools/mystery-dungeon/pmdo-ground-import.test.mjs
```

El programa genera tres archivos:

- `base_camp.tmj`: colisiones como objetos Tiled y posiciones de NPC/objetos.
- `base_camp.visual.json`: definiciones visuales originales (autotiles, capas y decoración) sin pérdida intencional.
- `base_camp.render-plan.json`: instrucciones de dibujo por celda de 24 píxeles, referencias a atlas y cuadros de animación (sin copiar imágenes).
- `base_camp.events.json`: entidades y posibles marcadores de entrada, **no transiciones ejecutables**.

Los tags de colisión se preservan íntegros y no se interpretan como Tiled GIDs.
Las entradas detectadas por nombre son candidatas que requieren destinos verificados.
No se ejecuta Lua ni se habilitan servicios, eventos o mapas de terceros en el servidor.

**Pendiente:** conversión de autotiles a atlas utilizable, resolver destinos de portales,
adaptar eventos a acciones allowlisted de Mondria y conectar el renderer y las sesiones
autoritativas. El mapa actual sigue utilizando su fondo estático hasta completar esas fases.

Los datos y gráficos externos deben revisarse según su licencia antes de distribuirlos.

## Registro de cambios — fase visual

El nuevo `pmdo-ground-visual.mjs` analiza las capas de Base Camp conservando el
orden de celdas, las referencias a `BaseCamp` y `BeachWaves` y los tiempos de
animación. Su salida es un **plan de dibujo**, no una imagen estática ni un
renderizador terminado. Rechaza autotiles sin resolver y referencias de textura
inválidas; no inventa sprites faltantes.

## Registro de cambios — renderer de tiles

- Se identificaron `PMDCollab/RawAsset/Tile/24x24/BaseCamp.png` y
  `Tile/24x24/BeachWaves.png` como hojas de origen del mapa.
- `client/mondria-explorers-of-destiny/src/lobby/pmdo-ground-tile-renderer.ts` puede dibujar
  un `render-plan.json` sobre Canvas2D, ordenando capas y reproduciendo cuadros
  con su temporización. Valida todas las referencias antes de dibujar.
- **No se copiaron las hojas gráficas ni se activó el renderer en la plaza:**
  aún falta revisar permisos de redistribución, instalar atlas, generar el
  paquete del mapa y sincronizarlo con el terreno autoritativo del servidor.

## Registro de cambios — validación de paquete multijugador

El importador ahora emite `base_camp.terrain.json` con todos los tags originales
de colisión y marca `id` en el plan visual. El cliente incorpora
`pmdo-ground-package.ts`, que comprueba:

- La identidad idéntica del mapa, terreno y plano visual.
- La equivalencia de dimensiones entre la cuadrícula de 8 px y los tiles de 24 px.
- La disponibilidad de todos los atlas requeridos y las posiciones de cada tile.
- Que el punto de aparición exista y sea transitable.

La herramienta **no asigna automáticamente un spawn o destino de portal**;
estos datos requieren identificación en eventos PMDO y una vinculación
autoritativa antes de cargar la zona en multijugador.

## Registro de cambios — movimiento autoritativo

`server/src/modes/mystery-dungeon/pmdo-ground-runtime.ts` incorpora
validación de cuadrículas y spawn, comprobación de obstáculos y movimiento
cardinal sobre las celdas del mapa importado. Por seguridad, solo `Tags = 0`
es transitable; otros tags se bloquean hasta documentar su semántica.

El adaptador no sustituye todavía `town-presence.ts`: para desplegar Base Camp
hay que montar una instancia con un mapa, origen y destinos completos y hacer
que el servidor publique el `id` del mapa junto con la posición autoritativa.

## Registro de cambios — instancias multijugador y portales

`server/src/modes/mystery-dungeon/pmdo-ground-world.ts` coordina una colección
de terrenos PMDO verificados, jugadores identificados por el transporte y
portales explícitos. El servidor conserva la posición en reconexiones y solo
permite teletransportes desde un portal cercano a una llegada transitable.
Los destinos inexistentes se rechazan al crear la instancia.

La prueba usa `base_camp` y `guild` **ficticios y mínimos** para comprobar la
lógica; no son mapas importados ni una ruta oficial de PMDO. Los mapas y
destinos auténticos se deben resolver antes de montar este controlador en el
WebSocket de producción. La capa de transporte debe imponer autenticación,
límites de movimiento y control de ocupación.

## Registro de cambios — Base Camp incorporado

Se añadieron al repositorio los datos convertidos del escenario real
`audinowho/DumpAsset/Data/Ground/base_camp.rsground`:

- `imported/base_camp.terrain.json`: 63×72 casillas de colisión, con 1513
  celdas etiquetadas como transitables (`Tags=0`).
- `imported/base_camp.render-plan.json`: capas Water (126 celdas) y Land
  (402 celdas), referencias a `BaseCamp` y `BeachWaves` y animaciones.

No se incluyeron imágenes, Lua, destinos de portal inventados ni una posición
de aparición elegida por heurística. Los JSON son datos de trabajo, no un
escenario habilitado en producción. Falta resolver el spawn oficial y la
licencia de las hojas gráficas antes de crear el paquete público del cliente.

## Registro de cambios — marcadores y rutas verificadas

La importación de entidades ahora reconoce `GroundObjects` y `Markers`, antes
ignorados. Se recuperaron cuatro entradas del escenario original:
`entrance_center` (31,32), `entrance_east` (61,32), `entrance_west` (1,32)
y `entrance_north` (31,1); todas tienen `Tags=0` en Base Camp.

`imported/base_camp.markers.json` registra las referencias de las rutas del
script `Data/Script/origin/ground/base_camp/init.lua`: norte (mazmorras y mapas
condicionados por progreso), este (zona `guildmaster_island`, mapa 2), oeste
(misma zona, mapa 9) y ferry (mazmorras con desbloqueo). Las rutas **no se
ejecutan**: faltan los mapas de destino, las condiciones de progreso propias
de Mondria y la validación de los portales en runtime.

## Registro de cambios — Guildmaster Path y enlace a Base Camp

Se importó `Data/Ground/guild_path.rsground` como `imported/guild_path.*`:
51×93 celdas de colisión, 871 transitables, 527 celdas visuales y hoja
de atlas `GuildPath`. Sus marcadores `entrance_east` (49,64) y
`entrance_hut` (31,26) están sobre terreno transitable.

`imported/ground-links.json` conserva el enlace original comprobado en los
scripts Lua: Base Camp oeste → Guildmaster Path este y regreso a Base Camp
oeste. `verify-ground-links.mjs` valida destinos contra marcadores y máscaras.
El salto a la cabaña y los demás destinos quedan pendientes; las transiciones
en producción siguen deshabilitadas.

## Registro de cambios — interior Guildmaster Hut

Se incorporó `Data/Ground/guild_hut.rsground` (48×39 casillas, 484 transitables,
208 celdas visuales, atlas `InsideHut`). Sus marcadores `entrance_south`
(24,36), `entrance_portal` (24,20) y `book_site` (14,21) tienen suelo válido.

La conexión Guildmaster Path ↔ Guildmaster Hut fue comprobada en los scripts
`guild_path/init.lua` y `guild_hut/init.lua`, y se añadieron dos enlaces a
`imported/ground-links.json`. Los cuatro enlaces del catálogo pasaron la
verificación de marcadores y colisiones. El diario, la novela y el portal
mantienen estado pendiente: no se ejecuta Lua ni se otorgan objetos originales.

## Registro de cambios — paquete gráfico web

`package-pmdo-ground.mjs` valida los tres escenarios juntos y produce un
paquete para el cliente con colisiones, planos visuales, atlas y manifiesto.
Exige las imágenes PNG locales de las hojas `BaseCamp`, `BeachWaves`,
`GuildPath` e `InsideHut`, comprobando firma, dimensiones y todos los frames.
No modifica una salida existente y no escribe nada hasta validar todo.

Se verificaron las cuatro hojas de `PMDCollab/RawAsset/Tile/24x24/` y las
2.397 referencias de cuadros de los tres planos: ninguna excede los límites
de las imágenes. Se añadieron dos pruebas automáticas para PNG y fallos de
recursos. Para empaquetar localmente, tras obtener archivos con permisos:

```bash
node tools/mystery-dungeon/package-pmdo-ground.mjs \
  tools/mystery-dungeon/imported /ruta/atlases /ruta/salida-nueva
```

El paquete no se instala automáticamente ni habilita los mapas en producción.
Antes de distribuir los PNG, revisar licencia y derechos sobre el arte.

## Registro de cambios — carga del paquete desde el cliente

`client/mondria-explorers-of-destiny/src/lobby/pmdo-ground-loader.ts` carga exclusivamente
paquetes instalados dentro del propio sitio: `manifest.json`, terreno, plan
visual y atlas. Construye un Canvas2D de dimensiones reales, dibuja por tiles
y ofrece `tick()` para avanzar las animaciones, sin usar `square-sheet.png`.
Si faltan recursos, falla sin mostrar un supuesto escenario importado.

El loader tiene pruebas para la carga correcta y el fallo sin recursos.
Todavía **no está montado en la plaza ni conectado al WebSocket**: el cliente
requiere un paquete desplegado y el servidor debe publicar un mapa y spawn
autoritativos concordantes antes de habilitar esta escena.

```bash
node --test tools/mystery-dungeon/pmdo-ground-*.test.mjs
```

## Registro de cambios — progreso de historia por jugador (migración 040)

La migración `server/migrations/040_mystery_dungeon_ground_story.sql`
guarda banderas de historia por jugador y las elimina al borrar al jugador.
`PostgresMysteryDungeonStore` permite consultar sus banderas o conceder
únicamente las claves presentes en la política de NPC, mediante operaciones
transaccionales; no hay comando de WebSocket para concederlas. La conexión
autenticada del modo `pmdo-ground` lee dichas banderas al entrar y muestra
solo los NPC habilitados en el mapa actual. Los fallos de lectura no desbloquean
NPC por accidente.

**Pendiente:** salvo la primera interacción con el cartel descrita abajo,
los demás eventos adaptados todavía no llaman a la operación de concesión,
por lo que sus NPC siguen ocultos. Esto no
habilita Lua remoto, no modifica el mundo principal y no publica los atlas
locales. Reiniciar el servidor con las migraciones configuradas para instalar
la 040 antes de activar este modo de prueba.

## Registro de cambios — primer desbloqueo jugable del campamento

Inspeccionar el objeto `Sign` de `base_camp` desde su proximidad verificada
por el servidor registra `base.exposition` en PostgreSQL. El mismo jugador
ve aparecer inmediatamente Noctowl, NPC_Entrance y NPC_Coast mediante un
evento de proyección `npcs`; el desbloqueo se conserva al reconectar. La
inspección remota, los identificadores no registrados, una sesión inactiva
o una escritura fallida no desbloquean estos personajes. No se concede nada
desde el navegador. Es una **adaptación propia del primer evento** para
permitir probar progresión en Mondria: aún no reproduce el guion exacto Lua
de la historia original ni sus cinemáticas y conversaciones.

## Registro de cambios — conversaciones NPC por proximidad

El comando autenticado `talk` acepta solo el identificador del NPC; el
servidor resuelve su mapa y posición real desde `.rsground`, exige que la
bandera de historia permita verlo y comprueba distancia máxima de dos
casillas. La misma limitación de frecuencia de interacciones del escenario
evita solicitudes repetidas muy rápidas. Los textos son breves diálogos
**originales de prueba en español** para los 16 NPC identificados, no
traducciones verificadas de los scripts Lua de PMDO. El cliente usa la tecla
`E` junto a un NPC visible cuando no hay un portal u objeto más prioritario,
y presenta la respuesta del servidor en el cuadro de diálogo. No se
conceden objetos, rutas ni avances de historia por hablar.

## Registro de cambios — lecturas del interior Guild Hut

Los objetos `Journal` y `Novel` del escenario importado `guild_hut` ahora
responden desde el servidor al comando `inspect`, únicamente a distancia
válida y en el mapa correspondiente. `Journal` presenta entradas distintas
antes y después de `base.exposition`, que procede del estado persistido del
jugador; `Novel` permite leer un pequeño relato propio en español. El
cliente presenta el texto en párrafos. Son textos de prueba creados para
Mondria, **no** diálogos extraídos de Lua ni páginas oficiales de PMDO.
`Storage` no permite transferencias de inventario, aunque a continuación
se incorpora una consulta real de su contenido.

## Registro de cambios — almacén en modo consulta segura

Los dos objetos `Storage` importados (`base_camp` y `guild_hut`) ahora
pueden consultar el inventario persistente del personaje autenticado en
`player_inventory` mediante `PostgresMysteryDungeonStore.getGroundInventory`.
La consulta transaccional devuelve como máximo 25 tipos de objetos, sus IDs
y cantidades, y un indicador cuando hay más resultados. El servidor
comprueba la sesión, el mapa y la proximidad tanto antes como después de
la lectura asíncrona. El cliente presenta esta lista expresamente como
**solo lectura**; no acepta comandos de depósito o retiro.

Esto **no es todavía un banco de objetos** ni modifica la bolsa de una
expedición. Falta implementar un contrato de transferencia que sincronice
el inventario del mundo, las sesiones y las transacciones de la expedición
antes de permitir movimientos de objetos sin riesgo de duplicación o pérdida.
Los atlas permanecen instalados exclusivamente en el equipo del usuario.

## Registro de cambios — nombres e iconos del almacén

La interfaz de consulta `Storage` dejó de mostrar únicamente IDs: reutiliza
`legacyItemFallback` del catálogo de objetos del cliente para los nombres
disponibles, y `loadItemSprite` para la misma resolución de imágenes que usa
la mochila de Mondria. Cuando no exista definición o imagen, mantiene el
identificador como alternativa legible, sin inventar datos. No se crea un
catálogo duplicado y la operación sigue siendo estrictamente de solo lectura.

## Registro de cambios — cámara GBA y persistencia de Mystery Dungeon

El Pueblo de Rescate usa ahora una cámara que presenta aproximadamente
32×22 casillas de origen, centradas en el personaje, con zoom calculado a
partir del viewport. Su encabezado ornamental queda exclusivamente en el
lobby de expediciones; durante la introducción y exploración, los controles de salida y
pantalla completa flotan discretamente sobre el juego. Al abrir el modo
mediante el lanzador, se solicita la API de pantalla completa en ese mismo
gesto del usuario; si el navegador la rechaza, el contenedor sigue ocupando
el viewport sin forzar permisos.

Se eliminaron del hub las lecturas y escrituras de `localStorage` para
cartas leídas y desbloqueos de escenarios de prueba. Las cartas usan la
tabla PostgreSQL existente `dungeon_ground_story_flags` mediante comandos
autenticados `town-mail` (`state` / `read`) y claves permitidas por la lista
de escenarios; un mensaje del navegador no puede crear flags arbitrarias.
El cliente espera confirmación persistida antes de marcar una carta como
leída. Los desbloqueos de la **simulación local** viven solo durante la
sesión del modal; el acceso a expediciones reales continúa condicionado
por la progresión que verifica el servidor.

Se escogió la tabla especializada de eventos Dungeon frente a
`player_storage` o un JSON KV: ya existe, está indexada por jugador y clave,
y evita escrituras competidoras con el estado serializado del mundo base.
No se han subido gráficos ni mapas de terceros.


## Instalación local desde el checkout de recursos PMDO (2026-11-23)

El repositorio ya incluye las colisiones y planos de los tres escenarios
`base_camp`, `guild_path` y `guild_hut`. Los atlas PNG se mantienen en
el directorio privado del usuario y no se suben a GitHub.

Desde la raíz del repositorio Mondria, con la carpeta de recursos que contiene
`Tile/24x24/BaseCamp.png`, `GuildPath.png`, `InsideHut.png` y
`BeachWaves.png`, ejecutar en PowerShell:

```powershell
node .\tools\mystery-dungeon\install-pmdo-local.mjs "C:\Users\briso\OneDrive\Escritorio\developer\public\dungeon\pmdo-recursos-completo"
```

El comando verifica los recursos, genera los tres paquetes y los instala en
`client/public/dungeon/pmdo-ground-local/`, ruta utilizada por el cliente
al abrir la vista PMDO. Los recursos originales quedan intactos. El destino
está ignorado por Git; una instalación existente **nunca se sobrescribe**.
Para instalar otra versión, retirar o respaldar manualmente el paquete anterior.

Pruebas de integridad y rutas:

```powershell
node --test tools/mystery-dungeon/package-pmdo-ground.test.mjs tools/mystery-dungeon/install-pmdo-local.test.mjs
pnpm --dir client exec tsx --test test/pmdo-map-continuations.test.ts
pnpm --dir server exec tsx --test test/pmdo-ground-presence.test.ts
```

Los cuatro enlaces comprobados Base Camp ↔ Guild Path ↔ Guild Hut se señalan
en el cliente al acercarse a sus marcadores y siguen siendo autorizados por
el servidor. No existen en este paquete transiciones hacia TownBase,
PostOffice u otros escenarios: sus PNG son **atlas**, no mapas reconstruidos
sin archivos de terreno y marcadores de destino. Tampoco hay un enlace
verificado entre el Pokémon Square de 120×90 y Base Camp. No se inventa
ninguna continuación ni se cambia el escenario inicial del pueblo.


## Conexión de Pokémon Square al campamento PMDO (2026-11-23)

La entrada al campamento PMDO ahora se puede solicitar en la **base de rescate**
de Plaza Pokémon (punto de interacción del servidor `x=3, y=41`, rango
máximo de dos casillas). Al hablar cerca de la base se ofrece
**Entrar al campamento PMDO**. El cliente envía `town-presence/enter-ground`
y espera `ground-entry`; nunca decide por sí mismo las coordenadas de acceso.

El servidor solo emite el permiso cuando el jugador ya participa en la plaza
con su misma sesión autenticada y está junto a ese punto. El permiso dura
20 segundos y está vinculado a la identidad de sesión y al `playerId`.
`roster-routes.ts` permite entonces el transporte `pmdo-ground`
sin `MONDRIA_PMDO_GROUND_PREVIEW=1`; una sesión PMDO ya admitida puede
seguir enviando comandos hasta que salga o se desconecte. El modo diagnóstico
anterior sigue disponible explícitamente para desarrolladores.

El cliente muestra **Volver a Plaza Pokémon** durante la escena PMDO.
El regreso cierra la presencia PMDO y abre una nueva presencia en la plaza
con el spawn habitual del servidor. La transición es entre **dos escenarios
independientes**, no una afirmación de continuidad física del mapa GBA.

Se requiere ejecutar primero `install-pmdo-local.mjs` en la máquina que
ejecuta Vite. La ausencia de ese paquete se muestra como error de carga
sin sustituirlo por un mapa inventado.

### Detección de TownBase, PostOffice y otros GroundMaps

```powershell
node .\tools\mystery-dungeon\audit-pmdo-local.mjs "C:\Users\briso\OneDrive\Escritorio\developer\public\dungeon\pmdo-recursos-completo"
```

El informe diferencia los atlas PNG de los archivos `.rsground` realmente
disponibles en `Data/Ground/` o `Ground/`. Un atlas llamado `TownBase`
o `PostOffice` **no implica** que exista un mapa navegable homónimo.
Mientras no se disponga de los archivos de terreno, capas y rutas, estos
escenarios **no se habilitan** ni se sustituyen por imágenes repetidas.

### Verificación local

```powershell
node --test tools/mystery-dungeon/audit-pmdo-local.test.mjs tools/mystery-dungeon/install-pmdo-local.test.mjs
pnpm --dir server exec tsx --test test/mystery-dungeon-town-presence.test.ts test/pmdo-ground-presence.test.ts
pnpm --dir client exec tsx --test test/pmdo-map-continuations.test.ts
pnpm --dir client build
pnpm build:microbackends
```

Comprobar con dos sesiones: rechazo de la entrada desde el centro de la
plaza, permiso junto a la base, aparición en Base Camp, retorno a la plaza,
recorrido Base Camp ↔ Guild Path ↔ Guild Hut, movimiento y NPC por mapa.
Estas validaciones de ejecución todavía deben realizarse en el equipo con
los archivos gráficos privados instalados.


## Ampliación verificada a Base Town y Pelipper Post Office — 2026-11-23

Se importaron dos GroundMaps originales adicionales de
`audinowho/DumpAsset/Data/Ground/`: `base_camp_2.rsground` (114×96
casillas, visual de 8×8 con atlas **TownBase**) y
`post_office.rsground` (48×39, visual de 24×24 con atlas **PostOffice**).
Sus máscaras y planos están versionados como JSON sin incorporar PNG
de terceros. El servidor registra ahora **cinco escenarios**.

Las funciones `East_Exit_Touch`, `West_Exit_Touch`,
`Post_Office_Entrance_Touch` y `South_Exit_Touch` de los scripts fuente
permitieron verificar cuatro conexiones nuevas:
**Base Camp ↔ Base Town ↔ Post Office**, además de los cuatro enlaces
anteriores **Base Camp ↔ Guild Path ↔ Guild Hut**. Todas las ocho llegadas
se cotejaron con los marcadores originales y sus celdas transitables.

Se añadieron nueve NPC originalmente habilitados: siete en Base Town
(Kecleon, Blaziken, Sableye, Voltorb, Kricketune, Shuckle y Arcanine)
y dos Pelipper en Post Office. Se conservan los personajes ocultos por
la historia. Los nuevos diálogos son provisionales y los servicios
comerciales, misiones y recompensas aún no se consideran implementados.

`package-pmdo-ground.mjs` empaqueta ahora las cinco zonas, buscando
TownBase en `Tile/8x8` y los otros atlas en `Tile/24x24`.
Las capas estáticas se dibujan una sola vez, evitando repintar miles
de celdas de Base Town por cada tick de animación.

### Actualizar un paquete local anterior de tres mapas

```powershell
git pull origin main
node .\tools\mystery-dungeon\install-pmdo-local.mjs "C:\Users\briso\OneDrive\Escritorio\developer\public\dungeon\pmdo-recursos-completo" --upgrade
```

El instalador valida primero los cinco mapas. Si la validación falla,
conserva la versión anterior intacta; si es correcta, guarda un respaldo
con sufijo `.backup-...` en `client/.cache/` y publica la nueva versión. Se requiere que
los atlas PNG de origen existan en la máquina local; GitHub nunca
recibe esos gráficos.

### Verificar

```powershell
node --test tools/mystery-dungeon/verified-ground-maps.test.mjs tools/mystery-dungeon/package-pmdo-ground.test.mjs tools/mystery-dungeon/install-pmdo-local.test.mjs
pnpm --dir server exec tsx --test test/pmdo-ground-presence.test.ts test/pmdo-ground-npc-policy.test.ts test/mystery-dungeon-town-presence.test.ts
pnpm --dir client exec tsx --test test/pmdo-map-continuations.test.ts
pnpm --dir client build
pnpm build:microbackends
```

La **validación estructural de los cinco JSON de terreno y ocho marcadores**
se efectuó desde el repositorio: 0 llegadas bloqueadas o sin marcador.
**No** se han ejecutado todavía las compilaciones ni una partida E2E con los
atlas privados de Windows, de modo que la experiencia jugable final aún
requiere esa prueba real.
