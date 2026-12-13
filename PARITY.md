# Paridad jugable — Red Rescue Team

## Agente responsable

Aplicar [explorers-gba-parity](.agents/skills/explorers-gba-parity/SKILL.md) para cada bloque de desarrollo. Registrar estados investigado, extraído, implementado, integrado, probado y verificado contra ROM; ninguno sustituye al siguiente.

## Alcance

Desde el despertar del protagonista en el bosque (después del test de personalidad) hasta el final de la historia y postgame, el comportamiento de campaña debe coincidir con la ROM GBA de referencia del propietario. No se exige copiar autenticación, marca o interfaz de acceso. Las adaptaciones web de resolución y mandos deben preservar el comportamiento del juego; las extensiones multijugador se mantienen separadas.

Referencia local: D:\pmd.gba. No publicar el cartucho ni nuevos recursos extraídos sin autorización.

## Estado inicial (auditoría estática, no certificación visual)

| Secuencia | Ruta productiva | Divergencia o evidencia pendiente |
| --- | --- | --- |
| Despertar y conversación inicial | client/public/dungeon/awakening/index.html, quiz.json, model.mjs; cuenta abre el iframe | Coreografía y duración no certificadas; comprobar animaciones, cámara, retratos y texto de cada idioma contra ROM. |
| Llegada de Butterfree y entrada a Bosque Menudo | mismo iframe; account-campaigns.ts recibe intro-complete y crea campaña | Trayectoria parcial; verificar eventos, transiciones, puntos de entrada y scripts concurrentes. |
| Bosque Menudo | server/src/expedition/engine.go y rules.js; client/public/dungeon/awakening/tiny-woods.html | Runtime híbrido; comparar generación, turnos, IA, ataques, objetos, visión, EXP y rescate. Catálogo de especies opcional, otros catálogos no certificados como consumidores. |
| Reunión de Caterpie | server/src/campaign/story.go; client/game/src/lobby/account-rescue-story-view.ts, account-ground-story.ts, account-story-audio.ts | Tres pasos de celebración frente a reconstrucción offline con 19 mensajes por variante; no existe conexión productiva con el plan original. |
| Base y capítulos siguientes | server/src/campaign y client/game/src/lobby | Progresión simplificada, escenas y diálogos manuales; auditar cronológicamente. |

## Condiciones de aceptación

Una escena se marca verificada solo con evidencia de ROM y de ejecución desde Nueva Partida en el cliente servido por Go: mapa, script, actores y posiciones, movimiento y animación, expresiones, cámara, efectos, música/SFX, transición, reanudación persistida, pruebas productivas y comparación visual. Para expediciones añadir reglas de combate, IA, turnos y economía.

Cada cambio debe declarar qué archivo productivo consume el dato y cómo llega a una partida nueva o existente. Una prueba histórica o un preview aislado no certifican la campaña. No reiniciar datos ni modificar guardados sin política de compatibilidad. No avanzar sobre la siguiente escena dando por terminada la anterior sin evidencia. Los informes de herramientas pueden identificar candidatos, no certifican por sí solos fidelidad.

## Configuración

El servidor admite MONDRIA_PMD_SPECIES_JSON, MONDRIA_PMD_MOVES_JSON, MONDRIA_PMD_MOVEMENT_JSON, MONDRIA_PMD_COMBAT_TYPES_JSON y MONDRIA_PMD_COMBAT_WEIGHTS_JSON en server/.env. El arranque comprueba existencia de los archivos y registra su presencia. La lectura confirmada de especies en rules.js sigue siendo un piloto; el resto de claves son configuración disponible, no una declaración de integración. No se habilitan catálogos automáticamente. La migración de guardados y la comprobación de hashes permanecen sujetas a los contratos del motor.

## Siguiente corte vertical

Despertar → conversación → aparición de Butterfree → entrada a Bosque Menudo, con pruebas del cliente real y comparación del cartucho. Después validar la mazmorra y la reunión. Mantener cada bloque integrado en producción, no desarrollar una segunda historia en herramientas.
