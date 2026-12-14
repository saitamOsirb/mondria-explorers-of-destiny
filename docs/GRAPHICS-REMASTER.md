# Remasterización gráfica — punto de reanudación

**Producto:** Mondria: Explorers of Destiny (repositorio independiente).  
**Fecha de corte:** 2026-12-14.  
**Base inspeccionada:** `18a4414ca96fa37b4019db9742dbc6e9d93052ab` (main).  
**Estado:** implementación inicial publicada; estabilización y aceleración de filtros pendientes. Trabajo en pausa voluntaria, no cancelado.

## Objetivo y restricciones

Ofrecer calidad gráfica opcional para la presentación web sin modificar la fidelidad de Pokémon Mystery Dungeon: Red Rescue Team (GBA). Conservar hojas originales, tamaños lógicos, anclajes, tiempos, paletas originales cuando se seleccione Original y reglas jugables. Mantener Original como valor por defecto. No introducir dependencias del servidor para el escalado, no versionar ROM ni extracciones privadas, no alterar partidas ni mezclar este producto con Chronicles. Seguir AGENTS.md y, si se toca lógica/cinemática original, el proceso de paridad de PARITY.md. Las optimizaciones deben ser medibles y reversibles.

## Inventario publicado

| Filtro | Factor solicitado | Implementación |
|---|---:|---|
| Original | 1 | Píxel nativo |
| Smooth | 1 | Interpolación de presentación |
| Scale2x / Scale3x / Scale4x | 2 / 3 / 4 | Algoritmos CPU; 4x aplica 2x dos veces |
| Mondria Edge 2x / 3x | 2 / 3 | Interpolación propia de bordes; no es HQx ni xBRZ |
| xBR2x / xBR3x / xBR4x | 2 / 3 / 4 | xBRjs, MIT; conservar licencia y atribución |
| HQ2x / HQ3x / HQ4x | 2 / 3 / 4 | Port gamestdio/hqx, LGPL-2.1-o-posterior; conservar fuente reemplazable y avisos |

**Total: 13 opciones.** No confundir disponibilidad de código con certificación visual. xBRZ 2x–6x no está integrado; es opcional y queda diferido por licencia y prioridad de estabilidad.

### Arquitectura actual

- `client/public/dungeon/awakening/sprite-remaster.mjs`: selección de filtro, escalado RGBA, caché por recorte de atlas, límites de resolución (2048 por dimensión y 4 194 304 píxeles), fallback de factor, protección de bordes de terreno, mapas en bloques de 64 píxeles con solapamiento de 2.
- Caché de actores 24 MiB, mundo 8 MiB; mapas 24 MiB por procesador como valor predeterminado. Son presupuestos de buffers, no límites de RAM total. Revisar contabilidad y ciclo de vida al reanudar.
- `remaster-worker.mjs`: CPU fuera del hilo principal. Mapas: un bloque activo por procesador. Sprites de filtros costosos: cola de hasta 48 trabajos, deduplicación, reserva de memoria, descarte de generaciones obsoletas. Timeout 10 s, fallback CPU. Retratos mantienen ruta síncrona.
- `scene-renderer.mjs` (awakening y dungeon-runtime): renderizado por backend WebGPU/WebGL/Canvas según disponibilidad; retiro de texturas inactivas (180 fotogramas y objetivo de 64 MiB). **Renderizar con WebGPU no equivale a ejecutar el algoritmo de escalado en un compute shader.**
- `client/game/src/graphics-remaster.ts`: puente del cliente TypeScript y revisiones de recursos; `explorers-settings.ts` y ventana de configuración gestionan preferencias; almacenamiento `mondria.explorers.settings.v1`.
- `pmd-portrait.mjs`: retratos compartidos; no escalar la hoja de animación completa.
- `graphics-performance.mjs`: monitor F8 (o `?perf=1`) en introducción y runtime de expediciones. Historial 240 intervalos rAF, actualización 500 ms, FPS estimados, media, p95/p99, fotogramas lentos, cachés y cola. GPU reporta bytes estimados de texturas, no VRAM real.
- `adaptive-graphics.mjs`: modo optativo de expediciones compatibles con Tiny Woods; independiente de la preferencia manual, desactivado por defecto. Niveles Original → Scale2x → HQ2x → xBR3x → xBR4x; objetivo 60 FPS, evaluación 2 s, enfriamiento 8 s, degradación tras muestras sostenidas y recuperación conservadora sin cola. No promete 60 FPS.
- `client/public/dungeon-runtime/graphics-lab.html`: comparación de dos filtros, muestra sintética o imagen local hasta 256×256, ES/EN/PT-BR, calentamiento y siete mediciones por filtro, p50/p95 y bytes RGBA. No mide FPS en juego ni VRAM. Acceso desde Settings.

## Historial de hitos

| Commit | Entrega |
|---|---|
| e0f7e369 | Scale2x/4x y caché de fotogramas |
| b4104336 | Puente TypeScript y escenarios de campaña |
| 9fe99a39 | Scale3x y retratos |
| 1d44ff95 | Mondria Edge y terreno |
| 5dca2457 / 60f4c6e6 | Mapas estáticos, procesamiento incremental |
| f28983eb | Retiro de texturas GPU |
| 65181773 | xBR |
| b1be80d8 | HQx |
| 9dbe9262 | Worker de mapas |
| 54644b43 | Worker de sprites |
| cd352170 | Laboratorio gráfico |
| 57ecb92f | Monitor de rendimiento |
| ea1ad1bd | Calidad adaptativa |

## Backlog de reanudación (orden obligatorio)

### P0 — Estabilizar y validar antes de sumar filtros

- [ ] Actualizar con `npm run update:git`; revisar cambios posteriores en main, no revertir trabajo ajeno.
- [ ] Ejecutar pruebas Node indicadas abajo y compilación completa del cliente. Comprobar carga de módulos públicos, manifiesto, CSP de Workers y rutas en servidor Go real.
- [ ] Probar introducción, diálogos/retratos, ciudad/refugio, cinemáticas, Tiny Woods y Thunderwave Cave en la campaña real; comparar con filtro Original y recursos GBA locales.
- [ ] Verificar los 13 filtros, transparencia, bordes de tiles, frames de caminar/atacar, ausencia de vibración, alineación, zoom y pantalla completa. No aceptar halos, recortes, sangrado entre frames ni cambios de geometría.
- [ ] Auditar rutas de sprites estáticos y asíncronos: actualización tras resultado, cambios rápidos de filtro, invalidación, recursos desaparecidos, restauración del original, colas llenas, timeout, errores y destrucción de Worker. Comprobar que trabajos obsoletos no reingresen a caché.
- [ ] Auditar mapas animados, cancelación de bloques, solapamiento y ausencia de parpadeo durante preparación. Confirmar memoria estable tras recorrer varias escenas, cambiar filtros y volver a menú.
- [ ] Validar calidad adaptativa (desactivada por defecto, pausa, retorno de pestaña, selección manual, cachés); revisar monitores de 30/60/120 Hz y cargas sostenidas. Ajustar umbrales solo con datos.
- [ ] Medir FPS/frametime y memoria en navegadores de escritorio y móvil, WebGPU disponible/ausente, fallback WebGL2 y Canvas2D. Registrar dispositivo, navegador, backend, escena, zoom, filtro efectivo, duración, p50/p95/p99 y errores. No presentar estimaciones RGBA como VRAM real.

### P1 — WebGPU Compute (no implementado)

- [ ] Crear módulo de cómputo WGSL, inicialmente Scale2x y Scale3x, Scale4x mediante dos pases; compartir contrato RGBA y validar dimensiones, bordes y límites de buffers.
- [ ] Comparar salida GPU bit a bit con referencia CPU en fixtures deterministas (1×1, dimensiones impares, colores planos, diagonales, transparencia y borde de terreno). Preservar fallback sin cambios de apariencia.
- [ ] Diseñar detección de capacidades, inicialización perezosa, pérdida de dispositivo, errores de compilación/validación, limpieza de buffers y límites de trabajos en vuelo. Ruta alternativa Worker CPU y finalmente CPU síncrona.
- [ ] Medir coste total de subida, despacho, lectura y creación de texturas; no asumir que GPU es más rápida para sprites pequeños. Preferir CPU para trabajos pequeños si los datos lo justifican. No incorporar readbacks por frame; evaluar integración de texturas en el renderizador para evitar copias.
- [ ] Integrar primero con procesamiento acotado y caché; mantenerlo experimental/optativo hasta certificar equivalencia y rendimiento. Extender a Mondria Edge solo después; HQx/xBR requieren evaluación adicional, no prometer shader equivalente sin pruebas.
- [ ] Actualizar laboratorio, diagnósticos, tests, manifiestos afectados y changelog; publicar en main sin force push.

### P2 — xBRZ (opcional, diferido)

- [ ] Revisar implementación y licencia original GPLv3, compatibilidad con distribución del cliente y posibles obligaciones de código fuente. La existencia de un port con un aviso MIT no resuelve por sí sola la licencia del algoritmo derivado.
- [ ] No copiar ni integrar hasta resolver condiciones de distribución. Si se aprueba, implementar factores 2–6 con fixtures de referencia, alfa, dimensiones y presupuestos revisados. No etiquetar Mondria Edge o xBR como xBRZ.
- [ ] No bloquear el cierre de los filtros existentes por esta mejora opcional.

## Comandos de verificación (PowerShell desde raíz)

```powershell
npm run update:git
node --test client/test/sprite-remaster.test.mjs client/test/graphics-performance.test.mjs client/test/adaptive-graphics.test.mjs
pnpm --dir client build
npm start
```

Usar el pnpm 10 instalado por el lanzador si no está en PATH (ver README.md). Abrir el cliente en `http://127.0.0.1:4001/`, activar F8 durante introducción/expedición y acceder al laboratorio en `/dungeon-runtime/graphics-lab.html`. Conservar archivos .env, ROM, recursos ignorados y partidas. No usar reset destructivo. El actualizador propio es autoritativo.

## Evidencia y criterios de cierre

En sesiones anteriores se ejecutaron pruebas de algoritmos (11 casos), estadísticas (2) y política adaptativa (4) en un entorno JavaScript aislado; no equivalen a una ejecución actual de Node ni a pruebas de navegador. La prueba de transporte Worker fue añadida, pero su ejecución no quedó confirmada. Los commits fueron publicados. No hay benchmark real certificado, build integral confirmado ni equivalencia GPU comprobada. Esta documentación no ejecuta esas verificaciones.

Cerrar P0 únicamente con build y pruebas verdes, evidencia visual de campaña real, ausencia de regresiones y resultados de rendimiento registrados. Cerrar P1 únicamente con equivalencia CPU/GPU, fallback comprobado y beneficio medido. P2 puede quedar explícitamente diferido. No asignar un porcentaje de avance sin inventario y criterios verificables.

**Para retomar:** leer este archivo y AGENTS.md, verificar main y comenzar por P0. Trabajar en bloques grandes, sin pedir confirmaciones repetidas; actualizar este documento y CHANGELOG.md con resultados comprobados y bloqueos.
