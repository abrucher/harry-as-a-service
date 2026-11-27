// ---------- agente de clientes: chat con reglas que encuentra hallazgos y oportunidades en la cartera de clientes (sin IA) ----------
const AG = window.HS;
AG.agChat = AG.agChat || [];
AG.agSel = AG.agSel ?? null;
const AG_TC = 950; // tipo de cambio referencial para sumar dólares y pesos
const AG_PERF = ['Conservador', 'Moderado', 'Balanceado', 'Crecimiento', 'Agresivo'];
const agLoc = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['$', ''] });
const agP1 = agLoc.format('.1%'), agP0 = agLoc.format('.0%'), agN0 = agLoc.format(',.0f'), agD1 = agLoc.format(',.1f');
const agNorm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const agEl = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const agRows = (id) => { const r = dash.data(id); return r.status === 'ok' && Array.isArray(r.data) ? r.data : null; };
const AG_MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const agMes = (m) => { const s = String(m || ''); return s.length >= 7 ? `${AG_MESES[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}` : '—'; };
const agUsd = (v) => (Math.abs(v) >= 1e6 ? `US$ ${agD1(v / 1e6)} M` : `US$ ${agN0(v / 1e3)} mil`);
const agMonto = (v, m) => (m === 'USD' ? `US$ ${agN0(v)}` : `$ ${agN0(v)}`);
const agSigno = (v) => (v == null ? '—' : (v > 0 ? '+' : '') + agP1(v));
const agTabla = (cols, rows) => ({ cols, rows });
const agPerfilDe = (port) => AG_PERF.find((p) => String(port).includes(p)) || null;
const agIdx = (p) => AG_PERF.indexOf(p);
const agHoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const agMesesEntre = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
const agMin = (s) => (/^Harry/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
const agCli = (n) => `${n} ${n === 1 ? 'cliente' : 'clientes'}`;
const agAnios = (n) => `${n} ${n === 1 ? 'año' : 'años'}`;
const agNotaTc = `Para sumar monedas uso un dólar referencial de $ ${agN0(AG_TC)}.`;

// ---------- base: un registro por cliente con todo lo que se puede cruzar ----------
function agBase() {
  const cl = agRows('clientes'), ca = agRows('carteras'), po = agRows('posiciones');
  if (!cl || !ca || !po) return null;
  const hoy = agHoy();
  return cl.map((c) => {
    const id = String(c.cliente_id);
    const ports = ca.filter((r) => String(r.cliente_id) === id);
    let usd = 0, clp = 0, sr = 0, sw = 0;
    const monedas = new Set(), desal = [];
    const pi = agIdx(c.perfil);
    for (const p of ports) {
      const m = Number(p.monto) || 0;
      if (p.moneda === 'CLP') clp += m; else usd += m;
      monedas.add(p.moneda);
      const w = p.moneda === 'CLP' ? m / AG_TC : m;
      const r = Number(p.rent_12m);
      if (isFinite(r)) { sr += r * w; sw += w; }
      const pp = agPerfilDe(p.portafolio);
      if (pp && pi >= 0 && agIdx(pp) !== pi) desal.push({ port: p.portafolio, perfil: pp, dif: agIdx(pp) - pi, w, moneda: p.moneda, monto: m });
    }
    const clases = new Map(), inst = new Map();
    for (const r of po.filter((x) => String(x.cliente_id) === id)) {
      const p = ports.find((x) => x.portafolio === r.portafolio);
      const w = (Number(r.monto) || 0) / (p && p.moneda === 'CLP' ? AG_TC : 1);
      clases.set(r.clase, (clases.get(r.clase) || 0) + w);
      const t = String(r.instrumento).toUpperCase();
      inst.set(t, (inst.get(t) || 0) + w);
    }
    const desde = String(c.cliente_desde || '');
    const antig = desde.length >= 7 ? agMesesEntre(desde, hoy) : null;
    const aniv = desde.length >= 7 ? (Number(desde.slice(5, 7)) - Number(hoy.slice(5, 7)) + 12) % 12 : null;
    return { c, id, ports, usd, clp, eq: usd + clp / AG_TC, monedas, rent: sw ? sr / sw : null, desal, clases, inst, antig, aniv };
  });
}

// hallazgos de un cliente, de mayor a menor prioridad
function agHallazgos(f, base) {
  const h = [];
  const pf = String(f.c.perfil || '').toLowerCase();
  for (const d of f.desal) {
    if (d.dif > 0) h.push({ tipo: 'riesgo', prio: 3, txt: `${d.port} tiene más riesgo que su perfil ${pf}`, acc: 'Revisar idoneidad con el cliente' });
    else h.push({ tipo: 'bajo', prio: 2, txt: `${d.port} es más conservador que su perfil ${pf}`, acc: 'Proponer ajuste a su perfil' });
  }
  if (!f.ports.length) h.push({ tipo: 'sin', prio: 2, txt: 'No tiene portafolios', acc: 'Proponer una estrategia' });
  else if (f.monedas.size === 1) {
    const m = [...f.monedas][0], otra = m === 'USD' ? 'CLP' : 'USD';
    h.push({ tipo: 'moneda', prio: 2, txt: `Solo invierte en ${m}`, acc: `Ofrecer Harry ${f.c.perfil} ${otra}` });
  }
  if (f.aniv != null && f.aniv <= 1 && f.antig + f.aniv >= 12) {
    const n = Math.round((f.antig + f.aniv) / 12);
    h.push({ tipo: 'aniv', prio: 1, txt: `Cumple ${agAnios(n)} como cliente ${f.aniv === 0 ? 'este mes' : 'el próximo mes'}`, acc: 'Agendar revisión anual' });
  }
  const med = d3.median(base, (x) => x.eq);
  if (med && f.eq > 0 && f.eq < med * 0.4) h.push({ tipo: 'crecer', prio: 1, txt: `Su patrimonio (${agUsd(f.eq)}) está bajo el 40% de la mediana (${agUsd(med)})`, acc: 'Explorar nuevos aportes' });
  return h.sort((a, b) => b.prio - a.prio);
}

const AG_TIPOS = [['riesgo', 'Más riesgo que su perfil'], ['bajo', 'Menos riesgo que su perfil'], ['moneda', 'Una sola moneda'], ['sin', 'Sin portafolios'], ['aniv', 'Aniversario cercano'], ['crecer', 'Espacio para crecer']];
const agVer = (f) => ({ label: `Ver ${f.c.nombre}`, cliente: f.id });
const agUnicos = (lista, k) => { const s = new Set(), out = []; for (const x of lista) { if (s.has(x.id)) continue; s.add(x.id); out.push(x); if (out.length >= k) break; } return out; };

// ---------- respuestas ----------
function agOportunidades(base) {
  const items = base.flatMap((f) => agHallazgos(f, base).map((h) => ({ f, ...h }))).sort((a, b) => b.prio - a.prio || b.f.eq - a.f.eq);
  if (!items.length) return { texto: ['No encontré hallazgos: todos los clientes calzan con su perfil y diversifican monedas.'], pasos: ['Entendí: oportunidades en tus clientes', `Revisé ${base.length} clientes`] };
  const con = new Set(items.map((i) => i.f.id)).size;
  const cuenta = AG_TIPOS.map(([t, n]) => ({ n, k: items.filter((i) => i.tipo === t).length })).filter((x) => x.k);
  const top = items[0];
  return {
    texto: [`Encontré ${items.length} hallazgos en ${con} de ${base.length} clientes.`, `Lo más urgente: ${top.f.c.nombre}, porque ${agMin(top.txt)}.`],
    pasos: ['Entendí: oportunidades en tus clientes', `Crucé perfil, portafolios, monedas, antigüedad y patrimonio de ${base.length} clientes`],
    grafico: { tipo: 'barras', titulo: 'Hallazgos por tipo', fmt: 'int', barras: cuenta.map((x) => ({ nombre: x.n, v: x.k })) },
    tabla: agTabla(['Cliente', 'Hallazgo', 'Acción sugerida', 'Patrimonio'], items.map((i) => [i.f.c.nombre, i.txt, i.acc, agUsd(i.f.eq)])),
    acciones: agUnicos(items.map((i) => i.f), 3).map(agVer),
  };
}

function agDesalineados(base) {
  const filas = base.flatMap((f) => f.desal.map((d) => ({ f, d }))).sort((a, b) => b.d.dif - a.d.dif || b.d.w - a.d.w);
  if (!filas.length) return { texto: ['Todos los portafolios calzan con el perfil de riesgo de su cliente.'], pasos: ['Entendí: portafolios fuera de perfil', `Revisé ${base.length} clientes`] };
  const mas = filas.filter((x) => x.d.dif > 0), menos = filas.filter((x) => x.d.dif < 0);
  const wMas = d3.sum(mas, (x) => x.d.w);
  const texto = [`${filas.length} portafolios no calzan con el perfil de su cliente: ${mas.length} con más riesgo y ${menos.length} con menos.`];
  if (mas.length) texto.push(`Los de más riesgo suman ${agUsd(wMas)}: son los primeros a revisar por idoneidad.`);
  return {
    texto,
    pasos: ['Entendí: portafolios fuera de perfil', 'Comparé el perfil de cada cliente con el perfil de cada portafolio'],
    grafico: { tipo: 'barras', titulo: 'Niveles de riesgo sobre (+) o bajo (−) el perfil', fmt: 'int', barras: filas.map((x) => ({ nombre: `${x.f.c.nombre} · ${x.d.moneda}`, v: x.d.dif })) },
    tabla: agTabla(['Cliente', 'Perfil del cliente', 'Portafolio', 'Diferencia', 'Monto'], filas.map((x) => [x.f.c.nombre, x.f.c.perfil, x.d.port, `${x.d.dif > 0 ? '+' : '−'}${Math.abs(x.d.dif)} ${Math.abs(x.d.dif) === 1 ? 'nivel' : 'niveles'}`, agMonto(x.d.monto, x.d.moneda)])),
    acciones: agUnicos(filas.map((x) => x.f), 3).map(agVer),
  };
}

function agMonedas(base) {
  const solo = base.filter((f) => f.monedas.size === 1).sort((a, b) => b.eq - a.eq);
  const usd = solo.filter((f) => f.monedas.has('USD')), clp = solo.filter((f) => f.monedas.has('CLP'));
  const ambas = base.filter((f) => f.monedas.size === 2).length;
  if (!solo.length) return { texto: ['Todos tus clientes ya invierten en dólares y en pesos.'], pasos: ['Entendí: diversificación por moneda', `Revisé ${base.length} clientes`] };
  return {
    texto: [`${solo.length} de ${base.length} clientes invierten en una sola moneda: ${usd.length} solo en USD y ${clp.length} solo en CLP.`, 'Son candidatos para un segundo portafolio en la otra moneda, con el mismo perfil.'],
    pasos: ['Entendí: oportunidades por moneda', `Revisé las monedas de los portafolios de ${base.length} clientes`],
    grafico: { tipo: 'barras', titulo: 'Clientes por monedas', fmt: 'int', barras: [{ nombre: 'USD y CLP', v: ambas }, { nombre: 'Solo USD', v: usd.length }, { nombre: 'Solo CLP', v: clp.length }] },
    tabla: agTabla(['Cliente', 'Perfil', 'Hoy', 'Patrimonio', 'Sugerencia'], solo.map((f) => { const m = [...f.monedas][0]; return [f.c.nombre, f.c.perfil, `Solo ${m}`, agUsd(f.eq), `Harry ${f.c.perfil} ${m === 'USD' ? 'CLP' : 'USD'}`]; })),
    acciones: solo.slice(0, 3).map(agVer),
  };
}

function agConcentracion(base) {
  const orden = base.filter((f) => f.eq > 0).sort((a, b) => b.eq - a.eq);
  const tot = d3.sum(orden, (f) => f.eq);
  if (!tot) return { texto: ['Tus clientes todavía no tienen montos invertidos.'] };
  let acc = 0;
  const filas = orden.map((f) => { acc += f.eq; return { f, p: f.eq / tot, a: acc / tot }; });
  const p3 = filas[Math.min(2, filas.length - 1)].a;
  const n80 = filas.findIndex((x) => x.a >= 0.8) + 1;
  return {
    texto: [`Patrimonio total: ${agUsd(tot)}. ${filas[0].f.c.nombre} pesa ${agP0(filas[0].p)} y tus 3 mayores clientes suman ${agP0(p3)}.`, `${n80} de ${filas.length} clientes explican el 80% del patrimonio. ${agNotaTc}`],
    pasos: ['Entendí: concentración del patrimonio', `Sumé los portafolios de ${filas.length} clientes en dólares equivalentes`],
    grafico: { tipo: 'barras', titulo: 'Participación en el patrimonio', fmt: 'pct', barras: filas.map((x) => ({ nombre: x.f.c.nombre, v: x.p })) },
    tabla: agTabla(['Cliente', 'Perfil', 'Patrimonio', 'Participación', 'Acumulado'], filas.map((x) => [x.f.c.nombre, x.f.c.perfil, agUsd(x.f.eq), agP1(x.p), agP1(x.a)])),
    acciones: filas.slice(0, 2).map((x) => agVer(x.f)),
  };
}

function agRentabilidad(base, peor) {
  const fs = base.filter((f) => f.rent != null).sort((a, b) => (peor ? a.rent - b.rent : b.rent - a.rent));
  if (!fs.length) return { texto: ['No hay rentabilidades de 12 meses en los portafolios.'] };
  const prom = d3.sum(fs, (f) => f.rent * f.eq) / d3.sum(fs, (f) => f.eq);
  const porPerfil = AG_PERF.map((p) => { const g = fs.filter((f) => f.c.perfil === p); return g.length ? { p, r: d3.mean(g, (f) => f.rent) } : null; }).filter(Boolean);
  const hi = fs.slice().sort((a, b) => b.rent - a.rent);
  return {
    texto: [`La rentabilidad de 12 meses ponderada por monto es ${agP1(prom)}. La más alta es la de ${hi[0].c.nombre} (${agP1(hi[0].rent)}) y la más baja la de ${hi.at(-1).c.nombre} (${agP1(hi.at(-1).rent)}).`, `La diferencia la explica sobre todo el perfil: ${porPerfil.map((x) => `${x.p.toLowerCase()} ${agP1(x.r)}`).join(', ')}.`],
    pasos: ['Entendí: rentabilidad por cliente', 'Ponderé la rentabilidad de 12 meses de cada portafolio por su monto'],
    grafico: { tipo: 'barras', titulo: 'Rentabilidad 12 meses por cliente', fmt: 'pct', barras: fs.map((f) => ({ nombre: f.c.nombre, v: f.rent })) },
    tabla: agTabla(['Cliente', 'Perfil', 'Rentabilidad 12 meses', 'Patrimonio'], fs.map((f) => [f.c.nombre, f.c.perfil, agP1(f.rent), agUsd(f.eq)])),
  };
}

function agContactar(base) {
  const lista = base.map((f) => ({ f, h: agHallazgos(f, base) })).filter((x) => x.h.length)
    .map((x) => ({ ...x, score: d3.sum(x.h, (h) => h.prio) + Math.log10(1 + x.f.eq / 1e5) }))
    .sort((a, b) => b.score - a.score).slice(0, 6);
  if (!lista.length) return { texto: ['No veo motivos urgentes para contactar a algún cliente.'], pasos: ['Entendí: a quién contactar'] };
  return {
    texto: [`Te sugiero contactar a ${lista.length} clientes, en este orden. Prioricé riesgos de idoneidad, oportunidades de venta y aniversarios, y desempaté por patrimonio.`],
    pasos: ['Entendí: a quién contactar', `Revisé hallazgos de ${base.length} clientes y los ordené por prioridad`],
    tabla: agTabla(['#', 'Cliente', 'Asesor', 'Motivo', 'Qué hacer'], lista.map((x, i) => [String(i + 1), x.f.c.nombre, x.f.c.asesor || '—', x.h[0].txt, x.h[0].acc])),
    acciones: lista.slice(0, 3).map((x) => agVer(x.f)),
  };
}

function agExposicion(base, titulo) {
  const cl = new Map(), ins = new Map();
  for (const f of base) {
    for (const [k, v] of f.clases) cl.set(k, (cl.get(k) || 0) + v);
    for (const [k, v] of f.inst) ins.set(k, (ins.get(k) || 0) + v);
  }
  const tot = d3.sum([...cl.values()]);
  if (!tot) return { texto: ['No hay posiciones para calcular la exposición.'] };
  const clases = [...cl].map(([k, v]) => ({ k, v, p: v / tot })).sort((a, b) => b.v - a.v);
  const top = [...ins].map(([k, v]) => ({ k, v, p: v / tot })).sort((a, b) => b.v - a.v).slice(0, 10);
  return {
    texto: [`${titulo ? `${titulo}: ` : 'En conjunto, '}${clases.map((c) => `${c.k.toLowerCase()} ${agP0(c.p)}`).join(', ')}.`, `El instrumento con más peso es ${top[0].k} (${agP1(top[0].p)}, ${agUsd(top[0].v)}).`],
    pasos: ['Entendí: exposición por clase de activo', `Sumé las posiciones de ${base.length} ${base.length === 1 ? 'cliente' : 'clientes'} en dólares equivalentes`],
    grafico: { tipo: 'barras', titulo: 'Peso por clase de activo', fmt: 'pct', barras: clases.map((c) => ({ nombre: c.k, v: c.p })) },
    tabla: agTabla(['Instrumento', 'Monto', 'Peso'], top.map((t) => [t.k, agUsd(t.v), agP1(t.p)])),
  };
}

function agInstrumento(base, tk) {
  const po = agRows('posiciones') || [], ca = agRows('carteras') || [];
  const filas = po.filter((r) => String(r.instrumento).toUpperCase() === tk).map((r) => {
    const f = base.find((x) => x.id === String(r.cliente_id));
    const p = ca.find((x) => String(x.cliente_id) === String(r.cliente_id) && x.portafolio === r.portafolio);
    return { f, r, moneda: p ? p.moneda : 'USD' };
  }).filter((x) => x.f).sort((a, b) => Number(b.r.peso) - Number(a.r.peso));
  if (!filas.length) return { texto: [`Ningún cliente tiene ${tk} en sus portafolios.`], pasos: ['Entendí: quién tiene un instrumento', `Instrumento: ${tk}`] };
  const cli = new Set(filas.map((x) => x.f.id)).size;
  const eq = d3.sum(filas, (x) => (Number(x.r.monto) || 0) / (x.moneda === 'CLP' ? AG_TC : 1));
  return {
    texto: [`${cli} ${cli === 1 ? 'cliente tiene' : 'clientes tienen'} ${tk} en ${filas.length} ${filas.length === 1 ? 'portafolio' : 'portafolios'}, por ${agUsd(eq)} en total.`],
    pasos: ['Entendí: quién tiene un instrumento', `Instrumento: ${tk}`, 'Revisé las posiciones de todos los portafolios'],
    grafico: { tipo: 'barras', titulo: `Peso de ${tk} en cada portafolio`, fmt: 'pct', barras: filas.map((x) => ({ nombre: `${x.f.c.nombre} · ${x.moneda}`, v: Number(x.r.peso) })) },
    tabla: agTabla(['Cliente', 'Portafolio', 'Peso', 'Monto'], filas.map((x) => [x.f.c.nombre, x.r.portafolio, agP1(Number(x.r.peso)), agMonto(Number(x.r.monto), x.moneda)])),
    acciones: agUnicos(filas.map((x) => x.f), 3).map(agVer),
  };
}

function agAgrupar(base, clave) {
  return [...new Set(base.map((f) => clave(f) || '—'))].map((g) => {
    const fs = base.filter((f) => (clave(f) || '—') === g);
    const eq = d3.sum(fs, (f) => f.eq), con = fs.filter((f) => f.rent != null);
    const rent = con.length ? d3.sum(con, (f) => f.rent * f.eq) / d3.sum(con, (f) => f.eq) : null;
    const hall = d3.sum(fs, (f) => agHallazgos(f, base).length);
    return { g, fs, eq, rent, hall };
  }).sort((a, b) => b.eq - a.eq);
}

function agAsesores(base, n) {
  const gs = agAgrupar(base, (f) => f.c.asesor);
  const uno = gs.find((x) => agNorm(x.g).split(' ').some((w) => w.length >= 4 && new RegExp(`\\b${w}\\b`).test(n)));
  if (uno) {
    const fs = uno.fs.slice().sort((a, b) => b.eq - a.eq);
    return {
      texto: [`${uno.g} atiende a ${agCli(fs.length)} con ${agUsd(uno.eq)} de patrimonio y ${uno.hall} hallazgos pendientes.`],
      pasos: ['Entendí: cartera de un asesor', `Asesor: ${uno.g}`],
      grafico: { tipo: 'barras', titulo: 'Patrimonio por cliente (US$)', fmt: 'int', barras: fs.map((f) => ({ nombre: f.c.nombre, v: Math.round(f.eq) })) },
      tabla: agTabla(['Cliente', 'Perfil', 'Patrimonio', 'Rentabilidad 12 meses', 'Hallazgos'], fs.map((f) => [f.c.nombre, f.c.perfil, agUsd(f.eq), f.rent == null ? '—' : agP1(f.rent), String(agHallazgos(f, base).length)])),
      acciones: fs.slice(0, 2).map(agVer),
    };
  }
  return {
    texto: [gs.map((x) => `${x.g}: ${agCli(x.fs.length)}, ${agUsd(x.eq)}, ${x.hall} hallazgos`).join('. ') + '.'],
    pasos: ['Entendí: comparación de asesores', `Agrupé ${base.length} clientes por asesor`],
    grafico: { tipo: 'barras', titulo: 'Patrimonio por asesor (US$)', fmt: 'int', barras: gs.map((x) => ({ nombre: x.g, v: Math.round(x.eq) })) },
    tabla: agTabla(['Asesor', 'Clientes', 'Patrimonio', 'Rentabilidad 12 meses', 'Hallazgos'], gs.map((x) => [x.g, String(x.fs.length), agUsd(x.eq), x.rent == null ? '—' : agP1(x.rent), String(x.hall)])),
  };
}

function agSegmentos(base, porPerfil) {
  const clave = porPerfil ? (f) => f.c.perfil : (f) => f.c.tipo;
  let gs = agAgrupar(base, clave);
  if (porPerfil) gs = gs.sort((a, b) => agIdx(a.g) - agIdx(b.g));
  const mayor = gs.slice().sort((a, b) => b.eq - a.eq)[0];
  return {
    texto: [`${porPerfil ? 'Por perfil' : 'Por tipo de cliente'}, el grupo con más patrimonio es ${mayor.g.toLowerCase()}: ${agCli(mayor.fs.length)} y ${agUsd(mayor.eq)}.`],
    pasos: [`Entendí: clientes por ${porPerfil ? 'perfil de riesgo' : 'tipo'}`, `Agrupé ${base.length} clientes`],
    grafico: { tipo: 'barras', titulo: 'Patrimonio por grupo (US$)', fmt: 'int', barras: gs.map((x) => ({ nombre: x.g, v: Math.round(x.eq) })) },
    tabla: agTabla([porPerfil ? 'Perfil' : 'Tipo', 'Clientes', 'Patrimonio', 'Rentabilidad 12 meses', 'Hallazgos'], gs.map((x) => [x.g, String(x.fs.length), agUsd(x.eq), x.rent == null ? '—' : agP1(x.rent), String(x.hall)])),
  };
}

function agRanking(base) {
  const fs = base.slice().sort((a, b) => b.eq - a.eq);
  const tot = d3.sum(fs, (f) => f.eq);
  return {
    texto: [`Tus ${fs.length} clientes suman ${agUsd(tot)}. El mayor es ${fs[0].c.nombre} con ${agUsd(fs[0].eq)}.`, agNotaTc],
    pasos: ['Entendí: ranking de clientes por patrimonio', `Sumé los portafolios de ${fs.length} clientes`],
    grafico: { tipo: 'barras', titulo: 'Patrimonio por cliente (US$)', fmt: 'int', barras: fs.map((f) => ({ nombre: f.c.nombre, v: Math.round(f.eq) })) },
    tabla: agTabla(['Cliente', 'Perfil', 'En USD', 'En CLP', 'Total'], fs.map((f) => [f.c.nombre, f.c.perfil, f.usd ? agMonto(f.usd, 'USD') : '—', f.clp ? agMonto(f.clp, 'CLP') : '—', agUsd(f.eq)])),
    acciones: fs.slice(0, 2).map(agVer),
  };
}

function agAntiguedad(base) {
  const fs = base.filter((f) => f.antig != null).sort((a, b) => a.antig - b.antig);
  const prox = fs.filter((f) => f.aniv <= 2 && f.antig + f.aniv >= 12).sort((a, b) => a.aniv - b.aniv);
  const txt = (m) => `${Math.floor(m / 12) ? agAnios(Math.floor(m / 12)) : ''}${Math.floor(m / 12) && m % 12 ? ' y ' : ''}${m % 12 ? `${m % 12} ${m % 12 === 1 ? 'mes' : 'meses'}` : ''}` || 'menos de un mes';
  return {
    texto: [`El cliente más nuevo es ${fs[0].c.nombre} (${txt(fs[0].antig)}) y el más antiguo ${fs.at(-1).c.nombre} (${txt(fs.at(-1).antig)}). En promedio llevan ${agD1(d3.mean(fs, (f) => f.antig) / 12)} años.`, prox.length ? `Aniversarios en los próximos meses: ${prox.map((f) => `${f.c.nombre} (${f.aniv === 0 ? 'este mes' : AG_MESES[(Number(agHoy().slice(5, 7)) - 1 + f.aniv) % 12]})`).join(', ')}.` : 'No hay aniversarios en los próximos dos meses.'],
    pasos: ['Entendí: antigüedad de los clientes', `Revisé la fecha de inicio de ${fs.length} clientes`],
    grafico: { tipo: 'barras', titulo: 'Años como cliente', fmt: 'num', barras: fs.map((f) => ({ nombre: f.c.nombre, v: f.antig / 12 })) },
    tabla: agTabla(['Cliente', 'Cliente desde', 'Antigüedad', 'Próximo aniversario'], fs.map((f) => [f.c.nombre, agMes(f.c.cliente_desde), txt(f.antig), f.aniv === 0 ? 'Este mes' : `En ${f.aniv} ${f.aniv === 1 ? 'mes' : 'meses'}`])),
    acciones: prox.slice(0, 2).map(agVer),
  };
}

function agPotencial(base) {
  const med = d3.median(base, (f) => f.eq);
  const fs = base.filter((f) => f.eq < med).sort((a, b) => agIdx(b.c.perfil) - agIdx(a.c.perfil) || a.eq - b.eq);
  return {
    texto: [`${fs.length} clientes están bajo la mediana de patrimonio (${agUsd(med)}). Los de perfil más alto suelen estar más dispuestos a aumentar sus aportes.`],
    pasos: ['Entendí: clientes con espacio para crecer', `Comparé el patrimonio de ${base.length} clientes con la mediana`],
    grafico: { tipo: 'barras', titulo: 'Patrimonio (US$)', fmt: 'int', barras: fs.map((f) => ({ nombre: f.c.nombre, v: Math.round(f.eq) })) },
    tabla: agTabla(['Cliente', 'Perfil', 'Patrimonio', 'Monedas', 'Cliente desde'], fs.map((f) => [f.c.nombre, f.c.perfil, agUsd(f.eq), [...f.monedas].join(' y ') || '—', agMes(f.c.cliente_desde)])),
    acciones: fs.slice(0, 3).map(agVer),
  };
}

function agCliente(f, base) {
  const c = f.c, h = agHallazgos(f, base);
  const texto = [`${c.nombre}: ${String(c.tipo || 'cliente').toLowerCase()}, perfil ${String(c.perfil || '—').toLowerCase()}${c.asesor ? `, asesor ${c.asesor}` : ''}, cliente desde ${agMes(c.cliente_desde)}.`,
    `Patrimonio con Holdo: ${[f.usd ? agMonto(f.usd, 'USD') : null, f.clp ? agMonto(f.clp, 'CLP') : null].filter(Boolean).join(' y ') || 'sin portafolios'}${f.eq ? ` (≈ ${agUsd(f.eq)})` : ''}${f.rent != null ? `, con ${agP1(f.rent)} de rentabilidad en 12 meses` : ''}.`];
  texto.push(h.length ? `Hallazgos: ${h.map((x) => `${agMin(x.txt)} → ${x.acc.toLowerCase()}`).join('; ')}.` : 'Sin hallazgos: su cartera calza con su perfil.');
  const cl = [...f.clases].map(([k, v]) => ({ k, p: v / (d3.sum([...f.clases.values()]) || 1) })).sort((a, b) => b.p - a.p);
  return {
    texto,
    pasos: ['Entendí: análisis de un cliente', `Cliente: ${c.nombre}`, 'Revisé perfil, portafolios, posiciones y hallazgos'],
    grafico: cl.length ? { tipo: 'barras', titulo: 'Exposición por clase de activo', fmt: 'pct', barras: cl.map((x) => ({ nombre: x.k, v: x.p })) } : null,
    tabla: agTabla(['Portafolio', 'Moneda', 'Monto', 'Rentabilidad 12 meses', 'Calce con su perfil'], f.ports.map((p) => { const pp = agPerfilDe(p.portafolio), d = pp ? agIdx(pp) - agIdx(c.perfil) : 0; return [p.portafolio, p.moneda, agMonto(Number(p.monto), p.moneda), agP1(Number(p.rent_12m)), d === 0 ? 'Calza' : `${d > 0 ? '+' : '−'}${Math.abs(d)} ${Math.abs(d) === 1 ? 'nivel' : 'niveles'} de riesgo`]; })),
    acciones: [{ label: 'Abrir ficha', cliente: f.id }, { label: 'Exposición de su cartera', q: `Exposición de ${c.nombre}` }],
  };
}

function agComparar(fs, base) {
  const fila = (lbl, fn) => [lbl, ...fs.map(fn)];
  return {
    texto: [`Comparé a ${fs.map((f) => f.c.nombre).join(' y ')}. ${fs.slice().sort((a, b) => b.eq - a.eq)[0].c.nombre} tiene más patrimonio${fs.every((f) => f.rent != null) ? ` y ${fs.slice().sort((a, b) => b.rent - a.rent)[0].c.nombre} la mejor rentabilidad` : ''}.`],
    pasos: ['Entendí: comparación de clientes', `Clientes: ${fs.map((f) => f.c.nombre).join(', ')}`],
    grafico: { tipo: 'barras', titulo: 'Patrimonio (US$)', fmt: 'int', barras: fs.map((f) => ({ nombre: f.c.nombre, v: Math.round(f.eq) })) },
    tabla: agTabla(['Dato', ...fs.map((f) => f.c.nombre)], [
      fila('Tipo', (f) => f.c.tipo || '—'), fila('Perfil', (f) => f.c.perfil || '—'), fila('Asesor', (f) => f.c.asesor || '—'),
      fila('Cliente desde', (f) => agMes(f.c.cliente_desde)), fila('Patrimonio', (f) => agUsd(f.eq)), fila('Monedas', (f) => [...f.monedas].join(' y ') || '—'),
      fila('Portafolios', (f) => String(f.ports.length)), fila('Rentabilidad 12 meses', (f) => (f.rent == null ? '—' : agP1(f.rent))), fila('Hallazgos', (f) => String(agHallazgos(f, base).length)),
    ]),
    acciones: fs.map(agVer),
  };
}

// ---------- reconocimiento ----------
const AG_GENERICAS = new Set(['inversiones', 'familia', 'fundacion', 'agricola', 'ltda', 'spa', 'cliente', 'clientes']);
function agClientesEn(q, base) {
  const n = agNorm(q);
  return base.filter((f) => {
    const nom = agNorm(f.c.nombre).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (n.includes(nom)) return true;
    const pal = nom.split(' ').filter((w) => w.length >= 4 && !AG_GENERICAS.has(w));
    return pal.length && pal.some((w) => new RegExp(`\\b${w}\\b`).test(n));
  });
}
function agTickerEn(q, base) {
  const ins = new Map();
  for (const f of base) for (const t of f.inst.keys()) { ins.set(t, t); ins.set(t.replace(/\.SN$/, ''), t); }
  const toks = agNorm(q).toUpperCase().split(/[^A-Z0-9.-]+/).map((s) => s.replace(/^[.-]+|[.-]+$/g, '')).filter((s) => s.length >= 2);
  for (const tk of toks) if (ins.has(tk)) return ins.get(tk);
  return null;
}
const AG_AYUDA = 'Puedo encontrar oportunidades en tus clientes: portafolios fuera de perfil, clientes en una sola moneda, concentración del patrimonio, rentabilidad, a quién contactar, exposición por clase, quién tiene un instrumento, y comparar clientes, asesores o segmentos. También respondo sobre el mercado.';
const AG_ACC_AYUDA = [{ label: 'Oportunidades', q: '¿Qué oportunidades ves en mis clientes?' }, { label: 'A quién contactar', q: '¿A quién debería contactar este mes?' }, { label: 'Fuera de perfil', q: 'Clientes con portafolios fuera de su perfil' }, { label: 'Compara asesores', q: 'Compara a los asesores' }];

function agResponder(q) {
  const n = agNorm(q);
  const base = agBase();
  if (!base) return { texto: ['Tus clientes todavía están cargando. Vuelve a preguntar en unos segundos.'] };
  if (!base.length) return { texto: ['Aún no hay clientes.'] };
  const quiere = (re) => re.test(n);
  if (/^(gracias|muchas gracias|perfecto|genial|excelente|ok|listo)\b/.test(n)) return { texto: ['¡De nada! ¿Revisamos algo más?'], pasos: ['Entendí: agradecimiento'] };
  if (quiere(/^(hola|ayuda|que puedes|que sabes)|en que me (puedes )?ayudar/)) return { texto: [AG_AYUDA], acciones: AG_ACC_AYUDA, pasos: ['Entendí: qué puedo hacer'] };

  const fs = agClientesEn(q, base);
  if (fs.length >= 2) return agComparar(fs.slice(0, 4), base);
  if (fs.length === 1) {
    if (quiere(/exposicion|clase|activos|en que (esta )?invert/)) { const r = agExposicion([fs[0]], `${fs[0].c.nombre} tiene`); r.pasos = ['Entendí: exposición de un cliente', `Cliente: ${fs[0].c.nombre}`]; r.acciones = [agVer(fs[0])]; return r; }
    return agCliente(fs[0], base);
  }
  const tk = agTickerEn(q, base);
  if (tk && !quiere(/^compara|volatil|correlac|precio|caida/)) return agInstrumento(base, tk);

  if (quiere(/desalin|idoneidad|no calza|no coincid|fuera de (su )?perfil|mas riesgo|menos riesgo|coheren|adecuad|perfil vs|calce/)) return agDesalineados(base);
  if (quiere(/contactar|llamar|llamo|contacto|agenda|seguimiento|a quien|aniversario/)) return quiere(/aniversario/) ? agAntiguedad(base) : agContactar(base);
  if (quiere(/oportunidad|hallazgo|insight|valor|que (encuentras|ves|detectas)|que deberia|prioridad|recomienda|que hago|alerta|riesgos?\b|resumen|analiza|revisa/)) return agOportunidades(base);
  if (quiere(/una sola moneda|moneda|dolar|pesos|venta cruzada|cross/)) return agMonedas(base);
  if (quiere(/concentr|dependencia|pareto|80%|cuanto pesa/)) return agConcentracion(base);
  if (quiere(/rentab|rinde|rindio|desempeno|performance|retorno/)) return agRentabilidad(base, quiere(/peor|menos|baja/));
  if (quiere(/exposicion|clase de activo|clases|renta variable|renta fija|commodit|en que (estan|esta)/)) return agExposicion(base);
  if (quiere(/asesor|ejecutiv/) || base.some((f) => f.c.asesor && agNorm(f.c.asesor).split(' ').some((w) => w.length >= 4 && new RegExp(`\\b${w}\\b`).test(n)))) return agAsesores(base, n);
  if (quiere(/por perfil|perfiles|perfil de riesgo/)) return agSegmentos(base, true);
  if (quiere(/segment|por tipo|empresas|personas|family|fundacion/)) return agSegmentos(base, false);
  if (quiere(/antig|nuevo|reciente|cliente desde|desde cuando/)) return agAntiguedad(base);
  if (quiere(/crecer|aporte|potencial|upsell|chico|pequen|menor patrimonio/)) return agPotencial(base);
  if (quiere(/ranking|mayor|grande|patrimonio|aum|monto|top|principal|cuanto|cuantos|total/)) return agRanking(base);

  // lo que no es de clientes lo responde el analista de mercado
  if (AG.responder) {
    let r = null; try { r = AG.responder(q); } catch { r = null; }
    if (r && !(r.pasos && /^No reconoc/.test(r.pasos[0]))) return r;
  }
  return { texto: ['No reconocí la pregunta.', AG_AYUDA], acciones: AG_ACC_AYUDA, pasos: ['No reconocí el tema de la pregunta'] };
}
AG.agResponder = agResponder;

// ---------- interfaz ----------
function agPreguntar(q) {
  const t = String(q || '').trim().slice(0, 300);
  if (!t || AG.agPensando) return;
  AG.agChat.push({ rol: 'yo', texto: t });
  AG.agPensando = true; AG.agScroll = true;
  dash.draw('ag-chat');
  setTimeout(() => {
    let r;
    try { r = agResponder(t); } catch (e) { r = { texto: ['No pude calcular esa respuesta. Prueba con otra forma de preguntar.'] }; }
    const visual = !!(r.grafico || r.matriz || (r.tabla && r.tabla.rows.length));
    const piezas = [r.grafico ? 'gráfico' : null, r.matriz ? 'matriz' : null, r.tabla && r.tabla.rows.length ? 'tabla' : null].filter(Boolean);
    const pasos = (r.pasos || []).concat(piezas.length ? [`Armé ${piezas.join(', ')} en el lienzo`] : []);
    AG.agChat.push({ rol: 'harry', pregunta: t, visual, ...r, pasos });
    if (visual) AG.agSel = AG.agChat.length - 1;
    AG.agPensando = false; AG.agScroll = true;
    dash.draw('ag-chat'); dash.draw('ag-lienzo');
  }, 550);
}
AG.agPreguntar = agPreguntar;

document.querySelectorAll('#ag-chat-form').forEach((f) => f.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const inp = f.querySelector('#ag-chat-q');
  if (!inp) return;
  agPreguntar(inp.value);
  inp.value = '';
}));
document.querySelectorAll('#ag-chat-q').forEach((inp) => inp.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return;
  ev.preventDefault();
  if (inp.form) inp.form.requestSubmit();
}));
document.querySelectorAll('#ag-chat-limpiar').forEach((b) => b.addEventListener('click', () => { AG.agChat = []; AG.agSel = null; dash.draw('ag-chat'); dash.draw('ag-lienzo'); }));

// tabla: textos a la izquierda, números a la derecha
function agTablaEl(t) {
  const sc = agEl('div', 'hs-scroll'), tb = agEl('table', 'hs-table');
  const num = (v) => /^[+−-]?(US\$ |\$ )?[\d.,]+( ?%| M| mil)?$/.test(String(v));
  const izq = t.cols.map((_, i) => i === 0 || !t.rows.every((r) => num(r[i]) || r[i] === '—'));
  const hr = tb.createTHead().insertRow();
  t.cols.forEach((c, i) => hr.appendChild(agEl('th', izq[i] ? 'hs-l' : null, c)));
  const body = tb.createTBody();
  for (const r of t.rows) { const tr = body.insertRow(); r.forEach((v, i) => { const td = tr.insertCell(); td.textContent = v; if (izq[i]) td.className = 'hs-l'; }); }
  sc.appendChild(tb);
  return sc;
}
const agCabeza = () => { const h = agEl('div', 'hs-mz-who'); h.append(agEl('span', 'hs-mz-av', 'H'), agEl('b', null, 'Harry')); return h; };
function agAccion(a) {
  if (a.q) agPreguntar(a.q);
  else if (a.cliente && AG.verCliente) AG.verCliente(a.cliente);
  else if (a.nueva && AG.nueva) AG.nueva();
  else if (a.abrir && AG.abrir) AG.abrir(a.abrir);
  else if (a.vista && AG.ir) AG.ir(a.vista);
}

dash.draw('ag-chat', (el) => {
  el.replaceChildren();
  dash.data('clientes'); dash.data('carteras'); dash.data('posiciones');
  const intro = agEl('div', 'hs-msg is-harry');
  intro.append(agCabeza(), agEl('p', null, '¿Qué quieres saber de tus clientes? Puedo buscar oportunidades, riesgos y a quién contactar.'));
  el.appendChild(intro);
  AG.agChat.forEach((msg, i) => {
    if (msg.rol === 'yo') { const b = agEl('div', 'hs-msg is-yo'); b.appendChild(agEl('p', null, msg.texto)); el.appendChild(b); return; }
    const b = agEl('div', 'hs-msg is-harry' + (i === AG.agSel ? ' is-sel' : ''));
    b.appendChild(agCabeza());
    if (msg.pasos && msg.pasos.length) { const ul = agEl('ul', 'hs-mz-pasos'); for (const p of msg.pasos) ul.appendChild(agEl('li', null, p)); b.appendChild(ul); }
    for (const p of msg.texto || []) b.appendChild(agEl('p', null, p));
    if (msg.acciones && msg.acciones.length) {
      const fila = agEl('div', 'hs-mz-acc');
      for (const a of msg.acciones) { const bt = agEl('button', 'hs-btn hs-small', a.label); bt.type = 'button'; bt.onclick = () => agAccion(a); fila.appendChild(bt); }
      b.appendChild(fila);
    }
    if (msg.visual) {
      const v = agEl('button', 'hs-link hs-mz-ver', i === AG.agSel ? 'En el lienzo' : 'Ver en el lienzo →'); v.type = 'button';
      v.disabled = i === AG.agSel;
      v.onclick = () => { AG.agSel = i; dash.draw('ag-chat'); dash.draw('ag-lienzo'); };
      b.appendChild(v);
    }
    el.appendChild(b);
  });
  if (AG.agPensando) {
    const b = agEl('div', 'hs-msg is-harry is-pensando');
    b.appendChild(agCabeza());
    const p = agEl('p', 'hs-mz-think'); p.append('Analizando clientes', agEl('span', 'hs-dots')); b.appendChild(p);
    el.appendChild(b);
  }
  if (AG.agScroll) { AG.agScroll = false; el.scrollTop = el.scrollHeight; }
});

const AG_EJEMPLOS = ['¿Qué oportunidades ves en mis clientes?', '¿A quién debería contactar este mes?', 'Rentabilidad por cliente', 'Exposición por clase de activo', 'Compara a los asesores', '¿Quién tiene SPYM?'];

dash.draw('ag-lienzo', (el) => {
  el.replaceChildren();
  const m = AG.agSel != null ? AG.agChat[AG.agSel] : null;
  if (!m) {
    const base = agBase();
    const v = agEl('div', 'hs-card hs-mz-empty hs-ag-hall');
    v.append(agEl('h2', null, 'Lo que Harry ve en tus clientes'));
    if (!base) { v.appendChild(agEl('p', 'hs-note', 'Cargando…')); el.appendChild(v); return; }
    const all = base.flatMap((f) => agHallazgos(f, base).map((h) => ({ f, ...h })));
    const cnt = (t) => new Set(all.filter((x) => x.tipo === t).map((x) => x.f.id)).size;
    const orden = base.slice().sort((a, b) => b.eq - a.eq), tot = d3.sum(base, (f) => f.eq);
    const prox = base.filter((f) => f.aniv != null && f.aniv <= 1 && f.antig + f.aniv >= 12).length;
    const fuera = new Set(all.filter((x) => x.tipo === 'riesgo' || x.tipo === 'bajo').map((x) => x.f.id)).size;
    const cards = [
      [String(fuera), `${fuera === 1 ? 'cliente tiene' : 'clientes tienen'} portafolios fuera de su perfil`, 'Clientes con portafolios fuera de su perfil'],
      [String(cnt('moneda')), `${cnt('moneda') === 1 ? 'cliente invierte' : 'clientes invierten'} en una sola moneda`, 'Clientes que invierten en una sola moneda'],
      [tot ? agP0(orden[0].eq / tot) : '—', `del patrimonio está en ${orden[0] ? orden[0].c.nombre : '—'}`, '¿Qué tan concentrado está el patrimonio?'],
      [String(prox), `${prox === 1 ? 'cliente cumple' : 'clientes cumplen'} aniversario este mes o el próximo`, '¿A quién debería contactar este mes?'],
    ];
    const g = agEl('div', 'hs-mz-ej hs-ag-cards');
    for (const [num, txt, q] of cards) {
      const b = agEl('button', 'hs-mz-ej-i'); b.type = 'button';
      b.append(agEl('span', 'hs-ag-n', num), agEl('span', null, txt));
      b.onclick = () => agPreguntar(q);
      g.appendChild(b);
    }
    v.appendChild(g);
    const ch = agEl('div', 'hs-mz-prev-l');
    for (const q of AG_EJEMPLOS) { const b = agEl('button', 'hs-chip', q); b.type = 'button'; b.onclick = () => agPreguntar(q); ch.appendChild(b); }
    v.appendChild(ch);
    el.appendChild(v);
    return;
  }
  const card = agEl('article', 'hs-card hs-mz-res');
  const head = agEl('div', 'hs-mz-res-head');
  const volver = agEl('button', 'hs-link', '← Hallazgos'); volver.type = 'button';
  volver.style.alignSelf = 'flex-start';
  volver.onclick = () => { AG.agSel = null; dash.draw('ag-chat'); dash.draw('ag-lienzo'); };
  head.append(volver, agEl('h2', null, m.pregunta || ''));
  card.appendChild(head);
  for (const p of m.texto || []) card.appendChild(agEl('p', 'hs-mz-txt', p));
  const U = AG.ui || {};
  if (m.grafico && U.barras) {
    const g = agEl('div', 'hs-mz-graf');
    g.appendChild(agEl('h3', null, m.grafico.titulo));
    const box = agEl('div', 'hs-msg-chart');
    g.appendChild(box); card.appendChild(g);
    if (m.grafico.tipo === 'linea' && U.linea) U.linea(box, m.grafico, 280); else U.barras(box, m.grafico);
  }
  if (m.matriz && U.matriz) { const g = agEl('div', 'hs-mz-graf'); g.appendChild(agEl('h3', null, 'Matriz de correlación')); card.appendChild(g); U.matriz(g, m.matriz); }
  if (m.tabla && m.tabla.rows.length) { const g = agEl('div', 'hs-mz-graf'); g.appendChild(agEl('h3', null, 'Detalle')); g.appendChild(agTablaEl(m.tabla)); card.appendChild(g); }
  if (m.acciones && m.acciones.length) {
    const fila = agEl('div', 'hs-mz-acc');
    for (const a of m.acciones) { const bt = agEl('button', 'hs-btn hs-small', a.label); bt.type = 'button'; bt.onclick = () => agAccion(a); fila.appendChild(bt); }
    card.appendChild(fila);
  }
  el.appendChild(card);
});
