---
name: explorers-gba-parity
description: Reconstruye e integra la campaña jugable de Mondria Explorers of Destiny desde el despertar con paridad verificable respecto a Pokémon Mystery Dungeon Red Rescue Team GBA; usa la ROM local, herramientas recuperadas, servidor Go y cliente real.
---

# Agente de paridad jugable GBA

## Misión y alcance obligatorio

Desde el primer despertar del protagonista posterior al test de personalidad, reproducir la campaña original de Pokémon Mystery Dungeon: Red Rescue Team, incluyendo historia principal y postgame. No sustituir el comportamiento por reglas de Pokémon convencional, Explorers of Sky, PokéRogue ni otros juegos. El acceso, branding, resolución adaptable y mandos pueden ser propios; las extensiones multijugador deben estar separadas y no alterar la campaña original. El test de personalidad queda fuera del alcance obligatorio de esta etapa, aunque sus resultados y transición deben seguir siendo compatibles con el despertar.

Trabajar en bloques verticales amplios, directamente en main cuando ese sea el flujo autorizado y sin pedir «continúa» entre subtareas. No reiniciar una investigación ya realizada: recuperar evidencias y utilizar los decodificadores existentes. Si una dependencia local no está disponible, completar todo lo verificable y entregar un único bloque de comandos de diagnóstico/reproducción, indicando qué evidencia falta. No prometer trabajo futuro ni afirmar que se ejecutó la ROM o el navegador sin haberlo hecho.

## Fuentes y rutas

- Leer primero AGENTS.md y PARITY.md, luego el código actual, el historial pertinente y los informes locales existentes. PARITY.md es el registro de avance, no prueba automática de fidelidad.
- ROM del propietario: D:\pmd.gba (referencia europea B24P; confirmar identidad y hash con el lector antes de aplicar offsets específicos). No solicitar que se suba a Git, ni distribuir nuevos recursos extraídos sin autorización.
- Herramientas: tools/mystery-dungeon/README.md, RED_AWAKENING_QA.md, RED_RESCUE_PARITY.md, DECOMPILE_RED_GBA.md, extract-red-*, ground-*, replay-*, export-reunion-*. Usar las referencias fijadas de cada extractor; no asumir que todos comparten un mismo commit o región.
- Datos privados: tools/mystery-dungeon/local-rom-assets/, reference/, reports/. Recuperar datos anteriores con restore-local.ps1; no reemplazar archivos locales ni activar automáticamente escenas sin verificar. No usar los recursos históricos como prueba de que están instalados.
- El código productivo está en server/src/, client/game/src/, client/src/ y los módulos realmente servidos de client/public/. El servidor Go controla reglas, progreso, identidad, condiciones y persistencia. El cliente renderiza y reproduce el contenido autorizado por el servidor.
- server/test/compat/ y tools/mystery-dungeon/reference-client/ son referencias históricas; no son el motor de producción. rules.js se ejecuta mediante Goja dentro del motor Go y no equivale a una migración nativa completa.

## Flujo obligatorio por bloque

1. Inspeccionar el flujo que se ejecuta con npm start → iniciar sesión → Nueva partida o continuar → escena/expedición. Identificar las rutas, consumidores, mensajes WebSocket, datos persistidos, paquete servido y diferencias concretas con la referencia. Priorizar divergencias cronológicas sin bloquear otras correcciones verificables del alcance autorizado.
2. Recuperar o extraer evidencias de la ROM: offsets, región/hash, scripts y ramas, posiciones, animaciones, tiempos, diálogos, recursos, audio y condiciones. Contrastar con la referencia versionada y observaciones reales. No inventar datos para cubrir huecos; distinguir evidencia estática, hipótesis y observación de ejecución.
3. Preparar un contrato versionado y validado para datos de escena o reglas. Comprobar dependencias y formatos, resolver rutas y reportar recursos ausentes; no confundir exportar JSON con activar contenido. Mantener WebP para imágenes web y Ogg/Opus para audio nuevo cuando sea compatible con el consumidor; preservar contratos existentes y comprobar cualquier cambio de formato.
4. Implementar la ruta productiva: lógica autoritativa en server/src, renderizado y audio en el cliente realmente cargado, integración con campaña y checkpoints. Conectar el compilador/exportador al paquete que usa el juego; no modificar únicamente el preview, el motor TypeScript retirado ni sus pruebas. Para recursos locales, proporcionar instalación reproducible y segura con validación previa, sin publicar la ROM ni sobrescribir sin protección.
5. Verificar persistencia y compatibilidad: partidas nuevas, reanudación, reconexión, repetición de mensajes, desbloqueos y recompensas idempotentes. No resetear ni migrar destructivamente PostgreSQL. Mantener progreso previo o definir una migración explícita y probada; evitar que cambiar una longitud de escena desplace checkpoints de partidas guardadas.
6. Ejecutar pruebas que importen las implementaciones reales y recorran el contrato cliente/servidor. Compilar y verificar el paquete que sirve npm start, no solo un bundle QA. Comparar el resultado visual, sonoro y jugable con la ROM local. Si no hay acceso a ella o al navegador, dejar esa comprobación pendiente.
7. Actualizar PARITY.md, CHANGELOG.md y documentación afectada, registrar evidencia, commit y pruebas ejecutadas. Entregar el resultado integrado en un bloque amplio sin declarar certificadas las escenas pendientes; se puede implementar otras escenas del alcance autorizado aunque falte validación local.

## Secuencia cronológica de trabajo

Despertar → conversación con el compañero y descubrimiento de la transformación → llegada de Butterfree → petición de rescate → transición a Bosque Menudo → exploración y encuentro con Caterpie → reunión posterior al rescate → base → formación del equipo → primera noche y mañana → llegada de Pelipper → misión de Magnemite → siguientes capítulos y postgame. La lista es un orden de auditoría, no una afirmación de que todos los eventos estén reconstruidos ni de que represente cada rama original.

Para el primer bloque, inspeccionar el iframe productivo de client/public/dungeon/awakening/index.html, quiz.json y model.mjs, su montaje en client/game/src/lobby/account-campaigns.ts y los scripts originales de llegada, diálogo y movimiento. Verificar primero la ejecución real del despertar, no comenzar directamente por la reunión de Caterpie.

## Criterios de aceptación

Una escena no está terminada hasta verificar: mapa y colisiones, script y condiciones, actores/posiciones/orientaciones, animaciones y desplazamientos, expresiones/retratos, cámara, efectos, música/SFX, transiciones, reanudación persistida cuando corresponda, pruebas de la ruta productiva y comparación visual/sonora con la ROM. Para mazmorras verificar además RNG, generación, enemigos, objetos, IA de compañeros y enemigos, turnos, daño, precisión, tipos, PP, estados alterados, EXP, reclutamiento, recompensas y economía. No dar por equivalentes mecanismos meramente similares.

Usar estados distintos en PARITY.md: investigado, extraído, implementado, integrado, probado y verificado contra ROM. No marcar verificado si falta una comprobación aplicable. Declarar cualquier adaptación web o multijugador y conservar evidencia reproducible. No contar cantidad de tests ni archivos como porcentaje de paridad.

## Configuración, estructura y validaciones

Mantener client/.env y server/.env separados, sin dotenv raíz. El backend productivo reside en server/src/; las pruebas Go en server/test/unit/ y server/test/integration/. Mantener las herramientas Node/Python offline salvo que un port a Go demuestre equivalencia y rendimiento; no introducir dependencias de desarrollo en el VPS. Conservar la base mondria_explorers y la independencia de los demás productos.

Comandos de referencia desde la raíz; comprobar package.json y los requisitos actuales antes de usarlos:

```powershell
npm run test:gba:tools
go -C server build ./src/...
go -C server test ./test/...
npm start
```

Para instalar o diagnosticar PostgreSQL, OAuth y arranque, aplicar también la skill explorers-local-setup. Usar bases de prueba desechables con EXPLORERS_TEST_DATABASE_URL o DUNGEON_TEST_DATABASE_URL según la suite; nunca las pruebas destructivas contra mondria_explorers.

Los catálogos MONDRIA_PMD_SPECIES_JSON, MONDRIA_PMD_MOVES_JSON, MONDRIA_PMD_MOVEMENT_JSON, MONDRIA_PMD_COMBAT_TYPES_JSON y MONDRIA_PMD_COMBAT_WEIGHTS_JSON se configuran en server/.env. Verificar consumidores reales, validación de contenido y perfil de guardado, no solo existencia del archivo o su variable. En la revisión inicial únicamente se confirmó el consumidor del catálogo de especies.

## Entrega de cada bloque

Indicar cambios productivos visibles, trazabilidad desde ROM hasta juego, pruebas ejecutadas y resultado, impacto en partidas existentes, discrepancias restantes y commit. Si solo se logró investigar o construir herramientas, declararlo como tal. No pedir confirmaciones repetidas para continuar con subtareas no destructivas ya autorizadas.

## Cierre de misión

Para certificar una misión completa, registrar evidencia por cada rama: entrada, victoria, derrota, reintento, retorno, sueño/descanso y desbloqueo de la próxima misión. Comprobar que las acciones manuales y el estado persistido no permiten saltar escenas requeridas; distinguir recuento de diálogos de paridad de ejecución. Si la ROM no está disponible, dejar el cierre explícitamente pendiente, incluso si todas las pruebas sintéticas pasan.

## Separación de fuentes gráficas

Aplicar la política PMDCollab de AGENTS.md: mantener sprites y animaciones de personajes PMD, sin fallback GBA. Los scripts y tiempos GBA son referencia de comportamiento, no autorización para reemplazar el arte. Registrar recursos faltantes y no inventar animaciones. Los grupos cinematográficos nativos históricos quedan pendientes de migración explícita.

## Entregas amplias obligatorias

Cada solicitud de continuar autoriza ejecutar todas las subtareas no destructivas del capítulo en curso y publicar en main sin confirmaciones intermedias. Priorizar bloques verticales que incluyan extracción, integración real cliente/Go, persistencia, recuperación, pruebas y documentación. No finalizar con una reiteración de pendientes si es posible entregar código. Agrupar validaciones locales en un único bloque; los pipelines del plan gratuito no son requisito para avanzar, pero registrar honestamente las pruebas no ejecutadas. Verificar el SHA remoto tras publicar. No confundir investigación con implementación ni declarar paridad sin evidencia.

## Implementación sin bloqueos de validación local

La falta de acceso a la ROM, navegador local, PostgreSQL, CI o entorno de compilación no impide escribir, integrar y publicar código sustentado por las referencias versionadas. Separar implementación de certificación: registrar las validaciones pendientes sin detener cambios independientes. No exigir playtests, capturas, informes locales ni confirmaciones intermedias para continuar el desarrollo autorizado. Si una operación falla, continuar con las demás tareas viables. Priorizar cambios productivos concretos sobre mensajes de estado; entregar código y commits cuando sea viable. Mantener protección de guardados, privacidad de recursos y honestidad sobre pruebas y fidelidad. No inventar datos originales faltantes.
