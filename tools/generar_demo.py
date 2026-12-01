"""Genera files/runtime/demo.js: base de clientes ficticia y coherente para la maqueta.

100 clientes, 4 asesores, AUM cercano a USD 40 M, 10 estrategias modelo de Harry (5 perfiles x USD/CLP).
La rentabilidad de 12 meses de cada estrategia se calcula con los precios de files/datasets, con los
mismos pesos fijos que usa la plataforma, para que Clientes, Portafolios y Mercados cuadren entre sí.

Uso: python3 tools/generar_demo.py   (determinístico: misma semilla, mismos datos)
"""
import csv
import json
import math
import pathlib
import random

RAIZ = pathlib.Path(__file__).resolve().parent.parent
DATOS = RAIZ / 'files' / 'datasets'
SALIDA = RAIZ / 'files' / 'runtime' / 'demo.js'
TC = 950  # dólar referencial, el mismo que usa Harry Clientes para sumar monedas
HOY = '2026-10'  # último mes con precios
rnd = random.Random(2026)

# ---------- precios ----------
def leer(nombre):
    with open(DATOS / nombre, newline='') as f:
        filas = list(csv.reader(f))
    cab, cuerpo = filas[0], filas[1:]
    meses = [r[0][:7] for r in cuerpo]
    tickers = cab[1:]
    val = [[float(x) if x not in ('', None) else None for x in r[1:]] for r in cuerpo]
    return meses, tickers, val

PRECIOS = {'USD': leer('precios.csv'), 'CLP': leer('precios_clp.csv')}

def rent12(pesos, moneda):
    meses, tickers, val = PRECIOS[moneda]
    idx = [(tickers.index(t), w) for t, w in pesos.items() if t in tickers]
    last = len(meses) - 1
    v = 1.0
    for i in range(last - 11, last + 1):
        s = sw = 0.0
        for j, w in idx:
            a, b = val[i - 1][j], val[i][j]
            if a and b:
                s += w * (b / a - 1); sw += w
        v *= 1 + (s / sw if sw else 0)
    return round(v - 1, 4)

# ---------- estrategias modelo ----------
RF, RV, TEM, CMD = 'Renta fija', 'Renta variable', 'Renta variable temática', 'Commodities'
CLASE = {
    'BSV': RF, 'VGSH': RF, 'AGG': RF, 'VTIP': RF, 'VGIT': RF, 'TLH': RF, 'BIL': RF,
    'SPYM': RV, 'QQQM': RV, 'SPMD': RV, 'EFA': RV, 'PWB': RV,
    'VWO': TEM, 'XLV': TEM, 'ARKK': TEM, 'BITO': TEM, 'MCHI': TEM, 'ILF': TEM, 'QCLN': TEM,
    'IAU': CMD, 'SLV': CMD, 'CPER': CMD,
    'CFIETFCD': RF, 'CFIETFCC': RF, 'CFIETFLP': RF, 'CFIETFGE': RF,
    'CFISPETF': RV, 'CFINASDAQ': RV, 'CFIETFIPSA': RV,
    'CHILE.SN': TEM, 'SQM-B.SN': TEM, 'FALABELLA.SN': TEM, 'COPEC.SN': TEM, 'CENCOSUD.SN': TEM, 'BCI.SN': TEM, 'ITAUCL.SN': TEM,
}
MODELOS = {
    ('Conservador', 'USD'): {'BSV': .30, 'VGSH': .20, 'AGG': .25, 'VTIP': .10, 'SPYM': .15},
    ('Moderado', 'USD'): {'AGG': .30, 'BSV': .15, 'VGIT': .10, 'SPYM': .30, 'EFA': .10, 'IAU': .05},
    ('Balanceado', 'USD'): {'SPYM': .45, 'AGG': .30, 'QQQM': .15, 'IAU': .06, 'XLV': .04},
    ('Crecimiento', 'USD'): {'SPYM': .35, 'QQQM': .30, 'SPMD': .10, 'XLV': .10, 'EFA': .08, 'AGG': .07},
    ('Agresivo', 'USD'): {'SPYM': .30, 'SPMD': .20, 'QQQM': .20, 'XLV': .12, 'ILF': .10, 'CPER': .08},
    ('Conservador', 'CLP'): {'CFIETFCD': .40, 'CFIETFCC': .28, 'CFISPETF': .22, 'CHILE.SN': .10},
    ('Moderado', 'CLP'): {'CFIETFCC': .35, 'CFIETFLP': .15, 'CFISPETF': .25, 'CFIETFIPSA': .15, 'CHILE.SN': .10},
    ('Balanceado', 'CLP'): {'CFIETFCC': .25, 'CFIETFLP': .10, 'CFISPETF': .25, 'CFIETFIPSA': .15, 'CFINASDAQ': .15, 'CHILE.SN': .10},
    ('Crecimiento', 'CLP'): {'CFISPETF': .30, 'CFINASDAQ': .25, 'CFIETFIPSA': .25, 'CFIETFCC': .10, 'SQM-B.SN': .05, 'FALABELLA.SN': .05},
    ('Agresivo', 'CLP'): {'CFINASDAQ': .30, 'CFISPETF': .25, 'CFIETFIPSA': .15, 'SQM-B.SN': .10, 'BCI.SN': .10, 'ITAUCL.SN': .10},
}
RENT = {k: rent12(v, k[1]) for k, v in MODELOS.items()}
PERFILES = ['Conservador', 'Moderado', 'Balanceado', 'Crecimiento', 'Agresivo']

# ---------- clientes ----------
NOMBRES = ['Sofía', 'Martina', 'Isidora', 'Florencia', 'Antonia', 'Josefa', 'Catalina', 'Valentina', 'Emilia', 'Trinidad', 'Fernanda', 'Javiera', 'Constanza', 'Francisca', 'Magdalena', 'Ignacia',
           'Benjamín', 'Vicente', 'Matías', 'Joaquín', 'Agustín', 'Tomás', 'Sebastián', 'Cristóbal', 'Felipe', 'Diego', 'Nicolás', 'Andrés', 'Rodrigo', 'Gonzalo', 'Francisco', 'Ignacio']
APELLIDOS = ['González', 'Muñoz', 'Rojas', 'Díaz', 'Pérez', 'Soto', 'Contreras', 'Silva', 'Martínez', 'Sepúlveda', 'Morales', 'Rodríguez', 'López', 'Fuentes', 'Hernández', 'Torres', 'Araya', 'Flores',
             'Espinoza', 'Valenzuela', 'Castillo', 'Tapia', 'Reyes', 'Gutiérrez', 'Castro', 'Pizarro', 'Álvarez', 'Vásquez', 'Sánchez', 'Fernández', 'Ramírez', 'Carrasco', 'Cortés', 'Herrera',
             'Larraín', 'Errázuriz', 'Matte', 'Undurraga', 'Vial', 'Edwards', 'Ossa', 'Valdés', 'Lyon', 'Echeverría', 'Correa', 'Montes', 'Arrieta', 'Lenca']
EMPRESAS = ['Inversiones Los Andes', 'Inversiones Lenca', 'Agrícola San Pedro', 'Inmobiliaria Costanera', 'Viña Santa Clara', 'Constructora Pocuro Sur', 'Transportes Atacama', 'Inversiones Maipo',
            'Pesquera Austral', 'Inversiones Cordillera', 'Logística del Pacífico', 'Inversiones El Roble', 'Comercial Antumapu', 'Ingeniería Quillay', 'Inversiones Bellavista', 'Servicios Mineros Loa',
            'Inversiones Tres Montes', 'Distribuidora Ñuble', 'Inversiones Aconcagua', 'Clínica Dental Alameda', 'Laboratorio Andino', 'Inversiones Pirque', 'Hotelera Puerto Varas', 'Forestal Biobío',
            'Inversiones Santa Rosa', 'Tecnología Austral']
FAMILIAS = ['Familia Arrieta', 'Familia Larraín', 'Familia Undurraga', 'Familia Echeverría', 'Familia Ossa', 'Familia Vial', 'Familia Montes', 'Familia Correa']
FUNDACIONES = ['Fundación Mar Abierto', 'Fundación Educa Sur', 'Fundación Cordillera Verde', 'Fundación Arte Vivo', 'Fundación Salud Rural', 'Fundación Niñez Activa']
ASESORES = [('Camila Soto', .32), ('Martín Rojas', .26), ('Valentina Pérez', .24), ('Tomás Fuentes', .18)]

def elegir(pares):
    x, acc = rnd.random(), 0
    for v, p in pares:
        acc += p
        if x <= acc:
            return v
    return pares[-1][0]

def mes_entre(a, b):
    ya, ma = map(int, a.split('-')); yb, mb = map(int, b.split('-'))
    n = (yb - ya) * 12 + (mb - ma)
    k = rnd.randint(0, max(0, n))
    y, m = ya + (ma - 1 + k) // 12, (ma - 1 + k) % 12 + 1
    return f'{y}-{m:02d}'

def lognorm(mediana, sigma, lo, hi):
    return max(lo, min(hi, mediana * math.exp(rnd.gauss(0, sigma))))

clientes, usados = [], set()
tipos = [('Family office', FAMILIAS)] * 8 + [('Fundación', FUNDACIONES)] * 6 + [('Empresa', EMPRESAS)] * 26
while len(tipos) < 100:
    tipos.append(('Persona', None))
rnd.shuffle(tipos)
pools = {'Family office': FAMILIAS[:], 'Fundación': FUNDACIONES[:], 'Empresa': EMPRESAS[:]}
for k in pools:
    rnd.shuffle(pools[k])
for i, (tipo, _) in enumerate(tipos, start=1):
    if tipo == 'Persona':
        while True:
            nombre = f'{rnd.choice(NOMBRES)} {rnd.choice(APELLIDOS)} {rnd.choice(APELLIDOS)}'
            if nombre not in usados:
                break
    else:
        nombre = pools[tipo].pop()
    usados.add(nombre)
    perfil = elegir([('Conservador', .20), ('Moderado', .20), ('Balanceado', .30), ('Crecimiento', .20), ('Agresivo', .10)])
    if tipo == 'Fundación':
        perfil = rnd.choice(['Conservador', 'Moderado'])
    aum = {'Persona': lognorm(140e3, .75, 25e3, 1.2e6), 'Empresa': lognorm(650e3, .6, 150e3, 3e6),
           'Family office': lognorm(3.2e6, .35, 1.8e6, 6e6), 'Fundación': lognorm(700e3, .5, 250e3, 2e6)}[tipo]
    clientes.append({'cliente_id': str(i), 'nombre': nombre, 'tipo': tipo, 'perfil': perfil,
                     'asesor': elegir(ASESORES), 'cliente_desde': mes_entre('2016-01', '2026-08'), '_aum': aum})

# escala para que el AUM total quede cerca de USD 40 M
esc = 40e6 / sum(c['_aum'] for c in clientes)
for c in clientes:
    c['_aum'] *= esc

carteras, posiciones = [], []
sin = set(rnd.sample(range(100), 2))
desal = set(rnd.sample([i for i in range(100) if i not in sin], 9))
for i, c in enumerate(clientes):
    aum = c.pop('_aum')
    if i in sin:
        continue
    modo = elegir([('ambas', .66), ('usd', .2), ('clp', .14)])
    if c['tipo'] in ('Family office', 'Fundación'):
        modo = 'ambas'
    partes = [('USD', 1.0)] if modo == 'usd' else [('CLP', 1.0)] if modo == 'clp' else [('USD', rnd.uniform(.4, .7))]
    if modo == 'ambas':
        partes.append(('CLP', 1 - partes[0][1]))
    for k, (mon, sh) in enumerate(partes):
        perfil = c['perfil']
        if i in desal and k == 0:
            j = PERFILES.index(perfil)
            perfil = PERFILES[j + 1] if j < 2 else PERFILES[j - 1]
        nombre = f'Harry {perfil} {mon}'
        usd = aum * sh
        monto = round(usd) if mon == 'USD' else round(usd * TC / 1e6) * 1_000_000
        if mon == 'USD':
            monto = round(monto / 1000) * 1000
        inicio = mes_entre(max(c['cliente_desde'], '2019-01'), '2026-09')
        cart = {'cliente_id': c['cliente_id'], 'portafolio': nombre, 'moneda': mon, 'monto': monto, 'inicio': inicio, 'rent_12m': RENT[(perfil, mon)]}
        carteras.append(cart)
        for t, w in MODELOS[(perfil, mon)].items():
            posiciones.append({'cliente_id': c['cliente_id'], 'portafolio': nombre, 'instrumento': t, 'clase': CLASE[t], 'peso': w, 'monto': round(monto * w)})

total = sum(x['monto'] if x['moneda'] == 'USD' else x['monto'] / TC for x in carteras)
datos = {'generado': HOY, 'tc': TC, 'clientes': clientes, 'carteras': carteras, 'posiciones': posiciones,
         'estrategias': [{'portafolio': f'Harry {p} {m}', 'perfil': p, 'moneda': m, 'rent_12m': RENT[(p, m)], 'pesos': MODELOS[(p, m)]} for (p, m) in MODELOS]}
SALIDA.write_text('// Generado por tools/generar_demo.py: base de clientes ficticia para la maqueta. No editar a mano.\n'
                  'window.HARRY_DEMO = ' + json.dumps(datos, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(f'{len(clientes)} clientes · {len(carteras)} carteras · {len(posiciones)} posiciones · AUM USD {total / 1e6:.1f} M')
print({f'{p} {m}': f'{r:+.1%}' for (p, m), r in RENT.items()})
