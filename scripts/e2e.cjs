// Prueba E2E de Pacto de Ceniza III: node scripts/e2e.cjs [url] [carpeta_capturas]. Requiere playwright y `npm run preview`.
const { chromium, devices } = require('playwright');
const D = (process.argv[3] || 'capturas') + '/'; require('fs').mkdirSync(D, { recursive: true });
const visible = (p, sel) => p.locator(sel).first().isVisible().catch(() => false);

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  const errores = [];
  p.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
  let n = 0;
  const foto = async (nombre) => p.screenshot({ path: `${D}${String(++n).padStart(2, '0')}_${nombre}.png` });

  await p.goto(process.argv[2] || 'http://localhost:4173');
  await p.waitForTimeout(400);
  await foto('portada');
  await p.click('text=Nueva partida');
  await p.fill('input[type=text]', 'Lía');
  await p.click('.clase >> nth=5');
  await foto('crear');
  await p.click('text=Sellar el pacto');
  await p.waitForSelector('.dialogo');
  await foto('prologo');
  for (let i = 0; i < 3; i++) { await p.click('.dialogo'); await p.waitForTimeout(80); }
  await p.click('.dialogo-saltar');
  await p.waitForTimeout(200);
  await p.click('text=Ofrenda diaria');
  await foto('inicio');

  // ---- Campaña: capítulo 1
  await p.click('nav.inferior >> text=Campaña');
  await foto('capitulos');
  await p.click('.zona >> nth=0');
  await p.waitForTimeout(250);
  await foto('detalle_capitulo');
  await p.click('text=Partir');
  await p.waitForSelector('.dialogo');
  await foto('intro_cap1');
  await p.click('.dialogo-saltar');
  await p.waitForSelector('.mapa');
  await foto('mapa');

  let combates = 0, ritos = 0, eventos = 0, pasos = 0;
  for (let guardia = 0; guardia < 120; guardia++) {
    if (await visible(p, '.dialogo')) { await p.click('.dialogo-saltar'); await p.waitForTimeout(150); continue; }
    if (await visible(p, '.combate')) {
      combates++;
      if (await visible(p, '.fin-combate')) {
        if (combates <= 2) await foto('fin_combate');
        console.log('  fin de combate:', (await p.locator('.fin-combate h2').textContent()), '·', await p.locator('.combate-titulo span').first().textContent());
        await p.click('.fin-combate .btn'); await p.waitForTimeout(250); continue;
      }
      if (combates === 1) {
        // Ronda manual: abrir menú de un aliado, atacar a un enemigo, revisar previsualización y lanzar.
        await p.waitForTimeout(300);
        await foto('combate');
        await p.click('.unidad.aliado >> nth=1');
        await p.waitForTimeout(150);
        await foto('menu_acciones');
        await p.click('.menu-botones .btn >> nth=0');
        if (await visible(p, '.unidad.apuntable')) await p.click('.unidad.apuntable >> nth=0');
        await p.click('.unidad.aliado >> nth=0');
        await p.click('.menu-botones .btn >> nth=0');
        if (await visible(p, '.unidad.apuntable')) await p.click('.unidad.apuntable >> nth=0');
        await foto('plan');
        await p.click('text=¡Adelante!');
        await p.waitForTimeout(700);
        await foto('animacion');
      }
      // El resto en automático a máxima velocidad
      if (await visible(p, 'button:has-text("▶ Auto")')) {
        while (!(await visible(p, 'button:has-text("×4")'))) await p.click('.pie-combate button:has-text("×")');
        await p.click('button:has-text("▶ Auto")');
      }
      await p.waitForSelector('.fin-combate', { timeout: 120000 });
      continue;
    }
    if (await visible(p, '.modal.rito')) {
      ritos++;
      if (ritos === 1) await foto('rito');
      if (await visible(p, '.respuesta')) { await p.click('.respuesta >> nth=0'); await p.waitForTimeout(120); continue; }
      if (await visible(p, 'button:has-text("Sellar el pacto")')) {
        if (ritos === 1) await foto('rito_ofrenda');
        await p.click('button:has-text("Sellar el pacto")');
        await p.waitForTimeout(1200);
        if (ritos === 1) await foto('rito_final');
        await p.click('.rito-final .btn'); await p.waitForTimeout(200); continue;
      }
    }
    if (await visible(p, '.modal-fondo:not(.saliendo) .resultado')) {
      if (combates === 1) await foto('botin');
      console.log('  resultado:', (await p.locator('.modal-fondo:not(.saliendo) .resultado h2').textContent()));
      await p.click('.modal-fondo:not(.saliendo) .resultado .btn'); await p.waitForTimeout(250); continue;
    }
    if (await visible(p, '.modal-fondo:not(.saliendo) .evento')) {
      eventos++;
      if (eventos === 1) await foto('evento');
      await p.click('.modal-fondo:not(.saliendo) .evento .btn'); await p.waitForTimeout(250); continue;
    }
    if (await visible(p, '.nodo.alcanzable')) {
      // Avanza hacia el Bastión: el nodo alcanzable más alto en pantalla
      const nodos = await p.locator('.nodo.alcanzable').all();
      let mejor = nodos[0], y = Infinity;
      for (const x of nodos) { const bb = await x.boundingBox(); if (bb && bb.y < y) { y = bb.y; mejor = x; } }
      await mejor.click();
      pasos++;
      if (pasos === 3) { await p.waitForTimeout(200); await foto('mapa_avance'); }
      await p.waitForTimeout(250);
      continue;
    }
    break;
  }
  await p.waitForTimeout(300);
  await foto('tras_campana');
  console.log(`Campaña: ${pasos} pasos, ${combates} vistas de combate, ${ritos} pasos de Rito, ${eventos} eventos`);

  // ---- Ciudad
  await p.click('nav.inferior >> text=Ciudad');
  await foto('ciudad');
  const construir = p.locator('.edificio .btn:not([disabled])').first();
  if (await construir.count()) { await construir.click(); await p.waitForTimeout(200); }
  await p.click('text=Investigación');
  await foto('investigacion');
  await p.click('text=‹ Ciudad');
  await p.click('text=Forja y reliquias');
  await p.click('.tarjeta .btn >> text=Al azar');
  await p.waitForTimeout(300);
  await foto('forja');
  await p.click('.modal .cerrar'); await p.waitForTimeout(250);

  // ---- Banda y Ecos
  await p.click('nav.inferior >> text=Banda');
  await foto('banda');
  await p.click('text=❖ Ecos');
  await p.click('.rejilla-cartas .carta >> nth=0');
  await p.waitForTimeout(300);
  await foto('detalle_eco');
  await p.click('.modal .cerrar'); await p.waitForTimeout(250);

  // ---- Pactos
  await p.click('nav.inferior >> text=Pactos');
  await foto('pactos');
  await p.click('.pacto-diario .btn');
  await p.waitForTimeout(1200);
  await foto('pacto_revelado');
  await p.click('.invocacion .btn'); await p.waitForTimeout(250);

  // ---- Duelos y Eclipse
  await p.click('nav.inferior >> text=Más');
  await foto('mas');
  await p.click('text=Duelos');
  await foto('duelos');
  await p.click('.rival .btn >> nth=0');
  await p.waitForSelector('.combate');
  if (await visible(p, 'button:has-text("▶ Auto")')) await p.click('button:has-text("▶ Auto")');
  await p.waitForSelector('.fin-combate', { timeout: 120000 });
  await p.click('.fin-combate .btn'); await p.waitForTimeout(300);
  await foto('duelo_resultado');
  await p.click('.modal .cerrar'); await p.waitForTimeout(250);
  await p.click('nav.inferior >> text=Más');
  await p.click('text=Eclipse');
  await foto('eclipse');
  await p.click('nav.inferior >> text=Más');
  await p.click('text=Tienda');
  await foto('tienda');
  await p.click('nav.inferior >> text=Más');
  await p.click('text=Bestiario');
  await foto('bestiario');
  await p.click('nav.inferior >> text=Más');
  await p.click('text=Historia');
  await foto('historia');
  await p.click('nav.inferior >> text=Inicio');
  await foto('inicio_final');

  const estado = await p.evaluate(() => JSON.parse(localStorage.getItem('pacto_de_ceniza_III_v1')));
  console.log(`Estado: nivel ${estado.jugador.nivel}, ecos ${estado.ecos.length}, capítulos ${JSON.stringify(Object.fromEntries(Object.entries(estado.capitulos).map(([k, v]) => [k, v.superado])))}`);
  console.log(errores.length ? 'ERRORES:\n' + errores.join('\n') : 'Sin errores de consola.');
  await b.close();
  process.exit(errores.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
