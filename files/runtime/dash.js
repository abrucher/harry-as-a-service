// Runtime mínimo compatible con el tablero de Harry (dash.calc, dash.draw, dash.data).
(function (root) {
  'use strict';

  const datasets = new Map();
  const calcs = new Map();
  const dirty = new Set();
  const drawers = new Map();
  const deps = new Map();
  const listeners = [];
  const painting = new Set();
  let params = {};
  let reading = null;
  let simArmed = false;
  let emitting = false;
  const pending = new Set();

  const clone = (v) => JSON.parse(JSON.stringify(v == null ? null : v));

  function cssName(name) {
    return (root.CSS && CSS.escape) ? CSS.escape(name) : String(name).replace(/"/g, '');
  }

  function snapshot(name) {
    const d = datasets.get(name);
    if (!d) return { status: 'loading', data: null, refreshing: false };
    return { status: d.status, data: d.data, refreshing: !!d.refreshing, message: d.message };
  }

  function touchesSim(name, stack) {
    if (name === 'sim') return true;
    const spec = calcs.get(name);
    if (!spec) return false;
    const seen = stack || new Set();
    if (seen.has(name)) return false;
    seen.add(name);
    return spec.inputs.some((input) => touchesSim(input, seen));
  }

  function runCalc(name) {
    const spec = calcs.get(name);
    if (!spec) return;
    const inputs = spec.inputs.map((input) => snapshot(input));
    if (inputs.some((row) => row.status === 'loading')) {
      datasets.set(name, { status: 'loading', data: null, refreshing: false });
      return;
    }
    if (inputs.some((row) => row.status !== 'ok')) {
      datasets.set(name, { status: 'error', data: null, refreshing: false, message: 'No se pudieron cargar los datos de entrada.' });
      dirty.delete(name);
      return;
    }
    try {
      const out = spec.fn(...inputs.map((row) => row.data));
      datasets.set(name, { status: 'ok', data: out, refreshing: false });
      dirty.delete(name);
    } catch (err) {
      datasets.set(name, { status: 'error', data: null, refreshing: false, message: (err && err.message) || 'No se pudo calcular.' });
      dirty.delete(name);
    }
  }

  function ensure(name) {
    if (!calcs.has(name) || !dirty.has(name)) return;
    if (!simArmed && touchesSim(name)) return;
    dirty.delete(name);
    runCalc(name);
  }

  function data(name) {
    if (reading) reading.add(name);
    ensure(name);
    return snapshot(name);
  }

  function paint(name) {
    const fn = drawers.get(name);
    if (!fn || painting.has(name)) return;
    painting.add(name);
    const read = new Set(deps.get(name) || []);
    const prev = reading;
    reading = read;
    try {
      document.querySelectorAll('[data-draw="' + cssName(name) + '"]').forEach((el) => {
        try { fn(el); } catch (err) { console.error('draw ' + name, err); }
      });
    } finally {
      reading = prev;
      painting.delete(name);
    }
    deps.set(name, read);
  }

  function emit(changed) {
    if (emitting) {
      changed.forEach((name) => pending.add(name));
      return;
    }
    emitting = true;
    try {
      listeners.forEach((fn) => { try { fn(); } catch (err) { console.error(err); } });
      const names = new Set();
      document.querySelectorAll('[data-draw]').forEach((el) => {
        const sources = (el.getAttribute('data-source') || '').split(/\s+/).filter(Boolean);
        if (sources.some((source) => changed.has(source))) names.add(el.getAttribute('data-draw'));
      });
      deps.forEach((read, name) => {
        if ([...read].some((source) => changed.has(source))) names.add(name);
      });
      names.forEach(paint);
    } finally {
      emitting = false;
      if (pending.size) {
        const more = new Set(pending);
        pending.clear();
        emit(more);
      }
    }
  }

  function invalidate(origin) {
    const changed = new Set([origin]);
    const queue = [origin];
    const seen = new Set([origin]);
    while (queue.length) {
      const name = queue.shift();
      calcs.forEach((spec, calcName) => {
        if (!spec.inputs.includes(name) || seen.has(calcName)) return;
        seen.add(calcName);
        dirty.add(calcName);
        if (simArmed || !touchesSim(calcName)) {
          runCalc(calcName);
          changed.add(calcName);
          queue.push(calcName);
        }
      });
    }
    emit(changed);
  }

  function setSource(name, rows, status) {
    const ok = status || 'ok';
    datasets.set(name, {
      status: ok,
      data: rows,
      refreshing: false,
      message: ok === 'error' ? 'No se pudieron cargar los datos.' : undefined,
    });
    dirty.delete(name);
    invalidate(name);
  }

  function refresh(name) {
    if (name === 'sim') simArmed = true;
    if (calcs.has(name)) {
      dirty.delete(name);
      runCalc(name);
    }
    invalidate(name);
  }

  root.dash = {
    colors: ['#25d16a', '#4849f8', '#69748e', '#166537', '#a0b0ff', '#332aa9'],
    calc(name, spec) {
      calcs.set(name, spec);
      dirty.add(name);
      if (!datasets.has(name)) datasets.set(name, { status: 'loading', data: null, refreshing: false });
    },
    draw(name, fn) {
      if (typeof fn === 'function') drawers.set(name, fn);
      paint(name);
    },
    data,
    params() { return clone(params); },
    setParams(next) {
      params = clone(next || {});
      refresh('sim');
    },
    setLink(id) {
      const hash = '#' + String(id || '');
      if (location.hash === hash) return;
      history.replaceState(null, '', hash);
    },
    onData(fn) { listeners.push(fn); },
    refresh,
    setSource,
  };
})(window);
