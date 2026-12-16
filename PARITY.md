# Paridad jugable — Red Rescue Team

## Agente responsable

Aplicar [explorers-gba-parity](.agents/skills/explorers-gba-parity/SKILL.md) para cada bloque de desarrollo. Registrar estados investigado, extraído, implementado, integrado, probado y verificado contra ROM; ninguno sustituye al siguiente.

## Alcance

Desde el despertar del protagonista en el bosque (después del test de personalidad) hasta el final de la historia y postgame, el comportamiento de campaña debe coincidir con la ROM GBA de referencia del propietario. No se exige copiar autenticación, marca o interfaz de acceso. Las adaptaciones web de resolución y mandos deben preservar el comportamiento del juego; las extensiones multijugador se mantienen separadas.

Referencia local: D:\pmd.gba. No publicar el cartucho ni nuevos recursos extraídos sin autorización.

## Estado inicial (auditoría estática, no certificación visual)

| Secuencia | Ruta productiva | Divergencia o evidencia pendiente |
| --- | --- | --- |
| Despertar y conversación inicial | client/public/dungeon/awakening/index.html, quiz.json, model.mjs; cuenta abre el iframe | Coreografía y duración no certificadas; comprobar animaciones, cámara, retratos y texto de cada idioma contra ROM. |
| Llegada de Butterfree y entrada a Bosque Menudo | mismo iframe; account-campaigns.ts recibe intro-complete y crea campaña | Trayectoria parcial; verificar eventos, transiciones, puntos de entrada y scripts concurrentes. |
| Bosque Menudo | server/src/expedition/engine.go y rules.js; client/public/dungeon/awakening/tiny-woods.html | Runtime híbrido; comparar generación, turnos, IA, ataques, objetos, visión, EXP y rescate. Catálogo de especies opcional, otros catálogos no certificados como consumidores. |
| Reunión de Caterpie | server/src/campaign/story.go; client/game/src/lobby/account-rescue-story-view.ts, account-ground-story.ts, account-story-audio.ts | Tres pasos de celebración frente a reconstrucción offline con 19 mensajes por variante; no existe conexión productiva con el plan original. |
| Base y capítulos siguientes | server/src/campaign y client/game/src/lobby | Progresión simplificada, escenas y diálogos manuales; auditar cronológicamente. |

## Condiciones de aceptación

Una escena se marca verificada solo con evidencia de ROM y de ejecución desde Nueva Partida en el cliente servido por Go: mapa, script, actores y posiciones, movimiento y animación, expresiones, cámara, efectos, música/SFX, transición, reanudación persistida, pruebas productivas y comparación visual. Para expediciones añadir reglas de combate, IA, turnos y economía.

Cada cambio debe declarar qué archivo productivo consume el dato y cómo llega a una partida nueva o existente. Una prueba histórica o un preview aislado no certifican la campaña. No reiniciar datos ni modificar guardados sin política de compatibilidad. No avanzar sobre la siguiente escena dando por terminada la anterior sin evidencia. Los informes de herramientas pueden identificar candidatos, no certifican por sí solos fidelidad.

## Configuración

El servidor admite MONDRIA_PMD_SPECIES_JSON, MONDRIA_PMD_MOVES_JSON, MONDRIA_PMD_MOVEMENT_JSON, MONDRIA_PMD_COMBAT_TYPES_JSON y MONDRIA_PMD_COMBAT_WEIGHTS_JSON en server/.env. El arranque comprueba existencia de los archivos y registra su presencia. La lectura confirmada de especies en rules.js sigue siendo un piloto; el resto de claves son configuración disponible, no una declaración de integración. No se habilitan catálogos automáticamente. La migración de guardados y la comprobación de hashes permanecen sujetas a los contratos del motor.

## Corte 1 — despertar: integración parcial

**Evidencia inspeccionada:** pret/pmd-red, commit ce5a84a02e9bc5101977908da470fa85fc59e5ff, `src/data/ground/ground_data_d01p01_station.h`, GS178 g1 s0/s1. Se contrastaron las 38 entradas de diálogo del paquete existente con el orden de extracción de readAwakening. El script muestra WAIT, ROTATE_TO, FANFARE_PLAY2, WALK_GRID, AWAIT_CUE y NEXT_DUNGEON. No se ha leído la ROM europea local durante este bloque.

**Integración productiva:** `client/public/dungeon-runtime/awakening-timeline.mjs` es consumido directamente por el iframe de Nueva Partida. Implementa una presentación parcial de esperas explícitas, cambios de orientación, cues numerados disponibles, llegada animada de Butterfree y salida de héroe/compañero por enlaces 8–13 hacia la primera mazmorra. Usa las hojas Walk locales si existen. La finalización usa el mensaje de campaña existente y no altera los guardados de PostgreSQL. Se conserva la plantilla de reimportación alineada y se recalcula el manifiesto.

**Estado:** integrado parcialmente. Se verificaron la estructura de quiz.json, sintaxis y ocho comprobaciones del módulo con el paquete actual mediante evaluación JS; se añaden pruebas Node y verificación HTTP en CI. Falta ejecutar la nueva suite y comprobar visualmente en navegador y ROM. Los WAIT explícitos se reproducen a 60 ticks/s como aproximación; no se han resuelto esperas concurrentes, funciones de sueño/despertar, retratos/expresiones, efectos, giros intermedios, fade/cámara, semántica exacta de velocidad WALK_GRID ni todas las variantes PARTNER_TALK_KIND. La salida espera los dos recorridos completos, no reproduce todavía el disparo nativo de NEXT_DUNGEON durante el recorrido. Los seis cues identificados son opcionales hasta importar y verificar los audios locales. No se marca esta escena como verificada.

Para incorporar únicamente los efectos originales disponibles, sin reimportar mapas o sprites: `npm run gba:awakening:cues -- "RUTA_AUDIO_NUMERADO"`. Después ejecutar `npm start` para reconstruir el paquete servido. Los archivos nuevos derivados del audio permanecen locales; no confirmar cambios generados de quiz/manifest que describan recursos privados. Las pruebas de producción se ejecutan con `npm run test:gba:awakening`.

## Siguiente corte vertical

Despertar → conversación → aparición de Butterfree → entrada a Bosque Menudo, con pruebas del cliente real y comparación del cartucho. Después validar la mazmorra y la reunión. Mantener cada bloque integrado en producción, no desarrollar una segunda historia en herramientas.

## Corte 2 — evidencia local y continuidad de Butterfree

El propietario ejecutó las herramientas con PMD_RED_ROM: 158 pruebas aprobadas, ninguna omitida. La extracción B24P obtuvo 11 cabeceras verificadas, 264 estaciones y 106 mapas de referencia; la auditoría sigue siendo estática y registra 0 capítulos certificados. Los seis cues del adaptador están disponibles localmente. La suite productiva anterior al commit 9892618 aprobó 5 pruebas.

El adaptador productivo conserva el punto final de llegada de Butterfree durante el diálogo y la salida, valida posiciones y reproduce el ciclo W/S/E/S de 30 ticks de GS178 g1 s1. El disparo del ciclo todavía es una aproximación asociada al último mensaje, no una implementación de AWAIT_CUE(7). Se añaden regresiones del ciclo, continuidad espacial y entradas inválidas. No se ha ejecutado la suite nueva contra el entorno local ni certificado la escena. No hay cambios en guardados.

## Corte 3 — protección de checkpoints y ciclo de escenas

El servidor impide saltar el checkpoint de nombramiento del equipo (commit 455f5c6). El cliente productivo invalida notificaciones de controladores descartados y limpia errores al recuperar una escena. Los 11 checkpoints existentes y la estructura de guardado se mantienen. No equivale a ejecutar GS178 g3 ni a recuperar la entrega original de recompensas. Pruebas de este corte pendientes.

## Corte 4 — conexión de diálogo local a campaña

`npm run gba:reunion:install-local -- D:\\pmd.gba` genera un paquete local ignorado por Git. El cliente servido lo consume en los tres checkpoints de reunión, con 19 páginas repartidas provisionalmente 7/7/5. Las páginas no envían comandos al servidor hasta terminar el checkpoint; la reapertura reinicia el checkpoint. Se conserva el storyboard anterior cuando falta el paquete o el idioma no está soportado. Solo variante 0 activa; las dos variantes se exportan. Los controles de formato se simplifican y la coreografía existente sigue siendo representativa. Falta ejecutar el compilador contra la ROM local, comprobar los argumentos de hablante, el mapeo PARTNER_TALK_KIND, recompensas, persistencia de subpáginas y comparación audiovisual. No se certifica la escena.

## Corte 5 — proyección concurrente parcial en runtime

El paquete local añade timelines por variante, con fases de mensajes, movimientos relativos, enlaces X conservando Y, orientación absoluta, borrado de actores y cues 450/457/470. El renderer productivo consume las ventanas de mensajes y mantiene el contrato de checkpoints. Las fases se proyectan a 60/s como hipótesis; no es un intérprete nativo. Faltan rotaciones indirectas, retratos, efectos, cola de audio concurrente, recompensas autoritativas, tramo posterior al último mensaje, variante por especie y validación de anclajes. Los cinco idiomas se exportan. Pruebas y ejecución B24P pendientes para este corte.

## Corte 6 — cierre de reunión y canales de audio

El consumidor productivo ejecuta la ventana final tras confirmar el mensaje 19 y solo solicita el checkpoint al terminar. Se añaden rotaciones hacia enlaces X, canales de SFX independientes por ID y exclusión de duplicados en límites de fase. La selección de variante sigue en 0, no hay servicios de recompensas ni expresiones completas; los tiempos del replay son hipótesis. Pruebas y ejecución real B24P pendientes.

## Corte 7 — recibo de recompensas y retratos

IDs de recompensa corroborados con include/constants/item.h: 55 Oran, 66 Pecha, 63 Rawst. Se registra recibo JSONB idempotente bajo bloqueo de partida existente. No equivale a inventario utilizable ni a un servicio de almacenamiento. El cliente puede proyectar expresiones 0/1/4 a recursos semánticos locales; restantes expresiones conservan retrato normal. El compilador conserva el parámetro original. Migración aditiva, sin borrado de partidas. Pruebas Go, PostgreSQL y ejecución B24P pendientes.

## Corte 8 — entrega efectiva en bolsa

La transacción de campaña aplica las tres bayas B24P al inventario existente, conserva el excedente en el recibo y evita duplicados. Los recibos antiguos se actualizan antes de iniciar Cueva Onda Trueno; no se otorgan retroactivamente a partidas que ya superaron esa transición. Aranja recupera hasta 100 PS, Meloc elimina veneno y Safre quemadura, según dungeon_config.c y dungeon_item_action.c. No se implementan todavía el almacenamiento accesible, el consumo sin efecto, ni las demás diferencias de inventario nativo. Pruebas Go y build local pendientes.

## Corte 9 — recuperación de reserva

La reserva persistida puede reclamarse desde el refugio mientras la expedición principal está cerrada y el equipo está formado. El servidor valida los IDs originales y capacidad antes de modificar bolsa y recibo en la misma transacción. UI provisional independiente de Kangaskhan; sin inventario general ni almacenamiento nativo. Pruebas pendientes.

## Corte 10 — derrota y reintento en Bosque Menudo

`npm run gba:defeat:install-local` compila los 11 mensajes por variante de GS178 g2 desde la referencia fijada. El cliente productivo presenta la escena al recibir estado fainted de Tiny Woods (no en abandon ni revisit), y solo entonces solicita retry-expedition. El parser se ejecutó contra la fuente fijada en un aislamiento JS: 11 mensajes en ambas variantes. Las poses, salida y esperas son aproximadas; inglés usa variante 0, español y portugués conservan fallback. No es certificación ROM; build y prueba de flujo real pendientes.

## Corte 11 — variantes y medios locales

sTalkKindTable de src/main_loops.c confirma valores 1 (Squirtle/Totodile), 3 (Torchic/Chikorita) y 2 (resto). GS178 g2/g3 seleccionan caso 1 o default. Se conecta el selector a ambas vistas; salida de derrota después de confirmar el último texto, con extremos de links 10/13 corregidos. `npm run gba:reunion:install-media` instala recursos locales ya exportados en rutas consumidas por el cliente; no modifica el ROM ni incluye medios en Git. Movimiento, tiempos y expresiones siguen sin certificación audiovisual. Build y pruebas integrales pendientes.

## Corte 12 — primera base y mañana

Compilación local `npm run gba:base:install-local` sobre la referencia fijada. Checkpoints existentes 3–10, variantes nativas 1/2/3, diálogos del camino de aceptación. Verificación del parser en aislamiento JS contra ambos encabezados de referencia: {"1":{"3":19,"4":5,"5":2,"6":3,"7":1,"8":29,"9":2,"10":11},"2":{"3":19,"4":5,"5":2,"6":3,"7":1,"8":29,"9":2,"10":11},"3":{"3":19,"4":5,"5":2,"6":3,"7":1,"8":29,"9":2,"10":11}}. No se modifica el progreso persistido, ni se incluye texto original en Git. Presentación inglesa con poses existentes; esperas extraídas como metadatos, no ejecutadas en este corte. Las decisiones negativas, traducciones B24P, acciones de buzón, animaciones y certificación audiovisual siguen pendientes. Compilación de cliente no ejecutada.

## Corte 13 — decisiones interactivas de primera base

Se extraen las ramas de rechazo y sus etiquetas de GS9 g17/g20, con validación del parser sobre ambos encabezados fijados: {"1":{"4":{"at":0,"reject":3},"10":{"at":9,"reject":2}},"2":{"4":{"at":0,"reject":3},"10":{"at":9,"reject":2}},"3":{"4":{"at":0,"reject":3},"10":{"at":9,"reject":2}}}. El cliente permite aceptar/rechazar repetidamente sin adelantar el servidor; el nombre de equipo sigue siendo obligatorio. Se consumen esperas explícitas de la proyección (no equivalen al reloj nativo) y se corrigen NAME_2 y POKEMON_0. Solo paquete inglés de referencia v2, falta extraer B24P, ejecutar build y prueba audiovisual real. No se altera la base de datos.

## Corte 14 — rescate de Magnemite

`npm run gba:thunderwave:install-local` recupera seis mensajes por variante desde GS181 g1 y GS180 g3. El parser se comprobó contra los dos encabezados fijados, incluyendo slots 4/5/4/3/2 y servicios de recompensa 3/58/63. Integración de los checkpoints 11–12 en inglés; las escenas 13–15 conservan presentación provisional. Posiciones iniciales tomadas de los registros de actores, cámara y desplazamiento no certificados. El recibo de 500 Poké, Semilla Revivir y Baya Safre ya existe en Go; no se cambia aquí su semántica ni se otorga inventario nuevo. Build y ejecución B24P pendientes.

## Corte 15 — localización europea de la primera base

`npm run gba:base:install-local` seguido de `npm run gba:base:localize -- "D:\\pmd.gba"` genera paquetes por checkpoint y lengua bajo story-local. La coincidencia compara texto inglés normalizado y conjunto de argumentos, rechaza ambigüedad o controles no proyectables, y limita búsqueda a spans de encabezados verificados. No equivale a demostrar el orden ni las instrucciones alcanzables. El informe local registra coincidencias y huecos sin texto original. Se añade regresión sintética; la cobertura real de B24P todavía no se ha medido. Los checkpoints sin paquete completo conservan fallback.

## Corte 16 — recompensa de Cueva Onda Trueno

IDs 58 y 63 corroborados con include/constants/item.h. dungeon_damage.c confirma la sustitución por ITEM_PLAIN_SEED y restauración de HP/hambre. La proyección actual actúa al cierre de turno, prioriza líder y usa bolsa compartida; no reproduce el momento exacto de impacto, IQ Item Master, held/sticky items ni reset completo de campos nativos. El recibo y la bolsa se actualizan bajo la transacción existente. Los 500 Poké siguen sin billetera utilizable. Pruebas Go añadidas, build no ejecutado.

## Corte 17 — monedero y retorno a la base

`script_item.c` confirma que la tabla de recompensas 3 entrega 500 Poké y `include/constants/item.h` fija MAX_TEAM_MONEY=99999. Se añade saldo y marca de liquidación, con migración de recibos históricos y rechazo íntegro al exceder el límite. No se implementan compras, banco ni pérdida por derrota. Paquete Thunderwave v2: GS181 g1, GS180 g3, GS9 g23/g25 y GS12 g6, recuento por variante {"1":{"11":1,"12":5,"13":5,"14":1,"15":9},"2":{"11":1,"12":5,"13":5,"14":1,"15":9},"3":{"11":1,"12":5,"13":5,"14":1,"15":9}}. Se verificó el parser en aislamiento JS; se conservan posiciones iniciales de g23/g25, sin certificar movimiento o temporización. Regenerar `npm run gba:thunderwave:install-local`; texto inglés local, demás idiomas provisionales. Build y Go pendientes.

## Corte 18 — Monte Acero (integración provisional)

Admisión Go condicionada a story=11, cave=5 y Cueva Onda Trueno completada. El motor ya contiene nueve pisos, jefe Skarmory y encuentro Magnemite; se conecta al cliente productivo con controles scene-next. Terrenos 39/40/64 (5/3/1) y música 120 de los catálogos existentes y bg_music.h fijado. `node tools/mystery-dungeon/repair-explorers-story-assets.mjs --mt-steel --rom "D:\\pmd.gba"` compila recursos originales locales; música 120 debe existir en la instalación. Acceso desde tablón es adaptación provisional: falta la cadena de misiones previas y presentación exacta de Diglett, eventos y regreso. No se certifican los diálogos provisionales ni el reintento (conserva el inventario y nivel del intento fallido). Build, Go y ROM pendientes.

## Instalación conjunta de datos originales

`npm run gba:catalogs:install -- --rom "D:\\pmd.gba"` genera los cinco catálogos mediante extractores existentes, comprobando revisión fijada, ROM y digest de especies en datos derivados. No regenera archivos existentes incompatibles. `npm start` autodetecta el conjunto completo si no hay configuración explícita. El log `configured` comprueba disponibilidad del archivo, no certificación mecánica. `beginCampaignExpedition` consume especies para partidas nuevas; partidas legadas mantienen su progresión y no se migran implícitamente. El motor de campaña todavía no conecta todos los pilotos de movimientos, terreno y pesos. Ejecución del instalador y arranque real pendientes en Windows.

## Corte 19 — eliminar sustituciones silenciosas de la primera mañana

La prueba del jugador detecta una adaptación a partir de la segunda misión. Se exige paquete local de origen para checkpoints 3–10 en lenguas B24P; faltantes no avanzan. Paquete v3 proyecta modos y tramos de mensaje, cambia toma al link 14 y usa posiciones GS9 g18/g20; recordatorio del buzón GS9 g19 extraído (todavía falta conectar su interacción). Se verificó el compilador contra los encabezados fijados; cobertura española y ejecución real dependen del cartucho local. No se certifica el reloj concurrente ni el recorrido a la entrada GS180 g1. No se cambia el esquema ni se retroceden partidas.

## Corte 20 — recuperar interacción de primera misión

GS9 g18 CALL_STATION(19,0), recordatorio g19 s0 y evento de carta g20. La campaña monta una fase de exploración restringida antes de la carta, sin avanzar checkpoint hasta la decisión. Tras aceptarla, la ruta sur inicia la segunda misión y oculta accesos online. Colisiones locales aún conservadoras, posiciones de exploración representativas y salida directa provisional (falta selector de destinos nativo y GS180 g1). No se reproduce la lógica entera de GBA. Pruebas de navegador y localización real pendientes.

## Recuperación de investigación de mecánicas tras separación y migración Go

Auditoría estática 2026-12-13. La investigación no se perdió: `tools/mystery-dungeon/RED_RESCUE_PARITY.md` conserva el trabajo hasta fase 2C.8B.1 (clima y daño ambiental); su último recuento previsto de 678 pruebas no demuestra que todas se ejecutaran. Los módulos `red-*.ts`, el reductor y sus suites se conservan en `server/test/compat/`. Referencia mecánica fijada: pret/pmd-red@69fd3c11cb8d90fc727984344ef5f3e90226f2c8. No reinvestigar ni reemplazar estos resultados con fórmulas de otros juegos.

### Divergencias de la ruta real

- `server/src/expedition/engine.go` ejecuta `rules.js` mediante Goja. Layout, líquido y núcleo de daño tienen puentes Go, pero la migración del motor no es nativa completa.
- En `rules.js`, `beginCampaignExpedition` usa el catálogo de especies para una partida nueva; al reintentar preserva el modelo anterior. `beginThunderwaveExpedition`, `beginMtSteelExpedition` y revisitas conservan la marca de progresión existente. Las partidas sin `redProgression` mantienen la fórmula legacy; `shareStoryExperience` usa nivel=floor(EXP/10) para el compañero legacy.
- `ensureStoryCompanionCombat` no crea vitalidad de compañero para runs legacy. La IA de combate del compañero original requiere progresión piloto; tener el sprite visible no acredita entidad combatiente.
- `applyCampaignExpedition` solo entrega `rescueTeamRules` y, cuando existe, `redCatalog` a `stepSkyDungeon`; no entrega `redMoveCombat`. No hay invocación de `initializeRedMovePilot` en el bundle productivo. Los cuatro catálogos adicionales llegan a configuración pero no a la inicialización de combate.
- Reclutamiento: `redRecruitThreshold/redRecruitRoll` están en la referencia TS; no están presentes en el bundle productivo. No confundir la tirada estudiada con un sistema completo: elegibilidad, áreas, capacidad, diálogo, incorporación, consolidación y persistencia requieren integración.
- Instalación de cinco catálogos y ejecución de pruebas históricas no activan estas mecánicas en una partida existente.

### Orden de recuperación obligatorio

1. Contrato Go de catálogos, perfiles y digests; fixtures verificadas y diagnóstico no sensible del perfil de cada run; plan de compatibilidad/migración explícito para partidas anteriores, sin destruirlas.
2. EXP por especie/nivel/método de ataque, curvas, cinco estadísticas, niveles múltiples, reparto y persistencia; compañero real, posición, HP y ataque por turno. Verificar desde Bosque Menudo por la API productiva, no solo funciones puras.
3. Portar movimientos/PP/aprendizaje y selección IA del compañero/enemigos, contratos de eventos y HUD; conservar decisiones experimentales identificadas como tales. No activar globalmente pilotos incompatibles.
4. Reclutamiento con gates de historia, líder, distancia, área de amigos, cupo/tamaño, tirada y consolidación; luego IQ/tácticas, objetos/servicios y economía.
5. Portar estados, velocidad, cargas, movimiento/terrenos, clima, generación/spawns/objetos y resto de reglas recuperadas. Eliminar Goja solamente tras equivalencia de las rutas migradas.

Criterio: cada bloque conecta datos y código en server/src con la campaña real, compara con la referencia histórica y ROM, y cubre guardado/reanudación y mensajes repetidos. Mantener pruebas Go en server/test/unit e integration. Este registro es diagnóstico y plan, no una corrección de gameplay; no se han ejecutado aquí Go, PostgreSQL ni la ROM B24P.

## Corte 21 — diagnóstico real de localización B24P

El informe del usuario deja solo checkpoint 7 instalado y 3/4/5/6/8/9/10 incompletos. `mondria-gba-story-evidence.zip` (navigation-report y actor-scripts) corrobora nativeMapId=9 header=4096032, grupos 16–19 y seis rangos de búsqueda; mapa 10 header=4465688 contiene otros grupos. Se verifica la topología y se separa recuperación de mensajes del reconocimiento de un script completo, sin declarar ejecución alcanzable. El índice exige texto y argumentos coincidentes, conserva rechazo de ambigüedad. Falta medir cobertura con la ROM local; no se altera el guardado ni se instala traducción incompleta.

## Mecánicas Go — corte 1: catálogo y progresión productiva

- `server/src/dungeon/progression/catalog.go` porta la validación del catálogo de 419 perfiles/386 Dex, mapeos internos, tablas de 100 niveles, cálculo de EXP (básico, movimiento, enlazado), crecimiento y límites desde la referencia histórica 69fd3c1. El digest SHA-256 sigue siendo sobre los bytes originales del archivo, compatible con guardados piloto. Los perfiles se comparten de forma inmutable por ruta absoluta y se fijan hasta reiniciar el proceso.
- `server/src/expedition/engine.go` conecta las operaciones nativas al bundle que realmente consume `applyCampaignExpedition`; `rules.js` ya no calcula ni valida la progresión por su cuenta. Se conserva el reductor transitorio para otras mecánicas y no debe regenerarse desde compat sin mantener estos puentes. La inicialización a nivel 5, recompensa por KO, umbrales de HUD y progresión individual del compañero piloto usan Go. La acción básica del compañero sigue en el reductor existente, no se ha portado su IA a Go ni habilitado en legacy.
- El arranque valida contenido de especies antes de abrir sesiones y distingue los otros cuatro catálogos configurados pero no integrados. El tablón identifica partidas legacy frente a progresión GBA, sin afirmar fidelidad total.
- Evidencia: pruebas de dominio originales ejecutadas con Go 1.23.2 en módulo aislado, mismos blobs de catálogo, fixture y prueba verificados por hash Git: 3/3 aprobadas. El bundle modificado pasa análisis sintáctico JS. No se dispone del checkout completo, Go 1.27.5, dependencias Goja ni ROM B24P en el entorno de ejecución. Las dos pruebas nuevas del API real Expedition (ataque del compañero, EXP 413/53 en fixture, niveles independientes, duplicados, reanudación y conservación legacy) quedan pendientes de ejecución local.
- Sin cambios de esquema, partidas ni política de migración. Las campañas anteriores a redProgression permanecen legacy; comprobar con partida nueva sin borrar la antigua. Los movimientos originales, PP/aprendizaje, IA autónoma completa y reclutamiento siguen pendientes. El multiplicador enlazado está portado como regla de dominio, no conectado a una acción de movimientos enlazados.
- Validación desde raíz: `go test ./server/test/unit/progression/... ./server/test/unit/expedition/... -count=1`, `go build ./server/src/...`, `npm run gba:catalogs:install -- --rom "D:\pmd.gba"`, `npm start`. No ejecutar pruebas destructivas sobre la base real. El siguiente corte debe recuperar movimientos/IA, con política explícita para migrar guardados legacy.

## Corte 22 — correspondencia de registros B24P

La ejecución local confirma los seis rangos y 4/8 checkpoints ES. Las entradas repetidas se distinguen con alineamiento monótono de registros por opcode, argumento y texto exacto; no se elige arbitrariamente una traducción. El compilador conserva 69/3/50/22/4 registros de formación/estación/mañana/carta/recordatorio. Se admite correspondencia estructural de la carta únicamente con todos los registros no-carta y cinco anclas de carta coincidentes. Esto no certifica las ramas extra regionales ni el timing. Falta ejecutar sobre B24P.

## Corte 23 — variantes regionales y texto de carta

Ejecución local: checkpoints ES 4/5/6/7/9 instalados; 241/261 entradas, quedan 12 ambiguas en 3, 2 en 8 y 6 ausentes en 10. La tabla de variables B24P aportada contiene HERO_TALK_KIND (39, tipo 8) y PARTNER_TALK_KIND (40); se verifica la fila regional contra ROM. Para grupos CF de HERO_TALK_KIND se proyectan registros D1 como mensajes del tipo y speaker del iniciador. Elegir la rama por defecto es una política provisional para partidas sin esa variable, no certifica género/personalidad. Las demás ramas mantienen selección existente; la correspondencia por grupo requiere anclas y texto exacto. Se amplía el decodificador de glifos según charmap.txt y se conservan parámetros de alineación; representación pixel-perfect pendiente. Validación real todavía requiere la ROM del propietario; no se reinician partidas.

## Corte 24 — evidencia de los últimos dos checkpoints españoles

El último informe local confirma 253/261 entradas y 6/8 checkpoints. Las seis entradas de carta corresponden a dos registros compartidos (3780456 y 3780600) con bytes occidentales 93 y 94. Los dos mensajes pendientes del checkpoint 8 comparten la fila de referencia 35 pero B24P añade una variante explícita 2 en el grupo CF 3755308 (variable 40, speaker 1). Se selecciona el registro 3755356 para kind 2 y 3755380 para kind 3, solo después de verificar el grupo completo, el texto exacto y la identidad de los argumentos. El resto de correspondencias no se altera. No se declara todavía cobertura ROM definitiva ni fidelidad de cinemática; la rama HERO_TALK_KIND por defecto sigue provisional.

## Corte — primera salida y entrada de Cueva Onda Trueno

Referencia fijada GS180 g1: cuatro actores en (23,19), (27,19), (23,16), (27,16), tres MSG_NPC(2), BGM_THUNDERWAVE_CAVE, WALK_GRID(153,0), NEXT_DUNGEON. Se conecta un selector local restringido a la misión admitida actualmente por Go y la escena de entrada previa a next-expedition; cancelar conserva el checkpoint, las partidas que ya están en la cueva no se retroceden. El compilador local extrae los tres mensajes originales; el localizador B24P busca secuencias exactas en scripts delimitados por referencias y geometría (entrada, final, reunión, exterior/interior); exige coincidencia de argumentos y de slot para Magnemite y rechaza ambigüedad. Los checkpoints 11–15 consumen las lenguas originales instaladas, sin resumen silencioso. `VALUE_0` proyecta B6F. No se certifica la lista completa del selector nativo, la aproximación a Magnemite, cues, giros, duración, reintento ni las reglas de mazmorra. No hay cambio de esquema ni de la autorización Go. Falta ejecutar el instalador sobre B24P, pruebas de Node/build y la comparación audiovisual. Si la búsqueda regional no coincide, comparte el informe local thunderwave-localization-audit.json (sin textos originales). La campaña posterior sigue pendiente.

Comprobación adicional: se ejecutó el compilador en aislamiento JS con los cuatro encabezados fijados (3 mensajes de entrada y 21 por variante de retorno). Se suspende el input de refugio mientras el selector modal posee el teclado/mando. No se ejecutó la extracción europea ni una partida real.

## Corrección del amanecer después de Magnemite

Evidencia del propietario B24P: entrada y pasos 11–13 localizados sin ambigüedad; paso 14 tenía 25 candidatos y tres traducciones españolas, paso 15 variante 1 dos candidatos y dos traducciones. El evento de referencia EVENT_M01E02B_L001 ejecuta GS12 g2, mapa 162 g1 y GS12 g19; GS12 g6 pertenece a eventos posteriores, no a este amanecer. Paquete Thunderwave v3 sustituye la página genérica por los cuatro pensamientos de GS12 g19 y exige mensajes MSG_QUIET(0) en el actor de la cama. GS9 g25 se restringe a colocaciones (31,36)/(34,50) y a las ramas seleccionadas por PARTNER_TALK_KIND=40 del B24P. Las ambigüedades restantes incluyen offsets sin texto en el informe. No se cambia el número de checkpoints ni los guardados. El sueño del mapa 162, inspección real del buzón y sincronización audiovisual siguen pendientes; no se certifica el amanecer completo. Validación del nuevo paquete contra ROM local pendiente.

### B24P — resultado de la segunda instalación

El propietario confirmó las cuatro lenguas en entrada y pasos 11, 12, 13 y 15, incluida la variante 1 previamente ambigua. Solo 14 tiene cero coincidencias. El mapa interior nativo 13, grupo 19, actor 0, script 4533980, presenta seis registros de texto; no se presume que todos sean mensajes directos. Se aplica al despertar la proyección de HERO_TALK_KIND=39 ya utilizada en el primer refugio: ramas MSG_VAR de pensamiento (textType 1, speaker 0) se proyectan por su caso por defecto y se someten de nuevo a coincidencia exacta, orden y argumentos. El informe incluye opcodes, ramas, offsets, índices de páginas y estado de tokens, sin exportar textos. La hipótesis de que los seis registros incluyen alternativas de héroe aún requiere ejecución con la ROM; no se fuerza ninguna coincidencia por número de grupo o por ordinal.

## Presentación del refugio — retrato del interlocutor

**Integrado:** `client/game/src/lobby/account-refuge-view.ts` consume `/dungeon/awakening/portrait/{species}.webp` con el ID `save.partner`, reutilizando el marco del diálogo de historia. Se comprobó en el árbol de Git la existencia de los 16 retratos de `CAMPAIGN_SPECIES`, incluido Bulbasaur (1). Se mantiene el texto, el comportamiento y el progreso actuales. No se atribuyen expresiones originales a los diálogos simplificados ni se certifica paridad con ROM; falta validar el cliente ejecutado y comparar las expresiones con la referencia local.

## Cueva Onda Trueno — derrota y reintento

Referencia EVENT_M01E02A_L004 → GS12 g18, L005 → GS180 g2: se extrae la página de amanecer y dos mensajes por variante del compañero, con fingerprint separado de GS180 g1. El paquete v3 amplía campos defeat/retries (sin modificar los cinco checkpoints guardados). El localizador verifica GS12 grupo 18 de mapa nativo 13, MSG_ON_BG_AUTO(30) y coincidencia exacta, y selecciona ramas de compañero para g2. La ruta productiva de derrota vuelve al interior del refugio, conserva la expedición fallida y pasa por selector y escena antes de solicitar retry-expedition; reanudar un intento fallido repite la presentación. NAME_2 en este contexto se resuelve como Magnemite, no Caterpie. El informe de reintento se separa de complete para no invalidar la ruta de victoria ya instalada; se exige paquete completo al entrar en cada escena nueva. No se modifican reglas de pérdida, persistencia, ni timing; la posición de exploración es una aproximación. Falta verificar extracción en ROM, compilación, reanudación y movimientos. Sigue pendiente sueño, buzón, transición a plaza y mecánicas de mazmorra. No se certifica 100%.

## Cueva Onda Trueno — primer sueño

La instalación aportada por el propietario confirma 82 entradas por idioma (ES/DE/FR/IT), complete y retryComplete, compilación Vite y arranque Go. El checkpoint 14 confirma los cuatro mensajes del actor B24P 4533980 tras proyectar HERO_TALK_KIND. No certifica ejecución audiovisual ni gameplay.

EVENT_M01E02B_L001 contiene GS12 g2, GS162 g1 (MUS_DREAM=4), GS12 g19. Se extraen diez pensamientos de GS162 g1 y se conecta la escena antes de checkpoint 14, con mapa A01P01 y actor oculto. La pista 4 y mapa requieren instalación local; el efecto animado, sueño en cama y flashes siguen pendientes. Se busca fingerprint de actor y efecto en la tabla nativa y se exige alineación exacta. La proyección por defecto HERO_TALK_KIND sigue provisional. El informe dream es independiente de complete. El paso de presentación 19 no modifica los cinco checkpoints persistidos, reanudar antes del despertar vuelve a mostrar el sueño. Extracción europea y pruebas de ejecución nuevas pendientes. No se certifica paridad de la misión.

## Cueva Onda Trueno — buzón vacío

GS9 g24 objeto 13 slot 2: dos mensajes de lectura frontal, dos de advertencia lateral; sector 1: pensamiento al intentar salir. Se recuperan los cinco mensajes y se conecta exploración restringida tras despertar, sin compañero ni accesos online. Solo lectura desde link 0 (252,292) mirando norte permite continuar a GS9 g25; el intento de salir activa recordatorio. Se utiliza el grupo B24P 23 candidato anterior al grupo 24 verificado por el propietario; se comprueban objeto/actor, coordenadas, slot, tipo de mensaje y texto exacto. El informe interludesComplete combina sueño y buzón. Las presentaciones 20–22 no se guardan como nuevos checkpoints; el recordatorio o advertencia reinician la posición local. Las colisiones, cámaras y animaciones de advertencia son aproximaciones. Falta validar ROM, compilación y ruta manual, así como la visita original a Plaza Pokémon. No se modifica la base de datos.

## Mecánicas Go — corte 2: movimientos y combate de campaña

Evidencia del corte 1: el propietario ejecutó las suites Go de progresión/expedición, compilación integral y npm start correctamente. Especies reales B24P validadas con digest abreviado 075e4b93710e; cinco catálogos disponibles.

- **Nativo Go:** `server/src/dungeon/combatdata` valida 413 movimientos, 419 learnsets, tipos y pesos Q8 vinculados al digest de especies. Conserva hashes de origen y digests de bytes, mapeos internos, PP, flags, rango, precisión doble, selección inicial hasta nivel 5 y aprendizaje por nivel con restricción IQ. Cache inmutable compartida por proceso. El arranque valida los tres catálogos de combate cuando el conjunto está completo.
- **Integrado en campaña:** `prepareCampaignCombat` utiliza el catálogo Go y elimina Dungeon Strike de las nuevas expediciones GBA; `applyCampaignExpedition` entrega el contexto de combate al reductor existente. Se habilitan IA de movimientos del compañero y enemigos, resolución de efectos ya soportados, PP y aprendizaje interno. Las transiciones a Cueva Onda Trueno/Monte Acero conservan slots y colas, recuperan PP y vuelven a generar slots de enemigos; revisitas conservan el perfil y consolidan aprendizaje. El HUD recibe los movimientos y PP del servidor, y el tablón diferencia el piloto activo. No se activa reloj fraccional, cargas avanzadas, clima ni terreno original; la ejecución/IA siguen siendo JS en Goja, no Go nativo.
- **Compatibilidad:** nuevas expediciones con progresión GBA y tres catálogos de combate completos habilitan el piloto. Partidas ya en una expedición de progresión GBA sin piloto conservan su estado hasta la entrada a una misión principal nueva; reconstrucción del learnset hasta el nivel actual sin resetear EXP. Revisitas no cambian de perfil. Campañas legacy sin redProgression no se convierten automáticamente. Digests incompatibles de pilotos restaurados se rechazan. El reintento inicial conserva la política previa de reiniciar la primera misión. Sin migración destructiva de PostgreSQL.
- **Monte Acero:** recuperadas las cinco tablas de encuentro de `data/dungeon/MtSteel/pokemon_found.json` y `floor_id.json` (pret/pmd-red@69fd3c1); comprobados IDs de `include/constants/monster.h`. La rama de spawns originales conserva ahora el guardián narrativo Skarmory (PMD 252, Dex 227, nivel 10 según tabla). Usa estadísticas derivadas de especie/nivel; falta comprobar overrides de jefe, geometría, cantidad de enemigos y RNG exactos contra ROM. Los pesos suman 10000 en los nueve pisos. El reparador local añade `--combat-roster --rom "D:\pmd.gba"` para instalar sprites de los encuentros originales de las tres primeras mazmorras sin tocar mapas, audio o guardados; fallback GBA limitado a Idle/Walk, animaciones específicas de ataque no certificadas.
- **Validación ejecutada:** análisis sintáctico de rules.js; auditoría en aislamiento JS contra las tablas originales fijadas: los 16 protagonistas tienen movesets iniciales soportados, cero fallos; pesos Monte Acero 9/9. Smoke de la ruta real JS con puentes nativos simulados: Tackle 22→21 PP, eventos de compañero y enemigo, transición a Cueva Onda Trueno y recuperación 22 PP. No equivale a ejecutar Goja, Go o ROM. Nuevas pruebas Go de catálogo, selección, turno/PP, revisión obsoleta, restore y transición añadidas; ejecución integral local pendiente. El jugador debe probar con una partida nueva GBA y conservar la anterior.
- **Pendiente:** elección de reemplazo de movimientos, visualización completa de eventos de estado/miss, equivalencia exacta de IA/RNG, ataques básicos, reclutamiento y áreas de amigos, migración explícita legacy, terreno/clima y eliminación de Goja. No se declara paridad total.

### Validación CI del corte 2

GitHub Actions 49169660374, commit 2c364ed: compilación Go productiva correcta, suite Go unitaria e integración aprobada (incluidos TestOriginalCombatCatalog, TestOriginalMovesInCampaign, TestOriginalCampaignProgressionAndCompanion y TestLegacyCampaignIsNotSilentlyConverted), extracción/cinemáticas independientes de ROM y build Docker correctos. Suite histórica: 472 aprobadas, 17 omitidas, 1 fallo de estructura porque el helper sintético catalog.go bajo fixture no termina en _test.go. Se ajusta la auditoría para permitir exclusivamente paquetes fixture en el árbol de tests y prohibir sus importaciones en src. El smoke Docker alcanzó /health=ok pero falló una comprobación posterior; se corrige el seguimiento de la redirección estándar de Go FileServer al solicitar index.html. Revalidación de ambos ajustes en CI pendiente. No se han ejecutado la extracción B24P, el instalador de sprites ni la partida del propietario.

## Mecánicas Go — corte 3: gestión de movimientos y requisitos de reclutamiento

El propietario confirmó en de9de4a la compilación, suites Go, instalación de 17 actores GBA (Idle derivado de Walk, Walk nativo), carga del catálogo de especies 075e4b93710e y movimientos c9ff2bd59cfc. No es certificación audiovisual.

- **Integración jugable:** `learn-move` permite decidir la primera oferta de aprendizaje del héroe o compañero y reemplazar un slot o declinar. La decisión se valida en Go (`combatdata/learning.go`): especie, nivel, cola, PP y slot. Se incrementa revision sin gastar turno/hambre/PP de otros movimientos; se rechazan IDs arbitrarios y comandos obsoletos. Se conserva la cola determinista de Mondria, que no es el sorteo exacto de dungeon_leveling.c. Los efectos no soportados quedan diferidos.
- **IA del compañero:** `companion-move-enabled` configura los movimientos permitidos por el jugador; flags nativos de decisión, filtro real de selección, persistencia dentro de companionLearning, preservación al aprender/recuperar PP/transitar/revisitar. Fuente: MOVE_FLAG_ENABLED_FOR_AI, InitPokemonMove, dungeon_menu_moves.c y dungeon_ai_attack.c. No implementa aún enlace de movimientos ni el algoritmo entero de IA original. Si se desactivan todos, el ataque básico existente sigue disponible. El menú real de expedición (Movimientos) muestra los PP del compañero, estrellas de activación y primera oferta de aprendizaje por actor, con ES/EN/PT y controles existentes. El cliente valida la proyección y no envía especies, EXP ni PP arbitrarios.
- **Reclutamiento (núcleo Go, todavía no conectado a incorporaciones):** `dungeon/recruitment` recupera la condición de KO acreditado al líder, adyacencia y visibilidad, quest/dungeon, área de amigos y excepción GetUnk12, restricciones por especies/legendarios, cuatro miembros/seis unidades de tamaño, umbral en milésimas, bonus nivel/Lazo Amistad. Fuente fijada 69fd3c1: dungeon_damage.c, dungeon_mon_recruit.c, event_flag.c, dungeon_data.json y constantes. Bosque Menudo deshabilita reclutamiento por mazmorra; Cueva Onda Trueno y Monte Acero lo permiten en sus datos, pero QUEST_CAN_RECRUIT requiere SCENARIO_MAIN > (5,0). EVENT_M01E02B_L008 alcanza (5,0) tras SET_RESCUE_CONQUERED(RESCUE_DUNGEON_MT_STEEL); EVENT_DIVIDE_FIRST avanza a (5,1). No confundir esta condición con los checkpoints Mondria ni permitir reclutamiento antes de la escena/desbloqueo original. Pendiente mapear checkpoint, Áreas de Amigos, actor adicional, combate, oferta/aceptación, persistencia y consolidación; no se activa la tirada en la partida real ni se altera su RNG.
- **Validación:** CI 49171150075 / 7c3c68a: compilación Go, pruebas unitarias/integración Go, suite compat TypeScript, pruebas GBA sin ROM y manifiesto productivo aprobados. Auditoría JS con datos originales: 123 movimientos admitidos por este perfil, todos tienen etiqueta de presentación. Pruebas nuevas ejercitan decisión/declinar, PP intacto, revisión, restauración, deshabilitar ambos movimientos y ausencia de companion-move, y requisitos/roll de reclutamiento. Prueba de aprendizaje por oferta usa snapshot sintético, no demuestra todo el proceso original de nivel. Distribución CI aprobada: build Docker, health, recursos web y sesión local. Suite histórica: 473 aprobadas, 17 omitidas, 0 fallos. Comparación jugable/visual y ejecución B24P de estos cambios pendientes.
- **Recursos locales:** el renderer actualizado cambia la entrada tiny-woods.html del manifiesto. El reconciliador restore-local-awakening-metadata.mjs usa manifest anterior de Git, manifest local y quiz respaldados; verifica hashes, detecta conflictos y conserva los recursos locales sin recuperar un renderer antiguo. Instalación de sprites y catálogos anterior no necesita repetirse. Herramienta nueva aún no ejecutada en Windows. No se modifican partidas ni esquema PostgreSQL.

## Diagnóstico de sprites mediante registro de combate

Adaptación de presentación web integrada: los impactos enemigos incluyen el ID de especie del atacante desde el reductor productivo; el registro ES/EN/PT identifica al agresor, incluso si golpea al compañero. No modifica daño, IA ni progreso. Pruebas de ejecución y contraste ROM pendientes.

## Niebla de exploración

Adaptación visual integrada: el renderer productivo y su plantilla eliminan la excepción de fondo plano en Cueva Onda Trueno y Monte Acero; reutilizan la textura opaca de Bosque Menudo para áreas desconocidas. Se conserva la proyección autoritativa y el sombreado de terreno recordado. Paleta compartida provisional, comparación visual con ROM y prueba de navegador pendientes.

## Mecánicas Go — corte 4: zonas de recreo y ciclo de reclutamiento

El propietario confirmó en Windows las suites unitarias del corte 3, compilación Go y reconciliación de metadatos correcta; el log del cliente terminaba durante Vite, por lo que no se registra un arranque completo nuevo.

- **Datos originales nativos:** `dungeon/friendarea/catalog.go` contiene las 57 áreas (ID 1–57), precios, método de desbloqueo y 413 slots permanentes, transcritos de pret/pmd-red@69fd3c1 `include/constants/friend_area.h`, `src/dungeon_data.c` y nombres de `src/strings.c`. 19 áreas de tienda durante historia, 26 postgame, 4 Wonder Mail y 8 condiciones legendarias; el precio no convierte una recompensa especial en artículo de tienda. `recruitment/dungeons.go` recupera las restricciones de las 98 entradas de dungeon_data.json (límite al entrar de 1, 3 o 4; distinto del máximo de 4 activos y 6 unidades corporales en exploración).
- **Integrado en el juego real:** el Go WebSocket de expediciones proyecta la restricción de reclutamiento original de Bosque Menudo/Cueva Onda Trueno/Monte Acero; el tablón valida y explica el bloqueo. El Wigglytuff de la plaza recibe del servidor, solamente al interactuar por proximidad, las áreas de los dos Pokémon de la partida seleccionada y sus ocupaciones; se derivan de las especies autenticadas en PostgreSQL y del catálogo local GBA. `pokemon.c` registra las áreas al crear líder/compañero; no se inventan áreas si falta el catálogo. Proyección informativa ES/EN/PT, nombres de área originales EN, no visita física ni tienda abierta. El visitante ya existente es una adaptación de la plaza web.
- **Núcleo Go no activado para incorporaciones:** propiedad de áreas deduplicada, compra pura con precio, saldo, estado de introducción/postgame y repetición sin doble cargo; rangos de slots originales y selección del primer slot libre. `recruitment/roster.go` implementa oferta a partir de tirada y elegibilidad, aceptación/declinar, apodo de recluta de 10 caracteres, conservación de progreso y movimientos, consolidación de supervivientes tras salida exitosa y elección explícita de despedida cuando el área está llena. Se protege líder/compañero y no se elimina un Pokémon automáticamente. El límite de 16 caracteres de identidades Mondria existentes se conserva. Las funciones son transiciones nativas, todavía no conectadas a transacciones PostgreSQL, actores adicionales ni a KO real. Las restricciones especiales y la confirmación adicional de despedidas irrepetibles siguen pendientes.
- **Bloqueo cronológico verificado:** la campaña productiva actual termina en Monte Acero; `campaign/story.go` solo tiene checkpoints de Bosque Menudo y Cueva Onda Trueno, `expedition/engine.go` no abre una cuarta misión y el cliente da por terminada la historia de Monte Acero al limpiar la mazmorra. No existe recibo de introducción de Wigglytuff. Fuente original: EVENT_M01E02B_L008 alcanza (5,0), EVENT_DIVIDE_FIRST avanza (5,1), EVENT_M01E03A_L001 ejecuta las subestaciones interior 2, mapa 162 estación 3 e interior 22 y llega a (5,2). `ground_script.c` función 0x17 concede Wild Plains (12) y Mist-Rise Forest (18); 0x19 concede el área de Magnemite y crea el recluta narrativo PMD 81, nivel 6, EXP 4560, PS 38, ataques 20/18, defensas 20/16, IQ 1, Metal Sound/Tackle/Thundershock. Debe localizarse la llamada exacta de estas funciones en el script y reproducir la escena antes de emitir el recibo; no grant al mero clear. `dungeon_misc.c` sub_8068BDC y `run_dungeon.c` distinguen consolidación exitosa de pérdida; área llena exige diálogo de despedida, no bloqueo anticipado de la tirada.
- **Pruebas:** CI 49192356854 / 91af21f: tres jobs verdes (Go, compat, GBA, distribución), TestOriginalAreaCatalog, TestStarterAreasAndPurchase y TestRecruitOfferAndRosterConsolidation aprobados; compat 473 aprobadas/17 omitidas/0 fallos. Posteriormente se añadió tabla de restricciones de mazmorra, proyección Go, validación cliente y nuevas pruebas; CI del corte ampliado pendiente al redactar. No se ha ejecutado la ROM o el navegador del propietario ni se han probado compras reales. Sin cambios del esquema PostgreSQL, guardados, catálogos privados ni recursos extraídos.
- **Próxima integración necesaria:** recibo narrativo real de introducción, grants y Magnemite idempotentes, persistencia transaccional de roster/propiedad/economía, añadir entidades activas a la mazmorra con colisiones/IA/EXP/PP/guardado, oferta del KO del líder, decisiones de incorporación y consolidación. No declarar reclutamiento jugable hasta conectar todos esos consumidores.

## Correcciones de campaña y presentación

Integrado: acceso al tablón desde primera salida, reintento de música Opus con gesto, supresión provisional de trampas sintéticas en las tres primeras mazmorras (incluidas expediciones existentes al procesar turnos), diagnóstico de sprites y ampliación del reparador local al roster real y legacy. Tablas nativas de trampas y recursos privados pendientes de validar; no se afirma paridad audiovisual ni ejecución de pruebas.

## Presentación de transiciones oscuras

Adaptación visual web: narración centrada, controles inferiores legibles y contador oculto en páginas oscuras. Se preservan texto, audio, temporización y checkpoints existentes; contraste visual con ROM y navegador pendiente.

## Mecánicas Go — corte 5: persistencia de zonas, tienda y recibos narrativos

El propietario confirmó db9dcca4c en Windows: 10 paquetes unitarios aprobados, build Go y Vite correctos, catálogos reales 075e4b93710e/c9ff2bd59cfc y servidor escuchando 4001. No se certificó la comparación jugable contra ROM.

- **Persistencia productiva:** nueva tabla aditiva `mondria_explorers_team_areas` con FK a campaña y estado JSONB versionado. `EnsureTeamAreas` bloquea la campaña autenticada por cuenta, inicializa en create/select o plaza, valida digest de especies, zonas, slots y reservas, sin duplicar EXP, PS ni movimientos de los protagonistas: siguen en el snapshot de expedición. Guardados previos se inicializan de forma diferida, no se convierten de perfil legacy. Wigglytuff consulta la propiedad persistida en lugar de recalcularla. Sin borrado/reset de partidas; requiere permiso CREATE TABLE del rol de arranque.
- **Fuente exacta de introducción:** pret/pmd-red@69fd3c1 `src/data/ground/ground_data_t01p01_station.h`, GS1 g9 s0 lives0 dlg0 (0x813f614 en referencia, NO offset B24P); station wakeup `s_gs1_g9_s0_station_sref_script` (0x813f598) avanza a SCENARIO_MAIN (5,4) tras cue 3. La plaza corresponde a la fase (5,3), posterior a regreso, descanso y sueño. En el diálogo se ejecutan 0x3b/0x17 (Wild Plains 12 y Mist-Rise Forest 18), después 0x18 (preparar nombre y elección de apodo), 0x19 (Power Plant 41 y Magnemite). No confundir el desbloqueo de QUEST_CAN_RECRUIT en (5,1) con la apertura del club tras (5,4).
- **Recibos nativos:** `TeamState.AdvanceIntroduction` implementa las tres transiciones ordenadas e idempotentes, nombre del recluta, reserva e identidad determinista. Magnemite PMD/Dex 81: nivel 6, EXP 4560, PS 38, ataque 20/18, defensa 20/16, IQ 1. IDs 83/154/188 con maxPP 17/22/17, PP 0 en reserva conforme a ConvertStoryMonToPokemon e InitZeroedPPPokemonMove; se debe restaurar PP al entrar en mazmorra. Estos recibos todavía no son invocados por una escena productiva; no se escribe un grant por el mero clear ni existe un comando para forzarlos.
- **Tienda:** `TeamAreaShop` transaccional compra con saldo real, precio de catálogo, propiedad y fase final de introducción, fuera de expedición/revisita activa. Las dos escrituras (zonas y dinero) comparten transacción, doble compra no cobra. Ruta WebSocket de plaza verifica proximidad al NPC y propiedad de cuenta; panel ES/EN/PT recibe ofertas y saldo autoritativos. El estado actual mantiene la tienda cerrada hasta la introducción; postgame y compras reales en una partida de usuario aún no habilitados. El panel es una adaptación web, no una reconstrucción audiovisual del menú nativo.
- **Auditoría regional:** `node tools/mystery-dungeon/inspect-wigglytuff-intro.mjs "D:\pmd.gba"` reutiliza la navegación y decodificador B24P, verifica hash del cartucho, ambas variantes de Pokémon Square y secuencia completa ordenada de tres comandos antes de reportar candidatos con actores/cues/mensajes. No instala recursos, no copia ROM ni declara que una coincidencia estructural sea paridad. Se requiere ejecutar en Windows para localizar el script regional y recuperar las escenas precedentes.
- **Pruebas ejecutadas:** GitHub Actions 49193670517 / 3691477: 3 jobs verdes; TestTeamIntroductionReceipts y TestPersistentTeamAreas aprobados, TestCampaignSocket anterior aprobado; compat 474 aprobadas, 17 omitidas, 0 fallos. Posteriormente se añadió prueba WebSocket de inicialización, compra transaccional, UI y auditor regional, CI 49194081682 pendiente al redactar. No se ejecutó el cartucho, la escena, el panel de compra ni la última compilación en Windows. Pendiente activar las escenas en orden, conectar los recibos con la sesión, actores de reclutas, selección de equipo y KO/aceptación/consolidación real. No declarar reclutamiento completo.

## Rescate Magnemite y recuperación al subir de nivel

Integrado: validación de dimensiones de atlas en escenas, aproximación interpolada hacia los dos cautivos (destino y duración provisionales, no ejecución nativa GS181), reparador local --repair-magnemite --rom para reconstruir Idle/Walk desde GBA. Curación completa de héroe y compañero vivos al subir nivel, adaptación explícita Mondria: dungeon_leveling.c original suma gainHP a HP y maxHPStat, no cura por completo. No revive debilitados ni modifica el núcleo Go de progresión original. Pendientes pruebas de navegador, ROM y coreografía restante.

## Coreografía Cueva Onda Trueno — GS180/GS181

Fuente fijada pret/pmd-red ce5a84a: ground_data_d02p01_station.h y ground_data_d02p02_station.h. GS181 links 0/2 en y23 y 1/3 en y19; GS180 g3 links 2/3 en (18,33)/(31,33). Integrados destinos, segundo acercamiento tras diálogo, transición blanca, giros por página y despedida antes de confirmar checkpoint. Los tiempos de interpolación, cámara y giros son proyecciones aproximadas; faltan intérprete de cues, efectos Smile originales, presentación de recompensas y comparación audiovisual B24P. No cambia texto, recompensas ni guardados.

## Cueva Onda Trueno — regreso y mañana

Integrado: GS9 g23 link 18, GS9 g25 links 19–21, animaciones de aproximación/despedida, saltos proyectados, aviso de recompensa visual sin alterar la liquidación del servidor, BGM 114 (GS181) y fanfarria 455 (GS9 g25) con instalador local. Fuente pret/pmd-red ce5a84a, include/constants/bg_music.h y ground_data_b01p01a_station.h. Saltos, momento exacto de fanfarria y aviso agrupado son aproximaciones; faltan animaciones nativas INIT_SLEEP/WAKEUP, efectos Smile/Notice, cámara y ejecución contra ROM. No se han ejecutado pruebas de compilación ni visuales.

## Cueva Onda Trueno — encuadre, despertar y audio

Integrado: encuadre 240×160 con escala uniforme, espera de paquete antes del primer plano, fundidos BGM de GS181 (120 ticks), GS9 g23 (60), GS9 g25 (150), proyección de despertar con Sleep local PMDO opcional. ground_event_data.h documenta INIT_SLEEP_FUNC/WAKEUP_FUNC: animación 6→2 con 60+60 ticks o rama 38→39→2; no se ha verificado la selección de rama ni extraído estos atlas nativos. Sleep PMDO es adaptación provisional explícita; el instalador --sleep-scenes reporta ausentes. No se añaden efectos Smile inventados; comparación ROM, cámara exacta, compilación y pruebas pendientes.

## Extracción nativa de descanso

Referencia pret/pmd-red ce5a84a: ground_lives.c gUnknown_8117F64 y ground_sprite.c sub_80A6EFC: comandos 6/38/39 corresponden a grupos AX 5/13/14. Instalador --sleep-scenes --rom extrae grupos por especie, registra errores y conserva recursos anteriores si no decodifica ninguno. Consumidor utiliza grupo 5 (comando 6), tiempos por dirección y anclaje del atlas. Rama especial 38/39 aún no seleccionada en runtime; extracción B24P y paridad visual pendientes de ejecución local. No se modifica persistencia.

## Validación local de Wigglytuff B24P y regresión de curación

Informe Windows aportado por el propietario el 13/12/2026: auditor local encuentra una única firma estructural en mapa nativo 1, header 3123920, grupo 5 sector 0, actor 0, slot initialization, script 2796056. Los tres marcadores de recompensa/nombre/incorporación están en 2796584, 2798888 y 2799056; el station 2795900 está acotado y contiene la escritura a escenario (5,4) en 2795948. El candidato tiene 153 comandos y 41 registros de mensaje, con dos registros (2796368 y 2797256) que todavía reportan dos tokens desconocidos por idioma. No equivale a una ejecución de escena verificada. Se agrega --summary para evitar volcar miles de líneas en diagnósticos.

El mismo log reproduce dos veces TestOriginalCampaignProgressionAndCompanion: 13 EXP para ambos, compañero nivel 6, PS 30/30. La expectativa antigua 22/30 corresponde a crecimiento sin curación completa; se corrige el test de campaña para la adaptación de curación completa ya documentada, sin cambiar el núcleo Go de crecimiento original ni modificar partidas. Build Go y Vite y arranque con catálogos reales fueron confirmados por el propietario antes de este ajuste; pruebas del nuevo commit pendientes hasta su ejecución. No se activa todavía la escena ni el reclutamiento.

## Despertar nativo — rama de iniciales

Extracción local B24P confirmada por el registro del propietario: 48/48 atlas, sin faltantes, build Vite y arranque Go correctos en 35c549f52. En ground_script.c CMD_BYTE_BE comprueba tipo lives y GroundLives_IsStarterMon; ground_lives.c lista las 16 especies. Integrada la rama de iniciales 38→39→idle en amanecer y derrota de Onda Trueno; 60 ticks de descanso, ventana provisional de 10 ticks para despertar, espera restante hasta 120 ticks. Se exige atlas local válido. La duración de STOP_ANIMATION_ON_CURRENT_FRAME y animación idle nativa aún requieren verificación. Sin pruebas de este commit ni cotejo visual. No altera checkpoints ni guardados.

## Efectos de emociones GS180

Se añade extractor B24P de efob001 (88 notice, 89 question, 92 sweat, 93 smile), validación de tabla y secuencias contra pret/pmd-red 69fd3c11, atlas WebP con offsets AX. GS180 g3 usa Smile en slots 4/5; consumidor conecta efecto 93 en páginas correspondientes, sin salto inventado. La paleta base del recurso se usa provisionalmente para 93 (override 11 no validado), anclaje relativo al actor y duración por página pendientes de contraste. Efectos 88/89/92 extraíbles pero aún no conectados a escenas. No se ha ejecutado extracción ni compilación de este bloque.

## Señales cinematográficas y reacciones

GS180 g1/g2: integrado planificador determinista de alert/await por actor, aproximación coordinada, giros Magnemite, espera de salida y retraso del compañero. Orden derivado de ground_data_d02p01_station.h ce5a84a; tiempos de movimiento y giro son proyecciones, no observaciones ROM. GS9 g18: NOTICE/SWEAT/QUESTION del compañero corroborados en ground_data_b01p01a_station.h; asociación por índice de página provisional, pendiente de validación por variante. Registro local anterior confirma extracción 4/4 de efectos, pero paleta 93 sigue sin verificar. No se ejecutó compilación ni comparación visual de este commit; no modifica guardados.

## Mecánicas Go — corte 6: tácticas del compañero y guardianes narrativos

El propietario confirmó b6add4687 en Windows: diez paquetes Go, dos pruebas del auditor Wigglytuff, Vite y arranque 4001 con catálogos 075e4b93710e y c9ff2bd59cfc. La escena de introducción de Wigglytuff sigue sin activar; no se anticipa el reclutamiento ni se emiten recibos por el clear de Monte Acero.

- **Reglas nativas:** `dungeon/tactics/policy.go` recupera los nueve IDs de táctica, gReqTacticLvls y gTacticsTargetLeader de pret/pmd-red@69fd3c1 (include/constants/tactic.h y src/dungeon_data.c). Se excluyen IDs 4/5/11 no usados. Nivel 1: 0/2/3, nivel 10: 10, 15: 9, 20: 8, 25: 1, 35: 6, 40: 7. Política de ataque/movimiento derivada de ShouldMonsterRunAway, ShouldAvoidFirstHit, AIMovement y AI attack: huida y mantener distancia bloquean ataques; esperar inmoviliza voluntariamente pero permite combatir; evitar problemas huye con PS <= mitad; paciencia deja de caminar con PS <= mitad.
- **Ruta productiva:** `companion-tactic` valida revision, estado, nivel real y bloqueo de escena; no consume turno, PP ni hambre. El motor Go consulta política nativa por turno y el reductor Goja aplica persecución, espera, retirada, seguimiento y separación con colisiones existentes. La táctica se conserva en el JSON de expedición, pisos, siguiente misión, revisita exitosa y reanudación; un reintento que reinicia niveles no conserva desbloqueos incompatibles. Legacy sin perfil GBA mantiene sus reglas. El menú Tácticas del iframe productivo ES/EN/PT permite seleccionar entre las desbloqueadas, con teclado, mando y táctil, y validación de proyección en TypeScript. Se actualizan plantilla HTML y manifiesto; no se modifican sprites privados.
- **Diferencias:** selección espacial por distancia Chebyshev, BFS de seguimiento, retirada de amenazas visibles y elección determinista de paso son el piloto Mondria, no la búsqueda, wander, IQ, objetivo de ítems ni RNG exactos de cartridge. Los cambios de estado de confusión/velocidad siguen las puertas existentes. No se afirma paridad de las nueve conductas. Solo el compañero narrativo actual es gestionable; no se activa roster adicional.
- **Guardianes:** antes se excluían todos los bosses de ataques del compañero incluso después de terminar su introducción. Ahora la ruta real autoriza ataques básicos/movimientos únicamente al guardián reconocido con encounter ID correcto y step >=3. Antes de la escena se conserva el bloqueo; el perfil histórico aislado no cambia. IA de movimientos del boss todavía no habilitada. Prueba de Monte Acero usa geometría sintética y la ruta real, no un combate ROM observado.
- **Pruebas ejecutadas:** CI 49200800484 (33dedeb): compilación Go, suites unitarias/integración, TestCampaignCompanionTactics, TestOriginalTacticUnlocks, TestOriginalTacticGates y herramientas GBA correctos; compat 475 aprobadas, 17 omitidas, 0 fallos. Se añadió posteriormente el arreglo de guardián y su regresión (03ff222, CI 49200908379 pendiente en primera consulta); distribución del corte inicial aún en ejecución. Se verificó sintaxis de rules.js y del módulo HTML, y hash del renderer actualizado. Pruebas del navegador y comparación jugable B24P pendientes.
- **Impacto:** sin migración de esquema ni borrado de guardados; nueva propiedad opcional en snapshot. Táctica inicial 0 conserva el seguimiento existente. Si manifest/quiz/HTML tienen cambios locales, respaldar y usar restore-local-awakening-metadata.mjs tras pull, sin aplicar el stash antiguo sobre el renderer nuevo.

## Reparación de actores cinematográficos

--repair-story-actors --rom reconstruye Idle/Walk para los 16 iniciales y Caterpie, Butterfree, Magnemite y Pelipper; --species permite selección explícita. Fuerza reemplazo incluso si el hash anterior coincide, valida dimensiones y registra ambos atlas con sus metadatos en la misma instalación con rollback existente. Idle sigue siendo primera pose Walk. No modifica recursos de combate, sueño, efectos, audio ni guardados. Pendiente ejecución con ROM local y verificación visual de Pelipper.

## Actores nativos y continuidad de Pelipper

Validación local anterior: 20/20 actores y 40/40 atlas reparados, incluido Pelipper. Nuevo instalador --repair-story-actors genera story-actors/idle y walk separados de combate, con anclajes AX y tiempos por dirección; consumidor productivo prioriza estos atlas. SELECT_ANIMATION(2) usa grupos 0/7 y flags de ground_lives.c sub_80A9750 (ce5a84a), por índice nativo; se rechaza caso dependiente de estado 65. Se conserva compatibilidad con atlas anteriores. WAKEUP_FUNC de iniciales usa 60+10+40 ticks y STOP_ANIMATION_ON_CURRENT_FRAME; se proyecta pose inicial congelada, pendiente verificar fase exacta. GS9 g18 Pelipper nace (54,35), llega link3 (31,35) y sale link4 (16,35); se proyecta salida en última página y se mantiene posición entre páginas, duración y asociación aún provisionales. Se elimina bob artificial de Magnemite y se usa Smile para ambos cautivos. Se impide caminar antes de delay y ocultar falta de Walk. Sin ejecución de ROM, pruebas de navegador ni compilación de este bloque. No modifica persistencia ni assets de combate.

## Preferencia visual PMD y entrega de Pelipper

El propietario rechaza la proyección gráfica AX de protagonistas y solicita los recursos PMD/PMDO utilizados previamente. --repair-story-actors vuelve a cargar Idle/Walk de AnimData.xml con atlas independientes; exige fuente local y no sustituye silenciosamente por GBA. GS9 g18: Pelipper sigue link3 (31,35) y link4 (16,35); se mantiene en destino durante los mensajes y se inicia salida al cerrar checkpoint 9, no antes del último diálogo. Se elimina desplazamiento vertical artificial durante llegada. Referencia estática y walkthrough corroboran entrega en buzón; no se ha medido dirección visual ni velocidad en emulador. Pendiente validar atlas PMD y posición con captura del mapa local.

## Orientación cinematográfica PMD

20/20 especies y 40/40 atlas PMDCollab confirmados localmente. Conversión GBA a PMD en renderer; sleep nativo conserva orden. Corrección de orientación en reunionPose y vuelo Pelipper. Ocho direcciones verificadas con JS puro; compilación y cotejo visual ROM pendientes. Sin cambios en guardados ni atlas.

## Mecánicas Go — corte 7: IQ individual y gomitas

- **Validación anterior:** Windows confirmó la suite de once paquetes Go, compilación de servidor y reconciliación de assets del corte de tácticas; el log de Vite terminaba en 74 módulos. CI 49202928081 (2b3b7bb), los tres jobs (compatibility, distribution, gba-tools) aprobados para IQ/gomitas.
- **Reglas:** pret/pmd-red@69fd3c11, include/constants/iq_skill.h, src/pokemon_3.c (SetIQSkill, SetDefaultIQSkills), src/dungeon_data.c (gReqIQSkillPts, gTypeGummiIQBoost, gUnknown_810A808). Paquete Go iq contiene 23 habilidades, sus grupos exclusivos, inicial IQ=1, máximo 999 y tres flags iniciales (2,3,22). Estado redIQ opcional por protagonista y compañero, no duplicado en SQL. Cambio por revisión no consume turnos; consumo real de la mochila sí. Las partidas legacy no se convierten.
- **Gomitas:** IDs 86–102, suma de afinidades de ambos tipos, recuperación de hambre del líder. La interacción para alimentar al compañero exige proximidad y PS positivos; su hambre aún no se simula. data/dungeon/dungeon_item_data.json y floor_id.json: no hay gomitas normales en Bosque Menudo/Onda Trueno; tablas 8/9/10 de Monte Acero permiten blanca/naranja (categoría 875/10000, dentro 5000/5000, límites inclusivos de GetRandomFloorItem). Se usa este subconjunto con el generador de tres objetos de Mondria, no una distribución completa de objetos ni RNG nativo. El sprite provisional es una baya. Menú IQ y alimentación en mochila ES/EN/PT, capacidades pendientes señaladas. No se implementó alimentación en zonas ni subida de stats en tierra.
- **Primeros efectos:** Solo movimientos (23) bloquea golpe básico del compañero y Viajero dedicado (21) prioriza caminar. El algoritmo de búsqueda y el manejo de objetos siguen siendo piloto.

## Mecánicas Go — corte 8: efectos IQ de combate, estados y hambre

- **Fuente:** pret/pmd-red@69fd3c11: dungeon_move_util.c AccuracyCalc, dungeon_config.c (gIqQuickDodgerAccuracyDebuffValue=30, gBellyGoDownValues índices 9/10=0.75/1.0), move_orb_effects_1.c y _2.c, dungeon_random.c CalculateStatusTurns.
- **Ruta productiva:** Esquiva rápida (5) reduce en 30 la precisión base de movimientos entrantes antes de multiplicadores, conserva sentinel >100; Insomne (17) impide sueño inducido por movimientos; Autocuración (18) reduce duración inicial de confusión, congelación y constricción (mitad del valor sorteado, mínimo 1, luego +1 del caller). Parálisis de 2 turnos no se reduce más por dicho mínimo. Quemadura/veneno permanentes no se acortan. Estos efectos se aplican a ambos protagonistas; trampas, golpe básico, habilidades pasivas y otros estados no se declaran completos.
- **Hambre:** Ahorra energía (16) del líder usa 3/4 del decremento base; carry entero opcional redHungerQuarterCarry conserva cuartos de décima y reanuda sin drift adicional. En cuatro turnos 0.3 vs 0.4 puntos. Es la aproximación decimal del motor actual (no fixed point exacto del cartucho). No se incorporan objetos equipados ni hambre del compañero. Se restablece carry al revivir, cambio de misión conserva IQ pero no hambre anterior. No hay migración SQL.
- **Aprendizaje:** advanceRedMoveLearning recibe IQ individual real; validación Go DecideLearningWithIQ usa el mismo valor, incluyendo el requisito recuperado de 333 para movimientos especiales. No se habilitan efectos de movimientos que siguen diferidos, ni se promete reaprender automáticamente movimientos de niveles anteriores. Proyección de efectos por rol actualizada en contrato TypeScript.
- **Validación:** CI 49203957069 y 49204041706 completos con tres jobs verdes; CI 49204086246 (650a29c) compatibility y gba-tools aprobados, incluye TestOriginalMovesInCampaign con ahorro de hambre/reconexión y TestOriginalIQEffectBoundaries, compat 475 aprobadas/17 omitidas/0 fallos, distribución aún en ejecución al consultar. Se agregó TestCampaignIQIncomingMoves en 696aaa1; CI 49204219451 pendiente en primera consulta. Sin comprobación jugable B24P ni ejecución local Windows de este bloque. Reclutamiento efectivo, equipo adicional, escena de Wigglytuff, otros efectos IQ y movimiento nativo continúan pendientes.

Revalidación posterior del corte 8: CI 49204086246 completa, los tres jobs aprobados. CI 49204219451: compatibility aprobó TestCampaignIQIncomingMoves, TestOriginalMovesInCampaign y TestOriginalIQEffectBoundaries; compat 475/492 aprobadas, 17 omitidas, cero fallos; gba-tools aprobado, distribución aún en ejecución al consultar. Las pruebas de movimientos entrantes usan catálogo y geometría sintéticos con el reductor productivo: sueño bloqueado, confusión abreviada y reducción de precisión reproducidas. No equivalen a observación ROM.

## Sprite del protagonista en refugio jugable

Video del propietario (10 s): Charmander aparece recortado o desaparece durante movimiento en refugio con objetivo salida sur; Pikachu visible. El consumidor account-refuge-view seguía usando wakeSprites/walkSprites antiguos, no storyActorSprites restaurados. Ahora usa los mismos atlas PMD que escenas, valida dimensiones y duraciones de Idle/Walk, respeta anclajes y orden por fuente. No se modifica mapa, movimiento, guardado ni atlas. Pendiente reproducir visualmente con filtros y sin filtros; no se afirma que sea la única causa del recorte.

## Reparación transversal PMD

Evidencia local: Wurmple invisible representado por cuadrado rojo en Bosque Menudo B2F; video de despertar muestra Butterfree recortada/intermitente. Los iframe index.html y tiny-woods.html siguen consumiendo wakeSprites/walkSprites, distintos de storyActorSprites del refugio. --repair-all-pmd sustituye atlas y metadata en ambos contratos, fuerza reemplazo aun con hash anterior válido, instala sombras y movimientos de combate disponibles para iniciales y roster conocido de tres mazmorras. Sin fallback GBA; si falta Idle/Walk aborta antes del commit local. No certifica todos los Pokémon del juego ni elimina posibles defectos del filtro. Pruebas locales pendientes, persistencia intacta.

## Conservación de animaciones locales al actualizar

El propietario confirmó 48/48 atlas nativos de sueño/despertar reinstalados tras el bloqueo de Torchic 255 comando 38. Reconciliación de quiz por campos de recursos y tres versiones (base/local/remoto); narrativa remota siempre prevalece, altas locales compatibles se conservan, conflicto de archivos de imagen sigue bloqueando reconciliación para evitar metadata incoherente. Hash del quiz recalculado. Prueba lógica JS ejecutada; prueba de integración Windows pendiente. Misiones 1/2 todavía no certificadas.

## GS180 g3 — cierre del rescate de Magnemite

Fuente ce5a84a ground_data_d02p01_station.h: slots 4/5/4/3/2; Smile de slot3 durante agradecimiento, dos ciclos de giro slot4 en primer mensaje, un ciclo slots5 y4 en siguientes, giro final de slot5 al SE, links 2/3. Se integran reacciones, ocultación de actores al salir y tres avisos de recompensa independientes IDs3/58/63. La liquidación autoritativa existente de campaña (story.go, reunion_reward.go, cash.go) conserva recibos idempotentes y cap; no se toca DB. Duraciones de giro y WALK_GRID siguen proyectadas; avisos son texto localizado propio, no extracción exacta del servicio SPECIAL_TEXT; faltan audio y cotejo B24P. Prueba lógica de slots/giros ejecutada, build pendiente. El propietario confirmó actualización Windows y 2/2 pruebas de reconciliación en 8c302ab9. No se certifica aún misión 1/2.

## GS12 g18 — derrota en Onda Trueno

Referencia ce5a84a ground_data_b01p02a_station.h: BGM_STOP, MSG_ON_BG_AUTO(30), SELECT_ENTITIES, BGM_SWITCH(MUS_RESCUE_TEAM_BASE), WAKEUP_FUNC, LOOK_AROUND_FUNC, ALERT_CUE(3). Antes el despertar se ejecutaba detrás del aviso oscuro, y la música permanecía silenciada. Ahora take41 sin actores para aviso, avance inicia take40 visible con música base, cierre espera animación y mirada proyectada antes de entregar control al refugio. No cambia el protocolo ni guardados. El giro de mirada y el ritmo son aproximaciones, avance manual del aviso sigue siendo adaptación. Sin compilación ni prueba visual B24P en este turno.

## GS9 g18 — entrega de Pelipper

Fuente ce5a84a ground_data_b01p01a_station.h: MSG_OVERHEARD Flap precede llegada, actor link3, giro al sur, pausa20 y sonido501 Clunk, salida link4 con451. Se separa aviso fuera de pantalla, llegada y entrega; se habilitan SFX451/501 y exportación opcional local. El compilador base contiene Flap y pregunta del compañero, pero Clunk pertenece a lane2 y no está en paquete base; no se declara entrega completa ni altura/animación22 verificadas. Referencia audiovisual localizada: https://www.youtube.com/watch?v=0vCpYKNJ_JU, capítulo 16:42–44:54, sin acceso a fotogramas ni medición. Sin build ni prueba de navegador en este turno.

## Migración nativa Go — terreno, reloj y umbrales

Se trasladan ocho reglas productivas de rules.js a dungeon/mechanics, con bindings de Goja: clases de movimiento dependientes de lava, ocupación por terreno, permiso autónomo, fases de velocidad, avance de fase, multiplicación Q8 y umbrales de confusión/parálisis secundaria. Se conserva la validación JS y el orden de consumo de RNG. Fuente de equivalencia: implementación productiva previa a este commit, no nueva comprobación ROM. Pruebas Go de matrices y límites añadidas, aún sin ejecución confirmada. No cambia persistencia ni desbloquea nuevos contenidos. Goja y el reductor de turnos permanecen.

## Despertar y llegada de Butterfree — render productivo

El iframe usa atlas storyActorSprites prioritarios, dirección PMD/GBA explícita, anclajes y duración por dirección, con stride completo para filas cortas. Se bloquea avance durante carga o atlas inválido con diagnóstico, en vez de mostrar un atlas recortado o caminar con Idle. Se conserva la trayectoria GS178 existente; su velocidad continúa proyectada. Hash HTML actualizado y comprobado contra manifiesto previo. Prueba lógica de frame ejecutada; suite Node, build y cotejo audiovisual pendientes. No se certifican misiones 1/2 ni se modifica persistencia.

## Migración nativa Go — contadores, cadenas y daño residual

Nueve reglas adicionales del motor productivo pasan a Go: cálculo de velocidad efectiva, decremento de contadores, duración de cambios de velocidad, recuento y potencia de cadenas multigolpe, carga solar inmediata, modificador climático de carga y tablas de intervalo/daño residual. Se conservan validación, orden de RNG, mutación de estado y eventos en el reductor existente. La referencia es el código previo, no una nueva certificación B24P. Pruebas unitarias añadidas sin ejecución confirmada. No se habilitan movimientos nuevos, clima global ni estados nuevos; sin migraciones de guardados.

## Migración Go — resolución de combate y recuperación

Nueve funciones nativas adicionales consumidas por el reductor productivo: precisión con doble truncamiento Q8, límites de etapas (dos consumidores), daño básico, terreno de carga, impactos contra estados de carga, dirección, magnitud y recuperación/crecimiento de PS del compañero. Se conservan validaciones JS y campos JSON. Equivalencia estática con el motor previo, no certificación ROM. No se añaden movimientos, cambios de guardado ni desbloqueos. Pruebas Go añadidas, ejecución pendiente.

## Organización del módulo Go

El módulo pasa a server/go.mod y server/go.sum; los imports existentes se preservan mediante sufijo /server. npm start compila en server/bin y ejecuta desde raíz para conservar rutas relativas y .env existentes. CI y Docker ajustados. No cambia la jugabilidad, esquema o progreso. Compilación y CI pendientes.


## Migración Go — tablas de combate

Portar tablas de etapas, clasificación física/especial, efectividad dual Q16 y Nature Power por tileset a Go; el reductor productivo consume los bindings nativos. Se conservan fórmulas, RNG y guardados. Sintaxis JS comprobada; pruebas Go y cotejo ROM pendientes. No añade efectos nuevos.


## Migración Go — resolución de estados y curación

Migrar decremento de seis contadores de estados, bloqueo de parálisis, daño residual/constricción y límite de curación de movimientos al paquete Go mechanics. Se preservan campos opcionales, orden de eventos y validaciones JS; no se añaden estados ni inmunidades nuevos. Sintaxis del reductor comprobada; pruebas Go añadidas sin ejecución confirmada. Paridad ROM pendiente.


## Migración Go — admisión de estados e inmunidades

Migrar admisión de estados, inmunidades por tipo, Insomne, Drenadoras y duración base de seis condiciones a Go. El reductor mantiene RNG, validaciones, ajustes IQ, campos opcionales y resolución de eventos. Equivalencia con reglas existentes, no incorporación de habilidades pasivas nuevas. Sintaxis JS comprobada; pruebas Go añadidas, ejecución y ROM pendientes.


## Mecánicas Go — primeras habilidades pasivas

Incorporar siete habilidades de inmunidad a estados (Limber, Own Tempo, Insomnia, Vital Spirit, Immunity, Water Veil, Magma Armor), con tabla por ID PMD derivada de monster_data.json de pret/pmd-red@69fd3c11, blob cdcce326580ce11e4ed1c1ece945370c57aa4b7b; condiciones corroboradas en move_orb_effects_1.c y _2.c. Consumidores productivos de objetivos enemigo/héroe/compañero y contacto lava; selección IA evita parálisis y estados inútiles según sus filtros actuales. No persiste habilidades ni altera catálogos locales. No implementa supresión de habilidades, reacciones, curación de estados existentes o todos los caminos de estado/objetos. Sintaxis JS comprobada; pruebas Go añadidas, ejecución e integración ROM pendientes.

## Monte Acero — coherencia de sprites PMD

Se elimina el fallback GBA de la ruta general de reparación de actores y se fuerza la reinstalación de las nueve especies de Monte Acero con PMD, incluyendo Dugtrio y Magnemite. Se sincronizan Idle/Walk de cinemática y mazmorra y metadatos de combate; si falta una animación opcional se usa Idle PMD, si falta Idle/Walk se cancela la instalación. Se mantienen mapas y atlas GBA, historia, audio y partidas. Los grupos nativos históricos de sueño/efectos no se migran aquí. Instalación real y cotejo visual pendientes; no se certifica paridad.

## Monte Acero — instalación PMD y alias

El propietario confirmó instalación local de los diez actores (incluido Pelipper) con el reparador 4cce427; ocho avisos Faint no fatales. Se inspeccionaron los XML fijados de 50,51,81,227: Faint no está declarado. El cargador resuelve CopyOf explícito y detecta cadenas inválidas; diagnóstico agrupado de especies faltantes. No certifica animaciones ausentes ni modifica reglas. Pruebas añadidas, ejecución pendiente; comparación visual pendiente.

## Monte Acero — escena GS183 en el renderer de expedición

Se integra el mapa original MT_STEEL_END durante magnemite-assist con sprites PMD, posiciones de GS183 g1 s0 y links 1–4 de pret/pmd-red@69fd3c11. Proyección de retirada, aproximación, llegada de dos Magnemite y traslado de Diglett; duraciones, cámara y vuelo son aproximaciones explícitas, no ejecución del intérprete GBA. Se mantiene el checkpoint Go de tres pasos y se espera la animación final antes del último avance. Instalación PMD y cuatro pruebas de herramientas anteriores confirmadas por el propietario. Prueba visual y sincronización sonora pendientes; regreso y reclutamiento no completados.


## Monte Acero — recuperación del renderer servido (2026-12-15)

Se detectó una divergencia bloqueante: el HTML público rechazaba mt-steel en la validación inicial, mientras la plantilla de herramientas sí contenía la campaña, atlas 39/40/64, presentación de GS183 y secuencia de 13 páginas. Se fusionan ambas versiones sin perder filtros gráficos, calidad adaptativa ni monitor. El cliente acepta Monte Acero, carga atlas por piso, precarga Diglett/Skarmory/Magnemite y roster, conserva los tres checkpoints existentes de Go y no avanza la escena de rescate si faltan mapa, diálogo o Idle/Walk PMD. Se bloquea movimiento en escenas, se admite confirmación directa por teclado y se conserva el control de revisión del servidor. Importador y preview preservan las dependencias gráficas; manifiesto recalculado y regresión de sincronización añadida. Verificación estática del hash anterior y del nuevo; no se ejecutó el navegador, Go, Node ni la ROM B24P en este corte. Las escenas intermedias, localización B24P, música GS183, introducción exacta de Skarmory, regreso y desbloqueo de Wigglytuff siguen pendientes. Sin cambios de guardados, SQL ni reglas Go.

## Monte Acero — contrato de entrada, reintento y rescate

El propietario confirmó 20/20 pruebas y arranque del commit 1e2705f. La inspección del compilador revela una divergencia bloqueante que esas pruebas no cubrían: emite ce5a84a02e9bc5101977908da470fa85fc59e5ff y los dos consumidores exigían 69fd3c11. Se alinea el contrato sin aceptar revisiones arbitrarias, se comprueba el recuento 5/5/13 y se conserva el renderer idéntico a su plantilla. GS183 especifica MUS_IN_THE_DEPTHS_OF_THE_PIT (114, ya utilizado para GS181); se conecta el cambio de música al encuentro de rescate con protección frente a promesas antiguas y reconexiones. No se certifica temporización ni disponibilidad local del audio. Se conserva el texto de referencia inglés, se evita atribuir las líneas sin hablante a Dugtrio y se permite recuperar la salida cuando el envío no se acepta. No se modifica Go ni los guardados. Sigue pendiente la historia anterior a GS182, el combate original, la localización B24P y el retorno/desbloqueo de reclutamiento. Pruebas de navegador y suite local pendientes.

## Monte Acero — sueño, encargo y aviso de derrota

En la revisión de historia ce5a84a0, ground_event_data.h define M01E02B L004–L008: noche GS12 g2 → sueño GS162 g2 → encargo GS12 g20 → entrada GS182 g1; derrota GS12 g21 → reintento GS182 g2; victoria GS183 g1 → regreso GS9 g28 → SET_RESCUE_CONQUERED. El compilador exige esa secuencia y añade 12/16/1 páginas de sueño/encargo/derrota al paquete local existente. La UI real de acceso a Monte Acero consume estas páginas antes de enviar next-expedition/retry-expedition; se conserva el estado de expedición previo durante la presentación. Se utilizan el mapa cyan y la base ya instalados, posiciones nativas de GS12 g20 y actor PMD de Dugtrio, pistas 4/silencio/1/120, y proyección de FANFARE_PLAY2 del guion principal. No se interpreta el guion paralelo de Dugtrio, no se certifica sincronización ni sueño animado y no se ejecuta todavía GS12 g2 (noche sin diálogo). La escena comienza desde la selección actual de Monte Acero, no desde la secuencia original completa de misiones intermedias. El servidor no persiste subpáginas ni impide a un cliente modificado saltar el prólogo; regresar/reconectar antes de admisión repite el prólogo. El regreso GS9 g28, recompensas (tabla 6, objetos 20 y 73), siguiente sueño/mañana y reclutamiento no se integran en este corte. Se amplía exportador local de audio y suite Mt. Steel. Pruebas de navegador, build y ejecución B24P pendientes; no hay cambios en SQL o guardados.

## Monte Acero — retorno persistente y siguiente sueño

El propietario confirmó 29/29 pruebas de 6dcbeed. Se incorpora GS9 g28 desde ce5a84a0: retorno antes y después de SPECIAL_TEXT tabla 6/20/73, ramas ASK3_VAR con casos 1/3/default y destinos 27/28/29/30/32/33; GS162 g3 y aviso GS12 g22. Validación del compilador contra los seis encabezados fijados: 26 páginas antes de recompensa, segmentos {"27":17,"28":1,"29":1,"30":4,"32":1,"33":1,"start":8}, sueño 10 y amanecer 1. El cliente productivo consume las ramas y envía mt-steel-story con expectedStep; Go añade checkpoints 0–3 y recibo independiente, con bloqueo de revisitas nuevas y de almacenamiento hasta completar el retorno. La transacción de campaña y el recibo impiden repetir los 500 Poké, respetando el techo 99999. Pañuelo Pecha (20) y Ginseng (73) quedan registrados como pendientes de soporte de objetos, no se insertan en la bolsa ni se finge su uso. Partidas ya completadas pasan al retorno al seleccionar; no se alteran índices anteriores ni se elimina inventario. La presentación de actores y audio sigue siendo proyección parcial (sin coreografía de salida ni animaciones de sueño), las elecciones no persisten dentro de una fase y el siguiente evento GS9 g29/Wigglytuff/reclutamiento no se habilita. No se ha ejecutado Go, build ni navegador; comprobación ROM pendiente.

## Monte Acero — diálogo de Skarmory en la mazmorra

Se contrastan dungeon_cutscene_skarmory.c y dungeon_boss_dialogue.c de ce5a84a0. Se extraen nueve mensajes de primer combate y tres de reintento, variantes Squirtle/Totodile y default, y se conectan al renderer con ventanas de tres o una página por cada checkpoint Go existente. Se reproduce BGM 114 antes del combate y 11 al iniciar combate, si existe audio local. Go conserva la marca de reintento si el intento anterior alcanzó piso 9 (proyección de CUTSCENE_FLAG_MT_STEEL_REACHED, no reloj nativo); no se modifican guardados antiguos de una forma destructiva. El renderer bloquea el avance si faltan los diálogos de Skarmory. No se porta la cámara de batalla ni la animación de entrada/sonido 504, layout fijo, comportamiento de jefe o condiciones de derrota completas. Los objetos de recompensa pendientes se muestran como tales en el tablón. Se verifican extracción de los ocho archivos de referencia y hash del renderer; build, Node y Go pendientes.

## Monte Acero — mañana GS9 g29 y club GS1 g9

El propietario confirmó 31/31 Node, build Go y todos los paquetes Go en dc044700; Vite llegó a 78 módulos. Se extrae la conversación de GS9 g29 con ramas 5/6/9 ({"1":{"5":2,"6":10,"9":3,"start":14},"2":{"5":2,"6":10,"9":3,"start":14},"3":{"5":2,"6":10,"9":3,"start":14}}) y la introducción GS1 g9 con seis páginas antes de regalar áreas, 26 antes del alta y seis finales. Las operaciones 0x17/18/19 y escenario (5,3)→(5,4) se contrastan con la referencia fijada. El cliente presenta las decisiones y apodo; Go reutiliza TeamState.AdvanceIntroduction para otorgar 12/18, luego 41 y Magnemite, luego abrir la tienda; persistencia conjunta con checkpoint 4–7 bajo bloqueo de campaña. No se reinician índices 0–3 ni el recibo de Diglett. El instalador local --wigglytuff-intro incorpora el mapa T01P01 y actor PMD 40; las posiciones son iniciales del script, no se interpreta movimiento paralelo ni todas las fanfarrias. El nombre opcional se valida en el servidor. La tienda existente queda autorizada por el recibo final. No se habilita reclutamiento salvaje ni se crea actor combatiente de Magnemite en expedición; no se simula la visita física caminando ni misiones de tablón siguientes. Texto EN y comparación B24P pendientes. Extracción de tres encabezados para el seguimiento comprobada en JavaScript aislado; build, pruebas Go y ejecución visual pendientes.

Se añade regresión de Session.Handle contra PostgreSQL desechable para secuencia 3→7, reanudación, repetición, identidad de Magnemite y compra posterior; sin ejecutar en este entorno. La UI del tablón muestra integrantes de reserva procedentes del estado persistido al seleccionar o completar la escena, sin atribuirles participación en combate.

## Monte Acero — reparación del mapa de Wigglytuff

El propietario confirmó 32/32 Node y compilación y suites Go en 950a0df; el instalador de Wigglytuff falló con Missing BPA slot 1 (16 tiles). Causa comprobada: exportAccountDestinationMaps entregaba [] al renderer, a diferencia de exportAccountStoryMaps. En pret/pmd-red@ce5a84a0 T01P01c.bpc declara 16 tiles en slot 1; T01P011.bpa contiene 16 tiles y 6 frames, y T01P01m.bma declara 120x90 tiles. Los dos exportadores comparten ahora el lector de BPA con validación de slots, errores con ruta y sin eliminar capas ni fabricar tiles. La escena recibe una imagen de 960x720 usando el frame inicial de las animaciones originales; no se declara animación ambiental en runtime. Se añade regresión al comando test:gba:mt-steel, incluida la exportación real cuando la referencia local existe. No se modifican guardados, SQL ni runtime Go. Pendiente ejecutar reparación, suite y escena en Windows; el log aún no confirma final del build Vite ni ejecución de PostgreSQL desechable.


## Mecánicas Go — Polvo Escudo y Dicha

Integrar Polvo Escudo y Dicha en las tiradas secundarias de movimientos dañinos ya soportadas (estados, velocidad, etapas, multiplicadores, carga y doble aguijón). Fuente pret/pmd-red@69fd3c11 dungeon_move_util.c y tabla original de especies. Identidad PMD derivada para los tres roles; se conserva el consumo de RNG actual y los ataques de estado directos. No implementa supresión de habilidades, todas las variantes de RollSecondaryEffect ni mensaje específico de habilidad. Sintaxis JS comprobada; pruebas Go añadidas, ejecución y comparación ROM pendientes.

## Monte Acero — fuente PMD de Wigglytuff

En 7a0d052f el propietario confirmó 36/36 Node, incluida la exportación real de Pokémon Square; el siguiente bloqueo es la ausencia de Sprite/0040 en su biblioteca PMDO. Se comprobaron en SpriteCollab@1ba5fbb1 los siete blobs (XML, Idle/Walk y sombras, créditos y licencia). Se agrega instalador explícito local con verificación de hashes, caché aislada y reutilización del reparador de escena. No se modifican las partidas ni se emplea GBA para actores. Descarga, conversión WebP y prueba nueva pendientes en Windows; no se declara arranque ni escena verificada.


## Mecánicas Go — Levitación

Integrar Levitación como inmunidad real a daño de tipo Tierra en cálculo ordinario y rama Magnitude del reductor productivo, con IDs PMD originales de monster_data.json y regla CalcDamage de dungeon_damage.c. Mantiene PP, tiradas existentes y no aplica inmunidad absoluta por tipo Volador. No incluye supresión, mensajes propios ni cambios en IA o movilidad; Magnitude requiere cotejo específico del cartucho. Sintaxis JS comprobada y prueba Go añadida; ejecución y paridad ROM pendientes.

## Monte Acero — revisita posterior al club

El propietario confirmó 37/37 Node, instalación real del mapa/actor 0040 y build y paquetes Go en 643298cd9 (las pruebas con PostgreSQL desechable no quedan certificadas). Se habilita la revisita a Monte Acero únicamente después de steelStep=7, con nueve pisos y cumbre sin Skarmory ni Diglett, conforme a CUTSCENE_MT_STEEL_POSTSTORY/sub_8086B94 de pret/pmd-red@69fd3c11. Se conserva el layout de cumbre proyectado existente, no el fixed room exacto. Se evita volver a disparar escenas y recompensas de historia; la salida sigue usando el contrato de escaleras de Mondria. Se conserva la misión principal y la progresión de revisitas. El cliente incorpora la tarjeta de Monte Acero y diferencia el desbloqueo narrativo del reclutamiento salvaje todavía no disponible por falta de actores adicionales. Se añade prueba del motor Go que recorre escaleras hasta la salida y comprueba bloqueo previo, conservación del run principal y cumbre sin guardianes. No se declara ejecutada la prueba nueva ni comparación ROM.


## Mecánicas Go — habilidades de PS bajos

Integrar Espesura, Mar Llamas, Torrente y Enjambre según dungeon_damage.c de pret/pmd-red@69fd3c11: HP vivo <= floor(maxHP/4), tipo correspondiente, multiplicador Q16 0x20000 antes de STAB. Identidad PMD de tabla original y PS actuales de los tres roles. API CalculateDamage existente preservada; nuevo camino con habilidad en motor productivo. Sin cambios de guardado, RNG ni catálogos locales. No implementa indicadores visuales, supresión de habilidades ni otros modificadores. Sintaxis JS comprobada, pruebas Go añadidas sin ejecución confirmada; cotejo ROM pendiente.

## Equipo — preparación de tercer integrante

El propietario confirmó 37/37 Node y build/paquetes Go en 281508fe3. Se incorpora preparación persistente del tercer integrante desde el tablón, con identidad de residente derivada de TeamState y validación Go del límite de tres al entrar y seis unidades de tamaño corporal (pokemon.c sub_808D750, friend_area_action_menu.c sub_8027D9C y dungeon_data.json de pret/pmd-red@69fd3c11). Se mantienen líder y compañero obligatorios, sin aceptar datos de combate del cliente. WebSocket team-plan verifica titularidad, checkpoint 7 y ausencia de revisita activa; persiste solo la identidad en JSONB existente. La formación se recupera al seleccionar partida y se puede dejar el integrante en reserva. Es una preparación explícita: las expediciones mantienen la pareja original hasta integrar entidades adicionales, sin fingir que Magnemite combate. Pruebas Go unitarias y de sesión PostgreSQL añadidas, no ejecutadas en este entorno; no se modifica el motor de combate ni se habilita reclutamiento salvaje.


## Mecánicas Go — habilidades defensivas

Integrar Cuerpo Puro y Humo Blanco contra reducciones de etapas y multiplicadores de movimientos de objetivo ya soportados, y Sebo con factor 0.5 de Fuego/Hielo antes de STAB. Fuente pret/pmd-red@69fd3c11 dungeon_logic.c IsProtectedFromStatDrops y dungeon_damage.c; tabla original de especies. No altera reducciones propias, velocidad ni efectos externos; sin mensajes específicos ni supresión de habilidad. Sintaxis JS comprobada; pruebas Go añadidas, ejecución y cotejo ROM pendientes.

## Equipo — Magnemite en revisitas (piloto)

El propietario confirmó 37/37 Node y suites Go en 2c18c8225. Se conecta la selección persistida con un actor real en revisitas de las tres mazmorras, solo con catálogo de combate original. El reductor conserva posición, HP, PP, EXP y condiciones básicas; reutiliza cálculo de daño, selección de movimientos y progresión existentes. El enemigo puede atacar al nuevo miembro; el cliente proyecta sprite, minimapa, HUD y poses diferenciadas. Al salir con éxito el servidor consolida la progresión del residente en la misma transacción que la revisita. No se modifica la pareja de campaña ni se habilita reclutamiento salvaje. Piloto limitado a PMD 81, sin aprendizaje de nuevos movimientos, tácticas/IQ individuales, control completo de estados enlazados, intercambio de posiciones, reviver para el tercer actor ni paridad de RNG/IA. Derrota/abandono no consolidan esta progresión (adaptación temporal). XML SpriteCollab@1ba5fbb1 de 0081 declara Idle, Walk, Attack y Hurt, no Faint; instalador con hashes fijados, no se inventa Faint. Pruebas y comprobación visual pendientes.

Se añade prueba real Engine.Expedition de admisión, colisión, consumo de PP, rechazo de revisión obsoleta y reconexión, y prueba de animación del tercer actor. Se sincronizan los módulos fuente y servidos para reimportación. No se han ejecutado las nuevas pruebas completas aquí.

## Reclutamiento ordinario — piloto de Cueva Onda Trueno

El propietario confirmó 38/38 Node, instalación PMD 0081 y build/suites Go en c45800339. Primer ciclo de reclutamiento integrado en revisitas de Cueva Onda Trueno para Rattata (19), Nidoran♀ (29), Voltorb (100), nativos de la tabla de aparición. En pret/pmd-red@69fd3c11 monster_data.json constan tasas 95/133/81 por mil, áreas 12/15/41 y tamaño 1; se usa el catálogo y Evaluate/MakeOffer de Go, no tasas codificadas. Solo derrotas directas del líder adyacente, con visibilidad del objetivo, área propia y capacidad; no aliados, residual ni jefes. La oferta persistida bloquea turnos y se resuelve con revisión y apodo opcional. El recluta entra como actor temporal y comparte el motor existente de IA/HP/PP/EXP; se admiten dos reservas simultáneas, con colisión mutua y reposición secuencial al cambiar piso. Se consolida únicamente al salir vivo y con éxito, en la misma transacción que la revisita, reservando slots de los iniciales. Las partidas anteriores sin snapshot no cambian. Adaptaciones temporales: prevalidar espacio en vez del diálogo nativo de overflow; diálogo web posterior al turno, RNG determinista existente, PP restaurados, IA/estados/animación parcial; no Friend Bow, excepciones, otros Pokémon ni liberación. Se exige instalación local de recursos PMD para activar especies en UI. No se certifica paridad de ROM.

Se añade instalador de las tres especies con hashes Git fijados y validación de dimensiones desde sus XML (Faint solo para 0100), prueba de reglas Go de oferta y consolidación y extensión de la prueba de expedición para KO elegible, oferta pendiente, reconexión, bloqueo de turnos, aceptación, revisión duplicada y cuatro integrantes. No se han ejecutado las nuevas suites completas en este entorno.

## Mecánicas Go — Superguarda

Superguarda: PMD ID 317, fuente pret/pmd-red@69fd3c11 dungeon_damage.c. Bloqueo de daño de movimientos tipados no supereficaces, sin bloquear TYPE_NONE; rama Magnitude integrada provisionalmente. Ataques básicos de líder, compañero y reserva contra enemigos con la habilidad infligen 1 PS si no estaban bloqueados. Pendiente ataque básico enemigo contra miembros con la habilidad, daño fijo adicional, efectos secundarios, supresión, mensajes y cotejo ROM. Sintaxis JS comprobada, pruebas Go añadidas no ejecutadas.

## Validación local del piloto de reclutamiento

El propietario confirmó en 882232d41 la instalación local de PMD 0019/0029/0100, compilación Go y 14 paquetes de pruebas aprobados; Node 37/38, con fallo de una aserción textual obsoleta del renderer (esperaba `!view.encounter&&!networkPending`, pero el nuevo guard intercala `!view.recruitOffer`). Se conserva el bloqueo productivo y la comprobación de igualdad fuente/servido y hash de manifest. La nueva regresión evalúa los guards reales de movimiento y acción manual para escenas, oferta pendiente, red, menú, cooldown y estado terminal, en ambas copias. Sin cambios en runtime ni partidas. Se comprobaron aisladamente estos guards y la sintaxis de la prueba; la suite completa y el arranque siguen pendientes de confirmación local.


## Mecánicas Go — lote de absorción y protección

Lote defensivo: Armadura Batalla y Caparazón anulan críticos en cálculo productivo; Absorbe Agua y Absorbe Elec convierten daño calculado en curación acotada al máximo en resolución de movimientos; Insonorizar bloquea los movimientos sonoros soportados usando lista original. Robustez: helper Go y pruebas para sentinel 9999, aún sin integración productiva de KO directo. Fuentes pret/pmd-red@69fd3c11 dungeon_damage.c, dungeon_move.c y moves.c. Eventos de curación reutilizados; Insonorizar usa evento de fallo existente provisionalmente. Pendientes Absorbe Fuego, Pararrayos, rutas de daño fijo, mensajes específicos, cobertura de integración y cotejo ROM. Sintaxis JS comprobada; pruebas Go no ejecutadas.

## Reclutamiento — ampliación de ambas mazmorras

El propietario confirmó en d09833253 39/39 Node, compilación Vite completa, catálogos de especies/combate validados y arranque Go en 127.0.0.1:4001. Se amplía el reclutamiento ordinario a los siete spawns de Cueva Onda Trueno (Rattata, Nidoran♀, Voltorb, Poochyena, Elekid, Plusle, Minun) y los nueve de Monte Acero (Spearow, Zigzagoon, Aron, Baltoy, Geodude, Tyrogue, Meditite, Beldum, Pinsir), excluida la cumbre de revisita vacía. Se comprobó monster_data.json por índice de PMD (no dexInternal[1]) en pret/pmd-red@69fd3c11; las 16 tasas son positivas. Se traducen Dex de sprites a PMD en Go y PMD a Dex al proyectar residente. Se mantiene el gate de historia, área propia y capacidad, cuatro actores durante incursión, tres al entrar, consolidación y límites del piloto. No se modifica el catálogo ROM, DB ni las tablas de aparición. Instalador de 13 especies adicionales con XML/dimensiones comprobados en SpriteCollab@1ba5fbb1; hashes de los otros blobs consultados en esa revisión durante instalación, no se declara descarga local ejecutada. Se añade prueba de identidades por mazmorra. Pendientes ejecución completa local, overflow/liberación, Friend Bow, IA/estados/IQ completos y paridad visual.

Comprobación aislada del descubrimiento de 139 blobs (13 especies y licencia) con proveedor simulado: lista completa aceptada y lista incompleta rechazada. Se añade prueba Node que cubre XML alterado y destinos no autorizados, incluida en test:gba:mt-steel. No equivale a ejecutar la descarga ni la suite completa.

## Validación local — expansión de reclutamiento (2708c215e)

El propietario confirmó la instalación local de las 13 especies adicionales, conservando las tres anteriores, mapas, audio y partidas. Idle/Walk y sombras validados; nueve especies carecen de Faint en la fuente PMD y mantienen el fallback Idle. Node test:gba:mt-steel: 40/40; Vite compiló 78 módulos; catálogos locales completos detectados. Go build, pruebas de campaña/integración y arranque quedaron bloqueados por `session.go:218:55: undefined: recruitment`. Se corrigió la importación del paquete de reclutamiento en el consumidor de OrdinaryAssets (a49d6caa). El paquete de reclutamiento y los demás paquetes que llegaron a ejecutarse pasaron. Pendiente repetir build, suite y arranque tras el fix y verificar reclutamiento real, consolidación, tácticas/IQ individuales de residentes y comparación con B24P. No se certifica cierre narrativo ni visual de Monte Acero. El núcleo IQ de héroe/compañero ya existe; no reiniciar esa investigación ni atribuir sus efectos a residentes sin integración.

## Gestión de residentes — despedida voluntaria

El propietario confirmó en 98a038952 compilación Go, 14 paquetes de pruebas y 40/40 Node; el log termina al invocar npm start, sin confirmar servidor escuchando. Fuente pret/pmd-red@69fd3c11, friend_area_action_menu.c sub_8027DCC, sub_8027A78 y sub_8027AE4: proteger líder/compañero, confirmar despedida y liberar plaza; el origen Pokémon Square requiere segunda confirmación. Se implementa la mutación del residente por ID en Go, bajo bloqueo de campaña, solo tras steelStep=7 y fuera de revisita activa. Conserva áreas y titulares, limpia selección de salida, evita duplicados y no recrea Magnemite. El tablón ofrece confirmación explícita y segunda confirmación para Magnemite; adaptación web, no menú nativo del área. No se gestionan objetos equipados (no existen en el modelo actual), overflow automático ni IQ de residentes. Pruebas unitarias y de sesión desechable añadidas; no ejecutadas aquí. No se altera una partida por instalar la actualización.

## IQ individual y gomitas de residentes — integración de revisitas

El propietario confirmó en dfd83b898 compilación Go, los 14 paquetes y 40/40 Node. El log no muestra el resultado de npm start ni confirma PostgreSQL desechable. Se reutiliza iq.State/Eat/Set y las tablas originales ya auditadas en pret/pmd-red@69fd3c11; no se reinvestigan afinidades. Los residentes vivos seleccionan habilidades por identidad autoritativa y consumen gomitas adyacentes de la bolsa compartida con revisión de turno. El IQ y los flags se conservan en la entidad y se consolidan con la salida exitosa; los residentes históricos sin flags usan los predeterminados, sin migración SQL. El servidor protege identidad, IQ decreciente, flags/grupos y acceso a actores ausentes. Se proyectan los integrantes vivos en el menú IQ y de gomitas; ambos renderers y manifest sincronizados. Efectos del piloto: Quick Dodger, Non-Sleeper, Self-Curer, Weak-Type Picker y Exclusive Move User; Status Checker usa la lógica parcial existente. No se implementa hambre de residentes, alimentación en suelo/áreas ni los demás IQ, tácticas, aprendizaje o paridad audiovisual. El reductor sigue en Goja; las decisiones IQ son Go. Sintaxis JS y hash del renderer verificados; pruebas Go añadidas, compilación y ejecución local pendientes.

## Tácticas individuales de residentes — integración de revisitas

El propietario confirmó en e633c7798 compilación Go, 14 paquetes de pruebas y 40/40 Node; Vite transformó 78 módulos, pero el log no muestra final del build ni servidor escuchando. Se reutiliza el paquete Go tactics y sus niveles/gates auditados en pret/pmd-red@69fd3c11 (tactic.h, dungeon_data.c, dungeon_logic.c y AI). Cada residente vivo dispone de una táctica independiente, con validación por identidad y nivel, revisión y bloqueo de oferta/escena, sin consumir turno al cambiarla. La IA de reserva aplica el gate ataque/movimiento; el movimiento usa la proyección espacial existente y RNG separado por actor. Dedicated Traveler se conecta al orden movimiento/ataque del piloto. Se conserva la selección por JSONB en retorno exitoso; guardados sin campo usan Together. Menú compartido con nombres de integrantes, validación de vista y manifest sincronizados. No se certifica búsqueda de caminos, RNG, terreno especial ni IA nativa exactos. No se añade aprendizaje de movimientos, equipamiento, overflow o escenas narrativas. Sintaxis JS del reductor y cuerpo del módulo HTML comprobadas; nuevas pruebas Go de revisión, independencia, desbloqueo, espera, huida y persistencia añadidas, sin ejecución local en este entorno.

## Aprendizaje individual y selección de movimientos de residentes

El propietario confirmó en 2d5855538 compilación Go, 14 paquetes de pruebas, 40/40 Node, build Vite completo y arranque en 127.0.0.1:4001 con catálogos GBA validados. Se reutilizan tablas de nivel/IQ del catálogo nativo, nativeRedLearnedBetween, DecideLearningWithIQ y SetAIEnabled auditados en pret/pmd-red@69fd3c11. Al ganar niveles se conservan PP previos, se añaden técnicas soportadas a slots libres, se encola exceso y se difieren las que el actor aún no puede ejecutar. Las decisiones FIFO y toggles por ID se validan contra el actor vivo y revisión, sin turno, y filtran la IA. Los movimientos ya existentes no se eliminan por falta de efecto soportado. El estado de aprendizaje y deshabilitados se consolida al salir con éxito y admite guardados sin campos nuevos. Proyección y menú por integrante, ambos renderers/manifest sincronizados. No se certifica FIFO como secuencia original exacta, ni se habilitan movimientos no soportados, enlace de movimientos, dojo/recordador, objetos equipados, overflow o siguiente escena. Sintaxis JS y manifest verificados; regresiones Go añadidas, pendientes de ejecutar.
