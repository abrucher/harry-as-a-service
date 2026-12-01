// ---------- portafolios adaptados (compartidos: todos los ven, los editores los crean y modifican) y asignación de carteras ----------
const AD = window.HS;
const AD_PATH = 'data/harry/adaptados';
const adEl = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const adAll = (sel) => document.querySelectorAll(sel);
const adRows = (id) => { const r = dash.data(id); return r.status === 'ok' && Array.isArray(r.data) ? r.data : null; };
const adLoc = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3] });
const adP1 = adLoc.format('.1~%');
const AD_MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const adMes = (m) => { const s = String(m || ''); return s.length >= 7 ? `${AD_MESES[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}` : '—'; };
const adMesesDe = (p) => { try { const m = typeof p.meses === 'string' ? JSON.parse(p.meses) : p.meses; return Array.isArray(m) ? m.slice().sort((a, b) => String(a.mes).localeCompare(String(b.mes))) : []; } catch { return []; } };
AD.mesesAdaptado = adMesesDe;
const adHoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

// ---------- editor ----------
// estado del editor: id (null = nuevo), nombre, moneda, meses guardados, mes elegido ('nuevo' o AAAA-MM) y filas en edición
AD.ed = AD.ed || null;
function adAbrir(p, modo, paso) {
  const meses = p ? adMesesDe(p) : [];
  const ult = meses.at(-1);
  AD.ed = { id: p ? p.id : null, nombre: p ? p.nombre : '', moneda: p ? p.moneda : 'CLP', creado: p ? p.creado : null, meses, errores: [], msg: null,
    mesSel: modo === 'nuevo' || !ult ? 'nuevo' : ult.mes, mesNuevo: adHoy(), filas: [] };
  adCargarFilas(modo === 'nuevo' && ult ? ult : null);
  AD.cErr0 = null;
  adAll('#ad-nombre').forEach((i) => { i.value = AD.ed.nombre; });
  adAll('#ad-mes').forEach((i) => { i.value = AD.ed.mesNuevo; });
  adPintarMes();
  // el flujo custom es una vista propia con pasos: datos, composición y revisión
  if (AD.ir) AD.ir('custom');
  if (AD.cIr) AD.cIr(paso != null ? paso : p ? 1 : 0);
}
AD.abrirAdaptado = adAbrir;
// carga en las filas los pesos de un mes (o del mes elegido)
function adCargarFilas(desde) {
  const e = AD.ed;
  const m = desde || e.meses.find((x) => x.mes === e.mesSel);
  e.filas = m ? m.pesos.map((p) => ({ ticker: p.ticker, pct: Math.round(p.peso * 10000) / 100 })) : [{ ticker: '', pct: 0 }];
  if (!e.filas.length) e.filas.push({ ticker: '', pct: 0 });
}
function adPintarMes() {
  const nuevo = !AD.ed || AD.ed.mesSel === 'nuevo';
  adAll('#ad-mes-nuevo-lbl').forEach((l) => { l.hidden = !nuevo; });
  // un portafolio nuevo no tiene meses guardados: solo se pide desde cuándo rige
  adAll('#ad-mes-sel-lbl').forEach((l) => { l.hidden = !AD.ed || !AD.ed.meses.length; });
  adAll('#ad-borrar-mes').forEach((b) => { b.hidden = nuevo || !AD.ed || AD.ed.meses.length < 2; });
}
AD.pintarMesAdaptado = () => adPintarMes();
function adCerrar() { AD.ed = null; if (AD.pfDesde && AD.verPortafolio) AD.verPortafolio(AD.pfDesde); else if (AD.ir) AD.ir('portafolios'); }

adAll('[data-nuevo-adaptado]').forEach((b) => b.addEventListener('click', () => { if (AD.ir && AD.vista !== 'portafolios') AD.ir('portafolios'); adAbrir(null, 'nuevo'); }));
adAll('#ad-cancelar').forEach((b) => b.addEventListener('click', adCerrar));
adAll('#ad-nombre').forEach((i) => i.addEventListener('input', () => { if (AD.ed) AD.ed.nombre = i.value; }));
adAll('#ad-moneda').forEach((s) => s.addEventListener('change', () => {
  if (!AD.ed) return;
  AD.ed.moneda = s.value; AD.ed.filas = [{ ticker: '', pct: 0 }];
  dash.draw('ad-filas'); dash.draw('ad-total');
}));
adAll('#ad-mes').forEach((i) => i.addEventListener('change', () => { if (AD.ed) AD.ed.mesNuevo = i.value; }));
adAll('#ad-mes-sel').forEach((s) => s.addEventListener('change', () => {
  const e = AD.ed; if (!e) return;
  e.mesSel = s.value;
  if (s.value === 'nuevo') adCargarFilas(e.meses.at(-1) || null); else adCargarFilas();
  adPintarMes();
  dash.draw('ad-filas'); dash.draw('ad-total');
}));
adAll('#ad-agregar').forEach((b) => b.addEventListener('click', () => { if (!AD.ed) return; AD.ed.filas.push({ ticker: '', pct: 0 }); dash.draw('ad-filas'); dash.draw('ad-total'); }));
adAll('#ad-repartir').forEach((b) => b.addEventListener('click', () => {
  const e = AD.ed; if (!e) return;
  const con = e.filas.filter((f) => f.ticker);
  if (!con.length) return;
  const base = Math.floor((10000 / con.length)) / 100;
  con.forEach((f, i) => { f.pct = i === 0 ? Math.round((100 - base * (con.length - 1)) * 100) / 100 : base; });
  dash.draw('ad-filas'); dash.draw('ad-total');
}));

dash.draw('ad-titulo', (el) => {
  const e = AD.ed;
  el.textContent = !e ? 'Portafolio custom' : e.id ? `Editar ${e.nombre || 'portafolio custom'}` : 'Nuevo portafolio custom';
});
dash.draw('ad-meses', (sel) => {
  const e = AD.ed;
  sel.replaceChildren();
  if (!e) return;
  for (const m of e.meses.slice().reverse()) sel.appendChild(new Option(adMes(m.mes), m.mes));
  sel.appendChild(new Option('Nueva composición (otro mes)', 'nuevo'));
  sel.value = e.mesSel;
});
dash.draw('ad-filas', (el) => {
  el.replaceChildren();
  const e = AD.ed;
  if (!e) return;
  const pr = AD.precios(e.moneda);
  if (pr.status !== 'ok') { el.appendChild(adEl('p', 'hs-note', pr.status === 'error' ? 'No se pudieron cargar los instrumentos.' : 'Cargando instrumentos…')); return; }
  const d = AD.baseMoneda(e.moneda);
  const tb = adEl('table', 'hs-table hs-ad-tabla');
  const hr = tb.createTHead().insertRow();
  for (const [t, l] of [['Instrumento', true], ['Clase', true], ['% del portafolio', false], ['', false]]) hr.appendChild(adEl('th', l ? 'hs-l' : null, t));
  const body = tb.createTBody();
  e.filas.forEach((f, i) => {
    const tr = body.insertRow();
    const td1 = tr.insertCell(); td1.className = 'hs-l';
    const s = document.createElement('select'); s.className = 'dash-select hs-input'; s.setAttribute('aria-label', `Instrumento ${i + 1}`);
    s.appendChild(new Option('Elige un instrumento…', ''));
    const usados = new Set(e.filas.map((x, k) => (k === i ? null : x.ticker)).filter(Boolean));
    for (const g of AD.GRUPOS) {
      const lista = pr.tickers.filter((t) => AD.grupo(t, d) === g.id && !usados.has(t));
      if (!lista.length) continue;
      const og = document.createElement('optgroup'); og.label = g.nombre;
      for (const t of lista) og.appendChild(new Option(`${t} · ${AD.nombre(t)}`, t));
      s.appendChild(og);
    }
    if (f.ticker && !pr.tickers.includes(f.ticker)) s.appendChild(new Option(`${f.ticker} (sin precios)`, f.ticker));
    s.value = f.ticker;
    s.onchange = () => { f.ticker = s.value; dash.draw('ad-filas'); dash.draw('ad-total'); };
    td1.appendChild(s);
    const td2 = tr.insertCell(); td2.className = 'hs-l';
    td2.textContent = f.ticker ? (AD.GRUPOS.find((g) => g.id === AD.grupo(f.ticker, d)) || { nombre: '' }).nombre : '';
    const td3 = tr.insertCell();
    const w = adEl('span', 'hs-suffix hs-ad-pct');
    const inp = document.createElement('input'); inp.type = 'number'; inp.min = '0'; inp.max = '100'; inp.step = 'any'; inp.inputMode = 'decimal'; inp.className = 'hs-input';
    inp.setAttribute('aria-label', `% de ${f.ticker || `instrumento ${i + 1}`}`);
    inp.value = f.pct ? String(f.pct) : '';
    inp.oninput = () => { f.pct = Number(String(inp.value).replace(',', '.')) || 0; dash.draw('ad-total'); };
    w.append(inp, adEl('span', null, '%'));
    td3.appendChild(w);
    const td4 = tr.insertCell();
    const x = adEl('button', 'hs-btn hs-small hs-ad-x', '✕'); x.type = 'button';
    x.setAttribute('aria-label', `Quitar ${f.ticker || 'fila'}`);
    x.onclick = () => { e.filas.splice(i, 1); if (!e.filas.length) e.filas.push({ ticker: '', pct: 0 }); dash.draw('ad-filas'); dash.draw('ad-total'); };
    td4.appendChild(x);
  });
  const sc = adEl('div', 'hs-scroll'); sc.appendChild(tb);
  el.appendChild(sc);
});
// total en vivo: cuánto falta para 100%, barra de avance y reparto por clase
dash.draw('ad-total', (el) => {
  const e = AD.ed;
  el.replaceChildren();
  if (!e) { el.textContent = '—'; return; }
  const tot = e.filas.reduce((s, f) => s + (Number(f.pct) || 0), 0);
  const ok = Math.abs(tot - 100) < 0.01, sobra = tot > 100.005;
  const f2 = adLoc.format(',.2~f');
  const top = adEl('div', 'hs-c-vivo-top');
  const est = adEl('span', 'hs-c-est ' + (ok ? 'is-ok' : sobra ? 'is-bad' : 'is-warn'), ok ? 'Listo: suma 100%' : sobra ? `Sobran ${f2(tot - 100)} puntos` : `Faltan ${f2(100 - tot)} puntos`);
  top.append(adEl('span', null, 'Total asignado'), adEl('b', null, `${f2(tot)}%`), est);
  const bar = adEl('div', 'hs-c-prog' + (ok ? ' is-ok' : sobra ? ' is-bad' : ''));
  const d = AD.baseMoneda(e.moneda);
  for (const f of e.filas.filter((x) => x.ticker && x.pct > 0)) {
    const i = adEl('i'); i.style.width = `${Math.min(100, f.pct)}%`;
    i.style.backgroundColor = (AD.GRUPOS.find((g) => g.id === AD.grupo(f.ticker, d)) || { color: 'var(--color-fg-muted)' }).color;
    i.title = `${f.ticker} ${f2(f.pct)}%`; bar.appendChild(i);
  }
  const cls = new Map();
  for (const f of e.filas.filter((x) => x.ticker && x.pct > 0)) { const g = AD.GRUPOS.find((x) => x.id === AD.grupo(f.ticker, d)); if (g) cls.set(g.nombre, (cls.get(g.nombre) || 0) + f.pct); }
  const chips = adEl('div', 'hs-c-clases');
  for (const g of AD.GRUPOS) if (cls.has(g.nombre)) { const c = adEl('span', 'hs-c-clase'); const sw = adEl('i'); sw.style.backgroundColor = g.color; c.append(sw, `${g.nombre} ${f2(cls.get(g.nombre))}%`); chips.appendChild(c); }
  el.append(top, bar);
  if (chips.childElementCount) el.appendChild(chips);
});
dash.draw('ad-errores', (el) => {
  const e = AD.ed;
  el.replaceChildren(...((e && e.errores) || []).map((m) => adEl('p', null, m)));
  if (e && e.msg) el.appendChild(adEl('p', 'is-ok', e.msg));
});

AD.validarAdaptado = () => adValidar();
function adValidar() {
  const e = AD.ed, err = [];
  if (!String(e.nombre || '').trim()) err.push('Ponle un nombre al portafolio.');
  const mes = e.mesSel === 'nuevo' ? String(e.mesNuevo || '') : e.mesSel;
  if (!/^\d{4}-\d{2}$/.test(mes)) err.push('Elige el mes (AAAA-MM).');
  if (e.mesSel === 'nuevo' && e.meses.some((m) => m.mes === mes)) err.push(`${adMes(mes)} ya existe: elígelo en la lista para modificarlo.`);
  const filas = e.filas.filter((f) => f.ticker || f.pct);
  if (!filas.length) err.push('Agrega al menos un instrumento.');
  if (filas.some((f) => !f.ticker)) err.push('Hay filas con % pero sin instrumento.');
  if (filas.some((f) => !(f.pct > 0))) err.push('Cada instrumento necesita un % mayor que 0 (quita los que no van).');
  const tks = filas.map((f) => f.ticker).filter(Boolean);
  if (new Set(tks).size !== tks.length) err.push('Hay instrumentos repetidos.');
  const tot = filas.reduce((s, f) => s + (Number(f.pct) || 0), 0);
  if (Math.abs(tot - 100) >= 0.01) err.push(`Los pesos suman ${adLoc.format(',.2~f')(tot)}%: deben sumar 100%.`);
  return { err, mes, filas };
}

async function adEscribir(meses) {
  const e = AD.ed;
  const db = await claude.use('db');
  if (!db) throw new Error('sin db');
  const doc = { nombre: String(e.nombre).trim(), moneda: e.moneda, creado: e.creado || new Date().toISOString(), actualizado: new Date().toISOString(), meses: JSON.stringify(meses) };
  // un portafolio recién creado se reconoce por su fecha de creación hasta conocer su id
  if (!e.id && e.creado) { const r = (adRows('adaptados') || []).find((x) => x.creado === e.creado); if (r) e.id = r.id; }
  if (e.id) await db.doc(`${AD_PATH}/${e.id}`).set(doc);
  else { const ref = await db.collection(AD_PATH).add(doc); e.id = ref && ref.id ? ref.id : null; }
  e.creado = doc.creado;
}

adAll('#ad-guardar').forEach((b) => b.addEventListener('click', async () => {
  const e = AD.ed; if (!e) return;
  e.msg = null;
  const { err, mes, filas } = adValidar();
  e.errores = err; dash.draw('ad-errores');
  if (err.length) return;
  const pesos = filas.map((f) => ({ ticker: f.ticker, peso: Math.round((f.pct / 100) * 1e6) / 1e6 })).sort((a, b) => b.peso - a.peso);
  const meses = e.meses.filter((m) => m.mes !== mes).concat([{ mes, pesos }]).sort((a, b) => a.mes.localeCompare(b.mes));
  b.disabled = true;
  try {
    await adEscribir(meses);
    e.meses = meses; e.mesSel = mes; e.msg = `Guardado: ${adMes(mes)} con ${pesos.length} ${pesos.length === 1 ? 'instrumento' : 'instrumentos'}.`;
    b.disabled = false;
    // guardado: se abre el detalle del portafolio
    const id = e.id;
    AD.ed = null; AD.pfDesde = null;
    if (id && AD.verPortafolio) { AD.verPortafolio(`custom:${id}`); return; }
  } catch { e.errores = ['No se pudo guardar. Solo los editores del tablero pueden crear o modificar portafolios custom.']; }
  b.disabled = false;
  adPintarMes();
  for (const n of ['ad-titulo', 'ad-meses', 'ad-errores']) dash.draw(n);
}));
adAll('#ad-borrar-mes').forEach((b) => b.addEventListener('click', async () => {
  const e = AD.ed; if (!e || e.mesSel === 'nuevo' || e.meses.length < 2) return;
  const mes = e.mesSel;
  const meses = e.meses.filter((m) => m.mes !== mes);
  b.disabled = true;
  try {
    await adEscribir(meses);
    e.meses = meses; e.mesSel = meses.at(-1).mes; adCargarFilas();
    e.errores = []; e.msg = `Se borró ${adMes(mes)}.`;
  } catch { e.errores = ['No se pudo borrar el mes. Solo los editores del tablero pueden modificar portafolios custom.']; }
  b.disabled = false;
  adPintarMes();
  for (const n of ['ad-meses', 'ad-filas', 'ad-total', 'ad-errores']) dash.draw(n);
}));

// ---------- lista de adaptados ----------
dash.draw('adaptados', (el) => {
  el.replaceChildren();
  const r = dash.data('adaptados');
  if (r.status !== 'ok') { el.appendChild(adEl('p', 'hs-note', r.status === 'loading' ? 'Cargando…' : 'No se pudieron cargar los portafolios adaptados.')); return; }
  const lista = (Array.isArray(r.data) ? r.data : []).slice().sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || '')));
  if (!lista.length) { el.appendChild(AD.vacio({ icono: 'adaptado', titulo: 'Aún no hay portafolios adaptados', texto: 'Arma uno con el % de cada instrumento, mes a mes.', boton: { texto: 'Nuevo adaptado', accion: () => adAbrir(null, 'nuevo') } })); return; }
  const grid = adEl('div', 'hs-ad-lista');
  for (const p of lista) {
    const meses = adMesesDe(p), ult = meses.at(-1);
    const card = adEl('article', 'hs-card hs-ad-card');
    const head = adEl('div', 'hs-ad-head');
    const t = adEl('div', 'hs-ad-t');
    const h = adEl('h3'); h.append(adEl('span', null, p.nombre || 'Sin nombre'), adEl('span', 'hs-pchip', p.moneda || '—'), adEl('span', 'hs-pchip is-ad', 'Adaptado'));
    t.append(h, adEl('span', 'hs-note', ult ? `${meses.length} ${meses.length === 1 ? 'mes' : 'meses'} · vigente: ${adMes(ult.mes)} · ${ult.pesos.length} instrumentos` : 'Sin meses'));
    head.appendChild(t);
    card.appendChild(head);
    if (ult) {
      const d = AD.baseMoneda(p.moneda || 'CLP');
      const bar = adEl('div', 'hs-cli-bar'); bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', `Pesos de ${adMes(ult.mes)}: ` + ult.pesos.map((x) => `${x.ticker} ${adP1(x.peso)}`).join(', '));
      for (const x of ult.pesos) { const i = adEl('i'); i.style.width = `${x.peso * 100}%`; i.style.backgroundColor = (AD.GRUPOS.find((g) => g.id === AD.grupo(x.ticker, d)) || { color: 'var(--color-fg-muted)' }).color; i.title = `${x.ticker} ${adP1(x.peso)}`; bar.appendChild(i); }
      card.appendChild(bar);
      const chips = adEl('div', 'hs-ad-chips');
      for (const x of ult.pesos) chips.appendChild(adEl('span', 'hs-tk', `${x.ticker.replace(/\.SN$/, '')} ${adP1(x.peso)}`));
      card.appendChild(chips);
    }
    const acc = adEl('div', 'hs-ad-acc');
    const ed = adEl('button', 'hs-btn hs-small', 'Modificar mes'); ed.type = 'button'; ed.disabled = !ult; ed.onclick = () => adAbrir(p, 'editar');
    const nu = adEl('button', 'hs-btn hs-small'); nu.append(AD.icono('mas'), document.createTextNode('Agregar mes')); nu.type = 'button'; nu.onclick = () => adAbrir(p, 'nuevo');
    acc.append(ed, nu);
    card.appendChild(acc);
    grid.appendChild(card);
  }
  el.appendChild(grid);
});

// ---------- asignar una cartera del cliente a un portafolio ----------
AD.asignando = AD.asignando || {};
const adAsig = (c) => { try { const a = typeof c.asignacion === 'string' ? JSON.parse(c.asignacion) : c.asignacion; return a && a.id ? a : null; } catch { return null; } };
AD.asignacionDe = adAsig;
AD.textoAsignacion = (c) => { const a = adAsig(c); return a ? `${a.nombre}${a.tipo === 'simulado' && a.perfil ? ` · Perfil ${a.perfil}` : ''} (${a.tipo === 'simulado' ? 'Harry' : 'custom'})` : null; };

// panel dentro de la tarjeta de la cartera: elige portafolio (y perfil si es simulado) y guarda
AD.panelAsignar = (c, card, guardar) => {
  const st = AD.asignando[c.id];
  if (!st) return;
  const box = adEl('div', 'hs-asig');
  const sims = (adRows('guardadas') || []).filter((g) => !g.moneda || g.moneda === c.moneda);
  const ads = (adRows('adaptados') || []).filter((p) => p.moneda === c.moneda);
  const lp = adEl('label', null, 'Portafolio');
  const sp = document.createElement('select'); sp.className = 'dash-select hs-input';
  sp.appendChild(new Option(`Elige un portafolio en ${c.moneda}…`, ''));
  const og1 = document.createElement('optgroup'); og1.label = 'Hechos por Harry';
  for (const g of sims) og1.appendChild(new Option(g.nombre || 'Simulación sin nombre', `simulado|${g.id}`));
  const og2 = document.createElement('optgroup'); og2.label = 'Custom';
  for (const p of ads) og2.appendChild(new Option(p.nombre || 'Sin nombre', `adaptado|${p.id}`));
  if (sims.length) sp.appendChild(og1);
  if (ads.length) sp.appendChild(og2);
  sp.value = st.valor || '';
  lp.appendChild(sp);
  box.appendChild(lp);
  const [tipo, id] = String(st.valor || '').split('|');
  if (tipo === 'simulado') {
    const g = sims.find((x) => x.id === id);
    const n = Number(g && g.perfiles) || 6;
    const lf = adEl('label', null, 'Perfil');
    const sf = document.createElement('select'); sf.className = 'dash-select hs-input';
    for (let k = 1; k <= n; k++) sf.appendChild(new Option(`Perfil ${k}`, String(k)));
    sf.value = String(st.perfil || n);
    st.perfil = Number(sf.value);
    sf.onchange = () => { st.perfil = Number(sf.value); };
    lf.appendChild(sf);
    box.appendChild(lf);
  }
  sp.onchange = () => { st.valor = sp.value; st.perfil = null; dash.draw('cli-carteras'); };
  const bt = adEl('div', 'hs-asig-btns');
  const ok = adEl('button', 'hs-btn hs-primary hs-small', 'Guardar asignación'); ok.type = 'button'; ok.disabled = !st.valor;
  const no = adEl('button', 'hs-btn hs-small', 'Cancelar'); no.type = 'button';
  no.onclick = () => { delete AD.asignando[c.id]; dash.draw('cli-carteras'); };
  ok.onclick = async () => {
    const [t, i] = String(st.valor).split('|');
    const fuente = t === 'simulado' ? sims.find((x) => x.id === i) : ads.find((x) => x.id === i);
    if (!fuente) return;
    const asignacion = { tipo: t, id: i, nombre: fuente.nombre || 'Sin nombre', perfil: t === 'simulado' ? st.perfil : null, fecha: new Date().toISOString() };
    ok.disabled = true;
    try { await guardar(asignacion); delete AD.asignando[c.id]; }
    catch { st.err = 'No se pudo guardar la asignación. Vuelve a intentarlo.'; }
    dash.draw('cli-carteras');
  };
  bt.append(ok, no);
  box.appendChild(bt);
  if (!sims.length && !ads.length) box.appendChild(adEl('p', 'hs-note', `No hay portafolios en ${c.moneda}. Simula con Harry o arma un portafolio custom en esa moneda.`));
  if (st.err) box.appendChild(adEl('p', 'hs-note hs-down', st.err));
  card.appendChild(box);
};
