# Pacto de Ceniza III: El Alba Rota

RPG gótico **original** para móvil. Es la tercera entrega de la saga Pacto de Ceniza.

Ha amanecido sobre Vela Gris después de cien años, pero el sol sale agrietado. Alguien está segando la luz y tú, el
Custodio, sales de la ciudad para recuperarla. Te acompañan Aurel y una banda de **Ecos**: recuerdos con forma de criatura.

Lo que trae el III:
- **Combate táctico.** Tú eliges el orden y la acción de cada unidad. Encadenar afinidades sube el **Coro** y los
  golpes cargan la **Brasa** del Custodio. Las intenciones del enemigo se ven antes de actuar.
- **Campaña en mapa** con niebla de guerra y **Heraldos** que te persiguen.
- **Rito del Pacto:** para que un Eco se una a ti hay que convencerlo, no basta con capturarlo.
- **Ciudad que se reconstruye** y **árbol de investigación**.
- **Reliquias** que se forjan y se mejoran.
- **Fusión con dos sendas** (Alba o Ceniza).
- **Pactos** con un destacado semanal, **duelos** y el **Eclipse**, un jefe de vida persistente.

La rama `main` contiene la última entrega. Cada versión publicada queda marcada con una etiqueta:

| Etiqueta | Contenido |
|---|---|
| `v0.1` | Pacto de Ceniza: combate automático, expediciones y captura con velas. |
| `v0.3` | Pacto de Ceniza III: El Alba Rota. Es la versión actual de `main`. |

Para jugar a una versión anterior: `git checkout v0.1`.

## Regla de oro
Las mecánicas del género son libres. El nombre, el mundo, los personajes, el arte y los textos son **100 % propios**.
No se copia ni se imita ningún juego existente.

## Jugar en local
```bash
npm install
npm run dev        # servidor de desarrollo en http://localhost:5173
npm run build      # comprueba los tipos y genera dist/ (web estática, instalable como app)
npm run preview    # sirve dist/ en http://localhost:4173
```

## Web pública
**https://tolo99.github.io/blood-brothers/** (GitHub Pages): portada del juego y, en `/jugar/`, el juego completo.
Se publica sola con cada cambio en `main` (`.github/workflows/web.yml`).
```bash
npm run portada                        # portada en modo desarrollo
npm run sitio                          # genera sitio/: la portada en la raíz y el juego en sitio/jugar/
npx vite preview --outDir sitio        # sirve sitio/ en http://localhost:4173
```

## Comprobar
```bash
npm test                          # 25 tests de la lógica (Vitest)
npm run sim                       # bot que juega dos semanas y mide la curva de dificultad
SEMILLA=7 npm run sim             # la misma simulación con otra semilla
npm run build && npm run preview &
node scripts/e2e.cjs              # recorrido completo en un móvil emulado (Playwright); capturas en capturas/
node scripts/e2e.cjs http://localhost:4173 /ruta/capturas   # URL y carpeta de capturas a elegir
```
La prueba E2E crea una partida y juega el capítulo 1 entero: combate manual y automático, Rito y eventos. Después
recorre la ciudad, la forja, la banda, los pactos, los duelos, el Eclipse, la tienda, el bestiario y la historia.
Al final lista los errores que haya registrado la consola del navegador.

## Estructura
```
src/core/        lógica pura, sin DOM, determinista (Rng con semilla) y testeable
  data.ts        todos los números de equilibrio: Ecos, cantos, clases, capítulos, edificios, investigación, pactos
  tactico.ts     motor de combate: orden, Coro, Brasa, intenciones, estados e IA enemiga
  campana.ts     mapa por capas, Heraldos, encuentros, recompensas y estrellas
  rito.ts        Rito del Pacto (preguntas por temperamento, ofrendas y sellado)
  ciudad.ts      edificios, producción, investigación, forja y reliquias
  coleccion.ts   ofrenda, fusión con senda, liberar y pactos
  meta.ts        formación, duelos, Eclipse, tienda y Lonja
  state.ts       estado, guardado, Aliento y diario
src/ui/          interfaz: combate interactivo, Rito, diálogos, retratos SVG procedurales y sonido sintetizado
src/ui/screens/  pantallas: inicio, campaña y mapa, ciudad, banda, pactos y más
tests/           tests unitarios de la lógica
scripts/         simulación de progresión (progresion.sim.ts) y prueba E2E (e2e.cjs)
public/          iconos, manifiesto PWA y service worker
portada/         portada pública: «El Pregón de Vela Gris», con retratos y capítulos leídos de src/core
docs/            diseño, publicación y hoja de ruta
```

## Documentación
- `docs/diseno.md`: diseño del III tal como está implementado, la evolución desde la primera entrega y la curva medida.
- `docs/publicar.md`: cómo llevarlo a la web, a Google Play y a la App Store.
- `docs/hoja_de_ruta.md`: qué falta para un lanzamiento comercial.
