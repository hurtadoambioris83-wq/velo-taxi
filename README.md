# Velo — Prototipo de Aplicación de Taxi

Prototipo web interactivo tipo Uber hecho con **HTML, CSS y JavaScript puro** (sin dependencias externas).

## Demo pública
https://hurtadoambioris83-wq.github.io/velo-taxi/

## Funciones principales
- **Mapa urbano interactivo (`<canvas>`):** Selección de origen y destino por clic o selectores, desplazamiento, zoom y cálculo de rutas por calles (algoritmo de Dijkstra) respetando los puentes sobre el río.
- **Vista Pasajero:** Comparación de categorías (**Velo X**, **Velo Comfort**, **Velo XL**), métodos de pago, búsqueda en tiempo real, PIN de seguridad, chat rápido, calificación con estrellas y propina.
- **Vista Conductor:** Modo **En línea / Offline**, solicitudes entrantes (incluye los pedidos creados en la pestaña Pasajero), control de etapas del viaje y cálculo de ganancias.
- **Historial y temas:** Persistencia local con `localStorage`, repetición de rutas, velocidad de simulación (`1x` / `3x`) y modo claro/oscuro.
