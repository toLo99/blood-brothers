import './style.css';
import { actualizarDiario, msSiguienteAliento, regenerarAliento } from './core/state';
import { app, type Pantalla } from './ui/app';
import { barraSuperior, navInferior } from './ui/comp';
import { h, tiempo } from './ui/dom';
import { pantallaBanda, pantallaEcos } from './ui/screens/banda';
import { pantallaCampana, pantallaMapa } from './ui/screens/campana';
import { pantallaCiudad, pantallaInvestigacion, pantallaReliquias } from './ui/screens/ciudad';
import { pantallaInicio, pantallaTitulo } from './ui/screens/inicio';
import { pantallaAjustes, pantallaBestiario, pantallaDuelos, pantallaEclipse, pantallaHistoria, pantallaMas } from './ui/screens/mas';
import { pantallaPactos, pantallaTienda } from './ui/screens/pactos';

const PANTALLAS: Record<Pantalla, () => HTMLElement> = {
  titulo: pantallaTitulo, inicio: pantallaInicio, campana: pantallaCampana, mapa: pantallaMapa,
  ciudad: pantallaCiudad, investigacion: pantallaInvestigacion, reliquias: pantallaReliquias,
  banda: pantallaBanda, ecos: pantallaEcos, pactos: pantallaPactos, tienda: pantallaTienda,
  duelos: pantallaDuelos, eclipse: pantallaEclipse, bestiario: pantallaBestiario, historia: pantallaHistoria,
  ajustes: pantallaAjustes, mas: pantallaMas,
};

const raiz = document.getElementById('app')!;

app.render = () => {
  const est = app.est;
  if (!est && app.pantalla !== 'titulo' && app.pantalla !== 'ajustes') app.pantalla = 'titulo';
  if (est && actualizarDiario(est)) app.guardar();
  const sinMarco = app.pantalla === 'titulo' || !est;
  const cuerpo = PANTALLAS[app.pantalla]();
  raiz.replaceChildren(sinMarco ? cuerpo : h('div.marco', barraSuperior(), h('main', cuerpo), navInferior()));
};

// Reloj de Aliento
setInterval(() => {
  const est = app.est;
  if (!est) return;
  const antes = est.jugador.aliento;
  regenerarAliento(est);
  if (est.jugador.aliento !== antes) {
    app.guardar();
    if (!document.querySelector('.modal-fondo, .combate, .dialogo')) app.render();
    return;
  }
  const r = document.getElementById('reloj-aliento');
  if (r) r.textContent = tiempo(msSiguienteAliento(est));
}, 1000);

document.addEventListener('visibilitychange', () => { if (document.hidden) app.guardar(); });

app.render();

// Instalación como app (PWA) y juego sin conexión. Solo en producción y fuera de iframes.
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.top === window.self) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* sin soporte: el juego funciona igual */ });
}
