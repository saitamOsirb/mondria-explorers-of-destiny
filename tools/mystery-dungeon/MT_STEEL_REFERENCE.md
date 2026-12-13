# Monte Acero — referencias y estado de validación

## Evidencia de ejecución local

Commit probado: c3a6001170d2459d6802373409c2b0b3ed19fa9e.
- 158 pruebas de herramientas aprobadas, cero fallos y cero omitidas; ROM B24P presente.
- go test ./... aprobó los siete paquetes con pruebas.
- Instalación de Monte Acero interrumpida al buscar Sprite/0050 de Diglett.
- Compilación cliente no ejecutada por shim de pnpm/Corepack inválido.
- No se certifica la experiencia jugable a partir de estos resultados.

## Referencias públicas para comparación

- Longplay GBA en español, sin comentarios: https://www.youtube.com/watch?v=SWwpbkbD-wQ
  - 00:09:32 Mina Onda Trueno.
  - 00:22:23 misión intermedia.
  - 00:37:14 Monte Acero.
  - 00:55:35 inicio de la secuencia de Jumpluff.
- Recorrido centrado en Monte Acero (Red Rescue Team): https://www.youtube.com/watch?v=14kFPOb1biU
- Guía complementaria: https://www.centropkmn.com/mundo-misterioso-equipo-de-rescate-rojo-y-azul/guia-paso-a-paso/la-tercera-mision/

Los tiempos son capítulos publicados por el autor; no son mediciones de cuadros
ni una inspección audiovisual realizada por este agente. Los videos son
referencias complementarias; la ROM B24P y la decompilación fijada siguen
siendo las autoridades de reglas y datos.

## Brechas confirmadas

Hay al menos una misión intermedia antes del sueño y la petición de Dugtrio.
No es correcto considerar la admisión directa desde Onda Trueno una transición
fiel. Falta implementar y verificar ese recorrido, los enemigos por piso,
objetos, el jefe, el rescate con Magnemite y el regreso. El nuevo recurso local
de sprites permite intentar extracción Walk directamente de la ROM cuando
falta PMDO; Idle es una pose estática derivada, no animación certificada.

## Segunda ejecución local
- Extracción de Walk GBA completada para Dex 50, 74, 304, 95, 337 y 227.
- Reparador de mapas y metadatos completado.
- pnpm aislado 10.34.10 y Vite 6.4.6: build exitoso (72 módulos).
- Audio 120 reportado como ausente. Causa comprobada en código: los dos índices
  filtraban por una lista que omitía el ID 120, aunque el reparador lo pedía.
  Se corrige el catálogo y se permite indexar exactamente los IDs solicitados.
  La presencia del WAV original en el equipo todavía debe confirmarse.

## Tercera ejecución local: diagnóstico de pista 120
Cuatro pruebas del índice pasaron, pero la quinta detectó que indexWebmAudio
seguía usando SCENE_AUDIO_IDS en vez del parámetro ids. Se corrige esa
condición y se añade búsqueda acotada de dos niveles en las carpetas de
audio conocidas, con diagnóstico de rutas y de IDs encontrados. Se aceptan
nombres numéricos exactos también en WebM (120.webm, 120 - 0120.webm).
No se interpreta un título ni se asume que existe la fuente original.
Si la pista falta, puede extraerse de la ROM local con agbplay
(https://github.com/ipatix/agbplay/releases): abrir B24P, seleccionar
song 120, exportar WAV, guardar como 120.wav en la carpeta de audio local.
El proyecto no descarga música ni instala sustitutos.

## Publicación selectiva del audio

La cuarta ejecución local confirma 6/6 pruebas de índice y pista 120 ya instalada. Desde la raíz: `npm run gba:mt-steel:publish-audio` valida el WebM local con ffprobe y SHA-256; `npm run gba:mt-steel:publish-audio -- --publish` publica únicamente audio/120.webm, quiz.json y manifest.json en main, si el propietario tiene autorización para distribuir la grabación. Se usa un worktree temporal de origin/main; no se modifica el checkout local ni se incluyen originales WAV/GBA. El perfil de conversión existente es Opus estéreo 128 kbps (rango 96–128 kbps del estándar de assets). Un push concurrente se rechaza sin fuerza. Si el push falla se conserva el worktree aislado. La publicación no sincroniza los cambios locales de quiz/manifest; no sobrescribir los recursos privados para resolver un pull.
