// ---------- paso 4: resultados ----------
const RZ = window.HS;
const rzAll = (sel) => document.querySelectorAll(sel);
const RZ_REF = { SPYM: '6 4', AGG: '2 3', QQQM: '8 3 2 3', CFIETFIPSA: '6 4' };
const RZ_REF_NOMBRE = { SPYM: 'S&P 500 (SPYM)', CFIETFIPSA: 'IPSA (CFIETFIPSA)' };
const rzColor = (s, perfiles) => (s in RZ_REF ? (s === 'SPYM' || s === 'CFIETFIPSA' ? 'var(--color-fg)' : 'var(--color-fg-muted)') : RZ.colorPerfil(Math.max(0, perfiles.indexOf(s)), perfiles.length));
const rzWhere = (v) => String(v).replace(/%/g, '%25').replace(/&/g, '%26').replace(/=/g, '%3D');
const rzEl = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const rzMarca = (tag, txt, campo, serie, cls) => { const e = rzEl(tag, cls, txt); e.setAttribute('data-source', 'sim_resumen'); e.setAttribute('data-field', campo); e.setAttribute('data-where', `serie=${rzWhere(serie)}`); return e; };
const rzSw = (color) => { const i = rzEl('i', 'hs-sw'); i.style.backgroundColor = color; return i; };
function rzPosTip(tip, el, W, px, py) {
  const box = el.getBoundingClientRect(), sc = box.width / W, left = px * sc;
  tip.style('display', null);
  const tw = tip.node().offsetWidth;
  tip.style('top', `${py == null ? 8 : Math.max(0, py * sc - 10)}px`).style('left', `${left + 14 + tw > box.width ? Math.max(0, left - tw - 14) : left + 14}px`);
}
function rzEjeY(svg, y, fmt, ticks) {
  const g = svg.append('g');
  g.call(d3.axisLeft(y).ticks(ticks).tickFormat(fmt).tickSize(0)).select('.domain').remove();
  let w = 0; g.selectAll('text').each(function () { w = Math.max(w, this.getComputedTextLength()); });
  return { g, w: Math.ceil(w) + 10 };
}
const rzMejor = (rows) => rows.filter((d) => d.tipo === 'perfil' && d.ret_vol != null).sort((a, b) => b.ret_vol - a.ret_vol)[0];

dash.draw('r-lead', (el) => {
  const r = dash.data('sim_resumen'), s = dash.data('sim');
  el.replaceChildren();
  if (r.status !== 'ok' || s.status !== 'ok' || !s.data || !Array.isArray(r.data) || !r.data.length) { el.textContent = r.status === 'error' ? 'No se pudo completar la simulación.' : '—'; return; }
  const best = rzMejor(r.data), spy = r.data.find((d) => d.tipo === 'referencia' && d.serie in RZ_REF_NOMBRE);
  const m = s.data.meses;
  el.append(`Entre ${RZ.mesTexto(m[0])} y ${RZ.mesTexto(m.at(-1))} (${m.length} meses), `);
  if (!best) { el.append('ningún perfil tuvo meses suficientes para medir su volatilidad.'); return; }
  el.append(rzEl('b', null, best.serie), ' logró la mejor relación retorno/volatilidad: ');
  el.append(rzMarca('b', RZ.pct1(best.ret_anual), 'ret_anual', best.serie), ' anual con ', rzMarca('b', RZ.pct1(best.vol_anual), 'vol_anual', best.serie), ' de volatilidad');
  if (spy && spy.ret_anual != null) el.append(', frente a ', rzMarca('b', RZ.pct1(spy.ret_anual), 'ret_anual', spy.serie), ` anual del ${RZ_REF_NOMBRE[spy.serie]}.`); else el.append('.');
});

dash.draw('errores', (el) => {
  const s = dash.data('sim');
  el.replaceChildren();
  if (s.status !== 'ok' || !s.data || !s.data.errores.length) return;
  const por = {}; for (const e of s.data.errores) { const k = e.perfil || 'General'; (por[k] = por[k] || []).push(e); }
  el.textContent = 'Meses sin cartera por condiciones imposibles de cumplir: ' + Object.entries(por).map(([k, es]) => `${k}, ${es.length} ${es.length === 1 ? 'mes' : 'meses'} (${es[0].msg})`).join('; ') + '. Ajusta esos perfiles en el paso 3.';
});

dash.draw('kpis', (el) => {
  const r = dash.data('sim_resumen');
  el.replaceChildren();
  if (r.status !== 'ok' || !Array.isArray(r.data) || !r.data.length) { el.textContent = r.status === 'error' ? 'No se pudo simular.' : '—'; return; }
  const perf = r.data.filter((d) => d.tipo === 'perfil'), nombres = perf.map((d) => d.serie), best = rzMejor(r.data);
  el.dataset.n = String(perf.length);
  for (const d of perf) {
    const card = rzEl('article', 'hs-kpi' + (best && best.serie === d.serie ? ' is-best' : '')); card.id = 'kpi-' + d.serie.toLowerCase().replace(/\s+/g, '-');
    card.style.setProperty('--pf', rzColor(d.serie, nombres));
    const nm = rzEl('div', 'hs-kpi-name'); nm.append(rzEl('span', null, d.serie));
    if (best && best.serie === d.serie) nm.append(rzEl('span', 'hs-kpi-best', 'Mejor ret./vol.'));
    const big = rzMarca('div', RZ.pct1(d.ret_anual), 'ret_anual', d.serie, 'hs-kpi-big');
    const lbl = rzEl('div', 'hs-kpi-lbl', 'Retorno anualizado');
    const dl = document.createElement('dl');
    for (const [k, campo, fmt] of [['Volatilidad', 'vol_anual', RZ.pct1], ['Retorno / vol.', 'ret_vol', RZ.num2], ['Peor caída', 'peor_caida', RZ.pct1], ['Renta fija prom.', 'rf_promedio', RZ.pct0]]) {
      dl.append(rzEl('dt', null, k), rzMarca('dd', d[campo] == null ? '—' : fmt(d[campo]), campo, d.serie));
    }
    card.append(nm, big, lbl, dl); el.appendChild(card);
  }
});

dash.draw('tabla-resumen', (tb) => {
  const r = dash.data('sim_resumen');
  tb.replaceChildren();
  if (r.status !== 'ok' || !Array.isArray(r.data) || !r.data.length) { const td = tb.insertRow().insertCell(); td.colSpan = 9; td.textContent = r.status === 'error' ? 'No se pudo simular.' : '—'; return; }
  const nombres = r.data.filter((d) => d.tipo === 'perfil').map((d) => d.serie);
  for (const d of r.data) {
    const tr = tb.insertRow(); tr.setAttribute('data-key', encodeURIComponent(d.serie));
    if (d.tipo !== 'perfil') tr.className = 'hs-ref';
    const th = document.createElement('th'); th.scope = 'row'; th.append(rzSw(rzColor(d.serie, nombres)), document.createTextNode(d.serie)); tr.appendChild(th);
    for (const [v, fmt] of [[d.ret_anual, RZ.pct1], [d.vol_anual, RZ.pct1], [d.ret_vol, RZ.num2], [d.acumulado, RZ.pct1], [d.peor_caida, RZ.pct1], [d.rf_promedio, RZ.pct0], [d.rotacion, RZ.pct0], [d.sin_rebalanceo, (v) => `${v} de ${d.meses}`]]) {
      tr.insertCell().textContent = v == null ? '' : fmt(v);
    }
  }
});

dash.draw('g-rent', (el) => {
  const r = dash.data('sim_rent');
  el.replaceChildren();
  if (r.status !== 'ok' || !Array.isArray(r.data) || !r.data.length) { el.textContent = r.status === 'error' ? 'No se pudo simular.' : '—'; return; }
  const meses = Array.from(new Set(r.data.map((d) => d.mes))).sort();
  const series = Array.from(new Set(r.data.map((d) => d.serie)));
  const perfiles = series.filter((s) => !(s in RZ_REF));
  const W = Math.max(280, el.clientWidth), H = 320, m = { t: 12, r: 64, b: 28, l: 40 };
  const y = d3.scaleLinear().domain(d3.extent([0, ...r.data.map((d) => d.acumulado)])).nice().range([H - m.b, m.t]);
  const svg = d3.select(el).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', 'Rentabilidad acumulada simulada de cada perfil frente a SPYM, AGG y QQQM');
  const ay = rzEjeY(svg, y, RZ.pct0, 5); m.l = ay.w; ay.g.attr('transform', `translate(${m.l},0)`);
  const x = d3.scalePoint().domain(meses).range([m.l + 16, W - m.r]).padding(meses.length === 1 ? 0.5 : 0);
  svg.insert('g', ':first-child').attr('class', 'hs-gl').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', (d) => y(d)).attr('y2', (d) => y(d));
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--cds-chart-reference)');
  const paso = Math.max(1, Math.ceil(meses.length / Math.max(2, Math.floor((W - m.l) / 70))));
  const tx = meses.filter((_, i) => i % paso === 0);
  if (tx.at(-1) !== meses.at(-1)) { if (meses.length - 1 - meses.indexOf(tx.at(-1)) < paso) tx.pop(); tx.push(meses.at(-1)); }
  svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(tx).tickFormat(RZ.mesCorto).tickSizeOuter(0));
  const line = d3.line().x((d) => x(d.mes)).y((d) => y(d.acumulado));
  const finales = [];
  for (const s of series) {
    const pts = r.data.filter((d) => d.serie === s);
    const path = svg.append('path').datum(pts).attr('d', line).style('fill', 'none').style('stroke', rzColor(s, perfiles)).style('stroke-width', s in RZ_REF ? 1.5 : 2.5).style('stroke-linejoin', 'round');
    if (RZ_REF[s]) path.style('stroke-dasharray', RZ_REF[s]);
    if (meses.length === 1) svg.append('circle').attr('cx', x(meses[0])).attr('cy', y(pts[0].acumulado)).attr('r', 3.5).style('fill', rzColor(s, perfiles));
    if (pts.length) finales.push({ s, y: y(pts.at(-1).acumulado) });
  }
  // etiquetas al final de cada línea, separadas para que no choquen
  finales.sort((a, b) => a.y - b.y);
  for (let i = 1; i < finales.length; i++) if (finales[i].y - finales[i - 1].y < 12) finales[i].y = finales[i - 1].y + 12;
  svg.selectAll('text.fin').data(finales).join('text').attr('class', 'fin').attr('x', W - m.r + 6).attr('y', (f) => f.y + 4).text((f) => f.s.replace('Perfil ', 'P'));
  const leg = d3.select(el).append('ul').attr('class', 'hs-legend').style('margin-top', '8px');
  for (const s of series) {
    const li = leg.append('li');
    if (s in RZ_REF) li.append('i').attr('class', 'hs-ln').style('border-top-style', 'dashed').style('border-color', rzColor(s, perfiles));
    else li.append('i').attr('class', 'hs-sw').style('background-color', rzColor(s, perfiles));
    li.append('span').text(s in RZ_REF ? `${s} (referencia)` : s);
  }
  const guia = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-axis)').style('display', 'none');
  const tip = d3.select(el).append('div').attr('class', 'hs-tip').style('display', 'none');
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
    .on('pointermove', (ev) => {
      const [px] = d3.pointer(ev);
      const mm = meses[d3.minIndex(meses, (q) => Math.abs(x(q) - px))];
      guia.attr('x1', x(mm)).attr('x2', x(mm)).style('display', null);
      const filas = r.data.filter((d) => d.mes === mm).sort((a, b) => b.acumulado - a.acumulado);
      tip.node().replaceChildren();
      tip.append('div').attr('class', 'hs-tip-head').text(`Acumulado a ${RZ.mesTexto(mm)}`);
      for (const f of filas) {
        const row = tip.append('div').attr('class', 'hs-tip-row');
        const a = row.append('span'); a.append('i').attr('class', 'hs-sw').style('background-color', rzColor(f.serie, perfiles)); a.append('span').text(f.serie);
        row.append('span').text(RZ.pct1(f.acumulado));
      }
      rzPosTip(tip, el, W, x(mm));
    })
    .on('pointerleave', () => { guia.style('display', 'none'); tip.style('display', 'none'); });
});

dash.draw('g-scatter', (el) => {
  const r = dash.data('sim_resumen');
  el.replaceChildren();
  const rows = r.status === 'ok' && Array.isArray(r.data) ? r.data.filter((d) => d.vol_anual != null) : [];
  if (!rows.length) { el.textContent = r.status === 'error' ? 'No se pudo simular.' : '—'; return; }
  const perfiles = rows.filter((d) => d.tipo === 'perfil').map((d) => d.serie);
  const W = Math.max(280, el.clientWidth), H = 320, m = { t: 16, r: 70, b: 40, l: 40 };
  const x = d3.scaleLinear().domain([0, d3.max(rows, (d) => d.vol_anual) * 1.1]).nice();
  const y = d3.scaleLinear().domain(d3.extent([0, ...rows.map((d) => d.ret_anual)])).nice().range([H - m.b, m.t]);
  const svg = d3.select(el).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', 'Volatilidad y retorno anual de cada perfil y referencia');
  const ay = rzEjeY(svg, y, RZ.pct0, 5); m.l = ay.w; ay.g.attr('transform', `translate(${m.l},0)`);
  x.range([m.l + 8, W - m.r]);
  svg.insert('g', ':first-child').attr('class', 'hs-gl').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', (d) => y(d)).attr('y2', (d) => y(d));
  svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor((W - m.l) / 70))).tickFormat(RZ.pct0).tickSizeOuter(0));
  svg.append('text').attr('x', W - m.r).attr('y', H - 4).attr('text-anchor', 'end').text('Volatilidad anual →');
  svg.append('text').attr('x', m.l).attr('y', m.t - 4).text('↑ Retorno anual');
  // los perfiles unidos en orden
  const pf = rows.filter((d) => d.tipo === 'perfil');
  if (pf.length > 1) svg.append('path').datum(pf).attr('d', d3.line().x((d) => x(d.vol_anual)).y((d) => y(d.ret_anual))).style('fill', 'none').style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '3 3');
  const tip = d3.select(el).append('div').attr('class', 'hs-tip').style('display', 'none');
  const pts = svg.selectAll('g.pt').data(rows).join('g').attr('class', 'pt').attr('transform', (d) => `translate(${x(d.vol_anual)},${y(d.ret_anual)})`);
  pts.append('circle').attr('r', (d) => (d.tipo === 'perfil' ? 7 : 5)).style('fill', (d) => rzColor(d.serie, perfiles)).style('stroke', 'var(--color-panel)').style('stroke-width', 2)
    .on('pointerenter', (ev, d) => {
      tip.node().replaceChildren();
      tip.append('div').attr('class', 'hs-tip-head').text(d.serie);
      for (const [k, v] of [['Retorno anual', RZ.pct1(d.ret_anual)], ['Volatilidad anual', RZ.pct1(d.vol_anual)], ['Retorno / volatilidad', RZ.num2(d.ret_vol)], ['Peor caída', RZ.pct1(d.peor_caida)]]) { const row = tip.append('div').attr('class', 'hs-tip-row'); row.append('span').text(k); row.append('span').text(v); }
      rzPosTip(tip, el, W, x(d.vol_anual), y(d.ret_anual));
    })
    .on('pointerleave', () => tip.style('display', 'none'));
  const lab = rows.map((d) => ({ d, x: x(d.vol_anual) + 10, y: y(d.ret_anual) + 4 })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < lab.length; i++) for (let j = 0; j < i; j++) if (Math.abs(lab[i].x - lab[j].x) < 60 && Math.abs(lab[i].y - lab[j].y) < 13) lab[i].y = lab[j].y + 13;
  svg.selectAll('text.lab').data(lab).join('text').attr('class', 'lab').attr('x', (l) => l.x).attr('y', (l) => l.y).text((l) => l.d.serie);
});

dash.draw('perfil-ver', (el) => {
  const r = dash.data('sim_pesos');
  const perfiles = r.status === 'ok' && Array.isArray(r.data) ? Array.from(new Set(r.data.map((d) => d.perfil))) : [];
  if (!perfiles.includes(RZ.perfilVer)) RZ.perfilVer = perfiles.at(-1) || null;
  el.replaceChildren(...perfiles.map((p, i) => {
    const b = rzEl('button', 'hs-chip'); b.type = 'button';
    b.append(rzSw(RZ.colorPerfil(i, perfiles.length)), document.createTextNode(p));
    b.setAttribute('aria-pressed', String(p === RZ.perfilVer));
    b.onclick = () => { RZ.perfilVer = p; for (const n of ['perfil-ver', 'g-pesos', 'leyenda-pesos', 'g-clases', 'g-proximo', 'prox-estado']) dash.draw(n); };
    return b;
  }));
});

function rzDatosPesos() {
  const r = dash.data('sim_pesos');
  if (r.status !== 'ok' || !Array.isArray(r.data) || !RZ.perfilVer) return null;
  const rows = r.data.filter((d) => d.perfil === RZ.perfilVer);
  const meses = Array.from(new Set(r.data.map((d) => d.mes))).sort();
  const tot = {}; for (const d of rows) tot[d.etf] = (tot[d.etf] || 0) + d.peso;
  const conf = RZ.desdeParams();
  const etfs = Object.keys(tot).sort((a, b) => {
    const ca = RZ.clase(a, conf) === 'RF' ? 0 : 1, cb = RZ.clase(b, conf) === 'RF' ? 0 : 1;
    return ca - cb || tot[b] - tot[a];
  });
  // la renta variable usa la paleta en orden y la renta fija la repite atenuada
  const col = {}; let iRf = 0, iRv = 0;
  for (const t of etfs) col[t] = RZ.clase(t, conf) === 'RF' ? dash.colors.at(iRf++ % dash.colors.length) : dash.colors.at(iRv++ % dash.colors.length);
  return { rows, meses, etfs, conf, col };
}

dash.draw('leyenda-pesos', (ul) => {
  ul.replaceChildren();
  const D = rzDatosPesos(); if (!D) return;
  D.etfs.forEach((t) => { const li = document.createElement('li'); const sw = rzSw(D.col[t]); sw.style.opacity = RZ.clase(t, D.conf) === 'RF' ? '0.55' : '1'; li.append(sw, document.createTextNode(t)); ul.appendChild(li); });
});

dash.draw('g-pesos', (el) => {
  el.replaceChildren();
  const D = rzDatosPesos();
  if (!D) { el.textContent = '—'; return; }
  const W = Math.max(280, el.clientWidth), H = 300, m = { t: 10, r: 12, b: 28, l: 40 };
  const svg = d3.select(el).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', `Peso de cada ETF por mes en ${RZ.perfilVer}`);
  const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  const ay = rzEjeY(svg, y, RZ.pct0, 5); m.l = ay.w; ay.g.attr('transform', `translate(${m.l},0)`);
  const x = d3.scaleBand().domain(D.meses).range([m.l + 4, W - m.r]).padding(0.15);
  const paso = Math.max(1, Math.ceil(D.meses.length / Math.max(2, Math.floor((W - m.l) / 60))));
  svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(D.meses.filter((_, i) => i % paso === 0)).tickFormat(RZ.mesCorto).tickSizeOuter(0));
  const tip = d3.select(el).append('div').attr('class', 'hs-tip').style('display', 'none');
  for (const mes of D.meses) {
    let acc = 0;
    const filas = D.etfs.map((t) => ({ t, p: (D.rows.find((d) => d.mes === mes && d.etf === t) || {}).peso || 0 })).filter((f) => f.p > 0);
    const g = svg.append('g');
    for (const f of filas) {
      g.append('rect').attr('x', x(mes)).attr('width', x.bandwidth()).attr('y', y(acc + f.p)).attr('height', y(acc) - y(acc + f.p))
        .style('fill', D.col[f.t]).style('opacity', RZ.clase(f.t, D.conf) === 'RF' ? 0.55 : 1).style('stroke', 'var(--color-panel)').style('stroke-width', 0.5);
      acc += f.p;
    }
    g.append('rect').attr('x', x(mes)).attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('pointerenter', () => {
        tip.node().replaceChildren();
        tip.append('div').attr('class', 'hs-tip-head').text(`${RZ.perfilVer} · ${RZ.mesTexto(mes)}`);
        for (const f of filas.slice().sort((a, b) => b.p - a.p)) {
          const row = tip.append('div').attr('class', 'hs-tip-row');
          const a = row.append('span'); a.append('i').attr('class', 'hs-sw').style('background-color', D.col[f.t]).style('opacity', RZ.clase(f.t, D.conf) === 'RF' ? 0.55 : 1); a.append('span').text(f.t);
          row.append('span').text(RZ.pct0(f.p));
        }
        rzPosTip(tip, el, W, x(mes) + x.bandwidth() / 2);
      })
      .on('pointerleave', () => tip.style('display', 'none'));
  }
});

// ---------- portafolio para el próximo mes ----------
dash.draw('prox-mes', (el) => {
  const s = dash.data('sim');
  el.textContent = s.status === 'ok' && s.data && s.data.proximoMes ? RZ.mesTexto(s.data.proximoMes) : '—';
});
dash.draw('prox-datos', (el) => {
  const s = dash.data('sim');
  el.textContent = s.status === 'ok' && s.data && s.data.meses.length ? RZ.mesTexto(s.data.meses.at(-1)) : '—';
});
const rzProx = () => {
  const r = dash.data('sim_proximo');
  if (r.status !== 'ok' || !Array.isArray(r.data) || !RZ.perfilVer) return null;
  return r.data.filter((d) => d.perfil === RZ.perfilVer);
};
// cartera real del cliente (si se entró desde «Simular con Harry»): posiciones valorizadas + caja
function rzCartera() {
  const s = RZ.carteraSim;
  if (!s) return null;
  const r = dash.data('mis_carteras');
  if (r.status !== 'ok' || !Array.isArray(r.data)) return null;
  const c = r.data.find((x) => x.id === s.id);
  if (!c) return null;
  const moneda = RZ.desdeParams().moneda;
  if (moneda !== c.moneda) return { error: `La cartera ${c.nombre} está en ${c.moneda} y esta simulación en ${moneda}: no se puede comparar.` };
  const sim = dash.data('sim');
  const hasta = sim.status === 'ok' && sim.data && sim.data.meses.length ? sim.data.meses.at(-1) : null;
  const v = RZ.valorizar(c, hasta);
  if (v.status !== 'ok' && v.status !== 'vacia') return null;
  const caja = s.caja || 0, total = v.total + caja;
  if (!(total > 0)) return { error: `La cartera ${c.nombre} no tiene posiciones valorizadas ni caja: sube un CSV o ingresa un monto en caja.` };
  return { c, v, caja, total, hasta, pr: v.pr || RZ.precios(c.moneda) };
}
// filas de comparación Harry vs cartera: instrumento, peso objetivo, peso actual, montos y compra/venta
function rzComparar(filas, K) {
  const act = new Map(K.v.filas.map((f) => [f.ticker, f]));
  const tks = [...new Set([...filas.filter((f) => f.peso > 1e-9).map((f) => f.etf), ...act.keys()])];
  const rows = tks.map((t) => {
    const obj = (filas.find((f) => f.etf === t) || {}).peso || 0;
    const a = act.get(t);
    const valor = a ? a.valor : 0;
    const q = a ? { precio: a.precio } : RZ.precioDe(K.pr, t, K.hasta);
    const montoObj = obj * K.total, dif = montoObj - valor;
    return { t, obj, act: valor / K.total, valor, montoObj, dif, unidades: q && q.precio ? dif / q.precio : null };
  });
  if (K.caja > 0) rows.push({ t: 'Caja', caja: true, obj: 0, act: K.caja / K.total, valor: K.caja, montoObj: 0, dif: -K.caja, unidades: null });
  rows.sort((a, b) => (a.caja ? 1 : 0) - (b.caja ? 1 : 0) || b.obj - a.obj || b.act - a.act);
  const rot = rows.reduce((s, r) => s + Math.abs(r.obj - r.act), 0) / 2;
  return { rows, rot };
}

dash.draw('prox-estado', (el) => {
  const s = dash.data('sim'), filas = rzProx();
  el.replaceChildren();
  if (s.status !== 'ok' || !s.data || !filas) return;
  if (!filas.length) {
    const e = (s.data.erroresProximo || []).find((x) => x.perfil === RZ.perfilVer || !x.perfil);
    el.textContent = `Harry no pudo armar la cartera de ${RZ.perfilVer} para el próximo mes${e ? `: ${e.msg}` : '.'}`;
    return;
  }
  const n = filas.filter((f) => f.peso > 1e-9).length;
  const K = rzCartera();
  if (K && K.error) { el.textContent = K.error; return; }
  if (K) {
    const { rot } = rzComparar(filas, K);
    el.textContent = `${RZ.perfilVer} frente a la cartera ${K.c.nombre} (${RZ.monto(K.total, K.c.moneda)}${K.caja > 0 ? `, con ${RZ.monto(K.caja, K.c.moneda)} en caja` : ''}): Harry propone ${n} instrumentos; para llegar hay que mover ${RZ.pct0(rot)} del valor de la cartera (${RZ.monto(rot * K.total, K.c.moneda)}).`;
    return;
  }
  const rot = filas.reduce((a, f) => a + Math.abs(f.peso - f.peso_vigente), 0) / 2;
  if (filas[0].mantiene) el.textContent = `${RZ.perfilVer}: dentro de la banda de no-rebalanceo, Harry mantiene la cartera vigente (${n} instrumentos, sin operaciones).`;
  else el.textContent = `${RZ.perfilVer}: Harry rebalancea a ${n} instrumentos y cambia ${RZ.pct0(rot)} de la cartera.`;
});
dash.draw('g-proximo', (el) => {
  const filas = rzProx();
  el.replaceChildren();
  if (!filas || !filas.length) { el.textContent = '—'; return; }
  const conf = RZ.desdeParams();
  const grupoDe = (t) => RZ.GRUPOS.find((x) => x.id === RZ.grupo(t, conf)) || RZ.GRUPOS[0];
  const tb = rzEl('table', 'hs-table');
  const hr = tb.createTHead().insertRow();
  const body = tb.createTBody();
  const celdaCambio = (tr, d) => {
    const td = tr.insertCell();
    if (Math.abs(d) < 1e-9) td.textContent = '=';
    else { td.textContent = `${d > 0 ? '+' : '−'}${RZ.pct0(Math.abs(d))}`; td.className = d > 0 ? 'hs-up' : 'hs-down'; }
  };
  const K = rzCartera();
  if (K && !K.error) {
    // comparación con la cartera real del cliente
    const mon = K.c.moneda;
    for (const [h, l] of [['Instrumento', true], ['Clase', true], ['Peso Harry', false], ['Peso cartera', false], ['Cambio', false], ['Monto actual', false], ['Monto objetivo', false], ['Comprar / vender', false]]) hr.appendChild(rzEl('th', l ? 'hs-l' : null, h));
    const { rows } = rzComparar(filas, K);
    for (const r of rows) {
      const tr = body.insertRow();
      if (r.caja) tr.className = 'hs-caja-row';
      const g = r.caja ? null : grupoDe(r.t);
      const th = document.createElement('th'); th.scope = 'row';
      if (g) th.append(rzSw(g.color)); th.append(document.createTextNode(r.t)); tr.appendChild(th);
      const tdC = tr.insertCell(); tdC.className = 'hs-l'; tdC.textContent = r.caja ? 'Caja disponible' : g.nombre;
      const tdP = tr.insertCell(); tdP.textContent = r.obj > 1e-9 ? RZ.pct1(r.obj) : (r.caja ? '0%' : 'Sale'); if (r.obj > 1e-9) tdP.style.fontWeight = '600';
      tr.insertCell().textContent = r.act > 1e-9 ? RZ.pct1(r.act) : 'Entra';
      celdaCambio(tr, r.obj - r.act);
      tr.insertCell().textContent = r.valor > 0 ? RZ.monto(r.valor, mon) : '—';
      tr.insertCell().textContent = RZ.monto(r.montoObj, mon);
      const tdT = tr.insertCell();
      if (Math.abs(r.dif) < 0.5) tdT.textContent = '—';
      else {
        const u = r.unidades != null && isFinite(r.unidades) ? ` · ${r.dif > 0 ? 'comprar' : 'vender'} ≈ ${d3.format(',.0f')(Math.abs(r.unidades)).replace(/,/g, '.')} u.` : '';
        tdT.textContent = r.caja ? `Invertir ${RZ.monto(-r.dif, mon)}` : `${r.dif > 0 ? '+' : '−'}${RZ.monto(Math.abs(r.dif), mon)}${u}`;
        tdT.className = r.dif > 0 ? 'hs-up' : 'hs-down';
      }
    }
    const tf = tb.createTFoot().insertRow();
    const thT = document.createElement('th'); thT.textContent = 'Total'; tf.appendChild(thT);
    tf.insertCell(); tf.insertCell().textContent = '100%'; tf.insertCell().textContent = '100%'; tf.insertCell();
    tf.insertCell().textContent = RZ.monto(K.total, mon); tf.insertCell().textContent = RZ.monto(K.total, mon); tf.insertCell();
    el.appendChild(tb);
    const notas = [`Peso cartera: posiciones de ${RZ.mesTexto(K.v.mes || K.hasta)} valorizadas con precios de cierre de ${RZ.mesTexto(K.v.mesPrecio || K.hasta)}${K.caja > 0 ? ', más la caja' : ''}.`];
    if (K.v.sinPrecio && K.v.sinPrecio.length) notas.push(`Sin precio, fuera de la comparación: ${K.v.sinPrecio.join(', ')}.`);
    el.appendChild(rzEl('p', 'hs-note', notas.join(' ')));
    return;
  }
  // sin cartera: frente a la cartera vigente de la simulación
  for (const [h, l] of [['Instrumento', true], ['Nombre', true], ['Clase', true], ['Peso próximo mes', false], ['Peso vigente', false], ['Cambio', false]]) hr.appendChild(rzEl('th', l ? 'hs-l' : null, h));
  const orden = filas.slice().sort((a, b) => b.peso - a.peso || b.peso_vigente - a.peso_vigente);
  for (const f of orden) {
    const tr = body.insertRow();
    const g = grupoDe(f.etf);
    const th = document.createElement('th'); th.scope = 'row'; th.append(rzSw(g.color), document.createTextNode(f.etf)); tr.appendChild(th);
    const tdN = tr.insertCell(); tdN.className = 'hs-l'; tdN.textContent = RZ.nombre(f.etf);
    const tdC = tr.insertCell(); tdC.className = 'hs-l'; tdC.textContent = g.nombre;
    const tdP = tr.insertCell(); tdP.textContent = f.peso > 1e-9 ? RZ.pct0(f.peso) : 'Sale';
    if (f.peso > 1e-9) tdP.style.fontWeight = '600';
    tr.insertCell().textContent = f.peso_vigente > 1e-9 ? RZ.pct0(f.peso_vigente) : 'Entra';
    celdaCambio(tr, f.peso - f.peso_vigente);
  }
  el.appendChild(tb);
});

// matriz instrumento × perfil del próximo mes (para el PDF)
dash.draw('g-prox-todos', (el) => {
  const r = dash.data('sim_proximo');
  el.replaceChildren();
  if (r.status !== 'ok' || !Array.isArray(r.data) || !r.data.length) { el.textContent = '—'; return; }
  const conf = RZ.desdeParams();
  const perfiles = Array.from(new Set(r.data.map((d) => d.perfil)));
  const filas = r.data.filter((d) => d.peso > 1e-9);
  const etfs = Array.from(new Set(filas.map((d) => d.etf)));
  const orden = RZ.GRUPOS.map((g) => g.id);
  etfs.sort((a, b) => orden.indexOf(RZ.grupo(a, conf)) - orden.indexOf(RZ.grupo(b, conf)) || (a < b ? -1 : 1));
  const peso = (e, p) => (filas.find((d) => d.etf === e && d.perfil === p) || {}).peso || 0;
  const sc = document.createElement('div'); sc.className = 'hs-scroll';
  const tb = document.createElement('table'); tb.className = 'hs-table';
  const hr = tb.createTHead().insertRow();
  for (const h of ['Instrumento', 'Clase', ...perfiles]) { const th = document.createElement('th'); th.textContent = h; if (h === 'Clase') th.className = 'hs-l'; hr.appendChild(th); }
  const body = tb.createTBody();
  for (const e of etfs) {
    const tr = body.insertRow();
    const g = RZ.GRUPOS.find((x) => x.id === RZ.grupo(e, conf)) || RZ.GRUPOS[0];
    const th = document.createElement('th'); th.scope = 'row'; th.append(rzSw(g.color), document.createTextNode(e)); tr.appendChild(th);
    const tdC = tr.insertCell(); tdC.className = 'hs-l'; tdC.textContent = g.nombre;
    for (const p of perfiles) { const v = peso(e, p); tr.insertCell().textContent = v > 1e-9 ? RZ.pct0(v) : ''; }
  }
  const tf = tb.createTFoot().insertRow();
  const thT = document.createElement('th'); thT.textContent = 'Total'; tf.appendChild(thT); tf.insertCell();
  for (const p of perfiles) tf.insertCell().textContent = RZ.pct0(filas.filter((d) => d.perfil === p).reduce((a, d) => a + d.peso, 0));
  sc.appendChild(tb); el.appendChild(sc);
});

// ---------- composición por clase de activo ----------
dash.draw('leyenda-clases', (ul) => {
  ul.replaceChildren();
  for (const g of RZ.GRUPOS) { const li = document.createElement('li'); li.append(rzSw(g.color), document.createTextNode(g.nombre)); ul.appendChild(li); }
});

dash.draw('g-clases', (el) => {
  el.replaceChildren();
  const r = dash.data('sim_clases');
  if (r.status !== 'ok' || !Array.isArray(r.data) || !RZ.perfilVer) { el.textContent = r.status === 'error' ? 'No se pudo simular.' : '—'; return; }
  const rows = r.data.filter((d) => d.perfil === RZ.perfilVer);
  const meses = Array.from(new Set(r.data.map((d) => d.mes))).sort();
  const peso = (mes, cl) => (rows.find((d) => d.mes === mes && d.clase === cl) || {}).peso || 0;
  const W = Math.max(280, el.clientWidth), H = 240, m = { t: 10, r: 12, b: 28, l: 40 };
  const svg = d3.select(el).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', `Peso de renta fija, renta variable, temática y commodities por mes en ${RZ.perfilVer}`);
  const y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  const ay = rzEjeY(svg, y, RZ.pct0, 5); m.l = ay.w; ay.g.attr('transform', `translate(${m.l},0)`);
  const x = d3.scaleBand().domain(meses).range([m.l + 4, W - m.r]).padding(0.18);
  const paso = Math.max(1, Math.ceil(meses.length / Math.max(2, Math.floor((W - m.l) / 60))));
  svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(meses.filter((_, i) => i % paso === 0)).tickFormat(RZ.mesCorto).tickSizeOuter(0));
  const tip = d3.select(el).append('div').attr('class', 'hs-tip').style('display', 'none');
  for (const mes of meses) {
    let acc = 0;
    const filas = RZ.GRUPOS.map((g) => ({ g, p: peso(mes, g.id) })).filter((f) => f.p > 0);
    const gg = svg.append('g');
    for (const f of filas) {
      gg.append('rect').attr('x', x(mes)).attr('width', x.bandwidth()).attr('y', y(acc + f.p)).attr('height', Math.max(0, y(acc) - y(acc + f.p)))
        .style('fill', f.g.color).style('stroke', 'var(--color-panel)').style('stroke-width', 0.75);
      acc += f.p;
    }
    gg.append('rect').attr('x', x(mes)).attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('pointerenter', () => {
        tip.node().replaceChildren();
        tip.append('div').attr('class', 'hs-tip-head').text(`${RZ.perfilVer} · ${RZ.mesTexto(mes)}`);
        for (const f of filas) {
          const row = tip.append('div').attr('class', 'hs-tip-row');
          const a = row.append('span'); a.append('i').attr('class', 'hs-sw').style('background-color', f.g.color); a.append('span').text(f.g.nombre);
          row.append('span').text(RZ.pct0(f.p));
        }
        rzPosTip(tip, el, W, x(mes) + x.bandwidth() / 2);
      })
      .on('pointerleave', () => tip.style('display', 'none'));
  }
});

// ---------- resumen de la configuración simulada ----------
dash.draw('ficha', (el) => {
  const c = RZ.desdeParams();
  const pr = RZ.precios(c.moneda);
  const tickers = pr.status === 'ok' ? pr.tickers : [];
  const sel = (c.etfs || tickers).filter((t) => tickers.includes(t));
  const wrap = rzEl('div', 'hs-fx');

  // universo
  const bU = rzEl('div', 'hs-fx-block');
  const hU = rzEl('h4'); hU.append('Universo ', rzEl('span', 'hs-fx-count', `${sel.length} instrumentos · ${c.moneda}`)); bU.appendChild(hU);
  for (const g of RZ.GRUPOS) {
    const lista = sel.filter((t) => RZ.grupo(t, c) === g.id);
    if (!lista.length) continue;
    const row = rzEl('div', 'hs-fx-group'); row.style.setProperty('--dot', g.color);
    const lab = rzEl('div', 'hs-fx-glabel'); lab.append(rzEl('i', 'hs-dot'), rzEl('span', null, g.nombre), rzEl('b', null, String(lista.length)));
    const chips = rzEl('div', 'hs-fx-tickers');
    for (const t of lista) { const ch = rzEl('span', 'hs-tk', t); ch.title = RZ.nombre(t); chips.appendChild(ch); }
    row.append(lab, chips); bU.appendChild(row);
  }

  // reglas
  const bR = rzEl('div', 'hs-fx-block');
  bR.appendChild(rzEl('h4', null, 'Reglas del fondo'));
  const stats = rzEl('div', 'hs-fx-stats');
  const s = dash.data('sim');
  const periodo = s.status === 'ok' && s.data && s.data.meses.length ? `${RZ.mesCorto(s.data.meses[0])} – ${RZ.mesCorto(s.data.meses.at(-1))}` : RZ.mesCorto(c.desde);
  for (const [v, k] of [[c.moneda === 'CLP' ? 'CLP' : 'USD', 'Moneda'], [String(c.maxNombres), 'ETF máx. por cartera'], [RZ.pct0(c.maxEtf), 'Peso máx. por ETF'], [RZ.pct0(c.maxTem), 'Peso máx. temático'], [RZ.pct0(c.maxCmdEtf ?? c.maxTem), 'Peso máx. commodity'], [RZ.pct0(c.step), 'Step de pesos'], [`${c.historia / 12} ${c.historia === 12 ? 'año' : 'años'}`, 'Ventana de historia'], [RZ.pctBanda(c.banda), 'Banda de no-rebalanceo'], [periodo, 'Período simulado']]) {
    const t = rzEl('div', 'hs-fx-stat'); t.append(rzEl('b', null, v), rzEl('span', null, k)); stats.appendChild(t);
  }
  bR.appendChild(stats);

  // perfiles
  const bP = rzEl('div', 'hs-fx-block hs-fx-wide');
  bP.appendChild(rzEl('h4', null, 'Perfiles'));
  const sc = rzEl('div', 'hs-scroll');
  const tb = rzEl('table', 'hs-table hs-fx-table');
  const thead = tb.createTHead().insertRow();
  for (const [h, l] of [['Perfil', true], ['Renta fija', true], ['Aversión al riesgo', true], ['Mín. RV no temática', false], ['Máx. RV no temática', false], ['Máx. commodities', false], ['Instrumento fijo', true]]) thead.appendChild(rzEl('th', l ? 'hs-l' : null, h));
  const body = tb.createTBody();
  for (let i = 0; i < c.nPerfiles; i++) {
    const tr = body.insertRow();
    const th = rzEl('th'); th.scope = 'row'; th.append(rzSw(RZ.colorPerfil(i, c.nPerfiles)), document.createTextNode(`Perfil ${i + 1}`)); tr.appendChild(th);
    const lo = c.minRf[i] ?? 0, hi = c.maxRf[i] ?? 1;
    const tdRf = tr.insertCell(); tdRf.className = 'hs-l';
    const bar = rzEl('span', 'hs-fx-bar'); const iRng = rzEl('i', 'hs-rf-rng'); iRng.style.width = `${hi * 100}%`; const iMin = rzEl('i', 'hs-rf-min'); iMin.style.width = `${lo * 100}%`; bar.append(iRng, iMin);
    const cell = rzEl('span', 'hs-fx-rf'); cell.append(bar, rzEl('span', null, lo === hi ? RZ.pct0(lo) : `${RZ.pct0(lo)}–${RZ.pct0(hi)}`)); tdRf.appendChild(cell);
    const av = c.aversion[i] ?? 'mv';
    const tdA = tr.insertCell(); tdA.className = 'hs-l'; tdA.textContent = av === 'mv' ? 'Mínima varianza' : `λ ${String(av).replace('.', ',')}`;
    tr.insertCell().textContent = RZ.pct0(c.minNt[i] ?? 0);
    const mxNt = (c.maxNt || [])[i] ?? 1;
    tr.insertCell().textContent = mxNt >= 1 - 1e-9 ? 'Sin límite' : RZ.pct0(mxNt);
    tr.insertCell().textContent = RZ.pct0((c.maxCmd || [])[i] ?? 1);
    const fj = (c.fijo || [])[i];
    const tdF = tr.insertCell(); tdF.className = 'hs-l';
    tdF.textContent = fj ? `${fj} ≥ ${RZ.pct0((c.fijoMin || [])[i] ?? 0)}` : '—';
  }
  sc.appendChild(tb); bP.appendChild(sc);

  wrap.append(bU, bR, bP);
  el.replaceChildren(wrap);
});

// ---------- guardar y abrir simulaciones (cada persona ve solo las suyas) ----------
const RZ_GUARDADAS = 'harry/simulaciones';
const rzFecha = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${d.getDate()} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][d.getMonth()]} ${d.getFullYear()}`; };
const rzMsg = (ok) => {
  rzAll('#hs-guardado-ok').forEach((p) => { p.hidden = ok !== true; });
  rzAll('#hs-guardado-err').forEach((p) => { p.hidden = ok !== false; });
};
rzAll('#hs-form-guardar').forEach((f) => f.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  rzMsg(null);
  const s = dash.data('sim'), r = dash.data('sim_resumen');
  if (s.status !== 'ok' || !s.data || r.status !== 'ok' || !Array.isArray(r.data)) { rzMsg(false); return; }
  const c = RZ.desdeParams(), best = rzMejor(r.data), m = s.data.meses || [];
  const inp = f.querySelector('#hs-nombre-sim');
  const nombre = (inp && inp.value.trim()) || `Simulación ${c.moneda} · ${c.nPerfiles} ${c.nPerfiles === 1 ? 'perfil' : 'perfiles'}`;
  const row = {
    nombre, guardada: new Date().toISOString(), moneda: c.moneda, perfiles: c.nPerfiles,
    desde: m[0] || c.desde || null, hasta: m.at(-1) || null,
    mejor_perfil: best ? best.serie : null, mejor_ret: best ? best.ret_anual : null, mejor_vol: best ? best.vol_anual : null,
    condiciones: JSON.stringify(Object.fromEntries(RZ.CLAVES.map((k) => [k, c[k] === undefined ? null : c[k]]))),
  };
  // los filtros exactos de esta simulación y su resultado, para abrirla después sin volver a calcular
  const p = dash.params();
  row.params = JSON.stringify(Object.fromEntries(RZ.CLAVES.map((k) => [k, p[k] === undefined ? null : p[k]])));
  row.firma = s.data.firma || null;
  const res = JSON.stringify(s.data);
  if (res.length < 200000) row.resultado = res;
  const btn = f.querySelector('button[type="submit"]');
  if (btn) btn.disabled = true;
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    await db.collection(`data/users/${await user.id()}/${RZ_GUARDADAS}`).add(row);
    if (inp) inp.value = '';
    RZ.simNombre = nombre;
    dash.draw('bc-sim');
    f.hidden = true;
    rzMsg(true);
  } catch { rzMsg(false); }
  if (btn) btn.disabled = false;
}));

// abrir: carga las condiciones guardadas en los pasos 1 a 4 y vuelve a simular
function rzAbrir(fila) {
  let c;
  try { c = typeof fila.condiciones === 'string' ? JSON.parse(fila.condiciones) : fila.condiciones; } catch { return; }
  if (!c || typeof c !== 'object') return;
  // una simulación guardada se abre sin cartera de cliente
  RZ.carteraSim = null;
  rzAll('#cartera-simulada').forEach((e) => { e.hidden = true; });
  const d = RZ.draft;
  for (const k of RZ.CLAVES) if (c[k] !== undefined && c[k] !== null) d[k] = RZ.copia(c[k]);
  d.etfs = Array.isArray(c.etfs) ? c.etfs : null;
  RZ.cargarCampos();
  RZ.npOk = true;
  for (const n of ['universo', 'u-cuenta', 'desde', 'perfiles', 'resumen']) dash.draw(n);
  rzMsg(null);
  RZ.simNombre = fila.nombre || null;
  // con resultado guardado: va directo a resultados y los muestra sin volver a simular
  let params = null, guardado = null;
  try { params = fila.params ? JSON.parse(fila.params) : null; guardado = fila.resultado ? JSON.parse(fila.resultado) : null; } catch { params = null; guardado = null; }
  if (params && guardado && typeof params === 'object') {
    RZ.cache = { [RZ.firma(params)]: guardado };
    RZ.simulado = true; RZ.maxPaso = 4; RZ.perfilVer = null;
    dash.setParams(params);
    if (RZ.ir) RZ.ir('simulador', { paso: 4 });
    return;
  }
  if (RZ.ir) RZ.ir('simulador', { paso: 3 });
  RZ.simular();
}
RZ.abrir = rzAbrir;

dash.draw('guardadas', (el) => {
  const g = dash.data('guardadas');
  el.replaceChildren();
  if (g.status !== 'ok') {
    el.appendChild(rzEl('p', 'hs-note', g.status === 'loading' ? 'Cargando…' : g.status === 'error' ? 'No se pudieron cargar tus simulaciones guardadas.' : '—'));
    return;
  }
  const filas = (Array.isArray(g.data) ? g.data : []).slice().sort((a, b) => String(b.guardada || '').localeCompare(String(a.guardada || '')));
  if (!filas.length) { el.appendChild(RZ.vacio({ icono: 'simulacion', titulo: 'Aún no has guardado simulaciones', texto: 'Harry arma el portafolio con tus reglas. Guárdalo desde sus resultados para verlo aquí.', boton: { texto: 'Nueva simulación', accion: () => RZ.nueva() } })); return; }
  const ca = dash.data('carteras'), cartas = ca.status === 'ok' && Array.isArray(ca.data) ? ca.data : null;
  const grid = rzEl('div', 'hs-sv-grid');
  for (const f of filas) grid.appendChild(rzTarjetaSim(f, cartas));
  el.appendChild(grid);
});

// eliminar una simulación guardada (solo las propias)
async function rzEliminar(f, b) {
  if (b) b.disabled = true;
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    await db.doc(`data/users/${await user.id()}/${RZ_GUARDADAS}/${f.id}`).delete();
    RZ.borrando = null; RZ.borrarErr = null;
  } catch { RZ.borrarErr = f.id; }
  dash.draw('guardadas');
}

// ---------- tarjeta de una simulación guardada ----------
const RZ_PERF = ['Conservador', 'Moderado', 'Balanceado', 'Crecimiento', 'Agresivo'];
const rzRango = (a, b) => (Math.abs(a - b) < 0.0005 ? RZ.pct1(a) : `${RZ.pct1(a)} a ${RZ.pct1(b)}`);
function rzTarjetaSim(f, cartas) {
  let c = null, res = null;
  try { c = f.condiciones ? JSON.parse(f.condiciones) : null; } catch { c = null; }
  try { res = f.resultado ? JSON.parse(f.resultado) : null; } catch { res = null; }
  const filas = res && Array.isArray(res.resumen) ? res.resumen : [];
  const perf = filas.filter((r) => r.tipo === 'perfil');
  const ref = filas.find((r) => r.tipo === 'referencia' && (r.serie === 'SPYM' || r.serie === 'CFIETFIPSA'));
  const per = Number(f.perfiles) || perf.length;
  const card = rzEl('article', 'hs-sv');
  // cabecera
  const head = rzEl('div', 'hs-sv-head');
  const t = rzEl('div', 'hs-sv-t');
  t.append(rzEl('h3', null, f.nombre || 'Simulación sin nombre'), rzEl('span', 'hs-note', f.guardada ? `Guardada el ${rzFecha(f.guardada)}` : ''));
  const btn = rzEl('button', 'hs-btn hs-small', 'Abrir'); btn.type = 'button';
  btn.disabled = !f.condiciones; btn.onclick = () => rzAbrir(f);
  const acc = rzEl('div', 'hs-sv-acc');
  if (RZ.borrando === f.id) {
    // confirmación en la misma tarjeta
    acc.appendChild(rzEl('span', 'hs-note', RZ.borrarErr === f.id ? 'No se pudo eliminar.' : '¿Eliminar?'));
    const si = rzEl('button', 'hs-btn hs-small hs-danger', 'Eliminar'); si.type = 'button';
    si.onclick = () => rzEliminar(f, si);
    const no = rzEl('button', 'hs-btn hs-small', 'Cancelar'); no.type = 'button';
    no.onclick = () => { RZ.borrando = null; RZ.borrarErr = null; dash.draw('guardadas'); };
    acc.append(si, no);
  } else {
    const del = rzEl('button', 'hs-icon-btn', null); del.type = 'button';
    del.title = 'Eliminar simulación'; del.setAttribute('aria-label', `Eliminar ${f.nombre || 'simulación'}`);
    del.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7l1 12.5h9l1-12.5"/><path d="M10 11v5"/><path d="M14 11v5"/></svg>';
    del.onclick = () => { RZ.borrando = f.id; RZ.borrarErr = null; dash.draw('guardadas'); };
    acc.append(btn, del);
  }
  head.append(t, acc);
  card.appendChild(head);
  // condiciones clave
  const chips = rzEl('div', 'hs-sv-chips');
  const nUniv = c ? (Array.isArray(c.etfs) ? c.etfs.length : ['rf', 'nt', 'tem', 'cmd'].reduce((a, k) => a + (Array.isArray(c[k]) ? c[k].length : 0), 0)) : null;
  for (const x of [f.moneda, per ? `${per} ${per === 1 ? 'perfil' : 'perfiles'}` : null, f.desde && f.hasta ? `${RZ.mesCorto(String(f.desde))} – ${RZ.mesCorto(String(f.hasta))}` : null,
    nUniv ? `${nUniv} instrumentos` : null, c && c.maxNombres ? `máx. ${c.maxNombres} por cartera` : null, c && c.step ? `step ${RZ.pct0(c.step)}` : null, c && c.historia ? `${c.historia / 12} ${c.historia === 12 ? 'año' : 'años'} de historia` : null].filter(Boolean)) chips.appendChild(rzEl('span', 'hs-sv-chip', x));
  card.appendChild(chips);
  // resultados por perfil
  if (perf.length) {
    const ret = perf.map((r) => r.ret_anual), vol = perf.map((r) => r.vol_anual).filter((v) => v != null), dd = perf.map((r) => r.peor_caida).filter((v) => v != null);
    const best = perf.slice().sort((a, b) => b.ret_anual - a.ret_anual)[0];
    const kp = rzEl('div', 'hs-sv-kpis');
    const k = (lbl, val, sub) => { const d = rzEl('div', 'hs-sv-k'); d.append(rzEl('span', 'hs-note', lbl), rzEl('b', null, val)); if (sub) d.appendChild(rzEl('span', 'hs-note', sub)); kp.appendChild(d); };
    k('Retorno anual', rzRango(d3.min(ret), d3.max(ret)), 'del perfil más bajo al más alto');
    if (vol.length) k('Volatilidad', rzRango(d3.min(vol), d3.max(vol)));
    if (dd.length) k('Peor caída', `hasta ${RZ.pct1(d3.min(dd))}`);
    if (ref && ref.ret_anual != null) { const dif = best.ret_anual - ref.ret_anual; k(`vs ${ref.serie === 'SPYM' ? 'S&P 500' : 'IPSA'}`, `${dif >= 0 ? '+' : '−'}${RZ.pct1(Math.abs(dif)).replace('%', '')} pts`, `${best.serie} ${RZ.pct1(best.ret_anual)} vs ${RZ.pct1(ref.ret_anual)}`); }
    card.appendChild(kp);
    // barras de retorno por perfil
    const W = 320, H = 54, bw = W / perf.length;
    const hi = Math.max(0.0001, d3.max(ret, (v) => Math.abs(v)));
    const svg = d3.select(card).append('svg').attr('class', 'hs-sv-bars').attr('viewBox', `0 0 ${W} ${H + 14}`).attr('preserveAspectRatio', 'none').attr('role', 'img')
      .attr('aria-label', `Retorno anual por perfil: ${perf.map((r) => `${r.serie} ${RZ.pct1(r.ret_anual)}`).join(', ')}`);
    perf.forEach((r, i) => {
      const h = Math.max(2, (Math.abs(r.ret_anual) / hi) * H);
      svg.append('rect').attr('x', i * bw + 3).attr('width', bw - 6).attr('y', H - h).attr('height', h).attr('rx', 3)
        .style('fill', r.ret_anual < 0 ? 'var(--color-bad)' : RZ.colorPerfil(i, perf.length)).append('title').text(`${r.serie}: ${RZ.pct1(r.ret_anual)} anual, volatilidad ${r.vol_anual == null ? '—' : RZ.pct1(r.vol_anual)}`);
      svg.append('text').attr('x', i * bw + bw / 2).attr('y', H + 12).attr('text-anchor', 'middle').text(r.serie.replace('Perfil ', 'P'));
    });
  } else if (f.mejor_perfil && isFinite(Number(f.mejor_ret)) && f.mejor_ret !== null) {
    card.appendChild(rzEl('p', 'hs-note', `Mejor retorno/volatilidad: ${f.mejor_perfil}, ${RZ.pct1(Number(f.mejor_ret))} anual con ${RZ.pct1(Number(f.mejor_vol))} de volatilidad. Ábrela y vuelve a guardarla para ver el detalle por perfil.`));
  }
  // clientes que hoy tienen estrategias Harry en la moneda de esta simulación
  const pie = rzEl('div', 'hs-sv-cli');
  if (!cartas) pie.appendChild(rzEl('span', 'hs-note', 'Cargando clientes…'));
  else {
    const mias = cartas.filter((r) => r.moneda === f.moneda);
    const ids = new Set(mias.map((r) => String(r.cliente_id)));
    const monto = d3.sum(mias, (r) => Number(r.monto) || 0);
    const t2 = rzEl('div', 'hs-sv-cli-t');
    t2.append(rzEl('b', null, `${ids.size} ${ids.size === 1 ? 'cliente' : 'clientes'}`), rzEl('span', 'hs-note', ` con estrategias Harry en ${f.moneda} · ${RZ.monto ? RZ.monto(monto, f.moneda) : monto}`));
    pie.appendChild(t2);
    const pc = rzEl('div', 'hs-sv-chips');
    RZ_PERF.forEach((p, i) => {
      const n = new Set(mias.filter((r) => String(r.portafolio).includes(p)).map((r) => String(r.cliente_id))).size;
      if (!n) return;
      const ch = rzEl('span', 'hs-pchip', `${p} · ${n}`); ch.style.setProperty('--pf', RZ.colorPerfil(i, RZ_PERF.length)); pc.appendChild(ch);
    });
    pie.appendChild(pc);
  }
  card.appendChild(pie);
  return card;
}

// ---------- estrategias Harry asignadas a clientes ----------
dash.draw('estrategias', (el) => {
  el.replaceChildren();
  const ca = dash.data('carteras'), cl = dash.data('clientes');
  if (ca.status !== 'ok' || !Array.isArray(ca.data)) { el.appendChild(rzEl('p', 'hs-note', ca.status === 'error' ? 'No se pudieron cargar las estrategias.' : 'Cargando…')); return; }
  const nom = new Map((cl.status === 'ok' && Array.isArray(cl.data) ? cl.data : []).map((c) => [String(c.cliente_id), c.nombre]));
  const g = new Map();
  for (const r of ca.data) { const k = r.portafolio; const o = g.get(k) || { k, moneda: r.moneda, filas: [] }; o.filas.push(r); g.set(k, o); }
  const perfIdx = (k) => { const i = RZ_PERF.findIndex((p) => String(k).includes(p)); return i < 0 ? 99 : i; };
  const lista = [...g.values()].sort((a, b) => a.moneda.localeCompare(b.moneda) * -1 || perfIdx(a.k) - perfIdx(b.k));
  const maxN = d3.max(lista, (x) => new Set(x.filas.map((r) => String(r.cliente_id))).size) || 1;
  const sc = rzEl('div', 'hs-scroll'), tb = rzEl('table', 'hs-table');
  const hr = tb.createTHead().insertRow();
  for (const [h, l] of [['Estrategia', true], ['Clientes', true], ['Monto asignado', false], ['Rentabilidad 12 meses', false], ['Quiénes', true]]) hr.appendChild(rzEl('th', l ? 'hs-l' : null, h));
  const body = tb.createTBody();
  for (const x of lista) {
    const ids = [...new Set(x.filas.map((r) => String(r.cliente_id)))];
    const tr = body.insertRow();
    const th = rzEl('th', 'hs-l'); th.scope = 'row';
    const i = perfIdx(x.k);
    th.append(rzSw(i < 99 ? RZ.colorPerfil(i, RZ_PERF.length) : 'var(--color-fg-muted)'), document.createTextNode(x.k)); tr.appendChild(th);
    const tdN = tr.insertCell(); tdN.className = 'hs-l';
    const bar = rzEl('span', 'hs-est-n'); const bi = rzEl('i'); bi.style.width = `${(ids.length / maxN) * 100}%`; bar.appendChild(bi);
    tdN.append(rzEl('b', null, String(ids.length)), bar);
    tr.insertCell().textContent = RZ.monto ? RZ.monto(d3.sum(x.filas, (r) => Number(r.monto) || 0), x.moneda) : '';
    const rent = d3.mean(x.filas, (r) => Number(r.rent_12m));
    tr.insertCell().textContent = rent == null || !isFinite(rent) ? '—' : RZ.pct1(rent);
    const tdQ = tr.insertCell(); tdQ.className = 'hs-l hs-est-q';
    tdQ.textContent = ids.map((id) => nom.get(id) || id).join(', ');
  }
  sc.appendChild(tb); el.appendChild(sc);
  const tot = new Set(ca.data.map((r) => String(r.cliente_id))).size;
  el.appendChild(rzEl('p', 'hs-note', `${lista.length} estrategias en ${tot} clientes. Un cliente puede tener más de una. Datos de ejemplo.`));
});

