# Referencia GBA — Pokémon Mystery Dungeon: Red Rescue Team

**Fuente de investigación:** [pret/pmd-red](https://github.com/pret/pmd-red) (`master`).
**Commit fijado:** `ce5a84a02e9bc5101977908da470fa85fc59e5ff` (2026-10-16).
**Juego:** Pokémon Mystery Dungeon: Red Rescue Team, Game Boy Advance.

El código decompilado se consulta **localmente**, fuera de los archivos
versionados de Mondria:

```powershell
node tools/mystery-dungeon/fetch-pmd-red.mjs
```

La herramienta verifica el SHA y se niega a modificar una copia existente
que esté en otra revisión. Coloca el árbol en
`tools/mystery-dungeon/reference/pmd-red-<SHA>/`, ruta ignorada por Git. Si la copia histórica `reference/pmd-red/` ya tiene el SHA correcto y está limpia, se reutiliza. Si tiene otra revisión o cambios locales se conserva y se instala una copia independiente. Los compiladores de historia descubren la misma ruta. No
descarga ROMs, no extrae recursos y no hace cambios en las reglas del mundo
de Mondria. Para compilar el proyecto externo, `pret/pmd-red` exige una ROM
propia compatible según su `INSTALL.md`; **no es necesaria para consultar el
código de las mecánicas**.

## Áreas de investigación verificadas en la descompilación

- `src/dungeon_generation.c` / `src/dungeon_generation_fixed.c`: salas, pasillos y pisos.
- `src/dungeon_action.c` / `src/dungeon_action_execution.c`: comandos y turnos.
- `src/dungeon_ai_movement.c` / `src/dungeon_ai_attack.c`: comportamiento de enemigos.
- `src/dungeon_range.c`: alcance y visibilidad.
- `src/dungeon_tilemap.c`: estructura de casillas y presentación del terreno.
- `src/dungeon_floor_spawns.c`: distribución de actores y objetos.

Estos archivos son **referencias de ingeniería inversa**, no librerías TypeScript.
La lógica de Mondria se implementará y probará por separado, sin integrar el
compilador GBA ni un emulador en el navegador.

## Estado de la migración en Mondria

- Presentación inicial GBA: **cuadrícula nativa 24×24**, cámara cercana (10×7
  escritorio, 9×7 móvil), bordes visuales pixelados y terreno original.
- El cliente mantiene los sprites y animaciones direccionales de Mondria,
  incluyendo caminata, ataques, daño y desmayo.
- Atlas original de Mondria incluido en `client/public/dungeon/gba/atlas/<bioma>/`:
  cinco hojas por bioma de 18×8 casillas DTEF de 24×24. Si faltan o no cargan,
  el terreno original procedimental sigue disponible; no se necesitan archivos NDS.
- El servidor continúa siendo autoritativo. Identidad, niveles independientes,
  fog-of-war, turnos, reconexión y reglas de inventario NO se reinician.
- **Pendiente:** reconstruir y comparar contra GBA las tablas de generación,
  movimientos, AI, historia, misiones y escenas. El cambio visual no equivale a
  una migración completa de contenidos ni a fidelidad 1:1 del juego original.

**Derechos:** la disponibilidad pública de una decompilación no autoriza a
redistribuir código, ROMs, mapas, sprites, música o diálogos protegidos.
Mantener fuera de Git toda extracción local. El material nuevo publicado por
Mondria debe ser original o estar debidamente autorizado.

## Iteración GBA-A: motor de pisos y visibilidad

En `server/src/modes/mystery-dungeon/` se incorporaron reglas estructurales
contrastadas con `dungeon_generation.c` y `dungeon_range.c`:

- Malla variable de **3–4 columnas y 2–3 filas**, con habitaciones opcionales,
  corredores de una casilla y escaleras alcanzables.
- Campo de visión completo dentro de la habitación y alcance de dos casillas
  en pasillos, comprobando los obstáculos desde ambos extremos.
- Una única función de posiciones iniciales reserva las casillas de enemigos
  tanto para la aparición como para los objetos y trampas.
- Compatibilidad con partidas guardadas: no cambia el identificador de la
  mazmorra ni el contrato de niveles y experiencia independiente.

Estas reglas son **reimplementaciones originales para Mondria**, no la
reproducción exacta de las tablas, semillas ni cálculos de GBA. La vista previa
local del cliente sigue pendiente de sincronización con el servidor.

## Iteración GBA-B: patrullaje y objetivos bloqueados

Según `src/dungeon_ai_movement.c` (`Wander` y `DecideMovement`):

- Los enemigos guardan una dirección opcional (0–7) en el estado autoritativo
  para avanzar sin zigzaguear al cruzar pasillos.
- En cruces pueden tomar otras salidas y evitan regresar inmediatamente
  cuando existe un camino disponible.
- Si una ruta hacia el objetivo visible o recordado queda bloqueada por
  otros actores, esperan sin abandonar la persecución por una patrulla aleatoria.
- Los estados persistentes anteriores, que no tienen dirección, continúan
  funcionando; el rumbo se adquiere con el primer movimiento.

Los algoritmos exactos de tácticas, huida, IQ, estados y selección de ataques
permanecen pendientes. Se mantienen las animaciones Pokémon de Mondria.


## Iteración GBA-C: pixel art nativo del terreno

- El terreno de respaldo de Mondria (suelo, roca, escaleras y niebla) se dibuja
  directamente en casillas **24×24** con patrones originales. Antes se dibujaba
  en 32×32 y se reducía con un transform, perdiendo detalles de un píxel.
- Las rocas a más de una casilla del suelo revelado quedan en sombra, como ya
  ocurría con los atlas opcionales; las cornisas solo se iluminan junto a suelo
  descubierto. No se inspecciona información oculta del servidor.
- El atlas opcional, la cámara de proximidad y los Pokémon animados mantienen
  sus contratos actuales; solo los actores siguen usando coordenadas virtuales
  32×32 para preservar el anclaje de sprites.
- Las pruebas verifican que no hay reescalado del terreno y que la profundidad
  de las paredes no revela casillas desconocidas.

El arte nuevo es **original y procedimental**, no contiene recursos extraídos de
Nintendo. Desde la iteración GBA-D también se distribuyen atlas propios generados
localmente y verificados, con opción a sustituirlos por recursos autorizados.

## Iteración GBA-D: atlas originales incluidos

- `tools/mystery-dungeon/generate-original-gba-atlas.mjs` genera quince PNG
  originales: tres biomas, con hoja base y cuatro variaciones de 432×192 píxeles
  (18×8 casillas de 24×24). Reutiliza el índice de 47 reglas DTEF existente.
- Los atlas quedan versionados en `client/public/dungeon/gba/atlas/` y cargan
  automáticamente. No se requiere usar SkyTemple ni una ROM para ver el terreno.
- El generador incorpora `--check`, rechaza sobrescribir gráficos personalizados
  sin `--replace` y solo escribe nueve archivos de nombre conocido.
- Dos pruebas locales verifican tamaño, canal alfa, variaciones, determinismo,
  archivos publicados y protección de arte personalizado. Pasaron **2/2**.
- Las herramientas antiguas de extracción de NDS permanecen archivadas en
  `tools/` para compatibilidad, pero sus rutas no forman parte de este modo.

Estos atlas son una base artística original; la investigación de las reglas y
la mayor fidelidad visual de GBA continuarán en próximas iteraciones.

## Iteración GBA-E: variedad y transición del terreno

- Aumentadas de dos a **cuatro variantes** por bioma (15 hojas en total),
  con musgos más definidos, cristales de varias puntas y vetas volcánicas.
- Los contactos entre suelo y roca emplean bordes irregulares de un píxel,
  con reglas cardinales DTEF para evitar marcos rectos repetidos.
- Tanto la vista previa como la mazmorra autoritativa consultan las cuatro
  variantes. Los atlas locales antiguos que solo aportan dos siguen dibujando
  su distribución previa; una hoja ausente cae sobre el atlas base.
- Las pruebas locales del generador pasaron 3/3 (tamaños, transparencias,
  determinismo, bordes y protección frente a sobreescritura).

Esta iteración solo modifica imágenes de terreno y presentación; los turnos,
la niebla, las colisiones y las partidas guardadas permanecen intactos.

## Iteración GBA-F: profundidad, sombras y movimiento de actores

- El héroe y los enemigos visibles se dibujan en orden de **profundidad de
  los pies**, usando la interpolación visual durante la caminata. Un rival al
  sur aparece delante y uno al norte detrás, incluso a mitad de una casilla.
- Las sombras de sprites animados e iconos siguen exactamente su movimiento;
  su ancho se adapta a la huella visual con un límite para criaturas grandes.
- Las animaciones originales de Mondria, los recortes de sprites, la niebla y
  el estado autoritativo de los turnos no cambian.
- Pruebas de regresión cubren cruces de Pokémon, sombras en movimiento y
  mantenimiento del filtro de píxel más cercano. No se ejecutó el test completo
  del cliente en esta iteración.
