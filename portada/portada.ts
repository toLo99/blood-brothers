import '@fontsource/unifrakturmaguntia/latin-400.css';
import '@fontsource/eb-garamond/latin-400.css';
import '@fontsource/eb-garamond/latin-400-italic.css';
import '@fontsource/eb-garamond/latin-600.css';
import './portada.css';
import { AFINIDADES, CAPITULOS, ECOS, RAREZAS } from '../src/core/data';
import { Rng } from '../src/core/rng';
import { plantilla } from '../src/core/stats';
import type { Rareza } from '../src/core/types';
import { retratoEco } from '../src/ui/portrait';

/** Escapa texto antes de meterlo en una cadena HTML. */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n1 = (x: number) => x.toFixed(1);

// ---------------- El grabado: el Alba Rota sobre Vela Gris ----------------
function grabado(): string {
  const rng = new Rng(1205);
  const cx = 600, cy = 292, r = 132;

  // Rayos que se escapan por las grietas (alguno falta: el sol está roto)
  const rayos = Array.from({ length: 22 }, (_, i) => {
    if (i % 5 === 3) return '';
    const a = (i / 22) * Math.PI * 2 + rng.range(-0.05, 0.05), w = rng.range(0.012, 0.03), L = rng.range(420, 640);
    const p = (ang: number, d: number) => `${n1(cx + Math.cos(ang) * d)},${n1(cy + Math.sin(ang) * d)}`;
    return `<polygon points="${p(a - w, r * 0.6)} ${p(a, L)} ${p(a + w, r * 0.6)}" opacity="${n1(rng.range(0.35, 0.8))}"/>`;
  }).join('');

  // Estrellas y ceniza en el cielo
  const cielo = Array.from({ length: 70 }, () => {
    const x = rng.range(0, 1200), y = rng.range(0, 260);
    return `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(rng.range(0.6, 1.8))}" fill="${rng.chance(0.3) ? '#d9b45a' : '#cbbfd0'}" opacity="${n1(rng.range(0.15, 0.55))}"/>`;
  }).join('');

  // Vela Gris: dos capas de tejados y campanarios
  const ciudad = (base: number, color: string, alto: [number, number], torres: number, luces: boolean) => {
    let x = -20, d = '', extra = '';
    while (x < 1220) {
      const w = rng.range(30, 70), h = rng.range(alto[0], alto[1]);
      d += `M${n1(x)} ${base} V${n1(base - h)} L${n1(x + w / 2)} ${n1(base - h - rng.range(8, 26))} L${n1(x + w)} ${n1(base - h)} V${base} Z `;
      if (luces && rng.chance(0.55)) {
        for (let k = 0; k < rng.int(1, 3); k++) {
          extra += `<rect x="${n1(x + rng.range(6, w - 10))}" y="${n1(base - rng.range(10, h - 6))}" width="3.5" height="5" fill="#f0b44a" opacity="${n1(rng.range(0.55, 0.95))}"/>`;
        }
      }
      x += w - rng.range(0, 8);
    }
    for (let t = 0; t < torres; t++) {
      const tx = rng.range(40, 1140), tw = rng.range(30, 44), th = rng.range(alto[1] + 60, alto[1] + 130), top = base - th;
      if (Math.abs(tx - cx) < 120 && luces) continue;
      d += `M${n1(tx)} ${base} V${n1(top)} L${n1(tx + tw / 2)} ${n1(top - tw * 1.4)} L${n1(tx + tw)} ${n1(top)} V${base} Z `;
      // Hueco del campanario con su campana a contraluz
      const ax = tx + tw / 2, ay = top + 22;
      extra += `<path d="M${n1(ax - 9)} ${n1(ay + 18)} V${n1(ay)} A9 9 0 0 1 ${n1(ax + 9)} ${n1(ay)} V${n1(ay + 18)} Z" fill="#7a3220" opacity="${luces ? 0.9 : 0.5}"/>`
        + `<path d="M${n1(ax - 6)} ${n1(ay + 14)} Q${n1(ax - 6)} ${n1(ay + 1)} ${n1(ax)} ${n1(ay)} Q${n1(ax + 6)} ${n1(ay + 1)} ${n1(ax + 6)} ${n1(ay + 14)} Z" fill="${color}"/>`;
    }
    return `<path d="${d}" fill="${color}"/>${extra}`;
  };

  // Ojos de Ecos en la niebla
  const ojos = Array.from({ length: 7 }, (_, i) => {
    const af = Object.values(AFINIDADES)[i % 5];
    const x = 60 + i * 72 + rng.range(-20, 20), y = 508 + rng.range(-14, 22), s = rng.range(0.8, 1.3);
    return `<g fill="${af.color}" filter="url(#g-brillo)" opacity="${n1(rng.range(0.6, 0.95))}"><ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(2.6 * s)}" ry="${n1(3.4 * s)}"/><ellipse cx="${n1(x + 11 * s)}" cy="${n1(y)}" rx="${n1(2.6 * s)}" ry="${n1(3.4 * s)}"/></g>`;
  }).join('');

  const trozo = `${cx + 6},${cy - 18} ${cx + 52},${cy - 170} ${cx + 190},${cy - 120} ${cx + 118},${cy + 14}`;
  const sol = (extra: string) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#g-sol)" ${extra}/>`;

  return `<svg viewBox="0 0 1200 560" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="g-cielo" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0d0a12"/><stop offset=".42" stop-color="#2a1328"/><stop offset=".7" stop-color="#6e2a22"/><stop offset=".86" stop-color="#b54e2a"/><stop offset="1" stop-color="#3a1414"/>
    </linearGradient>
    <radialGradient id="g-sol" cx="42%" cy="40%" r="70%"><stop offset="0" stop-color="#fff6d6"/><stop offset=".45" stop-color="#f7c862"/><stop offset=".85" stop-color="#e0843a"/><stop offset="1" stop-color="#b8542a"/></radialGradient>
    <radialGradient id="g-halo"><stop offset="0" stop-color="#f7c862" stop-opacity=".55"/><stop offset=".5" stop-color="#e0603a" stop-opacity=".16"/><stop offset="1" stop-color="#e0603a" stop-opacity="0"/></radialGradient>
    <linearGradient id="g-niebla" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2230" stop-opacity="0"/><stop offset="1" stop-color="#2a1420" stop-opacity=".9"/></linearGradient>
    <filter id="g-brillo" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="g-difuso" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
    <linearGradient id="g-bruma" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1a26" stop-opacity="0"/><stop offset="1" stop-color="#3a1a26" stop-opacity=".75"/></linearGradient>
    <clipPath id="g-disco"><circle cx="${cx + 20}" cy="${cy - 18}" r="${r + 10}"/></clipPath>
    <clipPath id="g-trozo"><polygon points="${trozo}"/></clipPath>
    <mask id="g-sin-trozo"><rect width="1200" height="560" fill="#fff"/><polygon points="${trozo}" fill="#000"/></mask>
  </defs>
  <rect width="1200" height="560" fill="url(#g-cielo)"/>
  ${cielo}
  <circle cx="${cx}" cy="${cy}" r="330" fill="url(#g-halo)"/>
  <g class="rayos" fill="#f7d488">${rayos}</g>
  <g clip-path="url(#g-disco)"><polygon points="${trozo}" fill="#fff1c0" filter="url(#g-difuso)" opacity=".9"/></g>
  <g mask="url(#g-sin-trozo)">${sol('')}
    <path d="M${cx - 128} ${cy - 30} L${cx - 84} ${cy - 22} L${cx - 70} ${cy - 40} L${cx - 30} ${cy - 26} L${cx + 6} ${cy - 18}" stroke="#6a2416" stroke-width="3.2" fill="none" stroke-linejoin="bevel"/>
    <path d="M${cx + 6} ${cy - 18} L${cx - 14} ${cy + 30} L${cx + 8} ${cy + 64} L${cx - 22} ${cy + 104} L${cx - 12} ${cy + 132}" stroke="#6a2416" stroke-width="3" fill="none" stroke-linejoin="bevel"/>
    <path d="M${cx - 14} ${cy + 30} L${cx - 70} ${cy + 66} L${cx - 96} ${cy + 58}" stroke="#7a2c18" stroke-width="2" fill="none"/>
  </g>
  <g transform="translate(20 -18) rotate(6 ${cx + 100} ${cy - 70})">${sol('clip-path="url(#g-trozo)"')}
    <path d="M${cx + 70} ${cy - 120} L${cx + 96} ${cy - 76} L${cx + 84} ${cy - 40}" stroke="#7a2c18" stroke-width="2" fill="none" clip-path="url(#g-trozo)"/>
  </g>
  <rect y="318" width="1200" height="92" fill="url(#g-bruma)"/>
  ${ciudad(452, '#2c1420', [40, 90], 5, false)}
  <rect y="380" width="1200" height="90" fill="url(#g-niebla)"/>
  ${ciudad(486, '#150b14', [26, 70], 6, true)}
  <path d="M0 470 C160 450 300 492 470 480 C640 468 760 500 900 488 C1030 478 1120 470 1200 476 V560 H0Z" fill="#2a1420" opacity=".85"/>
  ${ojos}
  <path d="M0 560 V530 C180 520 400 540 640 528 C760 520 820 488 900 470 C990 452 1100 456 1200 444 V560Z" fill="#0b070c"/>
  <g fill="#060407">
    <path d="M944 386 C934 386 929 396 931 407 C923 414 920 428 920 442 L912 476 L976 476 L968 442 C968 427 964 414 957 407 C959 396 954 386 944 386 Z"/>
    <rect x="975" y="374" width="3" height="102"/>
    <path d="M1006 420 C1000 420 997 428 999 435 C993 441 991 454 989 478 L1023 478 C1021 454 1019 441 1013 435 C1015 428 1012 420 1006 420 Z"/>
    <path d="M1018 446 L1028 452" stroke="#060407" stroke-width="3"/>
  </g>
  <path d="M931 407 C929 396 934 386 944 386" stroke="#f0b44a" stroke-width="1.3" fill="none" opacity=".6"/>
  <path d="M999 435 C997 428 1000 420 1006 420" stroke="#f0b44a" stroke-width="1.1" fill="none" opacity=".5"/>
  <circle cx="976.5" cy="372" r="4" fill="#f7d488" filter="url(#g-brillo)"/>
  <path d="M1029 450 q6 0 7 10 h-14 q1 -10 7 -10z" fill="#d9b45a" filter="url(#g-brillo)"/>
</svg>`;
}

// ---------------- Bestiario ----------------
const ORDEN: Rareza[] = ['L', 'E', 'R', 'C'];
const CUANTOS: Record<Rareza, number> = { L: 4, E: 4, R: 2, C: 2 };
const destacados = ORDEN.flatMap((r) => ECOS.filter((e) => e.rareza === r)
  .sort((a, b) => Number(!!b.nuevo) - Number(!!a.nuevo)).slice(0, CUANTOS[r]));
const ocultos = ECOS.filter((e) => !destacados.includes(e));

function tarjeta(id: string): string {
  const p = plantilla(id), af = AFINIDADES[p.afinidad], ra = RAREZAS[p.rareza];
  return `<figure class="eco">${retratoEco(id)}<figcaption><b>${esc(p.nombre)}</b><i>«${esc(p.epiteto)}»</i>`
    + `<small style="--af:${af.color}"><span class="rareza" style="--r:${ra.color}">${esc(ra.nombre)}</span> · ${esc(af.nombre)}</small></figcaption></figure>`;
}

// ---------------- Ruta de capítulos ----------------
function capitulo(c: (typeof CAPITULOS)[number]): string {
  const jefe = plantilla(c.jefe);
  return `<li>${retratoEco(c.jefe, { jefe: true })}<div><span class="nivel">Capítulo ${c.num} · nivel ${c.nivel}</span>`
    + `<b>${esc(c.nombre)}</b><p>${esc(c.desc)}</p><span class="jefe">Jefe: ${esc(jefe.nombre)}</span></div></li>`;
}

{
  const lamina = document.getElementById('grabado');
  if (lamina) lamina.innerHTML = grabado();

  const best = document.getElementById('bestiario');
  if (best) best.innerHTML = destacados.map((e) => tarjeta(e.id)).join('');
  const resto = document.getElementById('resto');
  if (resto) {
    resto.innerHTML = `<span class="siluetas">${ocultos.slice(0, 6).map((e) => retratoEco(e.id, { silueta: true })).join('')}</span>`
      + `<span>Y ${ocultos.length} Ecos más esperan en la niebla, ${ECOS.filter((e) => e.nuevo).length} de ellos nuevos en esta edición.</span>`;
  }

  const ruta = document.getElementById('ruta');
  if (ruta) ruta.innerHTML = CAPITULOS.map(capitulo).join('');

  // Tira de capturas: botones y flechas del teclado
  const tira = document.getElementById('tira');
  const mover = (dir: number) => tira?.scrollBy({ left: dir * tira.clientWidth * 0.8, behavior: 'smooth' });
  document.getElementById('ant')?.addEventListener('click', () => mover(-1));
  document.getElementById('sig')?.addEventListener('click', () => mover(1));
  tira?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); mover(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); mover(1); }
  });
}
