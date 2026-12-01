// ---------- navegación de la plataforma: inicio, portafolios y simulador ----------
const NV = window.HS;
const nvAll = (sel) => document.querySelectorAll(sel);
const NV_VISTAS = ['inicio', 'portafolios', 'simulador', 'custom', 'portafolio', 'clientes', 'cliente', 'mercados', 'campanas', 'campana', 'campana-nueva'];
const NV_MENU = { simulador: 'portafolios', custom: 'portafolios', portafolio: 'portafolios', cliente: 'clientes', campana: 'campanas', 'campana-nueva': 'campanas' };
const NV_DIBUJOS = { campanas: ['cp-resumen', 'cp-lista', 'cp-chat'], campana: ['cp-bc', 'cp-detalle'], 'campana-nueva': ['cp-segmentos', 'cp-audiencia', 'cp-mensaje', 'cp-revision', 'cp-chat'], inicio: ['fecha-hoy', 'saludo', 'home-alertas', 'home-n', 'home-cli', 'home-port', 'home-recientes', 'home-clientes'], portafolios: ['pf-resumen', 'pf-lista'], portafolio: ['pf-bc', 'pf-detalle'], clientes: ['cli-resumen', 'clientes-lista', 'ag-chat'], cliente: ['cli-bc', 'cli-ficha'], mercados: ['mz-corte', 'mz-resumen', 'mz-graf-ref', 'mz-graf-mes', 'mz-graf-top', 'mz-graf-port', 'chat'] };
NV.vista = 'inicio';
NV.simNombre = NV.simNombre || null;

function nvCerrarGuardar() {
  nvAll('#hs-pop-guardar').forEach((p) => { p.hidden = true; });
  nvAll('#hs-abrir-guardar').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}
NV.cerrarGuardar = nvCerrarGuardar;

function nvIr(v, opts = {}) {
  if (!NV_VISTAS.includes(v)) v = 'inicio';
  NV.vista = v;
  // cada sección queda en el historial: atrás y adelante del navegador funcionan y el link se puede compartir
  if (opts.hist !== false && location.hash !== '#' + v) {
    try { history[opts.reemplazar ? 'replaceState' : 'pushState']({ vista: v }, '', '#' + v); } catch { /* sin historial */ }
  }
  nvAll('.hs-vista').forEach((s) => { s.hidden = s.id !== v; });
  nvAll('.hs-menu [data-vista]').forEach((b) => {
    const on = b.dataset.vista === (NV_MENU[v] || v);
    b.classList.toggle('is-active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  if (v === 'simulador') {
    NV.irA(opts.paso ?? NV.paso ?? 0, false);
    dash.draw('bc-sim');
  } else {
    nvAll('#hs-abrir-guardar').forEach((b) => { b.hidden = true; });
    nvCerrarGuardar();
    dash.setLink(v);
    (NV_DIBUJOS[v] || []).forEach((n) => dash.draw(n));
  }
  if (opts.scroll !== false) nvAll('.hs').forEach((el) => el.scrollIntoView({ block: 'start' }));
  // el chat de mercados se ajusta al alto visible después de mostrarse
  if ((v === 'mercados' || v === 'clientes') && NV.altura) requestAnimationFrame(() => requestAnimationFrame(NV.altura));
}
NV.ir = nvIr;

// nueva simulación: parte de los valores sugeridos de Harry, en dólares, desde el paso 1
function nvNueva() {
  // una simulación nueva parte sin cartera de cliente (Simular con Harry la vuelve a fijar)
  NV.carteraSim = null;
  nvAll('#cartera-simulada').forEach((e) => { e.hidden = true; });
  const d = NV.draft;
  Object.assign(d, NV.copia(NV.baseMoneda('USD')));
  d.etfs = null; d.moneda = 'USD';
  NV.simulado = false; NV.maxPaso = 0; NV.paso = 0; NV.simNombre = null; NV.perfilVer = null; NV.npOk = false; NV.pmAvz = false;
  for (const k of Object.keys(NV.err || {})) NV.err[k] = [];
  NV.cargarCampos();
  nvIr('simulador', { paso: 0 });
}
NV.nueva = nvNueva;

nvAll('[data-vista]').forEach((b) => b.addEventListener('click', () => nvIr(b.dataset.vista)));
nvAll('[data-nueva-sim]').forEach((b) => b.addEventListener('click', nvNueva));

// guardar: botón arriba a la derecha que abre un panel con el nombre
nvAll('#hs-abrir-guardar').forEach((b) => b.addEventListener('click', () => {
  const pop = document.querySelector('#hs-pop-guardar');
  if (!pop) return;
  const abrir = pop.hidden;
  pop.hidden = !abrir;
  b.setAttribute('aria-expanded', String(abrir));
  if (!abrir) return;
  nvAll('#hs-guardado-ok, #hs-guardado-err').forEach((p) => { p.hidden = true; });
  nvAll('#hs-form-guardar').forEach((f) => { f.hidden = false; });
  const inp = pop.querySelector('#hs-nombre-sim');
  if (inp) { inp.value = NV.simNombre || ''; inp.focus(); }
}));
nvAll('#hs-cerrar-guardar').forEach((b) => b.addEventListener('click', nvCerrarGuardar));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') nvCerrarGuardar(); });

dash.draw('bc-sim', (el) => { el.textContent = NV.simNombre || 'Nueva simulación'; });
dash.draw('home-n', (el) => {
  const g = dash.data('guardadas');
  if (g.status !== 'ok') { el.textContent = '—'; return; }
  el.textContent = String(Array.isArray(g.data) ? g.data.length : 0);
});

// al abrir se parte en inicio (o en portafolios si el enlace lo trae): una simulación sin terminar no se recupera
let nvHash = '';
nvHash = NV.hashInicial || '';
nvIr(['portafolios', 'clientes', 'mercados', 'campanas'].includes(nvHash) ? nvHash : 'inicio', { scroll: false, reemplazar: true });

// atrás / adelante: el simulador y la ficha de cliente necesitan su contexto; sin él se vuelve a su sección
window.addEventListener('popstate', () => {
  let v = String(location.hash || '').replace(/^#/, '');
  if (/^paso-\d+$/.test(v)) v = 'simulador'; // el simulador marca su paso en el link
  if (v === 'cliente' && !NV.clienteSel) v = 'clientes';
  if (v === 'portafolio' && !NV.pfSel) v = 'portafolios';
  if (v === 'custom' && !NV.ed) v = 'portafolios';
  if (v === 'campana' && !NV.cpSel) v = 'campanas';
  if (v === 'campana-nueva' && !NV.cp) v = 'campanas';
  if (v === 'simulador' && !NV.draft) v = 'portafolios';
  if (v !== NV.vista) nvIr(v, { hist: false });
});

function nvCerrarCuenta() {
  nvAll('#hs-pop-cuenta').forEach((p) => { p.hidden = true; });
  nvAll('#hs-abrir-cuenta').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}
nvAll('#hs-abrir-cuenta').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation();
  const pop = document.querySelector('#hs-pop-cuenta');
  if (!pop) return;
  pop.hidden = !pop.hidden;
  b.setAttribute('aria-expanded', String(!pop.hidden));
}));
document.addEventListener('click', (e) => { if (!e.target.closest('#hs-pop-cuenta, #hs-abrir-cuenta')) nvCerrarCuenta(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') nvCerrarCuenta(); });
