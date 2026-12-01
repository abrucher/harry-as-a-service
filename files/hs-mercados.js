// ---------- mercados: chat con reglas sobre precios y clientes (sin IA) ----------
const MZ = window.HS;
MZ.chat = MZ.chat || [];
const mzEl = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const mzNorm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const mzLoc = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['$', ''] });
const mzP1 = mzLoc.format('.1%'), mzP0 = mzLoc.format('.0%'), mzN2 = mzLoc.format('.2f'), mzN0 = mzLoc.format(',.0f'), mzD2 = mzLoc.format(',.2~f');
const mzSigno = (v) => (v > 0 ? '+' : '') + mzP1(v);
const MZ_MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const mzMes = (m) => (m ? `${MZ_MESES[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}` : '—');
const mzRows = (id) => { const r = dash.data(id); return r.status === 'ok' && Array.isArray(r.data) ? r.data : null; };

// alias de uso común → ticker
const MZ_ALIAS = {
  IPSA: 'CFIETFIPSA', 'S&P': 'SPYM', SP500: 'SPYM', NASDAQ: 'QQQM', ORO: 'IAU', PLATA: 'SLV', COBRE: 'CPER',
  PETROLEO: 'USL', GAS: 'UNG', BITCOIN: 'BITO', LITIO: 'ILIT', AGRICULTURA: 'DBA', CHINA: 'MCHI', LATAM: 'ILF',
  SALUD: 'XLV', BONOS: 'AGG', TESORO: 'VGIT', SQM: 'SQM-B.SN', ANDINA: 'ANDINA-B.SN', AGUAS: 'AGUAS-A.SN', LATAMAIR: 'LTM.SN',
};
const MZ_NO = new Set(['DE', 'LA', 'EL', 'LOS', 'LAS', 'Y', 'EN', 'CON', 'VS', 'A', 'O', 'UN', 'UNA', 'DEL', 'AL', 'POR', 'PARA', 'ENTRE', 'ES', 'QUE']);

function mzUniverso() {
  const out = [];
  for (const m of ['USD', 'CLP']) { const pr = MZ.precios(m); if (pr.status === 'ok') for (const t of pr.tickers) out.push({ t, m, pr }); }
  return out;
}
// tickers mencionados en la pregunta, en orden de aparición
function mzTickers(q, univ) {
  const idx = new Map();
  for (const u of univ) {
    idx.set(u.t.toUpperCase(), u);
    if (u.t.endsWith('.SN')) { const b = u.t.slice(0, -3); idx.set(b, u); idx.set(b.replace(/-[A-Z]$/, ''), idx.get(b.replace(/-[A-Z]$/, '')) || u); }
  }
  for (const [a, t] of Object.entries(MZ_ALIAS)) { const u = univ.find((x) => x.t === t); if (u && !idx.has(a)) idx.set(a, u); }
  const toks = mzNorm(q).toUpperCase().split(/[^A-Z0-9.&-]+/).map((s) => s.replace(/^[.-]+|[.-]+$/g, '')).filter(Boolean);
  const vistos = [], set = new Set();
  for (const tk of toks) {
    if (MZ_NO.has(tk)) continue;
    const u = idx.get(tk) || idx.get(tk.replace(/\.SN$/, ''));
    if (u && !set.has(u.t)) { set.add(u.t); vistos.push(u); }
  }
  return vistos;
}
// período: n meses hacia atrás, desde un mes, este año o toda la historia
function mzPeriodo(q, porDefecto) {
  const n = mzNorm(q);
  let m;
  if ((m = /desde\s+(?:(\w+)\s+(?:de\s+)?)?(\d{4})/.exec(n))) {
    const mesTxt = m[1] ? MZ_MESES.findIndex((x) => m[1].startsWith(x)) : -1;
    return { desde: `${m[2]}-${String(mesTxt >= 0 ? mesTxt + 1 : 1).padStart(2, '0')}`, txt: `desde ${mesTxt >= 0 ? MZ_MESES[mesTxt] + ' ' : ''}${m[2]}` };
  }
  if (/este ano|en el ano|ytd|lo que va del ano/.test(n)) return { ytd: true, txt: 'en lo que va del año' };
  if (/toda la historia|desde el inicio|historico completo|todo el periodo/.test(n)) return { todo: true, txt: 'en toda la historia disponible' };
  if ((m = /(\d+)\s*(anos?|años?)/.exec(n))) return { meses: 12 * Number(m[1]), txt: `en ${m[1]} ${m[1] === '1' ? 'año' : 'años'}` };
  if ((m = /(\d+)\s*mes(es)?/.exec(n))) return { meses: Number(m[1]), txt: `en ${m[1]} meses` };
  if (/un ano|ultimo ano/.test(n)) return { meses: 12, txt: 'en 12 meses' };
  return { meses: porDefecto, txt: `en ${porDefecto} meses` };
}
// índices [i0, i1] del período sobre los meses de una matriz de precios
function mzRango(pr, per) {
  const i1 = pr.meses.length - 1;
  let i0 = 0;
  if (per.todo) i0 = 0;
  else if (per.desde) { i0 = pr.meses.findIndex((x) => x >= per.desde); if (i0 > 0) i0 -= 1; if (i0 < 0) i0 = i1; }
  else if (per.ytd) { const y = pr.meses[i1].slice(0, 4); i0 = Math.max(0, pr.meses.findIndex((x) => x.startsWith(y)) - 1); }
  else i0 = Math.max(0, i1 - per.meses);
  return [i0, i1];
}
// métricas de un ticker en el rango: precios, retornos mensuales, total, anual, volatilidad y peor caída
function mzMetricas(u, rango) {
  const j = u.pr.tickers.indexOf(u.t);
  const [a, b] = rango;
  const pts = [];
  for (let i = a; i <= b; i++) { const v = u.pr.valores[i][j]; if (v != null) pts.push({ mes: u.pr.meses[i], v }); }
  if (pts.length < 2) return null;
  const rets = []; for (let i = 1; i < pts.length; i++) rets.push(pts[i].v / pts[i - 1].v - 1);
  const tot = pts.at(-1).v / pts[0].v - 1, n = rets.length;
  const media = d3.mean(rets);
  const vol = n > 1 ? Math.sqrt(d3.sum(rets, (r) => (r - media) ** 2) / (n - 1)) * Math.sqrt(12) : null;
  let peak = pts[0].v, dd = 0; for (const p of pts) { peak = Math.max(peak, p.v); dd = Math.min(dd, p.v / peak - 1); }
  const anual = Math.pow(1 + tot, 12 / n) - 1;
  return { t: u.t, m: u.m, pts, rets, tot, anual, vol, dd, ultimo: pts.at(-1), primero: pts[0], n };
}
const mzClaseTxt = (t, m) => { const d = MZ.baseMoneda(m); return (MZ.GRUPOS.find((g) => g.id === MZ.grupo(t, d)) || { nombre: '' }).nombre; };

// ---------- clientes ----------
const MZ_GENERICAS = new Set(['inversiones', 'familia', 'fundacion', 'agricola', 'ltda', 'spa', 'sa', 'cliente', 'clientes']);
function mzClientes(q) {
  const cl = mzRows('clientes');
  if (!cl) return [];
  const n = mzNorm(q);
  return cl.filter((c) => {
    const nom = mzNorm(c.nombre).replace(/[^a-z0-9 ]/g, ' ');
    if (n.includes(nom.trim())) return true;
    const pal = nom.split(/\s+/).filter((w) => w.length >= 4 && !MZ_GENERICAS.has(w));
    return pal.length && pal.some((w) => new RegExp(`\\b${w}\\b`).test(n));
  });
}

// ---------- respuestas ----------
const MZ_AYUDA = 'Puedo analizar instrumentos (precio, rentabilidad, volatilidad, correlación, beta, peores meses, máximos), el mercado del último mes, tus clientes y simulaciones guardadas, explicar conceptos de Harry y guiarte en la plataforma.';

function mzResponder(q) {
  const n = mzNorm(q);
  const univ = mzUniverso();
  if (!univ.length) return { texto: ['Los precios todavía están cargando. Vuelve a preguntar en unos segundos.'] };
  const tks = mzTickers(q, univ);
  const clis = mzClientes(q);
  const quiere = (re) => re.test(n);
  const extra = mzRespExtra(q, n, univ, tks, clis);
  if (extra) return extra;

  // clientes
  if (clis.length && !tks.length) return mzRespCliente(clis[0], q);
  if (!tks.length && quiere(/\bclientes?\b/)) return mzRespClientes(q);

  // ranking del universo
  if (quiere(/ranking|mejores?|peores?|top|mas rentable|menos rentable|lideres|quien (subio|bajo)/) && tks.length < 2) return mzRespRanking(q, univ);

  if (!tks.length) {
    const accAyuda = [{ label: 'Mercado del último mes', q: '¿Cómo le fue al mercado el último mes?' }, { label: 'Mis simulaciones', q: 'Mis simulaciones guardadas' }, { label: 'Clientes por perfil', q: 'Clientes por perfil' }, { label: '¿Cómo trabaja Harry?', q: '¿Cómo trabaja Harry?' }];
    if (quiere(/hola|ayuda|que puedes|como funciona|que sabes/)) return { texto: [MZ_AYUDA], acciones: accAyuda, pasos: ['Entendí: qué puedo hacer'] };
    return { texto: ['No encontré un instrumento, cliente o tema de la plataforma en la pregunta.', MZ_AYUDA], acciones: accAyuda, pasos: ['No reconocí el tema de la pregunta'] };
  }
  if (quiere(/correlac/)) return mzRespCorrelacion(q, tks);
  if (quiere(/volatil|riesgo|desviacion/)) return mzRespVol(q, tks);
  if (quiere(/caida|drawdown|perdida maxima/)) return mzRespCaida(q, tks);
  return mzRespCompara(q, tks);
}

function mzTabla(cols, rows) { return { cols, rows }; }

function mzRespCompara(q, tks) {
  const per = mzPeriodo(q, 12);
  const ms = tks.map((u) => mzMetricas(u, mzRango(u.pr, per))).filter(Boolean);
  if (!ms.length) return { texto: ['No hay precios suficientes para ese período.'] };
  const monedas = [...new Set(ms.map((m) => m.m))];
  const orden = ms.slice().sort((a, b) => b.tot - a.tot);
  const texto = [];
  if (ms.length === 1) {
    const m = ms[0];
    texto.push(`${m.t} (${MZ.nombre(m.t)}) rindió ${mzSigno(m.tot)} ${per.txt} (${mzMes(m.primero.mes)} a ${mzMes(m.ultimo.mes)}), ${mzP1(m.anual)} anual, con ${mzP1(m.vol)} de volatilidad anual y una peor caída de ${mzP1(m.dd)}.`);
  } else {
    texto.push(`${per.txt[0].toUpperCase()}${per.txt.slice(1)}, el que más rindió fue ${orden[0].t} (${mzSigno(orden[0].tot)}) y el que menos ${orden.at(-1).t} (${mzSigno(orden.at(-1).tot)}).`);
    const menosVol = ms.slice().sort((a, b) => a.vol - b.vol)[0];
    texto.push(`El de menor volatilidad fue ${menosVol.t} (${mzP1(menosVol.vol)} anual).`);
  }
  if (monedas.length > 1) texto.push('Ojo: mezcla instrumentos en USD y en CLP; cada rentabilidad está en su propia moneda.');
  return {
    texto,
    grafico: { tipo: 'linea', fmt: 'pct', titulo: 'Rentabilidad acumulada', series: ms.map((m) => ({ nombre: m.t, pts: m.pts.map((p) => ({ mes: p.mes, v: p.v / m.pts[0].v - 1 })) })) },
    tabla: mzTabla(['Instrumento', 'Moneda', 'Rentabilidad', 'Anual', 'Volatilidad', 'Peor caída', 'Último cierre'],
      orden.map((m) => [m.t, m.m, mzSigno(m.tot), mzP1(m.anual), mzP1(m.vol), mzP1(m.dd), `${m.m === 'USD' ? 'US$' : '$'} ${mzD2(m.ultimo.v)} (${mzMes(m.ultimo.mes)})`])),
  };
}

function mzRespVol(q, tks) {
  const per = mzPeriodo(q, 12);
  const ms = tks.map((u) => mzMetricas(u, mzRango(u.pr, per))).filter((m) => m && m.vol != null);
  if (!ms.length) return { texto: ['No hay precios suficientes para medir la volatilidad en ese período.'] };
  const orden = ms.slice().sort((a, b) => b.vol - a.vol);
  const texto = [ms.length === 1
    ? `La volatilidad anual de ${ms[0].t} ${per.txt} es ${mzP1(ms[0].vol)} (desviación de sus retornos mensuales × √12, ${ms[0].n} meses).`
    : `${per.txt[0].toUpperCase()}${per.txt.slice(1)}, el más volátil es ${orden[0].t} (${mzP1(orden[0].vol)} anual) y el menos ${orden.at(-1).t} (${mzP1(orden.at(-1).vol)}).`];
  return {
    texto,
    grafico: { tipo: 'barras', titulo: 'Volatilidad anual', fmt: 'pct', barras: orden.map((m) => ({ nombre: m.t, v: m.vol })) },
    tabla: mzTabla(['Instrumento', 'Volatilidad anual', 'Rentabilidad', 'Retorno / volatilidad', 'Meses'],
      orden.map((m) => [m.t, mzP1(m.vol), mzSigno(m.tot), m.vol ? mzN2(m.anual / m.vol) : '—', String(m.n)])),
  };
}

function mzRespCaida(q, tks) {
  const per = mzPeriodo(q, 36);
  const ms = tks.map((u) => mzMetricas(u, mzRango(u.pr, per))).filter(Boolean);
  if (!ms.length) return { texto: ['No hay precios suficientes para ese período.'] };
  const orden = ms.slice().sort((a, b) => a.dd - b.dd);
  return {
    texto: [`${per.txt[0].toUpperCase()}${per.txt.slice(1)}, la peor caída desde un máximo fue la de ${orden[0].t}: ${mzP1(orden[0].dd)}.`],
    grafico: { tipo: 'barras', titulo: 'Peor caída desde un máximo', fmt: 'pct', barras: orden.map((m) => ({ nombre: m.t, v: m.dd })) },
    tabla: mzTabla(['Instrumento', 'Peor caída', 'Rentabilidad', 'Volatilidad'], orden.map((m) => [m.t, mzP1(m.dd), mzSigno(m.tot), mzP1(m.vol)])),
  };
}

function mzRespCorrelacion(q, tks) {
  if (tks.length < 2) return { texto: ['Para una correlación necesito al menos dos instrumentos, por ejemplo «correlación entre SPYM, QQQM y AGG».'] };
  const per = mzPeriodo(q, 36);
  // meses comunes con retorno para todos (cada uno en su moneda)
  const ms = tks.map((u) => mzMetricas(u, mzRango(u.pr, per))).filter(Boolean);
  const mapas = ms.map((m) => { const o = new Map(); for (let i = 1; i < m.pts.length; i++) o.set(m.pts[i].mes, m.rets[i - 1]); return o; });
  const comunes = [...mapas[0].keys()].filter((k) => mapas.every((mp) => mp.has(k)));
  if (comunes.length < 6) return { texto: ['Hay muy pocos meses en común para calcular la correlación en ese período.'] };
  const corr = (x, y) => { const mx = d3.mean(x), my = d3.mean(y); let s = 0, sx = 0, sy = 0; for (let i = 0; i < x.length; i++) { s += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return s / Math.sqrt(sx * sy); };
  const serie = mapas.map((mp) => comunes.map((k) => mp.get(k)));
  const mat = ms.map((_, i) => ms.map((__, k) => corr(serie[i], serie[k])));
  let par = null;
  for (let i = 0; i < ms.length; i++) for (let k = i + 1; k < ms.length; k++) if (!par || mat[i][k] > par.v) par = { a: ms[i].t, b: ms[k].t, v: mat[i][k] };
  let bajo = null;
  for (let i = 0; i < ms.length; i++) for (let k = i + 1; k < ms.length; k++) if (!bajo || mat[i][k] < bajo.v) bajo = { a: ms[i].t, b: ms[k].t, v: mat[i][k] };
  const texto = [`Con ${comunes.length} retornos mensuales en común ${per.txt}, el par más correlacionado es ${par.a}–${par.b} (${mzN2(par.v)})${ms.length > 2 ? ` y el menos ${bajo.a}–${bajo.b} (${mzN2(bajo.v)})` : ''}.`];
  if (new Set(ms.map((m) => m.m)).size > 1) texto.push('Mezcla USD y CLP: la correlación incluye el efecto del tipo de cambio.');
  return { texto, matriz: { nombres: ms.map((m) => m.t), mat } };
}

function mzRespRanking(q, univ) {
  const n = mzNorm(q);
  const per = mzPeriodo(q, 12);
  let lista = univ;
  if (/\b(clp|pesos|chile|chilen)/.test(n)) lista = lista.filter((u) => u.m === 'CLP');
  else if (/\b(usd|dolares|eeuu|estados unidos)/.test(n)) lista = lista.filter((u) => u.m === 'USD');
  if (/acciones/.test(n)) lista = lista.filter((u) => u.t.endsWith('.SN'));
  else if (/\betf|fondos/.test(n)) lista = lista.filter((u) => !u.t.endsWith('.SN'));
  const porVol = /volatil|riesgo/.test(n);
  const peor = /peor|menos|bajo|perdedor/.test(n);
  const ms = lista.map((u) => mzMetricas(u, mzRango(u.pr, per))).filter(Boolean);
  if (!ms.length) return { texto: ['No hay precios suficientes para ese ranking.'] };
  const key = porVol ? (m) => m.vol : (m) => m.tot;
  const orden = ms.slice().sort((a, b) => (peor ? key(a) - key(b) : key(b) - key(a))).slice(0, 10);
  const que = porVol ? (peor ? 'menos volátiles' : 'más volátiles') : (peor ? 'peores' : 'mejores');
  return {
    texto: [`Los ${orden.length} ${que} ${per.txt}${lista.length < univ.length ? ` (entre ${lista.length} instrumentos)` : ''}: encabeza ${orden[0].t} con ${porVol ? mzP1(orden[0].vol) + ' de volatilidad' : mzSigno(orden[0].tot)}.`],
    grafico: { tipo: 'barras', titulo: porVol ? 'Volatilidad anual' : 'Rentabilidad del período', fmt: 'pct', barras: orden.map((m) => ({ nombre: m.t, v: key(m) })) },
    tabla: mzTabla(['#', 'Instrumento', 'Clase', 'Moneda', 'Rentabilidad', 'Volatilidad'],
      orden.map((m, i) => [String(i + 1), m.t, mzClaseTxt(m.t, m.m), m.m, mzSigno(m.tot), mzP1(m.vol)])),
  };
}

function mzRespClientes(q) {
  const cl = mzRows('clientes');
  if (!cl) return { texto: ['Los clientes todavía están cargando.'] };
  const n = mzNorm(q);
  const perfiles = ['conservador', 'moderado', 'balanceado', 'crecimiento', 'agresivo'];
  const pf = perfiles.find((p) => n.includes(p));
  const lista = pf ? cl.filter((c) => mzNorm(c.perfil) === pf) : cl;
  const inv = mzRows('cli_invertido') || [];
  const montoTxt = (c) => { const r = inv.find((x) => x.cliente_id === String(c.cliente_id)); if (!r) return '—'; return [r.usd > 0 ? `US$ ${mzN0(r.usd)}` : null, r.clp > 0 ? `$ ${mzN0(r.clp)}` : null].filter(Boolean).join(' · ') || '—'; };
  return {
    texto: [`${lista.length} ${lista.length === 1 ? 'cliente' : 'clientes'}${pf ? ` con perfil ${pf}` : ''}. Lo invertido sale de sus carteras cargadas.`],
    tabla: mzTabla(['Cliente', 'Tipo', 'Perfil', 'Asesor', 'Invertido'], lista.map((c) => [c.nombre, c.tipo || '', c.perfil || '', c.asesor || '', montoTxt(c)])),
  };
}

function mzRespCliente(c, q) {
  const texto = [`${c.nombre}: ${c.tipo || 'cliente'}, perfil ${String(c.perfil || '—').toLowerCase()}${c.asesor ? `, asesor ${c.asesor}` : ''}${c.cliente_desde ? `, cliente desde ${mzMes(c.cliente_desde)}` : ''}.`];
  const props = (mzRows('carteras') || []).filter((r) => String(r.cliente_id) === String(c.cliente_id));
  if (props.length) texto.push(`Propuestas de portafolio: ${props.map((p) => p.portafolio).join(', ')} (no suman a lo invertido).`);
  const mias = (mzRows('mis_carteras') || []).filter((r) => String(r.cliente_id) === String(c.cliente_id));
  if (!mias.length) { texto.push('No tiene carteras cargadas. Créalas en su ficha y sube el CSV de posiciones.'); return { texto }; }
  const filas = [], barras = [];
  let totUsd = 0, totClp = 0;
  for (const k of mias) {
    const v = MZ.valorizar(k);
    if (v.status !== 'ok') { filas.push([k.nombre, k.moneda, '—', '—', '—', '—']); continue; }
    if (k.moneda === 'USD') totUsd += v.total; else totClp += v.total;
    const per = { meses: 12 };
    for (const f of v.filas.slice().sort((a, b) => b.valor - a.valor)) {
      const u = { t: f.ticker, m: k.moneda, pr: v.pr };
      const m = mzMetricas(u, mzRango(v.pr, per));
      filas.push([k.nombre, f.ticker, `${k.moneda === 'USD' ? 'US$' : '$'} ${mzN0(f.valor)}`, mzP1(f.peso), m ? mzSigno(m.tot) : '—', m ? mzP1(m.vol) : '—']);
      barras.push({ nombre: `${f.ticker}`, v: f.peso, grupo: k.nombre });
    }
  }
  texto.push(`Tiene ${mias.length} ${mias.length === 1 ? 'cartera' : 'carteras'} cargada${mias.length === 1 ? '' : 's'}: ${[totUsd > 0 ? `US$ ${mzN0(totUsd)}` : null, totClp > 0 ? `$ ${mzN0(totClp)}` : null].filter(Boolean).join(' y ') || 'sin valor calculable'} con el último cierre.`);
  if (/volatil|riesgo|rentab|rindi/.test(mzNorm(q))) texto.push('La tabla trae la rentabilidad y la volatilidad de 12 meses de cada posición.');
  return {
    texto,
    grafico: barras.length ? { tipo: 'barras', titulo: 'Peso en su cartera', fmt: 'pct', barras } : null,
    tabla: mzTabla(['Cartera', 'Instrumento', 'Valor', 'Peso', 'Rentab. 12 m', 'Volatilidad 12 m'], filas),
  };
}
// ---------- más alcance: plataforma, conceptos, simulaciones, clientes y más análisis ----------
const MZ_GLOSARIO = [
  [/\bstep\b|granularidad|grilla/, 'step de los pesos', 'El step es el tamaño mínimo en que se mueven los pesos. Con step 2%, cada instrumento pesa 0%, 2%, 4%… Un step chico deja la cartera más cerca del óptimo; uno grande la hace más simple de ejecutar.'],
  [/banda|no.?rebalance/, 'banda de no-rebalanceo', 'Si la volatilidad de la cartera vigente está a menos de esa distancia de la cartera objetivo, Harry no rebalancea ese mes. Baja la rotación y los costos; con 0% rebalancea siempre.'],
  [/minima varianza/, 'mínima varianza', 'Es la cartera de menor volatilidad posible, sin mirar el retorno esperado. En la práctica carga caja y renta fija corta.'],
  [/aversion|lambda|λ/, 'aversión al riesgo', 'La aversión al riesgo (λ) dice cuánto castiga Harry la volatilidad frente al retorno esperado. Con λ alto la cartera se parece a la de mínima varianza; con λ bajo acepta más volatilidad buscando retorno.'],
  [/ventana|historia/, 'ventana de historia', 'Son los meses de precios con que Harry mide volatilidades y correlaciones. 36 meses da estimaciones estables; 12 meses reacciona más rápido pero con más ruido.'],
  [/no tematic/, 'renta variable no temática', 'Son índices amplios de acciones (S&P 500, Nasdaq, globales). Cuentan para el mínimo de renta variable de cada perfil.'],
  [/tematic/, 'renta variable temática', 'Son instrumentos de sectores, regiones, tendencias o acciones individuales. Tienen un tope de peso propio, más estricto, porque son más volátiles.'],
  [/renta fija|bonos/, 'renta fija', 'Bonos de gobierno, crédito y caja: la base de estabilidad de cada perfil, que fija su mínimo y su máximo.'],
  [/commodit|materias primas/, 'commodities', 'Metales, energía y agricultura. Tienen tope por instrumento y un máximo conjunto por perfil.'],
  [/instrumento fijo/, 'instrumento fijo', 'Es un instrumento que un perfil incluye siempre, con un peso mínimo que tú defines en el paso 4.'],
  [/perfil/, 'perfiles', 'Cada perfil es una cartera modelo del fondo, de más conservador a más agresivo, con sus límites de renta fija, renta variable no temática y commodities, y su aversión al riesgo.'],
  [/sharpe|retorno.{0,12}volatilidad|ret.?\/.?vol/, 'retorno / volatilidad', 'Es el retorno anual dividido por la volatilidad anual: cuánto retorno hubo por cada unidad de riesgo. Más alto es mejor.'],
  [/volatilidad|riesgo/, 'volatilidad', 'Es la desviación estándar de los retornos mensuales, anualizada (× √12). Mide cuánto se mueve el precio.'],
  [/peor caida|drawdown/, 'peor caída', 'Es la mayor baja desde un máximo hasta un mínimo posterior en el período: el peor momento que habría vivido un inversionista.'],
  [/correlac/, 'correlación', 'Mide qué tanto se mueven juntos dos instrumentos, de −1 a 1. Combinar instrumentos poco correlacionados diversifica.'],
  [/rotacion/, 'rotación', 'Es el porcentaje de la cartera que cambia en promedio cada mes. Más rotación significa más operaciones y costos.'],
  [/\bbeta\b/, 'beta', 'Es la sensibilidad de un instrumento a su referencia (S&P 500 en USD, IPSA en CLP). Beta 1,2 significa que en promedio se mueve 20% más que la referencia.'],
  [/universo/, 'universo', 'Son los instrumentos en que el fondo puede invertir. Harry decide cada mes cuánto pesa cada uno y puede dejar algunos en 0%.'],
  [/harry|nco|marchenko|k.?means|motor|optimiza/, 'cómo trabaja Harry', 'Cada mes Harry mide volatilidades y correlaciones con la ventana de historia, limpia el ruido de las correlaciones (Marchenko-Pastur), agrupa instrumentos parecidos (K-means), optimiza dentro y entre grupos (NCO) y aplica las reglas de cada perfil sobre la grilla del step. Usa solo precios ya cerrados.'],
];
const MZ_GUIAS = [
  [/(compar|rebalance|simul).*(cartera|cliente)|(cartera|cliente).*(simul|compar)/, 'simular la cartera de un cliente', ['Abre la ficha del cliente y, en su cartera, presiona «Simular con Harry →».', 'Arma la simulación en la moneda de la cartera; si quieres, agrega la caja disponible.', 'En los resultados verás cuánto comprar o vender para llegar a la cartera de Harry.'], [{ label: 'Ir a Clientes', vista: 'clientes' }]],
  [/asign/, 'asignar una estrategia a un cliente', ['Viene pronto: podrás asignar una simulación guardada a un cliente desde su ficha.'], [{ label: 'Ir a Clientes', vista: 'clientes' }]],
  [/(subir|cargar|csv|posicion|crear (una )?cartera|agregar (una )?cartera)/, 'cargar la cartera de un cliente', ['Abre la ficha del cliente y crea una cartera con su moneda.', 'Presiona «Subir CSV» con columnas mes, ticker y cantidad (ej.: 2026-09,VAPORES.SN,200).', 'Si subes un mes que ya existe, se reemplaza completo.'], [{ label: 'Ir a Clientes', vista: 'clientes' }]],
  [/guard/, 'guardar una simulación', ['En los resultados, presiona «Guardar simulación» arriba a la derecha.', 'Ponle un nombre: queda en Portafolios con su resultado y se abre sin volver a calcular.'], [{ label: 'Ir a Portafolios', vista: 'portafolios' }]],
  [/(pdf|export|descarg|imprim)/, 'exportar a PDF', ['Abre los resultados de una simulación y usa Compartir → Exportar → PDF en el menú del tablero.'], []],
  [/(simul|portafolio|fondo|estrategia)/, 'crear una simulación', ['Presiona «+ Nueva simulación».', 'Elige moneda, universo, reglas y perfiles en los pasos 1 a 4.', 'Presiona «Simular fondo»: Harry arma las carteras mes a mes y muestra los resultados.'], [{ label: '+ Nueva simulación', nueva: true }]],
];
const mzRef = (m) => (m === 'CLP' ? 'CFIETFIPSA' : 'SPYM');
const mzUlt = (u) => u.pr.meses.length - 1;
const mzMon = (m) => (m === 'USD' ? 'US$' : '$');

function mzRespSimulaciones(q) {
  const g = mzRows('guardadas');
  if (!g) return { texto: ['Tus simulaciones guardadas todavía están cargando. Vuelve a preguntar en unos segundos.'] };
  if (!g.length) return { texto: ['Aún no tienes simulaciones guardadas. Crea una y guárdala desde sus resultados.'], pasos: ['Entendí: tus simulaciones guardadas', 'Revisé Portafolios: no hay ninguna'], acciones: [{ label: '+ Nueva simulación', nueva: true }] };
  const n = mzNorm(q);
  const una = g.find((f) => f.nombre && mzNorm(f.nombre).length >= 3 && n.includes(mzNorm(f.nombre)));
  if (una) {
    let res = null; try { res = una.resultado ? JSON.parse(una.resultado) : null; } catch { res = null; }
    const filas = res && Array.isArray(res.resumen) ? res.resumen : [];
    const texto = [`«${una.nombre}»: ${una.moneda}, ${una.perfiles} perfiles${una.desde && una.hasta ? `, de ${mzMes(String(una.desde).slice(0, 7))} a ${mzMes(String(una.hasta).slice(0, 7))}` : ''}.`];
    if (una.mejor_perfil && isFinite(Number(una.mejor_ret))) texto.push(`La mejor relación retorno/volatilidad fue la de ${una.mejor_perfil}: ${mzP1(Number(una.mejor_ret))} anual con ${mzP1(Number(una.mejor_vol))} de volatilidad.`);
    if (!filas.length) texto.push('Se guardó sin el detalle por perfil: ábrela para verlo.');
    const perf = filas.filter((r) => r.tipo === 'perfil');
    return {
      texto,
      pasos: ['Entendí: detalle de una simulación guardada', `Simulación: ${una.nombre}`],
      grafico: perf.length ? { tipo: 'barras', titulo: 'Retorno anual por perfil', fmt: 'pct', barras: perf.map((r) => ({ nombre: r.serie, v: r.ret_anual })) } : null,
      tabla: filas.length ? mzTabla(['Cartera', 'Retorno anual', 'Volatilidad', 'Retorno / volatilidad', 'Peor caída'], filas.map((r) => [r.serie, mzP1(r.ret_anual), r.vol_anual == null ? '—' : mzP1(r.vol_anual), r.ret_vol == null ? '—' : mzN2(r.ret_vol), mzP1(r.peor_caida)])) : null,
      acciones: [{ label: `Abrir «${una.nombre}»`, abrir: una }],
    };
  }
  const filas = g.slice().sort((a, b) => String(b.guardada || '').localeCompare(String(a.guardada || '')));
  const conRet = filas.filter((f) => f.mejor_ret != null && f.mejor_ret !== '' && isFinite(Number(f.mejor_ret)));
  const mejor = conRet.slice().sort((a, b) => Number(b.mejor_ret) - Number(a.mejor_ret))[0];
  const texto = [`Tienes ${g.length} ${g.length === 1 ? 'simulación guardada' : 'simulaciones guardadas'}.`];
  if (mejor) texto.push(`La de mejor retorno es «${mejor.nombre}»: ${mejor.mejor_perfil} rindió ${mzP1(Number(mejor.mejor_ret))} anual.`);
  return {
    texto,
    pasos: ['Entendí: tus simulaciones guardadas', `Revisé Portafolios: ${g.length} ${g.length === 1 ? 'simulación' : 'simulaciones'}`],
    grafico: conRet.length > 1 ? { tipo: 'barras', titulo: 'Retorno anual del mejor perfil', fmt: 'pct', barras: conRet.map((f) => ({ nombre: f.nombre, v: Number(f.mejor_ret) })) } : null,
    tabla: mzTabla(['Simulación', 'Moneda', 'Perfiles', 'Período', 'Mejor perfil', 'Retorno anual', 'Volatilidad'],
      filas.map((f) => [f.nombre || '—', f.moneda || '', String(f.perfiles || ''), f.desde && f.hasta ? `${mzMes(String(f.desde).slice(0, 7))} – ${mzMes(String(f.hasta).slice(0, 7))}` : '—', f.mejor_perfil || '—', isFinite(Number(f.mejor_ret)) && f.mejor_ret !== null ? mzP1(Number(f.mejor_ret)) : '—', isFinite(Number(f.mejor_vol)) && f.mejor_vol !== null ? mzP1(Number(f.mejor_vol)) : '—'])),
    acciones: filas.slice(0, 2).map((f) => ({ label: `Abrir «${f.nombre}»`, abrir: f })).concat([{ label: 'Ir a Portafolios', vista: 'portafolios' }]),
  };
}

function mzRespClientesPlus(q) {
  const n = mzNorm(q), cl = mzRows('clientes');
  if (!cl) return null;
  const tot = mzRows('cli_totales') || [];
  const t = (c) => tot.find((r) => r.cliente_id === String(c.cliente_id)) || { usd: 0, clp: 0, portafolios: 0 };
  if (/por perfil|distribuc|segment|cuantos.*perfil/.test(n)) {
    const orden = ['Conservador', 'Moderado', 'Balanceado', 'Crecimiento', 'Agresivo'];
    const cuenta = orden.map((p) => ({ p, k: cl.filter((c) => c.perfil === p).length })).filter((x) => x.k);
    const top = cuenta.slice().sort((a, b) => b.k - a.k)[0];
    return {
      texto: [`Tienes ${cl.length} clientes. El perfil más común es ${top.p.toLowerCase()} (${top.k}).`],
      pasos: ['Entendí: clientes por perfil de riesgo', `Revisé ${cl.length} clientes`],
      grafico: { tipo: 'barras', titulo: 'Clientes por perfil', fmt: 'int', barras: cuenta.map((x) => ({ nombre: x.p, v: x.k })) },
      tabla: mzTabla(['Perfil', 'Clientes'], cuenta.map((x) => [x.p, String(x.k)])),
    };
  }
  if (/(mas|mayor|top|principal|grande|importante).*(invert|patrimonio|monto|aum|plata|dinero)|ranking de clientes|clientes mas grandes/.test(n)) {
    const filas = cl.map((c) => ({ c, ...t(c) })).sort((a, b) => b.usd - a.usd || b.clp - a.clp);
    const topClp = filas.slice().sort((a, b) => b.clp - a.clp)[0];
    return {
      texto: [`En dólares, el mayor es ${filas[0].c.nombre} (US$ ${mzN0(filas[0].usd)}); en pesos, ${topClp.c.nombre} ($ ${mzN0(topClp.clp)}).`, 'Montos de sus portafolios propuestos, sin convertir entre monedas.'],
      pasos: ['Entendí: ranking de clientes por monto', `Revisé ${cl.length} clientes y sus portafolios`],
      grafico: { tipo: 'barras', titulo: 'Monto en dólares por cliente', fmt: 'int', barras: filas.filter((x) => x.usd > 0).map((x) => ({ nombre: x.c.nombre, v: x.usd })) },
      tabla: mzTabla(['Cliente', 'Perfil', 'Portafolios', 'USD', 'CLP'], filas.map((x) => [x.c.nombre, x.c.perfil || '', String(x.portafolios), x.usd ? `US$ ${mzN0(x.usd)}` : '—', x.clp ? `$ ${mzN0(x.clp)}` : '—'])),
    };
  }
  const asesores = [...new Set(cl.map((c) => c.asesor).filter(Boolean))];
  const as = asesores.find((a) => mzNorm(a).split(' ').some((w) => w.length >= 4 && new RegExp(`\\b${w}\\b`).test(n)));
  if (as) {
    const lista = cl.filter((c) => c.asesor === as);
    return {
      texto: [`${as} atiende a ${lista.length} ${lista.length === 1 ? 'cliente' : 'clientes'}.`],
      pasos: ['Entendí: clientes de un asesor', `Asesor: ${as}`],
      tabla: mzTabla(['Cliente', 'Tipo', 'Perfil', 'Portafolios'], lista.map((c) => [c.nombre, c.tipo || '', c.perfil || '', String(t(c).portafolios)])),
    };
  }
  if (/cuantos clientes|numero de clientes|total de clientes/.test(n)) {
    const tipos = [...new Set(cl.map((c) => c.tipo || 'Sin tipo'))].map((tp) => ({ tp, k: cl.filter((c) => (c.tipo || 'Sin tipo') === tp).length }));
    return {
      texto: [`Tienes ${cl.length} clientes: ${tipos.map((x) => `${x.k} ${x.tp.toLowerCase()}`).join(', ')}.`],
      pasos: ['Entendí: cantidad de clientes', `Revisé ${cl.length} clientes`],
      grafico: { tipo: 'barras', titulo: 'Clientes por tipo', fmt: 'int', barras: tipos.map((x) => ({ nombre: x.tp, v: x.k })) },
    };
  }
  return null;
}

function mzRespInfo(u) {
  const all = mzMetricas(u, [0, mzUlt(u)]), y1 = mzMetricas(u, mzRango(u.pr, { meses: 12 }));
  if (!all) return { texto: [`No hay precios suficientes de ${u.t}.`] };
  const texto = [`${u.t} es ${MZ.nombre(u.t)}: ${mzClaseTxt(u.t, u.m).toLowerCase()} en ${u.m}, con precios desde ${mzMes(all.primero.mes)}. Último cierre: ${mzMon(u.m)} ${mzD2(all.ultimo.v)} (${mzMes(all.ultimo.mes)}).`];
  if (y1) texto.push(`En 12 meses rindió ${mzSigno(y1.tot)}, con ${mzP1(y1.vol)} de volatilidad y una peor caída de ${mzP1(y1.dd)}.`);
  const ref = mzRef(u.m);
  return {
    texto,
    pasos: ['Entendí: ficha de un instrumento', `Instrumento: ${u.t.replace(/\.SN$/, '')}`, 'Período: toda la historia disponible'],
    grafico: { tipo: 'linea', fmt: 'pct', titulo: 'Rentabilidad acumulada', series: [{ nombre: u.t, pts: all.pts.map((p) => ({ mes: p.mes, v: p.v / all.pts[0].v - 1 })) }] },
    acciones: ref !== u.t ? [{ label: `Comparar con ${ref}`, q: `Compara ${u.t} y ${ref} en 3 años` }, { label: `Peores meses de ${u.t.replace(/\.SN$/, '')}`, q: `Peores meses de ${u.t} en 3 años` }] : [],
  };
}

function mzRespPrecio(q, tks) {
  const filas = tks.map((u) => {
    const i = mzUlt(u), m1 = mzMetricas(u, [Math.max(0, i - 1), i]), ytd = mzMetricas(u, mzRango(u.pr, { ytd: true })), y1 = mzMetricas(u, mzRango(u.pr, { meses: 12 }));
    return { u, m1, ytd, y1, ult: (m1 || y1 || ytd || {}).ultimo };
  }).filter((f) => f.ult);
  if (!filas.length) return { texto: ['No hay precios para esos instrumentos.'] };
  const f0 = filas[0];
  const texto = filas.length === 1
    ? [`${f0.u.t} cerró en ${mzMon(f0.u.m)} ${mzD2(f0.ult.v)} en ${mzMes(f0.ult.mes)}: ${f0.m1 ? mzSigno(f0.m1.tot) : '—'} en el mes, ${f0.ytd ? mzSigno(f0.ytd.tot) : '—'} en el año y ${f0.y1 ? mzSigno(f0.y1.tot) : '—'} en 12 meses.`]
    : [`Últimos cierres a ${mzMes(f0.ult.mes)}, con su variación en el mes, el año y 12 meses.`];
  return {
    texto,
    pasos: ['Entendí: precio y variaciones', `Instrumentos: ${filas.map((f) => f.u.t.replace(/\.SN$/, '')).join(', ')}`, 'Datos: último cierre mensual'],
    tabla: mzTabla(['Instrumento', 'Moneda', 'Último cierre', 'Mes', 'Año', '12 meses'], filas.map((f) => [f.u.t, f.u.m, `${mzMon(f.u.m)} ${mzD2(f.ult.v)}`, f.m1 ? mzSigno(f.m1.tot) : '—', f.ytd ? mzSigno(f.ytd.tot) : '—', f.y1 ? mzSigno(f.y1.tot) : '—'])),
    grafico: filas.length > 1 ? { tipo: 'barras', titulo: 'Rentabilidad en 12 meses', fmt: 'pct', barras: filas.filter((f) => f.y1).map((f) => ({ nombre: f.u.t, v: f.y1.tot })) } : null,
  };
}

function mzRespMercado(q, univ) {
  const n = mzNorm(q);
  let lista = univ;
  if (/\b(clp|pesos|chile|chilen)/.test(n)) lista = lista.filter((u) => u.m === 'CLP');
  else if (/\b(usd|dolares|eeuu|estados unidos)/.test(n)) lista = lista.filter((u) => u.m === 'USD');
  const ms = lista.map((u) => { const i = mzUlt(u); return mzMetricas(u, [Math.max(0, i - 1), i]); }).filter((m) => m && m.n === 1);
  if (!ms.length) return { texto: ['No hay precios del último mes.'] };
  const mes = ms[0].ultimo.mes, orden = ms.slice().sort((a, b) => b.tot - a.tot);
  const sube = ms.filter((m) => m.tot > 0).length, media = d3.mean(ms, (m) => m.tot);
  const sel = orden.slice(0, 5).concat(orden.slice(-5).filter((m) => !orden.slice(0, 5).includes(m)));
  return {
    texto: [`En ${mzMes(mes)}, ${sube} de ${ms.length} instrumentos subieron y el promedio fue ${mzSigno(media)}.`, `Lideró ${orden[0].t.replace(/\.SN$/, '')} (${mzSigno(orden[0].tot)}) y el que más cayó fue ${orden.at(-1).t.replace(/\.SN$/, '')} (${mzSigno(orden.at(-1).tot)}).`],
    pasos: ['Entendí: resumen del mercado del último mes', `Revisé ${ms.length} instrumentos${lista.length < univ.length ? ` en ${lista[0].m}` : ' en USD y CLP'}`, `Mes: ${mzMes(mes)}`],
    grafico: { tipo: 'barras', titulo: `Los que más subieron y bajaron en ${mzMes(mes)}`, fmt: 'pct', barras: sel.map((m) => ({ nombre: m.t.replace(/\.SN$/, ''), v: m.tot })) },
    tabla: mzTabla(['#', 'Instrumento', 'Clase', 'Moneda', 'Mes'], orden.map((m, i) => [String(i + 1), m.t, mzClaseTxt(m.t, m.m), m.m, mzSigno(m.tot)])),
  };
}

function mzRespMeses(q, tks) {
  const u = tks[0], per = mzPeriodo(q, 36), m = mzMetricas(u, mzRango(u.pr, per));
  if (!m || m.rets.length < 3) return { texto: ['No hay meses suficientes en ese período.'] };
  const meses = m.rets.map((r, i) => ({ mes: m.pts[i + 1].mes, r }));
  const orden = meses.slice().sort((a, b) => b.r - a.r), pos = meses.filter((x) => x.r > 0).length;
  const peor = /peor/.test(mzNorm(q)) && !/mejor/.test(mzNorm(q));
  const sel = peor ? orden.slice(-5).reverse() : orden.slice(0, 5);
  return {
    texto: [`${per.txt[0].toUpperCase()}${per.txt.slice(1)}, ${u.t.replace(/\.SN$/, '')} subió en ${pos} de ${meses.length} meses. Su mejor mes fue ${mzMes(orden[0].mes)} (${mzSigno(orden[0].r)}) y el peor ${mzMes(orden.at(-1).mes)} (${mzSigno(orden.at(-1).r)}).`],
    pasos: [`Entendí: ${peor ? 'peores' : 'mejores'} meses`, `Instrumento: ${u.t.replace(/\.SN$/, '')}`, `Período: ${per.txt.replace(/^en /, '')}`],
    grafico: { tipo: 'barras', titulo: `${peor ? 'Peores' : 'Mejores'} meses`, fmt: 'pct', barras: sel.map((x) => ({ nombre: mzMes(x.mes), v: x.r })) },
    tabla: mzTabla(['Mes', 'Retorno'], orden.map((x) => [mzMes(x.mes), mzSigno(x.r)])),
  };
}

function mzRespBeta(q, tks, univ) {
  const per = mzPeriodo(q, 36);
  const filas = [];
  for (const u of tks) {
    const ref = univ.find((x) => x.t === mzRef(u.m) && x.m === u.m);
    if (!ref || ref.t === u.t) continue;
    const a = mzMetricas(u, mzRango(u.pr, per)), b = mzMetricas(ref, mzRango(ref.pr, per));
    if (!a || !b) continue;
    const ma = new Map(a.rets.map((r, i) => [a.pts[i + 1].mes, r])), mb = new Map(b.rets.map((r, i) => [b.pts[i + 1].mes, r]));
    const ks = [...ma.keys()].filter((k) => mb.has(k));
    if (ks.length < 6) continue;
    const x = ks.map((k) => mb.get(k)), y = ks.map((k) => ma.get(k)), mx = d3.mean(x), my = d3.mean(y);
    let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < ks.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
    filas.push({ t: u.t, ref: ref.t, beta: sxy / sxx, corr: sxy / Math.sqrt(sxx * syy), n: ks.length });
  }
  if (!filas.length) return { texto: ['No pude calcular la beta: faltan meses en común con la referencia o el instrumento es la referencia.'] };
  const f0 = filas[0];
  return {
    texto: [filas.length === 1 ? `La beta de ${f0.t} frente a ${f0.ref} ${per.txt} es ${mzN2(f0.beta)} (correlación ${mzN2(f0.corr)}, ${f0.n} meses).` : `Betas ${per.txt} frente a su referencia (SPYM en USD, CFIETFIPSA en CLP).`],
    pasos: ['Entendí: beta frente a la referencia', `Instrumentos: ${filas.map((f) => f.t.replace(/\.SN$/, '')).join(', ')}`, `Período: ${per.txt.replace(/^en /, '')}`],
    grafico: { tipo: 'barras', titulo: 'Beta', fmt: 'num', barras: filas.map((f) => ({ nombre: f.t, v: f.beta })) },
    tabla: mzTabla(['Instrumento', 'Referencia', 'Beta', 'Correlación', 'Meses'], filas.map((f) => [f.t, f.ref, mzN2(f.beta), mzN2(f.corr), String(f.n)])),
  };
}

function mzRespSharpe(q, tks, univ) {
  const per = mzPeriodo(q, 36);
  const base = tks.length ? tks : univ;
  const ms = base.map((u) => mzMetricas(u, mzRango(u.pr, per))).filter((m) => m && m.vol).map((m) => ({ ...m, rv: m.anual / m.vol }));
  if (!ms.length) return { texto: ['No hay precios suficientes para ese período.'] };
  const orden = ms.sort((a, b) => b.rv - a.rv).slice(0, tks.length ? ms.length : 10);
  return {
    texto: [`${per.txt[0].toUpperCase()}${per.txt.slice(1)}, la mejor relación retorno/volatilidad${tks.length ? '' : ' del universo'} es la de ${orden[0].t.replace(/\.SN$/, '')}: ${mzN2(orden[0].rv)} (${mzP1(orden[0].anual)} anual con ${mzP1(orden[0].vol)} de volatilidad).`],
    pasos: ['Entendí: retorno por unidad de riesgo', tks.length ? `Instrumentos: ${tks.map((u) => u.t.replace(/\.SN$/, '')).join(', ')}` : `Revisé ${univ.length} instrumentos`, `Período: ${per.txt.replace(/^en /, '')}`],
    grafico: { tipo: 'barras', titulo: 'Retorno / volatilidad', fmt: 'num', barras: orden.map((m) => ({ nombre: m.t.replace(/\.SN$/, ''), v: m.rv })) },
    tabla: mzTabla(['Instrumento', 'Moneda', 'Retorno anual', 'Volatilidad', 'Retorno / volatilidad'], orden.map((m) => [m.t, m.m, mzP1(m.anual), mzP1(m.vol), mzN2(m.rv)])),
  };
}

function mzRespExtremos(q, tks) {
  const explicito = /desde|\d+\s*(anos?|años?|mes)|este ano|ytd/.test(mzNorm(q));
  const per = explicito ? mzPeriodo(q, 12) : { todo: true, txt: 'en toda la historia disponible' };
  const filas = tks.map((u) => {
    const m = mzMetricas(u, mzRango(u.pr, per)); if (!m) return null;
    const max = m.pts.reduce((a, p) => (p.v > a.v ? p : a)), min = m.pts.reduce((a, p) => (p.v < a.v ? p : a));
    return { u, m, max, min, bajo: m.ultimo.v / max.v - 1 };
  }).filter(Boolean);
  if (!filas.length) return { texto: ['No hay precios para ese período.'] };
  const f0 = filas[0];
  return {
    texto: [filas.length === 1 ? `${per.txt[0].toUpperCase()}${per.txt.slice(1)}, el máximo de ${f0.u.t} fue ${mzMon(f0.u.m)} ${mzD2(f0.max.v)} (${mzMes(f0.max.mes)}) y el mínimo ${mzMon(f0.u.m)} ${mzD2(f0.min.v)} (${mzMes(f0.min.mes)}). Hoy está ${f0.bajo < -0.0005 ? `${mzP1(-f0.bajo)} bajo su máximo` : 'en su máximo'}.` : `Máximos y mínimos de cierre ${per.txt}.`],
    pasos: ['Entendí: máximos y mínimos', `Instrumentos: ${filas.map((f) => f.u.t.replace(/\.SN$/, '')).join(', ')}`, `Período: ${per.txt.replace(/^en /, '')}`],
    tabla: mzTabla(['Instrumento', 'Máximo', 'Mes del máximo', 'Mínimo', 'Mes del mínimo', 'Distancia al máximo'], filas.map((f) => [f.u.t, `${mzMon(f.u.m)} ${mzD2(f.max.v)}`, mzMes(f.max.mes), `${mzMon(f.u.m)} ${mzD2(f.min.v)}`, mzMes(f.min.mes), mzP1(f.bajo)])),
    grafico: { tipo: 'linea', fmt: 'pct', titulo: 'Rentabilidad acumulada', series: filas.map((f) => ({ nombre: f.u.t, pts: f.m.pts.map((p) => ({ mes: p.mes, v: p.v / f.m.pts[0].v - 1 })) })) },
  };
}

function mzRespUniverso(q, univ) {
  const n = mzNorm(q);
  let lista = univ;
  if (/\b(clp|pesos|chile|chilen)/.test(n)) lista = lista.filter((u) => u.m === 'CLP');
  else if (/\b(usd|dolares|eeuu)/.test(n)) lista = lista.filter((u) => u.m === 'USD');
  if (/acciones/.test(n)) lista = lista.filter((u) => u.t.endsWith('.SN'));
  else if (/\betf|fondos/.test(n)) lista = lista.filter((u) => !u.t.endsWith('.SN'));
  const clases = [...new Set(lista.map((u) => mzClaseTxt(u.t, u.m)))].map((c) => ({ c, k: lista.filter((u) => mzClaseTxt(u.t, u.m) === c).length }));
  return {
    texto: [`Hay ${lista.length} instrumentos: ${clases.map((x) => `${x.k} de ${x.c.toLowerCase()}`).join(', ')}.`],
    pasos: ['Entendí: instrumentos disponibles', `Revisé los precios en ${[...new Set(lista.map((u) => u.m))].join(' y ')}`],
    grafico: { tipo: 'barras', titulo: 'Instrumentos por clase', fmt: 'int', barras: clases.map((x) => ({ nombre: x.c, v: x.k })) },
    tabla: mzTabla(['Instrumento', 'Nombre', 'Clase', 'Moneda', 'Último cierre'], lista.map((u) => { const j = u.pr.tickers.indexOf(u.t), v = u.pr.valores[mzUlt(u)][j]; return [u.t, MZ.nombre(u.t), mzClaseTxt(u.t, u.m), u.m, v == null ? '—' : `${mzMon(u.m)} ${mzD2(v)}`]; })),
  };
}

// enrutador de los temas nuevos; null si no aplica y sigue el de siempre
function mzRespExtra(q, n, univ, tks, clis) {
  if (/^(gracias|muchas gracias|perfecto|genial|buenisimo|excelente|ok|listo)\b/.test(n)) return { texto: ['¡De nada! ¿Revisamos algo más?'], pasos: ['Entendí: agradecimiento'] };
  const def = /(que es|que son|que significa|significa|explica|define|definicion|para que sirve|como funciona|como se calcula|como trabaja)/.test(n);
  if (def && !(tks.length && /que es|informacion/.test(n))) {
    const g = MZ_GLOSARIO.find(([re]) => re.test(n));
    if (g) return { texto: [g[2]], pasos: [`Entendí: qué es ${g[1]}`, 'Fuente: metodología de Harry y de la plataforma'] };
  }
  if (!tks.length && /\b(como|donde|puedo|se puede|quiero|necesito|ayudame)\b/.test(n)) {
    const g = MZ_GUIAS.find(([re]) => re.test(n));
    if (g) return { texto: [`Para ${g[1]}:`, ...g[2].map((s, i) => `${i + 1}. ${s}`)], acciones: g[3], pasos: [`Entendí: cómo ${g[1]}`, 'Fuente: guía de la plataforma'] };
  }
  if (!tks.length && /simulacion|simulaciones|guardad|mis portafolios|portafolios guardados/.test(n)) return mzRespSimulaciones(q);
  if (tks.length === 1 && /(que es|informacion|info\b|describe|cuentame|ficha|datos de|hablame)/.test(n)) return mzRespInfo(tks[0]);
  if (tks.length && /\bbeta\b|sensibilidad/.test(n)) return mzRespBeta(q, tks, univ);
  if (/sharpe|retorno.{0,12}(riesgo|volatilidad)|eficien|ret.?\/.?vol/.test(n)) return mzRespSharpe(q, tks, univ);
  if (tks.length && /(mejor|peor)(es)? mes/.test(n)) return mzRespMeses(q, tks);
  if (tks.length && /maximo|minimo|record|historico/.test(n)) return mzRespExtremos(q, tks);
  if (tks.length && /(precio|cotiza|cuanto vale|vale|cierre|ultimo valor)/.test(n) && !/volatil|correlac|caida/.test(n)) return mzRespPrecio(q, tks);
  if (!tks.length && !clis.length && /(ultimo mes|este mes|mes pasado|le fue|estuvo|resumen del mercado|que paso|movimientos|mercado|panorama)/.test(n) && !/ranking/.test(n)) return mzRespMercado(q, univ);
  if (!tks.length && /(cuantos instrumentos|que instrumentos|lista de (etf|instrumentos|acciones|fondos)|universo|que etf|que acciones|que fondos|instrumentos disponibles)/.test(n)) return mzRespUniverso(q, univ);
  if (!tks.length && !clis.length && /client|asesor/.test(n)) { const r = mzRespClientesPlus(q); if (r) return r; }
  return null;
}
MZ.responder = mzResponder;

// ---------- interfaz: chat a la derecha (agente) y lienzo con el resultado ----------
// pasos que muestra el agente: qué entendió, con qué datos y qué armó
function mzPasos(t, r) {
  if (r.pasos && r.pasos.length) {
    const piezas = [r.grafico ? 'gráfico' : null, r.matriz ? 'matriz' : null, r.tabla && r.tabla.rows.length ? 'tabla' : null].filter(Boolean);
    return piezas.length ? r.pasos.concat([`Armé ${piezas.join(', ')}`]) : r.pasos.slice();
  }
  const n = mzNorm(t);
  let univ = []; try { univ = mzUniverso(); } catch { univ = []; }
  const tks = univ.length ? mzTickers(t, univ) : [], clis = mzClientes(t);
  let acc = null;
  if (clis.length && !tks.length) acc = 'resumen de cliente';
  else if (!tks.length && /\bclientes?\b/.test(n)) acc = 'lista de clientes';
  else if (/ranking|mejores?|peores?|top|mas rentable|menos rentable|lideres/.test(n) && tks.length < 2) acc = 'ranking de instrumentos';
  else if (/correlac/.test(n)) acc = 'correlación';
  else if (/volatil|riesgo|desviacion/.test(n)) acc = 'volatilidad';
  else if (/caida|drawdown|perdida maxima/.test(n)) acc = 'peor caída';
  else if (tks.length) acc = 'comparación de rentabilidad';
  const pasos = [acc ? `Entendí: ${acc}` : 'No encontré un instrumento ni un cliente en la pregunta'];
  if (tks.length) pasos.push(`Instrumentos: ${tks.map((u) => u.t.replace(/\.SN$/, '')).join(', ')}`);
  if (clis.length && !tks.length) pasos.push(`Cliente: ${clis[0].nombre}`);
  if (acc && !/cliente/.test(acc)) pasos.push(`Período: ${mzPeriodo(t, /caída|correlación/.test(acc) ? 36 : 12).txt.replace(/^en /, '')}`);
  const piezas = [r.grafico ? 'gráfico' : null, r.matriz ? 'matriz' : null, r.tabla && r.tabla.rows.length ? 'tabla' : null].filter(Boolean);
  if (piezas.length) pasos.push(`Armé ${piezas.join(', ')}`);
  return pasos;
}
function mzPreguntar(q) {
  const t = String(q || '').trim().slice(0, 300);
  if (!t || MZ.pensando) return;
  MZ.chat.push({ rol: 'yo', texto: t });
  MZ.pensando = true; MZ.chatScroll = true;
  dash.draw('chat');
  // un momento de "análisis" para que se vea el trabajo del agente
  setTimeout(() => {
    let r;
    try { r = mzResponder(t); } catch (e) { r = { texto: ['No pude calcular esa respuesta. Prueba con otra forma de preguntar.'] }; }
    const visual = !!(r.grafico || r.matriz || (r.tabla && r.tabla.rows.length));
    MZ.chat.push({ rol: 'harry', pregunta: t, visual, ...r, pasos: mzPasos(t, r) });
    MZ.pensando = false; MZ.chatScroll = true;
    dash.draw('chat');
  }, 550);
}
MZ.preguntar = mzPreguntar;
document.querySelectorAll('#hs-chat-form').forEach((f) => f.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const inp = f.querySelector('#hs-chat-q');
  if (!inp) return;
  mzPreguntar(inp.value);
  inp.value = '';
}));
// el chat ocupa todo el alto visible: se mide el área que hace scroll y la barra superior
// La página puede ir dentro de un marco más alto que la pantalla, así que 100vh no sirve: se mide con un
// IntersectionObserver cuánto del chat se ve de verdad y se ajusta su alto hasta el borde inferior visible.
function mzAltura() {
  document.querySelectorAll('#chat-mercados, #chat-clientes').forEach((c) => {
    if (!c.offsetParent || !window.IntersectionObserver) return;
    const bar = document.querySelector('#barra-superior');
    c.style.top = `${(bar ? bar.offsetHeight : 56) + 8}px`;
    c.style.height = '4000px'; // alto provisional para medir hasta dónde llega la pantalla
    const io = new IntersectionObserver((ents) => {
      io.disconnect();
      const e = ents[0], r = e.boundingClientRect;
      const fondo = e.intersectionRect.height > 0 ? e.intersectionRect.bottom : Math.min(window.innerHeight, r.top + 640);
      c.style.height = `${Math.max(420, Math.round(fondo - Math.max(r.top, 0) - 16))}px`;
    });
    io.observe(c);
  });
}
MZ.altura = mzAltura;
// piezas de interfaz que reutiliza el agente de clientes
MZ.ui = { barras: mzBarras, linea: mzLinea, matriz: mzMatriz, tabla: mzTablaEl };
window.addEventListener('resize', () => requestAnimationFrame(mzAltura));

// Enter envía, Shift+Enter hace salto de línea (como el chat de Claude)
document.querySelectorAll('#hs-chat-q').forEach((inp) => inp.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return;
  ev.preventDefault();
  if (inp.form) inp.form.requestSubmit();
}));
document.querySelectorAll('#hs-chat-limpiar').forEach((b) => b.addEventListener('click', () => { MZ.chat = []; dash.draw('chat'); const q = document.querySelector('#hs-chat-q'); if (q) q.focus(); }));

function mzLinea(el, g, alto) {
  const fv = g.fmt === 'pct' ? mzSigno : mzN0;
  const W = Math.max(260, el.clientWidth), H = alto || 220, m = { t: 10, r: 10 + 7.5 * d3.max(g.series, (s) => `${s.nombre.replace(/\.SN$/, '')} +000,0%`.length), b: 26, l: 40 };
  const meses = [...new Set(g.series.flatMap((s) => s.pts.map((p) => p.mes)))].sort();
  const vals = g.series.flatMap((s) => s.pts.map((p) => p.v));
  const y = d3.scaleLinear().domain(d3.extent(vals)).nice().range([H - m.b, m.t]);
  const svg = d3.select(el).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', `${g.titulo}: ${g.series.map((s) => s.nombre).join(', ')}`);
  const ay = svg.append('g'); ay.call(d3.axisLeft(y).ticks(4).tickSize(0).tickFormat(g.fmt === 'pct' ? mzP0 : null)).select('.domain').remove();
  let w = 0; ay.selectAll('text').each(function () { w = Math.max(w, this.getComputedTextLength()); }); m.l = Math.ceil(w) + 10; ay.attr('transform', `translate(${m.l},0)`);
  const x = d3.scalePoint().domain(meses).range([m.l + 6, W - m.r]);
  if (g.fmt === 'pct' && y.domain()[0] < 0 && y.domain()[1] > 0) svg.insert('line', ':first-child').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '3 3');
  svg.insert('g', ':first-child').attr('class', 'hs-gl').selectAll('line').data(y.ticks(4)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', (d) => y(d)).attr('y2', (d) => y(d));
  const paso = Math.max(1, Math.ceil(meses.length / Math.max(2, Math.floor((W - m.l) / 70))));
  svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(meses.filter((_, i) => i % paso === 0)).tickFormat((d) => `${MZ_MESES[Number(d.slice(5, 7)) - 1]} ${d.slice(2, 4)}`).tickSizeOuter(0));
  const fin = [];
  g.series.forEach((s, i) => {
    const col = dash.colors.at(i % dash.colors.length);
    svg.append('path').datum(s.pts).attr('d', d3.line().x((p) => x(p.mes)).y((p) => y(p.v))).style('fill', 'none').style('stroke', col).style('stroke-width', 2);
    if (s.pts.length) fin.push({ n: s.nombre, y: y(s.pts.at(-1).v), col, v: s.pts.at(-1).v });
  });
  fin.sort((a, b) => a.y - b.y); for (let i = 1; i < fin.length; i++) if (fin[i].y - fin[i - 1].y < 12) fin[i].y = fin[i - 1].y + 12;
  svg.selectAll('text.fin').data(fin).join('text').attr('class', 'fin').attr('x', W - m.r + 6).attr('y', (f) => f.y + 4).style('fill', (f) => f.col).text((f) => `${f.n.replace(/\.SN$/, '')} ${fv(f.v)}`);
  const tip = d3.select(el).append('div').attr('class', 'hs-tip').style('display', 'none');
  const guia = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-axis)').style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
    .on('pointermove', (ev) => {
      const [px] = d3.pointer(ev);
      const mm = meses[d3.minIndex(meses, (q) => Math.abs(x(q) - px))];
      guia.attr('x1', x(mm)).attr('x2', x(mm)).style('display', null);
      tip.node().replaceChildren();
      tip.append('div').attr('class', 'hs-tip-head').text(mzMes(mm));
      g.series.forEach((s, i) => { const p = s.pts.find((z) => z.mes === mm); if (!p) return; const row = tip.append('div').attr('class', 'hs-tip-row'); const a = row.append('span'); a.append('i').attr('class', 'hs-sw').style('background-color', dash.colors.at(i % dash.colors.length)); a.append('span').text(s.nombre); row.append('span').text(fv(p.v)); });
      const box = el.getBoundingClientRect(), sc = box.width / W, left = x(mm) * sc;
      tip.style('display', null); const tw = tip.node().offsetWidth;
      tip.style('top', '8px').style('left', `${left + 14 + tw > box.width ? Math.max(0, left - tw - 14) : left + 14}px`);
    })
    .on('pointerleave', () => { guia.style('display', 'none'); tip.style('display', 'none'); });
}

function mzBarras(el, g) {
  const n = g.barras.length, bh = 22, W = Math.max(260, el.clientWidth), m = { t: 4, r: 64, b: 4, l: 10 };
  const H = m.t + m.b + n * bh;
  const svg = d3.select(el).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', `${g.titulo}: ${g.barras.map((b) => `${b.nombre} ${mzFmtB(g, b.v)}`).join(', ')}`);
  const lab = svg.append('g');
  lab.selectAll('text').data(g.barras).join('text').attr('x', 0).attr('y', (_, i) => m.t + i * bh + bh / 2 + 4).text((b) => b.nombre);
  let w = 0; lab.selectAll('text').each(function () { w = Math.max(w, this.getComputedTextLength()); }); m.l = Math.ceil(w) + 10;
  const lo = Math.min(0, d3.min(g.barras, (b) => b.v)), hi = Math.max(0, d3.max(g.barras, (b) => b.v));
  const x = d3.scaleLinear().domain([lo, hi || 1]).range([m.l, W - m.r]);
  svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-reference)');
  svg.selectAll('rect.b').data(g.barras).join('rect').attr('class', 'b').attr('x', (b) => x(Math.min(0, b.v))).attr('width', (b) => Math.max(1, Math.abs(x(b.v) - x(0))))
    .attr('y', (_, i) => m.t + i * bh + 4).attr('height', bh - 8).attr('rx', 3).style('fill', (b) => (b.v < 0 ? 'var(--cds-chart-status-critical)' : dash.colors[0]));
  svg.selectAll('text.v').data(g.barras).join('text').attr('class', 'v').attr('x', (b) => (b.v < 0 ? x(0) + 4 : x(b.v) + 4)).attr('y', (_, i) => m.t + i * bh + bh / 2 + 4).text((b) => mzFmtB(g, b.v));
}
function mzFmtB(g, v) { return g.fmt === 'pct' ? mzP1(v) : g.fmt === 'int' ? mzN0(v) : mzN2(v); }

function mzMatriz(el, mz) {
  const tb = mzEl('table', 'hs-table hs-corr');
  const hr = tb.createTHead().insertRow();
  hr.appendChild(mzEl('th', null, ''));
  for (const n of mz.nombres) hr.appendChild(mzEl('th', null, n.replace(/\.SN$/, '')));
  const body = tb.createTBody();
  mz.nombres.forEach((n, i) => {
    const tr = body.insertRow();
    const th = mzEl('th', 'hs-l', n.replace(/\.SN$/, '')); th.scope = 'row'; tr.appendChild(th);
    mz.mat[i].forEach((v) => {
      const td = tr.insertCell(); td.textContent = mzN2(v);
      const a = Math.round(Math.abs(v) * 45);
      td.style.backgroundColor = `color-mix(in oklab, ${v >= 0 ? 'var(--hs-brand)' : 'var(--color-bad)'} ${a}%, transparent)`;
    });
  });
  const sc = mzEl('div', 'hs-scroll'); sc.appendChild(tb); el.appendChild(sc);
}

const MZ_IZQ = /Instrumento|Cliente|Cartera|Clase|Tipo|Perfil|Asesor|Moneda/;
function mzTablaEl(t) {
  const sc = mzEl('div', 'hs-scroll');
  const tb = mzEl('table', 'hs-table');
  const hr = tb.createTHead().insertRow();
  t.cols.forEach((c, i) => hr.appendChild(mzEl('th', i === 0 || MZ_IZQ.test(c) ? 'hs-l' : null, c)));
  const body = tb.createTBody();
  for (const r of t.rows) { const tr = body.insertRow(); r.forEach((v, i) => { const td = tr.insertCell(); td.textContent = v; if (i === 0 || MZ_IZQ.test(t.cols[i])) td.className = 'hs-l'; }); }
  sc.appendChild(tb);
  return sc;
}
const MZ_SPARK = '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5l1.9 5 5 1.9-5 1.9-1.9 5-1.9-5-5-1.9 5-1.9z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>';
const mzSvg = (html) => { const s = mzEl('span'); s.innerHTML = html; return s.firstChild; };
const mzCabeza = () => { const h = mzEl('div', 'hs-mz-who'); const av = mzEl('span', 'hs-mz-av hs-ag-mini'); av.appendChild(mzSvg(MZ_SPARK)); h.append(av, mzEl('b', null, 'Harry Mercados')); return h; };

// resultado de un análisis, dentro de la conversación
function mzResultado(msg, pend) {
  const box = mzEl('div', 'hs-ag-res');
  if (msg.grafico) {
    const b = mzEl('div', 'hs-ag-res-b'); b.appendChild(mzEl('h4', null, msg.grafico.titulo));
    const c = mzEl('div', 'hs-msg-chart'); b.appendChild(c); box.appendChild(b);
    pend.push(() => { if (msg.grafico.tipo === 'linea') mzLinea(c, msg.grafico, 220); else mzBarras(c, MZ.recortarGrafico(msg.grafico)); });
  }
  if (msg.matriz) { const b = mzEl('div', 'hs-ag-res-b'); b.appendChild(mzEl('h4', null, 'Matriz de correlación')); box.appendChild(b); pend.push(() => mzMatriz(b, msg.matriz)); }
  if (msg.tabla && msg.tabla.rows.length) { const b = mzEl('div', 'hs-ag-res-b'); b.appendChild(mzEl('h4', null, 'Detalle')); const tw = mzTablaEl(msg.tabla); b.appendChild(tw); box.appendChild(b); MZ.recortarTabla(tw); }
  return box;
}

const MZ_EJEMPLOS = [
  ['Rentabilidad', 'Compara SPYM, QQQM y AGG en 3 años'],
  ['Riesgo', 'Volatilidad de VAPORES, CAP y SQM en 12 meses'],
  ['Diversificación', 'Correlación entre CFISPETF, CFINASDAQ y CFIETFIPSA en 3 años'],
  ['Ranking', 'Ranking de acciones chilenas este año'],
  ['Mercado', '¿Cómo le fue al mercado el último mes?'],
  ['Clientes', 'Resumen de Inversiones Los Andes'],
];

// pantalla inicial del agente: acciones sugeridas
function mzInicio(el) {
  const intro = mzEl('div', 'hs-ag-intro');
  intro.append(mzEl('h3', null, '¿Qué quieres analizar?'), mzEl('p', 'hs-note', 'Analizo precios, rentabilidades, riesgo y correlaciones de instrumentos en USD y CLP, y también tus clientes.'));
  el.appendChild(intro);
  el.appendChild(mzEl('p', 'hs-ag-label', 'Acciones sugeridas'));
  const acc = mzEl('div', 'hs-ag-acciones');
  for (const [k, q] of MZ_EJEMPLOS) {
    const b = mzEl('button', 'hs-ag-accion'); b.type = 'button';
    const ico = mzEl('span', 'hs-ag-accion-ico'); ico.appendChild(mzSvg(MZ_SPARK));
    const tx = mzEl('span', 'hs-ag-accion-t'); tx.append(mzEl('small', null, k), mzEl('span', null, q));
    b.append(ico, tx, mzSvg('<svg class="hs-ico hs-ag-accion-go" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6l6 6-6 6"/></svg>'));
    b.onclick = () => mzPreguntar(q);
    acc.appendChild(b);
  }
  el.appendChild(acc);
  if (MZ.pintarActividad) MZ.pintarActividad(el, 'mercados');
}
function mzAccion(a) {
  if (a.q) mzPreguntar(a.q);
  else if (a.nueva && MZ.nueva) MZ.nueva();
  else if (a.abrir && MZ.abrir) MZ.abrir(a.abrir);
  else if (a.cliente && MZ.verCliente) MZ.verCliente(a.cliente);
  else if (a.vista && MZ.ir) MZ.ir(a.vista);
}

// ---------- conversación con Harry Mercados (panel lateral) ----------
dash.draw('chat', (el) => {
  el.replaceChildren();
  dash.data('guardadas'); dash.data('cli_totales'); dash.data('clientes');
  const pend = [];
  if (!MZ.chat.length && !MZ.pensando) mzInicio(el);
  MZ.chat.forEach((msg) => {
    if (msg.rol === 'yo') { const b = mzEl('div', 'hs-msg is-yo'); b.appendChild(mzEl('p', null, msg.texto)); el.appendChild(b); return; }
    const b = mzEl('div', 'hs-msg is-harry');
    b.appendChild(mzCabeza());
    if (msg.pasos && msg.pasos.length) { const ul = mzEl('ul', 'hs-mz-pasos'); for (const p of msg.pasos) ul.appendChild(mzEl('li', null, p)); b.appendChild(ul); }
    for (const p of msg.texto || []) b.appendChild(mzEl('p', null, p));
    if (msg.visual) b.appendChild(mzResultado(msg, pend));
    if (msg.acciones && msg.acciones.length) {
      const fila = mzEl('div', 'hs-mz-acc');
      for (const a of msg.acciones) { const bt = mzEl('button', 'hs-btn hs-small', a.label); bt.type = 'button'; bt.onclick = () => mzAccion(a); fila.appendChild(bt); }
      b.appendChild(fila);
    }
    if (MZ.pintarAcciones && msg.visual) b.appendChild(MZ.pintarAcciones(msg, { agente: 'mercados', afectados: [] }, b, () => { MZ.chatScroll = false; dash.draw('chat'); }));
    el.appendChild(b);
  });
  if (MZ.pensando) {
    const b = mzEl('div', 'hs-msg is-harry is-pensando');
    b.appendChild(mzCabeza());
    const p = mzEl('p', 'hs-mz-think'); p.append('Analizando datos de mercado', mzEl('span', 'hs-dots')); b.appendChild(p);
    el.appendChild(b);
  }
  if (el.offsetParent) pend.forEach((f) => { try { f(); } catch (e) { console.error('chat', e); } });
  if (MZ.chatScroll) { MZ.chatScroll = false; el.scrollTop = el.scrollHeight; }
});

// ---------- resumen y gráficos de la sección ----------
const mzMes1 = (u) => { if (!u) return null; const i = mzUlt(u); const r = mzMetricas(u, [Math.max(0, i - 1), i]); return r && r.n === 1 ? r : null; };
const MZ_ICO = {
  usd: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.2-3.6-8.5s1.2-6.2 3.6-8.5z"/>',
  clp: '<path d="M4 20h16"/><path d="M5 10h14"/><path d="M12 4l7 4H5z"/><path d="M7 10v7M12 10v7M17 10v7"/>',
  amp: '<path d="M4 20h16"/><path d="M6 16V12"/><path d="M10 16V9"/><path d="M14 16V6"/><path d="M18 16V10"/>',
  best: '<path d="M12 4l2.3 4.8 5.2.7-3.8 3.6.9 5.2L12 15.8l-4.6 2.5.9-5.2-3.8-3.6 5.2-.7z"/>',
};
dash.draw('mz-corte', (el) => {
  const u = mzUniverso().find((x) => x.t === 'SPYM');
  el.textContent = u ? `Datos al cierre de ${mzMes(u.pr.meses.at(-1))}` : 'Cargando precios…';
});
dash.draw('mz-resumen', (el) => {
  el.replaceChildren();
  const univ = mzUniverso();
  const get = (t) => univ.find((u) => u.t === t);
  const m12 = (u) => (u ? mzMetricas(u, mzRango(u.pr, { meses: 12 })) : null);
  const spy = m12(get('SPYM')), ipsa = m12(get('CFIETFIPSA'));
  const spyM = mzMes1(get('SPYM')), ipsaM = mzMes1(get('CFIETFIPSA'));
  const ms = univ.map(mzMes1).filter(Boolean);
  const sube = ms.filter((x) => x.tot > 0).length;
  const mes = spyM ? mzMes(spyM.ultimo.mes).split(' ')[0] : '';
  // el mejor de tus portafolios en 12 meses (Harry y custom con composición)
  const items = MZ.pfItems ? MZ.pfItems().filter((x) => x.pesos && x.pesos.length) : [];
  const ports = items.map((x) => ({ x, r: MZ.pfRend ? MZ.pfRend(x.pesos, x.moneda, 12) : null })).filter((o) => o.r).sort((a, b) => b.r.tot - a.r.tot);
  const best = ports[0];
  const datos = [
    { ico: 'usd', num: spy ? mzSigno(spy.tot) : '—', neg: spy && spy.tot < 0, label: 'S&P 500 · 12 meses', sub: spyM ? `En ${mes}: ${mzSigno(spyM.tot)}` : '', q: 'Compara SPYM, QQQM y AGG en 12 meses' },
    { ico: 'clp', num: ipsa ? mzSigno(ipsa.tot) : '—', neg: ipsa && ipsa.tot < 0, label: 'IPSA · 12 meses', sub: ipsaM ? `En ${mes}: ${mzSigno(ipsaM.tot)}` : '', q: 'Ranking de acciones chilenas en 12 meses' },
    { ico: 'best', num: best ? mzSigno(best.r.tot) : '—', neg: best && best.r.tot < 0, label: 'Tu mejor portafolio', sub: best ? `${best.x.nombre} · 12 meses` : 'Sin portafolios con composición', vista: 'portafolios' },
    { ico: 'amp', num: ms.length ? `${sube} de ${ms.length}` : '—', label: `Al alza en ${mes || 'el mes'}`, sub: 'Instrumentos en USD y CLP', q: '¿Cómo le fue al mercado el último mes?' },
  ];
  for (const d of datos) {
    const b = mzEl('button', 'hs-res-i'); b.type = 'button';
    b.title = d.q ? `Preguntar a Harry Mercados: ${d.q}` : 'Ver portafolios';
    const i = mzEl('span', 'hs-res-ico'); i.setAttribute('aria-hidden', 'true');
    i.appendChild(mzSvg(`<svg viewBox="0 0 24 24" focusable="false">${MZ_ICO[d.ico]}</svg>`));
    const tx = mzEl('span', 'hs-res-t'); tx.append(mzEl('b', d.neg ? 'is-neg' : null, d.num), mzEl('span', null, d.label));
    if (d.sub) tx.appendChild(mzEl('small', 'hs-res-sub', d.sub));
    b.append(i, tx, mzSvg('<svg class="hs-ico hs-res-go" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6l6 6-6 6"/></svg>'));
    b.onclick = () => (d.q ? MZ.abrirMercados(d.q) : MZ.ir && MZ.ir(d.vista));
    el.appendChild(b);
  }
});
const mzCargando = (el, txt) => { el.replaceChildren(mzEl('p', 'hs-note', txt || 'Cargando precios…')); };
dash.draw('mz-graf-ref', (el) => {
  const univ = mzUniverso();
  const series = ['CFIETFIPSA', 'SPYM'].map((tk) => univ.find((u) => u.t === tk)).filter(Boolean).map((u) => {
    const r = mzMetricas(u, mzRango(u.pr, { meses: 12 }));
    return r ? { nombre: u.t, pts: r.pts.map((p) => ({ mes: p.mes, v: p.v / r.pts[0].v - 1 })) } : null;
  }).filter(Boolean);
  if (!series.length) { mzCargando(el); return; }
  el.replaceChildren();
  mzLinea(el, { tipo: 'linea', fmt: 'pct', titulo: 'Índices de referencia, rentabilidad acumulada', series }, 240);
});
// acciones chilenas, ETF locales (Singular, en CLP) y ETF globales (en USD)
MZ.grp = MZ.grp || { mes: 'acc', top: 'acc', port: 'USD' };
const MZ_GRP = { acc: 'acciones chilenas', loc: 'ETF locales', glo: 'ETF globales' };
const mzDeGrupo = (u, g) => (g === 'glo' ? u.m === 'USD' : u.m === 'CLP' && (g === 'loc' ? /^CFI/.test(u.t) : !/^CFI/.test(u.t)));
dash.draw('mz-graf-mes', (el) => {
  const univ = mzUniverso().filter((u) => mzDeGrupo(u, MZ.grp.mes));
  if (!univ.length) { mzCargando(el); return; }
  const r = mzRespMercado('mercado', univ);
  el.replaceChildren();
  if (r.grafico) mzBarras(el, r.grafico); else mzCargando(el, r.texto[0]);
});
dash.draw('mz-graf-top', (el) => {
  const univ = mzUniverso().filter((u) => mzDeGrupo(u, MZ.grp.top));
  if (!univ.length) { mzCargando(el); return; }
  const r = mzRespRanking('ranking 12 meses', univ);
  el.replaceChildren();
  if (r.grafico) mzBarras(el, r.grafico); else mzCargando(el, r.texto[0]);
});

document.querySelectorAll('[data-mz-grp]').forEach((g) => g.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
  MZ.grp[g.dataset.mzGrp] = b.dataset.g;
  g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  dash.draw({ mes: 'mz-graf-mes', top: 'mz-graf-top', port: 'mz-graf-port' }[g.dataset.mzGrp]);
  if (typeof mzPintarAsk === 'function') mzPintarAsk();
})));

// rentabilidad histórica de los portafolios Harry y custom (composición actual, base 100)
dash.draw('mz-graf-port', (el) => {
  const items = MZ.pfItems ? MZ.pfItems().filter((x) => x.pesos && x.pesos.length && x.moneda === MZ.grp.port).slice(0, 6) : [];
  const series = items.map((x) => { const r = MZ.pfRend(x.pesos, x.moneda, 36); return r ? { nombre: x.nombre.replace(/ (USD|CLP)$/, ''), pts: r.pts.map((p) => ({ mes: p.mes, v: p.v / 100 - 1 })) } : null; }).filter(Boolean);
  if (!series.length) { mzCargando(el, items.length ? 'Cargando precios…' : 'Aún no hay portafolios con composición para comparar.'); return; }
  el.replaceChildren();
  mzLinea(el, { tipo: 'linea', fmt: 'pct', titulo: 'Rentabilidad de tus portafolios', series }, 240);
  dash.draw('mz-resumen');
});

// ---------- panel de Harry Mercados: botón flotante, resumen y gráficos ----------
function mzPanel(abrir) {
  const p = document.querySelector('#mz-panel'), fab = document.querySelector('#mz-fab');
  if (!p) return;
  p.hidden = !abrir;
  if (fab) fab.setAttribute('aria-expanded', String(abrir));
  document.querySelectorAll('#mercados').forEach((s) => s.classList.toggle('is-agente', abrir));
  if (abrir) {
    MZ.chatScroll = MZ.chat.length > 0;
    dash.draw('chat');
    requestAnimationFrame(() => { const q = document.querySelector('#hs-chat-q'); if (q) q.focus(); });
  } else if (fab) fab.focus();
  // los gráficos se ajustan al nuevo ancho
  requestAnimationFrame(() => ['mz-graf-ref', 'mz-graf-mes', 'mz-graf-top', 'mz-graf-port'].forEach((d) => dash.draw(d)));
}
MZ.abrirMercados = (q) => { mzPanel(true); if (q) mzPreguntar(q); };
document.querySelectorAll('#mz-fab').forEach((b) => b.addEventListener('click', () => mzPanel(true)));
document.querySelectorAll('#mz-cerrar').forEach((b) => b.addEventListener('click', () => mzPanel(false)));
document.querySelectorAll('[data-mz-q]').forEach((b) => b.addEventListener('click', () => MZ.abrirMercados(b.dataset.mzQ)));
const MZ_Q_GRP = {
  mes: { acc: '¿Cómo le fue al mercado en pesos el último mes?', loc: '¿Cómo le fue al mercado en pesos el último mes?', glo: '¿Cómo le fue al mercado en dólares el último mes?' },
  top: { acc: 'Ranking de acciones chilenas en 12 meses', loc: 'Ranking de ETF en pesos en 12 meses', glo: 'Ranking de ETF en dólares en 12 meses' },
};
const mzPintarAsk = () => document.querySelectorAll('[data-mz-q-grp]').forEach((b) => { b.title = `Harry analiza: ${MZ_Q_GRP[b.dataset.mzQGrp][MZ.grp[b.dataset.mzQGrp]]}`; });
document.querySelectorAll('[data-mz-q-grp]').forEach((b) => b.addEventListener('click', () => MZ.abrirMercados(MZ_Q_GRP[b.dataset.mzQGrp][MZ.grp[b.dataset.mzQGrp]])));
mzPintarAsk();
document.querySelectorAll('#home-harry').forEach((b) => b.addEventListener('click', () => { if (MZ.ir) MZ.ir('mercados'); MZ.abrirMercados(); }));
document.addEventListener('keydown', (e) => {
  const p = document.querySelector('#mz-panel');
  const sec = p && p.closest('.hs-vista');
  if (e.key === 'Escape' && p && !p.hidden && sec && !sec.hidden) mzPanel(false);
});
