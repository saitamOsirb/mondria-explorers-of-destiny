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
