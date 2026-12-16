# Herramientas de investigación GBA — Explorers of Destiny

Se recuperó el conjunto de 234 archivos de `mondria-chronicles/tools/mystery-dungeon` del commit `29ae40bf9d935db835c8f9cab32494f997f5b7f1`. Las plantillas de cliente y los módulos visuales históricos necesarios para los previews se recuperaron del commit anterior a la eliminación de las aplicaciones antiguas (`001715e3568c21c92e0d582952f2f9141ca5c61a`). El servidor Go no depende de estas herramientas.

## Organización

Se conserva la disposición original de scripts y sus importaciones locales para no alterar decodificadores ni romper rutas de extracción. Los módulos `ground-*` leen eventos, mapas y navegación; `extract-red-*` recuperan recursos y catálogos; `red-intro-*`, `replay-*` y `export-reunion-*` reconstruyen y auditan escenas. `imported/` contiene las referencias que ya estaban versionadas en el repositorio anterior. `reference-client/` conserva plantillas y lógica visual histórica de QA, no otro cliente de producción. El motor de simulación antiguo se comparte con `server/test/compat/src/` para las demos históricas; esas demos no demuestran por sí mismas paridad con Go. Los helpers WebP/Ogg están en `tools/assets/media-profiles.mjs`.

Los scripts siguen usando Node/Python: son herramientas offline, no consumen CPU del VPS en producción. Un port a Go se debe medir y contrastar con los resultados originales antes de sustituir un decodificador. No mover scripts entre subcarpetas sin revisar imports, URLs, HTML y comandos. Las guías históricas se conservan como evidencia; para comandos y rutas actuales prevalece esta página.

## Recuperar el trabajo local anterior (Windows)

Desde la raíz del nuevo repositorio:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/mystery-dungeon/restore-local.ps1
```

El script busca el checkout hermano `mondria-chronicles`, copia los recursos privados existentes de investigación sin reemplazar archivos y conserva el checkout de referencia si ya existe. Usa `-SourceRoot "C:\ruta\mondria-chronicles"` si está en otra ubicación. Con `-IncludeClientAssets` también guarda copias de los recursos locales de cliente en `local-rom-assets/recovered-client/`; no los activa ni sobrescribe el cliente. El checkout anterior y la ROM no se eliminan.

No subir la ROM, los catálogos extraídos ni imágenes/audio privados. Las salidas locales están ignoradas por Git. Los assets previamente rastreados por Git no se desversionan automáticamente: no añadir ni confirmar sus cambios derivados del cartucho.

## Herramientas principales

Node 24 o superior; Git para descargar las referencias fijadas; FFmpeg con libwebp y libopus para exportaciones multimedia. Python y las dependencias de `requirements-dtef.txt` solo para utilidades Python. Los previews que compilan módulos usan Vite/esbuild del cliente, ya instalado con el lanzador. El bundle Pixi CSP del cliente puede reutilizarse sin instalar otro Pixi.

```powershell
npm run test:gba:tools
npm run gba:reference
npm run gba:decompile -- --rom "D:\pmd.gba"
npm run gba:actors -- --rom "D:\pmd.gba" --species 10,12,25
npm run gba:maps -- --rom "D:\pmd.gba" --navigation
npm run gba:story:audit
```

Los comandos conservan las opciones originales. No usar --replace ni --install sin revisar los resultados existentes. La auditoría usa los informes de navegación locales; puede requerir ejecutar la extracción si faltan. Los tests de ROM real son optativos: para los que admiten PMD_RED_ROM, usa `$env:PMD_RED_ROM = "D:\pmd.gba"`. No confundir una prueba sintética con una validación del cartucho.

## Retomar la reunión después de rescatar a Caterpie

```powershell
npm run gba:reunion:replay -- "D:\pmd.gba"
npm run gba:reunion:dialogue -- "D:\pmd.gba"
npm run gba:reunion:map -- "D:\pmd.gba"
npm run gba:reunion:sweat -- "D:\pmd.gba"
npm run gba:reunion:audio -- "$HOME\Downloads\mistery_dungeon_song"
```

El audio espera los IDs 103, 470, 457 y 450 de fuentes locales numeradas; el informe distingue ausentes, no inventa efectos ni confirma puntos de loop. Para retratos opcionales usa `npm run gba:reunion:portraits -- "RUTA_ASSETS_PMDO"`. Los informes y exportaciones permanecen en `local-rom-assets/ground-maps/navigation/`. No copiar recursos al cliente ni activar una escena antes de verificar el plan, las ramas condicionales, los tiempos, los retratos y los cues con el cartucho.

El preview del despertar se abre con:

```powershell
npm run gba:preview -- --rom "D:\pmd.gba" --audio "$HOME\Downloads\mistery_dungeon_song"
```

Requiere la referencia local y, según la escena, los assets fuente opcionales. Consulta RED_AWAKENING_QA.md y DECOMPILE_RED_GBA.md para el formato. El preview histórico y los tests que inspeccionan el cliente antiguo quedan sujetos a validación de integración con el repositorio actual. La herramienta de importación de awakening modifica un paquete del cliente: no ejecutarla para un simple diagnóstico.

## Criterio de aceptación de futuras escenas

Usar el cartucho y las referencias versionadas para offsets, scripts, diálogo, secuencias concurrentes, duración, animaciones, colisiones, música y efectos. Separar las adaptaciones multijugador de la campaña original. Registrar resultados de la ROM real y mantener como pendiente lo que no se haya observado. No declarar una escena completa por existir una herramienta o un test sintético.

## Integración productiva del despertar

El iframe real consume `client/public/dungeon-runtime/awakening-timeline.mjs`. Consulta `PARITY.md` para las esperas y movimientos ya integrados y las divergencias pendientes. No sustituir el HTML productivo por una versión QA antigua. Para sincronizar únicamente los cues 450, 466, 468, 469, 470 y 482 desde los archivos numerados locales sin reimportar las imágenes, usa `npm run gba:awakening:cues -- "RUTA_AUDIO_NUMERADO"` con el servidor detenido y después `npm start`. El sincronizador exige un manifiesto coherente, conserva archivos existentes y reporta ausentes. Ejecuta `npm run test:gba:awakening` antes de sincronizar recursos privados. Los cambios locales de quiz/manifest no deben subirse a Git.

## Catálogo completo de retratos WebP

Instalar Pillow con `python -m pip install Pillow` (soporte WebP). Ejecutar `npm run dungeon:portraits:install` para descargar únicamente el árbol de retratos, créditos y licencias del commit fijado de PMDCollab/SpriteCollab, sin buscar animaciones. Se esperan 48.392 PNG de 40×40 y 3.734 archivos de créditos. El conversor procesa todo en un solo proceso Python, verifica igualdad RGBA y conserva las variantes invertidas (^). Alternativa más lenta: `npm run dungeon:portraits:install -- --ffmpeg`. Para una fuente local explícita: `npm run dungeon:portraits:install -- --assets "RUTA_PMDO"`; acepta Portrait/, portrait/ o la carpeta directamente. No se publica la fuente local de procedencia no comprobada.

Salida: `client/public/dungeon/portraits/`. Se conserva el catálogo previo hasta validar toda la conversión. Las imágenes originales no se modifican ni se suben. El manifiesto registra tamaños, SHA-256, revisión, especies y formas; se copian las atribuciones originales y licencia. La caché del código fuente permanece ignorada en tools/mystery-dungeon/reference/.

**Publicación no comercial autorizada:** `npm run dungeon:portraits:install -- --publish` instala y verifica el catálogo público fijado, luego crea un commit exclusivo de retratos y lo sube a main sin force-push. Requiere main actualizado, origin correcto e índice sin cambios staged. Los retratos de procedencia local continúan ignorados; el modo publish añade expresamente solo el catálogo validado. La licencia de contribuciones es CC BY-NC 4.0 y no concede derechos sobre arte oficial o marcas de terceros; verificar permisos aplicables antes de redistribuir. Si el push falla por un cambio remoto concurrente, el commit queda local y no se fuerza la rama. No se añaden PNG, ROM ni recursos extraídos del cartucho.

Pruebas: `npm run test:dungeon:portraits`. Ejecutar `npm start` sin SkipBuild para servir el catálogo actualizado.

### Reparación integral de sprites PMD

`node tools/mystery-dungeon/repair-explorers-story-assets.mjs --repair-all-pmd --assets <SpriteCollab>` reinstala Idle/Walk de despertar, refugio y mazmorra, además de Attack/Hurt/Faint disponibles y sombras. Incluye los 16 iniciales y el roster de las primeras tres mazmorras; --species permite subconjunto. Deben existir los directorios Sprite correspondientes (Windows admite sprite minúscula). No se utiliza la ROM como fallback gráfico. Si falta Idle/Walk de una especie, se cancela antes de aplicar cambios. No altera partidas.

### Monte Acero: sprites PMD sin fallback

`node tools/mystery-dungeon/repair-explorers-story-assets.mjs --mt-steel --rom D:/pmd.gba` utiliza la ROM únicamente para atlas de terreno; reinstala los actores desde PMD. Si la biblioteca local está incompleta, indicar `--assets <carpeta SpriteCollab>` con los recursos requeridos. No se extraen sprites de personajes de la ROM en esta ruta. Los grupos de sueño nativos históricos son una ruta separada pendiente de migración.

El cargador PMD resuelve cadenas `CopyOf` explícitas y rechaza ciclos o destinos inválidos. La reparación general enumera las especies faltantes en un único diagnóstico. En SpriteCollab@1ba5fbb1, los XML de Diglett, Dugtrio, Magnemite y Skarmory no declaran Faint; no se inventa un alias a Sleep ni se usa arte GBA.

### Wigglytuff (0040) ausente de PMDO local

`npm run gba:wigglytuff:install-local` descarga explícitamente solo XML, Idle/Walk, sombras, créditos y licencia de SpriteCollab@1ba5fbb1, verifica los siete hashes Git y las dimensiones antes de invocar el reparador de GS1 g9. La caché separada bajo local-rom-assets no sobrescribe la biblioteca existente; no se publica arte ni se usa la ROM como fallback. Si la caché fue alterada, revisar y mover manualmente la carpeta indicada en el error. Se conserva la alternativa offline `node tools/mystery-dungeon/repair-explorers-story-assets.mjs --wigglytuff-intro --assets <biblioteca>`.

### Magnemite (0081) como tercer integrante

`npm run gba:magnemite:install-local` descarga XML, créditos, licencia, Idle/Walk/Attack/Hurt y sombras de SpriteCollab fijado, comprueba hashes y dimensiones y ejecuta el reparador local. No existe Faint en su XML; al caer se retira el actor, sin inventar un alias. No toca partidas. Seleccionar a Magnemite en el tablón y elegir una revisita con combate GBA activo; la admisión desde UI exige metadatos Attack/Hurt.

### Reclutamiento ordinario inicial

Ejecutar `npm run gba:recruitment:install-local` para adquirir y verificar los recursos PMD fijados de Rattata (0019), Nidoran♀ (0029) y Voltorb (0100) con créditos/licencia. Se reparan únicamente esas tres especies; Voltorb tiene Faint, las otras dos no lo declaran. La revisita de Cueva Onda Trueno posterior a Wigglytuff admite ofertas solo de especies con arte instalado y espacio en un área propia. El apodo se valida en Go, y el recluta sobrevive al volver con éxito. El piloto aún no incluye liberación por exceso de capacidad.

### Ampliación de reclutamiento de Cueva Onda Trueno y Monte Acero

Con el piloto anterior instalado, ejecutar `npm run gba:recruitment:expand-local` para descargar las 13 especies restantes. Consulta los hashes de blobs en los directorios de la revisión fija de SpriteCollab mediante GitHub API (sin token), contrasta los 13 hashes de XML fijados y valida dimensiones, sombras, créditos y licencia antes de reparar recursos. Reutiliza caché validada en ejecuciones posteriores. Mantiene intactos los tres recursos previos y los guardados. Si falta un archivo o GitHub limita la consulta, detiene la instalación con la ruta exacta. El servidor diferencia Dex y PMD y solo permite las especies de la mazmorra elegida con recursos declarados por el cliente. No agrega spawns nuevos ni cambia las tablas existentes.
