# Ciudad base multijugador de Mondria — Tiled

El archivo `shared-plaza.tmj` es la representación **editable** del mapa
120×90 que ya utiliza la presencia online de Mondria Dungeon. No es una ROM,
no introduce otra sala de juego y no modifica la imagen original aportada
por el usuario. Se abre directamente con [Tiled](https://www.mapeditor.org/).

## Capas

1. **Escenario actual:** imagen de referencia
   `client/mondria-explorers-of-destiny/public/ui/mystery-dungeon/official-square/square-sheet.png`.
   El desplazamiento (-45, -24) alinea la hoja con el escenario visible.
   El cliente aplica un recorte y una escala final de dos píxeles, por lo que
   puede existir una leve diferencia visual al extremo del editor.
2. **Colisiones del servidor:** rectángulos sobre todas las celdas bloqueadas,
   combinados verticalmente para facilitar su edición. No se inventan zonas
   transitables nuevas.
3. **Accesos:** base, mercado, buzón, correos, dojo y lobby de expediciones.
4. **Aparición:** posición actual de entrada al pueblo.
5. **Eventos de NPC:** Kecleon, Pelipper, Kangaskhan, Wigglytuff, Gulpin y
   Persian, con propiedades `evento` y `destino`. Son anclajes de servicio
   para el editor; las posiciones móviles y la interacción se calculan en el
   servidor. El cliente consulta el evento cercano mediante **E**.

El generador verifica que el acceso inicial y las seis entradas estén en
casillas transitables y que la malla tenga exactamente 120×90 celdas de 8 px.

## Regenerar y comprobar

Desde la raíz del repositorio:

```bash
node tools/mystery-dungeon/shared-plaza-to-tiled.mjs --check
node --test tools/mystery-dungeon/shared-plaza-to-tiled.test.mjs
```

Cuando cambia la máscara **autoritativa** del servidor:

```bash
node tools/mystery-dungeon/shared-plaza-to-tiled.mjs --write
```

**Importante:** editar el `.tmj` por sí solo aún NO altera las colisiones,
el rango de interacción, los NPC ni los servicios del cliente. El flujo
actual va del terreno autoritativo hacia Tiled; falta un importador con
validación y un despliegue atómico de mapa, colisiones y eventos. Hasta
entonces, no se deben publicar ediciones como si fueran zonas jugables.

## PMDCollab como material de referencia

- [SpriteCollab](https://github.com/PMDCollab/SpriteCollab) proporciona
  sprites y retratos comunitarios para personajes. Su licencia indica
  **CC BY-NC 4.0** y exige atribución; no garantiza derechos sobre arte oficial
  ajeno a los colaboradores.
- [RawAsset](https://github.com/PMDCollab/RawAsset) contiene
  `Tile/8x8/TownBase.png`, tiles de 24×24 y objetos como viviendas, árboles,
  carteles y mobiliario, pero no es una ciudad online completa ni acredita
  por sí solo permiso para redistribuir cada recurso.
- [PMDO Ground Maps](https://wiki.pmdo.pmdcollab.org/Ground_Map) sirve de
  referencia de flujo de trabajo para mapas fijos y NPC, no como dependencia
  del motor de Mondria.

Por ahora no se incorporan imágenes, mapas ni datos de PMDCollab a Git.
La ciudad online reutiliza los sprites ya disponibles en Mondria y conserva
los seis ciudadanos ambientales diferenciados de los jugadores reales.
