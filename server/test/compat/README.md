# Suite histórica de compatibilidad (TypeScript)

Este directorio conserva las reglas, casos de prueba y datos auxiliares del servidor anterior de Explorers. No es un servidor que deba ejecutarse ni instalarse para jugar.

| Carpeta | Contenido |
| --- | --- |
| src/ | Implementación TypeScript de referencia, aislada del runtime Go. |
| test/ | Pruebas históricas de mecánicas, campaña, plaza, rescates, cooperativo y persistencia. |
| fixtures/ | Datos de prueba, como colisiones y disparadores de mapas. |
| migrations/ | SQL histórico para el entorno de compatibilidad; no aplicar a la base de juego. |

La suite histórica prueba principalmente su propio motor de referencia. No equivale a ejecutar las mismas reglas en Go. Al portar una regla a Go, añade pruebas del comportamiento real en `server/test/unit/` o `server/test/integration/` y conserva la referencia hasta demostrar paridad. No confundir las funciones implementadas aquí con las disponibles actualmente en producción.

Desde la raíz del repositorio, con Node y pnpm 10:

```sh
pnpm --dir server/test/compat install --frozen-lockfile
pnpm --dir server/test/compat test
```

Los catálogos originales opcionales se indican mediante variables MONDRIA_PMD_*_JSON con rutas absolutas. Las pruebas SQL deben usar una base de datos desechable mediante DUNGEON_TEST_DATABASE_URL. Nunca usar mondria_explorers para pruebas destructivas.

El servidor de producción vive en server/src/. npm start no necesita las dependencias de esta suite.
