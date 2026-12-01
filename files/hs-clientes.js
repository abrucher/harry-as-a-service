// ---------- clientes (datos de ejemplo) e inicio ----------
const CZ = window.HS;
CZ.clienteSel = CZ.clienteSel || null;
const czEl = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const czWhere = (v) => String(v).replace(/%/g, '%25').replace(/&/g, '%26').replace(/=/g, '%3D');
const czMarca = (e, src, campo, where) => { e.setAttribute('data-source', src); e.setAttribute('data-field', campo); e.setAttribute('data-where', where); return e; };
const czLoc = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['$', ''] });
const czEntero = czLoc.format(',.0f'), czDec = czLoc.format(',.2~f');
const czMonto = (v, m) => `${m === 'USD' ? 'US$' : '$'} ${czEntero(Number(v) || 0)}`;
const czCorto = (v, m) => {
  const x = Number(v) || 0;
  if (m === 'USD') return x >= 1e6 ? `US$ ${czDec(x / 1e6)} M` : `US$ ${czEntero(x / 1e3)} mil`;
  return x >= 1e9 ? `$ ${czDec(x / 1e9)} mil MM` : `$ ${czEntero(x / 1e6)} MM`;
};
const czPct = czLoc.format('.1%'), czPct0 = czLoc.format('.0%');
const CZ_MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const czMes = (m) => { const s = String(m || ''); return s.length >= 7 ? `${CZ_MESES[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}` : '—'; };
const CZ_PERFILES = ['Conservador', 'Moderado', 'Balanceado', 'Crecimiento', 'Agresivo'];
const czColorPerfil = (p) => CZ.colorPerfil(Math.max(0, CZ_PERFILES.indexOf(p)), CZ_PERFILES.length);
const czColorClase = (c) => (CZ.GRUPOS.find((g) => g.nombre === c) || { color: 'var(--color-fg-muted)' }).color;
const czIniciales = (n) => String(n || '?').replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
const czAvatar = (c, cls) => { const a = czEl('span', 'hs-avatar' + (cls ? ' ' + cls : ''), czIniciales(c.nombre)); a.style.setProperty('--pf', czColorPerfil(c.perfil)); a.setAttribute('aria-hidden', 'true'); return a; };
const czBadge = (p) => { const b = czEl('span', 'hs-perfil', p || '—'); b.style.setProperty('--pf', czColorPerfil(p)); return b; };
const czRows = (id) => { const r = dash.data(id); return r.status === 'ok' && Array.isArray(r.data) ? r.data : null; };
const czEstado = (el, ids, txt) => {
  const st = ids.map((i) => dash.data(i).status);
  el.appendChild(czEl('p', 'hs-note', st.includes('error') ? 'No se pudieron cargar los datos.' : st.includes('loading') ? 'Cargando…' : (txt || '—')));
};

// ---------- cálculos ----------
dash.calc('cli_totales', {
  title: 'Invertido por cliente',
  description: 'Suma de los montos de los portafolios de cada cliente de ejemplo, por separado en dólares y en pesos, y cuántos portafolios tiene.',
  inputs: ['carteras'],
  fn: (carteras) => {
    const m = new Map();
    for (const r of carteras || []) {
      const k = String(r.cliente_id);
      const o = m.get(k) || { cliente_id: k, usd: 0, clp: 0, portafolios: 0 };
      const v = Number(r.monto) || 0;
      if (r.moneda === 'CLP') o.clp += v; else o.usd += v;
      o.portafolios += 1;
      m.set(k, o);
    }
    return [...m.values()];
  },
});
dash.calc('cli_clases', {
  title: 'Composición por clase de cada portafolio',
  description: 'Suma de los pesos de las posiciones de cada portafolio de ejemplo por clase de activo.',
  inputs: ['posiciones'],
  fn: (posiciones) => {
    const m = new Map();
    for (const r of posiciones || []) {
      const k = `${r.cliente_id}|${r.portafolio}|${r.clase}`;
      m.set(k, (m.get(k) || 0) + (Number(r.peso) || 0));
    }
    return [...m].map(([k, v]) => { const [cliente_id, portafolio, clase] = k.split('|'); return { cliente_id, portafolio, clase, peso: Math.round(v * 1e6) / 1e6 }; });
  },
});

// lo invertido es lo que el cliente tiene en sus carteras; las propuestas de portafolio no suman
dash.calc('cli_invertido', {
  title: 'Invertido por cliente',
  description: 'Valor de las carteras de cada cliente: posiciones del último mes cargado por el último precio de cierre, sumado por moneda. Las propuestas de portafolio no suman.',
  inputs: ['mis_carteras', 'precios', 'precios_clp'],
  fn: (carteras, precios, preciosClp) => {
    const mats = {
      USD: Array.isArray(precios) && precios.length ? CZ.matriz(precios) : null,
      CLP: Array.isArray(preciosClp) && preciosClp.length ? CZ.matriz(preciosClp) : null,
    };
    const m = new Map();
    for (const c of carteras || []) {
      const k = String(c.cliente_id);
      const o = m.get(k) || { cliente_id: k, usd: 0, clp: 0, carteras: 0 };
      o.carteras += 1;
      const pos = czPos(c), pr = mats[c.moneda];
      if (pos.length && pr) {
        const mes = pos.reduce((a, p) => (p.mes > a ? p.mes : a), '');
        for (const p of pos.filter((x) => x.mes === mes)) {
          const q = czPrecio(pr, p.ticker);
          if (q) o[c.moneda === 'USD' ? 'usd' : 'clp'] += q.precio * p.cantidad;
        }
      }
      m.set(k, o);
    }
    return [...m.values()].map((o) => ({ ...o, usd: Math.round(o.usd * 100) / 100, clp: Math.round(o.clp) }));
  },
});

function czVer(id) { CZ.clienteSel = id; if (CZ.ir) CZ.ir('cliente'); }
CZ.verCliente = czVer;

// ---------- lista de clientes ----------
dash.draw('clientes-lista', (el) => {
  el.replaceChildren();
  const cl = czRows('clientes'), ca = czRows('carteras');
  if (!cl || !ca) { czEstado(el, ['clientes', 'carteras']); return; }
  if (!cl.length) { el.appendChild(czEl('p', 'hs-note', 'Aún no hay clientes.')); return; }
  const base = CZ.agBase ? CZ.agBase() : null;
  const info = new Map((base || []).map((f) => [f.id, f]));
  const pct = new Intl.NumberFormat('es-CL', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const head = czEl('div', 'hs-cli-row hs-cli-headrow');
  ['Cliente', 'Perfil de riesgo', 'Portafolios', 'AUM', 'Rent. 12 meses', 'Alertas', ''].forEach((x, i) => head.appendChild(czEl('span', i === 3 || i === 4 ? 'hs-r' : null, x)));
  const ul = czEl('ul', 'hs-cli-list');
  const aum = (c) => { const f = info.get(String(c.cliente_id)); return f ? f.eq : 0; };
  // asesores para el filtro
  document.querySelectorAll('#cli-asesor').forEach((s) => {
    const v = s.value; const as = [...new Set(cl.map((c) => c.asesor).filter(Boolean))].sort();
    s.replaceChildren(new Option('Todos los asesores', ''), ...as.map((a) => new Option(a, a))); s.value = v;
  });
  for (const c of cl.slice().sort((a, b) => aum(b) - aum(a))) {
    const id = String(c.cliente_id);
    const f = info.get(id);
    const li = czEl('li', 'hs-cli-row');
    li.dataset.asesor = c.asesor || '';
    li.dataset.q = `${c.nombre} ${c.tipo || ''} ${c.perfil || ''} ${c.asesor || ''}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const quien = czEl('div', 'hs-cli-who');
    const tx = czEl('div', 'hs-cli-who-t');
    tx.append(czMarca(czEl('b', null, c.nombre), 'clientes', 'nombre', `cliente_id=${czWhere(id)}`), czEl('span', 'hs-note', c.tipo || ''));
    quien.append(czAvatar(c), tx);
    const perfil = czEl('div', 'hs-cli-perfil'); perfil.appendChild(czBadge(c.perfil));
    const ports = czEl('div', 'hs-cli-ports-mini');
    for (const p of ca.filter((r) => String(r.cliente_id) === id)) {
      const ch = czEl('span', 'hs-pchip', p.portafolio.replace(/^Harry /, ''));
      ch.style.setProperty('--pf', czColorPerfil(String(p.portafolio).split(' ')[1]));
      ports.appendChild(ch);
    }
    const aum = czEl('div', 'hs-cli-inv hs-r');
    if (f && f.usd > 0) aum.appendChild(czEl('span', null, czCorto(f.usd, 'USD')));
    if (f && f.clp > 0) aum.appendChild(czEl('span', null, czCorto(f.clp, 'CLP')));
    if (!(f && (f.usd > 0 || f.clp > 0))) aum.appendChild(czEl('span', 'hs-note', f ? 'Sin portafolios' : '…'));
    const rent = czEl('div', 'hs-cli-rent hs-r');
    if (f && f.rent != null) rent.appendChild(czEl('span', f.rent < 0 ? 'is-neg' : null, pct.format(f.rent))); else rent.appendChild(czEl('span', 'hs-note', '—'));
    const al = czEl('div', 'hs-cli-al');
    const hs = f && CZ.agHallazgos ? CZ.agHallazgos(f, base).filter((x) => x.prio >= 2) : [];
    if (hs.length) {
      const bd = czEl('span', 'hs-al-badge', String(hs.length));
      bd.title = hs.map((x) => x.txt).join('\n');
      bd.setAttribute('aria-label', `${hs.length} ${hs.length === 1 ? 'alerta' : 'alertas'}: ${hs.map((x) => x.txt).join('; ')}`);
      al.appendChild(bd);
    } else al.appendChild(czEl('span', 'hs-note', f ? 'Sin alertas' : '…'));
    const btn = czEl('button', 'hs-btn hs-small', 'Ver perfil'); btn.type = 'button';
    btn.setAttribute('aria-label', `Ver perfil de ${c.nombre}`);
    btn.onclick = () => czVer(id);
    li.append(quien, perfil, ports, aum, rent, al, btn);
    ul.appendChild(li);
  }
  const vacio = czEl('p', 'hs-note hs-cli-nada', 'Ningún cliente coincide con la búsqueda.'); vacio.hidden = true;
  const mas = czEl('button', 'hs-btn hs-small hs-cli-mas'); mas.type = 'button';
  mas.onclick = () => { CZ.cliPag = (CZ.cliPag || 20) + 20; czFiltrar(); };
  el.append(head, ul, vacio, mas);
  czFiltrar();
});

// búsqueda en la base de clientes
// filtros (texto y asesor) y páginas de 20: primero los de mayor AUM
CZ.cliPag = CZ.cliPag || 20;
function czFiltrar() {
  const inp = document.querySelector('#cli-buscar'), sel = document.querySelector('#cli-asesor');
  const q = inp ? inp.value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim() : '';
  const as = sel ? sel.value : '';
  let n = 0;
  document.querySelectorAll('#lista-clientes .hs-cli-list > li').forEach((li) => {
    const ok = (!q || li.dataset.q.includes(q)) && (!as || li.dataset.asesor === as);
    if (ok) n++;
    li.hidden = !ok || n > CZ.cliPag;
  });
  document.querySelectorAll('#lista-clientes .hs-cli-nada').forEach((p) => { p.hidden = n > 0; });
  document.querySelectorAll('#lista-clientes .hs-cli-mas').forEach((b) => {
    const resto = n - CZ.cliPag;
    b.hidden = resto <= 0;
    b.textContent = `Mostrar ${Math.min(20, resto)} más · ${n} ${n === 1 ? 'cliente' : 'clientes'} en total`;
  });
}
document.querySelectorAll('#cli-buscar').forEach((i) => i.addEventListener('input', () => { CZ.cliPag = 20; czFiltrar(); }));
document.querySelectorAll('#cli-asesor').forEach((s) => s.addEventListener('change', () => { CZ.cliPag = 20; czFiltrar(); }));

// ---------- detalle del cliente ----------
const czCliente = () => { const cl = czRows('clientes'); return cl ? cl.find((c) => String(c.cliente_id) === String(CZ.clienteSel)) : null; };
dash.draw('cli-bc', (el) => { const c = czCliente(); el.textContent = c ? c.nombre : '—'; });
dash.draw('cli-head', (el) => {
  el.replaceChildren();
  const c = czCliente();
  if (!c) { czEstado(el, ['clientes'], 'Elige un cliente en la lista.'); return; }
  const w = czEl('div', 'hs-cli-hero');
  const tx = czEl('div', 'hs-cli-hero-t');
  const h = czEl('h1'); h.appendChild(czMarca(czEl('span', null, c.nombre), 'clientes', 'nombre', `cliente_id=${czWhere(c.cliente_id)}`));
  const meta = czEl('p', 'hs-note', [c.tipo, c.asesor ? `Asesor: ${c.asesor}` : null, c.cliente_desde ? `Cliente desde ${czMes(c.cliente_desde)}` : null].filter(Boolean).join(' · '));
  const pf = czEl('div', 'hs-cli-hero-pf'); pf.append(czEl('span', 'hs-note', 'Perfil de riesgo'), czBadge(c.perfil));
  tx.append(h, meta, pf);
  w.append(czAvatar(c, 'is-lg'), tx);
  el.appendChild(w);
});
dash.draw('cli-kpis', (el) => {
  el.replaceChildren();
  const c = czCliente(), inv = czRows('cli_invertido'), tot = czRows('cli_totales');
  if (!c || !inv) { czEstado(el, ['mis_carteras', 'precios', 'precios_clp']); return; }
  const id = String(c.cliente_id), t = inv.find((r) => r.cliente_id === id) || { usd: 0, clp: 0, carteras: 0 };
  const pt = tot ? tot.find((r) => r.cliente_id === id) : null;
  const tile = (lbl, valEl, sub) => { const k = czEl('div', 'hs-cli-kpi'); valEl.classList.add('hs-cli-kpi-v'); k.append(czEl('span', 'hs-note', lbl), valEl); if (sub) k.appendChild(czEl('span', 'hs-note', sub)); el.appendChild(k); };
  const w = `cliente_id=${czWhere(id)}`;
  tile('Invertido en dólares', t.usd > 0 ? czMarca(czEl('b', null, czMonto(t.usd, 'USD')), 'cli_invertido', 'usd', w) : czEl('b', null, '—'), 'Valor de sus carteras en USD');
  tile('Invertido en pesos', t.clp > 0 ? czMarca(czEl('b', null, czMonto(t.clp, 'CLP')), 'cli_invertido', 'clp', w) : czEl('b', null, '—'), 'Valor de sus carteras en CLP');
  tile('Carteras', t.carteras ? czMarca(czEl('b', null, String(t.carteras)), 'cli_invertido', 'carteras', w) : czEl('b', null, '0'), pt ? `${pt.portafolios} ${pt.portafolios === 1 ? 'propuesta' : 'propuestas'} de portafolio, que no suman` : null);
});
dash.draw('cli-ports', (el) => {
  el.replaceChildren();
  const c = czCliente(), ca = czRows('carteras'), po = czRows('posiciones'), cc = czRows('cli_clases');
  if (!c || !ca || !po || !cc) { czEstado(el, ['carteras', 'posiciones']); return; }
  const id = String(c.cliente_id);
  const mias = ca.filter((r) => String(r.cliente_id) === id);
  if (!mias.length) { el.appendChild(czEl('p', 'hs-note', 'Este cliente aún no tiene portafolios.')); return; }
  for (const p of mias) {
    const w = `cliente_id=${czWhere(id)}&portafolio=${czWhere(p.portafolio)}`;
    const card = czEl('article', 'hs-card hs-cli-port');
    card.style.setProperty('--pf', czColorPerfil(String(p.portafolio).split(' ')[1]));
    const head = czEl('div', 'hs-cli-port-head');
    const hl = czEl('div', 'hs-cli-port-t');
    const h = czEl('h3'); h.append(czEl('span', 'hs-cli-port-name', p.portafolio), czEl('span', 'hs-pchip', p.moneda));
    hl.append(h, czEl('span', 'hs-note', `Desde ${czMes(p.inicio)}`));
    const hr = czEl('div', 'hs-cli-port-nums');
    const monto = czEl('div'); monto.append(czEl('span', 'hs-note', 'Monto propuesto'), czMarca(czEl('b', null, czMonto(p.monto, p.moneda)), 'carteras', 'monto', w));
    const r12 = Number(p.rent_12m);
    const rent = czEl('div'); rent.append(czEl('span', 'hs-note', 'Rentabilidad 12 meses'), czMarca(czEl('b', r12 >= 0 ? 'hs-up' : 'hs-down', `${r12 >= 0 ? '+' : ''}${czPct(r12)}`), 'carteras', 'rent_12m', w));
    hr.append(monto, rent);
    head.append(hl, hr);
    // composición por clase
    const clases = CZ.GRUPOS.map((g) => ({ g, v: (cc.find((r) => r.cliente_id === id && r.portafolio === p.portafolio && r.clase === g.nombre) || {}).peso || 0 })).filter((x) => x.v > 0);
    const bar = czEl('div', 'hs-cli-bar'); bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', 'Composición por clase: ' + clases.map((x) => `${x.g.nombre} ${czPct0(x.v)}`).join(', '));
    for (const x of clases) { const i = czEl('i'); i.style.width = `${x.v * 100}%`; i.style.backgroundColor = x.g.color; bar.appendChild(i); }
    const leg = czEl('ul', 'hs-legend');
    for (const x of clases) {
      const li = czEl('li'); const sw = czEl('i', 'hs-sw'); sw.style.backgroundColor = x.g.color;
      li.append(sw, czEl('span', null, `${x.g.nombre} `), czMarca(czEl('b', null, czPct0(x.v)), 'cli_clases', 'peso', `${w}&clase=${czWhere(x.g.nombre)}`));
      leg.appendChild(li);
    }
    // posiciones
    const sc = czEl('div', 'hs-scroll');
    const tb = czEl('table', 'hs-table');
    const thr = tb.createTHead().insertRow();
    for (const [t, l] of [['Instrumento', true], ['Nombre', true], ['Clase', true], ['Peso', false], ['Monto', false]]) thr.appendChild(czEl('th', l ? 'hs-l' : null, t));
    const body = tb.createTBody();
    for (const r of po.filter((x) => String(x.cliente_id) === id && x.portafolio === p.portafolio).sort((a, b) => Number(b.peso) - Number(a.peso))) {
      const tr = body.insertRow();
      const wi = `${w}&instrumento=${czWhere(r.instrumento)}`;
      const th = czEl('th', 'hs-l'); th.scope = 'row'; const sw = czEl('i', 'hs-sw'); sw.style.backgroundColor = czColorClase(r.clase); th.append(sw, document.createTextNode(r.instrumento)); tr.appendChild(th);
      tr.appendChild(czEl('td', 'hs-l', CZ.nombre(r.instrumento)));
      tr.appendChild(czEl('td', 'hs-l', r.clase));
      tr.appendChild(czMarca(czEl('td', null, czPct0(Number(r.peso))), 'posiciones', 'peso', wi));
      tr.appendChild(czMarca(czEl('td', null, czMonto(r.monto, p.moneda)), 'posiciones', 'monto', wi));
    }
    sc.appendChild(tb);
    card.append(head, bar, leg, sc);
    el.appendChild(card);
  }
});

// ---------- carteras reales de cada cliente (cada persona ve solo las suyas) ----------
const CZ_CARTERAS = 'harry/carteras';
CZ.carteraSim = CZ.carteraSim || null;
CZ.msgCart = CZ.msgCart || {};
CZ.monto = czMonto;
const czUid = async () => { const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); return { db, uid: await user.id() }; };
const czPos = (c) => { try { const p = typeof c.posiciones === 'string' ? JSON.parse(c.posiciones) : c.posiciones; return Array.isArray(p) ? p : []; } catch { return []; } };
CZ.posicionesCartera = czPos;

// precio de cierre más reciente del ticker hasta el mes `hasta` (incluido)
function czPrecio(pr, t, hasta) {
  const j = pr.tickers.indexOf(t);
  if (j < 0) return null;
  for (let i = pr.meses.length - 1; i >= 0; i--) {
    if (hasta && pr.meses[i] > hasta) continue;
    const v = pr.valores[i][j];
    if (v != null) return { precio: v, mes: pr.meses[i] };
  }
  return null;
}
CZ.precioDe = czPrecio;

// valoriza las posiciones del último mes cargado con el último precio disponible (hasta `hasta`).
// Con `mesPos`, usa las posiciones del último mes cargado que no pase de ese mes (siguen vigentes hasta la próxima carga).
function czValorizar(c, hasta, mesPos) {
  const pos = czPos(c);
  if (!pos.length) return { status: 'vacia', filas: [], total: 0, sinPrecio: [], mes: null };
  const pr = CZ.precios(c.moneda);
  if (pr.status !== 'ok') return { status: pr.status, filas: [], total: 0, sinPrecio: [], mes: null };
  const cargados = [...new Set(pos.map((p) => p.mes))].sort();
  const aptos = mesPos ? cargados.filter((m) => m <= mesPos) : cargados;
  if (!aptos.length) return { status: 'vacia', filas: [], total: 0, sinPrecio: [], mes: null };
  const mes = aptos.at(-1);
  const filas = [], sinPrecio = [];
  let total = 0, mesPrecio = null;
  for (const p of pos.filter((x) => x.mes === mes)) {
    const q = czPrecio(pr, p.ticker, hasta);
    if (!q) { sinPrecio.push(p.ticker); continue; }
    const valor = q.precio * p.cantidad;
    total += valor;
    if (!mesPrecio || q.mes > mesPrecio) mesPrecio = q.mes;
    filas.push({ ticker: p.ticker, cantidad: p.cantidad, precio: q.precio, valor });
  }
  for (const f of filas) f.peso = total > 0 ? f.valor / total : 0;
  return { status: 'ok', mes, mesPrecio, filas, total, sinPrecio, pr };
}
CZ.valorizar = czValorizar;

// capital invertido mes a mes: desde el primer mes cargado hasta el último cierre disponible.
// En los meses sin CSV siguen vigentes las últimas posiciones cargadas, valorizadas con el precio de ese mes.
function czSerie(c) {
  const pos = czPos(c);
  const pr = CZ.precios(c.moneda);
  if (!pos.length || pr.status !== 'ok') return [];
  const cargados = new Set(pos.map((p) => p.mes));
  const ini = [...cargados].sort()[0];
  const fin = [pr.meses.at(-1), [...cargados].sort().at(-1)].sort().at(-1);
  const meses = [];
  let m = ini;
  for (let k = 0; k < 600 && m <= fin; k++) {
    meses.push(m);
    const y = Number(m.slice(0, 4)), mo = Number(m.slice(5, 7));
    m = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
  }
  return meses.map((mes) => { const v = czValorizar(c, mes, mes); return { mes, total: v.total, cargado: cargados.has(mes), mesPos: v.mes }; });
}
CZ.serieCartera = czSerie;
CZ.mesCart = CZ.mesCart || {};

function czGrafSerie(box, c, serie, sel, alElegir) {
  const W = Math.max(260, box.clientWidth), H = 170, m = { t: 22, r: 8, b: 24, l: 8 };
  const max = d3.max(serie, (d) => d.total) || 1;
  const svg = d3.select(box).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img')
    .attr('aria-label', `Capital invertido de ${c.nombre} por mes: ` + serie.map((d) => `${czMes(d.mes)} ${czMonto(d.total, c.moneda)}`).join(', '));
  const x = d3.scaleBand().domain(serie.map((d) => d.mes)).range([m.l, W - m.r]).padding(0.2);
  const y = d3.scaleLinear().domain([0, max]).nice().range([H - m.b, m.t]);
  const paso = Math.max(1, Math.ceil(serie.length / Math.max(2, Math.floor(W / 60))));
  svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(serie.map((d) => d.mes).filter((_, i) => i % paso === 0 || serie[i].mes === sel)).tickFormat((d) => `${CZ_MESES[Number(d.slice(5, 7)) - 1]} ${d.slice(2, 4)}`).tickSizeOuter(0));
  const g = svg.selectAll('g.bar').data(serie).join('g').attr('class', 'bar').style('cursor', 'pointer');
  g.append('rect').attr('x', (d) => x(d.mes)).attr('width', x.bandwidth()).attr('y', (d) => y(d.total)).attr('height', (d) => Math.max(0, y(0) - y(d.total))).attr('rx', 2)
    .style('fill', (d) => (d.mes === sel ? 'var(--hs-brand)' : 'color-mix(in oklab, var(--hs-brand) 40%, var(--color-panel))'))
    .style('stroke', (d) => (d.cargado ? 'var(--color-fg-muted)' : 'none')).style('stroke-width', 1);
  g.append('rect').attr('x', (d) => x(d.mes)).attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.t - m.b).style('fill', 'transparent')
    .on('click', (ev, d) => alElegir(d.mes)).append('title').text((d) => `${czMes(d.mes)}: ${czMonto(d.total, c.moneda)}${d.cargado ? ' · CSV cargado' : ''}`);
  const s = serie.find((d) => d.mes === sel);
  if (s) {
    const tx = Math.min(Math.max(x(s.mes) + x.bandwidth() / 2, 60), W - 60);
    svg.append('text').attr('x', tx).attr('y', Math.max(12, y(s.total) - 6)).attr('text-anchor', 'middle').style('font-weight', 500).text(czMonto(s.total, c.moneda));
  }
}

// CSV: mes, ticker, cantidad (acepta encabezado, coma o punto y coma)
function czLeerCsv(txt) {
  const filas = [], errores = [];
  let primera = true;
  String(txt).replace(/^﻿/, '').split(/\r?\n/).forEach((l, i) => {
    const s = l.trim();
    if (!s) return;
    const sep = s.includes(';') ? ';' : s.includes('\t') ? '\t' : ',';
    const c = s.split(sep).map((x) => x.trim().replace(/^"|"$/g, ''));
    const m = /^(\d{4})[-/](\d{1,2})/.exec(c[0] || '');
    if (!m) { if (primera) { primera = false; return; } errores.push(`Línea ${i + 1}: el mes «${c[0]}» no es válido (usa AAAA-MM).`); return; }
    primera = false;
    if (c.length < 3) { errores.push(`Línea ${i + 1}: faltan columnas (mes, ticker, cantidad).`); return; }
    let ct = c[2].replace(/\s/g, '');
    if (sep !== ',') ct = ct.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
    const cant = Number(ct), tk = c[1].toUpperCase();
    if (!tk) { errores.push(`Línea ${i + 1}: falta el ticker.`); return; }
    if (!isFinite(cant) || cant < 0) { errores.push(`Línea ${i + 1}: la cantidad «${c[2]}» no es válida.`); return; }
    filas.push({ mes: `${m[1]}-${String(m[2]).padStart(2, '0')}`, ticker: tk, cantidad: cant });
  });
  const acc = new Map();
  for (const f of filas) { const k = `${f.mes}|${f.ticker}`; acc.set(k, (acc.get(k) || 0) + f.cantidad); }
  return { filas: [...acc].map(([k, v]) => { const [mes, ticker] = k.split('|'); return { mes, ticker, cantidad: v }; }), errores };
}
CZ.leerCsv = czLeerCsv;

async function czSubir(c, file) {
  let txt = '';
  try { txt = await file.text(); } catch { txt = ''; }
  const { filas, errores } = czLeerCsv(txt);
  if (!filas.length) { CZ.msgCart[c.id] = { err: errores.length ? errores.slice(0, 5) : ['El archivo no trae posiciones (mes, ticker, cantidad).'] }; dash.draw('cli-carteras'); return; }
  const meses = [...new Set(filas.map((f) => f.mes))].sort();
  const previas = czPos(c);
  const reemplazados = meses.filter((m) => previas.some((p) => p.mes === m));
  // un mes que ya estaba se borra entero y queda el del archivo
  const nuevas = previas.filter((p) => !meses.includes(p.mes)).concat(filas)
    .sort((a, b) => a.mes.localeCompare(b.mes) || a.ticker.localeCompare(b.ticker));
  const pr = CZ.precios(c.moneda);
  const sinPrecio = pr.status === 'ok' ? [...new Set(filas.map((f) => f.ticker))].filter((t) => !pr.tickers.includes(t)) : [];
  try {
    const { db, uid } = await czUid();
    await db.doc(`data/users/${uid}/${CZ_CARTERAS}/${c.id}`).set({
      cliente_id: String(c.cliente_id), nombre: c.nombre, moneda: c.moneda, creada: c.creada || new Date().toISOString(),
      actualizada: new Date().toISOString(), posiciones: JSON.stringify(nuevas), asignacion: c.asignacion || null,
    });
    const avisos = errores.slice(0, 5);
    if (sinPrecio.length) avisos.push(`Sin precios en ${c.moneda}: ${sinPrecio.join(', ')}. Quedan guardados pero no se valorizan.`);
    CZ.msgCart[c.id] = { ok: `Se cargaron ${filas.length} posiciones de ${meses.map(czMes).join(', ')}.${reemplazados.length ? ` Se reemplazó ${reemplazados.map(czMes).join(', ')}.` : ''}`, avisos };
  } catch { CZ.msgCart[c.id] = { err: ['No se pudo guardar el archivo. Vuelve a intentarlo.'] }; }
  dash.draw('cli-carteras');
}

// crear cartera desde la ficha del cliente
document.querySelectorAll('#hs-form-cartera').forEach((f) => f.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const inp = f.querySelector('#hs-cart-nombre'), sel = f.querySelector('#hs-cart-moneda');
  const nombre = inp ? inp.value.trim() : '', moneda = sel ? sel.value : 'CLP';
  document.querySelectorAll('#hs-cart-err').forEach((p) => { p.hidden = true; });
  if (!nombre || !CZ.clienteSel) return;
  const btn = f.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  try {
    const { db, uid } = await czUid();
    await db.collection(`data/users/${uid}/${CZ_CARTERAS}`).add({ cliente_id: String(CZ.clienteSel), nombre, moneda, creada: new Date().toISOString(), posiciones: '[]' });
    if (inp) inp.value = '';
  } catch { document.querySelectorAll('#hs-cart-err').forEach((p) => { p.hidden = false; }); }
  if (btn) btn.disabled = false;
}));

// abre el simulador en la moneda de la cartera
function czSimular(c) {
  const cli = czCliente();
  if (CZ.nueva) CZ.nueva();
  const d = CZ.draft;
  if (c.moneda !== 'USD') { Object.assign(d, CZ.copia(CZ.baseMoneda(c.moneda))); d.etfs = null; d.moneda = c.moneda; CZ.cargarCampos(); }
  CZ.carteraSim = { id: c.id, nombre: c.nombre, moneda: c.moneda, cliente: cli ? cli.nombre : '', caja: 0 };
  document.querySelectorAll('#hs-caja').forEach((i) => { i.value = ''; });
  document.querySelectorAll('#cartera-simulada').forEach((e) => { e.hidden = false; });
  CZ.simNombre = `${c.nombre}${cli ? ` · ${cli.nombre}` : ''}`;
  for (const n of ['bc-sim', 'sim-cartera', 'caja-moneda']) dash.draw(n);
  if (CZ.irA) CZ.irA(0, false);
}
CZ.simularCartera = czSimular;

document.querySelectorAll('#hs-caja').forEach((inp) => inp.addEventListener('input', () => {
  if (!CZ.carteraSim) return;
  const v = Number(String(inp.value).replace(',', '.'));
  CZ.carteraSim.caja = isFinite(v) && v > 0 ? v : 0;
  for (const n of ['sim-cartera', 'g-proximo', 'prox-estado']) dash.draw(n);
}));
document.querySelectorAll('#hs-desvincular').forEach((b) => b.addEventListener('click', () => {
  CZ.carteraSim = null;
  document.querySelectorAll('#cartera-simulada').forEach((e) => { e.hidden = true; });
  for (const n of ['g-proximo', 'prox-estado']) dash.draw(n);
}));

dash.draw('caja-moneda', (el) => { el.textContent = CZ.carteraSim && CZ.carteraSim.moneda === 'USD' ? 'US$' : '$'; });
dash.draw('sim-cartera', (el) => {
  el.replaceChildren();
  const s = CZ.carteraSim;
  if (!s) { el.textContent = '—'; return; }
  const r = czRows('mis_carteras'), c = r ? r.find((x) => x.id === s.id) : null;
  const t = czEl('div', 'hs-sim-cartera-n');
  t.append(czEl('b', null, s.nombre), czEl('span', 'hs-pchip', s.moneda), czEl('span', 'hs-note', s.cliente));
  el.appendChild(t);
  if (!c) return;
  const v = czValorizar(c);
  let txt = '';
  if (v.status === 'ok') txt = `Posiciones a ${czMes(v.mes)}: ${czMonto(v.total, s.moneda)}${s.caja > 0 ? ` + caja ${czMonto(s.caja, s.moneda)} = ${czMonto(v.total + s.caja, s.moneda)}` : ''}`;
  else if (v.status === 'vacia') txt = `Sin posiciones cargadas${s.caja > 0 ? ` · caja ${czMonto(s.caja, s.moneda)}` : ''}`;
  if (txt) el.appendChild(czEl('span', 'hs-note', txt));
});

dash.draw('cli-carteras', (el) => {
  el.replaceChildren();
  const r = dash.data('mis_carteras');
  if (r.status !== 'ok') { czEstado(el, ['mis_carteras']); return; }
  const mias = (Array.isArray(r.data) ? r.data : []).filter((c) => String(c.cliente_id) === String(CZ.clienteSel))
    .sort((a, b) => String(a.creada || '').localeCompare(String(b.creada || '')));
  if (!mias.length) { el.appendChild(czEl('p', 'hs-note', 'Este cliente aún no tiene carteras. Crea la primera arriba.')); return; }
  for (const c of mias) {
    // mes elegido de esta cuenta (por defecto el último)
    const serie = czSerie(c);
    let sel = CZ.mesCart[c.id];
    if (!serie.some((d) => d.mes === sel)) sel = serie.length ? serie.at(-1).mes : null;
    const v = sel ? czValorizar(c, sel, sel) : czValorizar(c);
    const card = czEl('article', 'hs-cart');
    el.appendChild(card); // en la página desde ya, para que el gráfico mida su ancho
    const head = czEl('div', 'hs-cart-head');
    const ht = czEl('div', 'hs-cart-t');
    const h = czEl('h4'); h.append(czEl('span', null, c.nombre), czEl('span', 'hs-pchip', c.moneda));
    const meses = [...new Set(czPos(c).map((p) => p.mes))].sort();
    let meta = 'Sin posiciones: sube un CSV.';
    if (v.status === 'ok') meta = `${czMes(sel || v.mes)}: ${czMonto(v.total, c.moneda)} · posiciones de ${czMes(v.mes)}, precios de ${czMes(v.mesPrecio)}`;
    else if (v.status === 'loading') meta = 'Cargando precios…';
    ht.append(h, czEl('span', 'hs-note', meta));
    const acc = czEl('div', 'hs-cart-acc');
    const up = czEl('label', 'hs-btn hs-small hs-upload');
    const fi = document.createElement('input'); fi.type = 'file'; fi.accept = '.csv,text/csv,text/plain';
    fi.setAttribute('aria-label', `Subir CSV de posiciones para ${c.nombre}`);
    fi.onchange = () => { const f = fi.files && fi.files[0]; if (f) czSubir(c, f); fi.value = ''; };
    up.append(fi, document.createTextNode('Subir CSV'));
    const sim = czEl('button', 'hs-btn hs-go hs-small', 'Simular con Harry →'); sim.type = 'button';
    sim.onclick = () => czSimular(c);
    const AD = CZ;
    const txAsig = AD.textoAsignacion ? AD.textoAsignacion(c) : null;
    if (txAsig) ht.appendChild(czEl('span', 'hs-asig-chip', `Asignada a ${txAsig}`));
    const asig = czEl('button', 'hs-btn hs-small', txAsig ? 'Cambiar asignación' : 'Asignar'); asig.type = 'button';
    asig.setAttribute('aria-expanded', AD.asignando && AD.asignando[c.id] ? 'true' : 'false');
    asig.onclick = () => {
      AD.asignando = AD.asignando || {};
      if (AD.asignando[c.id]) delete AD.asignando[c.id];
      else { const a = AD.asignacionDe ? AD.asignacionDe(c) : null; AD.asignando[c.id] = { valor: a ? `${a.tipo}|${a.id}` : '', perfil: a ? a.perfil || null : null }; }
      dash.draw('cli-carteras');
    };
    const real = czEl('button', 'hs-btn hs-small', 'Realizar asignación'); real.type = 'button';
    real.disabled = true; real.title = 'Pronto';
    acc.append(up, asig, real, sim);
    head.append(ht, acc);
    card.appendChild(head);
    if (AD.panelAsignar) {
      AD.panelAsignar(c, card, async (a) => {
        const { db, uid } = await czUid();
        await db.doc(`data/users/${uid}/${CZ_CARTERAS}/${c.id}`).set({
          cliente_id: String(c.cliente_id), nombre: c.nombre, moneda: c.moneda, creada: c.creada || new Date().toISOString(),
          actualizada: new Date().toISOString(), posiciones: typeof c.posiciones === 'string' ? c.posiciones : JSON.stringify(czPos(c)),
          asignacion: JSON.stringify(a),
        });
      });
    }
    const msg = CZ.msgCart[c.id];
    if (msg) {
      const box = czEl('div', 'hs-cart-msg' + (msg.err ? ' is-err' : ''));
      if (msg.ok) box.appendChild(czEl('p', null, msg.ok));
      for (const x of msg.err || msg.avisos || []) box.appendChild(czEl('p', 'hs-note', x));
      card.appendChild(box);
    }
    // capital invertido por mes, con botones para cambiar de mes
    if (serie.length) {
      const graf = czEl('div', 'hs-cart-graf');
      const barra = czEl('div', 'hs-cart-mes');
      barra.appendChild(czEl('span', 'hs-note', 'Capital invertido por mes'));
      const nav = czEl('div', 'hs-cart-mes-nav');
      const i = serie.findIndex((d) => d.mes === sel);
      const elegir = (mes) => { CZ.mesCart[c.id] = mes; dash.draw('cli-carteras'); };
      const ant = czEl('button', 'hs-btn hs-small', '‹'); ant.type = 'button'; ant.disabled = i <= 0;
      ant.setAttribute('aria-label', 'Mes anterior'); ant.onclick = () => elegir(serie[i - 1].mes);
      const sMes = document.createElement('select'); sMes.className = 'dash-select hs-input hs-cart-sel';
      sMes.setAttribute('aria-label', `Mes de ${c.nombre}`);
      for (const d of serie.slice().reverse()) sMes.appendChild(new Option(`${czMes(d.mes)}${d.cargado ? ' · CSV' : ''}`, d.mes));
      sMes.value = sel; sMes.onchange = () => elegir(sMes.value);
      const sig = czEl('button', 'hs-btn hs-small', '›'); sig.type = 'button'; sig.disabled = i >= serie.length - 1;
      sig.setAttribute('aria-label', 'Mes siguiente'); sig.onclick = () => elegir(serie[i + 1].mes);
      nav.append(ant, sMes, sig);
      barra.appendChild(nav);
      const box = czEl('div', 'hs-cart-chart');
      graf.append(barra, box);
      const prev = i > 0 ? serie[i - 1] : null, cur = serie[i];
      if (prev && prev.total > 0 && cur) {
        const d = cur.total / prev.total - 1;
        graf.appendChild(czEl('span', 'hs-note', `Variación frente a ${czMes(prev.mes)}: ${d >= 0 ? '+' : ''}${czPct(d)} (${d >= 0 ? '+' : '−'}${czMonto(Math.abs(cur.total - prev.total), c.moneda)}). Barras con borde: meses con CSV; en los demás siguen las últimas posiciones cargadas.`));
      }
      card.appendChild(graf);
      czGrafSerie(box, c, serie, sel, elegir);
    }
    if (v.status === 'ok' && (v.filas.length || v.sinPrecio.length)) {
      const sc = czEl('div', 'hs-scroll');
      const tb = czEl('table', 'hs-table');
      const thr = tb.createTHead().insertRow();
      for (const [t, l] of [['Instrumento', true], ['Nombre', true], ['Cantidad', false], ['Precio', false], ['Valor', false], ['Peso', false]]) thr.appendChild(czEl('th', l ? 'hs-l' : null, t));
      const body = tb.createTBody();
      for (const f of v.filas.slice().sort((a, b) => b.valor - a.valor)) {
        const tr = body.insertRow();
        const g = CZ.GRUPOS.find((x) => x.id === CZ.grupo(f.ticker, CZ.baseMoneda(c.moneda))) || CZ.GRUPOS[0];
        const th = czEl('th', 'hs-l'); th.scope = 'row'; const sw = czEl('i', 'hs-sw'); sw.style.backgroundColor = g.color; th.append(sw, document.createTextNode(f.ticker)); tr.appendChild(th);
        tr.appendChild(czEl('td', 'hs-l', CZ.nombre(f.ticker)));
        tr.appendChild(czEl('td', null, czDec(f.cantidad)));
        tr.appendChild(czEl('td', null, `${c.moneda === 'USD' ? 'US$' : '$'} ${czDec(f.precio)}`));
        tr.appendChild(czEl('td', null, czMonto(f.valor, c.moneda)));
        tr.appendChild(czEl('td', null, czPct(f.peso)));
      }
      for (const t of v.sinPrecio) {
        const tr = body.insertRow();
        const th = czEl('th', 'hs-l'); th.scope = 'row'; th.textContent = t; tr.appendChild(th);
        tr.appendChild(czEl('td', 'hs-l', 'Sin precio en esta moneda'));
        for (let k = 0; k < 4; k++) tr.appendChild(czEl('td', null, '—'));
      }
      sc.appendChild(tb);
      card.appendChild(sc);
    }
    const pie = czEl('p', 'hs-note hs-cart-pie');
    pie.textContent = (meses.length ? `Meses cargados: ${meses.map(czMes).join(', ')}. ` : '') + 'CSV con mes, ticker y cantidad, por ejemplo «2026-09,VAPORES.SN,200». Si subes un mes que ya existe, se reemplaza completo.';
    card.appendChild(pie);
    el.appendChild(card);
  }
});

// ---------- inicio ----------
dash.draw('saludo', (el) => {
  const h = new Date().getHours();
  el.textContent = h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
});
dash.draw('fecha-hoy', (el) => {
  const f = new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
  el.textContent = f.charAt(0).toUpperCase() + f.slice(1);
});
dash.draw('home-cli', (el) => { const r = czRows('clientes'); el.textContent = r ? String(r.length) : '—'; });
dash.draw('home-port', (el) => { const r = czRows('carteras'); el.textContent = r ? String(r.length) : '—'; });
dash.draw('home-recientes', (el) => {
  el.replaceChildren();
  const g = czRows('guardadas');
  if (!g) { czEstado(el, ['guardadas']); return; }
  const filas = g.slice().sort((a, b) => String(b.guardada || '').localeCompare(String(a.guardada || ''))).slice(0, 4);
  if (!filas.length) {
    el.appendChild(CZ.vacio({ icono: 'simulacion', titulo: 'Aún no tienes simulaciones guardadas', texto: 'Crea una y guárdala desde sus resultados para verla aquí.', boton: { texto: 'Ir a Portafolios →', icono: null, accion: () => CZ.ir && CZ.ir('portafolios') } }));
    return;
  }
  const ul = czEl('ul', 'hs-mini-list');
  for (const f of filas) {
    const li = czEl('li', 'hs-mini-row');
    const ico = czEl('span', 'hs-mini-ico', f.moneda || '·');
    const t = czEl('div', 'hs-mini-t');
    const per = Number(f.perfiles);
    t.append(czEl('b', null, f.nombre || 'Simulación sin nombre'), czEl('span', 'hs-note', [per ? `${per} ${per === 1 ? 'perfil' : 'perfiles'}` : null, f.mejor_perfil && isFinite(Number(f.mejor_ret)) ? `${f.mejor_perfil} ${CZ.pct1(Number(f.mejor_ret))} anual` : null].filter(Boolean).join(' · ')));
    const b = czEl('button', 'hs-btn hs-small', 'Abrir'); b.type = 'button'; b.disabled = !f.condiciones;
    b.onclick = () => { if (CZ.abrir) CZ.abrir(f); };
    li.append(ico, t, b); ul.appendChild(li);
  }
  el.appendChild(ul);
});
dash.draw('home-clientes', (el) => {
  el.replaceChildren();
  const cl = czRows('clientes'), tot = czRows('cli_totales');
  if (!cl || !tot) { czEstado(el, ['clientes', 'carteras']); return; }
  const ul = czEl('ul', 'hs-mini-list');
  const aumDe = (c) => { const f = CZ.agBase ? (CZ.agBase() || []).find((x) => x.id === String(c.cliente_id)) : null; return f ? f.eq : 0; };
  for (const c of cl.slice().sort((a, b) => aumDe(b) - aumDe(a)).slice(0, 5)) {
    const li = czEl('li', 'hs-mini-row');
    const t = czEl('div', 'hs-mini-t');
    const n = tot.find((r) => r.cliente_id === String(c.cliente_id));
    t.append(czEl('b', null, c.nombre), czEl('span', 'hs-note', `${c.perfil} · ${n ? n.portafolios : 0} ${n && n.portafolios === 1 ? 'portafolio' : 'portafolios'}`));
    const b = czEl('button', 'hs-btn hs-small', 'Ver'); b.type = 'button'; b.onclick = () => czVer(String(c.cliente_id));
    li.append(czAvatar(c), t, b); ul.appendChild(li);
  }
  el.appendChild(ul);
});
