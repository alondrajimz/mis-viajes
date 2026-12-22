// Genera data/regiones.json, data/paises.json y data/ciudades.json.
// Fuentes: Natural Earth 10m (dominio público) y GeoNames (CC BY 4.0, vía npm all-the-cities).
// Uso, en una carpeta de trabajo con `npm i mapshaper all-the-cities`:
//   node build-map.js <carpeta con a1.json, a0.json, pp.json> <carpeta de salida>
// a1 = ne_10m_admin_1_states_provinces, a0 = ne_10m_admin_0_countries, pp = ne_10m_populated_places
// OJO: los viajes guardados apuntan a los id de región; no cambiar cómo se forman.
const fs = require('fs'), path = require('path')
const { createRequire } = require('module')
const req = createRequire(process.cwd() + '/')
const [, , SRC, OUT] = process.argv
const read = f => JSON.parse(fs.readFileSync(path.join(SRC, f), 'utf8'))
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const ES = {
  ITA: { "Valle d'Aosta": 'Valle de Aosta', Piemonte: 'Piamonte', Lombardia: 'Lombardía', 'Trentino-Alto Adige': 'Trentino-Alto Adigio', 'Emilia-Romagna': 'Emilia-Romaña', Marche: 'Marcas', Veneto: 'Véneto', 'Friuli-Venezia Giulia': 'Friul-Venecia Julia', Abruzzo: 'Abruzos', Apulia: 'Apulia', Lazio: 'Lacio', Toscana: 'Toscana', Sicily: 'Sicilia', Sardegna: 'Cerdeña', Umbria: 'Umbría' },
  FRA: { 'Guyane française': 'Guayana Francesa', 'Hauts-de-France': 'Alta Francia', 'Grand Est': 'Gran Este', "Provence-Alpes-Côte-d'Azur": 'Provenza-Alpes-Costa Azul', 'Auvergne-Rhône-Alpes': 'Auvernia-Ródano-Alpes', 'Nouvelle-Aquitaine': 'Nueva Aquitania', Occitanie: 'Occitania', 'Bourgogne-Franche-Comté': 'Borgoña-Franco Condado', 'Pays de la Loire': 'Países del Loira', Bretagne: 'Bretaña', Normandie: 'Normandía', Martinique: 'Martinica', Guadeloupe: 'Guadalupe', Réunion: 'Reunión', Corse: 'Córcega', 'Centre-Val de Loire': 'Centro-Valle del Loira', 'Île-de-France': 'Isla de Francia (París)' },
  ESP: { 'Foral de Navarra': 'Navarra', Valenciana: 'Comunidad Valenciana', 'Canary Is.': 'Islas Canarias', Madrid: 'Comunidad de Madrid' },
  GBR: { 'North West': 'Noroeste de Inglaterra', 'West Midlands': 'Tierras Medias Occidentales', 'South West': 'Suroeste de Inglaterra', 'North East': 'Noreste de Inglaterra', 'Yorkshire and the Humber': 'Yorkshire y Humber', 'East Midlands': 'Tierras Medias Orientales', East: 'Este de Inglaterra', 'South East': 'Sureste de Inglaterra', 'Greater London': 'Gran Londres', Scotland: 'Escocia', Wales: 'Gales', 'Northern Ireland': 'Irlanda del Norte' },
  AZE: { 'Naxçıvan Autonomous Republic': 'Najicheván' }, MLT: { 'Malta Xlokk': 'Malta sureste', 'Malta Majjistral': 'Malta noroeste' },
}
const GROUP = new Set(['ITA', 'FRA', 'ESP', 'GBR', 'SVN', 'LVA', 'PHL', 'MKD', 'AZE', 'MLT', 'KOS'])
const RENAME = { 'MX-DIF': 'Ciudad de México', 'MX-CMX': 'Ciudad de México', 'MX-VER': 'Veracruz', 'MX-COA': 'Coahuila' }

const a1 = read('a1.json')
a1.features = a1.features.filter(f => f.properties.name && f.properties.adm0_a3 !== 'ATA')
for (const f of a1.features) {
  const p = f.properties
  let c = p.adm0_a3, id = p.adm1_code, n = RENAME[p.iso_3166_2] || p.name_es || p.name
  if (/^(Crimea|Sevastopol)$/.test(p.name)) c = 'UKR'
  if (GROUP.has(c)) {
    let g = p.region || p.name
    if (c === 'GBR' && p.geonunit !== 'England') g = p.geonunit
    if (c === 'MKD' && /Skopje/.test(g)) g = 'Skopje'
    id = c + '-' + norm(g)
    n = ES[c]?.[g] || g.replace(/ Economic Region| \(Region.*/, '')
  }
  f.properties = { id, n, c }
}

const pais = {}
const CONT = { Africa: 'África', Asia: 'Asia', Europe: 'Europa', 'North America': 'América del Norte', 'South America': 'América del Sur', Oceania: 'Oceanía' }
const has = new Set(a1.features.map(f => f.properties.c)), iso = {}
for (const { properties: p } of read('a0.json').features) {
  if (!has.has(p.ADM0_A3)) continue
  pais[p.ADM0_A3] = { n: p.NAME_ES, k: CONT[p.CONTINENT] || 'Islas' }
  if (p.ISO_A2_EH !== '-99') iso[p.ISO_A2_EH] ??= p.ADM0_A3
}

// Ciudades: región por punto-en-polígono sobre la geometría sin simplificar.
const polys = []
for (const f of a1.features) for (const P of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) {
  let a = 999, b = 999, c = -999, d = -999
  for (const [x, y] of P[0]) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y }
  polys.push({ P, a, b, c, d, p: f.properties })
}
const inRing = (r, x, y) => { let s = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) s = !s } return s }
function region(x, y, c) {
  for (const q of polys) if (x >= q.a && x <= q.c && y >= q.b && y <= q.d && inRing(q.P[0], x, y) && !q.P.slice(1).some(h => inRing(h, x, y))) return q.p.id
  let best = null, bd = 0.25
  for (const q of polys) if ((!c || q.p.c === c) && x > q.a - .5 && x < q.c + .5 && y > q.b - .5 && y < q.d + .5) for (const [u, v] of q.P[0]) { const d = (u - x) ** 2 + (v - y) ** 2; if (d < bd) { bd = d; best = q.p.id } }
  return best
}
const out = [], grid = new Map(), key = (x, y) => Math.round(x * 4) + ',' + Math.round(y * 4)
const add = (n, x, y, pop, c, alt) => {
  const r = region(x, y, c); if (!r) return
  out.push([n, +x.toFixed(3), +y.toFixed(3), r, pop])
  const k = key(x, y); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(...alt.map(norm))
}
for (const { properties: p } of read('pp.json').features) add(p.NAME_ES || p.NAME, p.LONGITUDE, p.LATITUDE, Math.max(p.POP_MAX, 0), p.ADM0_A3, [p.NAME, p.NAME_ES, p.NAME_EN, p.NAMEASCII])
for (const g of req('all-the-cities')) {
  if (g.population < (g.country === 'MX' ? 1000 : 30000) || g.featureCode === 'PPLX') continue
  const [x, y] = g.loc.coordinates, n = norm(g.name)
  let dup = false
  for (let i = -1; i < 2 && !dup; i++) for (let j = -1; j < 2; j++) if (grid.get((Math.round(x * 4) + i) + ',' + (Math.round(y * 4) + j))?.includes(n)) dup = true
  if (!dup) add(g.name, x, y, g.population, iso[g.country], [g.name])
}
out.sort((a, b) => b[4] - a[4])
const rid = [...new Set(out.map(c => c[3]))], ri = new Map(rid.map((r, i) => [r, i]))
fs.writeFileSync(path.join(OUT, 'ciudades.json'), JSON.stringify({ r: rid, c: out.map(c => [c[0], c[1], c[2], ri.get(c[3])]) }))
fs.writeFileSync(path.join(OUT, 'paises.json'), JSON.stringify(pais))
console.log(Object.keys(pais).length, 'países,', out.length, 'ciudades')

req('mapshaper').applyCommands('-i a1.json -clean -dissolve id copy-fields=n,c -simplify weighted 11% keep-shapes -clean -o regiones.json format=topojson quantization=60000 id-field=id', { 'a1.json': JSON.stringify(a1) }).then(o => {
  const t = JSON.parse(o['regiones.json']); t.objects = { r: Object.values(t.objects)[0] }
  for (const g of t.objects.r.geometries) delete g.properties.id
  fs.writeFileSync(path.join(OUT, 'regiones.json'), JSON.stringify(t))
  console.log(t.objects.r.geometries.length, 'regiones')
})
