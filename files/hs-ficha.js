// ---------- ficha del cliente: lo que el cliente tiene hoy ----------
// Perfil, portafolios con inversión, posiciones, composición total, lo que Harry detecta y las campañas que recibió.
const FC = window.HS;
const fcEl = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const fcSvg = (html) => { const s = fcEl('span'); s.innerHTML = html; return s.firstChild; };
const fcLoc = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3] });
const fcP1 = fcLoc.format('.1%'), fcN0 = fcLoc.format(',.0f'), fcD1 = fcLoc.format(',.1f'), fcD2 = fcLoc.format(',.2~f');
const fcSigno = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + fcP1(v));
const fcUsd = (v) => (Math.abs(v) >= 1e6 ? `US$ ${fcD2(v / 1e6)} M` : `US$ ${fcN0(v / 1e3)} mil`);
const fcMonto = (v, m) => (m === 'USD' ? fcUsd(v) : v >= 1e9 ? `$ ${fcD1(v / 1e9)} mil MM` : `$ ${fcN0(v / 1e6)} MM`);
const FC_MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fcMes = (m) => { const s = String(m || ''); return s.length >= 7 ? `${FC_MESES[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}` : '—'; };
const FC_PERF = ['Conservador', 'Moderado', 'Balanceado', 'Crecimiento', 'Agresivo'];
const FC_CLASE_COLOR = { 'Renta fija': 'var(--hs-accent)', 'Renta variable': 'var(--hs-brand)', 'Renta variable temática': 'var(--hs-c2)', Commodities: 'var(--hs-c3)' };
const FC_SPARK = '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5l1.9 5 5 1.9-5 1.9-1.9 5-1.9-5-5-1.9 5-1.9z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>';
const FC_ICO = {
  aum: '<path d="M4 20h16"/><path d="M6 16V10"/><path d="M10 16V6"/><path d="M14 16v-4"/><path d="M18 16V8"/>',
  rent: '<path d="M4 16l5-5 4 3 7-8"/><path d="M15 6h5v5"/>',
  port: '<path d="M11 3.5a8.5 8.5 0 1 0 9.5 9.5H11z"/><path d="M14 2.5A7.5 7.5 0 0 1 21.5 10H14z"/>',
  alerta: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
};
const fcRows = (id) => { const r = dash.data(id); return r.status === 'ok' && Array.isArray(r.data) ? r.data : null; };

function fcCard(titulo, nota, cls) {
  const c = fcEl('section', 'hs-card hs-pf-card' + (cls ? ' ' + cls : ''));
  const h = fcEl('div', 'hs-card-head'); const t = fcEl('div'); t.appendChild(fcEl('h3', null, titulo)); if (nota) t.appendChild(fcEl('p', 'hs-note', nota)); h.appendChild(t); c.appendChild(h);
  return c;
}
function fcResumen(datos) {
  const el = fcEl('div', 'hs-resumen');
  for (const d of datos) {
    const b = fcEl('div', 'hs-res-i' + (d.cls ? ' ' + d.cls : ''));
    const i = fcEl('span', 'hs-res-ico'); i.setAttribute('aria-hidden', 'true'); i.appendChild(fcSvg(`<svg viewBox="0 0 24 24" focusable="false">${d.ico}</svg>`));
    const t = fcEl('span', 'hs-res-t'); t.append(fcEl('b', d.neg ? 'is-neg' : null, d.num), fcEl('span', null, d.label));
    if (d.sub) t.appendChild(fcEl('small', 'hs-res-sub', d.sub));
    b.append(i, t); el.appendChild(b);
  }
  return el;
}
function fcBarra(items) {
  const bar = fcEl('div', 'hs-cli-bar'); bar.setAttribute('role', 'img');
  bar.setAttribute('aria-label', items.map((x) => `${x.nombre} ${fcP1(x.peso)}`).join(', '));
  for (const x of items) { const i = fcEl('i'); i.style.width = `${x.peso * 100}%`; i.style.backgroundColor = x.color; i.title = `${x.nombre} ${fcP1(x.peso)}`; bar.appendChild(i); }
  return bar;
}

dash.draw('cli-ficha', (el) => {
  el.replaceChildren();
  const base = FC.agBase ? FC.agBase() : null;
  const f = base ? base.find((x) => x.id === String(FC.clienteSel)) : null;
  if (!f) { el.appendChild(fcEl('p', 'hs-note', base ? 'Elige un cliente en la lista.' : 'Cargando cliente…')); return; }
  const c = f.c, pend = [];
  const po = (fcRows('posiciones') || []).filter((p) => String(p.cliente_id) === f.id);
  const hall = FC.agHallazgos ? FC.agHallazgos(f, base) : [];
  const alertas = hall.filter((h) => h.prio >= 2);
  const pi = FC_PERF.indexOf(c.perfil);

  // encabezado
  const head = fcEl('header', 'hs-vhead hs-vhead-row hs-fc-head');
  const who = fcEl('div', 'hs-fc-who');
  const av = fcEl('span', 'hs-avatar is-lg', String(c.nombre).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase());
  if (FC.colorPerfil) av.style.setProperty('--pf', FC.colorPerfil(Math.max(0, pi), FC_PERF.length));
  const wt = fcEl('div');
  const tags = fcEl('div', 'hs-pf-tags');
  const perf = fcEl('span', 'hs-perfil', `Perfil ${String(c.perfil).toLowerCase()}`); if (FC.colorPerfil) perf.style.setProperty('--pf', FC.colorPerfil(Math.max(0, pi), FC_PERF.length));
  const anios = f.antig != null ? Math.floor(f.antig / 12) : null;
  tags.append(perf, fcEl('span', 'hs-pchip', c.tipo || 'Cliente'), fcEl('span', 'hs-note', `Cliente desde ${fcMes(c.cliente_desde)}${anios ? ` · ${anios} ${anios === 1 ? 'año' : 'años'}` : ''}`));
  wt.append(tags, fcEl('h1', null, c.nombre), fcEl('p', 'hs-sub', `Asesor: ${c.asesor || 'sin asignar'}`));
  who.append(av, wt);
  const acc = fcEl('div', 'hs-actions');
  const bh = fcEl('button', 'hs-btn'); bh.type = 'button'; bh.append(fcSvg(FC_SPARK), document.createTextNode('Preguntar a Harry'));
  bh.onclick = () => { if (FC.ir) FC.ir('clientes'); if (FC.abrirClientes) FC.abrirClientes(`Resumen de ${c.nombre}`); };
  const bc = fcEl('button', 'hs-btn hs-primary'); bc.type = 'button'; bc.textContent = 'Incluir en una campaña';
  bc.onclick = () => FC.nuevaCampana && FC.nuevaCampana({ ids: [f.id], criterio: `Cliente: ${c.nombre}`, nombre: `Contacto con ${c.nombre}`, asunto: 'Conversemos sobre tu portafolio', cuerpo: `Hola {nombre}:\n\nQuería contarte cómo va tu portafolio y lo que vemos para los próximos meses.\n\n¿Agendamos una reunión?\n\n{asesor}` });
  acc.append(bh, bc);
  head.append(who, acc);
  el.appendChild(head);

  // resumen
  const monedas = [...f.monedas].join(' y ');
  el.appendChild(fcResumen([
    { ico: FC_ICO.aum, num: fcUsd(f.eq), label: 'AUM (USD eq.)', sub: f.usd && f.clp ? `${fcUsd(f.usd)} en USD · ${fcMonto(f.clp, 'CLP')} en CLP` : f.ports.length ? `Todo en ${monedas}` : 'Sin inversiones vigentes' },
    { ico: FC_ICO.rent, num: fcSigno(f.rent), neg: f.rent < 0, label: 'Rentabilidad 12 meses', sub: 'Ponderada por monto' },
    { ico: FC_ICO.port, num: String(f.ports.length), label: f.ports.length === 1 ? 'Portafolio' : 'Portafolios', sub: f.ports.length ? `En ${monedas}` : '—' },
    { ico: FC_ICO.alerta, num: String(alertas.length), label: alertas.length === 1 ? 'Alerta' : 'Alertas', sub: alertas.length ? 'Requieren acción' : 'Cartera alineada', cls: alertas.length ? 'hs-res-alerta is-on' : '' },
  ]));

  const grid = fcEl('div', 'hs-pf-grid');
  // lo que Harry ve
  const hv = fcCard('Lo que Harry ve', hall.length ? 'Hallazgos de este cliente, del más urgente al menos.' : null, 'hs-fc-harry');
  if (!hall.length) hv.appendChild(fcEl('p', 'hs-note', 'Sin hallazgos: sus portafolios calzan con su perfil y no hay acciones pendientes.'));
  else {
    const ul = fcEl('ul', 'hs-fc-hall');
    for (const h of hall) {
      const li = fcEl('li', 'is-p' + h.prio);
      const t = fcEl('div'); t.append(fcEl('b', null, h.txt), fcEl('span', null, h.acc));
      li.append(fcEl('span', 'hs-fc-prio', h.prio >= 3 ? 'Urgente' : h.prio === 2 ? 'Alerta' : 'Oportunidad'), t);
      ul.appendChild(li);
    }
    hv.appendChild(ul);
  }
  grid.appendChild(hv);
  // composición total por clase y moneda
  const ct = fcCard('Composición total', 'Por clase de activo y por moneda, en USD equivalente.');
  const totCl = d3.sum([...f.clases.values()]);
  if (totCl) {
    const clases = [...f.clases.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ nombre: k, peso: v / totCl, color: FC_CLASE_COLOR[k] || 'var(--color-fg-muted)' }));
    ct.appendChild(fcBarra(clases));
    const ley = fcEl('div', 'hs-c-clases');
    for (const x of clases) { const s = fcEl('span', 'hs-c-clase'); const i = fcEl('i'); i.style.backgroundColor = x.color; s.append(i, `${x.nombre} ${fcP1(x.peso)}`); ley.appendChild(s); }
    ct.appendChild(ley);
    if (f.usd && f.clp) {
      const tc = f.eq ? f.usd / f.eq : 0;
      ct.appendChild(fcEl('span', 'hs-cp-vista-k', 'Monedas'));
      ct.appendChild(fcBarra([{ nombre: 'USD', peso: tc, color: 'var(--hs-accent)' }, { nombre: 'CLP', peso: 1 - tc, color: 'var(--hs-brand)' }]));
      const l2 = fcEl('div', 'hs-c-clases');
      for (const [k, v, col] of [['USD', tc, 'var(--hs-accent)'], ['CLP', 1 - tc, 'var(--hs-brand)']]) { const s = fcEl('span', 'hs-c-clase'); const i = fcEl('i'); i.style.backgroundColor = col; s.append(i, `${k} ${fcP1(v)}`); l2.appendChild(s); }
      ct.appendChild(l2);
    }
  } else ct.appendChild(fcEl('p', 'hs-note', 'Sin posiciones vigentes.'));
  grid.appendChild(ct);

  // portafolios con sus posiciones
  const pc = fcCard('Portafolios', f.ports.length ? 'Donde tiene su dinero invertido hoy, con sus posiciones.' : 'Este cliente no tiene portafolios vigentes.', 'is-wide');
  for (const p of f.ports.slice().sort((a, b) => (b.moneda === 'USD' ? b.monto : b.monto / 950) - (a.moneda === 'USD' ? a.monto : a.monto / 950))) {
    const box = fcEl('article', 'hs-fc-port');
    const ph = fcEl('div', 'hs-fc-port-h');
    const pt = fcEl('div');
    const nb = fcEl('button', 'hs-link hs-fc-port-n', p.portafolio); nb.type = 'button';
    nb.onclick = () => FC.verPortafolio && FC.verPortafolio(`harry:${p.portafolio}`);
    const d = f.desal.find((x) => x.port === p.portafolio);
    const calce = d ? (d.dif > 0 ? 'Más riesgo que su perfil' : 'Menos riesgo que su perfil') : 'Calza con su perfil';
    const tg = fcEl('div', 'hs-pf-tags'); tg.append(fcEl('span', 'hs-pchip', p.moneda), fcEl('span', 'hs-fc-calce' + (d ? ' is-off' : ''), calce), fcEl('span', 'hs-note', `Invertido desde ${fcMes(p.inicio)}`));
    pt.append(nb, tg);
    const pn = fcEl('div', 'hs-fc-port-num');
    pn.append(fcEl('b', null, fcMonto(Number(p.monto), p.moneda)), fcEl('span', Number(p.rent_12m) < 0 ? 'is-neg' : null, `${fcSigno(Number(p.rent_12m))} en 12 meses`));
    ph.append(pt, pn);
    box.appendChild(ph);
    const pos = po.filter((x) => x.portafolio === p.portafolio).sort((a, b) => b.peso - a.peso);
    if (pos.length) {
      box.appendChild(fcBarra(pos.map((x) => ({ nombre: x.instrumento, peso: Number(x.peso), color: FC_CLASE_COLOR[x.clase] || 'var(--color-fg-muted)' }))));
      const sc = fcEl('div', 'hs-scroll'), tb = fcEl('table', 'hs-table');
      const hr = tb.createTHead().insertRow();
      for (const [t, l] of [['Instrumento', true], ['Clase', true], ['Peso', false], ['Monto', false]]) hr.appendChild(fcEl('th', l ? 'hs-l' : null, t));
      const body = tb.createTBody();
      for (const x of pos) {
        const tr = body.insertRow();
        const th = fcEl('th', 'hs-l'); th.scope = 'row'; const sw = fcEl('i', 'hs-sw'); sw.style.backgroundColor = FC_CLASE_COLOR[x.clase] || 'var(--color-fg-muted)';
        th.append(sw, document.createTextNode(String(x.instrumento).replace(/\.SN$/, ''))); tr.appendChild(th);
        const cl = tr.insertCell(); cl.className = 'hs-l'; cl.textContent = x.clase;
        tr.insertCell().textContent = fcP1(Number(x.peso));
        tr.insertCell().textContent = fcMonto(Number(x.monto), p.moneda);
      }
      sc.appendChild(tb); box.appendChild(sc);
    }
    pc.appendChild(box);
  }
  grid.appendChild(pc);

  // campañas que recibió
  const cs = FC.campanas ? (FC.campanas() || []).filter((x) => x.ids.includes(f.id)) : [];
  const cc = fcCard('Campañas recibidas', cs.length ? 'Comunicaciones que le llegaron y cómo respondió.' : 'Aún no ha recibido campañas.', 'is-wide');
  if (cs.length) {
    const ul = fcEl('ul', 'hs-pf-pasos');
    for (const x of cs) {
      const li = fcEl('li');
      const t = fcEl('div'); t.append(fcEl('b', null, x.nombre), fcEl('span', 'hs-note', `${x.canal} · ${new Date(x.fecha).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' })}`));
      const etapa = FC.etapaCampana ? FC.etapaCampana(x, f.id) : null;
      const r = fcEl('div', 'hs-fc-camp-r');
      if (etapa) r.appendChild(fcEl('span', 'hs-cp-etapa is-' + etapa.k, etapa.txt));
      const v = fcEl('button', 'hs-link hs-pf-edit', 'Ver campaña'); v.type = 'button'; v.onclick = () => FC.verCampana && FC.verCampana(x.id);
      r.appendChild(v);
      li.append(t, r); ul.appendChild(li);
    }
    cc.appendChild(ul);
  }
  grid.appendChild(cc);
  el.appendChild(grid);
  if (el.offsetParent) pend.forEach((fn) => fn());
});
