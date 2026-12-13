# Editar la Plaza de la Fuente en Tiled

La plantilla reproduce la cuadrícula de 36 × 22 casillas de la plaza de Mondria, con sus zonas bloqueadas, punto de inicio y seis destinos. Las tres capas de arte empiezan vacías para que puedas diseñar la plaza con tu propio atlas.

## Crear el mapa editable

Desde la raíz del repositorio, con Node.js y un tileset PNG que puedas reutilizar:

```powershell
node tools/mystery-dungeon/town-tiled.mjs crear "C:/Arte/tileset.png" "C:/Mapas/plaza.tmj" 16
```

El PNG debe estar organizado en una cuadrícula compacta, sin espacios ni márgenes entre tiles. Puedes indicar 8, 16, 24 o 32 píxeles. El comando copia el atlas al lado del archivo `plaza.tmj` y evita sobrescribir una plantilla existente.

## Editar y exportar

1. Abre `plaza.tmj` en Tiled. Pinta el suelo, los detalles y los elementos que deben aparecer delante del personaje en las tres capas de tiles.
2. Ajusta los rectángulos de `Colisiones` y los puntos de `Entradas`. Activa el ajuste a la cuadrícula. Conserva los nombres `inicio`, `base`, `shops`, `post`, `mailbox`, `dojo` y `expeditions`.
3. Guarda el `.tmj` con datos de capas en formato JSON sin compresión. Conserva el tileset embebido y su PNG en la misma carpeta.

```powershell
node tools/mystery-dungeon/town-tiled.mjs exportar "C:/Mapas/plaza.tmj" "C:/Mapas/plaza-pack"
```

La exportación produce `town-pack.json` y `tileset.png`. El JSON lleva las tres capas visuales, la máscara de colisiones, el punto de aparición y las entradas. La exportación comprueba que todos los destinos sean accesibles a pie desde el inicio. Puedes volver a exportar al mismo directorio después de editar el mapa. La carga del paquete en el juego es una integración posterior.

[Documentación del formato JSON de Tiled](https://doc.mapeditor.org/en/stable/reference/json-map-format/)
