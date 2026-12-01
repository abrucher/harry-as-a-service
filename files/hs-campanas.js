// ---------- campañas: comunicación con la base de clientes ----------
// Lista de campañas hechas, detalle con métricas y destinatarios, flujo para crear una nueva desde un
// segmento sugerido o desde una audiencia que arma Harry Campañas conversando. Nada sale de la maqueta.
const CP = window.HS;
const cpEl = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const cpAll = (sel) => document.querySelectorAll(sel);
const cpSvg = (html) => { const s = cpEl('span'); s.innerHTML = html; return s.firstChild; };
const cpLoc = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3] });
const cpP0 = cpLoc.format('.0%'), cpP1 = cpLoc.format('.1%'), cpN0 = cpLoc.format(',.0f'), cpD1 = cpLoc.format(',.1f');
const cpUsd = (v) => (Math.abs(v) >= 1e6 ? `US$ ${cpD1(v / 1e6)} M` : `US$ ${cpN0(v / 1e3)} mil`);
const cpNorm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const cpFecha = (iso, larga) => { const d = new Date(iso); return isNaN(d) ? '—' : d.toLocaleDateString('es-CL', larga ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' }); };
const CP_SPARK = '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5l1.9 5 5 1.9-5 1.9-1.9 5-1.9-5-5-1.9 5-1.9z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>';
const CP_CHEV = '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6l6 6-6 6"/></svg>';
const CP_CANAL = {
  Correo: '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/></svg>',
  WhatsApp: '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4.5 19.5l1.2-3.6A8 8 0 1 1 8.3 18.4z"/></svg>',
  Llamada: '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.5 4h3l1.5 4-2 1.2a10 10 0 0 0 5.8 5.8L16 13l4 1.5v3a2 2 0 0 1-2 2A14.5 14.5 0 0 1 4.5 6a2 2 0 0 1 2-2z"/></svg>',
};
const CP_ICO = {
  camp: '<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
  cli: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4"/><path d="M18 14.8c2 .7 3.2 2.4 3.5 5.2"/>',
  abre: '<path d="M3.5 12s3-6 8.5-6 8.5 6 8.5 6-3 6-8.5 6-8.5-6-8.5-6z"/><circle cx="12" cy="12" r="2.5"/>',
  reu: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
};

// ---------- datos ----------
const cpBase = () => (CP.agBase ? CP.agBase() : null);
const cpAlertas = (f, base) => (CP.agHallazgos ? CP.agHallazgos(f, base).filter((h) => h.prio >= 2) : []);
// número pseudoaleatorio estable a partir de un texto (métricas de las campañas de ejemplo)
const cpHash = (s) => { let h = 7; for (const c of String(s)) h = (Math.imul(31, h) + c.charCodeAt(0)) | 0; const x = Math.sin(h) * 10000; return x - Math.floor(x); };

// segmentos sugeridos: cada uno devuelve los clientes (filas de agBase) de la audiencia
const CP_SEGMENTOS = [
  { id: 'peor-rent', titulo: 'Peor rentabilidad', desc: 'Los 15 clientes con menor rentabilidad en 12 meses.', ico: '<path d="M4 8l5 5 4-3 7 8"/><path d="M15 18h5v-5"/>',
    filtrar: (b) => b.filter((f) => f.rent != null).sort((a, c) => a.rent - c.rent).slice(0, 15),
    asunto: 'Conversemos sobre tu portafolio', cuerpo: 'Hola {nombre}:\n\nEste año los mercados han sido exigentes y queremos revisar contigo cómo va tu portafolio y si sigue alineado con tus objetivos.\n\n¿Agendamos 20 minutos esta semana?\n\nUn saludo,\n{asesor}' },
  { id: 'mayor-aum', titulo: 'Mayor AUM', desc: 'Los 20 clientes con mayor patrimonio administrado.', ico: '<path d="M4 20h16"/><path d="M6 16V10"/><path d="M10 16V6"/><path d="M14 16v-4"/><path d="M18 16V8"/>',
    filtrar: (b) => b.slice().sort((a, c) => c.eq - a.eq).slice(0, 20),
    asunto: 'Tu revisión patrimonial de fin de año', cuerpo: 'Hola {nombre}:\n\nComo cada año, queremos invitarte a una revisión patrimonial con tu equipo de inversiones: resultados, rebalanceos y planificación para el próximo año.\n\nResponde este correo y coordinamos.\n\nUn saludo,\n{asesor}' },
  { id: 'asesor', titulo: 'Clientes de un ejecutivo', desc: 'Toda la cartera de un asesor.', ico: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>', opcion: 'asesor',
    filtrar: (b, op) => b.filter((f) => f.c.asesor === op),
    asunto: 'Novedades de tu asesor de inversiones', cuerpo: 'Hola {nombre}:\n\nTe escribo para compartir las novedades del mercado de este mes y cómo afectan a tu portafolio.\n\nQuedo atento a cualquier consulta.\n\n{asesor}' },
  { id: 'fuera-perfil', titulo: 'Fuera de su perfil', desc: 'Clientes con un portafolio que no calza con su perfil de riesgo.', ico: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
    filtrar: (b) => b.filter((f) => f.desal.length),
    asunto: 'Revisemos el riesgo de tu portafolio', cuerpo: 'Hola {nombre}:\n\nAl revisar tu portafolio vimos que hoy tiene un nivel de riesgo distinto al de tu perfil. Queremos proponerte un ajuste para que vuelva a estar alineado.\n\n¿Te acomoda una llamada esta semana?\n\n{asesor}' },
  { id: 'una-moneda', titulo: 'Invierten en una sola moneda', desc: 'Oportunidad de diversificar en USD o CLP.', ico: '<circle cx="12" cy="12" r="8.5"/><path d="M14.5 9.5a2.5 2.5 0 0 0-2.5-1.5c-1.7 0-2.5 1-2.5 2s1 1.7 2.5 2 2.5 1 2.5 2-1 2-2.5 2a2.6 2.6 0 0 1-2.5-1.5M12 6.5v11"/>',
    filtrar: (b) => b.filter((f) => f.ports.length && f.monedas.size === 1),
    asunto: 'Diversifica tu portafolio en otra moneda', cuerpo: 'Hola {nombre}:\n\nHoy tu portafolio está concentrado en una sola moneda. Sumar una inversión en la otra moneda puede ayudarte a reducir riesgos y aprovechar más mercados.\n\nTe cuento cómo en una llamada corta.\n\n{asesor}' },
  { id: 'aniversario', titulo: 'Aniversario cercano', desc: 'Clientes que cumplen años con nosotros este mes o el próximo.', ico: '<path d="M5 11h14v9H5zM3.5 7.5h17V11h-17zM12 7.5V20"/><path d="M12 7.5c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1"/>',
    filtrar: (b) => b.filter((f) => f.aniv != null && f.aniv <= 1 && f.antig + f.aniv >= 12),
    asunto: '¡Gracias por confiar en nosotros!', cuerpo: 'Hola {nombre}:\n\nSe cumple un año más desde que trabajamos juntos y queremos agradecerte la confianza. Te invitamos a tu revisión anual para ver los resultados y lo que viene.\n\n{asesor}' },
  { id: 'tipo', titulo: 'Por tipo de cliente', desc: 'Personas, empresas, family offices o fundaciones.', ico: '<rect x="4" y="7" width="16" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>', opcion: 'tipo',
    filtrar: (b, op) => b.filter((f) => f.c.tipo === op),
    asunto: 'Novedades para tu patrimonio', cuerpo: 'Hola {nombre}:\n\nQueremos compartirte las perspectivas de mercado para los próximos meses y cómo estamos posicionando tu portafolio.\n\n{asesor}' },
  { id: 'sin-portafolio', titulo: 'Sin portafolio', desc: 'Clientes sin inversiones vigentes.', ico: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h7"/>',
    filtrar: (b) => b.filter((f) => !f.ports.length),
    asunto: 'Tu primer portafolio con Harry', cuerpo: 'Hola {nombre}:\n\nAún no tienes un portafolio activo. Harry puede proponerte uno según tu perfil en pocos minutos.\n\n¿Lo revisamos juntos?\n\n{asesor}' },
];
const cpSeg = (id) => CP_SEGMENTOS.find((s) => s.id === id);

// campañas de ejemplo, armadas sobre la base de clientes para que sus números cuadren
function cpEjemplos(base) {
  const top = base.slice().sort((a, c) => c.eq - a.eq);
  const defs = [
    { id: 'demo-1', nombre: 'Revisión anual de septiembre', objetivo: 'Agendar revisiones anuales', canal: 'Correo', fecha: '2026-09-03T13:00:00', criterio: 'Clientes que ingresaron en septiembre', clientes: base.filter((f) => String(f.c.cliente_desde).slice(5, 7) === '09') },
    { id: 'demo-2', nombre: 'Diversificación en dólares', objetivo: 'Ofrecer un portafolio en USD', canal: 'Correo', fecha: '2026-09-18T10:30:00', criterio: 'Clientes que solo invierten en CLP', clientes: base.filter((f) => f.monedas.size === 1 && f.monedas.has('CLP')) },
    { id: 'demo-3', nombre: 'Resultados del trimestre para grandes patrimonios', objetivo: 'Reforzar la relación con los 20 mayores', canal: 'Correo', fecha: '2026-10-07T09:00:00', criterio: 'Los 20 clientes con mayor AUM', clientes: top.slice(0, 20) },
    { id: 'demo-4', nombre: 'Ajuste de perfil de riesgo', objetivo: 'Alinear carteras con su perfil', canal: 'Llamada', fecha: '2026-10-15T15:00:00', criterio: 'Clientes fuera de su perfil', clientes: base.filter((f) => f.desal.length) },
    { id: 'demo-5', nombre: 'Mercado de octubre: caída del IPSA', objetivo: 'Explicar la volatilidad local', canal: 'WhatsApp', fecha: '2026-11-04T12:00:00', criterio: 'Clientes con inversiones en CLP', clientes: base.filter((f) => f.monedas.has('CLP')) },
    { id: 'demo-6', nombre: 'Cierre de año · cartera de Camila Soto', objetivo: 'Planificación del próximo año', canal: 'Correo', fecha: '2026-11-20T11:00:00', criterio: 'Clientes de Camila Soto', clientes: base.filter((f) => f.c.asesor === 'Camila Soto') },
  ];
  // mensajes de las campañas de ejemplo: los mismos que propone cada segmento
  const tpl = { 'demo-1': 'aniversario', 'demo-2': 'una-moneda', 'demo-3': 'mayor-aum', 'demo-4': 'fuera-perfil', 'demo-6': 'asesor' };
  const ipsa = { asunto: 'Qué pasó con el IPSA en octubre', cuerpo: 'Hola {nombre}, te escribo por la caída del IPSA de octubre (−6,5%). Tu portafolio en pesos está diversificado y Harry ya revisó su riesgo. Si quieres, lo conversamos en una llamada corta. {asesor}' };
  return defs.map((d) => { const s = cpSeg(tpl[d.id]); const m = s ? { asunto: s.asunto, cuerpo: s.cuerpo } : ipsa;
    return { ...d, ids: d.clientes.map((f) => f.id), estado: 'Enviada', demo: true, ...m }; });
}
// estado de cada destinatario: abre, hace clic, responde, agenda reunión (estable por campaña y cliente)
const CP_ETAPAS = {
  Correo: ['Enviado', 'Abierto', 'Clic', 'Respondió', 'Reunión agendada'],
  WhatsApp: ['Enviado', 'Leído', 'Clic', 'Respondió', 'Reunión agendada'],
  Llamada: ['Pendiente', 'Contactado', 'Interesado', 'Pidió propuesta', 'Reunión agendada'],
};
const cpEtapas = (c) => CP_ETAPAS[c.canal] || CP_ETAPAS.Correo;
function cpEstadoDe(camp, id) {
  if (!camp.demo) return 0;
  const x = cpHash(camp.id + ':' + id), canal = camp.canal;
  const abre = canal === 'Llamada' ? 0.78 : canal === 'WhatsApp' ? 0.71 : 0.52;
  if (x > abre) return 0;
  const y = cpHash(id + ':' + camp.id);
  if (y < 0.12) return 4;
  if (y < 0.24) return 3;
  if (y < 0.48) return 2;
  return 1;
}
function cpMetricas(camp) {
  const n = camp.ids.length, et = camp.ids.map((id) => cpEstadoDe(camp, id));
  const c = (k) => et.filter((e) => e >= k).length;
  return { n, abiertos: c(1), clics: c(2), respuestas: c(3), reuniones: c(4), tasa: n ? c(1) / n : 0, demo: !!camp.demo };
}
function cpCampanas() {
  const base = cpBase();
  if (!base) return null;
  const r = dash.data('campanas');
  const propias = (r.status === 'ok' && Array.isArray(r.data) ? r.data : []).map((c) => ({ ...c, ids: (() => { try { return JSON.parse(c.ids); } catch { return []; } })() }));
  return propias.concat(cpEjemplos(base)).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}
CP.campanas = cpCampanas;
CP.etapaCampana = (c, id) => { const k = cpEstadoDe(c, id); return { k, txt: cpEtapas(c)[k] }; };

// ---------- lista ----------
function cpResumen(el, datos) {
  el.replaceChildren();
  for (const d of datos) {
    const b = cpEl('div', 'hs-res-i');
    const i = cpEl('span', 'hs-res-ico'); i.setAttribute('aria-hidden', 'true'); i.appendChild(cpSvg(`<svg viewBox="0 0 24 24" focusable="false">${d.ico}</svg>`));
    const t = cpEl('span', 'hs-res-t'); t.append(cpEl('b', null, d.num), cpEl('span', null, d.label));
    if (d.sub) t.appendChild(cpEl('small', 'hs-res-sub', d.sub));
    b.append(i, t); el.appendChild(b);
  }
}
dash.draw('cp-resumen', (el) => {
  const cs = cpCampanas();
  if (!cs) { el.replaceChildren(cpEl('p', 'hs-note', 'Cargando campañas…')); return; }
  const env = cs.filter((c) => c.estado === 'Enviada');
  const ms = env.map(cpMetricas).filter((m) => m.demo);
  const imp = new Set(env.flatMap((c) => c.ids)).size;
  const tasa = ms.length ? d3.sum(ms, (m) => m.abiertos) / d3.sum(ms, (m) => m.n) : null;
  const reu = d3.sum(ms, (m) => m.reuniones);
  cpResumen(el, [
    { ico: CP_ICO.camp, num: String(env.length), label: 'Campañas enviadas', sub: `${cs.length - env.length} programadas` },
    { ico: CP_ICO.cli, num: String(imp), label: 'Clientes contactados', sub: 'En al menos una campaña' },
    { ico: CP_ICO.abre, num: tasa == null ? '—' : cpP0(tasa), label: 'Tasa de apertura', sub: 'Promedio de las campañas' },
    { ico: CP_ICO.reu, num: String(reu), label: 'Reuniones agendadas', sub: 'Desde las campañas' },
  ]);
});
dash.draw('cp-lista', (el) => {
  el.replaceChildren();
  const cs = cpCampanas();
  if (!cs) { el.appendChild(cpEl('p', 'hs-note', 'Cargando campañas…')); return; }
  const head = cpEl('div', 'hs-cp-row hs-cp-headrow');
  ['Campaña', 'Canal', 'Fecha', 'Clientes', 'Apertura', 'Estado', ''].forEach((t, i) => head.appendChild(cpEl('span', i === 3 || i === 4 ? 'hs-r' : null, t)));
  const ul = cpEl('ul', 'hs-pf-list');
  for (const c of cs) {
    const m = cpMetricas(c);
    const li = cpEl('li');
    const b = cpEl('button', 'hs-cp-row'); b.type = 'button'; b.setAttribute('aria-label', `Ver ${c.nombre}`);
    b.onclick = () => CP.verCampana(c.id);
    const n = cpEl('span', 'hs-pf-name'); n.append(cpEl('b', null, c.nombre), cpEl('span', 'hs-note', c.criterio || c.objetivo || ''));
    const can = cpEl('span', 'hs-cp-canal'); can.append(cpSvg(CP_CANAL[c.canal] || CP_CANAL.Correo), document.createTextNode(c.canal));
    const f = cpEl('span', 'hs-cp-fecha', cpFecha(c.fecha));
    const cl = cpEl('span', 'hs-r hs-cp-num', String(m.n));
    const ap = cpEl('span', 'hs-r hs-cp-num', m.demo ? cpP0(m.tasa) : '—');
    const es = cpEl('span'); es.appendChild(cpEl('span', 'hs-cp-estado is-' + cpNorm(c.estado), c.estado));
    b.append(n, can, f, cl, ap, es, cpSvg(CP_CHEV.replace('hs-ico', 'hs-ico hs-pf-go')));
    li.appendChild(b); ul.appendChild(li);
  }
  el.append(head, ul);
});

// ---------- detalle ----------
CP.verCampana = (id) => { CP.cpSel = id; if (CP.ir) CP.ir('campana'); dash.draw('cp-detalle'); dash.draw('cp-bc'); };
dash.draw('cp-bc', (el) => { const c = (cpCampanas() || []).find((x) => x.id === CP.cpSel); el.textContent = c ? c.nombre : 'Campaña'; });
dash.draw('cp-detalle', (el) => {
  el.replaceChildren();
  const cs = cpCampanas(), base = cpBase();
  const c = cs ? cs.find((x) => x.id === CP.cpSel) : null;
  if (!c || !base) { el.appendChild(cpEl('p', 'hs-note', 'Cargando campaña…')); return; }
  const m = cpMetricas(c);
  const head = cpEl('header', 'hs-vhead hs-vhead-row');
  const ht = cpEl('div');
  const tags = cpEl('div', 'hs-pf-tags');
  const can = cpEl('span', 'hs-cp-canal is-tag'); can.append(cpSvg(CP_CANAL[c.canal] || CP_CANAL.Correo), document.createTextNode(c.canal));
  tags.append(cpEl('span', 'hs-cp-estado is-' + cpNorm(c.estado), c.estado), can, cpEl('span', 'hs-note', cpFecha(c.fecha, true)));
  ht.append(tags, cpEl('h1', null, c.nombre), cpEl('p', 'hs-sub', c.objetivo && c.objetivo !== c.nombre ? `Objetivo: ${c.objetivo}. Audiencia: ${c.criterio}.` : `Audiencia: ${c.criterio}.`));
  const acc = cpEl('div', 'hs-actions');
  const dup = cpEl('button', 'hs-btn'); dup.type = 'button'; dup.textContent = 'Duplicar campaña';
  dup.onclick = () => CP.nuevaCampana({ ids: c.ids, criterio: c.criterio, nombre: `${c.nombre} (copia)`, canal: c.canal, asunto: c.asunto, cuerpo: c.cuerpo });
  acc.appendChild(dup);
  head.append(ht, acc);
  el.appendChild(head);
  // embudo
  const res = cpEl('div', 'hs-resumen');
  const pct = (k) => (m.n ? ` · ${cpP0(k / m.n)}` : '');
  cpResumen(res, [
    { ico: CP_ICO.cli, num: String(m.n), label: c.canal === 'Llamada' ? 'Clientes a llamar' : 'Clientes impactados' },
    { ico: CP_ICO.abre, num: m.demo ? String(m.abiertos) : '—', label: `${{ Llamada: 'Contactados', WhatsApp: 'Leyeron' }[c.canal] || 'Abrieron'}${m.demo ? pct(m.abiertos) : ''}` },
    { ico: '<path d="M4 12h12M12 6l6 6-6 6"/>', num: m.demo ? String(m.respuestas) : '—', label: `${c.canal === 'Llamada' ? 'Pidieron propuesta' : 'Respondieron'}${m.demo ? pct(m.respuestas) : ''}` },
    { ico: CP_ICO.reu, num: m.demo ? String(m.reuniones) : '—', label: `Reuniones${m.demo ? pct(m.reuniones) : ''}` },
  ]);
  el.appendChild(res);
  if (!m.demo) el.appendChild(cpEl('p', 'hs-note hs-cp-aviso', c.estado === 'Programada' ? `Se enviará el ${cpFecha(c.fecha, true)}. Las métricas aparecerán cuando los clientes reciban la campaña.` : 'Campaña recién enviada: las aperturas y respuestas se irán sumando en las próximas horas.'));
  const grid = cpEl('div', 'hs-pf-grid');
  // mensaje
  const msg = cpEl('section', 'hs-card hs-pf-card');
  msg.appendChild(cpEl('h3', null, 'Mensaje'));
  const pr = base.find((f) => c.ids.includes(f.id));
  msg.appendChild(cpVista(c, pr));
  grid.appendChild(msg);
  // por asesor
  const pa = cpEl('section', 'hs-card hs-pf-card');
  const hh = cpEl('div', 'hs-card-head'); const hd = cpEl('div'); hd.append(cpEl('h3', null, 'Por asesor'), cpEl('p', 'hs-note', 'Clientes de la campaña en la cartera de cada asesor.')); hh.appendChild(hd); pa.appendChild(hh);
  const porA = d3.rollups(base.filter((f) => c.ids.includes(f.id)), (v) => v.length, (f) => f.c.asesor || 'Sin asesor').sort((a, b) => b[1] - a[1]);
  const box = cpEl('div', 'hs-msg-chart'); pa.appendChild(box);
  grid.appendChild(pa);
  // destinatarios
  const de = cpEl('section', 'hs-card hs-pf-card is-wide');
  const dh = cpEl('div', 'hs-card-head'); const dd = cpEl('div'); dd.append(cpEl('h3', null, 'Destinatarios'), cpEl('p', 'hs-note', 'Estado de cada cliente en la campaña, del más avanzado al menos.')); dh.appendChild(dd); de.appendChild(dh);
  const filas = base.filter((f) => c.ids.includes(f.id)).map((f) => ({ f, e: cpEstadoDe(c, f.id) })).sort((a, b) => b.e - a.e || b.f.eq - a.f.eq);
  const sc = cpEl('div', 'hs-scroll'), tb = cpEl('table', 'hs-table');
  const hr = tb.createTHead().insertRow();
  for (const [t, l] of [['Cliente', true], ['Asesor', true], ['AUM', false], ['Estado', true], ['', false]]) hr.appendChild(cpEl('th', l ? 'hs-l' : null, t));
  const body = tb.createTBody();
  for (const { f, e } of filas) {
    const tr = body.insertRow();
    const th = cpEl('th', 'hs-l'); th.scope = 'row'; th.textContent = f.c.nombre; tr.appendChild(th);
    const a = tr.insertCell(); a.className = 'hs-l'; a.textContent = f.c.asesor || '—';
    tr.insertCell().textContent = cpUsd(f.eq);
    const s = tr.insertCell(); s.className = 'hs-l'; s.appendChild(cpEl('span', 'hs-cp-etapa is-' + e, cpEtapas(c)[e]));
    const v = tr.insertCell(); const bt = cpEl('button', 'hs-link hs-pf-edit', 'Ver cliente'); bt.type = 'button'; bt.onclick = () => CP.verCliente && CP.verCliente(f.id); v.appendChild(bt);
  }
  sc.appendChild(tb); de.appendChild(sc);
  grid.appendChild(de);
  el.appendChild(grid);
  CP.recortarTabla && CP.recortarTabla(sc, 15);
  if (el.offsetParent && CP.ui) CP.ui.barras(box, { tipo: 'barras', titulo: 'Por asesor', fmt: 'int', barras: porA.map(([k, v]) => ({ nombre: k, v })) });
});

// vista previa del mensaje con los datos de un cliente
function cpVista(c, f) {
  const v = cpEl('div', 'hs-cp-vista');
  const rep = (s) => String(s || '').replace(/\{nombre\}/g, f ? (f.c.tipo === 'Persona' ? f.c.nombre.split(' ')[0] : f.c.nombre) : 'Cliente').replace(/\{asesor\}/g, f ? f.c.asesor : 'Tu asesor').replace(/\{aum\}/g, f ? cpUsd(f.eq) : '');
  if (c.canal === 'Llamada') {
    v.append(cpEl('span', 'hs-cp-vista-k', 'Guion de la llamada'), cpEl('p', 'hs-cp-cuerpo', rep(c.cuerpo || `Contactar a {nombre} para: ${c.objetivo || c.nombre}.`)));
    return v;
  }
  if (c.canal === 'Correo') v.append(cpEl('span', 'hs-cp-vista-k', 'Asunto'), cpEl('b', 'hs-cp-asunto', rep(c.asunto || c.nombre)));
  v.append(cpEl('span', 'hs-cp-vista-k', c.canal === 'WhatsApp' ? 'Mensaje de WhatsApp' : 'Correo'), cpEl('p', 'hs-cp-cuerpo' + (c.canal === 'WhatsApp' ? ' is-wa' : ''), rep(c.cuerpo || `Hola {nombre}:\n\n${c.objetivo || c.nombre}.\n\n{asesor}`)));
  if (f) v.appendChild(cpEl('span', 'hs-note', `Vista previa con los datos de ${f.c.nombre}.`));
  return v;
}

// ---------- nueva campaña: audiencia, mensaje y revisión ----------
CP.cp = CP.cp || null; // borrador: { seg, op, ids, criterio, nombre, canal, asunto, cuerpo, cuando, fecha }
CP.cpPaso = 0;
CP.nuevaCampana = (pre) => {
  CP.cp = { seg: null, op: null, ids: [], criterio: '', nombre: '', canal: 'Correo', asunto: '', cuerpo: '', cuando: 'ahora', fecha: '', ...(pre || {}) };
  if (CP.ir) CP.ir('campana-nueva');
  cpIr(pre && pre.ids && pre.ids.length ? 1 : 0);
};
function cpIr(n) {
  CP.cpPaso = n;
  cpAll('[data-kpaso]').forEach((s) => { s.hidden = Number(s.dataset.kpaso) !== n; });
  cpAll('#campana-nueva .hs-st').forEach((b) => {
    const k = Number(b.dataset.kir);
    b.classList.toggle('is-active', k === n); b.classList.toggle('is-done', k < n);
    if (k === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
  });
  cpAll('#campana-nueva .hs-progress-fill').forEach((f) => { f.style.width = `${(n / 2) * 100}%`; });
  ['cp-segmentos', 'cp-audiencia', 'cp-mensaje', 'cp-revision', 'cp-val'].forEach((d) => dash.draw(d));
  const st = document.querySelector('#campana-nueva .hs-stepper'); if (st) st.scrollIntoView({ block: 'nearest' });
}
CP.cpIr = cpIr;
function cpAplicarSeg(seg, op) {
  const base = cpBase(); if (!base || !CP.cp) return;
  const s = cpSeg(seg);
  const fs = s.filtrar(base, op);
  Object.assign(CP.cp, { seg, op, ids: fs.map((f) => f.id), criterio: s.opcion ? `${s.titulo}: ${op}` : s.desc.replace(/\.$/, ''), nombre: CP.cp.nombreManual ? CP.cp.nombre : (s.opcion ? `${s.titulo.replace('Clientes de un ejecutivo', 'Cartera')} · ${op}` : s.titulo), asunto: s.asunto, cuerpo: s.cuerpo });
  CP.cpErr = null;
  dash.draw('cp-segmentos'); dash.draw('cp-audiencia'); dash.draw('cp-val');
}
dash.draw('cp-segmentos', (el) => {
  el.replaceChildren();
  const base = cpBase(), d = CP.cp;
  if (!base || !d) { el.appendChild(cpEl('p', 'hs-note', 'Cargando clientes…')); return; }
  const asesores = [...new Set(base.map((f) => f.c.asesor).filter(Boolean))].sort();
  const tipos = [...new Set(base.map((f) => f.c.tipo).filter(Boolean))].sort();
  for (const s of CP_SEGMENTOS) {
    const op = s.opcion ? (d.seg === s.id && d.op ? d.op : (s.opcion === 'asesor' ? asesores : tipos)[0]) : null;
    const n = s.filtrar(base, op).length;
    const card = cpEl('div', 'hs-cp-seg' + (d.seg === s.id ? ' is-on' : ''));
    const b = cpEl('button', 'hs-cp-seg-b'); b.type = 'button'; b.setAttribute('aria-pressed', String(d.seg === s.id));
    const ico = cpEl('span', 'hs-cp-seg-ico'); ico.appendChild(cpSvg(`<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${s.ico}</svg>`));
    const t = cpEl('span', 'hs-cp-seg-t'); t.append(cpEl('b', null, s.titulo), cpEl('span', null, s.desc));
    const num = cpEl('span', 'hs-cp-seg-n'); num.append(cpEl('b', null, String(n)), cpEl('span', null, n === 1 ? 'cliente' : 'clientes'));
    b.append(ico, t, num);
    b.onclick = () => cpAplicarSeg(s.id, op);
    card.appendChild(b);
    if (s.opcion) {
      const sel = document.createElement('select'); sel.className = 'dash-select hs-input hs-cp-seg-sel'; sel.setAttribute('aria-label', s.titulo);
      for (const o of s.opcion === 'asesor' ? asesores : tipos) sel.appendChild(new Option(o, o));
      sel.value = op;
      sel.onchange = () => cpAplicarSeg(s.id, sel.value);
      card.appendChild(sel);
    }
    el.appendChild(card);
  }
});
dash.draw('cp-audiencia', (el) => {
  el.replaceChildren();
  const base = cpBase(), d = CP.cp;
  if (!base || !d) return;
  if (!d.ids.length) { el.appendChild(cpEl('p', 'hs-note', 'Elige un segmento o pídele a Harry Campañas una audiencia a tu medida.')); return; }
  const fs = base.filter((f) => d.ids.includes(f.id)).sort((a, b) => b.eq - a.eq);
  const top = cpEl('div', 'hs-cp-aud-top');
  const t = cpEl('div'); t.append(cpEl('span', 'hs-cp-vista-k', 'Audiencia seleccionada'), cpEl('b', null, `${fs.length} ${fs.length === 1 ? 'cliente' : 'clientes'} · ${cpUsd(d3.sum(fs, (f) => f.eq))} de AUM`), cpEl('span', 'hs-note', d.criterio));
  top.appendChild(t);
  el.appendChild(top);
  const chips = cpEl('div', 'hs-cp-aud-chips');
  for (const f of fs.slice(0, 12)) chips.appendChild(cpEl('span', 'hs-pchip', f.c.nombre));
  if (fs.length > 12) chips.appendChild(cpEl('span', 'hs-note', `y ${fs.length - 12} más`));
  el.appendChild(chips);
});
dash.draw('cp-mensaje', (el) => {
  el.replaceChildren();
  const d = CP.cp, base = cpBase();
  if (!d || !base) return;
  const grid = cpEl('div', 'hs-cp-msg');
  const form = cpEl('div', 'hs-cp-form');
  const lc = cpEl('div', 'hs-cp-campo'); lc.appendChild(cpEl('span', 'hs-cp-vista-k', 'Canal'));
  const seg = cpEl('div', 'hs-seg-f'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Canal');
  for (const k of ['Correo', 'WhatsApp', 'Llamada']) {
    const b = cpEl('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(d.canal === k));
    b.append(cpSvg(CP_CANAL[k]), document.createTextNode(k === 'Llamada' ? 'Llamada del asesor' : k));
    b.onclick = () => { d.canal = k; dash.draw('cp-mensaje'); };
    seg.appendChild(b);
  }
  lc.appendChild(seg); form.appendChild(lc);
  const campo = (lab, k, multi) => {
    const l = cpEl('label', 'hs-cp-campo'); l.appendChild(cpEl('span', 'hs-cp-vista-k', lab));
    const i = document.createElement(multi ? 'textarea' : 'input'); i.className = 'hs-input'; if (multi) i.rows = 9; else i.type = 'text';
    i.value = d[k] || '';
    i.oninput = () => { d[k] = i.value; if (k === 'nombre') d.nombreManual = true; pv(); };
    l.appendChild(i); form.appendChild(l);
  };
  campo('Nombre de la campaña', 'nombre');
  if (d.canal === 'Correo') campo('Asunto', 'asunto');
  campo(d.canal === 'Llamada' ? 'Guion para el asesor' : 'Mensaje', 'cuerpo', true);
  form.appendChild(cpEl('p', 'hs-note', 'Usa {nombre}, {asesor} y {aum} para personalizar cada mensaje.'));
  const prev = cpEl('div', 'hs-cp-prev');
  const pv = () => { prev.replaceChildren(cpEl('span', 'hs-cp-vista-k', 'Vista previa'), cpVista({ ...d, objetivo: d.nombre }, base.find((f) => d.ids.includes(f.id)))); };
  pv();
  grid.append(form, prev);
  el.appendChild(grid);
});
dash.draw('cp-revision', (el) => {
  el.replaceChildren();
  const d = CP.cp, base = cpBase();
  if (!d || !base) return;
  const fs = base.filter((f) => d.ids.includes(f.id));
  const dl = cpEl('dl', 'hs-pf-datos');
  for (const [k, v] of [['Campaña', d.nombre || '—'], ['Canal', d.canal === 'Llamada' ? 'Llamada del asesor' : d.canal], ['Audiencia', `${fs.length} clientes`], ['AUM de la audiencia', cpUsd(d3.sum(fs, (f) => f.eq))], ['Asesores involucrados', String(new Set(fs.map((f) => f.c.asesor)).size)], ['Criterio', d.criterio || '—']]) {
    const x = cpEl('div'); x.append(cpEl('dt', null, k), cpEl('dd', null, v)); dl.appendChild(x);
  }
  el.appendChild(dl);
  const cu = cpEl('div', 'hs-cp-campo'); cu.appendChild(cpEl('span', 'hs-cp-vista-k', 'Cuándo'));
  const seg = cpEl('div', 'hs-seg-f');
  for (const [k, t] of [['ahora', 'Enviar ahora'], ['programar', 'Programar']]) { const b = cpEl('button', null, t); b.type = 'button'; b.setAttribute('aria-pressed', String(d.cuando === k)); b.onclick = () => { d.cuando = k; dash.draw('cp-revision'); }; seg.appendChild(b); }
  cu.appendChild(seg);
  if (d.cuando === 'programar') {
    const i = document.createElement('input'); i.type = 'datetime-local'; i.className = 'hs-input hs-cp-fecha-in'; i.value = d.fecha || ''; i.setAttribute('aria-label', 'Fecha y hora de envío');
    i.onchange = () => { d.fecha = i.value; };
    cu.appendChild(i);
  }
  el.appendChild(cu);
  el.appendChild(cpEl('p', 'hs-note', d.canal === 'Llamada' ? 'Harry crea una tarea de llamada para el asesor de cada cliente, con el guion de la campaña.' : `Harry envía un ${d.canal === 'WhatsApp' ? 'mensaje de WhatsApp' : 'correo'} personalizado a cada cliente desde la cuenta de su asesor y registra aperturas y respuestas.`));
});
dash.draw('cp-val', (el) => { el.replaceChildren(); if (CP.cpErr) el.appendChild(cpEl('p', null, CP.cpErr)); });
cpAll('[data-ksig]').forEach((b) => b.addEventListener('click', () => {
  const d = CP.cp; if (!d) return;
  if (CP.cpPaso === 0 && !d.ids.length) { CP.cpErr = 'Elige una audiencia para continuar.'; dash.draw('cp-val'); return; }
  if (CP.cpPaso === 1 && !String(d.nombre || '').trim()) { CP.cpErr = 'Ponle un nombre a la campaña.'; dash.draw('cp-val'); return; }
  if (CP.cpPaso === 1 && !String(d.cuerpo || '').trim()) { CP.cpErr = 'Escribe el mensaje de la campaña.'; dash.draw('cp-val'); return; }
  CP.cpErr = null; cpIr(Number(b.dataset.ksig));
}));
cpAll('[data-kant]').forEach((b) => b.addEventListener('click', () => { CP.cpErr = null; cpIr(Number(b.dataset.kant)); }));
cpAll('#campana-nueva .hs-st').forEach((b) => b.addEventListener('click', () => { const k = Number(b.dataset.kir); if (k <= CP.cpPaso) cpIr(k); }));
cpAll('[data-cp-nueva]').forEach((b) => b.addEventListener('click', () => CP.nuevaCampana()));
cpAll('[data-cp-salir]').forEach((b) => b.addEventListener('click', () => { CP.cp = null; if (CP.ir) CP.ir('campanas'); }));
cpAll('#cp-lanzar').forEach((b) => b.addEventListener('click', async () => {
  const d = CP.cp; if (!d) return;
  if (d.cuando === 'programar' && !d.fecha) { CP.cpErr = 'Elige la fecha y hora de envío.'; dash.draw('cp-val'); return; }
  b.disabled = true;
  const row = { nombre: d.nombre.trim(), objetivo: d.nombre.trim(), canal: d.canal, criterio: d.criterio, ids: JSON.stringify(d.ids), asunto: d.asunto, cuerpo: d.cuerpo,
    estado: d.cuando === 'programar' ? 'Programada' : 'Enviada', fecha: d.cuando === 'programar' ? new Date(d.fecha).toISOString() : new Date().toISOString() };
  try {
    const db = await window.claude.use('db');
    const ref = await db.collection('data/harry/campanas').add(row);
    CP.cp = null;
    CP.verCampana(ref.id);
  } catch { CP.cpErr = 'No se pudo lanzar la campaña. Vuelve a intentarlo.'; dash.draw('cp-val'); }
  b.disabled = false;
}));

// ---------- Harry Campañas: audiencias a medida conversando ----------
CP.cpChat = CP.cpChat || [];
const CP_PERF = ['Conservador', 'Moderado', 'Balanceado', 'Crecimiento', 'Agresivo'];
// interpreta el pedido y arma la audiencia; devuelve los filtros entendidos y los clientes
function cpInterpretar(q, base) {
  const n = cpNorm(q), filtros = [];
  let fs = base.slice();
  const num = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
  const escala = (u) => (/^(mil\b|k)/.test(u || '') && !/^millon/.test(u || '') ? 1e3 : /^(mm|m\b|millon)/.test(u || '') ? 1e6 : 1);
  for (const a of [...new Set(base.map((f) => f.c.asesor).filter(Boolean))]) {
    const [nom, ape] = cpNorm(a).split(' ');
    if (n.includes(nom) || (ape && n.includes(ape))) { fs = fs.filter((f) => f.c.asesor === a); filtros.push(`Asesor: ${a}`); }
  }
  for (const p of CP_PERF) if (new RegExp(`\\b${cpNorm(p)}e?s?\\b`).test(n) && !/fuera de/.test(n)) { fs = fs.filter((f) => f.c.perfil === p); filtros.push(`Perfil ${p.toLowerCase()}`); }
  const TIPOS = [[/\bpersonas?\b/, 'Persona'], [/\bempresas?\b/, 'Empresa'], [/family ?offices?|familias?/, 'Family office'], [/fundacion/, 'Fundación']];
  for (const [re, t] of TIPOS) if (re.test(n)) { fs = fs.filter((f) => f.c.tipo === t); filtros.push(`Tipo: ${t}`); }
  let m;
  if ((m = /(mas de|sobre|mayor(?:es)? a|superior a|>)\s*(?:us\$|usd|\$)?\s*([\d.,]+)\s*(mm|millones?|millon|mil|m|k)?\b/.exec(n)) && /(aum|patrimonio|invertid|monto|us\$|usd|millon|mil)/.test(n)) { const v = num(m[2]) * escala(m[3]); fs = fs.filter((f) => f.eq > v); filtros.push(`AUM sobre ${cpUsd(v)}`); }
  if ((m = /(menos de|bajo|menor(?:es)? a|inferior a|<)\s*(?:us\$|usd|\$)?\s*([\d.,]+)\s*(mm|millones?|millon|mil|m|k)?\b/.exec(n)) && /(aum|patrimonio|invertid|monto|us\$|usd|millon|mil)/.test(n) && !/rentab/.test(n)) { const v = num(m[2]) * escala(m[3]); fs = fs.filter((f) => f.eq < v); filtros.push(`AUM bajo ${cpUsd(v)}`); }
  if ((m = /rentab\w*\s*(?:de\s*)?(?:12 meses\s*)?(menor|bajo|menos de|inferior a|negativa|mayor|sobre|mas de|superior a)\s*(?:a\s*)?(-?[\d,]+)?\s*%?/.exec(n))) {
    const v = m[2] != null ? num(m[2]) / 100 : 0, menor = /menor|bajo|menos|inferior|negativa/.test(m[1]);
    fs = fs.filter((f) => f.rent != null && (menor ? f.rent < v : f.rent > v)); filtros.push(`Rentabilidad 12 meses ${menor ? 'bajo' : 'sobre'} ${cpP1(v)}`);
  }
  if (/fuera de (su )?perfil|desalin|idoneidad/.test(n)) { fs = fs.filter((f) => f.desal.length); filtros.push('Fuera de su perfil'); }
  if (/sin portafolio|sin inversion/.test(n)) { fs = fs.filter((f) => !f.ports.length); filtros.push('Sin portafolio'); }
  if (/una sola moneda/.test(n)) { fs = fs.filter((f) => f.ports.length && f.monedas.size === 1); filtros.push('Una sola moneda'); }
  else if (/solo (en )?(clp|pesos)/.test(n)) { fs = fs.filter((f) => f.monedas.size === 1 && f.monedas.has('CLP')); filtros.push('Solo en CLP'); }
  else if (/solo (en )?(usd|dolares)/.test(n)) { fs = fs.filter((f) => f.monedas.size === 1 && f.monedas.has('USD')); filtros.push('Solo en USD'); }
  else if (/\b(con|tienen|invierten en) (clp|pesos)\b/.test(n)) { fs = fs.filter((f) => f.monedas.has('CLP')); filtros.push('Con inversiones en CLP'); }
  else if (/\b(con|tienen|invierten en) (usd|dolares)\b/.test(n)) { fs = fs.filter((f) => f.monedas.has('USD')); filtros.push('Con inversiones en USD'); }
  if (/aniversario/.test(n)) { fs = fs.filter((f) => f.aniv != null && f.aniv <= 1 && f.antig + f.aniv >= 12); filtros.push('Aniversario este mes o el próximo'); }
  if (/alertas?/.test(n)) { fs = fs.filter((f) => cpAlertas(f, base).length); filtros.push('Con alertas'); }
  if ((m = /(?:clientes )?(nuevos|recientes|ingresaron (?:en|desde) (\d{4}))/.exec(n))) { const y = m[2] || String(new Date().getFullYear() - 1); fs = fs.filter((f) => String(f.c.cliente_desde) >= y); filtros.push(`Clientes desde ${y}`); }
  const tn = /(top|los|las)\s*(\d+)/.exec(n);
  if (/peor(es)? rentab|menor rentab/.test(n)) { fs = fs.filter((f) => f.rent != null).sort((a, b) => a.rent - b.rent).slice(0, tn ? Number(tn[2]) : 15); filtros.push(`Peor rentabilidad (${tn ? tn[2] : 15})`); }
  else if (/mejor(es)? rentab|mayor rentab/.test(n)) { fs = fs.filter((f) => f.rent != null).sort((a, b) => b.rent - a.rent).slice(0, tn ? Number(tn[2]) : 15); filtros.push(`Mejor rentabilidad (${tn ? tn[2] : 15})`); }
  else if (/mayor(es)? (aum|patrimonio)|mas grandes|principales/.test(n)) { fs = fs.sort((a, b) => b.eq - a.eq).slice(0, tn ? Number(tn[2]) : 20); filtros.push(`Mayor AUM (${tn ? tn[2] : 20})`); }
  return { filtros, fs };
}
function cpResponder(q) {
  const base = cpBase();
  if (!base) return { texto: ['La base de clientes todavía está cargando.'] };
  const { filtros, fs } = cpInterpretar(q, base);
  if (!filtros.length) return { texto: ['No reconocí un criterio en tu pedido. Puedes combinar perfil, asesor, tipo de cliente, AUM, rentabilidad, moneda, alertas o aniversarios.'], ejemplos: true, pasos: ['No encontré un criterio que pueda aplicar'] };
  const aum = d3.sum(fs, (f) => f.eq);
  return {
    texto: fs.length ? [`Encontré ${fs.length} ${fs.length === 1 ? 'cliente' : 'clientes'} que cumplen ${filtros.length === 1 ? 'el criterio' : 'los criterios'}, con ${cpUsd(aum)} de AUM.`] : ['Ningún cliente cumple todos esos criterios. Prueba quitando alguno.'],
    pasos: ['Entendí: ' + filtros.join(' · '), `Revisé ${base.length} clientes`],
    filtros, ids: fs.map((f) => f.id), aum,
    tabla: fs.length ? { cols: ['Cliente', 'Asesor', 'Perfil', 'AUM'], rows: fs.slice().sort((a, b) => b.eq - a.eq).map((f) => [f.c.nombre, f.c.asesor || '—', f.c.perfil, cpUsd(f.eq)]) } : null,
  };
}
const CP_EJ = ['Clientes de Martín Rojas con perfil agresivo', 'Empresas con AUM sobre US$ 1 millón', 'Clientes con rentabilidad menor a 5%', 'Family offices que solo invierten en CLP', 'Clientes con alertas de Valentina Pérez', 'Los 10 clientes con peor rentabilidad'];
function cpPreguntar(q) {
  const t = String(q || '').trim().slice(0, 300);
  if (!t || CP.cpPensando) return;
  CP.cpChat.push({ rol: 'yo', texto: t }); CP.cpPensando = true; CP.cpScroll = true; dash.draw('cp-chat');
  setTimeout(() => { let r; try { r = cpResponder(t); } catch { r = { texto: ['No pude armar esa audiencia. Prueba con otra forma de pedirla.'] }; } CP.cpChat.push({ rol: 'harry', pregunta: t, ...r }); CP.cpPensando = false; CP.cpScroll = true; dash.draw('cp-chat'); }, 600);
}
const cpCabeza = () => { const h = cpEl('div', 'hs-mz-who'); const av = cpEl('span', 'hs-mz-av hs-ag-mini'); av.appendChild(cpSvg(CP_SPARK)); h.append(av, cpEl('b', null, 'Harry Campañas')); return h; };
dash.draw('cp-chat', (el) => {
  el.replaceChildren();
  dash.data('clientes'); dash.data('carteras'); dash.data('posiciones');
  if (!CP.cpChat.length && !CP.cpPensando) {
    const intro = cpEl('div', 'hs-ag-intro');
    intro.append(cpEl('h3', null, '¿A quién quieres contactar?'), cpEl('p', 'hs-note', 'Descríbeme la audiencia con tus palabras y la armo con tu base de clientes. Después la usas para crear la campaña.'));
    el.appendChild(intro);
    el.appendChild(cpEl('p', 'hs-ag-label', 'Prueba con'));
    const acc = cpEl('div', 'hs-ag-acciones');
    for (const q of CP_EJ) { const b = cpEl('button', 'hs-ag-accion'); b.type = 'button'; const ico = cpEl('span', 'hs-ag-accion-ico'); ico.appendChild(cpSvg(CP_SPARK)); b.append(ico, cpEl('span', null, q), cpSvg(CP_CHEV.replace('hs-ico', 'hs-ico hs-ag-accion-go'))); b.onclick = () => cpPreguntar(q); acc.appendChild(b); }
    el.appendChild(acc);
  }
  for (const msg of CP.cpChat) {
    if (msg.rol === 'yo') { const b = cpEl('div', 'hs-msg is-yo'); b.appendChild(cpEl('p', null, msg.texto)); el.appendChild(b); continue; }
    const b = cpEl('div', 'hs-msg is-harry');
    b.appendChild(cpCabeza());
    if (msg.pasos) { const ul = cpEl('ul', 'hs-mz-pasos'); for (const p of msg.pasos) ul.appendChild(cpEl('li', null, p)); b.appendChild(ul); }
    for (const p of msg.texto || []) b.appendChild(cpEl('p', null, p));
    if (msg.filtros && msg.filtros.length) { const ch = cpEl('div', 'hs-cp-aud-chips'); for (const f of msg.filtros) ch.appendChild(cpEl('span', 'hs-pchip', f)); b.appendChild(ch); }
    if (msg.tabla) {
      const box = cpEl('div', 'hs-ag-res'); const sc = cpEl('div', 'hs-scroll'); const tb = cpEl('table', 'hs-table');
      const hr = tb.createTHead().insertRow(); msg.tabla.cols.forEach((c, i) => hr.appendChild(cpEl('th', i < 3 ? 'hs-l' : null, c)));
      const body = tb.createTBody(); for (const r of msg.tabla.rows) { const tr = body.insertRow(); r.forEach((v, i) => { const td = tr.insertCell(); td.textContent = v; if (i < 3) td.className = 'hs-l'; }); }
      sc.appendChild(tb); box.appendChild(sc); b.appendChild(box); CP.recortarTabla && CP.recortarTabla(sc, 8);
    }
    if (msg.ids && msg.ids.length) {
      const acc = cpEl('div', 'hs-acc');
      const bt = cpEl('button', 'hs-card-cta is-harry'); bt.type = 'button'; bt.append(cpSvg(CP_SPARK), document.createTextNode(`Crear campaña con estos ${msg.ids.length} clientes`));
      bt.onclick = () => { cpPanel(false); const cr = msg.filtros.join(' · '); if (CP.cp && CP.vista === 'campana-nueva') { Object.assign(CP.cp, { seg: null, ids: msg.ids, criterio: cr, nombre: CP.cp.nombreManual ? CP.cp.nombre : cr, asunto: CP.cp.asunto || 'Novedades para tu patrimonio', cuerpo: CP.cp.cuerpo || 'Hola {nombre}:\n\nQueremos conversar contigo sobre tu portafolio y las oportunidades que vemos para los próximos meses.\n\n¿Agendamos una reunión?\n\n{asesor}' }); cpIr(0); dash.draw('cp-audiencia'); } else CP.nuevaCampana({ ids: msg.ids, criterio: cr, nombre: cr, asunto: 'Novedades para tu patrimonio', cuerpo: 'Hola {nombre}:\n\nQueremos conversar contigo sobre tu portafolio y las oportunidades que vemos para los próximos meses.\n\n¿Agendamos una reunión?\n\n{asesor}' }); };
      acc.appendChild(bt); b.appendChild(acc);
    }
    el.appendChild(b);
  }
  if (CP.cpPensando) { const b = cpEl('div', 'hs-msg is-harry is-pensando'); b.appendChild(cpCabeza()); const p = cpEl('p', 'hs-mz-think'); p.append('Armando la audiencia', cpEl('span', 'hs-dots')); b.appendChild(p); el.appendChild(b); }
  if (CP.cpScroll) { CP.cpScroll = false; el.scrollTop = el.scrollHeight; }
});
function cpPanel(abrir) {
  cpAll('.hs-cp-panel').forEach((p) => { p.hidden = !abrir; });
  cpAll('[data-cp-fab]').forEach((f) => f.setAttribute('aria-expanded', String(abrir)));
  cpAll('#campanas, #campana-nueva').forEach((s) => s.classList.toggle('is-agente', abrir));
  if (abrir) { CP.cpScroll = CP.cpChat.length > 0; dash.draw('cp-chat'); requestAnimationFrame(() => { const q = document.querySelector('.hs-vista:not([hidden]) .hs-cp-panel .hs-composer-in'); if (q) q.focus(); }); }
}
CP.abrirCampanas = (q) => { cpPanel(true); if (q) cpPreguntar(q); };
cpAll('[data-cp-fab]').forEach((b) => b.addEventListener('click', () => cpPanel(true)));
cpAll('[data-cp-cerrar]').forEach((b) => b.addEventListener('click', () => cpPanel(false)));
cpAll('[data-cp-limpiar]').forEach((b) => b.addEventListener('click', () => { CP.cpChat = []; dash.draw('cp-chat'); }));
cpAll('.hs-cp-form-chat').forEach((f) => f.addEventListener('submit', (ev) => { ev.preventDefault(); const i = f.querySelector('textarea'); cpPreguntar(i.value); i.value = ''; }));
cpAll('.hs-cp-form-chat textarea').forEach((i) => i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); i.form.requestSubmit(); } }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && [...cpAll('.hs-cp-panel')].some((p) => !p.hidden)) cpPanel(false); });
