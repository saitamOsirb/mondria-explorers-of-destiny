# Terreno original de Pokémon Mundo Misterioso: Equipo de Rescate Rojo

Mondria incluye escenarios jugables del modo Mystery Dungeon, pero **el repositorio
no distribuye gráficos ni ROM de Pokémon**. El importador usa la copia `.gba` o
`.zip` que ya posee la persona que juega y convierte las texturas de terreno a
hojas DTEF de 24 px compatibles con el cliente. Los sprites Pokémon siguen
siendo los de Mondria; no se reemplazan.

## Instalar desde Windows (PowerShell)

Desde la raíz de `mondria-chronicles`:

```powershell
node tools/mystery-dungeon/import-red-rescue-gba.mjs --rom "C:\ruta\a\Pokemon Mystery Dungeon - Red Rescue Team (Europe).zip"
```

También acepta directamente el archivo `.gba`. Para regenerar una instalación
existente, añadir `--replace`. No es necesario ejecutar `pnpm build` para la
conversión. Recargar Mondria con el cliente sirviendo `client/public`.

## Resultado

- 19 escenarios, 187 pisos con selección de terreno por piso.
- 24 identificadores de tilesets; cada uno incluye `tileset_0.png`,
  `tileset_1.png`, `tileset_2.png` de 432 × 192 píxeles.
- `client/public/dungeon/gba/local-tilesets/manifest.json` selecciona la hoja
  correcta por escenario y piso, incluso en cambios de bioma y pisos de jefe.
- Los gráficos `.png` y el manifiesto son **locales y están excluidos de Git**.
- Si aún no hay importación, Mondria conserva el terreno original *creado para
  Mondria* como alternativa, sin bloquear el juego.

Los escenarios normales se reconstruyen a partir de `bNNfon`, `bNNpal`,
`bNNcel` y `bNNcex`; los pisos especiales usan `bNNemap0` y sus metatiles
originales. El formato de las salas especiales es fijo (24 × 24), por lo que
su adaptación a la tabla de adyacencias DTEF es una aproximación visual,
**no una reconstrucción exacta de la disposición del mapa del jefe**. Los
mapas jugables y el motor de combates de Mondria siguen siendo su propia
implementación y no un emulador del cartucho.

Compatible con los códigos `B24P` (Europa) y `B24E` (Estados Unidos) cuando
incluyen el archivo gráfico requerido; el importador busca las entradas por
punteros internos, sin usar offsets fijos de región.

El archivo de origen y los recursos extraídos **nunca** se suben a GitHub ni
se incluyen en commits. El algoritmo de extracción se apoya en el trabajo de
[pret/pmd-red](https://github.com/pret/pmd-red) sobre los formatos del juego.

## Comprobación rápida

```powershell
node --test tools/mystery-dungeon/import-red-rescue-gba.test.mjs
```
