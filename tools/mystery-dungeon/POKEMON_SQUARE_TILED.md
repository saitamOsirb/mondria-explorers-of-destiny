# Pokémon Square en Tiled — Mondria Mystery Dungeon

Esta conversión usa **la imagen de Pokémon Square que aportaste**. El dibujo del pueblo se ha convertido en un mapa Tiled **editable tile por tile**: no es una sola imagen insertada como fondo, ni una maqueta vacía.

## Qué incluye el ZIP

- `Tiled/PokemonSquare.tmj`: mapa ortogonal de **120 × 90 celdas** a **8 × 8 píxeles**.
- `Tiled/pokemon-square-tileset.png`: atlas con **4.160 tiles distintos** generados a partir de la ilustración; permite pintar y borrar tiles en Tiled.
- `Exportado/square-tiled.png`: render limpio de **960 × 720 píxeles**, sin los rótulos ni la tira de animaciones que rodeaban la referencia.
- `Exportado/collision-mask-tiled.json`: cuadrícula de obstáculos editables.
- `Exportado/entrances-tiled.json`: entrada a la base, correo, tiendas, dojo, estanque, expediciones y punto inicial.
- `Exportado/town-square-terrain.ts`: mismo terreno para la lógica del servidor de Mondria.

## Cómo editarlo

1. Descarga y **extrae el ZIP completo**.
2. Abre `Tiled/PokemonSquare.tmj` en [Tiled Map Editor](https://www.mapeditor.org/).
3. En `Suelo`, selecciona tiles de la paleta para repintar el pueblo. Usa `Detalles` y `Primer plano` para colocar detalles encima del suelo.
4. En `Colisiones`, desplaza, borra o crea rectángulos para definir zonas bloqueadas. Utiliza coordenadas y dimensiones **múltiplo de 8**, sin rotación.
5. En `Entradas`, mueve los nueve puntos conservando exactamente sus nombres (`inicio`, `base`, `mailbox`, `kecleon-shop`, `kecleon-wares`, `pelipper`, `dojo`, `pond`, `expeditions`). Sitúalos en celdas transitables y conectadas desde `inicio`.
6. Guarda el archivo `.tmj` (formato **Tiled JSON**, sin compresión de datos de capas).

## Regenerar los recursos de Mondria

Dentro de la raíz del repositorio `mondria-chronicles`, con Node.js:

```bash
node tools/mystery-dungeon/pokemon-square-tiled.mjs exportar \
  ruta/al/Tiled/PokemonSquare.tmj \
  ruta/a/salida
```

El comando comprueba los IDs de las capas, las colisiones, las entradas y la conexión entre los caminos; exporta los cuatro archivos de `Exportado`. Cambios de tiles en `Suelo`, `Detalles` o `Primer plano` se reflejan en el PNG nuevo.

Si trabajas **solo con el ZIP**, sin descargar el repositorio, también incluí los scripts en `Herramientas/`:

```bash
node Herramientas/pokemon-square-tiled.mjs exportar \
  Tiled/PokemonSquare.tmj \
  Exportado
```

Para reconstruir el proyecto desde **tu imagen original** (no desde una partida o ROM):

```bash
node tools/mystery-dungeon/pokemon-square-tiled.mjs importar \
  ruta/a/imagen-original.png \
  ruta/a/una-carpeta-vacia
```

El importador no sobrescribe un mapa `.tmj` existente. Para validar los conversores:

```bash
node --test tools/mystery-dungeon/test-pokemon-square-tiled.mjs
```

## Sobre las colisiones y la integración

El mapa visual conserva **pixel a pixel** el pueblo de la referencia normalizada. La máscara de colisiones deriva de colores y geometría visibles de la imagen, por lo que es **una estimación, no el mapa de colisiones del ROM**. Se ajustaron las entradas a caminos transitables. Algunas zonas pueden necesitar correcciones en Tiled antes de usarse como un pueblo totalmente explorable.

El juego de Mondria **aún usa la hoja original** y sus archivos `*-sheet.json`. Estos cuatro archivos `Exportado` quedan listos para integrarse, pero no basta reemplazar únicamente `square-sheet.png`, pues el cliente actual recorta la hoja de referencia. Al conectar la exportación hay que cambiar **juntos** el render del cliente, la máscara y entradas del cliente, y `town-square-terrain.ts` del servidor para evitar discrepancias.

La ilustración y los personajes originales son material de Pokémon Mystery Dungeon. Esta conversión no incluye el código ni los datos internos del ROM, animaciones nativas, audio o eventos originales.
