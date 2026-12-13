# Animaciones de Pokémon para Mystery Dungeon (NDS)

La ruta única de **animaciones locales** es `client/public/dungeon/actors/<ID de cuatro dígitos>/`.
La ruta del terreno DTEF sigue siendo `client/public/dungeon/atlas/`. No mezclarlas.

## Cómo preparar las animaciones desde tu copia de Exploradores del Cielo

1. Abre tu ROM personal de **Pokémon Mystery Dungeon: Exploradores del Cielo (NDS)** en SkyTemple.
2. En el apartado de Pokémon, selecciona el monstruo que quieres utilizar en Mondria.
3. Exporta los **monster sprites como ZIP de formato SpriteBot/SkyTemple**. Debe incluir `AnimData.xml` y hojas PNG con nombres como `Idle-Anim.png`, `Walk-Anim.png`, `Attack-Anim.png`.
4. Desde la raíz de `mondria-chronicles`, ejecuta en PowerShell:

```powershell
py -3.13 tools/mystery-dungeon/install_actor_sprites.py --zip "C:\ruta\local\Pikachu.zip" --species 25
```

El instalador lee las duraciones originales del XML (en ticks de 1/60 s), conserva las animaciones exportadas y genera el manifiesto en `client/public/dungeon/actors/0025/manifest.json`. Los PNG de animación quedan en esa misma carpeta; no se crean rutas alternativas.

**No subas** ni el ZIP, ni la ROM, ni los PNG/manifiestos extraídos a Git. La carpeta de especies está ignorada por Git. Este procedimiento funciona en tu instalación local. En un despliegue público sin esos recursos el cliente utiliza los iconos ya disponibles en Mondria como respaldo.

El motor muestra `Idle`, `Walk`, `Attack`, `Hurt` y `Eat` cuando el ZIP las incorpora (usa `Idle` o `Walk` como respaldo si falta alguna). Las hojas de una fila también son compatibles; las de ocho filas usan el orden de direcciones SpriteBot. El primer número del comando corresponde al ID usado por los sprites Pokémon de Mondria, no necesariamente al índice interno del ROM.

Este importador solo procesa **animaciones de criaturas**; los efectos de ataque, las escenas, la historia y la progresión original de NDS necesitan migraciones adicionales. La prueba sigue sin transferir objetos, PP ni niveles al mundo persistente de Mondria.
