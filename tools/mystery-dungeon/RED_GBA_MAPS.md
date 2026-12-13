# Mapas originales GBA: extracción local para Mondria Mystery Dungeon

**Este comando extrae mapas, no sprites Pokémon.** El cliente ya dispone
de sprites y renderizado propios; el extractor no los toca.

Los archivos ROM originales están distribuidos por mapas en las tablas de
[pret/pmd-red](https://github.com/pret/pmd-red/blob/master/src/map_files_table.c):
`BMA` = disposición de bloques y colisiones, `BPC` = gráficos de tiles y
metatiles, `BPL` = paletas, `BPA` = animaciones adicionales del mapa.

El catálogo local `red-ground-map-catalog.json` enumera 245 definiciones
con 677 nombres de recursos únicos; varios escenarios comparten archivos.

## Ejecutar desde PowerShell

```powershell
git pull origin main
pnpm gba:maps --rom "D:\pmd.gba"
```

La extracción predeterminada intenta recuperar Pueblo Pokémon, estanque,
oficina de Pelipper, interiores, base de Pikachu y entradas de las primeras
dos mazmorras. Para seleccionar mapas concretos:

```powershell
pnpm gba:maps --rom "D:\pmd.gba" --map POKEMON_SQUARE,PELIPPER_POST_OFFICE
```

Para recorrer las 245 definiciones (incluyendo recursos reutilizados):

```powershell
pnpm gba:maps --rom "D:\pmd.gba" --all
```

## Archivos de salida

El destino es siempre local y excluido de Git:

`tools/mystery-dungeon/local-rom-assets/ground-maps/`

- `report.json`: mapa de éxitos, fallos, dimensiones y estado del render.
- `gallery.html`: mosaico de mapas y vistas de colisiones.
- `<mapa>/map.tmj`: mapa Tiled editable con **IDs reales BMA**.
- `<mapa>/layout.json`: malla original, capas, y colisiones disponibles.
- `<mapa>/collision-preview.png`: vista de la máscara original cuando se decodifica.
- `<mapa>/bpl.bin`, `bpc.bin`, `bma.bin`, `bpaN.bin`: secciones ROM locales.
- `<mapa>/chunk-id-preview.png`: atlas de colores para distinguir IDs de metatiles.
- `<mapa>/map-original.png`: **solo** si se consigue renderizar correctamente
  BPL+BPC+BMA con el decodificador existente.

**Precisión importante:** los colores de los IDs de chunks NO SON los
gráficos del cartucho, aunque sí conservan la disposición de las celdas BMA.
Los mapas con más capas, datos especiales o BPC no decodificable se registran
con límites explícitos en el informe. No se inventan entradas, NPCs ni triggers.

Esta herramienta no cambia el renderizador, el mapa en producción, las
colisiones del servidor ni los sprites Pokémon de Mondria. Antes de
instalar un mapa en el mundo online será necesario validar por separado
conexiones, entradas, coherencia de colisiones y zonas/lobbies.

Para regenerar un directorio ya exportado, agrega `--replace`. No hace falta
ejecutar `pnpm dev:all` para extraer mapas.

## Pruebas

```powershell
pnpm test:gba:maps
```

Con `PMD_RED_ROM` apuntando a una copia europea B24P01 se habilita una
prueba de integración opcional para validar la malla real de Square.

## Pendientes

El resultado de BPC depende del formato exacto de cada revisión y del
número de capas. Falta ampliar su renderer y extraer los scripts originales
de transiciones y cinemáticas. Las mazmorras procedimentales conservan los
187 pisos y tablas de terrenos ya importadas; sus entradas/salidas y mapas
de historia son otra categoría de mapas BMA.


## Corrección de `archiveResources=3` en la edición europea B24P01

El índice de texturas de mazmorra (`b00fon`) es diferente del directorio
de escenarios. La búsqueda inicial se limitaba a una cadena `T00P01`
y, cuando fallaba, devolvía solo los tres recursos de Square con offsets
verificados, sin resolver el resto de los mapas.

La búsqueda nueva inspecciona toda la ROM por registros `File` de ocho
bytes (`namePointer` y `dataPointer`), comprueba nombres conocidos y
reconstruye grupos ordenados. El directorio de referencia tiene 677
entradas. En B24P01 también se comprueban los tres offsets conocidos
de `T00P01` antes de aceptar el índice.

Para volver a probar únicamente dos mapas:

```powershell
git pull origin main
pnpm test:gba:maps
pnpm gba:maps --rom "D:\pmd.gba" --map "POKEMON_SQUARE PELIPPER_POST_OFFICE"
```

La opción `--map` acepta espacios, comas y punto y coma; PowerShell
puede normalizar una lista separada por comas al delegarla a pnpm.

Si no puede verificarse el índice completo, la exportación aborta
una sola vez y escribe `ground-maps/archive-diagnostic.json` con
metadatos, sin repetir cientos de fallos. También existe un modo
explícito de diagnóstico sin extraer ningún mapa:

```powershell
pnpm gba:maps --rom "D:\pmd.gba" --diagnose
```

El diagnóstico compara las cadenas de referencia, los registros de
punteros y los offsets europeos de Square. No publica la ROM ni gráficos.

Si ya existe `SQUARE` y necesitas regenerarlo, agrega `--replace`.
La presencia del catálogo no garantiza extracción; solo los resultados
validados del cartucho real confirman cada mapa.


### Segundo ajuste: secuencia original dividida, pero tabla recuperable

En la ROM europea B24P01 verificada se observó una secuencia de 559
registros válidos que empieza en `B01P01A` (índice 46 de `gGroundFiles`)
y termina en `S02` (índice 604). Un registro que rompe el escaneo
secuencial NO implica que falten los archivos posteriores de la ROM.

El nuevo parser calcula el inicio del directorio usando `offsetDeRegistro
- 8 * índiceOficial` y verifica cada uno de los 677 registros por posición.
El método ordinal exige 650 entradas; la recuperación segmentada necesita al menos 620. Se exigen anclas distribuidas
en distintas zonas y, para el hash europeo reconocido, coincidencia exacta
de los offsets `T00P01`/`T00P01c`/`T00P01m` previamente contrastados.
Los registros no verificables permanecen ausentes, sin datos fabricados.

Ejecutar:

```powershell
git pull origin main
pnpm test:gba:maps
pnpm gba:maps --rom "D:\pmd.gba" --map "POKEMON_SQUARE PELIPPER_POST_OFFICE"
```

Si el índice vuelve a ser parcial, `--diagnose` devuelve también
`ordinalCandidates`: base calculada, número de slots verificados,
anclas presentes y coincidencia de los offsets europeos. Comparte
esa salida para identificar el registro restante incompatible.

**Advertencia:** este cambio reconstruye el índice, pero la
decodificación gráfica BPC y el render final son etapas separadas.
No representa como terminados mapas que aún fallen al leer BMA/BPC.


### Ajuste regional final: varias secuencias válidas

El diagnóstico B24P01 confirmó que la ROM **no** utiliza un único
desplazamiento ordinal para todas las áreas del directorio.
Se encontraron bloques de archivos con bases distintas:
44 registros del grupo A, 559 registros entre B y S, y otros
fragmentos que incluyen T y W. La reconstrucción global por índice
descartaba esas entradas aunque sus punteros fueran válidos.

El importador ahora combina **segmentos locales ordenados y contiguos**
dentro de la región real de la tabla de archivos, sin inventar entradas
intermedias. Para aceptarlos requiere al menos 620 recursos válidos,
anclas independientes de diferentes zonas y, para la ROM europea
B24P01 verificada, coincidencia exacta de los tres offsets de Square.
Los archivos BPL/BPC/BMA se leen desde el puntero directo original
(no a través del descompresor de contenedores SIRO de monstruos).

El campo `segmentedRecovery` de `--diagnose` informa si se alcanzó
esa validación, cuántos recursos se recuperaron, qué segmentos
participaron y si se cumplen los offsets originales. La prueba
automática reproduce bloques separados y recupera 675 recursos
en una ROM sintética, no en una imagen real del cartucho.

```powershell
git pull origin main
pnpm test:gba:maps
pnpm gba:maps --rom "D:\pmd.gba" --map "POKEMON_SQUARE PELIPPER_POST_OFFICE"
```

Si aún falla, ejecutar:

```powershell
pnpm gba:maps --rom "D:\pmd.gba" --diagnose
```

Comparte el apartado `segmentedRecovery` para decidir la siguiente
corrección. No conviene ejecutar `--all` hasta recuperar primero
los dos mapas de prueba. No se cambian sprites de Pokémon.


### Corrección de `squareOffsetsMatch=false` con offsets coincidentes

Si el diagnóstico de la ROM B24P01 indica 672 recursos recuperados y
muestra los offsets correctos de `T00P01`, `T00P01c` y `T00P01m`,
pero informa `squareOffsetsMatch=false`, el problema era un falso
negativo del validador: `EU_POKEMON_SQUARE` incluye además las propiedades
descriptivas `id` y `name`. Ahora solo se comparan las tres secciones
binarias. El índice segmentado no necesita tener las 677 entradas para
recuperar recursos concretos: se exigen 620 o más registros, anclas
independientes y coincidencia exacta de Square para la ROM europea
identificada por MD5. No se inventan los cinco recursos no detectados
en el diagnóstico aportado.

Para verificar la revisión y probar primero los dos escenarios:

```powershell
git pull origin main
pnpm test:gba:maps
pnpm gba:maps --rom "D:\pmd.gba" --diagnose
pnpm gba:maps --rom "D:\pmd.gba" --map "POKEMON_SQUARE PELIPPER_POST_OFFICE"
```

La recuperación del índice no garantiza que todos los formatos BMA/BPC
sean decodificables. Consulta `report.json` y `gallery.html` para
conocer los mapas realmente exportados. Ejecuta `--replace` solamente
si necesitas sobrescribir una exportación anterior.
