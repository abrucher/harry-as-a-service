// ---------- portafolios: un solo módulo para los hechos por Harry y los custom ----------
// Reúne en una lista las estrategias Harry de los clientes, las simulaciones guardadas (Harry) y los
// portafolios custom; muestra el detalle de cada uno y lleva al paso del flujo que corresponde para editarlo.
const PF = window.HS;
const pfEl = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const pfAll = (sel) => document.querySelectorAll(sel);
const pfRows = (id) => { const r = dash.data(id); return r.status === 'ok' && Array.isArray(r.data) ? r.data : null; };
const pfSvg = (html) => { const s = pfEl('span'); s.innerHTML = html; return s.firstChild; };
const pfLoc = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['$', ''] });
const pfP1 = pfLoc.format('.1%');
const pfSigno = (v) => (v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : '') + pfP1(v));
const pfN0 = pfLoc.format(',.0f');
const PF_MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const pfMes = (m) => { const s = String(m || ''); return s.length >= 7 ? `${PF_MESES[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}` : '—'; };
const pfJson = (v) => { try { return typeof v === 'string' ? JSON.parse(v) : v; } catch { return null; } };
const pfMonto = (v, m) => (v == null ? '—' : m === 'USD' ? (v >= 1e6 ? `US$ ${pfLoc.format(',.2~f')(v / 1e6)} M` : `US$ ${pfN0(v)}`) : (v >= 1e9 ? `$ ${pfLoc.format(',.1~f')(v / 1e9)} mil MM` : `$ ${pfN0(v / 1e6)} MM`));
const PF_SPARK = '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5l1.9 5 5 1.9-5 1.9-1.9 5-1.9-5-5-1.9 5-1.9z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>';
const PF_TUNE = '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>';
const PF_CHEV = '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6l6 6-6 6"/></svg>';

PF.pfFiltro = PF.pfFiltro || 'todos';
PF.pfSel = PF.pfSel || null;
PF.cPaso = PF.cPaso || 0;

// ---------- datos ----------
const pfClase = (t, m) => { const g = PF.GRUPOS.find((x) => x.id === PF.grupo(t, PF.baseMoneda(m))); return g || { nombre: '—', color: 'var(--color-fg-muted)' }; };

// rendimiento de unos pesos fijos sobre los precios de los últimos n meses (base 100)
function pfRend(pesos, moneda, n = 12) {
  const pr = PF.precios(moneda);
  if (pr.status !== 'ok' || !pesos || !pesos.length) return null;
  const idx = pesos.map((p) => ({ j: pr.tickers.indexOf(p.ticker), w: p.peso })).filter((x) => x.j >= 0);
  if (!idx.length) return null;
  const last = pr.meses.length - 1, i0 = Math.max(0, last - n);
  let v = 100;
  const pts = [{ mes: pr.meses[i0], v }], rets = [];
  for (let i = i0 + 1; i <= last; i++) {
    let s = 0, sw = 0;
    for (const x of idx) { const a = pr.valores[i - 1][x.j], b = pr.valores[i][x.j]; if (a != null && b != null && a > 0) { s += x.w * (b / a - 1); sw += x.w; } }
    const r = sw ? s / sw : 0;
    v *= 1 + r; rets.push(r); pts.push({ mes: pr.meses[i], v });
  }
  const media = d3.mean(rets);
  const vol = rets.length > 1 ? Math.sqrt(d3.sum(rets, (r) => (r - media) ** 2) / (rets.length - 1)) * Math.sqrt(12) : null;
  return { pts, tot: v / 100 - 1, vol };
}
PF.pfRend = pfRend;
const pfRef = (m) => (m === 'CLP' ? 'CFIETFIPSA' : 'SPYM');

// clientes por asignación (carteras propias asignadas a un portafolio simulado o custom)
function pfAsignados(tipo, id) {
  const mc = pfRows('mis_carteras') || [], cl = pfRows('clientes') || [];
  const nom = new Map(cl.map((c) => [String(c.cliente_id), c.nombre]));
  const out = new Map();
  for (const c of mc) {
    const a = PF.asignacionDe ? PF.asignacionDe(c) : null;
    if (a && a.tipo === tipo && a.id === id) out.set(String(c.cliente_id), { id: String(c.cliente_id), nombre: nom.get(String(c.cliente_id)) || 'Cliente', monto: null, cartera: c.nombre });
  }
  return [...out.values()];
}

// todos los portafolios en un mismo formato
function pfItems() {
  const items = [];
  const ca = pfRows('carteras'), po = pfRows('posiciones') || [], cl = pfRows('clientes') || [];
  const nom = new Map(cl.map((c) => [String(c.cliente_id), c.nombre]));
  if (ca) {
    const g = new Map();
    for (const r of ca) { const o = g.get(r.portafolio) || { nombre: r.portafolio, moneda: r.moneda, filas: [] }; o.filas.push(r); g.set(r.portafolio, o); }
    for (const o of g.values()) {
      const ins = new Map(); let tot = 0;
      for (const p of po.filter((x) => x.portafolio === o.nombre)) { const k = p.instrumento; const v = Number(p.monto) || 0; const e = ins.get(k) || { ticker: k, clase: p.clase, monto: 0 }; e.monto += v; tot += v; ins.set(k, e); }
      const pesos = [...ins.values()].map((x) => ({ ticker: x.ticker, clase: x.clase, peso: tot ? x.monto / tot : 0 })).sort((a, b) => b.peso - a.peso);
      const porCli = new Map();
      for (const r of o.filas) { const k = String(r.cliente_id); const e = porCli.get(k) || { id: k, nombre: nom.get(k) || k, monto: 0 }; e.monto += Number(r.monto) || 0; porCli.set(k, e); }
      const w = d3.sum(o.filas, (r) => Number(r.monto) || 0);
      items.push({ key: `harry:${o.nombre}`, tipo: 'harry', origen: 'Harry', nombre: o.nombre, sub: 'Estrategia modelo de Harry', moneda: o.moneda,
        clientes: [...porCli.values()], monto: w, rent: w ? d3.sum(o.filas, (r) => (Number(r.rent_12m) || 0) * (Number(r.monto) || 0)) / w : null, pesos });
    }
  }
  for (const f of pfRows('guardadas') || []) {
    const c = pfJson(f.condiciones) || {}, res = pfJson(f.resultado);
    const perf = res && Array.isArray(res.resumen) ? res.resumen.filter((r) => r.tipo === 'perfil') : [];
    items.push({ key: `sim:${f.id}`, tipo: 'sim', origen: 'Harry', nombre: f.nombre || 'Simulación sin nombre', sub: `Simulado con Harry · ${Number(f.perfiles) || perf.length || '—'} perfiles`, moneda: f.moneda || c.moneda || '—',
      clientes: pfAsignados('simulado', f.id), monto: null, rent: f.mejor_ret != null ? Number(f.mejor_ret) : null, fila: f, cond: c, res });
  }
  for (const p of pfRows('adaptados') || []) {
    const meses = PF.mesesAdaptado ? PF.mesesAdaptado(p) : [];
    const ult = meses.at(-1);
    const pesos = ult ? ult.pesos.map((x) => ({ ticker: x.ticker, peso: x.peso })) : [];
    const r = pfRend(pesos, p.moneda);
    items.push({ key: `custom:${p.id}`, tipo: 'custom', origen: 'Custom', nombre: p.nombre || 'Sin nombre', sub: ult ? `Custom · vigente desde ${pfMes(ult.mes)}` : 'Custom · sin composición', moneda: p.moneda || '—',
      clientes: pfAsignados('adaptado', p.id), monto: null, rent: r ? r.tot : null, pesos, meses, fila: p });
  }
  const orden = { harry: 0, sim: 1, custom: 2 };
  // las estrategias Harry van de menor a mayor riesgo, primero USD
  const PERF = ['Conservador', 'Moderado', 'Balanceado', 'Crecimiento', 'Agresivo'];
  const riesgo = (x) => { const i = PERF.findIndex((p) => x.nombre.includes(p)); return i < 0 ? 99 : i; };
  return items.sort((a, b) => orden[a.tipo] - orden[b.tipo] || (a.tipo === 'harry' ? b.moneda.localeCompare(a.moneda) || riesgo(a) - riesgo(b) : 0) || a.nombre.localeCompare(b.nombre));
}
PF.pfItems = pfItems;

// ---------- piezas visuales ----------
function pfOrigen(it) {
  const b = pfEl('span', 'hs-origen ' + (it.origen === 'Harry' ? 'is-harry' : 'is-custom'));
  b.append(pfSvg(it.origen === 'Harry' ? PF_SPARK : PF_TUNE), document.createTextNode(it.origen === 'Harry' ? 'Harry' : 'Custom'));
  return b;
}
function pfBarra(pesos, moneda) {
  const bar = pfEl('div', 'hs-cli-bar');
  bar.setAttribute('role', 'img');
  bar.setAttribute('aria-label', 'Composición: ' + pesos.map((x) => `${x.ticker} ${pfP1(x.peso)}`).join(', '));
  for (const x of pesos) { const i = pfEl('i'); i.style.width = `${x.peso * 100}%`; i.style.backgroundColor = pfClase(x.ticker, moneda).color; i.title = `${x.ticker} ${pfP1(x.peso)}`; bar.appendChild(i); }
  return bar;
}
function pfResumen(el, datos) {
  el.replaceChildren();
  for (const d of datos) {
    const b = pfEl(d.click ? 'button' : 'div', 'hs-res-i' + (d.on ? ' is-sel' : ''));
    if (d.click) { b.type = 'button'; b.onclick = d.click; }
    const i = pfEl('span', 'hs-res-ico'); i.setAttribute('aria-hidden', 'true'); i.appendChild(pfSvg(`<svg viewBox="0 0 24 24" focusable="false">${d.ico}</svg>`));
    const t = pfEl('span', 'hs-res-t'); t.append(pfEl('b', d.neg ? 'is-neg' : null, d.num), pfEl('span', null, d.label));
    b.append(i, t);
    if (d.click) b.appendChild(pfSvg(PF_CHEV.replace('hs-ico', 'hs-ico hs-res-go')));
    el.appendChild(b);
  }
}
const PF_ICO = {
  todos: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9.5h17"/><path d="M9 9.5V20"/>',
  harry: '<path d="M12 3.5l1.9 5 5 1.9-5 1.9-1.9 5-1.9-5-5-1.9 5-1.9z"/>',
  custom: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  cli: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4"/><path d="M18 14.8c2 .7 3.2 2.4 3.5 5.2"/>',
  ins: '<path d="M11 3.5a8.5 8.5 0 1 0 9.5 9.5H11z"/><path d="M14 2.5A7.5 7.5 0 0 1 21.5 10H14z"/>',
  rent: '<path d="M4 16l5-5 4 3 7-8"/><path d="M15 6h5v5"/>',
  aum: '<path d="M4 20h16"/><path d="M6 16V10"/><path d="M10 16V6"/><path d="M14 16v-4"/><path d="M18 16V8"/>',
};

// ---------- home de portafolios ----------
dash.draw('pf-resumen', (el) => {
  const it = pfItems();
  const harry = it.filter((x) => x.origen === 'Harry').length, custom = it.length - harry;
  const cli = new Set(it.flatMap((x) => x.clientes.map((c) => c.id))).size;
  const f = (k) => () => { PF.pfFiltro = PF.pfFiltro === k ? 'todos' : k; dash.draw('pf-resumen'); dash.draw('pf-lista'); };
  pfResumen(el, [
    { ico: PF_ICO.todos, num: String(it.length), label: 'Portafolios', click: f('todos'), on: PF.pfFiltro === 'todos' },
    { ico: PF_ICO.harry, num: String(harry), label: 'Hechos por Harry', click: f('harry'), on: PF.pfFiltro === 'harry' },
    { ico: PF_ICO.custom, num: String(custom), label: 'Custom', click: f('custom'), on: PF.pfFiltro === 'custom' },
    { ico: PF_ICO.cli, num: String(cli), label: 'Clientes con portafolio', click: () => PF.ir && PF.ir('clientes') },
  ]);
});

dash.draw('pf-lista', (el) => {
  el.replaceChildren();
  if (!pfRows('carteras') && !pfRows('adaptados')) { el.appendChild(pfEl('p', 'hs-note', 'Cargando portafolios…')); return; }
  const todos = pfItems();
  const it = todos.filter((x) => PF.pfFiltro === 'todos' || (PF.pfFiltro === 'harry' ? x.origen === 'Harry' : x.origen === 'Custom'));
  pfAll('[data-pf-filtro]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pfFiltro === PF.pfFiltro)));
  if (!it.length) {
    el.appendChild(PF.vacio({ icono: PF.pfFiltro === 'custom' ? 'adaptado' : 'simulacion', titulo: PF.pfFiltro === 'custom' ? 'Aún no tienes portafolios custom' : 'Aún no hay portafolios', texto: 'Crea uno simulando con Harry o armándolo tú, instrumento por instrumento.', boton: { texto: 'Nuevo portafolio', accion: () => PF.nuevoPortafolio() } }));
    return;
  }
  const maxN = d3.max(it, (x) => x.clientes.length) || 1;
  const head = pfEl('div', 'hs-pf-row hs-pf-headrow');
  ['Portafolio', 'Origen', 'Moneda', 'Clientes', 'Monto asignado', 'Rentabilidad anual', ''].forEach((t, i) => head.appendChild(pfEl('span', i === 4 || i === 5 ? 'hs-r' : null, t)));
  const ul = pfEl('ul', 'hs-pf-list');
  for (const x of it) {
    const li = pfEl('li');
    const b = pfEl('button', 'hs-pf-row'); b.type = 'button';
    b.setAttribute('aria-label', `Ver ${x.nombre}`);
    b.onclick = () => PF.verPortafolio(x.key);
    const n = pfEl('span', 'hs-pf-name'); n.append(pfEl('b', null, x.nombre), pfEl('span', 'hs-note', x.sub));
    const o = pfEl('span'); o.appendChild(pfOrigen(x));
    const m = pfEl('span', 'hs-pf-mon', x.moneda);
    const c = pfEl('span', 'hs-pf-cli');
    const bar = pfEl('span', 'hs-est-n'); const bi = pfEl('i'); bi.style.width = `${(x.clientes.length / maxN) * 100}%`; bar.appendChild(bi);
    c.append(pfEl('b', null, String(x.clientes.length)), bar);
    c.title = x.clientes.map((k) => k.nombre).join(', ') || 'Sin clientes';
    const mo = pfEl('span', 'hs-r', pfMonto(x.monto, x.moneda));
    const r = pfEl('span', 'hs-r hs-pf-rent'); r.append(pfEl('b', x.rent < 0 ? 'is-neg' : null, pfSigno(x.rent)));
    b.append(n, o, m, c, mo, r, pfSvg(PF_CHEV.replace('hs-ico', 'hs-ico hs-pf-go')));
    li.appendChild(b);
    ul.appendChild(li);
  }
  el.append(head, ul);
});
pfAll('[data-pf-filtro]').forEach((b) => b.addEventListener('click', () => { PF.pfFiltro = b.dataset.pfFiltro; dash.draw('pf-resumen'); dash.draw('pf-lista'); }));

// ---------- nuevo portafolio: elegir el flujo ----------
function pfModal(abrir) {
  pfAll('#pf-nuevo').forEach((m) => { m.hidden = !abrir; });
  if (abrir) requestAnimationFrame(() => { const b = document.querySelector('#pf-nuevo .hs-flujo'); if (b) b.focus(); });
}
PF.nuevoPortafolio = () => pfModal(true);
pfAll('[data-pf-nuevo]').forEach((b) => b.addEventListener('click', () => pfModal(true)));
pfAll('[data-pf-cerrar]').forEach((b) => b.addEventListener('click', () => pfModal(false)));
pfAll('#pf-nuevo').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) pfModal(false); }));
pfAll('#pf-flujo-harry').forEach((b) => b.addEventListener('click', () => { pfModal(false); PF.pfDesde = null; if (PF.nueva) PF.nueva(); }));
pfAll('#pf-flujo-custom').forEach((b) => b.addEventListener('click', () => { pfModal(false); PF.pfDesde = null; if (PF.abrirAdaptado) PF.abrirAdaptado(null, 'nuevo', 0); }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') pfModal(false); });

// ---------- salir de un flujo (Harry o custom) ----------
pfAll('[data-flujo-salir]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.flujoSalir === 'custom') PF.ed = null;
  const desde = PF.pfDesde; PF.pfDesde = null;
  if (desde && pfItems().some((i) => i.key === desde)) PF.verPortafolio(desde); else if (PF.ir) PF.ir('portafolios');
}));

// ---------- flujo custom: paso a paso ----------
const PF_CPASOS = 3;
function pfCIr(n) {
  PF.cPaso = Math.max(0, Math.min(PF_CPASOS - 1, n));
  pfAll('[data-cpaso]').forEach((s) => { s.hidden = Number(s.dataset.cpaso) !== PF.cPaso; });
  pfAll('#custom .hs-st').forEach((b) => {
    const k = Number(b.dataset.cir);
    b.classList.toggle('is-active', k === PF.cPaso);
    b.classList.toggle('is-done', k < PF.cPaso);
    if (k === PF.cPaso) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
  });
  pfAll('#custom .hs-progress-fill').forEach((f) => { f.style.width = `${(PF.cPaso / (PF_CPASOS - 1)) * 100}%`; });
  pfPintarMoneda();
  ['ad-titulo', 'ad-meses', 'ad-filas', 'ad-total', 'ad-errores', 'ad-revision', 'c-err-0', 'm-usd', 'm-clp'].forEach((d) => dash.draw(d));
  if (PF.pintarMesAdaptado) PF.pintarMesAdaptado();
  const st = document.querySelector('#custom .hs-stepper'); if (st) st.scrollIntoView({ block: 'nearest' });
}
PF.cIr = pfCIr;
function pfPintarMoneda() {
  const e = PF.ed;
  pfAll('input[name="ad-moneda-r"]').forEach((r) => { r.checked = !!e && r.value === e.moneda; r.disabled = !!(e && e.id); });
  pfAll('#custom .hs-monedas').forEach((g) => g.classList.toggle('is-bloq', !!(e && e.id)));
}
pfAll('input[name="ad-moneda-r"]').forEach((r) => r.addEventListener('change', () => {
  const e = PF.ed; if (!e || e.id) return;
  e.moneda = r.value; e.filas = [{ ticker: '', pct: 0 }];
  dash.draw('ad-filas'); dash.draw('ad-total');
}));
dash.draw('c-err-0', (el) => {
  el.replaceChildren();
  if (PF.cErr0) el.appendChild(pfEl('p', null, PF.cErr0));
});
pfAll('[data-csig]').forEach((b) => b.addEventListener('click', () => {
  const e = PF.ed; if (!e) return;
  const n = Number(b.dataset.csig);
  if (PF.cPaso === 0) {
    PF.cErr0 = String(e.nombre || '').trim() ? null : 'Ponle un nombre al portafolio para continuar.';
    dash.draw('c-err-0');
    if (PF.cErr0) return;
  }
  if (PF.cPaso === 1 && PF.validarAdaptado) {
    const v = PF.validarAdaptado();
    e.errores = v.err.filter((m) => !/nombre/.test(m)); dash.draw('ad-errores');
    if (e.errores.length) return;
  }
  pfCIr(n);
}));
pfAll('[data-cant]').forEach((b) => b.addEventListener('click', () => pfCIr(Number(b.dataset.cant))));
pfAll('#custom .hs-st').forEach((b) => b.addEventListener('click', () => { const k = Number(b.dataset.cir); if (k <= PF.cPaso) pfCIr(k); }));

// revisión antes de guardar: composición, clases y rendimiento estimado
dash.draw('ad-revision', (el) => {
  el.replaceChildren();
  const e = PF.ed; if (!e) return;
  const filas = e.filas.filter((f) => f.ticker && f.pct > 0);
  const tot = d3.sum(filas, (f) => f.pct) || 1;
  const pesos = filas.map((f) => ({ ticker: f.ticker, peso: f.pct / tot })).sort((a, b) => b.peso - a.peso);
  const mes = e.mesSel === 'nuevo' ? e.mesNuevo : e.mesSel;
  const r = pfRend(pesos, e.moneda);
  const datos = pfEl('dl', 'hs-pf-datos');
  for (const [k, v] of [['Nombre', e.nombre || '—'], ['Moneda', e.moneda], ['Vigente desde', pfMes(mes)], ['Instrumentos', String(pesos.length)], ['Rentabilidad anual estimada', r ? pfSigno(r.tot) : '—'], ['Volatilidad anual estimada', r && r.vol != null ? pfP1(r.vol) : '—']]) {
    const d = pfEl('div'); d.append(pfEl('dt', null, k), pfEl('dd', null, v)); datos.appendChild(d);
  }
  el.appendChild(datos);
  if (pesos.length) {
    el.appendChild(pfBarra(pesos, e.moneda));
    el.appendChild(pfTablaPesos(pesos, e.moneda));
  }
  el.appendChild(pfEl('p', 'hs-note', 'La rentabilidad y la volatilidad son estimaciones con los precios de los últimos 12 meses y estos pesos fijos; no consideran rebalanceos ni costos.'));
});
function pfTablaPesos(pesos, moneda) {
  const sc = pfEl('div', 'hs-scroll'), tb = pfEl('table', 'hs-table');
  const hr = tb.createTHead().insertRow();
  for (const [h, l] of [['Instrumento', true], ['Clase', true], ['Peso', false]]) hr.appendChild(pfEl('th', l ? 'hs-l' : null, h));
  const body = tb.createTBody();
  for (const x of pesos) {
    const tr = body.insertRow();
    const th = pfEl('th', 'hs-l'); th.scope = 'row';
    const sw = pfEl('i', 'hs-sw'); sw.style.backgroundColor = pfClase(x.ticker, moneda).color;
    th.append(sw, document.createTextNode(x.ticker.replace(/\.SN$/, '')));
    tr.appendChild(th);
    const c = tr.insertCell(); c.className = 'hs-l'; c.textContent = x.clase || pfClase(x.ticker, moneda).nombre;
    tr.insertCell().textContent = pfP1(x.peso);
  }
  sc.appendChild(tb);
  return sc;
}

// ---------- detalle de un portafolio ----------
PF.verPortafolio = (key) => { PF.pfSel = key; if (PF.ir) PF.ir('portafolio'); dash.draw('pf-detalle'); dash.draw('pf-bc'); };
dash.draw('pf-bc', (el) => { const x = pfItems().find((i) => i.key === PF.pfSel); el.textContent = x ? x.nombre : 'Portafolio'; });

function pfCard(titulo, nota, accion) {
  const c = pfEl('section', 'hs-card hs-pf-card');
  const h = pfEl('div', 'hs-card-head');
  const t = pfEl('div'); t.appendChild(pfEl('h3', null, titulo)); if (nota) t.appendChild(pfEl('p', 'hs-note', nota));
  h.appendChild(t);
  if (accion) { const b = pfEl('button', 'hs-link hs-pf-edit', accion.label); b.type = 'button'; b.onclick = accion.fn; h.appendChild(b); }
  c.appendChild(h);
  return c;
}
function pfEditarSim(x, paso) { if (PF.abrir) { PF.pfDesde = x.key; PF.abrir(x.fila); if (PF.ir) PF.ir('simulador', { paso }); } }
function pfEditarCustom(x, paso, modo) { PF.pfDesde = x.key; if (PF.abrirAdaptado) PF.abrirAdaptado(x.fila, modo || 'editar', paso); }

dash.draw('pf-detalle', (el) => {
  el.replaceChildren();
  const it = pfItems();
  const x = it.find((i) => i.key === PF.pfSel);
  if (!x) { el.appendChild(pfEl('p', 'hs-note', PF.pfSel ? 'Cargando portafolio…' : 'Elige un portafolio en la lista.')); return; }
  const pend = [];

  // encabezado
  const head = pfEl('header', 'hs-vhead hs-vhead-row');
  const ht = pfEl('div');
  const tags = pfEl('div', 'hs-pf-tags'); tags.append(pfOrigen(x), pfEl('span', 'hs-pchip', x.moneda));
  const sub = x.tipo === 'harry' ? 'Estrategia modelo de Harry que hoy tienen tus clientes. Las estrategias modelo no se editan, pero puedes usarla como base para un portafolio custom.'
    : x.tipo === 'sim' ? 'Portafolios por perfil de riesgo que Harry armó con tus reglas. Puedes editar cada parte del flujo y volver a simular.'
      : 'Portafolio que armaste instrumento por instrumento. Puedes editar sus datos o su composición.';
  ht.append(tags, pfEl('h1', null, x.nombre), pfEl('p', 'hs-sub', sub));
  const acc = pfEl('div', 'hs-actions');
  if (x.tipo === 'harry') {
    const b = pfEl('button', 'hs-btn'); b.type = 'button'; b.append(pfSvg(PF_TUNE), document.createTextNode('Usar como base para un custom'));
    b.onclick = () => { PF.pfDesde = x.key; if (PF.abrirAdaptado) { PF.abrirAdaptado(null, 'nuevo', 0); const e = PF.ed; e.moneda = x.moneda; e.nombre = `${x.nombre} (custom)`; e.filas = x.pesos.map((p) => ({ ticker: p.ticker, pct: Math.round(p.peso * 10000) / 100 })); pfAll('#ad-nombre').forEach((i) => { i.value = e.nombre; }); pfCIr(0); } };
    acc.appendChild(b);
  } else {
    const b = pfEl('button', 'hs-btn hs-primary'); b.type = 'button'; b.textContent = 'Editar portafolio';
    b.onclick = () => (x.tipo === 'sim' ? pfEditarSim(x, 0) : pfEditarCustom(x, 0));
    acc.appendChild(b);
  }
  head.append(ht, acc);
  el.appendChild(head);

  // resumen ampliado
  const res = pfEl('div', 'hs-resumen');
  const n = x.tipo === 'sim' ? (x.cond && Array.isArray(x.cond.etfs) ? x.cond.etfs.length : null) : x.pesos.length;
  pfResumen(res, [
    { ico: PF_ICO.cli, num: String(x.clientes.length), label: x.clientes.length === 1 ? 'Cliente' : 'Clientes' },
    { ico: PF_ICO.aum, num: pfMonto(x.monto, x.moneda), label: 'Monto asignado' },
    { ico: PF_ICO.rent, num: pfSigno(x.rent), neg: x.rent < 0, label: x.tipo === 'sim' ? 'Rentabilidad anual (mejor perfil)' : 'Rentabilidad anual' },
    { ico: PF_ICO.ins, num: n == null ? '—' : String(n), label: x.tipo === 'sim' ? 'Instrumentos elegibles' : 'Instrumentos' },
  ]);
  el.appendChild(res);

  const grid = pfEl('div', 'hs-pf-grid');
  if (x.tipo !== 'sim') {
    // composición
    const ult = x.meses ? x.meses.at(-1) : null;
    const comp = pfCard('Composición', x.tipo === 'custom' && ult ? `Pesos vigentes desde ${pfMes(ult.mes)}.` : 'Pesos promedio ponderados por monto en las carteras de los clientes.',
      x.tipo === 'custom' ? { label: 'Editar composición →', fn: () => pfEditarCustom(x, 1) } : null);
    if (x.pesos.length) { comp.appendChild(pfBarra(x.pesos, x.moneda)); comp.appendChild(pfTablaPesos(x.pesos, x.moneda)); } else comp.appendChild(pfEl('p', 'hs-note', 'Sin composición.'));
    grid.appendChild(comp);
    // por clase
    const cl = pfCard('Distribución por clase de activo', 'Suma de pesos por clase.');
    const porClase = d3.rollups(x.pesos, (v) => d3.sum(v, (p) => p.peso), (p) => p.clase || pfClase(p.ticker, x.moneda).nombre).sort((a, b) => b[1] - a[1]);
    const box = pfEl('div', 'hs-msg-chart'); cl.appendChild(box);
    pend.push(() => PF.ui && PF.ui.barras(box, { tipo: 'barras', titulo: 'Por clase', fmt: 'pct', barras: porClase.map(([k, v]) => ({ nombre: k, v })) }));
    grid.appendChild(cl);
    // desempeño
    const r = pfRend(x.pesos, x.moneda);
    const refU = (() => { const tk = pfRef(x.moneda); const pr = PF.precios(x.moneda); return pr.status === 'ok' && pr.tickers.includes(tk) ? pfRend([{ ticker: tk, peso: 1 }], x.moneda) : null; })();
    const de = pfCard('Desempeño estimado, 12 meses', `Rentabilidad acumulada con los pesos actuales, comparada con ${pfRef(x.moneda)}. Sin rebalanceos ni costos.`);
    de.classList.add('is-wide');
    if (r) {
      const box2 = pfEl('div', 'hs-msg-chart'); de.appendChild(box2);
      const pct = (pts) => pts.map((q) => ({ mes: q.mes, v: q.v / 100 - 1 }));
      const series = [{ nombre: x.nombre.slice(0, 22), pts: pct(r.pts) }].concat(refU ? [{ nombre: pfRef(x.moneda), pts: pct(refU.pts) }] : []);
      pend.push(() => PF.ui && PF.ui.linea(box2, { tipo: 'linea', fmt: 'pct', titulo: 'Desempeño estimado', series }, 220));
    } else de.appendChild(pfEl('p', 'hs-note', 'Cargando precios…'));
    grid.appendChild(de);
  } else {
    // simulación: condiciones por paso, cada una editable en su paso
    const c = x.cond || {};
    const co = pfCard('Condiciones de la simulación', 'Lo que definiste en cada paso. Edita cualquiera y Harry vuelve a simular.');
    const pasos = [
      ['Moneda', c.moneda || x.moneda, 0],
      ['Universo', Array.isArray(c.etfs) ? `${c.etfs.length} instrumentos elegibles` : 'Todos los instrumentos', 1],
      ['Reglas del fondo', `Máx. ${c.maxNombres ?? '—'} instrumentos por cartera · máx. ${c.maxEtf != null ? pfP1(c.maxEtf) : '—'} por instrumento · historia ${c.historia ?? '—'} meses`, 2],
      ['Perfiles', `${c.nPerfiles ?? x.fila.perfiles ?? '—'} perfiles de riesgo`, 3],
    ];
    const ul = pfEl('ul', 'hs-pf-pasos');
    for (const [k, v, p] of pasos) {
      const li = pfEl('li');
      const t = pfEl('div'); t.append(pfEl('b', null, k), pfEl('span', 'hs-note', v));
      const b = pfEl('button', 'hs-link hs-pf-edit', 'Editar →'); b.type = 'button'; b.onclick = () => pfEditarSim(x, p);
      li.append(t, b); ul.appendChild(li);
    }
    co.appendChild(ul);
    grid.appendChild(co);
    const perf = x.res && Array.isArray(x.res.resumen) ? x.res.resumen.filter((r) => r.tipo === 'perfil') : [];
    const rp = pfCard('Resultados por perfil', 'Rentabilidad y volatilidad anual de cada perfil en la simulación guardada.', { label: 'Ver resultados completos →', fn: () => pfEditarSim(x, 4) });
    if (perf.length) {
      const box = pfEl('div', 'hs-msg-chart'); rp.appendChild(box);
      pend.push(() => PF.ui && PF.ui.barras(box, { tipo: 'barras', titulo: 'Rentabilidad anual', fmt: 'pct', barras: perf.map((r) => ({ nombre: r.serie, v: Number(r.ret_anual) || 0 })) }));
    } else rp.appendChild(pfEl('p', 'hs-note', 'Esta simulación se guardó sin resultados: ábrela para volver a simular.'));
    grid.appendChild(rp);
  }

  // clientes
  const cc = pfCard('Clientes con este portafolio', x.clientes.length ? null : 'Ningún cliente tiene este portafolio todavía. Puedes asignarlo desde la ficha de cada cliente.');
  cc.classList.add('is-wide');
  if (x.clientes.length) {
    const ul = pfEl('ul', 'hs-mini-list');
    for (const k of x.clientes) {
      const li = pfEl('li', 'hs-mini-row');
      const ini = String(k.nombre).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
      const t = pfEl('div', 'hs-mini-t'); t.append(pfEl('b', null, k.nombre), pfEl('span', 'hs-note', k.monto != null ? pfMonto(k.monto, x.moneda) : k.cartera ? `Cartera ${k.cartera}` : ''));
      const v = pfEl('button', 'hs-btn hs-small', 'Ver cliente'); v.type = 'button'; v.onclick = () => PF.verCliente && PF.verCliente(k.id);
      li.append(pfEl('span', 'hs-mini-ico', ini), t, v);
      ul.appendChild(li);
    }
    cc.appendChild(ul);
  }
  grid.appendChild(cc);

  // historial de meses (custom)
  if (x.tipo === 'custom' && x.meses && x.meses.length) {
    const hi = pfCard('Historial de composiciones', 'Cada mes guarda los pesos vigentes desde esa fecha.', { label: 'Agregar mes →', fn: () => pfEditarCustom(x, 1, 'nuevo') });
    hi.classList.add('is-wide');
    const ul = pfEl('ul', 'hs-pf-pasos');
    for (const m of x.meses.slice().reverse()) {
      const li = pfEl('li');
      const t = pfEl('div'); t.append(pfEl('b', null, pfMes(m.mes)), pfEl('span', 'hs-note', m.pesos.map((p) => `${p.ticker.replace(/\.SN$/, '')} ${pfP1(p.peso)}`).join(' · ')));
      const b = pfEl('button', 'hs-link hs-pf-edit', 'Editar →'); b.type = 'button';
      b.onclick = () => { pfEditarCustom(x, 1); const e = PF.ed; if (e) { e.mesSel = m.mes; e.filas = m.pesos.map((p) => ({ ticker: p.ticker, pct: Math.round(p.peso * 10000) / 100 })); pfCIr(1); } };
      li.append(t, b); ul.appendChild(li);
    }
    hi.appendChild(ul);
    grid.appendChild(hi);
  }
  el.appendChild(grid);
  if (el.offsetParent) pend.forEach((f) => { try { f(); } catch (err) { console.error('pf-detalle', err); } });
});
