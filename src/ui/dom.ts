type Attrs = Record<string, unknown> & { class?: string; style?: string };
type Hijo = Node | string | number | null | undefined | false | Hijo[];

/** Crea un elemento: h('div.clase', {onclick}, hijos...) */
export function h<K extends keyof HTMLElementTagNameMap>(sel: K | `${K}.${string}` | `.${string}`, attrs?: Attrs | Hijo, ...hijos: Hijo[]): HTMLElement {
  const [tag0, ...clases] = sel.split('.');
  const el = document.createElement(tag0 || 'div');
  if (clases.length) el.className = clases.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
    hijos.unshift(attrs as Hijo);
  } else if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
      else if (k === 'class') el.className = [el.className, v].filter(Boolean).join(' ');
      else if (k === 'html') el.innerHTML = String(v);
      else if (k in el && k !== 'style') (el as unknown as Record<string, unknown>)[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  anadir(el, hijos);
  return el;
}

/** Sustituye el contenido de un elemento (admite null/false como h()). */
export function rellenar(el: HTMLElement, ...hijos: Hijo[]) {
  el.replaceChildren();
  anadir(el, hijos);
}

function anadir(el: HTMLElement, hijos: Hijo[]) {
  for (const c of hijos) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) anadir(el, c);
    else el.append(c instanceof Node ? c : String(c));
  }
}

export function svg(html: string, clase = ''): HTMLElement {
  const d = document.createElement('div');
  d.className = `svgwrap ${clase}`;
  d.innerHTML = html;
  return d;
}

export const fmt = (n: number) => Math.round(n).toLocaleString('es-ES');

export function barra(valor: number, max: number, clase = ''): HTMLElement {
  const p = Math.max(0, Math.min(100, (valor / Math.max(1, max)) * 100));
  return h('div.barra', { class: clase }, h('div.relleno', { style: `width:${p}%` }));
}

let toastTimer = 0;
export function toast(msg: string, tipo: 'ok' | 'error' | 'info' = 'info') {
  let t = document.getElementById('toast');
  if (!t) { t = h('div', { id: 'toast' }); document.body.append(t); }
  t.textContent = msg;
  t.className = `visible ${tipo}`;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t!.classList.remove('visible'), 2600);
}

export function modal(contenido: HTMLElement, opciones: { cerrable?: boolean; clase?: string } = {}): () => void {
  const fondo = h('div.modal-fondo', { class: opciones.clase });
  const caja = h('div.modal', contenido);
  const cerrar = () => { fondo.classList.add('saliendo'); setTimeout(() => fondo.remove(), 180); };
  if (opciones.cerrable !== false) {
    fondo.addEventListener('click', (e) => { if (e.target === fondo) cerrar(); });
    caja.prepend(h('button.cerrar', { onclick: cerrar, 'aria-label': 'Cerrar' }, '✕'));
  }
  fondo.append(caja);
  document.body.append(fondo);
  return cerrar;
}

export function confirmar(texto: string, siTexto = 'Aceptar'): Promise<boolean> {
  return new Promise((res) => {
    let cerrar = () => {};
    const fin = (v: boolean) => { cerrar(); res(v); };
    cerrar = modal(h('div.confirmar',
      h('p', texto),
      h('div.fila-botones', h('button.btn.sec', { onclick: () => fin(false) }, 'Cancelar'), h('button.btn', { onclick: () => fin(true) }, siTexto)),
    ), { cerrable: false });
  });
}

export const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function tiempo(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
