# Instrucciones del repositorio

Este repositorio es Mondria: Explorers of Destiny, un producto independiente. No lo confundas con Mondria Chronicles, Battle Arena ni Mondria Games.

## Agente de instalación local

Para solicitudes como instalar desde cero, levantar el juego, configurar PostgreSQL, ejecutar el backend/frontend o diagnosticar errores de inicio, aplica [.agents/skills/explorers-local-setup/SKILL.md](.agents/skills/explorers-local-setup/SKILL.md) antes de responder o modificar archivos. También existe el agente [.github/agents/explorers-local-setup.agent.md](.github/agents/explorers-local-setup.agent.md).

El entorno local predeterminado es Windows PowerShell con PostgreSQL nativo ya instalado. No introduzcas Docker como requisito. Consulta las versiones y variables reales del repositorio, conserva los datos existentes y no solicites contraseñas por chat. Mondria Games y Google son integraciones opcionales. No declares el arranque verificado sin resultados reales.

Usa `npm start` como arranque local predeterminado. La base existente es `mondria_explorers` en PostgreSQL; conserva sus datos y revisa respaldo y permisos antes de aplicar migraciones. No crees una base duplicada si la original existe.

La configuracion se separa en `client/.env` (solo valores publicos VITE_*) y `server/.env` (backend y PostgreSQL). Conserva las plantillas por componente, no publiques secretos y verifica que los IDs OAuth coincidan. No crear, versionar ni cargar archivos .env o plantillas .env.example en la raiz; no hay fallback a la raiz.

El backend usa paquetes por contexto en `server/src`: app, auth, campaign, expedition, dungeon/layout, dungeon/combat, town, persistence, config y protocol. Mantén `server/src/main.go` como punto de entrada mínimo. Ubica codigo y assets en `server/src/` por contexto; coloca exclusivamente los tests Go en `server/test/unit/` o `server/test/integration/`, reflejando los contextos. La suite histórica TypeScript se conserva aislada en `server/test/compat/`, solo como referencia para la migración y validación de sus reglas. No crear carpetas test/ o tests/ en la raíz. No introduzcas archivos *_test.go en src, ni nuevas duplicaciones de implementacion productiva en test. Usa APIs publicas de los paquetes, evita dependencias circulares y conserva npm start.

## Agente de desarrollo y paridad GBA

Para cualquier solicitud de historia, cinemáticas, despertar, mazmorras, combate, progresión, fidelidad al original o migración de reglas de GBA, aplicar obligatoriamente [.agents/skills/explorers-gba-parity/SKILL.md](.agents/skills/explorers-gba-parity/SKILL.md). Agente seleccionable: [.github/agents/explorers-gba-parity.agent.md](.github/agents/explorers-gba-parity.agent.md). Leer PARITY.md al inicio y actualizarlo al finalizar cada bloque. Trabajar en cambios grandes, sin confirmaciones repetidas, y no sustituir integración productiva por tests o previews.

## Fidelidad GBA y herramientas

La referencia de juego es Pokémon Mystery Dungeon: Red Rescue Team (GBA), no Pokémon convencional ni PokéRogue. Usa las herramientas de `tools/mystery-dungeon/` y la ROM propia local, normalmente `D:\pmd.gba`. Conserva los decodificadores y pruebas originales; no inventes offsets, diálogos, tiempos ni eventos. Las utilidades Node/Python son offline y no forman parte del runtime Go. Solo porta utilidades a Go cuando existan fixtures y mediciones que demuestren paridad. Mantén `local-rom-assets/`, `reference/` y recursos extraídos fuera de Git. Las plantillas `reference-client/` son referencias históricas de preview, no otro frontend productivo. No crear nuevos archivos .env en raíz. Consulta la guía local de las herramientas antes de ejecutar exportaciones o instalaciones.

### Alcance obligatorio de paridad jugable

Desde la escena del despertar posterior al test de personalidad y en adelante, la campaña de un jugador debe reproducir el comportamiento de Red Rescue Team, sin sustituir diálogos, coreografías, eventos, mapas, IA ni reglas por versiones inventadas. El login, branding y adaptaciones técnicas web pueden ser propios; las extensiones multijugador no deben cambiar la campaña original. Prioriza las divergencias de la campaña real, avanzando en paralelo lógico sobre las que puedan resolverse con evidencia disponible. Los datos de tools deben llegar a server/src o al cliente productivo mediante contratos explícitos. No aceptar como completado un cambio exclusivo de server/test/compat, fixtures, previews o herramientas. Añadir pruebas de integración y contrastar con la ROM cuando esté disponible; estas validaciones son criterios de certificación, no prerrequisitos para implementar o publicar mejoras independientes. No modificar partidas existentes ni declarar paridad sin evidencia. Registrar las divergencias y el estado de integración en PARITY.md.

## Catálogo optimizado de retratos

Mantener los retratos distribuibles de PMDCollab/SpriteCollab en WebP lossless de 40×40, sin reescalar; incluir todas las variantes, expresiones, créditos por conjunto, licencia y revisión de origen. Para publicación no comercial autorizada utilizar `npm run dungeon:portraits:install -- --publish` tras validar el catálogo completo. Los PNG originales, ROM y extracciones privadas permanecen fuera de Git; no confundir los retratos públicos con recursos extraídos del cartucho ni atribuirles derechos de terceros. No declarar publicados los archivos hasta comprobar el push.

## Actualización Git autoritativa

origin/main prevalece sobre modificaciones locales generadas. Usar npm run update:git para respaldar quiz/manifest/renderer locales, actualizar por fast-forward y reconciliar únicamente recursos locales compatibles; nunca aplicar un stash antiguo sobre código nuevo. No eliminar .env, ROM, recursos ignorados ni partidas. Conflictos de código ajenos a los tres archivos generados requieren revisión; no usar git clean ni reset --hard indiscriminado.

## Módulo Go exclusivo del servidor

El módulo y checksum viven en server/go.mod y server/go.sum. No agregar go.mod, go.sum, go.work ni binarios Go en la raíz. Desde la raíz usar `go -C server build ./src/...` y `go -C server test ./test/...`. npm start compila en server/bin y ejecuta desde la raíz para conservar rutas de configuración y recursos. No cambiar imports: el sufijo /server del módulo mantiene los paths existentes.

## Fuente gráfica de personajes (obligatoria)

PMDCollab/SpriteCollab o la biblioteca local PMDO equivalente es la fuente de sprites, retratos y animaciones de personajes. No usar GBA como fallback de Idle, Walk, Attack, Hurt o Faint; si faltan recursos, informar la especie y ruta y detener la instalación antes de aplicar cambios. Un hash válido no certifica procedencia: sustituir imagen y metadatos juntos. GBA conserva autoridad sobre historia, reglas, mapas, audio y secuencias; los grupos cinematográficos nativos históricos requieren migración explícita, no sustitución silenciosa. No publicar recursos privados.

## Entregas amplias obligatorias

Cada solicitud de continuar autoriza ejecutar todas las subtareas no destructivas del capítulo en curso y publicar en main sin confirmaciones intermedias. Priorizar bloques verticales que incluyan extracción, integración real cliente/Go, persistencia, recuperación, pruebas y documentación. No finalizar con una reiteración de pendientes si es posible entregar código. Agrupar validaciones locales en un único bloque; los pipelines del plan gratuito no son requisito para avanzar, pero registrar honestamente las pruebas no ejecutadas. Verificar el SHA remoto tras publicar. No confundir investigación con implementación ni declarar paridad sin evidencia.

## Implementación sin bloqueos de validación local

La falta de acceso a la ROM, navegador local, PostgreSQL, CI o entorno de compilación no impide escribir, integrar y publicar código sustentado por las referencias versionadas. Separar implementación de certificación: registrar las validaciones pendientes sin detener cambios independientes. No exigir playtests, capturas, informes locales ni confirmaciones intermedias para continuar el desarrollo autorizado. Si una operación falla, continuar con las demás tareas viables. Priorizar cambios productivos concretos sobre mensajes de estado; entregar código y commits cuando sea viable. Mantener protección de guardados, privacidad de recursos y honestidad sobre pruebas y fidelidad. No inventar datos originales faltantes.
