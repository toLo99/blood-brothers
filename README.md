# Pacto de Ceniza

RPG gótico **original** para móvil: colección de criaturas («Ecos»), expediciones por pasos con caminos que se bifurcan,
combate automático por turnos, pactos (gacha con probabilidades públicas), mejora por ofrenda, fusión y templado,
Arena y un jefe de vida compartida (la Plaga Gris).

Proyecto independiente: no tiene relación con rAthena ni con el resto del repositorio. Esta rama nace sin historial.

## Regla de oro
Las mecánicas del género son libres. El nombre, el mundo, los personajes, el arte y los textos son **100 % propios**.
No se copia ni se imita ningún juego existente.

## Jugar en local
```bash
npm install
npm run dev        # servidor de desarrollo en http://localhost:5173
npm run build      # genera dist/ (web estática, instalable como app)
npm run preview    # sirve dist/ en http://localhost:4173
```

## Comprobar
```bash
npm test                                   # tests de la lógica del juego (Vitest)
npm run sim                                # bot que juega la partida entera y mide la curva de dificultad
npm run preview & node scripts/e2e.cjs     # prueba de humo en navegador (Playwright) con capturas en capturas/
```

## Estructura
```
src/core/   lógica pura, sin DOM y testeable: datos, estado, combate, expedición, pactos, forja, arena, Plaga
src/ui/     interfaz: pantallas, reproductor de combate, retratos SVG procedurales y sonido sintetizado
tests/      tests unitarios de la lógica
scripts/    simulación de progresión y prueba E2E
public/     iconos, manifiesto PWA y service worker
docs/       diseño, publicación y hoja de ruta
```

Todos los números de equilibrio (stats, probabilidades, costes y zonas) están en `src/core/data.ts`.

## Documentación
- `docs/diseno.md`: diseño del juego tal como está implementado.
- `docs/publicar.md`: cómo llevarlo a Google Play y App Store.
- `docs/hoja_de_ruta.md`: qué falta para un lanzamiento comercial.
