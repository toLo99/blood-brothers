// Prueba de humo E2E: node scripts/e2e.cjs [url] [carpeta_capturas]. Requiere playwright y `npm run preview`.
const { chromium, devices } = require('playwright');
const D = (process.argv[3] || 'capturas') + '/'; require('fs').mkdirSync(D, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  const errores = [];
  p.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
  await p.goto(process.argv[2] || 'http://localhost:4173');
  await p.screenshot({ path: D + '01_portada.png' });
  await p.click('text=Nueva partida');
  await p.fill('input[type=text]', 'Lía');
  await p.click('.clase >> nth=3');
  await p.screenshot({ path: D + '02_crear.png' });
  await p.click('text=Sellar el pacto');
  await p.waitForTimeout(300);
  await p.screenshot({ path: D + '03_intro.png' });
  await p.click('.modal .cerrar');
  await p.waitForTimeout(300);
  await p.click('text=Ofrenda diaria');
  await p.screenshot({ path: D + '04_inicio.png' });
  await p.click('nav.inferior >> text=Explorar');
  await p.screenshot({ path: D + '05_zonas.png' });
  await p.click('.zona >> nth=0');
  await p.screenshot({ path: D + '06_exp.png' });
  // Recorrer la expedición
  let combates = 0;
  for (let i = 0; i < 30; i++) {
    if (await p.locator('.combate').count()) {
      combates++;
      if (combates === 1) { await p.waitForTimeout(900); await p.screenshot({ path: D + '07_combate.png' }); }
      await p.click('text=Saltar');
      await p.waitForSelector('.fin-combate');
      if (combates === 1) await p.screenshot({ path: D + '08_fin.png' });
      await p.click('.fin-combate .btn'); await p.waitForTimeout(200);
      continue;
    }
    if (await p.locator('.cautivo').count()) {
      await p.screenshot({ path: D + '09_cautivo.png' });
      await p.click('.cautivo .btn >> nth=0'); await p.waitForTimeout(200);
      continue;
    }
    if (await p.locator('.modal-fondo:not(.saliendo) .evento').count()) { await p.click('.evento .btn'); await p.waitForTimeout(250); continue; }
    if (await p.locator('.puerta').count()) { await p.click('.puerta >> nth=0'); await p.waitForTimeout(150); continue; }
    break;
  }
  await p.screenshot({ path: D + '10_tras_exp.png' });
  await p.click('nav.inferior >> text=Banda');
  await p.screenshot({ path: D + '11_banda.png' });
  await p.click('nav.inferior >> text=Ecos');
  await p.screenshot({ path: D + '12_ecos.png' });
  await p.click('.rejilla-cartas .carta >> nth=0');
  await p.waitForTimeout(300);
  await p.screenshot({ path: D + '13_detalle.png' });
  await p.click('.modal .cerrar');
  await p.waitForTimeout(250);
  await p.click('nav.inferior >> text=Pactos');
  await p.screenshot({ path: D + '14_pactos.png' });
  await p.click('.pacto-sangre .btn');
  await p.waitForTimeout(1500);
  await p.screenshot({ path: D + '15_invocacion.png' });
  await p.click('.invocacion .btn');
  await p.waitForTimeout(250);
  await p.click('nav.inferior >> text=Más');
  await p.click('text=La Plaga Gris');
  await p.screenshot({ path: D + '16_plaga.png' });
  await p.click('text=Atacar');
  await p.click('text=Saltar'); await p.waitForSelector('.fin-combate');
  await p.screenshot({ path: D + '17_plaga_fin.png' });
  await p.click('.fin-combate .btn');
  await p.click('nav.inferior >> text=Más'); await p.click('text=Arena');
  await p.screenshot({ path: D + '18_arena.png' });
  await p.click('.rival .btn >> nth=0');
  await p.click('text=Saltar'); await p.waitForSelector('.fin-combate'); await p.click('.fin-combate .btn');
  await p.click('nav.inferior >> text=Más'); await p.click('text=Tienda');
  await p.screenshot({ path: D + '19_tienda.png' });
  await p.click('nav.inferior >> text=Más'); await p.click('text=Bestiario');
  await p.screenshot({ path: D + '20_bestiario.png' });
  await p.click('nav.inferior >> text=Más'); await p.click('text=Ajustes');
  await p.screenshot({ path: D + '21_ajustes.png' });
  // Persistencia
  await p.reload();
  const cont = await p.textContent('.portada');
  console.log('tras recargar:', cont.includes('Continuar'));
  console.log('combates', combates, 'ERRORES:', errores.length ? errores : 'ninguno');
  await b.close();
})().catch((e) => { console.error('FALLO', e); process.exit(1); });
