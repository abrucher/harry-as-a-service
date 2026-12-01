// Persistencia local (reemplaza claude.use('db') del tablero) y clientes de ejemplo.
(function (root) {
  'use strict';

  const KEY = 'harry-aas-db-v1';
  const UID = 'local';
  const PREFIX = {
    guardadas: `data/users/${UID}/harry/simulaciones`,
    mis_carteras: `data/users/${UID}/harry/carteras`,
    adaptados: 'data/harry/adaptados',
    acciones: 'data/harry/acciones',
    campanas: 'data/harry/campanas',
  };

  const CLIENTES = [
    { cliente_id: '1', nombre: 'Familia Arrieta', tipo: 'Family office', perfil: 'Balanceado', asesor: 'Camila Soto', cliente_desde: '2019-04' },
    { cliente_id: '2', nombre: 'Inversiones Lenca', tipo: 'Empresa', perfil: 'Crecimiento', asesor: 'Martín Rojas', cliente_desde: '2021-11' },
    { cliente_id: '3', nombre: 'Pedro Valdés', tipo: 'Persona', perfil: 'Conservador', asesor: 'Camila Soto', cliente_desde: '2016-08' },
  ];

  function cartera(clienteId, portafolio, moneda, monto, inicio, rent, posiciones) {
    return { cliente_id: clienteId, portafolio, moneda, monto, inicio, rent_12m: rent, posiciones };
  }

  function pos(base, instrumento, clase, peso) {
    return { cliente_id: base.cliente_id, portafolio: base.portafolio, instrumento, clase, peso, monto: Math.round(base.monto * peso) };
  }

  const PROPUESTAS = [
    cartera('1', 'Harry Balanceado', 'USD', 1250000, '2024-01', 0.086),
    cartera('1', 'Harry Conservador', 'CLP', 430000000, '2023-06', 0.041),
    cartera('2', 'Harry Crecimiento', 'USD', 860000, '2024-03', 0.112),
    cartera('3', 'Harry Conservador', 'CLP', 185000000, '2022-09', 0.028),
  ];

  const POSICIONES = [
    pos(PROPUESTAS[0], 'SPYM', 'Renta variable', 0.45),
    pos(PROPUESTAS[0], 'AGG', 'Renta fija', 0.30),
    pos(PROPUESTAS[0], 'QQQM', 'Renta variable', 0.15),
    pos(PROPUESTAS[0], 'IAU', 'Commodities', 0.06),
    pos(PROPUESTAS[0], 'XLV', 'Renta variable temática', 0.04),
    pos(PROPUESTAS[1], 'CFIETFCC', 'Renta fija', 0.55),
    pos(PROPUESTAS[1], 'CFIETFLP', 'Renta fija', 0.15),
    pos(PROPUESTAS[1], 'CFISPETF', 'Renta variable', 0.22),
    pos(PROPUESTAS[1], 'FALABELLA.SN', 'Renta variable temática', 0.08),
    pos(PROPUESTAS[2], 'QQQM', 'Renta variable', 0.40),
    pos(PROPUESTAS[2], 'SPYM', 'Renta variable', 0.35),
    pos(PROPUESTAS[2], 'ARKK', 'Renta variable temática', 0.10),
    pos(PROPUESTAS[2], 'IAU', 'Commodities', 0.08),
    pos(PROPUESTAS[2], 'AGG', 'Renta fija', 0.07),
    pos(PROPUESTAS[3], 'CFIETFCD', 'Renta fija', 0.40),
    pos(PROPUESTAS[3], 'CFIETFCC', 'Renta fija', 0.28),
    pos(PROPUESTAS[3], 'CFISPETF', 'Renta variable', 0.22),
    pos(PROPUESTAS[3], 'CHILE.SN', 'Renta variable temática', 0.10),
  ];

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  }
  function write(db) { localStorage.setItem(KEY, JSON.stringify(db)); }

  function datasetFor(path) {
    if (path.includes('/harry/simulaciones')) return 'guardadas';
    if (path.includes('/harry/carteras')) return 'mis_carteras';
    if (path.startsWith(PREFIX.adaptados)) return 'adaptados';
    if (path.startsWith(PREFIX.acciones)) return 'acciones';
    if (path.startsWith(PREFIX.campanas)) return 'campanas';
    return null;
  }

  function rows(dataset) {
    const prefix = PREFIX[dataset];
    const db = read();
    return Object.keys(db)
      .filter((key) => key.startsWith(prefix + '/'))
      .map((key) => Object.assign({ id: key.slice(prefix.length + 1) }, db[key]));
  }

  function publish(dataset) {
    if (dataset && root.dash) root.dash.setSource(dataset, rows(dataset));
  }

  function nid() {
    return Math.random().toString(36).slice(2, 8) + Date.now().toString(36);
  }

  root.claude = {
    use(service) {
      if (service === 'user') return Promise.resolve({ id: () => Promise.resolve(UID) });
      if (service === 'db') {
        return Promise.resolve({
          collection(path) {
            return {
              add(row) {
                const id = nid();
                const db = read();
                db[path + '/' + id] = row;
                write(db);
                publish(datasetFor(path));
                return Promise.resolve({ id });
              },
            };
          },
          doc(path) {
            return {
              set(row) {
                const db = read();
                db[path] = row;
                write(db);
                publish(datasetFor(path));
                return Promise.resolve();
              },
              delete() {
                const db = read();
                delete db[path];
                write(db);
                publish(datasetFor(path));
                return Promise.resolve();
              },
            };
          },
        });
      }
      return Promise.reject(new Error('Servicio no disponible: ' + service));
    },
  };

  // la base ficticia completa (runtime/demo.js, generada por tools/generar_demo.py) reemplaza a la mínima
  const DEMO = root.HARRY_DEMO;
  root.dash.setSource('clientes', DEMO ? DEMO.clientes : CLIENTES);
  root.dash.setSource('carteras', DEMO ? DEMO.carteras : PROPUESTAS.map(({ posiciones, ...row }) => row));
  root.dash.setSource('posiciones', DEMO ? DEMO.posiciones : POSICIONES);
  publish('guardadas');
  publish('mis_carteras');
  publish('adaptados');
  publish('acciones');
  publish('campanas');
})(window);
