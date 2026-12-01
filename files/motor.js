// simular() llama a POST /moto_harry (harry.py). resumir arma las filas del tablero.
(function (root) {
  'use strict';

  const sum = (a) => a.reduce((s, v) => s + v, 0);

  // El cálculo corre en la API. La primera llamada deja la petición en curso y
  // devuelve null; al responder, queda el mismo objeto que devolvía el motor local.
  const LISTO = new Map();
  const VUELO = new Set();
  let serie = 0;
  function motoUrl() {
    if (root.HARRY_MOTO_URL) return root.HARRY_MOTO_URL;
    return 'https://xq3ff92z5b.execute-api.us-east-1.amazonaws.com/moto_harry';
  }
  function reiniciar() { serie += 1; LISTO.clear(); VUELO.clear(); }
  function avisar() {
    if (typeof dash !== 'undefined' && dash && typeof dash.refresh === 'function') dash.refresh('sim');
  }
  function simular(precios, conf) {
    const clave = serie + '\n' + JSON.stringify({ precios, conf });
    if (LISTO.has(clave)) {
      const ya = LISTO.get(clave);
      if (ya.error) throw new Error(ya.error);
      return ya.res;
    }
    if (!VUELO.has(clave)) {
      VUELO.add(clave);
      fetch(motoUrl(), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ precios, conf }),
      }).then((r) => r.json().then((body) => ({ ok: r.ok, body })).catch(() => ({ ok: false, body: { message: 'respuesta no es JSON' } })))
        .then(({ ok, body }) => {
          if (!ok || !body || body.status !== 'ok' || !body.resultado) LISTO.set(clave, { error: (body && body.message) || 'no se pudo simular' });
          else LISTO.set(clave, { res: body.resultado });
        })
        .catch((e) => { LISTO.set(clave, { error: e.message || 'no se pudo simular' }); })
        .then(() => { VUELO.delete(clave); avisar(); });
    }
    return null;
  }

  // Filas para el tablero: rentabilidad mensual y acumulada, pesos, resumen por serie
  function resumir(res, conf) {
    const perfiles = conf.perfiles.map((p) => p.nombre);
    const series = perfiles.concat((conf.referencias || []).filter((b) => res.retornos.some((r) => b in r)));
    const rent = [], resumen = [], pesos = [];
    for (const s of series) {
      let acc = 1, peak = 1, dd = 0; const rs = [];
      res.meses.forEach((m, i) => {
        const r = res.retornos[i][s];
        if (r == null) return;
        acc *= 1 + r; peak = Math.max(peak, acc); dd = Math.min(dd, acc / peak - 1); rs.push(r);
        rent.push({ mes: m, serie: s, retorno: r, acumulado: acc - 1 });
      });
      if (!rs.length) continue;
      const n = rs.length, media = sum(rs) / n;
      const vol = n > 1 ? Math.sqrt(sum(rs.map((v) => (v - media) ** 2)) / (n - 1)) * Math.sqrt(12) : null;
      const anual = Math.pow(acc, 12 / n) - 1;
      let rot = null, rf = null, mant = null;
      if (perfiles.includes(s)) {
        mant = (res.mantenidos || []).filter((m) => m && m[s]).length;
        const ws = res.pesos.map((p) => p[s]).filter(Boolean);
        const rots = []; for (let i = 1; i < ws.length; i++) { const ks = new Set([...Object.keys(ws[i]), ...Object.keys(ws[i - 1])]); let d = 0; for (const k of ks) d += Math.abs((ws[i][k] || 0) - (ws[i - 1][k] || 0)); rots.push(d / 2); }
        rot = rots.length ? sum(rots) / rots.length : null;
        const rfSet = new Set(conf.rf);
        rf = ws.length ? sum(ws.map((w) => sum(Object.keys(w).filter((k) => rfSet.has(k)).map((k) => w[k])))) / ws.length : null;
      }
      resumen.push({ serie: s, tipo: perfiles.includes(s) ? 'perfil' : 'referencia', meses: n, ret_anual: anual, vol_anual: vol, ret_vol: vol ? anual / vol : null, acumulado: acc - 1, peor_caida: dd, rotacion: rot, rf_promedio: rf, sin_rebalanceo: mant });
    }
    res.meses.forEach((m, i) => { for (const p of perfiles) { const w = res.pesos[i][p]; if (!w) continue; for (const k of Object.keys(w)) if (w[k] > 1e-9) pesos.push({ mes: m, perfil: p, etf: k, peso: Math.round(w[k] * 1e6) / 1e6 }); } });
    // cartera para el próximo mes, con el peso vigente (último mes simulado) para ver qué cambia
    const proximo = [];
    if (res.proximo) {
      const ult = res.pesos.length ? res.pesos[res.pesos.length - 1] : {};
      for (const p of perfiles) {
        const w = res.proximo.pesos[p]; if (!w) continue;
        const v = (ult && ult[p]) || {};
        const ks = new Set([...Object.keys(w).filter((k) => w[k] > 1e-9), ...Object.keys(v).filter((k) => v[k] > 1e-9)]);
        for (const k of ks) proximo.push({ mes: res.proximo.mes, perfil: p, etf: k, peso: Math.round((w[k] || 0) * 1e6) / 1e6, peso_vigente: Math.round((v[k] || 0) * 1e6) / 1e6, mantiene: !!res.proximo.mantenido[p] });
      }
    }
    return { resumen, rent, pesos, proximo, proximoMes: res.proximo ? res.proximo.mes : null, erroresProximo: res.erroresProximo || [], errores: res.errores, meses: res.meses };
  }

  root.HarryMotor = { simular, reiniciar, resumir };
})(typeof window !== 'undefined' ? window : globalThis);
