// ---------- acciones de los agentes: cada respuesta termina en acciones concretas, con confirmación ----------
// El agente propone (agendar contacto, generar propuesta, preparar rebalanceo, informe PDF, enviar a asesores),
// el usuario confirma y queda registro en «acciones». En la maqueta nada sale de la plataforma.
(function (HS) {
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const svg = (html) => { const s = el('span'); s.innerHTML = html; return s.firstChild; };
  const ICO = {
    contacto: '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    propuesta: '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4M10 13h5M10 16.5h5"/></svg>',
    rebalanceo: '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
    pdf: '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/></svg>',
    notificar: '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M21 4 10 15M21 4l-6.5 16-3-7-7-3z"/></svg>',
    ok: '<svg class="hs-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  };
  const ASESORES_MAX = 6;
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const fecha = (d) => d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
  const proxDiaHabil = (k) => { const d = new Date(); let n = 0; while (n < k) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n++; } return d; };

  // ---------- qué acciones ofrece cada respuesta ----------
  // ctx: { agente: 'clientes' | 'mercados', afectados: [{ id, nombre, asesor, motivo, accion, cambios: [{ de, a }] }] }
  function acciones(msg, ctx) {
    const out = [];
    const af = ctx.afectados || [];
    if (ctx.agente === 'clientes' && af.length) {
      out.push({ id: 'contacto', label: `Agendar contacto (${af.length})` });
      out.push({ id: 'propuesta', label: `Generar propuesta (${af.length})` });
      const reb = af.filter((a) => a.cambios && a.cambios.length);
      if (reb.length) out.push({ id: 'rebalanceo', label: `Preparar rebalanceo (${reb.length})` });
    }
    if (ctx.agente === 'mercados') out.push({ id: 'notificar', label: 'Enviar a los asesores' });
    out.push({ id: 'pdf', label: 'Crear informe PDF' });
    return out;
  }

  // ---------- detalle de lo que se va a hacer ----------
  function plan(id, msg, ctx) {
    const af = ctx.afectados || [];
    const cuando = fecha(proxDiaHabil(2));
    if (id === 'contacto') return {
      titulo: `Agendar ${plural(af.length, 'contacto', 'contactos')}`,
      texto: `Harry crea una tarea de contacto para el asesor de cada cliente, con fecha el ${cuando} y el motivo detectado.`,
      items: af.map((a) => `${a.asesor || 'Sin asesor'} · ${a.nombre}: ${a.motivo || 'revisión de cartera'}`),
      hecho: (n) => `${plural(n, 'tarea de contacto creada', 'tareas de contacto creadas')} para el ${cuando}`,
    };
    if (id === 'propuesta') return {
      titulo: `Generar ${plural(af.length, 'propuesta', 'propuestas')}`,
      texto: 'Harry prepara un borrador de propuesta por cliente, con el diagnóstico y la recomendación. Quedan como borrador para que el asesor las revise antes de enviarlas.',
      items: af.map((a) => `${a.nombre}: ${a.accion || 'revisión de cartera y ajuste a su perfil'}`),
      hecho: (n) => `${plural(n, 'borrador de propuesta listo', 'borradores de propuesta listos')} para revisión del asesor`,
    };
    if (id === 'rebalanceo') {
      const reb = af.filter((a) => a.cambios && a.cambios.length);
      return {
        titulo: `Preparar ${plural(reb.length, 'rebalanceo', 'rebalanceos')}`,
        texto: 'Harry arma las órdenes para llevar cada cartera a la estrategia de su perfil. Quedan pendientes de aprobación: no se ejecuta ninguna orden sin que la confirmes.',
        items: reb.flatMap((a) => a.cambios.map((c) => `${a.nombre}: ${c.de} → ${c.a}`)),
        hecho: (n) => `${plural(n, 'rebalanceo preparado', 'rebalanceos preparados')} · pendientes de aprobación`,
      };
    }
    if (id === 'notificar') {
      const as = [...new Set(((window.dash.data('clientes') || {}).data || []).map((c) => c.asesor).filter(Boolean))];
      return {
        titulo: 'Enviar a los asesores',
        texto: `Harry comparte este análisis con ${plural(as.length || 4, 'asesor', 'asesores')} para que lo usen en sus conversaciones con clientes.`,
        items: as.length ? as : ['Todos los asesores'],
        hecho: () => `Análisis enviado a ${plural(as.length || 4, 'asesor', 'asesores')}`,
      };
    }
    return {
      titulo: 'Crear informe PDF',
      texto: 'Harry arma un informe con el logo de Holdo, esta respuesta, sus gráficos y la tabla completa, y abre el diálogo para guardarlo como PDF.',
      items: [msg.pregunta || 'Análisis de Harry'],
      hecho: () => 'Informe listo: en el diálogo de impresión elige «Guardar como PDF»',
    };
  }

  // ---------- informe imprimible ----------
  // se imprime desde un marco oculto: no depende de ventanas emergentes
  function informe(msg, ctx, nodo) {
    const fr = document.createElement('iframe');
    fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1;
    fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(fr);
    const w = fr.contentWindow;
    if (!w) { fr.remove(); return false; }
    const logo = document.querySelector('.hs-top-logo');
    const graf = nodo ? [...nodo.querySelectorAll('.hs-msg-chart svg')].map((s) => s.outerHTML).join('') : '';
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const tabla = msg.tabla && msg.tabla.rows.length
      ? `<table><thead><tr>${msg.tabla.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${msg.tabla.rows.map((r) => `<tr>${r.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '';
    const agente = ctx.agente === 'mercados' ? 'Harry Mercados' : 'Harry Clientes';
    w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(msg.pregunta || 'Informe')} · Holdo</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500&display=swap">
<style>body{font-family:Inter,system-ui,sans-serif;color:#23252e;margin:48px;line-height:1.5}header{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #d6d8e1;padding-bottom:16px;margin-bottom:32px}
header svg{height:28px;fill:#23252e}header svg .hs-logo-dot{fill:#25d16a}.k{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#158041}h1{font-weight:400;font-size:28px;margin:8px 0 16px}
p{margin:0 0 12px}.m{color:#545c75;font-size:13px}table{width:100%;border-collapse:collapse;font-size:12px;margin-top:24px}th,td{text-align:left;padding:8px;border-bottom:1px solid #ecedf2}th{color:#545c75;font-weight:500}
svg text{font-size:11px;fill:#545c75}.g{margin-top:24px}.g svg{max-width:100%}footer{margin-top:40px;padding-top:16px;border-top:1px solid #d6d8e1;font-size:11px;color:#545c75}</style></head><body>
<header>${logo ? logo.outerHTML : '<b>Holdo</b>'}<span class="m">${esc(new Date().toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }))}</span></header>
<div class="k">Informe de ${agente}</div><h1>${esc(msg.pregunta || 'Análisis')}</h1>
${(msg.texto || []).map((t) => `<p>${esc(t)}</p>`).join('')}
${graf ? `<div class="g">${graf}</div>` : ''}${tabla}
<footer>Generado por ${agente} en Harry as a Service · Holdo. Datos de ejemplo. Este informe no constituye una recomendación de inversión.</footer>
</body></html>`);
    w.document.close();
    setTimeout(() => { try { w.focus(); w.print(); } catch { /* sin impresión */ } setTimeout(() => fr.remove(), 60000); }, 500);
    return true;
  }

  // ---------- registro ----------
  async function registrar(reg) {
    try {
      const db = await window.claude.use('db');
      await db.collection('data/harry/acciones').add(reg);
    } catch { /* la maqueta sigue aunque no pueda registrar */ }
  }
  HS.ultimasAcciones = (agente, n = 3) => {
    const r = window.dash.data('acciones');
    const rows = r.status === 'ok' && Array.isArray(r.data) ? r.data : [];
    return rows.filter((x) => !agente || x.agente === agente).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, n);
  };

  // ---------- pintar acciones bajo una respuesta ----------
  // msg.acc = { id, estado: 'confirmar' | 'ejecutando' | 'hecho' | 'error', resultado }
  HS.pintarAcciones = (msg, ctx, nodo, redibujar) => {
    const box = el('div', 'hs-acc');
    const st = msg.acc;
    if (!st) {
      box.appendChild(el('p', 'hs-acc-k', 'Acciones de Harry'));
      const fila = el('div', 'hs-acc-fila');
      for (const a of acciones(msg, ctx)) {
        const b = el('button', 'hs-card-cta' + (a.id === 'pdf' ? '' : ' is-harry')); b.type = 'button';
        b.append(svg(ICO[a.id]), document.createTextNode(a.label));
        b.onclick = () => { msg.acc = { id: a.id, estado: 'confirmar' }; redibujar(); };
        fila.appendChild(b);
      }
      box.appendChild(fila);
      return box;
    }
    const p = plan(st.id, msg, ctx);
    const card = el('div', 'hs-acc-card is-' + st.estado);
    if (st.estado === 'confirmar' || st.estado === 'ejecutando') {
      const h = el('div', 'hs-acc-h'); h.append(svg(ICO[st.id]), el('b', null, p.titulo));
      card.append(h, el('p', 'hs-acc-t', p.texto));
      const ul = el('ul', 'hs-acc-items');
      p.items.slice(0, ASESORES_MAX).forEach((t) => ul.appendChild(el('li', null, t)));
      if (p.items.length > ASESORES_MAX) ul.appendChild(el('li', 'is-mas', `y ${p.items.length - ASESORES_MAX} más`));
      card.appendChild(ul);
      const bt = el('div', 'hs-acc-btns');
      const ok = el('button', 'hs-btn hs-primary hs-small', st.estado === 'ejecutando' ? 'Harry está trabajando…' : 'Confirmar'); ok.type = 'button'; ok.disabled = st.estado === 'ejecutando';
      const no = el('button', 'hs-btn hs-small', 'Cancelar'); no.type = 'button'; no.disabled = st.estado === 'ejecutando';
      no.onclick = () => { msg.acc = null; redibujar(); };
      ok.onclick = () => {
        if (st.id === 'pdf') {
          const abierto = informe(msg, ctx, nodo);
          msg.acc = { id: 'pdf', estado: abierto ? 'hecho' : 'error', resultado: abierto ? p.hecho(1) : 'No se pudo preparar el informe. Inténtalo de nuevo.' };
          if (abierto) registrar({ agente: ctx.agente, tipo: 'pdf', titulo: `Informe: ${msg.pregunta || 'análisis'}`, fecha: new Date().toISOString() });
          redibujar();
          return;
        }
        msg.acc = { id: st.id, estado: 'ejecutando' }; redibujar();
        setTimeout(() => {
          const n = st.id === 'notificar' ? 1 : st.id === 'rebalanceo' ? p.items.length : (ctx.afectados || []).length;
          msg.acc = { id: st.id, estado: 'hecho', resultado: p.hecho(n), n };
          registrar({ agente: ctx.agente, tipo: st.id, titulo: p.hecho(n), detalle: JSON.stringify(p.items.slice(0, 50)), fecha: new Date().toISOString(), estado: st.id === 'rebalanceo' ? 'pendiente de aprobación' : 'listo' });
          redibujar();
        }, 900);
      };
      bt.append(ok, no);
      card.appendChild(bt);
    } else {
      const h = el('div', 'hs-acc-h'); h.append(svg(st.estado === 'hecho' ? ICO.ok : ICO[st.id]), el('b', null, st.resultado));
      card.appendChild(h);
      const bt = el('div', 'hs-acc-btns');
      const otra = el('button', 'hs-link hs-pf-edit', 'Otra acción'); otra.type = 'button';
      otra.onclick = () => { msg.acc = null; redibujar(); };
      bt.appendChild(otra);
      card.appendChild(bt);
    }
    box.appendChild(card);
    return box;
  };

  // actividad reciente para la pantalla inicial de cada agente
  HS.pintarActividad = (contenedor, agente) => {
    const ult = HS.ultimasAcciones(agente, 3);
    if (!ult.length) return;
    contenedor.appendChild(el('p', 'hs-ag-label', 'Lo último que hizo Harry'));
    const ul = el('ul', 'hs-acc-log');
    for (const a of ult) {
      const li = el('li');
      const d = new Date(a.fecha);
      li.append(svg(ICO[a.tipo] || ICO.ok), el('span', null, a.titulo), el('small', null, isNaN(d) ? '' : d.toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })));
      ul.appendChild(li);
    }
    contenedor.appendChild(ul);
  };
})(window.HS);
