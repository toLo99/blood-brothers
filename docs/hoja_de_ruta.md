# Hoja de ruta

## Hecho (v0.1, prototipo completo y jugable)
- [x] Bucle completo: expedición → combate → captura → mejora → zona siguiente.
- [x] 6 clases, 27 Ecos, 8 zonas con guardián, 9 jefes.
- [x] Pactos con probabilidades públicas y garantías; forja (ofrenda, fusión, templado, liberar).
- [x] Arena con rivales generados y Plaga Gris con vida persistente.
- [x] Guardado local, exportar/importar, PWA instalable y sin conexión.
- [x] Tests de lógica, simulación de progresión y prueba E2E en navegador.

## Para un lanzamiento comercial (por orden de impacto)
1. **Arte final**: ilustración de los 27 Ecos, 9 jefes, 6 Custodios, fondos de zona, logotipo e iconos. Es lo que más
   vende un juego de colección. Los retratos procedurales actuales sirven de guía de silueta y paleta para el artista.
2. **Música y sonido**: un tema por zona, música de combate y efectos de impacto y de pacto.
3. **Servidor**: cuentas, guardado en la nube, Arena real entre jugadores, Plaga compartida por toda la comunidad y validación de compras.
   Recomendado: lógica de combate en el servidor (el motor `src/core` ya es puro y portable a Node) para evitar trampas.
4. **Compras integradas** (Google Play Billing / Apple IAP) y, si se quiere, anuncios con recompensa (Aliento extra).
5. **Más contenido**: zonas 9+, eventos temporales, Ecos de evento, historia por capítulos y misiones diarias y semanales.
6. **Social**: Cofradías (clanes), chat y donaciones.
7. **Analítica y equilibrio**: medir retención (D1/D7/D30), dónde se atascan los jugadores y el uso de cada pacto.
8. **Localización**: inglés y portugués, preparando los textos para traducción.
9. **Accesibilidad**: tamaño de texto, modo daltónico para afinidades y vibración opcional.
