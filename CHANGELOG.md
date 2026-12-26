## 2026-12-25 — Barrera genérica de reacciones

- Se añade `createReactionGate` para coordinar el inicio y la finalización independiente del efecto visual y el audio. Evita confirmaciones duplicadas y acepta cancelación al abandonar una escena. Tres pruebas Node aprobadas. Infraestructura independiente: todavía no se conecta a una escena ni se cambia su contenido, recursos o guardados.

## 2026-12-22 — KO directo y Robustez

- KO directo y Robustez: Fisura, Perforador, Guillotina y Frío Polar usan daño centinela 9999 tras superar las comprobaciones de precisión; Robustez bloquea el centinela, sin impedir Canto Mortal. Se comprueba inmunidad de tipo y Levitación para Fisura. Integración Goja del helper nativo `BlocksDirectKO` de Go. Pendiente certificar metadatos, alcance, probabilidades precisas por movimiento, protección de jefe y casos especiales mediante ROM B24P, y ejecutar suite Go local.

## 2026-12-19 — Pararrayos

- Pararrayos: redirección de técnicas eléctricas hacia un portador enemigo vivo presente en los objetivos disponibles del ejecutor; seis IDs originales. Selección provisional del último portador disponible y aproximación de invulnerabilidad por carga. Fuente pret/pmd-red@69fd3c11 dungeon_move.c, dungeon_engine.c y monster_data.json. Pendientes registro global de piso, prioridad exacta, invulnerabilidad específica, rutas especiales, pruebas Go/ROM. Sintaxis JS comprobada.

## 2026-12-18 — Mudar

- Mudar: probabilidad original del 50% en efectos de turno, cura sueño, confusión, retroceso, enamoramiento, parálisis y estados residuales antes del daño periódico en líder, compañero, reservas y enemigos. Fuente pret/pmd-red@69fd3c11 dungeon_turn_effects.c, dungeon_config.c y monster_data.json. Cobertura parcial: faltan estados enlazados/congelación y cotejo de orden de turno, supresión y pruebas Go/ROM. Sintaxis JS comprobada.

## 2026-12-18 — Presión

- Presión: coste adicional único de 1 PP para técnicas ordinarias dirigidas a un enemigo con Presión, sin PP negativo ni acumulación por objetivos. Fuente pret/pmd-red@69fd3c11 dungeon_move.c (MOVE_FLAG2_x10) y monster_data.json. Aplicación provisional sobre objetivos planificados; pendientes técnicas de carga, Naturaleza/rutas especiales, cotejo de momento exacto del consumo y pruebas Go/ROM. Sintaxis JS comprobada.

## 2026-12-18 — Madrugar

- Madrugar: duración de sueño finito reducida a la mitad (truncada, mínimo 1), sueño indefinido 127 intacto. IDs originales y conexión a redInflictStatus, incluyendo sueño de técnicas y Efecto Espora. Fuente pret/pmd-red@69fd3c11 move_orb_effects_1.c sub_8075BF4 y monster_data.json. Pendientes otras fuentes de sueño, supresión de habilidades y pruebas Go/ROM; sintaxis JS comprobada.

## 2026-12-18 — Sombra Trampa

- Sombra Trampa: reacción de contacto del 12% para los IDs PMD 227 y 388, sin restricción de tipo ni Levitación, integrada en técnicas y ataques básicos por la ruta de inmovilización existente. Fuente pret/pmd-red@69fd3c11 dungeon_damage.c, dungeon_config.c, dungeon_move_util.c y monster_data.json. Pendiente cotejo de duración, elegibilidad exacta y pruebas Go/ROM. Sintaxis JS comprobada.

## 2026-12-18 — Trampa Arena e Imán

- Trampa Arena e Imán: reacción de contacto al 12%, exclusión de Volador/Levitación para Trampa Arena y requisito Acero para Imán. Integradas en técnicas y ataques básicos mediante inmovilización existente. Fuente pret/pmd-red@69fd3c11 dungeon_damage.c, dungeon_config.c, dungeon_move_util.c. Pendiente cotejo de duración y elegibilidad exacta, supresión y pruebas Go/ROM; sintaxis JS comprobada.

## 2026-12-18 — Condiciones de Absorbe Fuego

- Absorbe Fuego: conservar el contador de activación en la proyección de condiciones del líder y compañero al recibir técnicas enemigas y en la proyección de Naturaleza. El propietario confirmó build y 15 suites del commit b267da6fe. Pendiente prueba de integración específica, reservas y ciclo de piso; sintaxis JS comprobada.

## 2026-12-18 — Flash Fire

- Absorbe Fuego (Flash Fire): IDs PMD originales, inmunidad de Fuego, activación acumulable hasta dos veces y +1/+2 etapas ofensivas para técnicas de Fuego. Enlazado a cálculo de daño, ejecución de movimientos, proyección de estados de objetivos y eventos; Go mantiene límites del contador. Pendientes: persistencia del contador en todos los tipos de actor y transiciones de piso, efectos especiales fuera de movimientos, rutas de jefe/compañero, supresión de habilidades y comparación B24P. Fuente pret/pmd-red@69fd3c11, dungeon_damage.c y move_orb_effects_1.c. Sintaxis JS validada; Go/ROM por ejecutar.

## 2026-12-18 — Validación de emisor de Sincronía

- Sincronía: validar en Go que el estado encolado continúa activo en el emisor vivo antes de propagarlo; evita transmitir estados sustituidos durante la resolución diferida. Regresión unitaria añadida. Sigue pendiente la propagación inmediata original y vecinos fuera de targets. Sintaxis JS comprobada; Go/ROM pendientes.

## 2026-12-18 — Reacciones de ataques básicos

- Unificar la elegibilidad de contacto y las banderas de reacción en Go; aplicar Piel Tosca, Estática, Punto Tóxico, Efecto Espora, Cuerpo Llama y Gran Encanto en ataques básicos del líder, compañero, reservas y enemigos con el perfil de combate activo. Emitir fin de enamoramiento, conservar campos de guardado y ampliar pruebas de política y de Piel Tosca en campaña. Pendiente validación integral y Sincronía en el conjunto completo de actores.

## 2026-12-17 — Gran Encanto y Sincronía

- Gran Encanto: 12% físico en reacción existente, Despiste, contador 4–6 +1 con Curer y bloqueo de ataques mediante política de acción existente. Sincronía: cuatro estados, ocho vecinos enemigos, cola anticíclos sobre actores disponibles en ejecución. Integración parcial: faltan vecinos no incluidos en targets, ataques básicos, Safeguard no representado, eventos de fin de enamoramiento y verificación de movimiento/acciones exactas, persistencia y pruebas de integración. Fuentes pret/pmd-red@69fd3c11 move_orb_effects_1.c, dungeon_damage.c, dungeon_config.c. Sintaxis JS comprobada; Go y ROM pendientes.

## 2026-12-16 — Historia: prólogo de Bosque Siniestro

- Reanudar la historia tras Wigglytuff: mañanas, tres expediciones de preparación, encuentro con Team Meanies, Pelipper y petición de rescate de Metapod. Checkpoints Go persistidos, extracción local de guiones fijados y actores PMD, integración en el tablón y escenas reales. El destino queda desbloqueado narrativamente; la mazmorra aún no es jugable. Instalador npm y pruebas añadidos; validación local pendiente.

## 2026-12-16 — Reacciones de contacto en combate

- Integrar Piel Tosca, Estática, Punto Tóxico, Efecto Espora y Cuerpo Llama en el ejecutor autoritativo de movimientos. Política Go de daño y probabilidad, inmunidades existentes, aplicación de estados acumulados, daño propio limitado a PS, corrección de Viscosecreción del compañero y retirada de enemigos derrotados por reacción. Pruebas de política y campaña publicadas; validación local pendiente.

## 2026-12-16 — Lote ofensivo y reactivo

- Lote ofensivo: Potencia y Energía Pura (33%, x1.5 físico), Agallas (x2 con estados negativos representados), Entusiasmo (x1.5 físico, +2 etapas evasión objetivo), Viscosecreción (drenaje directo invertido en cambio neto de PS del usuario). Integración productiva de movimientos soportados; no cubre ataques básicos, todos los estados originales, drenaje residual ni mensajes de daño propio. Identidades Go y pruebas para Piel Tosca, Estática, Cuerpo Llama, Punto Tóxico, Efecto Espora, Gran Encanto y Sincronía, aún sin disparadores productivos. Referencia pret/pmd-red@69fd3c11 dungeon_damage.c, dungeon_logic.c, dungeon_move_util.c y move_orb_actions_2.c. Sintaxis JS comprobada; pruebas Go y cotejo ROM pendientes.

## 2026-12-16 — Enlaces del compañero

- Gulpin permite editar los movimientos enlazados del compañero con saldo compartido y revisión transaccional. La IA ejecuta el grupo en orden, usa PP independientes, respeta PP Checker y permite activar/desactivar grupos; conserva máscaras en la campaña y muestra combinaciones en el menú. Corregida la conservación de enlaces del líder durante el turno del compañero. Pruebas de motor y persistencia añadidas, validación local pendiente.

## 2026-12-16 — Gulpin y movimientos enlazados del líder

- Activar el servicio Gulpin en plaza de campaña después de la introducción de Monte Acero: editar combinaciones con saldo autoritativo, revisión, cobro de 150 Poké al añadir enlaces y retirada gratuita. Ejecutar combinaciones en un turno, consumir PP de cada técnica, romper grupos agotados y aplicar EXP enlazada; menú agrupado y persistencia sin migración SQL. Pruebas de reglas, motor y transacción publicadas; validación local pendiente.

## 2026-12-16 — Mochila y objetos del suelo

- Capacidad original de 20 unidades, recogida manual, depósito e intercambio con objetos en suelo, incluso intercambio con mochila llena. Reutilizar reglas Go para recogida al caminar, equipamiento y recompensas narrativas; mostrar contador en menú y conservar partidas. Pruebas nuevas de conservación, revisión, reconexión y capacidad; validación local pendiente.

## 2026-12-16 — Equipamiento de los protagonistas

- Extender la entrega, recuperación, intercambio y reanimación por semilla equipada a líder y compañero. Conservar el objeto de cada uno al cambiar de piso, misión y revisita exitosa, sin migración SQL. Menú de bolsa para todo el equipo, revisión autoritativa y pruebas de reconexión y consolidación. Validación local pendiente.

## 2026-12-16 — Semillas equipadas e Item Master

- Equipar, intercambiar y recuperar semillas de residentes; reanimación autoritativa con prioridad de semilla equipada, Item Master y conversión a Plain Seed. Persistencia de residentes y menú de bolsa, protección contra despedida con objeto. Pruebas Go añadidas, validación local pendiente.

## 2026-12-16 — Aprendizaje y movimientos de reclutas

- Aprendizaje por nivel/IQ, colas de reemplazo o rechazo y de técnicas pendientes de soporte, PP y selección de IA individual, persistencia de salida y menú por integrante. Conservar guardados y técnicas existentes. Pruebas Go de aprendizaje, revisión, reconexión y consolidación añadidas; pendientes de ejecución.

## 2026-12-16 — Tácticas individuales de reclutas

- Integrar selección por identidad y nivel, políticas de ataque/movimiento, Dedicated Traveler, menús y persistencia de tácticas para residentes vivos durante revisitas. Mantener Together en guardados antiguos. Regresiones Go añadidas; validación local pendiente.

## 2026-12-16 — IQ y gomitas de reclutas

- Integrar IQ individual por identidad, alimentación adyacente, habilidades exclusivas, cinco efectos del piloto, HUD y persistencia al completar revisitas. Conservar guardados sin flags y sincronizar renderer/manifest. Pruebas Go de comando, revisión, reconexión y consolidación añadidas; pendientes de ejecución local.

## 2026-12-16 — Despedida de residentes

- Liberación voluntaria confirmada desde el tablón, con protección de iniciales, persistencia autoritativa, limpieza de selección y conservación de áreas. Segunda confirmación para Magnemite. Adaptación de interfaz, pendiente menú nativo, objetos equipados y overflow. Regresiones Go añadidas; ejecución local pendiente.

## 2026-12-16 — Corrección de compilación de campaña

- Importar el paquete Go de reclutamiento en `campaign/session.go` para resolver `OrdinaryAssets`. Sin cambios en reglas, recursos ni partidas. Validación local previa: 40/40 Node, instalación de 13 especies y build Vite correctos; pendiente repetir compilación y arranque Go tras la corrección.

## 2026-12-16 — Reclutamiento ampliado a Cueva Onda Trueno y Monte Acero

- Habilitar las 16 especies ordinarias de las dos tablas de aparición existentes, validar identidades PMD/Dex y ampliar la selección de residentes. Instalador local de las 13 especies adicionales.

## 2026-12-16 — Lote de absorción y protección

- Lote defensivo: Armadura Batalla y Caparazón anulan críticos en cálculo productivo; Absorbe Agua y Absorbe Elec convierten daño calculado en curación acotada al máximo en resolución de movimientos; Insonorizar bloquea los movimientos sonoros soportados usando lista original. Robustez: helper Go y pruebas para sentinel 9999, aún sin integración productiva de KO directo. Fuentes pret/pmd-red@69fd3c11 dungeon_damage.c, dungeon_move.c y moves.c. Eventos de curación reutilizados; Insonorizar usa evento de fallo existente provisionalmente. Pendientes Absorbe Fuego, Pararrayos, rutas de daño fijo, mensajes específicos, cobertura de integración y cotejo ROM. Sintaxis JS comprobada; pruebas Go no ejecutadas.

## 2026-12-16 — Corregir regresión de prueba del renderer

- Sustituir la aserción textual obsoleta por una regresión de comportamiento del bloqueo de movimiento y acciones con una oferta de reclutamiento pendiente. Conservar comprobaciones de sincronización y hash.

## 2026-12-16 — Superguarda

- Superguarda: PMD ID 317, fuente pret/pmd-red@69fd3c11 dungeon_damage.c. Bloqueo de daño de movimientos tipados no supereficaces, sin bloquear TYPE_NONE; rama Magnitude integrada provisionalmente. Ataques básicos de líder, compañero y reserva contra enemigos con la habilidad infligen 1 PS si no estaban bloqueados. Pendiente ataque básico enemigo contra miembros con la habilidad, daño fijo adicional, efectos secundarios, supresión, mensajes y cotejo ROM. Sintaxis JS comprobada, pruebas Go añadidas no ejecutadas.

## 2026-12-16 — Reclutamiento ordinario inicial

- Incorporar ofertas persistentes, aceptación/apodo, hasta cuatro actores y consolidación atómica de reclutas vivos para Rattata, Nidoran♀ y Voltorb en Cueva Onda Trueno.

## 2026-12-16 — Magnemite combatiente en revisitas (piloto)

- Incorporar al residente seleccionado con posición, ataque, PP, HP, EXP y retorno persistente; añadir HUD, animaciones y adquisición local PMD 0081.

## 2026-12-16 — Habilidades defensivas

- Integrar Cuerpo Puro y Humo Blanco contra reducciones de etapas y multiplicadores de movimientos de objetivo ya soportados, y Sebo con factor 0.5 de Fuego/Hielo antes de STAB. Fuente pret/pmd-red@69fd3c11 dungeon_logic.c IsProtectedFromStatDrops y dungeon_damage.c; tabla original de especies. No altera reducciones propias, velocidad ni efectos externos; sin mensajes específicos ni supresión de habilidad. Sintaxis JS comprobada; pruebas Go añadidas, ejecución y cotejo ROM pendientes.

## 2026-12-16 — Preparación de equipo desde áreas de amigos

- Seleccionar y conservar el tercer integrante previsto, con límites originales de admisión y tamaño corporal comprobados por Go. El tablón diferencia formación preparada de combatientes efectivos.

## 2026-12-16 — Habilidades de PS bajos

- Integrar Espesura, Mar Llamas, Torrente y Enjambre según dungeon_damage.c de pret/pmd-red@69fd3c11: HP vivo <= floor(maxHP/4), tipo correspondiente, multiplicador Q16 0x20000 antes de STAB. Identidad PMD de tabla original y PS actuales de los tres roles. API CalculateDamage existente preservada; nuevo camino con habilidad en motor productivo. Sin cambios de guardado, RNG ni catálogos locales. No implementa indicadores visuales, supresión de habilidades ni otros modificadores. Sintaxis JS comprobada, pruebas Go añadidas sin ejecución confirmada; cotejo ROM pendiente.

## 2026-12-16 — Revisita de Monte Acero

- Abrir exploración libre de nueve pisos después del club; retirar guardianes y objetivos narrativos en la cumbre revisitada.
- Diferenciar reclutamiento desbloqueado por historia de soporte pendiente de actores adicionales; preservar la campaña y añadir regresión de revisita.

## 2026-12-16 — Levitación

- Integrar Levitación como inmunidad real a daño de tipo Tierra en cálculo ordinario y rama Magnitude del reductor productivo, con IDs PMD originales de monster_data.json y regla CalcDamage de dungeon_damage.c. Mantiene PP, tiradas existentes y no aplica inmunidad absoluta por tipo Volador. No incluye supresión, mensajes propios ni cambios en IA o movilidad; Magnitude requiere cotejo específico del cartucho. Sintaxis JS comprobada y prueba Go añadida; ejecución y paridad ROM pendientes.

## 2026-12-16 — Fuente local de Wigglytuff

- Agregar instalación explícita y verificada de PMD 0040 desde la revisión fijada de SpriteCollab, sin descargar el catálogo completo ni modificar partidas.

## 2026-12-16 — Habilidades de efectos secundarios

- Integrar Polvo Escudo y Dicha en las tiradas secundarias de movimientos dañinos ya soportadas (estados, velocidad, etapas, multiplicadores, carga y doble aguijón). Fuente pret/pmd-red@69fd3c11 dungeon_move_util.c y tabla original de especies. Identidad PMD derivada para los tres roles; se conserva el consumo de RNG actual y los ataques de estado directos. No implementa supresión de habilidades, todas las variantes de RollSecondaryEffect ni mensaje específico de habilidad. Sintaxis JS comprobada; pruebas Go añadidas, ejecución y comparación ROM pendientes.

## 2026-12-16 — Corrección de instalación de Wigglytuff

- Cargar BPA de los mapas de destino por slot original (T01P011 para Pokémon Square); validar dimensiones y detectar archivos faltantes sin sustituir arte.
- Incluir regresión de exportación local en test:gba:mt-steel. Sin cambios de partidas ni servidor.

## 2026-12-16 — Residentes permanentes y regresión de campaña

- Mostrar residentes permanentes en el tablón y añadir prueba transaccional de introducción, reanudación, idempotencia y compra posterior (requiere PostgreSQL desechable).

## 2026-12-16 — Club de Wigglytuff

- Integrar conversación del tercer amanecer, elección del protagonista, introducción del club y apodo de Magnemite.
- Aplicar regalos de áreas y alta permanente de Magnemite desde Go en transacción con los checkpoints; abrir tienda existente al finalizar. Sin activar aún reclutamiento salvaje ni resetear guardados.
- Instalar mapa y actor PMD local con --wigglytuff-intro; no publicar arte o textos extraídos. Validación local pendiente.

## 2026-12-15 — Diálogo previo a Skarmory

- Usar nueve mensajes originales de primer combate y tres de reintento; elegir variante de compañero, conservar checkpoints del servidor y cambiar música 114/11.
- Registrar reintento de jefe cuando el intento anterior alcanzó el piso 9; mostrar recibo de Diglett con objetos pendientes. Coreografía, combate y pruebas locales pendientes.

## 2026-12-15 — Retorno de Monte Acero

- Integrar diálogos locales del retorno GS9 g28 y elecciones nativas, tercer sueño y aviso del día siguiente.
- Persistir tres checkpoints y recibo Go; entregar 500 Poké una sola vez y registrar Pañuelo Pecha/Ginseng pendientes de soporte. Migración aditiva, sin reinicio de partidas.
- No habilitar reclutamiento todavía; pruebas Go y navegador pendientes.

## 2026-12-15 — Prólogo de Monte Acero y reintento

- Compilar y presentar el sueño GS162 g2, la petición de Dugtrio GS12 g20 y el aviso de derrota GS12 g21 desde el paquete local original; validar orden de eventos y bloquear entrada si faltan páginas o recursos.
- Conservar los checkpoints Go existentes; no certificar coreografía, localización ni persistencia de subpáginas. Incluir audio original de las escenas en el exportador local y ejecutar regresiones de audio desde test:gba:mt-steel.

## 2026-12-15 — Contrato y audio de Monte Acero

- Alinear los consumidores de entrada, reintento y cima con la revisión fijada que realmente emite el compilador; verificar 5/5/13 páginas y añadir regresión de contrato.
- Cambiar la pista 120 a 114 durante el rescate GS183, sin reiniciar el audio en cada página y respetando el mute. Conservar renderer, manifiesto y plantilla sincronizados. Sin cambios de partidas; ejecución local pendiente.

## 2026-12-15 — Monte Acero en el cliente productivo

- Fusionar renderer de expedición con soporte Monte Acero (pisos 1–9, atlas, objetivo Diglett, escenas y rescate GS183) manteniendo filtros gráficos y calidad adaptativa.
- Precargar actores PMD, impedir avance del rescate sin recursos y preservar renderer/dependencias en reimportación. Sin cambios de guardado; paridad visual, sonora y pruebas locales pendientes.

## 2026-12-14 — Habilidades de inmunidad

## 2026-12-14 — Presentación de la cima de Monte Acero

- El renderer de expedición muestra MT_STEEL_END durante el rescate con sprites PMD, retirada de Skarmory, dos Magnemite y traslado de Diglett. Posiciones de referencia GS183; interpolación y cámara provisionales. El último checkpoint espera la presentación de rescate.
- Se conserva servidor y guardados. Reinstalar renderer local; validación visual y sonora pendientes.

## 2026-12-14 — Alias de animación PMD

- Resolver CopyOf transitivo desde AnimData.xml, reutilizando hoja, dimensiones, duración y sombra del destino; distinguir ausencia de animación y referencia rota. Diagnóstico agrupado de especies faltantes y búsqueda sin descender en carpetas sprite/portrait.
- Instalación PMD de diez actores confirmada por el propietario; Faint no declarado en cuatro XML contrastados. No inventar poses ni introducir fallback GBA. Pruebas nuevas pendientes de ejecución.

## 2026-12-14 — Fuente PMD obligatoria para Monte Acero

- Reparador sin fallback GBA para actores; fuerza sprites y metadatos PMD del roster de Monte Acero (incluye Dugtrio y Magnemite), incluso con hashes previos válidos. Falta de Idle/Walk cancela antes de aplicar; movimientos opcionales usan Idle PMD.
- Política de fuentes registrada en AGENTS.md y agente de paridad. Sin cambios de partidas ni reglas. Instalación local y visual pendientes.

- Incorporar siete habilidades de inmunidad a estados (Limber, Own Tempo, Insomnia, Vital Spirit, Immunity, Water Veil, Magma Armor), con tabla por ID PMD derivada de monster_data.json de pret/pmd-red@69fd3c11, blob cdcce326580ce11e4ed1c1ece945370c57aa4b7b; condiciones corroboradas en move_orb_effects_1.c y _2.c. Consumidores productivos de objetivos enemigo/héroe/compañero y contacto lava; selección IA evita parálisis y estados inútiles según sus filtros actuales. No persiste habilidades ni altera catálogos locales. No implementa supresión de habilidades, reacciones, curación de estados existentes o todos los caminos de estado/objetos. Sintaxis JS comprobada; pruebas Go añadidas, ejecución e integración ROM pendientes.

## 2026-12-14 — Admisión de estados nativa

- Migrar admisión de estados, inmunidades por tipo, Insomne, Drenadoras y duración base de seis condiciones a Go. El reductor mantiene RNG, validaciones, ajustes IQ, campos opcionales y resolución de eventos. Equivalencia con reglas existentes, no incorporación de habilidades pasivas nuevas. Sintaxis JS comprobada; pruebas Go añadidas, ejecución y ROM pendientes.

## 2026-12-14 — Estados y curación nativos

- Migrar decremento de seis contadores de estados, bloqueo de parálisis, daño residual/constricción y límite de curación de movimientos al paquete Go mechanics. Se preservan campos opcionales, orden de eventos y validaciones JS; no se añaden estados ni inmunidades nuevos. Sintaxis del reductor comprobada; pruebas Go añadidas sin ejecución confirmada. Paridad ROM pendiente.

## 2026-12-14 — Tablas de combate nativas

- Portar tablas de etapas, clasificación física/especial, efectividad dual Q16 y Nature Power por tileset a Go; el reductor productivo consume los bindings nativos. Se conservan fórmulas, RNG y guardados. Sintaxis JS comprobada; pruebas Go y cotejo ROM pendientes. No añade efectos nuevos.

## 2026-12-14 — Punto de reanudación de remasterización gráfica

## 2026-12-14 — Actores en la entrada de Monte Acero

- La presentación de GS182 usa el renderizador compartido de escenas, con sprites del equipo, aparición de Dugtrio, reacción de sorpresa y marcha hacia la entrada. Esperas de diálogo y finalización de movimiento bloquean el avance.
- Reparador de recursos de Monte Acero incorpora Dugtrio (51). Las coordenadas y tiempos son una proyección provisional, no waypoints nativos certificados; falta validar visualmente y recuperar efectos y animaciones exactos.

## 2026-12-14 — Diálogos de rescate en la cima

- El encuentro Magnemite de Monte Acero presenta las 13 páginas EN de GS183 g1 agrupadas en tres ventanas sobre los pasos existentes del servidor, respetando variante del compañero y esperas. El paso autoritativo se envía al terminar cada ventana; reconectar repite la ventana vigente.
- Se conserva el protocolo, combate y guardados existentes. Sin coreografía aérea ni cámara original; traducción ROM y pruebas de navegador pendientes. El paquete local ya instalado es compatible.

## 2026-12-14 — Entrada narrativa de Monte Acero

- El tablón abre una presentación de llegada o reintento antes de solicitar la expedición al servidor. Usa mapa original, cinco páginas de referencia EN, variante del compañero, esperas y teclado/mando; no cambia las reglas de admisión ni los guardados.
- Instalar con `node tools/mystery-dungeon/compile-mt-steel-runtime.mjs --install`. Si faltan recursos, se conserva la partida y se ofrece reintentar.
- Presentación transitoria sin coreografía de actores ni traducción ROM B24P; cumbre y checkpoints narrativos pendientes. Build y pruebas visuales pendientes.

## 2026-12-14 — Referencia narrativa de Monte Acero

- Compilador local de las estaciones GS182 g1/g2 (entrada/reintento) y GS183 g1 (rescate en la cima), con variantes del compañero, orden de interlocutores y esperas explícitas verificadas estructuralmente contra la referencia fijada. No incluye textos extraídos en el repositorio.
- Ejecutar `node tools/mystery-dungeon/compile-mt-steel-runtime.mjs` y `node --test tools/mystery-dungeon/compile-mt-steel-runtime.test.mjs`. Integración cliente, sincronización de actores y validación ROM pendientes.

## 2026-12-14 — Continuidad de Monte Acero

- El refugio conserva la misión de Magnemite como completada después de rescatar a Diglett; no vuelve a mostrar su solicitud como pendiente.
- Las escaleras de Monte Acero indican ascenso en ES/EN/PT y se deshabilita esperar durante encuentros narrativos. No se modifican turnos, checkpoints ni partidas.
- Sigue pendiente la cadena original de misiones intermedias y regreso; compilación y validación visual pendientes.

- Documentar los 13 filtros publicados, arquitectura, historial, pruebas pendientes y plan de estabilización/WebGPU Compute; xBRZ queda opcional y diferido. Sin cambios de código productivo.

## 2026-12-14 — Resolución de combate nativa

- Move Go module and checksum into server, update launcher, CI and container build; keep runtime paths compatible.

- Portar precisión, etapas, daño básico, reglas de carga, dirección, magnitud y recuperación del compañero a Go. Mantener contratos de estado existentes; pruebas añadidas y ejecución pendiente.

## 2026-12-14 — Migración Go de reglas de combate

- Portar nueve reglas de velocidad, multigolpe, carga solar y daño residual al paquete nativo de mecánicas, conservando RNG, validación y formato de partidas. Añadir pruebas de regresión; ejecución y certificación ROM pendientes.

## 2026-12-14 — Reglas nativas de expedición

- Use validated PMD story atlases and direction-specific frame timing in the playable awakening scene.

- Migrar ocho reglas de terreno, reloj de velocidad y combate a Go, conservando el contrato del motor híbrido y guardados. Añadir pruebas de equivalencia de matrices y límites; certificación ROM pendiente.

## 2026-12-14 — Calidad adaptativa opcional en expediciones

- Añadir opción independiente en el menú de expedición, desactivada por defecto. Política de cinco niveles con objetivo 60 FPS, historial acotado, evaluación cada 2 segundos, enfriamiento de 8 segundos, degradación sostenida y recuperación conservadora sin cola pendiente. Pausas reinician las métricas; cambiar filtro manual desactiva el modo adaptativo sin sobrescribir preferencias automáticamente. F8 muestra el filtro efectivo. Validación real en navegador pendiente.

## 2026-12-14 — Monitor gráfico en tiempo real

- Stage Pelipper's offscreen wing cue, approach and delivery separately with original sound IDs.

- Añadir monitor opcional F8 (o ?perf=1) en introducción y Tiny Woods: FPS estimados por intervalos rAF, media, p95/p99, fotogramas lentos, motor, filtro, escala cuando disponible, cachés RGBA y cola de sprites. Memoria GPU estimada, no VRAM medida. Historial acotado y reinicio al ocultar pestaña. Sin telemetría ni cambios de preferencias de partida.

## 2026-12-14 — Laboratorio gráfico interactivo

- Separate Thunderwave defeat morning notice from visible wake animation and resume base music before returning control.

- Añadir comparador accesible desde Settings con los 13 filtros, muestra sintética y carga local de sprites hasta 256×256. Medición de siete muestras por filtro tras calentamiento, p50/p95 y memoria RGBA de salida; ejecución mediante Worker con fallback CPU, cancelación y textos ES/EN/PT-BR. No modifica preferencias ni mide FPS/VRAM reales.

## 2026-12-14 — Remasterización asíncrona de sprites

- Añadir cola de hasta 48 fotogramas pendientes y un Worker de sprites para HQx, xBR y Mondria Edge; reservar memoria antes de encolar, deduplicar solicitudes y descartar resultados de filtros anteriores. Mostrar original mientras se procesa. Retratos estáticos conservan ruta síncrona; escenarios de movimiento reducido reciben revisión de fotogramas. Pruebas reales de navegador pendientes; xBRZ sin integrar.

## 2026-12-14 — Web Worker para remasterización de mapas

- Refine GS180 rescue reactions, departures and three sequential reward notices from original script.

- Ejecutar los algoritmos existentes de escalado de mapas en un Web Worker local, un bloque activo por procesador, buffers transferibles, timeout de 10 segundos y fallback síncrono. Mantener los sprites de actores en su ruta de caché actual. xBRZ pendiente por revisión de licencia; pruebas reales de navegador pendientes.

## 2026-12-14 — HQ2x, HQ3x y HQ4x

- Reconcile generated local quiz asset catalogs with upstream metadata without replacing narrative fields.

- Integrar tablas originales HQx del port gamestdio/hqx, revisión 2e568e3, bajo LGPL-2.1-o-posterior. Adaptación a buffers RGBA, protección de alfa, selectores y presupuesto compartido. Módulo reemplazable y código fuente con atribución. xBRZ pendiente; compilación y pruebas visuales pendientes.

## 2026-12-14 — Filtros xBR originales

- Repair PMD atlases across awakening, refuge and dungeon, including first-three-dungeon encounter roster and combat motion metadata.

- Añadir xBR 2x/3x/4x mediante el port MIT de Josep del Rio (revisión fija f8b3ab8), con licencia y atribución incluidas, sin CDN ni dependencias de red. Integrar en los selectores compartidos y rutas de remasterización existentes; preservar el fallback por presupuesto y no confundir xBR con xBRZ. HQx y xBRZ siguen pendientes. Compilación y pruebas visuales pendientes.

## 2026-12-14 — Ciclo de vida de texturas remasterizadas

- Use restored PMD actor atlases in playable refuge and validate frame geometry before rendering.

- Liberar fuentes y subtexturas GPU inactivas con objetivo de 64 MiB y 180 fotogramas de retención; mantener los recursos activos. Reiniciar caché de fotogramas al cambiar de algoritmo, evitando agotamiento acumulado. No cancelar un mapa en curso por consultar una superficie que no admite escalado. Pruebas de navegador y compatibilidad Pixi pendientes; HQx/xBRZ no incorporados.

## 2026-12-14 — IQ, gomitas y efectos de combate

- IQ individual, 23 habilidades con incompatibilidades originales, 17 gomitas con afinidad dual y menú integrado; aparición parcial de gomitas en Monte Acero. CI 49202928081 completa aprobada.
- Esquiva rápida, Insomne y Autocuración conectadas a movimientos entrantes; Ahorra energía reduce el reloj de hambre del líder con carry persistente. Se mantienen Solo movimientos y Viajero dedicado para el compañero.
- Aprendizaje y reemplazo usan IQ individual real. Efectos y objetos pendientes se distinguen de los integrados. Sin migración SQL ni reinicio de partidas.
- CI de efectos y hambre aprobada; pruebas adicionales de movimientos entrantes pendientes de última ejecución. No se afirma paridad audiovisual/jugable completa.

## 2026-12-14 — Fondos de introducción y presupuesto de mapas

- Normalize cinematic GBA directions to PMD atlas rows and correct Pelipper and reunion movement facing.

- Compartir procesador incremental de mapas entre introducción y escenarios terrestres; caché LRU de superficies de 24 MiB por instancia y un trabajo activo, bloques temporales sin agotar la caché de objetos. Aplicar fondos remasterizados en DOM y renderizador nativo de introducción, con fallback original mientras se generan. HQx/xBRZ pendientes; validación visual y compilación pendientes.

## 2026-12-14 — Remasterización de mapas terrestres

- Extender filtros a fondos de historia, mapas del refugio y plaza, con procesamiento por bloques de 64 píxeles en tareas de baja prioridad, solapamiento de bordes y resolución limitada. Mantener el mapa original mientras se procesa y no alterar colisiones ni geometría. Añadir filtro a efectos de historia. HQx/xBRZ auténticos y validación de navegador pendientes.

## 2026-12-14 — Mondria Edge y arte de expediciones

- Restore PMD actor art for cinematics and defer Pelipper departure until the dialogue closes.

- Añadir Mondria Edge 2x/3x, interpolación de esquinas propia sensible al color y conservadora del alfa (no equivale a HQx ni xBRZ). Integración en todos los selectores y rutas de actores/retratos. Aplicar filtros de escala a tiles de expedición, objetos y efectos con presupuesto independiente de 8 MiB y preservación de bordes de tiles. Fondos grandes y terreno de ciudad/refugio aún nativos. Pruebas unitarias añadidas; validación de navegador y FPS pendiente.

## 2026-12-14 — Scale3x, introducción y retratos

- Add remote-first Git update command with owner-local metadata backup and compatible asset reconciliation.

- Incorporar Scale3x canónico y fallback a 2x por presupuesto; ampliar selector compartido de gráficos. Aplicar filtros a actores de introducción DOM y GPU, y retratos del componente compartido, preservando atlas y geometría. Preferencia sincronizada entre documentos. HQx/xBRZ y filtros de terreno pendientes; compilación y pruebas visuales pendientes.

## 2026-12-13 — Remasterización de actores en escenarios terrestres

- Separate native cinematic actor atlases from dungeon combat assets, select stationary AX groups by native monster index, preserve anchors and direction timings, and refine Pelipper approach/departure and wake choreography.

- Extender Original, Scale2x, Scale4x y Suave a los actores animados de ciudad, refugio y escenas de historia con el mismo filtro y presupuesto de caché por documento. Mantener cámara, posiciones, colisiones, fondos y efectos nativos. Cambios de preferencia sin recarga; fallback original si el módulo no carga. No incluye aún introducción independiente, retratos ni HQx/xBRZ. Compilación y validación visual pendientes.

## 2026-12-13 — Filtros gráficos de expedición

- Selector Original, Scale2x, Scale4x y Suave en Settings y opciones de expedición; preferencia local compartida. Scale2x/4x procesan celdas de actores aisladas con caché limitada, sin cambiar atlas, cámara lógica ni combate. Suave interpola la presentación del canvas. Resolución limitada y fallback original. Cobertura inicial de expedición; ciudad, refugio y cinemáticas aún no tienen escalado por actor. Pruebas añadidas, ejecución de cliente pendiente.

## 2026-12-13 — Tácticas del compañero y combate de guardianes

- Repair cinematic actor atlas/metadata pairs directly from GBA, including Pelipper, with forced replacement and transactional installation.

- Nueve tácticas originales con requisitos de nivel y políticas Go, menú productivo, persistencia por expedición y validación de revisiones. Movimiento táctico aún es piloto de IA Mondria.
- Permitir al compañero combatir al guardián narrativo después de sus tres diálogos obligatorios, manteniendo la protección anterior al encuentro.
- Pruebas Go, compat y GBA del primer corte aprobadas; nuevo test de guardián y distribución pendientes de CI final. Sin modificar guardados ni abrir Wigglytuff prematuramente.

## 2026-12-13 — Regresión de progresión y auditoría Wigglytuff

- Add bounded per-actor cinematic cue scheduler and apply GS180 approach/departure choreography; connect morning reaction atlases with explicit provisional page mapping.

- Add owner-ROM extraction of efob001 cinematic emotions and optional native smile playback during Thunderwave rescue.

- Play the native starter wake branch (38→39→idle) in the Thunderwave morning and defeat scenes; require validated local atlas files rather than silently rendering standing actors.

- Corregida la expectativa de PS en la prueba de campaña para conservar la curación completa al subir de nivel ya introducida en Mondria; no se cambia la lógica productiva ni el crecimiento GBA nativo.
- Registrada la localización europea observada de la escena de Wigglytuff y añadida opción `--summary` con diagnóstico de tokens pendientes y cambios de escenario. Sin activar recompensas ni modificar guardados.

## 2026-12-13 — Persistencia de zonas y tienda de Wigglytuff

- Extract native GBA cinematic animation groups from the owner ROM, with directional timing and explicit anchors; replace the missing PMDO sleep installer.

- Preserve native 3:2 framing for Thunderwave cinematics, add local sleep-sheet installation and wake staging, avoid premature shots during package loading, and fade music using native script durations.

- Extend Thunderwave cinematic staging with original base departure links, morning approach, projected celebration jumps, rescue reward notice, correct GS181 music and optional native fanfare installation.

- Reconstruct Thunderwave rescue approach and departure using GS181/GS180 link positions, add per-message Magnemite turns, white transition flashes and completion gating.

- Validate cinematic sprite atlas geometry, animate the approach to captive Magnemite, provide an explicit local native Magnemite repair option, and restore living party members to full HP on level-up as a Mondria adaptation.

- Tabla aditiva de propiedad y reservas, inicialización autenticada e idempotente al crear/seleccionar y consultar plaza; no duplica progresión de protagonistas.
- Recibos narrativos Go ordenados con los tres regalos y datos exactos de Magnemite; no se activan antes de las escenas originales. Auditor local B24P de la introducción.
- Compra transaccional y panel de tienda con proximidad, saldo, precio, fase de historia y bloqueo durante expediciones. La tienda permanece cerrada hasta el recibo real.
- CI 49193670517 aprobada para persistencia/recibos; revalidación del último bloque de compra/UI pendiente. Sin borrar guardados ni extraer nuevos sprites.

## 2026-12-13 — Zonas de recreo y ciclo de reclutamiento GBA

- Redesign dark cinematic narration as centered full-screen text with readable bottom controls, without the ordinary dialogue frame or scene counter.

- Restore title Opus playback on user gestures, expose the rescue board at the first departure, suppress synthetic traps in the first three dungeons, and expand sprite repair and encounter diagnostics.

- Recuperadas las 57 zonas originales, 413 plazas y 98 restricciones de mazmorra en Go; propiedad, precios y reglas de compra con protección contra doble cargo.
- Núcleo nativo de ofertas, apodos, aceptación y consolidación con elección de despedida en áreas llenas. Todavía no conectado a KO, actores adicionales ni persistencia de reclutas.
- Plaza y tablón productivos muestran las áreas de los protagonistas y el bloqueo de historia/mazmorra. No abrir tienda ni reclutamiento antes de la escena original posterior a Monte Acero.
- CI 49192356854 aprobada para el núcleo y proyección de plaza; validación del corte ampliado y comparación local pendientes. Sin cambios destructivos ni nueva extracción.

## 2026-12-13 — Gestión de movimientos y recuperación del reclutamiento

- Use the existing opaque textured exploration fog in every stage of the shared dungeon renderer, instead of flat dark cave backgrounds.

- Combat messages now identify the attacking Pokémon and preserve all incoming hit messages for the turn.

## Multiplayer presentation

- Raised plaza nameplates above the full sprite bounds and compacted the badges. Go plaza presence now exposes the saved protagonist dungeon level, not a client-supplied value.

## Media cleanup

- Removed the redundant title MP3 from public assets and switched title playback to the existing Opus recording exclusively.

- Elección de aprendizaje y reemplazo del héroe/compañero validada en Go, menú productivo, PP y revisiones persistentes; control de movimientos habilitados para la IA del compañero.
- Núcleo Go de requisitos y probabilidades originales de reclutamiento, sin habilitar incorporaciones antes de la historia ni sin Áreas de Amigos/roster real.
- Reconciliación protegida de metadatos locales tras actualizar el renderer. Compilación y suites Go/compat/GBA aprobadas en CI 49171150075; validación local y distribución final pendientes.

## 2026-12-13 — Limpieza de recursos gráficos públicos

- Retirados 302 archivos heredados de Legacy y PokéRogue. Los atlas PMDCollab activos se trasladan íntegros a `client/public/dungeon/pmd`, sin modificar metadatos ni fotogramas; el cargador admite WebP preferente con PNG transitorio.
- Añadido optimizador local de atlas PMD con FFmpeg, WebP lossless, verificación RGBA, límite de 2048 px y conservación de PNG si no reduce peso. Conversión física masiva y pruebas de navegador pendientes.

## 2026-12-13 — Recuperación del motor GBA: movimientos e IA en campaña

- Catálogos nativos Go de movimientos, learnsets, tipos y pesos; validación al arrancar, selección inicial y aprendizaje por nivel.
- Nuevas expediciones GBA activan el piloto de combate original, PP, IA de movimientos del compañero y enemigos; continuidad de slots y PP entre misiones. Motor de efectos e IA aún transitorio en Goja. Guardados legacy intactos.
- Monte Acero incorpora las tablas originales de encuentros de nueve pisos, preserva a Skarmory y dispone de instalación local selectiva de sprites originales (`--combat-roster`). El tablón distingue progresión GBA de combate GBA.
- Auditoría estática y smoke JS con puentes simulados ejecutados; nuevas pruebas Go de catálogo y API productiva pendientes de ejecución integral y ROM local.

## 2026-12-13 — Corregir fuente y publicación del catálogo de retratos

- Se elimina la dependencia errónea de Sprite/0001/AnimData.xml. Fuente pública fijada SpriteCollab, 48.392 PNG y 3.734 archivos de créditos comprobados en su árbol Git; acepta también un directorio local de retratos independiente.
- Conversión WebP lossless en lote con comprobación RGBA, variantes invertidas, manifiesto y créditos. Modo explícito --publish verifica el origen, main e índice, y publica solo el catálogo completo sin fuerza. No se suben PNG ni extracciones de ROM. Ejecución completa pendiente en el equipo con acceso de red y fuentes.

## Cueva Onda Trueno — inspección del buzón

- Requerir interacción frontal con el buzón después del sueño; recuperar aviso lateral y recordatorio originales.
- Impedir salto a la siguiente conversación mediante rutas de refugio durante la inspección.

## Cueva Onda Trueno — primer sueño

- Extraer el diálogo del primer sueño y conectarlo antes del despertar, con mapa y música originales locales.
- Conservar checkpoints y partidas; informar localización del sueño por separado.

## 2026-12-13 — Catálogo local completo de retratos WebP

- Instalador independiente de todos los retratos PMDO de 40×40, especies, variantes y expresiones, con WebP lossless y auditoría de tamaño/hash. Conserva originales y paquete de despertar; los recursos importados permanecen fuera de Git.
- El refugio consume el nuevo catálogo con fallback a retratos anteriores. Se añaden pruebas de descubrimiento, dimensiones y preservación ante fallos; ejecución local y comprobación visual pendientes.

## Cueva Onda Trueno — derrota y reintento

- Recuperar amanecer de derrota y llegada de reintento desde los scripts de referencia.
- Volver al refugio antes de reintentar; mantener autorización y partida existentes.
- Exigir diálogo localizado para las nuevas escenas y resolver nombres en contexto de Magnemite.

## 2026-12-13 — Retratos del interlocutor en los diálogos del refugio

- El diálogo del compañero usa el retrato WebP de su especie guardada, con el marco `rpg-portrait-frame` del resto de la campaña. Se aplica también a conversaciones del buzón, primera salida y nombre del equipo cuando habla el compañero.
- Avisos de sistema, cartas y reserva no muestran un retrato ajeno. Si falta un recurso, se oculta el marco sin romper el texto; se descartan cargas tardías de conversaciones anteriores. Sin alterar cámara, sprites del mapa, servidor ni guardados. Comprobación visual y build local pendientes.

## 2026-12-13 — Respetar la transparencia de los botones del refugio

- Se eliminan los fondos sólidos dorado y turquesa y el color del borde CSS bajo los botones nine-slice. Ambos WebP originales tienen canal alfa; sus bordes deben componerse directamente sobre el escenario. Sin cambios en tamaños, cámara, DOM ni lógica. Verificación visual local pendiente.

## Cueva Onda Trueno — variantes europeas del protagonista

- Reutilizar proyección regional HERO_TALK_KIND para los pensamientos del despertar.
- Añadir diagnóstico por registro y página al informe local; mantener rechazo de coincidencias ambiguas.

## Cueva Onda Trueno — corregir contexto de traducción

- Reemplazar la escena genérica de amanecer por los pensamientos originales posteriores al sueño.
- Seleccionar el contexto de actor y la rama real del compañero; diagnóstico de offsets para ambigüedades.
- Paquete local v3; sin cambios de guardados.

## Cueva Onda Trueno — entrada y localización original

- Selector de salida de campaña y cinemática de llegada antes de iniciar la expedición.
- Extracción local de mensajes de entrada y localización estricta de las escenas posteriores; sin diálogos resumidos para lenguas originales.
- Sin modificación de partidas guardadas. Validación B24P y audiovisual pendiente.

## 2026-12-13 — Resolver los dos bloqueos restantes de localización B24P

- Informe local: 253/261 entradas españolas, 6/8 checkpoints completos. Carta: reconoce los bytes occidentales 93/94 como comillas, confirmados por el diagnóstico de los dos registros.
- Kit de rescate: fila 35 de morning-hero, el grupo CF 3755308 de PARTNER_TALK_KIND contiene una variante 2 explícita (3755356) y un default (3755380). Se exige fingerprint, rama y coincidencia exacta antes de seleccionar cada variante. No se aplica un desempate global por offset.
- Pruebas sintéticas de selección, caracteres y prioridad por variante. Pendiente ejecución sobre ROM local y verificación de la presentación en juego.

## 2026-12-13 — Ramas regionales y caracteres de la carta

- El informe local confirma 241/261 entradas españolas y cinco checkpoints instalados. Se incorpora HERO_TALK_KIND (variable regional 39) al importador: proyecta la rama nativa por defecto cuando la partida aún no registra esa variable y conserva evidencia de alternativas. La rama exacta del héroe aún no está certificada.
- Se desambiguan grupos condicionales por contexto y orden interno de rama con coincidencia exacta, y se decodifican comillas y parámetros tipográficos documentados. El diagnóstico registra offsets, argumentos y controles pendientes sin volcar diálogo.

## 2026-12-13 — Reutilizar los botones ilustrados del tablón en el refugio

- La vista monta sincrónicamente su skin local con los mismos WebP y cortes nine-slice del tablón: turquesa para navegación y dorado para interacción disponible. Se agrupan los accesos y se mantienen controles táctiles y foco. Se retira la regla externa anterior que no resolvió el reporte visual.
- Solo cambia el literal CSS de la vista; geometría del escenario, canvas, cámara, DOM y lógica intactos. Comprobación aislada con Chromium en cinco tamaños: 1920×1080, 1280×720, 390×844, 360×640 y 844×390; geometría de sección/canvas sin cambios, ocho botones dentro de límites y estilos calculados correctos. La prueba no carga los WebP reales ni ejecuta la campaña; validación visual local pendiente.

## 2026-12-13 — Aplicar únicamente la skin de botones al refugio

- Los controles grises del refugio reutilizan el atlas WebP del gremio mediante selectores CSS exclusivos de sus botones. Sin cambios en TypeScript, estructura DOM, cámara, canvas, contenedor del escenario, eventos de entrada ni servidor. Comprobación visual en la campaña local pendiente.

## 2026-12-13 — Correspondencia de diálogos por orden y rama

- El compilador conserva la procedencia de cada mensaje y elección. El localizador alinea texto, opcode y argumento, admite correspondencias únicas en alineamientos óptimos y conserva el rechazo de ambigüedad.
- Carta regional: admite texto distinto solo con secuencia estructural idéntica y anclas suficientes; añade diagnóstico por bloque y pruebas sintéticas.
- Evidencia local: 4/8 checkpoints españoles instalados, 211/261 entradas resueltas; 38 ambiguas y 6 ausentes. Cobertura después de esta corrección pendiente.

## 2026-12-13 — Revertir rediseño del refugio por regresión visual

- Se restaura byte por byte la vista del refugio y la hoja de estilos compartida anteriores al commit `b3d97c0`, tras reportarse zoom continuo en la pantalla de juego. Se conservan los cambios posteriores de otros módulos. La causa exacta y la comprobación visual local quedan pendientes.

## 2026-12-13 — Unificar la interfaz del refugio con el juego

- El refugio utiliza el atlas WebP del gremio y la hoja de estilos compartida para sus controles, sin botones HTML grises ni estilos incrustados en la vista.
- HUD con ubicación, equipo y saldo; accesos agrupados, interacción contextual y glifos de teclado/mando configurables. Diseño adaptable con zonas seguras y controles táctiles.
- Los diálogos ocultan el HUD y conservan su ventana original. Sin cambios de mapa, cámara, reglas, guardados ni servidor Go. Build y validación visual local pendientes.

## 2026-12-13 — Recuperación del motor GBA: progresión nativa Go

- Catálogo de especies, cálculo de EXP, curvas por especie, crecimiento y umbrales pasan a Go; el reductor productivo los consume mediante el puente transitorio y comparte un catálogo inmutable por proceso.
- Se valida el catálogo original en el arranque; el tablón distingue partidas con progresión GBA de partidas legacy. Sin conversión automática ni alteración de guardados.
- Tres pruebas de dominio aprobadas en módulo Go aislado; añadidas pruebas de la API real para combate básico del compañero, reparto, idempotencia y reanudación (ejecución completa pendiente). Movimientos originales, reclutamiento y retiro de Goja pendientes.

## 2026-12-13 — Corregir mapa europeo de la primera mañana

- La evidencia local sitúa formación, amanecer exterior, buzón y carta en mapa nativo 9, grupos 16–19, no mapa 10. Verifica punteros y techos de registros antes de recuperar mensajes alineados de cinco idiomas, aun cuando el decodificador de script completo no pueda certificar el tramo.
- Índice de traducción acotado por checkpoint, sin coincidencia difusa ni sustituciones inventadas; conserva el interior ya reconocido. Informe compacto por escena y regresiones de punteros inválidos.

## 2026-12-13 — Revisiones locales independientes de la referencia GBA

- El instalador de historia deja intacta la copia de pmd-red 69fd3c11 utilizada por las extracciones anteriores e instala ce5a84a en una carpeta identificada por SHA. Reutiliza una copia histórica solo si coincide y está limpia.
- Compiladores de base, derrota y Onda Trueno resuelven la misma ruta y validan revisión limpia. Prueba de selección de ruta añadida. No requiere mover manualmente la decompilación ni cambiar los catálogos.

## 2026-12-13 — Vista de misión de Monte Acero

- El tablón y su miniatura utilizan la entrada original `MT_STEEL_ENTRY` (D03P01) en WebP, no el atlas de terrenos. Si falta el recurso se informa en lugar de mostrar un atlas.
- Instalación selectiva local: `node tools/mystery-dungeon/repair-explorers-story-assets.mjs --mt-steel-preview`; conserva quiz, audio, atlas y partidas, registra la entrada en el manifiesto. El reparador general incorpora también el mapa final de Monte Acero.
- La nueva misión muestra «Nuevo rescate disponible» en lugar del mensaje del rescate anterior. Prueba de regresión añadida; render y build local pendientes.

## 2026-12-13 — Buzón interactivo y primera salida de rescate

- Tras la llegada de Pelipper, el checkpoint 10 requiere caminar al buzón y abrir la carta; el compañero muestra su recordatorio extraído de GS9 g19.
- Aceptada la carta, la salida sur inicia Onda Trueno sin presentar el tablón multijugador ni accesos de ciudad/reserva. Se mantienen los checkpoints y validación del servidor; la selección de destino y entrada cinematográfica original aún no están reproducidas.

## 2026-12-13 — Secuencia original de la primera mañana

- Los checkpoints 3–10 en idiomas originales no pueden progresar mediante resúmenes inventados cuando falta el paquete local; muestran diagnóstico y conservan el checkpoint.
- Paquete v3 conserva modo de narración oscura, carta, pensamiento, aviso y conversación, separa los mensajes internos y evita reiniciar la misma toma al avanzar texto. Posiciones de primera mañana, buzón y carta derivadas de GS9 g18/g20.
- Instalador conjunto `gba:story:install` y comprobación de cobertura española. Se extrae también el recordatorio GS9 g19 para conectar la interacción del buzón.

## 2026-12-13 — Corrección de referencia de catálogos GBA

- El instalador valida la revisión `69fd3c11cb8d90fc727984344ef5f3e90226f2c8` utilizada por los extractores de mecánicas, en lugar de la revisión de referencia narrativa.
- La importación de movimientos usa los archivos de la revisión fijada y comprueba sus hashes Git; no altera el checkout local de historia ni sobrescribe catálogos o partidas existentes.
- Los errores de procedencia indican esquema y commit detectados y esperados. Pendiente de revalidación con la ROM local del propietario.

## 2026-12-13 — Escala y desplazamiento en refugio y plaza

- Refugio: cámara más alejada (256 píxeles de altura de referencia frente a 160), paso interpolado de 145 ms con ciclo de caminata continuo, sin reinicios por repetición del teclado.
- Plaza: elimina la ampliación artificial hasta 8× de los sprites, mantiene tamaño nativo y pivote de celda, cámara y actor sincronizados a 150 ms; zoom de exploración reducido.
- Movimiento por tecla mantenida, pad táctil y mando; solo consume intervalo cuando se envía una solicitud, conserva colisiones y posición autoritativas del servidor. Orden visual por fila.

## 2026-12-13 — Legibilidad del HUD de mazmorra

- Panel de equipo ampliado de 190 a 300 px en escritorio (hasta 250 px en móvil), retratos y texto mayores, barras de PS/EXP/saciedad de 8 px.
- Estilos compartidos con prioridad sobre la versión compacta de los paquetes locales existentes; sin reinstalar recursos ni modificar datos de partida. Altura limitada y scroll interno para equipos grandes.

## 2026-12-13 — Instalación conjunta de catálogos GBA

- `gba:catalogs:install` prepara especies, movimientos, desplazamiento, tipos y pesos desde la ROM local y referencia fijada, conserva catálogos existentes y comprueba hashes y procedencia.
- El arranque Windows autodetecta el conjunto local completo cuando no hay variables explícitas. Los archivos privados no se publican.
- La progresión nativa se admite para partidas nuevas; las existentes mantienen su modelo y digest. Configurar los cinco archivos no habilita por sí solo todos los pilotos de combate/movimiento.

## 2026-12-13 — Publicación selectiva del audio optimizado de Monte Acero

- Instalación local confirmada (6/6 pruebas del índice); pista 120 disponible y verificada por manifiesto.
- Comando de publicación desde el equipo propietario: valida Opus estéreo, tamaño, hash y bitrate; publica únicamente pista 120 y dos metadatos mediante worktree aislado y push no forzado. Solo para recursos autorizados para redistribución.
- No se incluyen WAV, ROM, partidas ni otros recursos locales. El binario aún requiere ejecución en el equipo que lo contiene.

## 2026-12-13 — Corrección y diagnóstico del índice WebM

- Respeta los IDs solicitados también en WebM, incluidos nombres numéricos dobles, y evita validar archivos ajenos a la solicitud.
- Busca fuentes numéricas en subcarpetas acotadas de las carpetas de exportación; informa rutas consultadas y pistas ausentes. No introduce música de reemplazo.
- Regresión adicional para carpetas anidadas y duplicados.

## 2026-12-13 — Corrige descubrimiento de audio 120

- Ambos índices locales WAV/WebM aceptan Monte Acero (ID 120).
- El exportador pasa sus IDs solicitados al índice, evitando descartar nuevas pistas o validar archivos ajenos a una reparación concreta.
- Regresión para nombres numéricos, selección explícita y archivos no relacionados. Segunda ejecución local: sprites y build Vite aprobados; audio pendiente de revalidación.

## 2026-12-13 — Reparación del instalador de Monte Acero

- Ante sprites PMDO ausentes, se intenta decodificación local de Walk GBA y se registra la procedencia, sin inventar animaciones de combate o retratos.
- El reparador de audio admite `--mt-steel` para la pista 120 y la trata como BGM.
- Documenta evidencia local 158/158 y Go aprobados, errores de Diglett y pnpm, y referencias audiovisuales públicas para el capítulo.

## 2026-12-13 — Admisión de Monte Acero en campaña

- Habilita la siguiente expedición tras completar los cinco checkpoints de Cueva Onda Trueno, conservando estadísticas, movimientos e inventario; reintento de Monte Acero separado del primer rescate.
- Tablón y cliente de expedición admiten Monte Acero de nueve pisos, terrenos 39/40/64 y música 120. Se conecta la confirmación de encuentros de Skarmory y Magnemite al motor autoritativo.
- Reparador de recursos `--mt-steel --rom` instala los tres atlas locales y sprites. Los diálogos de jefe y transición de campaña son provisionales; el regreso de Diglett no avanza automáticamente a otra mazmorra.

## 2026-12-13 — Monedero de equipo y regreso de Cueva Onda Trueno

- Los 500 Poké de la segunda misión se acreditan al saldo persistente de equipo exactamente una vez; migración aditiva de recibos antiguos y límite original de 99.999 Poké.
- El refugio muestra el saldo. Las tiendas todavía no están conectadas al monedero.
- Se amplía el paquete local de Cueva Onda Trueno a los checkpoints 11–15, incluyendo el regreso a la base, amanecer y conversación de buzón, con tres variantes.
- Pruebas de límites y duplicación de dinero añadidas.

## 2026-12-13 — Recompensas utilizables de Cueva Onda Trueno

- Entrega de Semilla Revivir y Baya Safre en transacción con el checkpoint; recuperación del excedente y migración de recibos antiguos desde la reserva.
- La Semilla Revivir se activa automáticamente al final del turno de derrota del líder o compañero, restaura PS y se transforma en Semilla Normal. El líder recupera hambre; no se implementan aún IQ, objetos equipados o pegajosos, ni consumo manual de Semilla Normal.
- Se amplía el protocolo, el inventario y la interfaz de reserva. Los 500 Poké continúan registrados como recibo, no como saldo gastable.

## 2026-12-13 — Localización B24P de los primeros checkpoints

- Instalador de traducciones ES/DE/FR/IT por coincidencia exacta de mensajes ingleses y argumentos dentro de los encabezados verificados de la base.
- Se instala un checkpoint solamente si todas sus páginas, variantes y elecciones tienen traducción única; los ambiguos quedan en el informe y conservan la presentación provisional.
- Cliente consume paquetes localizados por checkpoint. Pruebas de coincidencia y rechazo añadidas; extracción real requiere ROM local.

## 2026-12-13 — Escenas de rescate de Magnemite

- Compila la conversación de GS181 g1 y cinco mensajes de GS180 g3 para las dos ramas del compañero; integra los checkpoints 11–12 y los identificadores de recompensas del script.
- Sustituye posiciones relativas aproximadas por coordenadas de las seis entidades y cuatro entidades de los mapas originales, sin afirmar movimiento nativo exacto.
- Oculta el diálogo durante carga, movimiento y espera; evita programar callbacks obsoletos al cambiar de escena.

## 2026-12-13 — Decisiones de formación y primera misión

- Las dos decisiones GS9 g17/g20 presentan sus opciones extraídas, ramas negativas y repetición de pregunta, sin avanzar el checkpoint hasta aceptar y finalizar el diálogo.
- Tres variantes nativas, navegación teclado/mando/táctil, temporización de esperas explícitas y sustituciones de nombre de Caterpie y especie del héroe.
- Paquete local v2; regenerar con `npm run gba:base:install-local`. Los paquetes anteriores se rechazan y mantienen el fallback.

## 2026-12-13 — Diálogos locales de llegada a la base y primera misión

- Compilador de las escenas GS9 g17/g18/g20 y GS12 g3, con tres variantes de compañero y proyección de retratos/esperas.
- Integración en los checkpoints 3–10 de la campaña, sin modificar esquema ni reiniciar partidas; nombre de equipo al final de su secuencia.
- Ruta positiva de las decisiones, texto inglés local; elecciones negativas, localización ROM y tiempos nativos todavía pendientes.
- Corrección del tipo de formato Ogg en el reproductor de audio.

## 2026-12-13 — Variantes nativas y recursos de reunión

- Selección de diálogo según sTalkKindTable: Squirtle/Totodile usan caso 1; demás especies usan la rama por defecto de estas escenas.
- La derrota espera la confirmación del último mensaje antes de mover los actores hacia los enlaces de salida y solicitar reintento.
- Instalador local de audio Ogg/Opus y retratos WebP auditados; el reproductor utiliza Ogg con fallback a audio anterior.

## 2026-12-13 — Retorno tras derrota en Bosque Menudo

- Se conecta una escena de derrota al flujo productivo de campaña antes de solicitar reintento al servidor Go, con retorno a partidas y control de teclado/mando.
- El compilador local recupera 11 mensajes por variante del GS178 g2 de la referencia fijada; no versiona diálogo original. El parser se comprobó contra el archivo de referencia.
- El renderer reutiliza mapa y sprites existentes, con poses y salida aproximadas. Español y portugués usan diálogo provisional, pendiente de decodificación ROM.

## 2026-12-13 — Recuperación de recompensas reservadas

- Se añade la transferencia autoritativa de bayas reservadas a la bolsa con control de capacidad, transacción y protección frente a duplicados.
- Se incorpora acceso desde el refugio y respuesta WebSocket; no es todavía el almacén original de Kangaskhan.
- Se evita repetir la secuencia final si falla el envío del checkpoint y se preservan saltos de línea de diálogos locales. Se añade prueba de recuperación.

## 2026-12-13 — Entrega de bayas e integración de inventario

- Entrega transaccional de las tres bayas de reunión a la bolsa, con protección idempotente y reserva persistente del excedente.
- Se admite consumo de Aranja (hasta 100 PS), Meloc (veneno) y Safre (quemadura), utilizando el estado de combate existente; se mantiene la regla actual de no consumir si no hay efecto.
- Se amplía el protocolo de expediciones y se añaden pruebas de concesión y comandos. Se actualiza la plantilla local de interfaz; regeneración del paquete local pendiente.

## 2026-12-13 — Registro de recompensas y retratos de reunión

- Go persiste un recibo de las tres recompensas originales al concluir la reunión, en la misma transacción que el checkpoint. Aún no se incorporan a la bolsa utilizable.
- El compilador conserva parámetros de retrato y el cliente consulta expresiones semánticas disponibles, con fallback al retrato normal.
- La descarga del paquete local puede reintentarse y dispone de timeout.

## 2026-12-13 — Cierre cinematográfico y audio concurrente

- La reunión reproduce la ventana posterior al último mensaje antes de avanzar el checkpoint, sin cambiar guardados.
- Se proyectan rotaciones hacia enlaces y se separan canales de efectos de escena de los sonidos de interfaz. Se valida el paquete europeo completo y se evita repetir cues en límites de ventanas.
- Se añade una regresión de rotaciones. La temporización nativa y recompensas siguen pendientes.

## 2026-12-13 — Proyección temporal de la reunión en campaña

- El compilador incluye fases de mensajes, movimientos, eliminaciones y efectos seleccionados del replay concurrente. Exporta los cinco idiomas europeos.
- El renderer de campaña reproduce ventanas entre mensajes y bloquea avance mientras se cargan recursos o se completa la ventana. Mantiene checkpoints existentes.
- Se incorpora prueba de contrato del compilador. Los tiempos y anclajes siguen siendo hipótesis, no una certificación de ROM.

## 2026-12-13 — Paquete local de diálogos de reunión

- Se añade compilación local de 19 mensajes por variante desde la ROM B24P, en español e inglés, con validación de controles y sin versionar textos extraídos.
- El cliente de campaña consume el paquete opcional y pagina los mensajes dentro de los tres checkpoints existentes. No concede objetos ni altera guardados por página.
- La distribución 7/7/5 y la variante predeterminada son provisionales; no se afirma paridad de movimiento, tiempos ni recompensas.

## 2026-12-13 — Seguridad de progresión y ciclo de escenas

- El servidor exige el nombramiento del equipo antes de avanzar y rechaza comandos de historia desconocidos.
- El cliente descarta notificaciones de controladores cinematográficos obsoletos al cambiar de escena o reintentar; limpia los avisos de error al recuperar recursos.
- No se modifica el contrato de checkpoints ni se certifica la reunión original.

## 2026-12-13 — Continuidad de Butterfree y evidencia local

- El adaptador productivo valida entradas, mantiene la posición final de llegada y reproduce la reacción direccional de Butterfree durante el cierre de la escena.
- Se añaden pruebas de regresión y se registra la auditoría local B24P; la sincronización nativa y la certificación visual siguen pendientes.

## 2026-12-13 — Primer corte jugable del despertar GBA

- El cliente productivo ejecuta esperas, orientaciones, llegada de Butterfree y salida de ambos protagonistas basadas en GS178. Conserva el contrato de creación de campaña existente y reporta los límites de fidelidad en PARITY.md.
- Se conecta la reproducción de cues identificados y se añade un sincronizador local de audio que conserva mapas, retratos y sprites. Se actualiza la plantilla y el manifiesto de despertar.
- Se añaden pruebas del módulo servido y verificación HTTP en CI. No se declara paridad visual ni sonora con la ROM europea hasta comprobarla.

## 2026-12-13 — Agente de desarrollo con paridad GBA

- Se añade el agente y skill explorers-gba-parity, con alcance obligatorio desde el despertar, integración productiva, comparación con ROM y registro de evidencias por bloque.
- Se actualizan el agente de instalación y AGENTS.md para aplicar la guía de paridad automáticamente según la tarea; no se modifica el runtime.

## 2026-12-13 — Paridad desde el despertar: configuración productiva

- Se habilita la lectura de rutas de catálogos GBA en server/.env y el lanzador; el arranque informa cuáles se configuraron y falla si el archivo no existe.
- Se establece el despertar como inicio del alcance obligatorio de paridad y se documentan divergencias de la campaña real. No se certifica ni se activa automáticamente una cinemática.

## 2026-12-13 — Recuperación de herramientas de paridad GBA

- Se recupera el directorio histórico de herramientas de extracción, mapas, actores, audio, cinemáticas, navegación, auditorías y pruebas, con sus referencias de preview.
- Se ajustan dependencias y rutas al repositorio independiente, se recuperan comandos npm y se protegen las salidas locales. No se modifica el motor productivo ni se activa una escena sin validación ROM.

## 2026-12-13 — Pruebas históricas integradas en la estructura del servidor

- Se traslada la suite TypeScript de referencia, con sus fixtures, migraciones y pruebas, desde `tests/compat/` a `server/test/compat/`, sin eliminar sus casos históricos.
- Se actualizan CI, documentación y prueba de arquitectura. La distribución del backend copia únicamente `server/src/` y excluye `server/test/`.
- Se elimina la carpeta de pruebas versionada en la raíz; el arranque local no cambia.

## 2026-12-13 — Separacion de codigo fuente y pruebas Go

- Todo el codigo del servidor vive en `server/src/`; las pruebas se separan en `server/test/unit/` y `server/test/integration/`, manteniendo los contextos.
- Los tests externos importan APIs reales de los paquetes; no se duplican implementaciones ni se cambia el esquema de PostgreSQL.
- Se actualizan el lanzador, Dockerfile, CI y documentacion al nuevo punto de entrada `go run ./server/src`. La distribucion usa una ruta web absoluta.

## 2026-12-13 — Backend Go organizado por contexto

- Separación en paquetes internos de aplicación, autenticación, campañas, expediciones, generación de pisos, combate, plaza, persistencia, configuración y protocolo.
- Assets embebidos y pruebas trasladados a sus paquetes propietarios; esquema PostgreSQL y reglas de expedición sin cambios.
- Se conserva `npm start`, `go run ./server`, las rutas HTTP/WebSocket y la configuración independiente de cliente y servidor.

## 2026-12-12 — Cliente y pruebas propios de Explorers

- La entrada web y el historial de noticias se centran en Explorers.
- La suite histórica conserva las reglas propias de Explorers y sus casos de campaña, mapas, plaza y combate.

## 2026-12-12 — Generación de pisos y cálculo de daño en Go

- Las salas, los pasillos, las escaleras, las cámaras de rescate y la distribución de agua y lava se generan en Go. Las semillas conservan los mismos mapas tras la actualización.
- La fórmula de daño de Red Rescue se ejecuta en Go y conserva el redondeo y los multiplicadores de la versión anterior.

## 2026-12-12 — Plaza en Go y comprobación del despliegue

- La plaza y las validaciones de comandos de expedición se ejecutan en Go.
- CI ejecuta las pruebas del servidor con PostgreSQL y verifica el arranque de la distribución de Compose con autenticación local.

### Monte Acero — audio de escenas

- Extraer señales FANFARE_PLAY2 y esperas de entrada/reintento y rescate; consumirlas en la entrada productiva con compatibilidad para paquetes antiguos.
- Añadir regresión de variantes; reproducción de señales de cumbre y validación ROM pendientes.
