# Extractor privado de Pokémon Mystery Dungeon: Red Rescue Team (GBA)

Esta herramienta **no recompila ni descompila el código fuente del cartucho**. Lee
el `.gba`/`.zip` propio, reconoce formatos y recupera las hojas de terreno que
ya sabe convertir Mondria; cataloga los demás bloques sin asignarles identidades
ficticias. Las escenas animadas, retratos y sprites del cartucho aún no tienen
un decodificador completo.

## Windows PowerShell, desde mondria-chronicles

```powershell
git pull origin main
pnpm gba:decompile --rom "C:\ROMs\Pokemon Mystery Dungeon - Red Rescue Team.gba"
```

Puedes usar un `.zip` con la ROM de 32 MiB sin comprimirla manualmente.
El lector acepta los game codes B24P (EU) y B24E (US) para atlas de mazmorras.

Se crea por defecto una carpeta local ignorada por Git:

`tools/mystery-dungeon/local-rom-assets/red-rescue-extraction/`

- `report.json`: inventario de offsets, archivos, compresión, etapas y estado de decodificación.
- `report.md`: resumen de uso sencillo que puedes compartir después de revisarlo.
- `gallery.html`: mosaico local con 19 etapas y sus previews de hojas de terreno.
- `dungeon-atlases/`: 24 tipos de hojas con tres variantes PNG de cada una.

Para volver a generar la salida, agrega `--replace`. Para inspeccionar solo
metadatos y generar el mosaico sin PNG: agrega `--metadata-only`.

```powershell
pnpm gba:decompile --rom "C:\ROMs\RedRescue.gba" --replace
pnpm gba:decompile --rom "C:\ROMs\RedRescue.gba" --metadata-only --out "D:\PMD-audit"
```

## Opciones avanzadas

- `--dump-archive`: descomprime a `.bin` los recursos AT4P del archivo de mazmorras.
  No son imágenes independientes; requieren paletas y tablas para ser renderizadas.
- `--square`: solo copia/descifra colisiones y la malla de Pokémon Square de la
  edición europea B24P01 que coincide exactamente con el hash verificado.
- `--decoded-bpc ruta`: al usar `--square`, renderiza `square.png` solo si
  aportas un BPC previamente descifrado compatible con la geometría de esa ROM.
- `--out ruta`: escribe fuera del repositorio o bajo el directorio privado
  permitido; rechaza rutas rastreadas dentro de `client/public`.

## Qué necesito después

Envíame únicamente el `report.md` o `report.json`, **no** la ROM ni los PNG.
La galería es para verla en tu equipo y reconocer qué tileset corresponde a
cada área. Para obtener pantallas y animaciones de la historia hay que añadir
decodificadores para el archivo de Pokémon (sprites/kaomado), fondos de
escena, estructura de eventos y tiempos, usando referencias del proyecto
[pret/pmd-red](https://github.com/pret/pmd-red).

Este programa no descarga ROMs, no actualiza el cliente automáticamente y
nunca sube contenido a GitHub. Los archivos privados son para uso personal.

## Pruebas

```powershell
pnpm test:gba:decompile
```
Si tienes una ROM local de referencia, puedes usar la variable `PMD_RED_ROM`
para activar la prueba optativa de lectura de 32 MiB.


## Fase 2 — Sprites GBA animados (no solo tilesets)

El comando `pnpm gba:actors` identifica archivos SIRO de Pokémon, paletas
y poses originales por fragmentos OAM 4bpp. Extrae `Walk-Anim.png`,
`Idle-Anim.png`, `native-animations.json` y `manifest.json` para el
cliente. Las imágenes se guardan **localmente** y nunca se suben a Git.

Desde PowerShell en la raíz:

```powershell
git pull origin main
pnpm gba:actors --rom "C:\ROMs\RedRescue.gba"
```

Por defecto selecciona los ocho Pokémon relevantes del comienzo:
Caterpie (10), Butterfree (12), Pikachu (25), Diglett (50), Magnemite (81),
Eevee (133), Skarmory (227) y Pelipper (279). Se usan identificadores de
Pokédex, aunque en la ROM Pelipper ocupa el índice interno 304.

Para instalarlos directamente en el cliente sin subirlos a Git:

```powershell
pnpm gba:actors --rom "C:\ROMs\RedRescue.gba" --install
```

Se guardan en `client/public/dungeon/actors/<ID>/`, carpeta ignorada.
Para evitar sobrescribir sprites locales existentes, el comando exige
`--replace` si ya existe su manifest. Solo úsalo tras revisar tus copias.

Para seleccionar especies concretas:

```powershell
pnpm gba:actors --rom "C:\ROMs\RedRescue.gba" --species 10,12,279
```

**Limitaciones:** la ROM USA dispone de offsets documentados; para la
europea se localizan las tablas por sus estructuras SIRO y registros de
especie. Si no se verifica una tabla, falla sin inventar datos. El decoder
extrae la animación nativa Walk (ID 0); Idle reutiliza el primer frame
de Walk. Otros movimientos, retratos y fondos de escenas todavía NO se
decodifican. La hoja simplifica los tiempos por dirección, pero el archivo
`native-animations.json` conserva los ticks originales de cada orientación.

Verifica las funciones con `pnpm test:gba:actors`; la prueba con ROM real
y las comprobaciones visuales quedan pendientes hasta tener tu cartucho.

### Extraer las especies base de toda la ROM

```powershell
pnpm gba:actors --rom "C:\ROMs\RedRescue.gba" --all
```

El comando detecta todos los identificadores nacionales presentes en los
423 registros de monstruo, deduplica formas alternativas y exporta una
representación por número de Pokédex, con progreso en consola. Este modo
requiere más almacenamiento y procesamiento; no extrae todas las variantes
de formas como hojas independientes, ni otras animaciones aparte de Walk/Idle.
Para instalar localmente, añade `--install` si no tienes sprites que preservar.

### Diagnosticar fallos de poses en una ROM europea

Cuando aparezca `Unterminated pose`, usa el modo diagnóstico sin intentar
reescribir sprites ni repetir `--all`:

```powershell
pnpm gba:actors --rom "D:\pmd.gba" --species 10 --diagnose
```

El diagnóstico es de solo lectura. Muestra código y MD5 del cartucho,
punteros de los contenedores SIRO, IDs de poses de Walk y la posición de
los terminadores AX_POSE en registros de 10 bytes. No exporta imágenes
ni el contenido bruto de la ROM.

Comparar los desplazamientos reales permite corregir una incompatibilidad
regional sin adivinar ni reinterpretar datos arbitrarios como sprites.
Los sprites del B24P no deben darse por validados hasta probar este caso.


### Corrección de las poses compactas de B24P01

El diagnóstico del cartucho europeo identificado con MD5
`9837da1fdfe900c52f2109d9718d4e85` mostró que las poses 0–23 de Walk
de Caterpie están empaquetadas en registros consecutivos de 10 bytes sin
`AX_POSE_TERMINATOR` entre sí. Desde esta corrección, el decoder delimita
una pose por el **siguiente puntero mayor del directorio de poses**. Conserva
compatibilidad con poses que tienen un terminador explícito, valida el tamaño
de los registros y no lee fragmentos de poses vecinas.

Ejecuta primero:

```powershell
pnpm test:gba:actors
pnpm gba:actors --rom "D:\\pmd.gba" --species 10
```

Si Caterpie exporta correctamente, puedes repetir con los ocho Pokémon
iniciales usando `--install`, y después probar `--all`. Esta corrección
está sustentada en las direcciones del diagnóstico, pero **necesita validación
con el cartucho real antes de garantizar que todas las especies se extraigan**.
