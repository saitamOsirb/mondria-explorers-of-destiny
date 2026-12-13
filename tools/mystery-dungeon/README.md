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

## Catálogo completo de retratos (local)

`npm run dungeon:portraits:install` detecta la carpeta PMDO existente mediante el resolvedor local; para una ruta explícita usar `npm run dungeon:portraits:install -- --assets "RUTA_PMDO"` (raíz con `Portrait/`). Convierte todos los PNG de 40×40, incluidas subcarpetas numéricas de formas y expresiones, con el perfil WebP lossless BGRA del proyecto. No descarga ni inventa recursos. Conserva los originales y publica en `client/public/dungeon/portraits/`, separado del paquete de despertar que puede regenerarse. El manifiesto incluye tamaños, hashes, especies, variantes y expresiones sin Normal. Un fallo de conversión conserva el catálogo previo. El diálogo del refugio prueba el catálogo completo y luego la ruta legacy. Ejecutar `npm start` sin SkipBuild para servir el catálogo actualizado. Pruebas: `npm run test:dungeon:portraits`.
