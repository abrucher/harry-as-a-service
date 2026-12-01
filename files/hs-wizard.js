// ---------- asistente: navegación entre pasos y pasos 1 a 3 ----------
const WZ = window.HS;
// Pasos internos: 0 moneda, 1 universo, 2 reglas, 3 perfiles, 4 resultados (en pantalla, 1 a 5).
WZ.paso = 0; WZ.maxPaso = 0; WZ.simulado = false; WZ.pendiente = false; WZ.firmaEsperada = null;
WZ.err = { 0: [], 1: [], 2: [], 3: [] };
const wzAll = (sel) => document.querySelectorAll(sel);

// colores de marca: el primero de la paleta es el verde Holdo y el segundo el azul de socios
wzAll('.hs').forEach((el) => {
  ['--hs-brand', '--hs-accent', '--hs-c2', '--hs-c3'].forEach((k, i) => el.style.setProperty(k, dash.colors.at(i % dash.colors.length)));
});

const wzGrupo = (id) => WZ.GRUPOS.find((g) => g.id === id) || WZ.GRUPOS[0];
const wzOrden = (a, b) => (WZ.ORDEN.indexOf(a) + 1 || 999) - (WZ.ORDEN.indexOf(b) + 1 || 999);

// ---------- navegación ----------
const WZ_DIBUJOS = { 0: ['m-usd', 'm-clp', 'val-0'], 1: ['u-cuenta', 'universo', 'val-1'], 2: ['desde', 'val-2'], 3: ['perfiles', 'val-3'], 4: [] };
function wzIrA(n, scroll = true) {
  if (n === 4 && !WZ.simulado) return;
  WZ.paso = n; WZ.maxPaso = Math.max(WZ.maxPaso, n);
  for (let i = 0; i <= 4; i++) wzAll('#paso-' + i).forEach((s) => { s.hidden = i !== n; });
  // en CLP no hay referencias (SPYM, AGG, QQQM): se oculta la frase que las menciona
  if (n === 4) { const clp = WZ.desdeParams().moneda === 'CLP'; wzAll('.hs-ref-usd').forEach((e) => { e.hidden = clp; }); wzAll('.hs-ref-clp').forEach((e) => { e.hidden = !clp; }); }
  wzAll('#simulador .hs-st').forEach((b) => {
    const k = Number(b.dataset.ir);
    b.classList.toggle('is-active', k === n);
    b.classList.toggle('is-done', k !== n && (k < WZ.maxPaso || (k < 4 && WZ.simulado)));
    b.disabled = k === 4 ? !WZ.simulado : k > WZ.maxPaso;
    if (k === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
  });
  wzAll('#simulador .hs-progress-fill').forEach((f) => { f.style.width = `${(n / 4) * 100}%`; });
  // "Guardar simulación" arriba a la derecha, solo en resultados
  wzAll('#hs-abrir-guardar').forEach((b) => { b.hidden = n !== 4; });
  if (n !== 4 && WZ.cerrarGuardar) WZ.cerrarGuardar();
  wzAll('#resumen-fondo').forEach((a) => { a.hidden = n === 4; });
  // sin panel lateral: el contenido usa siempre todo el ancho
  wzAll('.hs-layout').forEach((l) => l.classList.add('is-full'));
  dash.setLink('paso-' + n);
  // al mostrar un paso, sus dibujos se rehacen con el borrador actual
  (WZ_DIBUJOS[n] || []).forEach((nm) => dash.draw(nm));
  if (scroll) { const st = document.querySelector('.hs-stepper'); if (st) st.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}
WZ.irA = wzIrA;

function wzTickers() { const pr = WZ.precios(); return pr.status === 'ok' ? pr.tickers : []; }
function wzErrores(i) {
  const d = WZ.draft, tickers = wzTickers();
  const etfs = (d.etfs || tickers).filter((t) => tickers.includes(t));
  const e = [];
  if (i === 0) {
    if (!WZ.MONEDAS[d.moneda]) e.push('Elige una moneda.');
    else if (!tickers.length) e.push(`Los precios en ${d.moneda} aún no cargan.`);
    if (WZ.carteraSim && d.moneda !== WZ.carteraSim.moneda) e.push(`La cartera ${WZ.carteraSim.nombre} está en ${WZ.carteraSim.moneda}: elige esa moneda o quita la cartera.`);
  }
  if (i === 1) {
    if (!tickers.length) e.push('Los precios de los ETF aún no cargan.');
    else if (etfs.length < 2) e.push('Selecciona al menos 2 ETF para que Harry pueda construir carteras.');
  }
  if (i === 2) {
    if (!(d.maxNombres >= 1)) e.push('El máximo de ETF por cartera debe ser al menos 1.');
    if (!(d.maxEtf > 0 && d.maxEtf <= 1)) e.push('El peso máximo por ETF debe estar entre 1% y 100%.');
    if (!(d.maxTem >= 0 && d.maxTem <= 1)) e.push('El peso máximo por ETF temático debe estar entre 0% y 100%.');
    if (!(d.maxCmdEtf >= 0 && d.maxCmdEtf <= 1)) e.push('El peso máximo por commodity debe estar entre 0% y 100%.');
    if (!(d.banda >= 0 && d.banda <= 0.2)) e.push('La banda de no-rebalanceo debe estar entre 0% y 20%.');
    if (d.maxNombres * d.maxEtf < 1 - 1e-9) e.push(`Con ${d.maxNombres} ETF de hasta ${WZ.pct0(d.maxEtf)} cada uno no se llega a 100%: sube alguno de los dos.`);
  }
  if (i === 3) {
    if (!WZ.npOk) e.push('Elige cuántos perfiles de riesgo quieres para ver y ajustar su detalle.');
    for (let k = 0; k < (WZ.npOk ? d.nPerfiles : 0); k++) {
      const lo = d.minRf[k], hi = d.maxRf[k], nt = d.minNt[k], mc = d.maxCmd[k];
      if ([lo, hi, nt, mc].some((v) => !(v >= 0 && v <= 1))) e.push(`Perfil ${k + 1}: los porcentajes deben estar entre 0% y 100%.`);
      if (lo > hi) e.push(`Perfil ${k + 1}: la renta fija mínima supera a la máxima.`);
      if (lo + nt > 1 + 1e-9) e.push(`Perfil ${k + 1}: la renta fija mínima más la renta variable amplia mínima superan 100%.`);
      if (nt > 0 && !etfs.some((t) => d.nt.includes(t))) e.push(`Perfil ${k + 1}: pide renta variable amplia y el universo no tiene índices no temáticos.`);
      if (lo > 0 && !etfs.some((t) => d.rf.includes(t))) e.push(`Perfil ${k + 1}: pide renta fija y el universo no tiene ETF de renta fija.`);
      const mx = d.maxNt[k] ?? 1;
      if (!(mx >= 0 && mx <= 1)) e.push(`Perfil ${k + 1}: la renta variable amplia máxima debe estar entre 0% y 100%.`);
      else if (nt > mx + 1e-9) e.push(`Perfil ${k + 1}: la renta variable amplia mínima supera a su máximo.`);
      const fj = d.fijo[k] || null, fm = d.fijoMin[k] ?? 0;
      if (!(fm >= 0 && fm <= 1)) e.push(`Perfil ${k + 1}: el mínimo del instrumento fijo debe estar entre 0% y 100%.`);
      else if (fj && !etfs.includes(fj)) e.push(`Perfil ${k + 1}: el instrumento fijo ${fj} no está en el universo.`);
      else if (fj && fm > WZ.capDe(fj, d) + 1e-9) e.push(`Perfil ${k + 1}: el mínimo de ${fj} (${WZ.pct0(fm)}) supera su peso máximo por instrumento (${WZ.pct0(WZ.capDe(fj, d))}).`);
      else if (fj && !(fm > 0)) e.push(`Perfil ${k + 1}: indica el peso mínimo de ${fj}.`);
    }
  }
  return e;
}
function wzValidar(i) {
  WZ.err[i] = wzErrores(i);
  dash.draw('val-' + i);
  return !WZ.err[i].length;
}
function wzRevalidar(i) { if (WZ.err[i] && WZ.err[i].length) wzValidar(i); }
function wzCambio(i) { wzRevalidar(i); dash.draw('resumen'); }
WZ.cambio = wzCambio;

wzAll('[data-sig]').forEach((b) => b.addEventListener('click', () => {
  const n = Number(b.dataset.sig);
  if (!wzValidar(n - 1)) return;
  wzIrA(n);
}));
wzAll('[data-ant]').forEach((b) => b.addEventListener('click', () => wzIrA(Number(b.dataset.ant))));
wzAll('#simulador .hs-st').forEach((b) => b.addEventListener('click', () => {
  const k = Number(b.dataset.ir);
  if (k > WZ.paso && k <= 3) { for (let i = WZ.paso; i < k; i++) if (!wzValidar(i)) { wzIrA(i); return; } }
  wzIrA(k);
}));

for (const i of [0, 1, 2, 3]) {
  dash.draw('val-' + i, (el) => {
    el.replaceChildren(...(WZ.err[i] || []).map((m) => { const p = document.createElement('p'); p.textContent = m; return p; }));
  });
}

// ---------- paso 0 (en pantalla, 1): moneda ----------
// Al cambiar de moneda cambia el universo y la clase de cada instrumento; las reglas y los perfiles se mantienen.
function wzMoneda(m) {
  const d = WZ.draft;
  if (d.moneda === m || !WZ.LISTAS[m]) return;
  d.moneda = m;
  Object.assign(d, WZ.copia(WZ.LISTAS[m]));
  d.etfs = null;
  // los instrumentos fijos de la otra moneda ya no existen
  d.fijo = (d.fijo || []).map(() => null); d.fijoMin = (d.fijoMin || []).map(() => 0);
  wzAll('input[name="hs-moneda"]').forEach((r) => { r.checked = r.value === m; });
  wzCambio(0);
}
wzAll('input[name="hs-moneda"]').forEach((r) => r.addEventListener('change', () => { if (r.checked) wzMoneda(r.value); }));
for (const m of ['USD', 'CLP']) {
  dash.draw('m-' + m.toLowerCase(), (el) => {
    const pr = WZ.precios(m);
    if (pr.status !== 'ok') { el.textContent = pr.status === 'error' ? 'No se pudieron cargar los precios.' : '—'; return; }
    const k = pr.valores.findIndex((row) => row.some((v) => v != null));
    el.textContent = `${pr.tickers.length} instrumentos · precios desde ${WZ.mesTexto(pr.meses[Math.max(0, k)])}`;
  });
}

// ---------- paso 1 (en pantalla, 2): universo ----------
function wzTodos(pr) {
  const d = WZ.draft;
  return [...new Set([...pr.tickers, ...d.rf, ...d.nt, ...d.tem, ...(d.cmd || [])])];
}
wzAll('[data-u]').forEach((b) => b.addEventListener('click', () => {
  const pr = WZ.precios(); if (pr.status !== 'ok') return;
  WZ.draft.etfs = b.dataset.u === 'todos' ? null : [];
  dash.draw('universo'); dash.draw('u-cuenta'); wzCambio(1);
}));

dash.draw('u-cuenta', (el) => {
  const pr = WZ.precios();
  el.replaceChildren();
  if (pr.status !== 'ok') { el.textContent = '—'; return; }
  const d = WZ.draft, sel = (d.etfs || pr.tickers).filter((t) => pr.tickers.includes(t));
  const b = document.createElement('b'); b.textContent = String(sel.length);
  const s = document.createElement('span'); s.textContent = `de ${pr.tickers.length} instrumentos en ${d.moneda} disponibles para tu universo`;
  const mix = document.createElement('div'); mix.className = 'hs-mix'; mix.setAttribute('aria-hidden', 'true');
  for (const g of WZ.GRUPOS) {
    const k = sel.filter((t) => WZ.grupo(t, d) === g.id).length; if (!k) continue;
    const i = document.createElement('i'); i.style.width = `${(k / Math.max(1, sel.length)) * 100}%`; i.style.backgroundColor = g.color; i.title = `${g.nombre}: ${k}`; mix.appendChild(i);
  }
  const wrap = document.createElement('div'); wrap.className = 'hs-count'; wrap.append(b, s);
  el.append(wrap, mix);
});

dash.draw('universo', (el) => {
  const pr = WZ.precios();
  el.replaceChildren();
  if (pr.status !== 'ok') { const p = document.createElement('p'); p.className = 'hs-note'; p.textContent = pr.status === 'error' ? 'No se pudieron cargar los precios de los ETF.' : 'Cargando el universo de ETF…'; el.appendChild(p); return; }
  const d = WZ.draft;
  const todos = wzTodos(pr);
  for (const { id: cl, nombre, desc, color, clases } of WZ.GRUPOS) {
    const lista = todos.filter((t) => WZ.grupo(t, d) === cl).sort((a, b) => clases.indexOf(WZ.clase(a, d)) - clases.indexOf(WZ.clase(b, d)) || wzOrden(a, b));
    if (!lista.length) continue;
    const disp = lista.filter((t) => pr.tickers.includes(t));
    const g = document.createElement('section'); g.className = 'hs-card hs-grupo'; g.id = 'clase-' + cl.toLowerCase(); g.style.setProperty('--dot', color);
    const head = document.createElement('div'); head.className = 'hs-grupo-head';
    const hl = document.createElement('div');
    const h = document.createElement('h3'); const dot = document.createElement('i'); dot.className = 'hs-dot'; h.append(dot, document.createTextNode(nombre));
    const p = document.createElement('p'); p.textContent = desc; hl.append(h, p);
    const side = document.createElement('div'); side.className = 'hs-grupo-side';
    const cnt = document.createElement('span');
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'hs-btn hs-small';
    const pintar = () => {
      const set = new Set(d.etfs || pr.tickers);
      const n = disp.filter((t) => set.has(t)).length;
      cnt.textContent = `${n} de ${disp.length}`;
      btn.textContent = n === disp.length && disp.length ? 'Quitar todos' : 'Agregar todos';
      btn.disabled = !disp.length;
    };
    btn.onclick = () => {
      const set = new Set(d.etfs || pr.tickers);
      const all = disp.every((t) => set.has(t));
      disp.forEach((t) => (all ? set.delete(t) : set.add(t)));
      d.etfs = pr.tickers.filter((x) => set.has(x));
      dash.draw('universo'); dash.draw('u-cuenta'); wzCambio(1);
    };
    side.append(cnt, btn); head.append(hl, side);
    const grid = document.createElement('div'); grid.className = 'hs-etfs';
    for (const t of lista) {
      const j = pr.tickers.indexOf(t), sinDatos = j < 0;
      const lab = document.createElement('label'); lab.className = 'hs-etf';
      const cb = document.createElement('input'); cb.type = 'checkbox';
      cb.checked = !sinDatos && new Set(d.etfs || pr.tickers).has(t); cb.disabled = sinDatos;
      cb.setAttribute('aria-label', `Incluir ${t} en el universo`);
      const top = document.createElement('span'); top.className = 'hs-etf-top';
      const tk = document.createElement('b'); tk.textContent = t;
      const ck = document.createElement('span'); ck.className = 'hs-check'; ck.setAttribute('aria-hidden', 'true');
      top.append(tk, ck);
      const nm = document.createElement('span'); nm.className = 'hs-etf-name'; nm.textContent = WZ.nombre(t);
      const meta = document.createElement('span'); meta.className = 'hs-etf-meta';
      const badge = document.createElement('span'); badge.className = 'hs-badge'; badge.textContent = WZ.BADGE[WZ.clase(t, d)];
      meta.append(badge);
      if (sinDatos) { const hist = document.createElement('span'); hist.textContent = 'Sin precios disponibles'; meta.append(hist); }
      const estado = () => { lab.className = 'hs-etf' + (cb.checked ? ' is-on' : '') + (sinDatos ? ' is-na' : ''); };
      cb.onchange = () => {
        const set = new Set(d.etfs || pr.tickers); if (cb.checked) set.add(t); else set.delete(t);
        d.etfs = pr.tickers.filter((x) => set.has(x));
        estado(); pintar(); dash.draw('u-cuenta'); wzCambio(1);
      };
      estado();
      lab.append(cb, top, nm, meta); grid.appendChild(lab);
    }
    pintar();
    g.append(head, grid); el.appendChild(g);
  }
});

// ---------- paso 2: características del fondo ----------
function wzCargarCampos() {
  const d = WZ.draft;
  const set = (id, v) => wzAll('#' + id).forEach((el) => { el.value = String(v); });
  set('hs-maxnombres', d.maxNombres); set('hs-maxetf', Math.round(d.maxEtf * 100)); set('hs-maxtem', Math.round(d.maxTem * 100));
  set('hs-maxcmdetf', Math.round((d.maxCmdEtf ?? d.maxTem) * 100));
  wzAll('input[name="hs-banda"]').forEach((r) => { r.checked = Math.abs(Number(r.value) - (d.banda ?? 0)) < 1e-9; });
  const radio = (name, v) => wzAll(`input[name="${name}"]`).forEach((r) => { r.checked = Number(r.value) === Number(v); });
  radio('hs-step', d.step); radio('hs-historia', d.historia); set('hs-np', d.nPerfiles);
  wzAll('input[name="hs-moneda"]').forEach((r) => { r.checked = r.value === (d.moneda || 'USD'); });
}
WZ.cargarCampos = wzCargarCampos;
wzCargarCampos();
const wzEscuchar = (sel, fn) => wzAll(sel).forEach((el) => { el.addEventListener('change', () => fn(el)); el.addEventListener('input', () => fn(el)); });
wzEscuchar('#hs-maxnombres', (el) => { WZ.draft.maxNombres = Number(el.value); wzCambio(2); });
wzEscuchar('#hs-maxetf', (el) => { WZ.draft.maxEtf = Number(el.value) / 100; wzCambio(2); });
wzEscuchar('#hs-maxtem', (el) => { WZ.draft.maxTem = Number(el.value) / 100; wzCambio(2); });
wzEscuchar('#hs-maxcmdetf', (el) => { WZ.draft.maxCmdEtf = Number(el.value) / 100; wzCambio(2); });
wzEscuchar('input[name="hs-banda"]', (el) => { if (el.checked) { WZ.draft.banda = Number(el.value); wzCambio(2); } });
wzEscuchar('input[name="hs-step"]', (el) => { if (el.checked) { WZ.draft.step = Number(el.value); wzCambio(2); } });
wzEscuchar('input[name="hs-historia"]', (el) => { if (el.checked) { WZ.draft.historia = Number(el.value); wzCambio(2); } });

dash.draw('desde', (sel) => {
  const pr = WZ.precios();
  if (pr.status !== 'ok') { sel.replaceChildren(); return; }
  const ms = pr.meses.slice(13); // al menos 12 meses de historia antes
  sel.replaceChildren(...ms.slice().reverse().map((m) => new Option(WZ.mesTexto(m), m)));
  sel.value = ms.includes(WZ.draft.desde) ? WZ.draft.desde : ms.at(-1);
  WZ.draft.desde = sel.value;
  sel.onchange = () => { WZ.draft.desde = sel.value; dash.draw('resumen'); };
});

// ---------- paso 3: perfiles ----------
// Propuesta de partida según el número de perfiles: se reparten de menor a mayor riesgo sobre la escala
// de los 6 perfiles de Harry, interpolando entre los vecinos (con 6 perfiles es exactamente la de Harry).
const WZ_NIVELES = ['Muy conservador', 'Conservador', 'Moderado', 'Balanceado', 'Crecimiento', 'Agresivo'];
const wzPos = (i, n) => (n <= 1 ? 2.5 : (i * 5) / (n - 1));
WZ.nivel = (i, n) => WZ_NIVELES[Math.min(5, Math.round(wzPos(i, n)))];
function wzPerfilesBase(n) {
  const U = WZ.U15, out = { minRf: [], maxRf: [], aversion: [], minNt: [], maxCmd: [], maxNt: [], fijo: [], fijoMin: [] };
  for (let i = 0; i < n; i++) {
    const p = wzPos(i, n), a = Math.floor(p + 1e-9), b = Math.min(5, a + 1), f = p - a;
    for (const k of ['minRf', 'maxRf', 'minNt', 'maxCmd']) {
      // en un perfil de Harry, su valor; entre dos, la interpolación redondeada a 5%
      out[k].push(f < 1e-9 ? U[k][a] : Math.round((U[k][a] + (U[k][b] - U[k][a]) * f) * 20) / 20);
    }
    out.aversion.push(U.aversion[Math.min(5, Math.round(p))]);
    out.maxNt.push(1); out.fijo.push(null); out.fijoMin.push(0);
  }
  return out;
}
// ---------- paso 4 en pantalla: primero cuántos perfiles, después el detalle en una tabla comparativa ----------
// WZ.npOk: el usuario ya eligió la cantidad (una simulación abierta o en edición ya la tiene)
WZ.npOk = WZ.npOk || false;
// nombres simples para la aversión al riesgo; el λ queda como dato técnico
const WZ_AV = { mv: 'Riesgo mínimo', 6: 'Muy prudente', 5: 'Prudente', 4: 'Moderado', 3: 'Equilibrado', 2: 'Decidido', 1.5: 'Dinámico', 1: 'Máximo retorno' };
const wzAvTxt = (v) => WZ_AV[v] || WZ_AV[Number(v)] || String(v);
const wzAvTec = (v) => (v === 'mv' ? 'Mínima varianza' : `λ ${String(v).replace('.', ',')}`);
const wzEl = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const wzP = (v) => `${Math.round((v ?? 0) * 100)}%`;

function wzElegirN(n) {
  const d = WZ.draft;
  if (d.nPerfiles !== n || !WZ.npOk) Object.assign(d, wzPerfilesBase(n));
  d.nPerfiles = n; WZ.npOk = true;
  wzAll('#hs-np').forEach((s) => { s.value = String(n); });
  dash.draw('perfiles'); wzCambio(3);
  const t = document.querySelector('#perfiles'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
WZ.elegirPerfiles = wzElegirN;
wzAll('#hs-reset-perfiles').forEach((b) => b.addEventListener('click', () => {
  Object.assign(WZ.draft, wzPerfilesBase(WZ.draft.nPerfiles));
  dash.draw('perfiles'); wzCambio(3);
}));

// errores y avisos por perfil, para mostrarlos en su columna mientras se edita
function wzEstadoPerfiles() {
  const d = WZ.draft, n = d.nPerfiles, out = Array.from({ length: n }, () => ({ err: [], av: [] }));
  for (const m of wzErrores(3)) { const k = /^Perfil (\d+): (.*)$/.exec(m); if (k && out[k[1] - 1]) out[k[1] - 1].err.push(k[2]); }
  for (let i = 1; i < n; i++) {
    if ((d.maxRf[i] ?? 0) > (d.maxRf[i - 1] ?? 0) + 1e-9) out[i].av.push(`Permite más renta fija que el perfil ${i}: queda más conservador.`);
  }
  return out;
}

// selector de dos extremos (mínimo y máximo) sobre una misma barra
function wzRango(i, kLo, kHi, nombre, alCambiar) {
  const d = WZ.draft;
  const box = wzEl('div', 'hs-rango');
  const val = wzEl('span', 'hs-rango-v');
  const pista = wzEl('div', 'hs-rango-pista');
  const lo = document.createElement('input'), hi = document.createElement('input');
  for (const [inp, k, t] of [[lo, kLo, 'mínimo'], [hi, kHi, 'máximo']]) {
    inp.type = 'range'; inp.min = '0'; inp.max = '100'; inp.step = '5';
    inp.value = String(Math.round((d[k][i] ?? (k === kHi ? 1 : 0)) * 100));
    inp.setAttribute('aria-label', `Perfil ${i + 1}: ${nombre} ${t}`);
  }
  const pintar = () => {
    const a = Number(lo.value), b = Number(hi.value);
    pista.style.setProperty('--lo', `${Math.min(a, b)}%`); pista.style.setProperty('--hi', `${Math.max(a, b)}%`);
    val.textContent = a === b ? `${a}%` : `${a}% – ${b}%`;
  };
  const upd = (src) => {
    let a = Number(lo.value), b = Number(hi.value);
    if (a > b) { if (src === lo) { b = a; hi.value = String(b); } else { a = b; lo.value = String(a); } }
    d[kLo][i] = a / 100; d[kHi][i] = b / 100; pintar(); alCambiar();
  };
  lo.addEventListener('input', () => upd(lo)); hi.addEventListener('input', () => upd(hi));
  pista.append(lo, hi);
  box.append(val, pista);
  pintar();
  return box;
}
function wzPct(i, k, nombre, alCambiar) {
  const d = WZ.draft;
  const w = wzEl('span', 'hs-suffix hs-pm-pct');
  const inp = document.createElement('input'); inp.type = 'number'; inp.min = '0'; inp.max = '100'; inp.step = '1'; inp.inputMode = 'decimal'; inp.className = 'hs-input';
  inp.setAttribute('aria-label', `Perfil ${i + 1}: ${nombre}`);
  inp.value = String(Math.round((d[k][i] ?? 0) * 1000) / 10);
  const upd = () => { d[k][i] = (Number(String(inp.value).replace(',', '.')) || 0) / 100; alCambiar(); };
  inp.addEventListener('input', upd); inp.addEventListener('change', upd);
  w.append(inp, wzEl('span', null, '%'));
  return w;
}

dash.draw('perfiles', (el) => {
  const d = WZ.draft, n = d.nPerfiles;
  el.replaceChildren();

  // 1) cantidad de perfiles: tarjetas con la escala que resulta
  const elegir = wzEl('div', 'hs-card hs-pm-n' + (WZ.npOk ? ' is-ok' : ''));
  const eh = wzEl('div', 'hs-card-head');
  const et = wzEl('div');
  et.append(wzEl('h3', null, WZ.npOk ? `${n} ${n === 1 ? 'perfil de riesgo' : 'perfiles de riesgo'}` : '¿Cuántos perfiles de riesgo quieres?'),
    wzEl('p', 'hs-note', WZ.npOk ? 'Cambia la cantidad cuando quieras: los perfiles vuelven a los valores sugeridos por Harry.' : 'Cada perfil es una cartera modelo, del más conservador al más dinámico. Elige la cantidad y Harry propone los valores de cada uno.'));
  eh.appendChild(et);
  elegir.appendChild(eh);
  const ops = wzEl('div', 'hs-pm-ops');
  for (let k = 1; k <= 6; k++) {
    const b = wzEl('button', 'hs-pm-op'); b.type = 'button';
    b.setAttribute('aria-pressed', String(WZ.npOk && k === n));
    const top = wzEl('span', 'hs-pm-op-n'); top.append(wzEl('b', null, String(k)), wzEl('span', null, k === 1 ? 'perfil' : 'perfiles'));
    const esc = wzEl('span', 'hs-pm-op-esc');
    for (let i = 0; i < k; i++) { const p = wzEl('i'); p.style.backgroundColor = WZ.colorPerfil(i, k); p.title = WZ.nivel(i, k); esc.appendChild(p); }
    const nombres = Array.from({ length: k }, (_, i) => WZ.nivel(i, k));
    const txt = k <= 3 ? nombres.map((x, i) => (i ? x.toLowerCase() : x)).join(k === 2 ? ' y ' : ', ').replace(/, ([^,]+)$/, ' y $1') : `De ${nombres[0].toLowerCase()} a ${nombres[k - 1].toLowerCase()}`;
    const niv = wzEl('span', 'hs-pm-op-t', txt);
    if (k === 6) { const r = wzEl('span', 'hs-pm-op-rec', 'Escala completa de Harry'); top.appendChild(r); }
    b.append(top, esc, niv);
    b.onclick = () => wzElegirN(k);
    ops.appendChild(b);
  }
  elegir.appendChild(ops);
  el.appendChild(elegir);
  wzAll('.hs-pm-oculto').forEach((x) => { x.hidden = !WZ.npOk; });
  if (!WZ.npOk) return;

  // 2) detalle: tabla con un perfil por columna
  const estado = wzEstadoPerfiles();
  const card = wzEl('div', 'hs-card hs-pm');
  const head = wzEl('div', 'hs-card-head');
  const ht = wzEl('div'); ht.append(wzEl('h3', null, 'Detalle de cada perfil'), wzEl('p', 'hs-note', 'Valores sugeridos por Harry. Ajusta solo lo que necesites; los cambios se revisan al instante.'));
  const rs = wzEl('button', 'hs-card-cta is-harry'); rs.type = 'button';
  rs.innerHTML = '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5l1.9 5 5 1.9-5 1.9-1.9 5-1.9-5-5-1.9 5-1.9z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>';
  rs.append('Usar valores sugeridos');
  rs.onclick = () => { Object.assign(d, wzPerfilesBase(n)); dash.draw('perfiles'); wzCambio(3); };
  head.append(ht, rs);
  card.appendChild(head);

  const sc = wzEl('div', 'hs-scroll hs-pm-scroll');
  const tb = wzEl('table', 'hs-pm-tabla');
  tb.style.setProperty('--n', String(n));
  const hr = tb.createTHead().insertRow();
  hr.appendChild(wzEl('th', 'hs-pm-k'));
  for (let i = 0; i < n; i++) {
    const th = wzEl('th'); th.scope = 'col';
    const dot = wzEl('i', 'hs-pm-dot'); dot.style.backgroundColor = WZ.colorPerfil(i, n);
    const t = wzEl('span', 'hs-pm-col'); t.append(wzEl('b', null, `Perfil ${i + 1}`), wzEl('span', null, WZ.nivel(i, n)));
    th.append(dot, t);
    hr.appendChild(th);
  }
  const body = tb.createTBody();
  const pintarEstado = () => {
    const es = wzEstadoPerfiles();
    tb.querySelectorAll('[data-est]').forEach((c) => {
      const s = es[Number(c.dataset.est)];
      c.replaceChildren();
      if (!s) return;
      if (s.err.length) { c.className = 'hs-pm-est is-err'; c.append(wzEl('b', null, 'Revisar'), wzEl('span', null, s.err[0])); }
      else if (s.av.length) { c.className = 'hs-pm-est is-av'; c.append(wzEl('b', null, 'Atención'), wzEl('span', null, s.av[0])); }
      else { c.className = 'hs-pm-est is-ok'; c.append(wzEl('b', null, 'Listo')); }
    });
    // la renta variable mínima se deduce de la renta fija máxima
    tb.querySelectorAll('[data-rv]').forEach((c) => { c.textContent = `≥ ${wzP(1 - (d.maxRf[Number(c.dataset.rv)] ?? 1))}`; });
  };
  const cambio = () => { pintarEstado(); wzCambio(3); };
  const fila = (k, nota, celda, cls) => {
    const tr = body.insertRow(); if (cls) tr.className = cls;
    const th = wzEl('th', 'hs-pm-k'); th.scope = 'row'; th.append(wzEl('b', null, k)); if (nota) th.appendChild(wzEl('span', null, nota));
    tr.appendChild(th);
    for (let i = 0; i < n; i++) { const td = tr.insertCell(); td.appendChild(celda(i)); }
    return tr;
  };
  fila('Renta fija', 'Rango permitido', (i) => wzRango(i, 'minRf', 'maxRf', 'renta fija', cambio));
  fila('Renta variable', 'Mínimo que resulta', (i) => { const s = wzEl('span', 'hs-pm-rv'); s.dataset.rv = String(i); return s; });
  fila('Actitud frente al riesgo', 'Cuánto pesa la volatilidad', (i) => {
    const w = wzEl('div', 'hs-pm-av');
    const sel = document.createElement('select'); sel.className = 'dash-select hs-input'; sel.setAttribute('aria-label', `Perfil ${i + 1}: actitud frente al riesgo`);
    for (const [v] of WZ.AVERSIONES) sel.appendChild(new Option(wzAvTxt(v), v));
    sel.value = d.aversion[i] ?? 'mv';
    const tec = wzEl('span', 'hs-pm-tec', wzAvTec(sel.value));
    sel.onchange = () => { d.aversion[i] = sel.value; tec.textContent = wzAvTec(sel.value); cambio(); };
    w.append(sel, tec);
    return w;
  });

  // ajustes avanzados: plegados, con los mismos perfiles en columnas
  const avz = body.insertRow(); avz.className = 'hs-pm-sep';
  const avc = avz.insertCell(); avc.colSpan = n + 1;
  const tog = wzEl('button', 'hs-pm-tog'); tog.type = 'button';
  tog.setAttribute('aria-expanded', String(!!WZ.pmAvz));
  tog.append(wzEl('span', null, 'Ajustes avanzados'), wzEl('small', null, 'Renta variable amplia, commodities e instrumento fijo'));
  tog.onclick = () => { WZ.pmAvz = !WZ.pmAvz; dash.draw('perfiles'); };
  avc.appendChild(tog);
  if (WZ.pmAvz) {
    const cp = wzEl('button', 'hs-link hs-pf-edit hs-pm-copiar', 'Copiar del perfil 1 a todos'); cp.type = 'button';
    cp.onclick = () => { for (const k of ['minNt', 'maxNt', 'maxCmd', 'fijo', 'fijoMin']) for (let i = 1; i < n; i++) d[k][i] = d[k][0]; dash.draw('perfiles'); wzCambio(3); };
    avc.appendChild(cp);
    fila('Renta variable amplia', 'Índices no temáticos', (i) => wzRango(i, 'minNt', 'maxNt', 'renta variable amplia', cambio), 'is-avz');
    fila('Commodities', 'Máximo del perfil', (i) => wzPct(i, 'maxCmd', 'máximo de commodities', cambio), 'is-avz');
    fila('Instrumento fijo', 'Siempre incluido, con un peso mínimo', (i) => {
      const w = wzEl('div', 'hs-pm-fijo');
      const selF = document.createElement('select'); selF.className = 'dash-select hs-input'; selF.setAttribute('aria-label', `Perfil ${i + 1}: instrumento fijo`);
      selF.appendChild(new Option('Ninguno', ''));
      const prF = WZ.precios(), tkF = prF.status === 'ok' ? prF.tickers : [];
      const univ = (d.etfs || tkF).filter((t) => tkF.includes(t));
      if (d.fijo[i] && !univ.includes(d.fijo[i])) univ.unshift(d.fijo[i]);
      for (const g of WZ.GRUPOS) {
        const lista = univ.filter((t) => WZ.grupo(t, d) === g.id);
        if (!lista.length) continue;
        const og = document.createElement('optgroup'); og.label = g.nombre;
        for (const t of lista) og.appendChild(new Option(t, t));
        selF.appendChild(og);
      }
      selF.value = d.fijo[i] || '';
      const min = wzEl('label', 'hs-pm-fijo-min');
      const pintarF = () => {
        min.replaceChildren();
        if (!selF.value) return;
        min.append(wzEl('span', null, 'Peso mínimo'), wzPct(i, 'fijoMin', `peso mínimo de ${selF.value}`, cambio));
      };
      selF.onchange = () => {
        d.fijo[i] = selF.value || null;
        if (!selF.value) d.fijoMin[i] = 0;
        else if (!(d.fijoMin[i] > 0)) d.fijoMin[i] = Math.min(0.1, WZ.capDe(selF.value, d));
        pintarF(); cambio();
      };
      pintarF();
      w.append(selF, min);
      return w;
    }, 'is-avz');
  }
  const est = body.insertRow(); est.className = 'hs-pm-estrow';
  const eth = wzEl('th', 'hs-pm-k'); eth.scope = 'row'; eth.append(wzEl('b', null, 'Revisión'));
  est.appendChild(eth);
  for (let i = 0; i < n; i++) { const td = est.insertCell(); const c = wzEl('div', 'hs-pm-est'); c.dataset.est = String(i); td.appendChild(c); }
  sc.appendChild(tb);
  card.appendChild(sc);
  el.appendChild(card);
  pintarEstado();
  void estado;
});

// ---------- resumen lateral ----------
dash.draw('resumen', (el) => {
  const pr = WZ.precios(), d = WZ.draft;
  const tickers = pr.status === 'ok' ? pr.tickers : [];
  const sel = (d.etfs || tickers).filter((t) => tickers.includes(t));
  const filas = [
    ['Moneda', d.moneda === 'CLP' ? 'Pesos (CLP)' : 'Dólares (USD)'],
    ['Instrumentos en el universo', tickers.length ? String(sel.length) : '—'],
    ...WZ.GRUPOS.map((g) => [g.nombre, String(sel.filter((t) => WZ.grupo(t, d) === g.id).length)]).filter((f) => f[1] !== '0'),
    null,
    ['Máx. ETF por cartera', String(d.maxNombres)],
    ['Peso máx. por ETF', WZ.pct0(d.maxEtf)],
    ['Peso máx. temático', WZ.pct0(d.maxTem)],
    ['Step de pesos', WZ.pct0(d.step)],
    ['Ventana de historia', `${d.historia} meses`],
    ['Banda de no-rebalanceo', isFinite(d.banda) ? WZ.pctBanda(d.banda) : '—'],
    ['Simulación desde', d.desde ? WZ.mesCorto(d.desde) : '—'],
    null,
    ['Perfiles', String(d.nPerfiles)],
  ];
  const dl = document.createElement('dl');
  for (const f of filas) {
    if (!f) { dl.appendChild(document.createElement('hr')); continue; }
    const dt = document.createElement('dt'); dt.textContent = f[0]; const dd = document.createElement('dd'); dd.textContent = f[1]; dl.append(dt, dd);
  }
  el.replaceChildren(dl);
});

// ---------- simular ----------
function wzSimular() {
  for (const i of [0, 1, 2, 3]) if (!wzValidar(i)) { wzIrA(i); return; }
  const d = WZ.draft, n = d.nPerfiles;
  const nuevos = {
    moneda: d.moneda || 'USD',
    etfs: d.etfs, rf: d.rf, nt: d.nt, tem: d.tem, cmd: d.cmd, nPerfiles: n, maxNombres: d.maxNombres, maxEtf: d.maxEtf, maxTem: d.maxTem,
    step: d.step, historia: d.historia, desde: d.desde, banda: d.banda,
    minRf: d.minRf.slice(0, n), maxRf: d.maxRf.slice(0, n), aversion: d.aversion.slice(0, n), minNt: d.minNt.slice(0, n), maxCmd: d.maxCmd.slice(0, n),
    maxCmdEtf: d.maxCmdEtf, maxNt: d.maxNt.slice(0, n), fijo: d.fijo.slice(0, n).map((t) => t || null), fijoMin: d.fijoMin.slice(0, n),
  };
  WZ.firmaEsperada = WZ.firma(nuevos);
  wzAll('#hs-cargando').forEach((o) => { o.hidden = false; });
  wzAll('.hs-simular').forEach((b) => { b.disabled = true; });
  WZ.pendiente = true;
  // primero se muestra la espera y después corre el cálculo, que ocupa la página unos segundos
  setTimeout(() => {
    window.HarryMotor.reiniciar();
    dash.setParams(nuevos);
    const inicio = Date.now();
    const tick = () => {
      if (!WZ.pendiente) return;
      const s = dash.data('sim');
      if (Date.now() - inicio >= 120000 && s.status === 'ok' && s.data && s.data.pendiente) {
        WZ.pendiente = false;
        WZ.firmaEsperada = null;
        wzAll('#hs-cargando').forEach((o) => { o.hidden = true; });
        wzAll('.hs-simular').forEach((b) => { b.disabled = false; });
        WZ.err[3] = ['La simulación no pudo completarse: el motor no respondió a tiempo.'];
        dash.draw('val-3');
        return;
      }
      if (Date.now() - inicio >= 120000) WZ.firmaEsperada = null;
      wzTerminar();
      if (WZ.pendiente) setTimeout(tick, 400);
    };
    setTimeout(tick, 60);
  }, 120);
}
WZ.simular = wzSimular;
function wzTerminar() {
  if (!WZ.pendiente) return;
  const s = dash.data('sim');
  if (s.status === 'loading' || s.refreshing) return;
  if (s.status === 'ok' && s.data && s.data.pendiente) return;
  if (s.status === 'ok' && s.data && WZ.firmaEsperada && s.data.firma !== WZ.firmaEsperada) return;
  WZ.pendiente = false;
  wzAll('#hs-cargando').forEach((o) => { o.hidden = true; });
  wzAll('.hs-simular').forEach((b) => { b.disabled = false; });
  if (s.status === 'ok' && s.data) { WZ.simulado = true; WZ.perfilVer = null; wzIrA(4); return; }
  WZ.err[3] = ['La simulación no pudo completarse: ' + (s.message || 'revisa las condiciones.')];
  dash.draw('val-3');
}
dash.onData(() => { if (WZ.pendiente) wzTerminar(); });
wzAll('.hs-simular').forEach((b) => b.addEventListener('click', wzSimular));
wzAll('[data-nuevo]').forEach((b) => b.addEventListener('click', () => wzIrA(0)));

window.addEventListener('beforeprint', () => { if (WZ.simulado && WZ.paso !== 4) wzIrA(4, false); });

wzIrA(0, false);
