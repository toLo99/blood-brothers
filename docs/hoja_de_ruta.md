# Hoja de ruta

## Hecho
### v0.1 · Pacto de Ceniza (rama `juego/coleccion`)
- [x] Bucle completo: expedición → combate automático → captura → mejora → zona siguiente.
- [x] 6 clases, 27 Ecos, 8 zonas con guardián, Arena y Plaga Gris.

### v0.3 · Pacto de Ceniza III: El Alba Rota (rama `juego/pacto3`)
- [x] Combate táctico: orden elegido por el jugador, Coro persistente, Brasa, Himnos, oficios, intenciones visibles y cargas de jefe.
- [x] Campaña de 5 capítulos en mapa por capas, con niebla, Heraldos, 6 tipos de nodo y 3 estrellas por capítulo.
- [x] Rito del Pacto con preguntas según el temperamento, ofrendas y confianza.
- [x] Ciudad con 8 edificios productores, 12 investigaciones, forja y reliquias en tres huecos.
- [x] 40 Ecos (13 nuevos), fusión con senda Alba/Ceniza, pactos con destacado semanal y garantías.
- [x] Duelos diarios, Eclipse con vida persistente, tienda y Lonja.
- [x] Historia con escenas de diálogo: prólogo, introducción y cierre de cada capítulo.
- [x] Guardado local, exportar e importar, PWA instalable y sin conexión.
- [x] 25 tests de lógica, simulación de progresión con semilla y prueba E2E que juega el capítulo 1 entero.

## Para un lanzamiento comercial (por orden de impacto)
1. **Arte final.** Es lo que más vende un juego de colección.
   - Ilustración de los 40 Ecos, los 6 jefes, los 6 Custodios y Aurel.
   - Fondos de capítulo y del mapa, logotipo e iconos.
   - Los retratos procedurales sirven de guía de silueta, paleta y tinte de senda.
2. **Música y sonido**: un tema por capítulo, música de combate y de jefe, y efectos de Coro, Himno y pacto.
3. **Primera hora de juego**: tutorial guiado del primer combate (orden, Coro, Brasa) y del primer Rito, con mensajes contextuales la primera vez que aparece cada sistema.
4. **Servidor**:
   - Cuentas y guardado en la nube.
   - Duelos reales entre jugadores y Eclipse compartido por toda la comunidad.
   - Validación de compras.
   - Recomendado: el motor `src/core` es puro y determinista con semilla, así que el servidor puede repetir y validar cada combate.
5. **Compras integradas** (Google Play Billing / Apple IAP) y, si se quiere, anuncios con recompensa (Aliento extra).
6. **Más contenido**:
   - Capítulos 6 y siguientes (la reconstrucción del mundo).
   - Eventos temporales con Ecos de evento.
   - Misiones diarias y semanales.
   - Modo difícil de los capítulos.
7. **Social**: Cofradías (clanes), chat y donaciones de recursos de la ciudad.
8. **Analítica y equilibrio**:
   - Retención D1, D7 y D30.
   - Dónde se atascan los jugadores y uso de cada pacto.
   - Comparar con la curva del bot (`npm run sim`).
9. **Localización**: inglés y portugués, preparando los textos para traducción.
10. **Accesibilidad**: tamaño de texto, modo daltónico para afinidades (los iconos ya ayudan) y vibración opcional.
