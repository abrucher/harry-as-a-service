// ---------- configuración por defecto (Harry U15), utilidades y la simulación ----------
const U15 = {
  rf: ['VTIP', 'BSV', 'TLH', 'AGG', 'VGIT', 'VGSH', 'BIL'],
  nt: ['SPYM', 'QQQM', 'PWB'],
  tem: ['ARKK', 'BITO', 'BLOK', 'IBUY', 'QCLN', 'XLV', 'MCHI', 'ILF', 'EFA'],
  cmd: ['IAU', 'SLV', 'CPER', 'ILIT', 'USL', 'UNG', 'DBA'],
  nPerfiles: 6, maxNombres: 9, maxEtf: 0.4, maxTem: 0.06, step: 0.02, historia: 36, desde: '2025-01',
  minRf: [0, 0, 0, 0, 0, 0], maxRf: [0.9, 0.75, 0.6, 0.3, 0.1, 0], aversion: ['mv', 'mv', 'mv', '6', '3', '1.5'], minNt: [0, 0, 0, 0, 0.6, 0.75],
  maxCmd: [0, 0, 0.06, 0.1, 0.14, 0.2],
  maxNt: [1, 1, 1, 1, 1, 1], // máximo de RV no temática por perfil (1 = sin límite)
  fijo: [null, null, null, null, null, null], // instrumento que cada perfil siempre incluye
  fijoMin: [0, 0, 0, 0, 0, 0], // su peso mínimo
  maxCmdEtf: 0.06, // peso máximo por ETF commodity (maxTem queda solo para temáticos)
  banda: 0.01, // banda de no-rebalanceo por riesgo: diferencia de volatilidad anual ex-ante
  moneda: 'USD',
};
// Clases de activo por moneda. En CLP: fondos CFI de ETF Singular y acciones de la Bolsa de Santiago (*.SN, temáticas).
// CFIETFIPSA y CFIGC no van en ninguna lista: son renta variable "otra".
const LISTAS = {
  USD: { rf: U15.rf, nt: U15.nt, tem: U15.tem, cmd: U15.cmd },
  CLP: {
    rf: ['CFIETFCC', 'CFIETFCD', 'CFIETFLP'],
    nt: ['CFIETFGE', 'CFINASDAQ', 'CFISPETF'],
    tem: 'VAPORES SQM-B SONDA SMU RIPLEY QUINENCO PARAUCO MALLPLAZA ITAUCL IAM FALABELLA ENTEL ENELCHILE ENELAM ECL COPEC CONCHATORO COLBUN CMPC CHILE CENCOSUD CENCOMALLS CCU CAP BSANTANDER BCI ANDINA-B AGUAS-A LTM ILC SALFACORP'.split(' ').map((t) => t + '.SN'),
    cmd: [],
  },
};
const MONEDAS = { USD: { dataset: 'precios', referencias: ['SPYM', 'AGG', 'QQQM'] }, CLP: { dataset: 'precios_clp', referencias: ['CFIETFIPSA'] } };
const CLAVES = ['etfs', 'rf', 'nt', 'tem', 'cmd', 'nPerfiles', 'maxNombres', 'maxEtf', 'maxTem', 'step', 'historia', 'desde', 'minRf', 'maxRf', 'aversion', 'minNt', 'maxCmd', 'banda', 'moneda', 'maxCmdEtf', 'maxNt', 'fijo', 'fijoMin'];
const AVERSIONES = [['mv', 'Mínima varianza'], ['6', 'λ 6 · muy prudente'], ['5', 'λ 5'], ['4', 'λ 4'], ['3', 'λ 3 · equilibrio'], ['2', 'λ 2'], ['1.5', 'λ 1,5 · dinámico'], ['1', 'λ 1 · máximo retorno']];
const NOMBRES = {
  VTIP: 'Vanguard Short-Term Inflation-Protected', BSV: 'Vanguard Short-Term Bond', TLH: 'iShares 10-20 Year Treasury Bond',
  AGG: 'iShares Core U.S. Aggregate Bond', VGIT: 'Vanguard Intermediate-Term Treasury', VGSH: 'Vanguard Short-Term Treasury',
  BIL: 'SPDR Bloomberg 1-3 Month T-Bill', SPYM: 'SPDR Portfolio S&P 500', QQQM: 'Invesco NASDAQ 100', PWB: 'Invesco Large Cap Growth',
  ARKK: 'ARK Innovation', BITO: 'ProShares Bitcoin Strategy', BLOK: 'Amplify Transformational Data Sharing', IBUY: 'Amplify Online Retail',
  QCLN: 'First Trust NASDAQ Clean Edge Green Energy', XLV: 'Health Care Select Sector SPDR', MCHI: 'iShares MSCI China',
  ILF: 'iShares Latin America 40', EFA: 'iShares MSCI EAFE', IAU: 'iShares Gold Trust', SLV: 'iShares Silver Trust',
  CPER: 'United States Copper Index', ILIT: 'iShares Lithium Miners and Producers', USL: 'United States 12 Month Oil',
  UNG: 'United States Natural Gas', DBA: 'Invesco DB Agriculture', SPMD: 'SPDR Portfolio S&P 400 Mid Cap', VWO: 'Vanguard FTSE Emerging Markets',
  CFIETFCC: 'ETF Singular Chile Corporativo', CFIETFCD: 'ETF Singular Chile Corta Duración', CFIETFIPSA: 'ETF Singular IPSA',
  CFIETFLP: 'ETF Singular Chile Largo Plazo', CFIETFGE: 'ETF Global Equity', CFINASDAQ: 'ETF NASDAQ', CFISPETF: 'ETF S&P 500',
  CFIGC: 'ETF Global Corporates',
};
const nombre = (t) => NOMBRES[t] || (String(t).endsWith('.SN') ? 'Acción · Bolsa de Santiago' : 'ETF');
function baseMoneda(m) { return m === 'CLP' ? Object.assign({}, U15, copiaL(LISTAS.CLP), { moneda: 'CLP' }) : U15; }
function copiaL(o) { return JSON.parse(JSON.stringify(o)); }
const loc = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['$', ''], percent: '%' });
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const copia = (x) => JSON.parse(JSON.stringify(x));

function desdeParams() {
  const p = dash.params();
  const c = {}, B = baseMoneda(p.moneda);
  for (const k of Object.keys(B)) c[k] = p[k] !== undefined && p[k] !== null ? p[k] : B[k];
  c.etfs = Array.isArray(p.etfs) ? p.etfs : null;
  return copia(c);
}
const firma = (o) => JSON.stringify(CLAVES.map((k) => (o[k] === undefined ? null : o[k])));

window.HS = {
  U15, CLAVES, AVERSIONES, NOMBRES, LISTAS, MONEDAS, nombre, baseMoneda, copia, firma,
  pct1: loc.format('.1%'), pct0: loc.format('.0%'), num2: loc.format('.2f'),
  pctBanda: (v) => `${String(Math.round((v || 0) * 1000) / 10).replace('.', ',')}%`,
  mesTexto: (m) => (m ? `${MESES.at(Number(m.slice(5, 7)) - 1)} ${m.slice(0, 4)}` : '—'),
  mesCorto: (m) => `${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'].at(Number(m.slice(5, 7)) - 1)} ${m.slice(2, 4)}`,
  draft: desdeParams(),
  perfilVer: null,
  desdeParams,
  clase: (t, d) => (d.rf.includes(t) ? 'RF' : d.nt.includes(t) ? 'NT' : (d.cmd || []).includes(t) ? 'CMD' : d.tem.includes(t) ? 'TEM' : 'RV'),
  // color de cada perfil: de conservador (acento) a dinámico (verde Holdo)
  colorPerfil: (i, n) => (n <= 1 ? 'var(--hs-brand)' : `color-mix(in oklab, var(--hs-brand) ${Math.round((i / (n - 1)) * 100)}%, var(--hs-accent))`),
  // Orden fijo de los ETF (el de nco_config.TICKERS): K-means depende del orden de las filas.
  ORDEN: 'QCLN IAU MCHI VTIP ILF SPMD QQQM BSV TLH AGG SPYM EFA VGIT PWB VWO VGSH BIL ARKK BITO BLOK IBUY XLV SLV CPER ILIT USL UNG DBA'.split(' '),
  matriz: (rows) => {
    const keys = Object.keys(rows[0] || {});
    const fecha = keys.find((k) => k.trim().toLowerCase() === 'fecha') || keys.find((k) => /^\d{4}-\d{2}/.test(String(rows[0][k])));
    const otros = keys.filter((k) => k !== fecha);
    const orden = window.HS.ORDEN;
    otros.sort((a, b) => { const ia = orden.indexOf(a.trim()), ib = orden.indexOf(b.trim()); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || (a < b ? -1 : 1); });
    const filas = rows.slice().sort((a, b) => String(a[fecha]).localeCompare(String(b[fecha])));
    return {
      meses: filas.map((r) => String(r[fecha]).slice(0, 7)),
      tickers: otros.map((k) => k.trim()),
      valores: filas.map((r) => otros.map((k) => (r[k] === null || r[k] === '' || r[k] === undefined || !isFinite(Number(r[k])) ? null : Number(r[k])))),
    };
  },
  // grupos de clases tal como se muestran al cliente (la renta variable otra va junto a la no temática)
  GRUPOS: [
    { id: 'RF', nombre: 'Renta fija', clases: ['RF'], color: 'var(--hs-accent)', desc: 'Bonos de gobierno, crédito y caja: la base de estabilidad de cada perfil.' },
    { id: 'RV', nombre: 'Renta variable', clases: ['NT', 'RV'], color: 'var(--hs-brand)', desc: 'Índices amplios de acciones. Los no temáticos cuentan para el mínimo de renta variable de cada perfil.' },
    { id: 'TEM', nombre: 'Renta variable temática', clases: ['TEM'], color: 'var(--hs-c2)', desc: 'Sectores, regiones, tendencias y acciones individuales, cada uno con un tope de peso propio.' },
    { id: 'CMD', nombre: 'Commodities', clases: ['CMD'], color: 'var(--hs-c3)', desc: 'Metales, energía y agricultura, con tope por ETF y un máximo conjunto por perfil.' },
  ],
  BADGE: { RF: 'Renta fija', NT: 'No temática', RV: 'Otra', TEM: 'Temática', CMD: 'Commodity' },
  // peso máximo de un instrumento según su clase
  capDe: (t, d) => (d.tem.includes(t) ? Math.min(d.maxEtf, d.maxTem)
    : (d.cmd || []).includes(t) ? Math.min(d.maxEtf, d.maxCmdEtf ?? d.maxTem) : d.maxEtf),
  grupo: (t, d) => { const c = window.HS.clase(t, d); return c === 'NT' || c === 'RV' ? 'RV' : c; },
  // precios de la moneda pedida (por defecto, la del borrador)
  precios: (m) => {
    const r = dash.data(MONEDAS[m || window.HS.draft.moneda] ? MONEDAS[m || window.HS.draft.moneda].dataset : 'precios');
    if (r.status !== 'ok') return { status: r.status };
    return Object.assign({ status: 'ok' }, window.HS.matriz(r.data));
  },
};

// El motor arma cada mes con los precios hasta el mes anterior. Para que el primer
// mes de «desde» tenga la ventana completa hacen falta historia + 1 meses previos.
function preciosParaMotor(datos, desde, historia) {
  const clave = String(desde || '').slice(0, 7);
  const i = datos.meses.indexOf(clave);
  const inicio = i < 0 ? 0 : Math.max(0, i - (Number(historia) || 0) - 1);
  return { meses: datos.meses.slice(inicio), tickers: datos.tickers, valores: datos.valores.slice(inicio) };
}

// ---------- la simulación ----------
dash.calc('sim', {
  title: 'Simulación de Harry',
  description: 'Carteras de cada perfil mes a mes. motor.js simular() llama a POST /moto_harry, que corre el motor de harry.py, con las condiciones de los pasos 1 a 4 y los precios de la moneda elegida (USD o CLP). Al abrir una simulación guardada se muestra el resultado que se guardó con ella.',
  inputs: ['precios', 'precios_clp'],
  fn: (precios, preciosClp) => {
    const p = dash.params();
    // una simulación guardada que se abre trae su resultado: se muestra tal cual, sin volver a calcular
    const guardada = window.HS.cache && window.HS.cache[window.HS.firma(p)];
    if (guardada) return guardada;
    const clp = p.moneda === 'CLP';
    const U = window.HS.baseMoneda(p.moneda);
    const get = (k) => (p[k] !== undefined && p[k] !== null ? p[k] : U[k]);
    const datos = preciosParaMotor(window.HS.matriz(clp ? preciosClp : precios), get('desde'), get('historia'));
    const etfs = Array.isArray(p.etfs) ? p.etfs : datos.tickers;
    const n = get('nPerfiles');
    const conf = {
      etfs, rf: get('rf'), noTematicos: get('nt'), tematicos: get('tem'), commodities: get('cmd'),
      step: get('step'), maxEtf: get('maxEtf'), maxTematico: get('maxTem'), maxCommodity: get('maxCmdEtf'), maxNombres: get('maxNombres'),
      historia: get('historia'), desde: get('desde'), banda: get('banda'), referencias: window.HS.MONEDAS[clp ? 'CLP' : 'USD'].referencias,
      perfiles: Array.from({ length: n }, (_, i) => ({
        nombre: `Perfil ${i + 1}`, minRf: get('minRf')[i] ?? 0, maxRf: get('maxRf')[i] ?? 1,
        aversion: (get('aversion')[i] ?? 'mv') === 'mv' ? null : Number(get('aversion')[i]), minNt: get('minNt')[i] ?? 0, maxCmd: get('maxCmd')[i] ?? 1,
        maxNt: get('maxNt')[i] ?? 1, fijo: get('fijo')[i] || null, fijoMin: get('fijoMin')[i] ?? 0,
      })),
    };
    const res = window.HarryMotor.simular(datos, conf);
    if (!res) return { pendiente: true };
    return Object.assign(window.HarryMotor.resumir(res, conf), { hecho: new Date().toISOString(), nPerfiles: n, firma: window.HS.firma(p) });
  },
});
dash.calc('sim_resumen', { title: 'Resumen por cartera', description: 'Retorno y volatilidad anualizados, acumulado, peor caída, renta fija promedio, rotación y meses sin rebalancear de cada perfil y referencia.', inputs: ['sim'], fn: (sim) => (sim && !sim.pendiente && sim.resumen ? sim.resumen : []) });
dash.calc('sim_rent', { title: 'Rentabilidad mensual simulada', description: 'Retorno de cada mes y acumulado desde el inicio, por perfil y referencia.', inputs: ['sim'], fn: (sim) => (sim && !sim.pendiente && sim.rent ? sim.rent : []) });
dash.calc('sim_pesos', { title: 'Pesos simulados', description: 'Peso de cada ETF en cada perfil y mes.', inputs: ['sim'], fn: (sim) => (sim && !sim.pendiente && sim.pesos ? sim.pesos : []) });
dash.calc('sim_proximo', {
  title: 'Cartera para el próximo mes',
  description: 'Pesos que Harry propone para cada perfil en el mes siguiente al último precio cerrado, junto al peso vigente del último mes simulado.',
  inputs: ['sim'],
  fn: (sim) => (sim && sim.proximo ? sim.proximo : []),
});
dash.calc('sim_clases', {
  title: 'Composición por clase de activo',
  description: 'Suma de los pesos de renta fija, renta variable, renta variable temática y commodities en cada perfil y mes.',
  inputs: ['sim_pesos'],
  fn: (pesos) => {
    const d = window.HS.desdeParams();
    const acc = new Map();
    for (const r of pesos || []) { const k = `${r.mes}|${r.perfil}|${window.HS.grupo(r.etf, d)}`; acc.set(k, (acc.get(k) || 0) + r.peso); }
    return [...acc].map(([k, v]) => { const [mes, perfil, clase] = k.split('|'); return { mes, perfil, clase, peso: Math.round(v * 1e6) / 1e6 }; });
  },
});

// la sección pedida en el link, leída antes de que el simulador cambie el hash al cargar
try { window.HS.hashInicial = String(location.hash || '').replace(/^#/, ''); } catch { window.HS.hashInicial = ''; }

// ---------- íconos de línea y estados vacíos compartidos ----------
(function (HS) {
  const NS = 'http://www.w3.org/2000/svg';
  const ICONOS = {
    mas: ['M12 5v14M5 12h14'],
    simulacion: ['M11 3.5a8.5 8.5 0 1 0 9.5 9.5H11z', 'M14 2.5A7.5 7.5 0 0 1 21.5 10H14z'],
    adaptado: ['M4 6h16', 'M4 12h10', 'M4 18h6', 'M17 15v6', 'M14 18h6'],
  };
  HS.icono = (nombre) => {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'hs-ico'); svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    for (const d of ICONOS[nombre] || []) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.appendChild(p); }
    return svg;
  };
  // { icono, titulo, texto, boton: { texto, accion } }
  HS.vacio = ({ icono, titulo, texto, boton }) => {
    const box = document.createElement('div'); box.className = 'hs-empty';
    const ico = document.createElement('span'); ico.className = 'hs-empty-ico'; ico.appendChild(HS.icono(icono));
    const t = document.createElement('b'); t.textContent = titulo;
    const p = document.createElement('span'); p.className = 'hs-note'; p.textContent = texto;
    box.append(ico, t, p);
    if (boton) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'hs-btn hs-small';
      if (boton.icono !== null) b.appendChild(HS.icono(boton.icono || 'mas'));
      b.appendChild(document.createTextNode(boton.texto));
      b.addEventListener('click', boton.accion);
      box.appendChild(b);
    }
    return box;
  };
})(window.HS);

// ---------- respuestas de los agentes: tablas y gráficos largos se recortan con opción de ver todo ----------
(function (HS) {
  HS.recortarGrafico = (gr, max = 15) => (gr && gr.barras && gr.barras.length > max ? { ...gr, titulo: `${gr.titulo} · ${max} de ${gr.barras.length}`, barras: gr.barras.slice(0, max) } : gr);
  HS.recortarTabla = (wrap, max = 12) => {
    const filas = [...wrap.querySelectorAll('tbody tr')];
    if (filas.length <= max) return;
    filas.slice(max).forEach((tr) => { tr.hidden = true; });
    const b = document.createElement('button'); b.type = 'button'; b.className = 'hs-link hs-pf-edit hs-tabla-mas';
    b.textContent = `Ver las ${filas.length} filas`;
    b.onclick = () => { filas.forEach((tr) => { tr.hidden = false; }); b.remove(); };
    wrap.after(b);
  };
})(window.HS);
