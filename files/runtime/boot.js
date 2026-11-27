// Carga los CSV de precios cuando la página ya registró los dibujos del tablero.
(function () {
  'use strict';

  function parseCsv(text) {
    const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).filter((line) => line.trim());
    if (!lines.length) return [];
    const split = (line) => line.split(',').map((cell) => cell.trim());
    const head = split(lines[0]);
    return lines.slice(1).map((line) => {
      const cells = split(line);
      const row = {};
      head.forEach((key, i) => {
        const raw = cells[i];
        if (raw == null || raw === '') { row[key] = null; return; }
        const num = Number(raw);
        row[key] = Number.isFinite(num) && /^-?\d+(\.\d+)?$/.test(raw) ? num : raw;
      });
      return row;
    });
  }

  async function cargar(url, nombre) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status + ' ' + url);
    dash.setSource(nombre, parseCsv(await res.text()));
  }

  function fallar(nombre) {
    return (err) => {
      console.error(err);
      dash.setSource(nombre, [], 'error');
    };
  }

  cargar('/datasets/precios.csv', 'precios').catch(fallar('precios'));
  cargar('/datasets/precios_clp.csv', 'precios_clp').catch(fallar('precios_clp'));
})();
