# Plaza Pokémon — paquete local para el cliente de Mondria

## Mapa suministrado por el usuario (preferido)

El mapa actualizado procede de una hoja de sprites de **Pokémon Square** que
el usuario compartió el 19-11-2026. La imagen tiene **1064 × 1007 px** e
incluye, fuera del escenario, rótulos y fotogramas de flores/agua. El cliente
recorta en memoria exclusivamente el rectángulo `(45, 24, 958, 719)` y lo
presenta como mapa de **960 × 720 px**. La imagen original permanece intacta
para que sus animaciones se puedan estudiar y separar después.

Recursos para esta variante, instalados en la misma carpeta indicada abajo:

```text
  square-sheet.png
  collision-mask-sheet.json
  entrances-sheet.json
```

La nueva máscara de **120 × 90 tiles es una estimación conservadora hecha desde
los colores del mapa**, un paso adicional para el puente de madera y zonas
cerradas alrededor de fachadas y techos. **No**
son las colisiones oficiales extraídas de la ROM. Los ocho puntos interactivos
son enlaces provisionales a servicios de Mondria, no warps originales.
Se verificó que todas las entradas tienen acceso desde el punto de aparición.

El **pueblo multijugador** usa ahora el mismo plano de 120 × 90: el servidor
determina los pasos permitidos a partir de
`server/src/modes/mystery-dungeon/town-square-terrain.ts` (generado con este
importador), y el cliente dibuja la imagen recortada por encima, animando los
Pokémon y conservando el chat de cercanía. Los archivos JSON sirven al modo
de visualización opcional y al editor; el servidor es la autoridad de movimiento
para la plaza compartida. La plantilla previa de **36 × 22** del editor Tiled
es un diseño original separado y no debe usarse como máscara de esta hoja.

Si los tres recursos nuevos están disponibles y son válidos, tienen prioridad.
Si faltan, el cliente intenta usar el paquete BMA anterior descrito a continuación;
si tampoco existe, mantiene la vista ilustrada. Así evitamos mezclar el mapa
de la hoja con la máscara anterior, que corresponde a otra disposición.

El crédito del autor de la extracción de la hoja está dentro de la imagen;
se conserva en el recurso original y en la documentación, aunque el juego solo
dibuja el área del escenario. Las animaciones de agua y flores aún no se han
incorporado al motor.

## Paquete BMA anterior (compatibilidad)

El ZIP privado conserva exactamente esta estructura:

```text
client/mondria-explorers-of-destiny/public/ui/mystery-dungeon/official-square/
  square.png
  collision-mask.json
  entrances.json
```

Descomprime esos tres archivos en la misma ruta del cliente. La carga es opcional:
cuando falta un archivo, está incompleto o su tamaño no coincide, se conserva la
ilustración anterior de Pueblo de Rescate y su navegación existente.

Con el paquete completo, el cliente emplea el mapa de **1152 × 888 píxeles** y
la máscara oficial de **144 × 111 tiles** para caminar con el Pokémon principal.
Haz clic dentro del mapa para usar **flechas o WASD**; también hay botones táctiles.
La tecla E/Intro, o el botón **Entrar** que aparece al acercarte, abre los servicios de Mondria definidos en `entrances.json` y
la salida sur conduce al **lobby de expediciones ya existente**.
La posición se conserva temporalmente por Pokémon principal en esta sesión.

**Procedencia del prototipo privado:** el PNG fue renderizado a partir del BPL
y BMA de la ROM europea aportada por el usuario y de un BPC descomprimido de
referencia de la edición estadounidense. La estructura visual es la del juego
GBA; no se declara equivalencia binaria total con las baldosas europeas. El
BPC europeo continúa requiriendo su descompresor específico.

**Límites:** las posiciones de interacción son puntos provisionales de Mondria
medidos sobre el mapa visual; todavía no se extrajeron los warps y posiciones
oficiales de los scripts. El paquete no incluye NPC, interiores, cinemáticas,
animaciones, guiones ni sonido originales. Tampoco constituye una copia
jugable de *Red Rescue Team*.

Los gráficos del juego pertenecen a sus respectivos titulares. Usa los recursos
solo en el ámbito para el que tengas autorización; este ZIP no se incorpora ni
se distribuye automáticamente desde el repositorio público.
