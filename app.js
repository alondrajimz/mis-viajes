{
const $ = id => document.getElementById(id), KEY = 'viajes.v1', DRAFT = 'viajes.borrador'
const h = (tag, p = {}, ...kids) => { const e = Object.assign(document.createElement(tag), p); for (const [k, v] of Object.entries(p)) if (k.includes('-')) e.setAttribute(k, v); e.append(...kids.flat().filter(x => x != null && x !== false)); return e }
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIV = {}
for (const [n, l] of Object.entries({ estados: 'MEX USA BRA VEN IND AUS DEU AUT NGA MYS', provincias: 'ARG CAN CHN CUB CRI ECU PAN DOM TUR ZAF NLD BEL THA IDN', departamentos: 'COL PER BOL PRY URY GTM HND SLV NIC HTI', prefecturas: 'JPN', cantones: 'CHE' })) for (const c of l.split(' ')) DIV[c] = n
const div = c => DIV[c] || 'regiones'
const join = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + (/^h?i/i.test(norm(l.at(-1))) ? ' e ' : ' y ') + l.at(-1)
const ICON = { cloud: 'M7 18.5a4.5 4.5 0 01-.5-9 6 6 0 0111.5 1.5 3.8 3.8 0 01-.5 7.5z', cup: 'M7 4h10v5a5 5 0 01-10 0zM7 5H4c0 4 1.5 5 3.5 5M17 5h3c0 4-1.5 5-3.5 5M12 14v4M8 20h8M10 18h4', home: 'M4 11l8-7 8 7M6 10v10h12V10', ok: 'M5 12.5l4.5 4.5L19 7.5', city: 'M4 20V9l6-3v14M10 20V4h10v16M3 20h18M14 8h2M14 12h2M14 16h2', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19', x: 'M5 5l14 14M19 5L5 19', pin: 'M12 21s7-6.5 7-12a7 7 0 10-14 0c0 5.5 7 12 7 12zM12 11.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z', globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18', bag: 'M5 8h14v12H5zM9 8V4h6v4M9 12v4M15 12v4' }
const icon = n => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`; return t.content.firstChild }
const tint = id => { const p = place(id); return `--c:${p ? map.C[cc(p)].color : 'var(--btn)'}` }
const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`

// ---------- Datos: viven en este teléfono; si hay cuenta de familia, cloud.js los sincroniza ----------
// viaje: {id,title,places:[{id: región o país, n?,x?,y?}],y,m,d (salida),y2,m2,d2 (regreso),text,album}; los primeros viajes traen days en vez de regreso
const blank = () => ({ trips: [], marks: {}, full: {}, albums: {} })
// Próximo viaje: t.plan. Uno con salida futura siempre lo es; no cuenta como visitado.
const ymd = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate()]
const future = t => { const [y, m, d] = ymd(); return !!t.y && (t.y - y || (t.m ? t.m - m || (t.d ? t.d - d : 0) : 0)) > 0 }
const clean = o => {
  if (!o || !Array.isArray(o.trips)) return null
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  return { trips: o.trips.filter(t => t && t.id && Array.isArray(t.places)).map(t => t.plan === undefined && future(t) ? { ...t, plan: true } : t), marks: obj(o.marks), full: obj(o.full), albums: obj(o.albums), ...(typeof o.home?.id === 'string' && { home: o.home }), ...(o.asked && { asked: 1 }) }
}
const get = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
// Perfiles: cada uno tiene su propia clave. 'yo' conserva la clave original.
const PK = 'viajes.perfiles', BK = 'viajes.copia', TONES = ['#0a84ff', '#7d5ce6', '#c25ad6', '#f08c00', '#16a673', '#12a5bf']
const keyOf = id => id === 'yo' ? KEY : `${KEY}.${id}`
const GOAL = 'MEX' // país prioritario: se resalta y lleva su propio avance
const okProf = o => {
  const list = (Array.isArray(o?.list) ? o.list : []).filter(p => p && /^[a-z0-9]+$/.test(p.id)).map(p => ({ id: p.id, name: String(p.name || '').slice(0, 30), color: TONES.includes(p.color) ? p.color : TONES[0] }))
  return list.length ? { cur: list.some(p => p.id === o.cur) ? o.cur : list[0].id, list } : { cur: 'yo', list: [{ id: 'yo', name: '', color: TONES[0] }] }
}
let prof = okProf(get(PK))
const me = () => prof.list.find(p => p.id === prof.cur)
const load = () => clean(get(keyOf(prof.cur))) || blank()
// Segunda copia automática en IndexedDB, por si iOS vacía localStorage.
const idb = (mode, run) => new Promise((ok, no) => { const o = indexedDB.open('viajes', 1); o.onupgradeneeded = () => o.result.createObjectStore('kv'); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction('kv', mode), q = run(t.objectStore('kv')); t.oncomplete = () => { o.result.close(); ok(q.result) }; t.onabort = () => { o.result.close(); no(t.error) } } })
const mirror = () => { copyAll(); cloud.touch() }
const copyAll = () => { try { const all = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('viajes.') && k !== DRAFT) all[k] = localStorage.getItem(k) } idb('readwrite', o => o.put(all, 'todo')).catch(() => {}) } catch {} }
async function recover() {
  if (localStorage.getItem(PK) || localStorage.getItem(KEY)) return
  const all = await Promise.race([idb('readonly', o => o.get('todo')), new Promise(r => setTimeout(r, 1500))])
  if (!all) return
  for (const k in all) localStorage.setItem(k, all[k])
  prof = okProf(get(PK)); db = load(); memo = null; nube = get(NK)
}
const NK = 'viajes.nube', SK = 'viajes.sinnube' // {base: último estado confirmado por la nube, up: fotos ya subidas}
let nube = get(NK), link = null
const keepNube = () => { try { localStorage.setItem(NK, JSON.stringify(nube)); copyAll() } catch { toast('No se pudo guardar en este teléfono. Revisa el espacio disponible.') } }
const cloud = makeCloud({
  read, write, busy: () => $('ed').open && !!$('ed').querySelector('input,textarea'), // no cambiar datos bajo un formulario abierto
  base: () => nube?.base, setBase: b => { nube.base = b; keepNube() },
  changed: () => { const e = $('nube'); if (e) e.textContent = cloudSay() },
  nextPic: () => { const up = new Set(nube?.up); return allPics().find(id => have.has(id) && !up.has(id)) },
  pic: id => getPic(id), sent: id => { if (nube && !nube.up.includes(id)) { nube.up.push(id); keepNube() } }, fit
})
const allPics = () => prof.list.flatMap(p => dbOf(p.id).trips.flatMap(t => t.photos || []))
// Todo lo del teléfono en el formato de la nube. null = algo no se puede leer: mejor no sincronizar que borrar de más.
function read() {
  const o = { perfiles: {}, viajes: {} }
  for (const p of prof.list) {
    const raw = localStorage.getItem(keyOf(p.id)), was = nube?.base?.perfiles[p.id]
    if (raw == null && was && (Object.keys(was.marks || {}).length || was.home || Object.values(nube.base.viajes).some(t => t.who.includes(p.id)))) return null
    const d = raw == null ? blank() : clean(get(keyOf(p.id))); if (!d) return null
    const { trips, ...rest } = d; o.perfiles[p.id] = { name: p.name, color: p.color, ...rest }
    for (const t of trips) (o.viajes[t.id] ??= { ...t, who: [] }).who.push(p.id)
  }
  return JSON.parse(JSON.stringify(o))
}
function write(o, open = prof.cur) {
  const pos = id => { const i = prof.list.findIndex(p => p.id === id); return i < 0 ? 1e6 : i }
  const ids = Object.keys(o.perfiles).sort((a, b) => pos(a) - pos(b) || (a < b ? -1 : 1))
  const np = okProf({ cur: open, list: ids.map(id => ({ id, name: o.perfiles[id].name, color: o.perfiles[id].color })) }), old = allPics()
  const next = np.list.map(p => { const { name, color, ...rest } = o.perfiles[p.id]; return [keyOf(p.id), JSON.stringify({ ...rest, trips: Object.values(o.viajes).filter(t => t.who.includes(p.id)).map(({ who, ...t }) => t) })] })
  next.push([PK, JSON.stringify(np)])
  const gone = prof.list.filter(p => !np.list.some(q => q.id === p.id)).map(p => keyOf(p.id)), back = [...next.map(x => x[0]), ...gone].map(k => [k, localStorage.getItem(k)])
  try { for (const [k, v] of next) localStorage.setItem(k, v); for (const k of gone) localStorage.removeItem(k) } catch {
    for (const [k, v] of back) try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch {}
    toast('No se pudo guardar en este teléfono. Revisa el espacio disponible.'); return false
  }
  prof = np; db = load(); memo = null; mirror()
  const now = new Set(allPics()); forget(old.filter(id => !now.has(id))); refresh(); return true
}
// Repinta lo que se está viendo sin mover el scroll ni borrar lo que se esté escribiendo.
function refresh() {
  if (!map) return
  $('who').replaceChildren(who()); count(); map.redraw()
  const el = $(view === 'mapa' ? 'sheet' : 'v-' + view), y = el.scrollTop
  if (view !== 'mapa') show(view); else if (cur && !el.hidden && !$('alb')) open(cur); else return
  el.scrollTop = y
}
let db = load(), map, cities = null, cur = null, view = 'mapa', memo = null
const save = () => {
  memo = null; let ok = true
  try { localStorage.setItem(keyOf(prof.cur), JSON.stringify(db)); mirror() } catch { ok = false; toast('No se pudo guardar en este teléfono. Revisa el espacio disponible.') }
  navigator.storage?.persist?.().catch(() => {}); map?.redraw(); count(); return ok
}
const went = () => db.trips.filter(t => !t.plan), plans = () => db.trips.filter(t => t.plan).sort((a, b) => (key(a) || 1e9) - (key(b) || 1e9))
// Viaje compartido: el mismo viaje (mismo id) está en cada perfil que fue, y se guarda en todos a la vez.
const dbOf = id => id === prof.cur ? db : clean(get(keyOf(id))) || blank()
const whoOf = t => state().who[t.id] || [prof.cur]
function putTrip(t, ids, id = t.id) { // t = null lo quita de los perfiles que no estén en ids
  const next = [], back = []
  for (const p of prof.list) {
    const d = dbOf(p.id), had = d.trips.some(x => x.id === id), want = ids.includes(p.id)
    if (had || want) next.push([p.id, { ...d, trips: want ? t ? [...d.trips.filter(x => x.id !== id), t] : d.trips : d.trips.filter(x => x.id !== id) }])
  }
  try { for (const [k, d] of next) { back.push([keyOf(k), localStorage.getItem(keyOf(k))]); localStorage.setItem(keyOf(k), JSON.stringify(d)) } } catch {
    for (const [k, v] of back) try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch {}
    toast('No se pudo guardar en este teléfono. Revisa el espacio disponible.'); return false
  }
  const mineNow = next.find(([k]) => k === prof.cur); if (mineNow) db = mineNow[1]
  return save()
}
const place = id => map.R[id] || map.C[id]
const isC = p => !!p.regs, cc = p => isC(p) ? p.id : p.c
// Un país de una sola región se trata como país completo.
function state() {
  if (memo) return memo
  const regions = {}, countries = {}, towns = [], seen = new Set()
  const hit = id => { const p = place(id); if (!p) return; countries[cc(p)] = 1; if (!isC(p)) regions[id] = 1 }
  for (const id in db.marks) hit(id)
  if (db.home) { hit(db.home.id); seen.add(db.home.n + db.home.id) } // donde vives cuenta como visitado
  for (const t of went()) for (const p of t.places) { hit(p.id); if (p.x != null && !seen.has(p.n + p.id)) { seen.add(p.n + p.id); towns.push(p) } }
  for (const c in db.full) if (map.C[c]) countries[c] = 2
  for (const c in countries) { const rs = map.C[c].regs; if (rs.length === 1 || rs.every(r => regions[r.id])) countries[c] = 2 }
  const who = {}; for (const p of prof.list) for (const t of dbOf(p.id).trips) (who[t.id] ??= []).push(p.id)
  return memo = { who, regions, countries, towns, goal: GOAL, home: db.home, plans: plans().flatMap(t => t.places) }
}
const nReg = c => { const s = state(); return db.full[c] ? map.C[c].regs.length : map.C[c].regs.filter(r => s.regions[r.id]).length }
const key = t => (t.y || 0) * 10000 + (t.m || 0) * 100 + (t.d || 0)
const sorted = l => [...l].sort((a, b) => key(b) - key(a))
const isAt = p => t => t.places.some(q => q.id === p.id || isC(p) && map.R[q.id]?.c === p.id)
const tripsAt = p => sorted(went().filter(isAt(p))), plansAt = p => plans().filter(isAt(p))
const fecha = (y, m, d) => [d, m && MES[m - 1], y].filter(Boolean).join(' de ')
function when(t) {
  const { y, m, d, y2, m2, d2 } = t, a = fecha(y, m, d), b = fecha(y2, m2, d2)
  if (!y2 || a === b || y === y2 && !(m && m2)) return a
  if (y === y2 && m === m2) return d && d2 ? `${d} al ${d2} de ${MES[m - 1]} de ${y}` : a
  return `${y === y2 ? fecha(null, m, d) : a} ${d2 ? 'al' : 'a'} ${b}`
}
// Días contando el de salida y el de regreso; solo si ambas fechas están completas.
const daysOf = t => t.d && t.d2 ? Math.round((Date.UTC(t.y2, t.m2 - 1, t.d2) - Date.UTC(t.y, t.m - 1, t.d)) / 864e5) + 1 : +t.days || 0
const names = t => [...new Set(t.places.map(p => p.n || place(p.id)?.n).filter(Boolean))]
const title = t => t.title || names(t).slice(0, 3).join(', ')

const lives = p => db.home && place(db.home.id) && (db.home.id === p.id || isC(p) && cc(place(db.home.id)) === p.id)
function tell(p) {
  const ts = tripsAt(p), s = state(), c = cc(p), out = [], single = map.C[c].regs.length === 1
  const been = isC(p) ? s.countries[c] : s.regions[p.id] || s.countries[c] === 2
  if (!been) return `Todavía no has ido a ${p.n}.${plansAt(p).length ? ' Ya lo tienes en tus próximos viajes.' : ''}`
  if (lives(p)) out.push(isC(p) || !db.home.n ? `Vives en ${db.home.n || place(db.home.id).n}.` : `Vives aquí, en ${db.home.n}.`)
  if (ts.length) {
    const ys = [...new Set(ts.map(t => +t.y).filter(Boolean))].sort(), days = ts.reduce((a, t) => a + daysOf(t), 0)
    const span = ys.length > 1 ? `, entre ${ys[0]} y ${ys.at(-1)}` : ys.length ? `, en ${ts.length === 1 && ts[0].m ? MES[ts[0].m - 1] + ' de ' : ''}${ys[0]}` : ''
    out.push(`Has ido ${ts.length === 1 ? 'una vez' : ts.length + ' veces'} a ${p.n}${span}.`)
    if (days) out.push(ts.length === 1 ? `Estuviste ${pl(days, 'día', 'días')}.` : `Sumas ${pl(days, 'día', 'días')} de viaje.`)
    const tw = [...new Set(ts.flatMap(t => t.places.filter(q => q.n && (q.id === p.id || isC(p) && map.R[q.id]?.c === c)).map(q => q.n)))]
    if (tw.length) out.push(`Conoces ${join(tw.length > 8 ? [...tw.slice(0, 7), `${tw.length - 7} lugares más`] : tw)}.`)
  } else if (!lives(p)) out.push(`Ya fuiste a ${p.n}. Agrega un viaje para contar cómo fue.`)
  if (isC(p) && !single) {
    const n = nReg(c), all = map.C[c].regs.length
    out.push(s.countries[c] === 2 ? 'Ya recorriste todo el país.' : n ? `Llevas ${n} de ${all} ${div(c)}.` : `Falta elegir qué ${div(c)} visitaste.`)
  }
  return out.join(' ')
}

// Cuánto falta para un próximo viaje.
function wait(t) {
  if (!t.y) return 'Sin fecha todavía'
  if (!t.d) return future(t) ? '' : t.m === ymd()[1] && t.y === ymd()[0] ? 'Es este mes' : !t.m && t.y === ymd()[0] ? 'Es este año' : '¿Ya fuiste?'
  const utc = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5, now = utc(...ymd()), n = utc(t.y, t.m, t.d) - now
  if (n > 0) return n === 1 ? 'Falta 1 día' : `Faltan ${n.toLocaleString('es-MX')} días`
  return n === 0 ? 'Es hoy' : t.d2 && utc(t.y2, t.m2, t.d2) >= now ? 'En curso' : '¿Ya fuiste?'
}
const visited = t => { if (!putTrip({ ...t, plan: false }, whoOf(t))) return; toast('¡Listo! Ya cuenta en tu mapa.'); after(place(t.places[0]?.id)) }

// ---------- Fotos ----------
const albumUrl = s => { const m = (s || '').match(/https:\/\/[^\s<>"]+/); try { const u = new URL(m[0]); return /(^|\.)icloud\.com$/.test(u.hostname) ? u.href : null } catch { return null } }
const albumLink = (url, text, main) => { const u = albumUrl(url); return u && h('a', { className: main ? 'btn main' : '', href: u, target: '_blank', rel: 'noopener' }, text) }
// Un álbum privado no tiene enlace: se guarda su nombre, y el botón lo copia y abre la app Fotos.
const albumName = s => { s = (s || '').trim(); return s && !albumUrl(s) && !/:\/\/|www\.|\.com\b/i.test(s) ? s.slice(0, 80) : null }
const albumOk = s => albumUrl(s) || albumName(s)
const toApp = (n, text, cls) => h('a', { className: cls, href: 'photos-redirect://', onclick: () => { navigator.clipboard?.writeText(n).then(() => toast(`Copié “${n}”. Pégalo en el buscador de Fotos.`), () => toast(`Busca “${n}” en Fotos.`)) } }, text)

// Fotos elegidas de la galería: copias reducidas en IndexedDB; solo salen del teléfono hacia la nube de la familia.
const have = new Set(), thumbs = new Map()
const pdb = (mode, run) => new Promise((ok, no) => { const o = indexedDB.open('viajes-fotos', 1); o.onupgradeneeded = () => o.result.createObjectStore('f'); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction('f', mode), q = run(t.objectStore('f')); t.oncomplete = () => { o.result.close(); ok(q?.result) }; t.onabort = () => { o.result.close(); no(t.error) } } })
const getPic = id => pdb('readonly', o => o.get(id))
const url = buf => URL.createObjectURL(new Blob([buf], { type: 'image/jpeg' }))
const dropPics = ids => { const used = new Set(prof.list.flatMap(p => dbOf(p.id).trips.flatMap(t => t.photos || []))); ids = (ids || []).filter(id => !used.has(id)); if (nube) for (const id of ids) if (nube.up.includes(id)) cloud.dropPic(id); forget(ids) }
const forget = ids => { if (!ids.length) return; for (const id of ids) { have.delete(id); const u = thumbs.get(id); if (u) URL.revokeObjectURL(u); thumbs.delete(id) } pdb('readwrite', o => { for (const id of ids) o.delete(id) }).catch(() => {}) }
const pics = t => (t.photos || []).filter(id => nube || have.has(id))
// Foto local o, si la agregó otra persona, de la nube (y se queda guardada aquí).
async function seePic(id, k) {
  let p = await getPic(id); if (p?.[k] || !nube) return p?.[k]
  await link; const buf = await cloud.fetchPic(id, k === 'big'); if (!buf) return p?.small
  p = { ...await getPic(id), [k]: buf }; pdb('readwrite', o => o.put(p, id)).then(() => { have.add(id); if (nube && !nube.up.includes(id)) { nube.up.push(id); keepNube() } }).catch(() => {}); return buf
}
const jpeg = async (im, max, q) => { const f = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, im.naturalWidth * f); c.height = Math.max(1, im.naturalHeight * f); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); c.width = c.height = 0; if (!b) throw new Error('formato'); return b.arrayBuffer() }
async function fit(buf) { // la nube admite 1 MB por foto
  if (buf.byteLength < 9e5) return buf
  const src = url(buf), im = new Image(); im.src = src
  try { await im.decode(); for (const [m, q] of [[1600, .76], [1400, .66], [1100, .55]]) { const b = await jpeg(im, m, q); if (b.byteLength < 9e5) return b } return jpeg(im, 800, .5) } finally { URL.revokeObjectURL(src) }
}
async function addPic(file) {
  const src = URL.createObjectURL(file), im = new Image()
  try {
    await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('formato')); im.src = src })
    const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), rec = { big: await jpeg(im, 1600, .8), small: await jpeg(im, 360, .78) }
    await pdb('readwrite', o => o.put(rec, id)); have.add(id); return id
  } finally { URL.revokeObjectURL(src) }
}
const near = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting) { near.unobserve(e.target); e.target.dispatchEvent(new Event('near')) } }, { rootMargin: '300px' })
const thumb = id => { const i = h('img', { alt: '' }); if (thumbs.has(id)) i.src = thumbs.get(id); else { i.addEventListener('near', async () => { try { if (!thumbs.has(id)) { const p = await seePic(id, 'small'); if (p && !thumbs.has(id)) thumbs.set(id, url(p)) } if (thumbs.has(id)) i.src = thumbs.get(id) } catch {} }, { once: true }); near.observe(i) } return i }
const strip = t => { const l = pics(t); return l.length ? h('div', { className: 'strip' }, l.map((id, n) => h('button', { type: 'button', 'aria-label': `Ver foto ${n + 1} de ${l.length}`, onclick: () => viewer(l.map(id => ({ id, t })), n) }, thumb(id)))) : null }
function viewer(list, start = 0) {
  const d = $('ver'), urls = [], cap = h('p'), row = h('div', { className: 'slides', tabIndex: 0 })
  const show = n => { const { t } = list[n]; cap.textContent = [title(t), when(t), `${n + 1} de ${list.length}`].filter(Boolean).join(' · ') }
  row.append(...list.map(({ id }) => { const i = h('img', { alt: '' }), s = h('div', {}, i); s.addEventListener('near', async () => { try { const p = await seePic(id, 'big'); if (p && d.open) { const u = url(p); urls.push(u); i.src = u } } catch {} }, { once: true }); near.observe(s); return s }))
  let at = -1; row.onscroll = () => { const n = Math.max(0, Math.min(list.length - 1, Math.round(row.scrollLeft / row.clientWidth))); if (n !== at) show(at = n) }
  const go = n => row.scrollTo({ left: n * row.clientWidth })
  row.onkeydown = e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(at + (e.key === 'ArrowRight' ? 1 : -1)) } }
  d.replaceChildren(row, h('div', { className: 'vtop' }, cap, h('button', { type: 'button', className: 'x', 'aria-label': 'Cerrar fotos', onclick: () => d.close() }, icon('x'))))
  d.onclose = () => { d.replaceChildren(); urls.forEach(u => URL.revokeObjectURL(u)) }
  d.showModal(); go(start); show(at = start); row.focus()
}
function photos(p) {
  const list = new Map(), own = tripsAt(p).flatMap(t => pics(t).map(id => ({ id, t }))), out = []
  if (own.length) out.push(h('button', { className: 'btn main', onclick: () => viewer(own) }, `Ver ${pl(own.length, 'foto', 'fotos')} de ${p.n}`))
  const put = (u, n) => { if (albumOk(u) && !list.has(u)) list.set(u, n) }
  put(db.albums[p.id], `Ver fotos de ${p.n}`)
  if (isC(p)) for (const r of p.regs) put(db.albums[r.id], `Ver fotos de ${r.n}`)
  for (const t of tripsAt(p)) put(t.album, `Fotos: ${title(t)}${t.y ? ` (${t.y})` : ''}`)
  for (const [u, n] of list) { const main = !out.length; out.push(albumUrl(u) ? albumLink(u, n, main) : toApp(albumName(u), `Buscar álbum “${albumName(u)}” en Fotos`, main ? 'btn main' : 'btn')); }
  for (const e of out) if (!e.className) e.className = 'btn'
  if (!out.length) out.push(toApp(p.n, `Buscar “${p.n}” en Fotos`, 'btn main'))
  return out
}
function albumForm(p) {
  const i = h('input', { id: 'alb', value: db.albums[p.id] || '', placeholder: 'Nombre del álbum' }), er = h('p', { className: 'err' })
  const box = h('form', { className: 'field', noValidate: true, onsubmit: e => {
    e.preventDefault()
    if (!i.value.trim()) delete db.albums[p.id]
    else { const u = albumOk(i.value); if (!u) return er.textContent = 'Ese enlace no es de iCloud. Debe empezar con https:// y ser de icloud.com.'; db.albums[p.id] = u }
    if (save()) toast('Álbum guardado'); open(p)
  } }, h('label', { htmlFor: 'alb' }, `Álbum de ${p.n}`), i, er, h('p', { className: 'soft' }, 'Escribe el nombre de tu álbum tal como está en Fotos: el botón lo copia y abre Fotos para que lo pegues en el buscador. El álbum sigue siendo privado. Si ya compartes un enlace de iCloud, también puedes pegarlo aquí.'), h('button', { className: 'btn', style: 'margin-top:10px' }, 'Guardar álbum'))
  return box
}

// ---------- Ficha del lugar ----------
const tripCard = t => h('article', { className: 'trip' },
  h('div', { className: 'top' }, h('div', { className: 'cal', style: tint(t.places[0]?.id), 'aria-hidden': 'true' }, t.m ? [MES[t.m - 1].slice(0, 3), h('b', {}, t.d || String(t.y).slice(2).padStart(3, '’'))] : t.y || icon('bag')), h('div', {}, t.plan && wait(t) && h('div', { className: 'soon' }, wait(t)), h('h3', {}, title(t)),
  h('div', { className: 'soft' }, [when(t), daysOf(t) > 0 && pl(daysOf(t), 'día', 'días'), t.title && names(t).join(', ')].filter(Boolean).join(' · ')))),
  whoOf(t).length > 1 && h('div', { className: 'with' }, prof.list.filter(p => p.id !== prof.cur && whoOf(t).includes(p.id)).map(face), h('span', { className: 'soft' }, `Con ${join(prof.list.filter(p => p.id !== prof.cur && whoOf(t).includes(p.id)).map(nameOf))}`)),
  t.text && h('p', {}, t.text), strip(t),
  h('div', { className: 'acts' }, albumLink(t.album, 'Ver álbum') || (albumName(t.album) && toApp(albumName(t.album), 'Buscar álbum', '')), t.plan && !future(t) && h('button', { className: 'link', onclick: () => visited(t) }, 'Ya fui'), h('button', { className: 'link', onclick: () => edit(t) }, 'Editar')))
function open(p, fly) {
  if (!isC(p) && map.C[p.c].regs.length === 1) p = map.C[p.c]
  cur = p; show('mapa'); map.select(p)
  const c = map.C[cc(p)], s = state(), ts = tripsAt(p), one = c.regs.length === 1
  const been = isC(p) ? s.countries[c.id] : s.regions[p.id] || s.countries[c.id] === 2
  const el = $('sheet'), extra = h('div')
  const toggle = (o, id) => { if (o[id]) delete o[id]; else o[id] = 1; save(); open(p) }
  el.replaceChildren(
    h('div', { className: 'head' }, h('div', { className: 'name', style: tint(p.id) }, h('span', { className: 'pin' }, icon(isC(p) ? 'globe' : 'pin')), h('div', {}, h('h2', {}, p.n), isC(p) ? h('span', { className: 'soft' }, p.k) : h('button', { className: 'link soft', onclick: () => open(c, 1) }, c.n))), h('button', { className: 'x', 'aria-label': 'Cerrar', onclick: shut }, icon('x'))),
    h('p', { className: 'tell' }, tell(p)),
    h('div', { className: 'stack' }, been && photos(p),
      h('div', { className: been ? 'two' : 'stack' }, h('button', { className: been ? 'btn' : 'btn main', onclick: () => edit(null, p) }, 'Agregar viaje'),
        been && h('button', { className: 'btn', onclick: () => { extra.replaceChildren(albumForm(p)); $('alb').focus() } }, db.albums[p.id] ? 'Cambiar álbum' : 'Enlazar álbum')),
      (db.marks[p.id] || !been) && h('button', { className: 'btn', onclick: () => toggle(db.marks, p.id) }, db.marks[p.id] ? 'Quitar marca de visitado' : 'Ya fui, sin agregar viaje'),
      isC(p) && !one && h('button', { className: 'btn', onclick: () => toggle(db.full, p.id) }, db.full[p.id] ? 'Ya no marcar todo el país' : 'Ya visité todo el país'),
      extra),
    ts.length || plansAt(p).length ? h('div', { className: 'trips' }, plansAt(p).map(tripCard), ts.map(tripCard)) : '')
  el.hidden = false; el.scrollTop = 0
  if (fly) map.fly(isC(p) ? p.main : p.lab, { t: 70, b: innerWidth < 760 ? el.offsetHeight - 10 : 40 })
}
function shut() { cur = null; $('sheet').hidden = true; map.select(null) }

// ---------- Buscador ----------
let idx = null
function find(q) {
  q = norm(q); if (q.length < 2) return []
  idx ??= [...Object.values(map.C).map(c => ({ k: norm(c.n), n: c.n, s: 'País', id: c.id })), ...Object.values(map.R).filter(r => map.C[r.c].regs.length > 1).map(r => ({ k: norm(r.n), n: r.n, s: map.C[r.c].n, id: r.id }))]
  const a = [], b = [], c = [], test = (k, o) => { if (k === q) a.push(o); else if (k.startsWith(q)) b.push(o); else if (c.length < 20 && k.includes(' ' + q)) c.push(o) }
  for (const o of idx) test(o.k, o)
  if (cities) for (const t of cities) { t.k ??= norm(t[0]); const r = map.R[cities.r[t[3]]]; if (r) test(t.k, { town: 1, n: t[0], x: t[1], y: t[2], id: r.id, s: r.n === map.C[r.c].n ? r.n : `${r.n}, ${map.C[r.c].n}` }) }
  return [...a, ...b, ...c].slice(0, 12)
}
const results = (ul, list, pickIt) => { ul.replaceChildren(...list.map(o => h('li', {}, h('button', { type: 'button', onclick: () => pickIt(o) }, o.n, h('small', {}, o.s))))); ul.hidden = !list.length }
$('q').oninput = () => { if (!map) return; const l = find($('q').value); results($('res'), l, o => {
  $('q').value = ''; $('res').hidden = true; $('q').blur(); open(place(o.id), 1)
}); if (!l.length && $('q').value.trim().length > 1) { $('res').replaceChildren(h('li', { style: 'padding:12px 14px' }, 'No lo encontré. Busca el estado y agrega el lugar en el viaje.')); $('res').hidden = false } }
$('q').onsearch = () => $('q').oninput()

// ---------- Editor de viaje ----------
function edit(trip, at, draft, plan) {
  const t = structuredClone(draft || trip || { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: '', places: at ? [{ id: at.id }] : [], text: '', album: '', plan: !!plan })
  if (t.days && t.d && !t.y2) { const e = new Date(Date.UTC(t.y, t.m - 1, t.d + +t.days - 1)); t.y2 = e.getUTCFullYear(); t.m2 = e.getUTCMonth() + 1; t.d2 = e.getUTCDate() }
  t.photos ??= []
  const had = db.trips.some(x => x.id === t.id) ? whoOf(t) : [prof.cur]
  t.who = (t.who || had).filter(id => prof.list.some(p => p.id === id))
  const first = JSON.stringify(t), exists = db.trips.some(x => x.id === t.id), dlg = $('ed')
  const keep = () => { try { localStorage.setItem(DRAFT, JSON.stringify(t)) } catch {} }
  const inp = (k, p) => h('input', { id: 'e-' + k, value: t[k] || '', oninput: e => { t[k] = e.target.value; keep() }, ...p })
  const sel = (k, lab, opts) => h('select', { id: 'e-' + k, 'aria-label': lab, onchange: e => { t[k] = +e.target.value || null; keep() } }, h('option', { value: '' }, lab), opts.map(([v, n]) => h('option', { value: v, selected: +t[k] === v }, n)))
  const f = (k, lab, el, hint) => h('div', { className: 'field' }, h('label', { htmlFor: 'e-' + k }, lab), el, hint && h('p', { className: 'soft' }, hint))
  const dates = (x, lab, hint) => h('div', { className: 'field', role: 'group', 'aria-label': lab }, h('span', { className: 'lab' }, lab), h('div', { className: 'when' },
    sel('d' + x, 'Día', Array.from({ length: 31 }, (_, i) => [i + 1, i + 1])), sel('m' + x, 'Mes', MES.map((m, i) => [i + 1, m])),
    inp('y' + x, { inputMode: 'numeric', maxLength: 4, placeholder: 'Año', 'aria-label': 'Año', oninput: e => {
      // El año de regreso acompaña al de salida mientras no se cambie a mano.
      const prev = t['y' + x] || ''; t['y' + x] = e.target.value
      if (!x && String(t.y2 || '') === String(prev)) t.y2 = $('e-y2').value = t.y
      keep()
    } })), hint && h('p', { className: 'soft' }, hint))
  const chips = h('div', { className: 'chips' }), ul = h('ul', { className: 'res', hidden: true }), er = h('p', { className: 'err', role: 'alert' })
  const paint = () => chips.replaceChildren(...t.places.map((p, i) => h('button', { type: 'button', style: tint(p.id), 'aria-label': `Quitar ${p.n || place(p.id)?.n}`, onclick: () => { t.places.splice(i, 1); keep(); paint() } }, `${p.n ? p.n + ', ' : ''}${place(p.id)?.n || p.id}  ×`)))
  const addP = p => {
    if (!t.places.some(q => q.id === p.id && q.n === p.n)) {
      // Una ciudad o estado reemplaza al lugar más general que ya estaba en la lista.
      t.places = t.places.filter(q => q.n || !(p.n && q.id === p.id || q.id === map.R[p.id]?.c)); t.places.push(p)
    }
    pq.value = ''; ul.hidden = true; keep(); paint()
  }
  const pq = h('input', { id: 'e-pq', type: 'search', autocomplete: 'off', placeholder: 'Ciudad, pueblo, estado o país', onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); ul.querySelector('button')?.click() } }, oninput: () => {
    const v = pq.value.trim(), l = find(v).map(o => ({ ...o, go: o.town ? { id: o.id, n: o.n, x: o.x, y: o.y } : { id: o.id } }))
    if (v.length > 1) for (const id of new Set(t.places.map(p => p.id))) if (place(id)) l.push({ n: `Agregar “${v}”`, s: `como lugar de ${place(id).n}`, go: { id, n: v } })
    results(ul, l, o => addP(o.go))
    if (!l.length && v.length > 1) { ul.replaceChildren(h('li', { style: 'padding:12px 14px' }, 'No está en la lista. Agrega primero su estado o país y vuelve a escribirlo.')); ul.hidden = false }
  } })
  const seg = h('div', { className: 'seg', role: 'group', 'aria-label': 'Tipo de viaje' }), whereL = h('label', { htmlFor: 'e-pq' }), textL = h('label', { htmlFor: 'e-text' })
  const paintSeg = () => {
    seg.replaceChildren(...[[false, 'Ya fui'], [true, 'Próximo viaje']].map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(!!t.plan === v), onclick: () => { t.plan = v; keep(); paintSeg() } }, n)))
    whereL.textContent = t.plan ? '¿A dónde vas?' : '¿A dónde fuiste?'; textL.textContent = t.plan ? 'Planes y notas' : 'Diario'
    if ($('e-text')) $('e-text').placeholder = t.plan ? 'Vuelos, hotel, qué quieres conocer…' : 'Qué hiciste, con quién fuiste, qué comiste, qué quieres recordar…'
  }
  const crew = h('div', { className: 'crew' }), paintCrew = () => crew.replaceChildren(...prof.list.map(p => h('button', { type: 'button', 'aria-pressed': String(t.who.includes(p.id)), onclick: () => { t.who = t.who.includes(p.id) ? t.who.filter(x => x !== p.id) : [...t.who, p.id]; keep(); paintCrew() } }, face(p), nameOf(p), t.who.includes(p.id) && icon('ok'))))
  paintCrew()
  let busy = false
  const mine = new Set(t.photos) // todo lo que pasó por el editor, para no dejar copias sueltas
  const pgrid = h('div', { className: 'pgrid' }), pmsg = h('p', { className: 'soft', role: 'status' }), pin = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, id: 'e-pics', onchange: async () => {
    const fs = [...pin.files]; pin.value = ''; if (!fs.length || busy) return
    busy = true; let bad = 0, full = false
    for (const [i, f] of fs.entries()) {
      pmsg.textContent = `Agregando ${i + 1} de ${fs.length}…`
      try { const id = await addPic(f); t.photos.push(id); mine.add(id); keep(); paintP() } catch (e) { if (e?.name === 'QuotaExceededError') { full = true; break } bad++ }
    }
    busy = false; pmsg.textContent = full ? 'Ya no hay espacio en el teléfono para más fotos.' : bad ? `No se ${bad === 1 ? 'pudo abrir 1 foto' : `pudieron abrir ${bad} fotos`}.` : ''
  } })
  const paintP = () => pgrid.replaceChildren(...pics(t).map((id, n) => h('button', { type: 'button', 'aria-label': `Quitar foto ${n + 1}`, onclick: () => { t.photos = t.photos.filter(x => x !== id); keep(); paintP() } }, thumb(id), h('i', {}, icon('x')))))
  const done = () => { localStorage.removeItem(DRAFT); dlg.oncancel = null; dlg.close(); dlg.replaceChildren() }
  const cancel = () => { if (busy) return; if ((!draft && JSON.stringify(t) === first) || confirm('¿Descartar los cambios de este viaje?')) { dropPics([...mine].filter(id => !(db.trips.find(x => x.id === t.id)?.photos || []).includes(id))); done() } }
  const remove = (ids, ask) => { if (busy || !confirm(ask) || !putTrip(null, ids, t.id)) return; dropPics([...mine]); done(); toast('Viaje borrado'); after(cur) }
  const yr = new Date().getFullYear()
  dlg.replaceChildren(h('form', { noValidate: true, onsubmit: e => {
    e.preventDefault(); if (busy) return; const bad = (m, id) => { er.textContent = m; $(id)?.focus() }
    if (!t.places.length) return bad('Elige al menos un lugar de la lista.', 'e-pq')
    for (const [x, cual] of [['', 'salida'], ['2', 'regreso']]) {
      const y = +t['y' + x] || null, m = t['m' + x], d = t['d' + x]
      if (t['y' + x] && !(y >= 1900 && y <= yr + 20)) return bad(`Revisa el año de ${cual}.`, 'e-y' + x)
      if ((m || d) && !y) return bad(`Falta el año de ${cual}.`, 'e-y' + x)
      if (d && !m) return bad(`Falta el mes de ${cual}.`, 'e-m' + x)
      if (d && new Date(y, m - 1, d).getDate() !== d) return bad(`La fecha de ${cual} no existe.`, 'e-d' + x)
      t['y' + x] = y
    }
    if (t.y2 && !t.y) return bad('Falta la fecha de salida.', 'e-y')
    const both = t.m && t.m2, days = both && t.d && t.d2
    if (t.y2 && (t.y2 - t.y || both && t.m2 - t.m || days && t.d2 - t.d) < 0) return bad('El regreso no puede ser antes de la salida.', 'e-d2')
    if (days) delete t.days
    if (t.album?.trim()) { const u = albumOk(t.album); if (!u) return bad('El enlace del álbum debe ser de icloud.com y empezar con https://', 'e-album'); t.album = u }
    t.title = (t.title || '').trim()
    if (!t.who.length) return bad('Elige al menos un perfil.', 'e-pq')
    const auto = !t.plan && future(t); if (auto) t.plan = true
    const { who, ...trip2 } = t; if (!putTrip(trip2, who)) return
    dropPics([...mine].filter(id => !t.photos.includes(id)))
    done(); toast(auto ? 'La salida es en el futuro: quedó en Próximos viajes.' : t.plan ? 'Próximo viaje guardado' : 'Viaje guardado'); after(who.includes(prof.cur) ? place(t.places[0].id) : null)
  } },
    h('div', { className: 'head' }, h('h1', {}, exists ? 'Editar viaje' : 'Nuevo viaje'), h('button', { type: 'button', className: 'x', 'aria-label': 'Cerrar', onclick: cancel }, icon('x'))),
    seg, h('div', { className: 'field' }, whereL, chips, pq, ul),
    prof.list.length > 1 && h('div', { className: 'field', role: 'group', 'aria-label': 'Quiénes van' }, h('span', { className: 'lab' }, 'Perfiles en este viaje'), crew, h('p', { className: 'soft' }, 'El viaje aparece en cada perfil elegido, con el mismo diario y las mismas fotos. Si alguien lo edita, cambia para todos.')),
    dates('', 'Salida'), dates('2', 'Regreso', 'Si no recuerdas el día o el mes, déjalos vacíos.'),
    f('title', 'Nombre del viaje', inp('title', { placeholder: 'Opcional', maxLength: 80 })),
    h('div', { className: 'field' }, textL, h('textarea', { id: 'e-text', value: t.text || '', oninput: e => { t.text = e.target.value; keep() } })),
    h('div', { className: 'field' }, h('span', { className: 'lab' }, 'Fotos'), pgrid, pin, h('button', { type: 'button', className: 'btn', onclick: () => { if (!busy) pin.click() } }, 'Elegir de mi galería'), pmsg, h('p', { className: 'soft' }, nube ? 'Se guarda una copia aquí y en la nube de tu familia. Solo la ven ustedes.' : 'Se guarda una copia privada en este teléfono. No se publica ni se comparte.')),
    f('album', 'Álbum en Fotos', inp('album', { placeholder: 'Nombre del álbum' }), 'Opcional. Escribe el nombre de tu álbum privado, o pega un enlace de iCloud si ya lo compartes.'),
    er, h('button', { className: 'btn main' }, 'Guardar viaje'),
    exists && had.length > 1 && h('button', { type: 'button', className: 'btn', onclick: () => remove(had.filter(id => id !== prof.cur), `¿Quitar “${title(t)}” solo del perfil de ${nameOf(me())}? Los demás lo conservan.`) }, 'Quitar solo de mi perfil'),
    exists && h('button', { type: 'button', className: 'btn', onclick: () => remove([], `¿Borrar “${title(t)}”${had.length > 1 ? ' de todos los perfiles' : ''}? No se puede deshacer.`) }, had.length > 1 ? 'Borrar para todos' : 'Borrar viaje')))
  paintSeg(); paint(); paintP(); dlg.oncancel = e => { e.preventDefault(); cancel() }; dlg.showModal(); dlg.scrollTop = 0; if (at) document.activeElement?.blur?.()
}
const after = p => { if (view === 'mapa') p ? open(p, 1) : shut(); else show(view) }

// ---------- Páginas ----------
function show(v) {
  view = v
  for (const n of ['mapa', 'diario', 'lugares']) $('v-' + n).hidden = n !== v
  for (const b of document.querySelectorAll('nav [data-v]')) b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')
  if (v !== 'mapa') $('sheet').hidden = true
  if (v === 'diario') diary(); if (v === 'lugares') places()
}
const empty = m => h('div', { className: 'empty' }, h('p', {}, m), h('button', { className: 'btn main', onclick: () => edit() }, 'Agregar mi primer viaje'))
function diary() {
  const out = [top('Diario')], next = plans(), past = sorted(went()); let y
  out.push(h('h2', { className: 'year' }, 'Próximos viajes'), ...next.map(tripCard), h('button', { className: 'btn', style: 'margin-top:10px', onclick: () => edit(null, null, null, true) }, 'Agregar próximo viaje'))
  if (!past.length) out.push(h('h2', { className: 'year' }, 'Mis viajes'), empty('Aquí van tus viajes, del más reciente al más antiguo, con lo que quieras recordar de cada uno.'))
  for (const t of past) { const n = t.y || 'Sin fecha'; if (n !== y) out.push(h('h2', { className: 'year' }, n)); y = n; out.push(tripCard(t)) }
  $('v-diario').replaceChildren(...out)
}
const tally = cs => { const n = cs.filter(c => c.un).length, t = cs.length - n; return [(n || !t) && pl(n, 'país', 'países'), t && pl(t, 'territorio', 'territorios')].filter(Boolean).join(' y ') }
const CONTS = ['América del Norte', 'América del Sur', 'Europa', 'Asia', 'África', 'Oceanía']
const pct = v => v.toLocaleString('es-MX', { maximumFractionDigits: v && v < 1 ? 2 : 1 }) + '%'
function stats() {
  const s = state(), all = Object.values(map.C), cs = all.filter(c => s.countries[c.id]), many = c => c.regs.length > 1
  const done = c => s.countries[c.id] === 2 ? c.regs : c.regs.filter(r => s.regions[r.id]), sum = l => l.reduce((a, x) => a + x.geo, 0)
  const un = cs.filter(c => c.un), towns = new Set([...went().flatMap(t => t.places), db.home].filter(p => p?.n).map(p => norm(p.n) + p.id))
  return { cs, un: un.length, unAll: all.filter(c => c.un).length, terr: cs.length - un.length,
    world: cs.reduce((a, c) => a + sum(done(c)), 0) / sum(all) * 100,
    regs: cs.filter(many).reduce((a, c) => a + done(c).length, 0), regsAll: all.filter(many).reduce((a, c) => a + c.regs.length, 0),
    towns: towns.size, days: went().reduce((a, t) => a + daysOf(t), 0), vague: cs.filter(c => !done(c).length),
    conts: CONTS.map(k => ({ k, seen: cs.some(c => c.k === k), n: un.filter(c => c.k === k).length, all: all.filter(c => c.un && c.k === k).length })) }
}
const gauge = (v, c) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 40 40" class="gauge" aria-hidden="true"><circle cx="20" cy="20" r="16"/>${v ? `<circle cx="20" cy="20" r="16" pathLength="100" stroke-dasharray="${v.toFixed(2)} 200" transform="rotate(-90 20 20)"/>` : ''}</svg>`; t.content.firstChild.style.setProperty('--c', c); return t.content.firstChild }
const mini = (pic, name, sub, go) => h('button', { type: 'button', className: 'mini', onclick: go }, pic, h('span', {}, h('b', {}, name), h('small', { className: 'soft' }, sub)))
function goalChip() {
  const c = map.C[GOAL], n = nReg(GOAL), all = c.regs.length
  return mini(gauge(n / all * 100, c.color), `${c.n} ${Math.floor(n / all * 100)}%`, `${n} de ${all} ${div(GOAL)}`, goalOpen)
}
const goalOpen = () => openEd(h('form', { onsubmit: e => e.preventDefault() }, h('div', { className: 'head' }, h('h1', {}, map.C[GOAL].n), h('button', { type: 'button', className: 'x', 'aria-label': 'Cerrar', onclick: closeEd }, icon('x'))), goalCard()), closeEd)

// Competencia: calcula el avance de cada perfil con las mismas reglas que el resumen.
const asProf = (id, fn) => { const d = db, m = memo; db = dbOf(id); memo = null; try { return fn() } finally { db = d; memo = m } }
function ranking(by) {
  const l = prof.list.map(p => asProf(p.id, () => { const x = stats(), n = nReg(GOAL), all = map.C[GOAL].regs.length
    return by === 'mx' ? { p, v: n / all * 100, big: Math.floor(n / all * 100) + '%', sub: `${n} de ${all} ${div(GOAL)}` } : { p, v: x.world, big: pct(x.world), sub: `${pl(x.un, 'país', 'países')} · ${pl(x.regs, 'estado', 'estados')}` } })).sort((a, b) => b.v - a.v)
  for (const x of l) x.pos = 1 + l.filter(y => y.v > x.v + 1e-9).length
  return l
}
function raceChip() {
  const pic = c => { const e = icon('cup'); return h('i', { className: 'cup', style: `--c:${c}` }, e) }
  if (prof.list.length < 2) return mini(pic('#f08c00'), 'Competencia', 'Agrega a tu familia', people)
  const l = ranking(), mine = l.find(x => x.p.id === prof.cur), tie = l.filter(x => x.pos === mine.pos).length > 1
  return mini(pic('#f08c00'), 'Competencia', !l[0].v ? 'Aún nadie empieza' : `${tie ? 'Empate en' : 'Vas en'} ${mine.pos}.º lugar`, () => race())
}
function race(by = 'world') {
  const l = ranking(by), max = l[0].v
  openEd(h('form', { onsubmit: e => e.preventDefault() }, h('div', { className: 'head' }, h('h1', {}, 'Competencia'), h('button', { type: 'button', className: 'x', 'aria-label': 'Cerrar', onclick: closeEd }, icon('x'))),
    h('div', { className: 'seg', role: 'group', 'aria-label': 'Comparar' }, [['world', 'Mundo'], ['mx', map.C[GOAL].n]].map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(k === by), onclick: () => race(k) }, n))),
    h('ol', { className: 'list race' }, l.map(x => h('li', { style: `--c:${x.p.color}` }, h('b', { className: 'pos' }, x.pos), face(x.p), h('div', {}, h('span', {}, h('b', {}, nameOf(x.p) + (x.p.id === prof.cur ? ' (tú)' : '')), h('b', {}, x.big)), h('span', { className: 'bar' }, h('i', { style: `width:${max ? x.v / max * 100 : 0}%` })), h('small', { className: 'soft' }, x.sub))))),
    h('p', { className: 'soft' }, by === 'mx' ? 'Gana quien lleve más estados. La barra compara con el primer lugar.' : 'Gana quien haya recorrido más del mundo, según el tamaño de los estados que visitó. La barra compara con el primer lugar.')), closeEd)
}
function goalCard() {
  const c = map.C[GOAL], s = state(), all = c.regs.length, n = nReg(GOAL), left = all - n, got = r => s.regions[r.id] || s.countries[GOAL] === 2
  const chip = r => h('button', { type: 'button', className: got(r) ? 'got' : '', 'aria-label': `${r.n}: ${db.home?.id === r.id ? 'vives aquí' : got(r) ? 'visitado' : 'pendiente'}`, onclick: () => { closeEd(); open(r, 1) } }, got(r) && icon(db.home?.id === r.id ? 'home' : 'ok'), r.n)
  const by = l => l.sort((a, b) => a.n.localeCompare(b.n, 'es')).map(chip)
  return h('section', { className: 'goal', style: tint(GOAL) },
    h('div', { className: 'gtop' }, h('div', {}, h('p', {}, left ? `${n} de ${all} ${div(GOAL)}. Te ${left === 1 ? 'falta 1' : `faltan ${left}`} para el 100%.` : `¡Completaste los ${all} ${div(GOAL)}!`)), h('b', {}, Math.floor(n / all * 100) + '%')),
    h('span', { className: 'bar' }, h('i', { style: `width:${n / all * 100}%` })),
    n ? h('div', {}, h('h3', {}, 'Ya fui'), h('div', { className: 'states' }, by(c.regs.filter(got)))) : '',
    left ? h('div', {}, h('h3', {}, 'Me faltan'), h('div', { className: 'states' }, by(c.regs.filter(r => !got(r))))) : '',
    h('button', { className: 'link', onclick: homePick }, db.home ? `Vivo en ${db.home.n || place(db.home.id)?.n}. Cambiar` : 'Marcar dónde vivo'))
}
function homePick() {
  const back = () => { if (!db.asked) { db.asked = 1; save() } closeEd(); if (view !== 'mapa') show(view) }
  const set = o => { const old = db.home; if (o) db.home = o; else delete db.home; db.asked = 1; if (!save()) { db.home = old; memo = null; return } closeEd(); toast(o ? `Vives en ${o.n || place(o.id).n}` : 'Quité dónde vives'); if (view === 'mapa') { shut(); start() } else show(view) }
  const ul = h('ul', { className: 'res', hidden: true }), q = h('input', { id: 'h-q', type: 'search', autocomplete: 'off', placeholder: 'Ciudad, pueblo o estado', oninput: () => {
    const l = find(q.value).filter(o => o.town || !isC(place(o.id)) || place(o.id).regs.length === 1); results(ul, l, o => set(o.town ? { id: o.id, n: o.n, x: o.x, y: o.y } : { id: o.id }))
    if (!l.length && q.value.trim().length > 1) { ul.replaceChildren(h('li', { style: 'padding:12px 14px' }, 'No está en la lista. Busca tu estado.')); ul.hidden = false }
  } })
  openEd(h('form', { onsubmit: e => { e.preventDefault(); ul.querySelector('button')?.click() } }, h('div', { className: 'head' }, h('h1', {}, '¿Dónde vives?'), h('button', { type: 'button', className: 'x', 'aria-label': 'Cerrar', onclick: back }, icon('x'))),
    h('div', { className: 'field' }, h('label', { htmlFor: 'h-q' }, 'Busca tu ciudad'), q, ul, h('p', { className: 'soft' }, 'Sale en el mapa con una casita y su estado cuenta como visitado.' + (nube ? ' Solo lo ve tu familia.' : ' Solo se guarda en este teléfono.'))),
    db.home ? h('button', { type: 'button', className: 'btn', onclick: () => set(null) }, `Quitar ${db.home.n || place(db.home.id)?.n || 'mi casa'}`) : h('button', { type: 'button', className: 'btn', onclick: back }, 'Ahora no')), back)
}
function places() {
  const s = state(), x = stats(), nf = n => n.toLocaleString('es-MX')
  const cs = [...x.cs].sort((a, b) => (b.id === GOAL) - (a.id === GOAL) || nReg(b.id) - nReg(a.id) || a.n.localeCompare(b.n, 'es'))
  const tile = (i, c, n, name, sub) => h('div', { style: '--c:' + c }, h('i', {}, icon(i)), h('b', {}, nf(n)), name, sub && h('small', {}, sub))
  const bar = (v, c) => h('span', { className: 'bar', style: c ? '--c:' + c : '' }, h('i', { style: `width:${v}%` }))
  const ring = document.createElement('template'); ring.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43"/>${x.world ? `<circle cx="50" cy="50" r="43" pathLength="100" stroke-dasharray="${x.world.toFixed(3)} 200" transform="rotate(-90 50 50)"/>` : ''}</svg>`
  const stamp = +get(BK), last = stamp ? new Date(stamp) : null
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: restore }), seen = x.conts.filter(c => c.seen).length
  $('v-lugares').replaceChildren(top('Resumen'), h('div', { className: 'minis' }, goalChip(), raceChip()),
    h('div', { className: 'hero' }, h('div', { className: 'ring' }, ring.content, h('b', {}, pct(x.world))), h('div', {}, h('h2', {}, 'del mundo recorrido'), h('p', { className: 'soft' }, 'Suma el tamaño de los estados que visitaste. Tus ciudades cuentan dentro de su estado. No incluye la Antártida.'))),
    x.vague.length ? h('p', { className: 'soft hint' }, `Para que ${x.vague.length === 1 ? 'cuente' : 'cuenten'} en el porcentaje, elige qué estados visitaste en ${join(x.vague.slice(0, 4).map(c => c.n))}${x.vague.length > 4 ? ' y otros' : ''}.`) : '',
    h('div', { className: 'nums' },
      tile('globe', '#0a84ff', x.un, x.un === 1 ? 'país' : 'países', `de ${x.unAll} · ${pct(x.un / x.unAll * 100)}${x.terr ? `, más ${pl(x.terr, 'territorio', 'territorios')}` : ''}`),
      tile('pin', '#16a673', x.regs, x.regs === 1 ? 'estado o región' : 'estados o regiones', `de ${nf(x.regsAll)} · ${pct(x.regs / x.regsAll * 100)}`),
      tile('city', '#c25ad6', x.towns, x.towns === 1 ? 'ciudad o pueblo' : 'ciudades y pueblos', 'registrados en tus viajes'),
      tile('map', '#12a5bf', seen, seen === 1 ? 'continente' : 'continentes', 'de 6, América del Norte y del Sur aparte'),
      tile('bag', '#f08c00', went().length, went().length === 1 ? 'viaje' : 'viajes', plans().length ? `y ${pl(plans().length, 'próximo', 'próximos')}` : ''),
      tile('sun', '#7d5ce6', x.days, x.days === 1 ? 'día de viaje' : 'días de viaje', 'en viajes con salida y regreso')),
    h('h2', { className: 'year' }, 'Países por continente'),
    h('div', { className: 'list' }, x.conts.map(c => h('div', { className: 'pais' }, h('span', {}, h('b', {}, c.k), h('span', { className: 'soft' }, `${c.n} de ${c.all}`)), bar(c.n / c.all * 100, 'var(--btn)')))),
    h('h2', { className: 'year' }, 'Mis países'),
    cs.length ? h('div', { className: 'list' }, cs.map(c => { const all = c.regs.length, n = s.countries[c.id] === 2 ? all : nReg(c.id); return h('button', { className: 'pais', style: tint(c.id), onclick: () => open(c, 1) }, h('span', {}, h('b', {}, c.n), h('span', { className: 'soft' }, all === 1 || n === all ? 'Completo' : `${n} de ${all} ${div(c.id)}`)), bar(n / all * 100)) })) : empty('Todavía no hay lugares. Toca uno en el mapa o agrega un viaje.'),
    h('div', { className: 'back' }, h('h3', {}, 'Respaldo'), h('p', {}, nube ? 'Los viajes y las fotos se guardan solos en este teléfono y en la nube de tu familia. Si quieres, guarda además una copia en tu iCloud Drive. Incluye todos los perfiles, pero no las fotos.' : `Los viajes se guardan solos en este teléfono. Guarda también una copia en iCloud Drive: es lo que te permite recuperarlos si cambias de teléfono o borras la app. Incluye todos los perfiles, pero no las fotos: esas siguen en tu galería.`), h('p', {}, last ? `Última copia: ${fecha(last.getFullYear(), last.getMonth() + 1, last.getDate())}.` : 'Todavía no has guardado ninguna copia.'),
      h('div', { className: 'two' }, h('button', { className: 'btn', onclick: backup }, 'Guardar copia'), h('button', { className: 'btn', onclick: () => file.click() }, 'Recuperar copia')), file),
    h('p', { className: 'soft', style: 'margin-top:20px' }, 'Mapa: Natural Earth. Ciudades: GeoNames (CC BY 4.0).'))
}
async function backup() {
  const d = new Date(), name = `mis-viajes-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}.json`
  const f = new File([JSON.stringify({ perfiles: prof, datos: Object.fromEntries(prof.list.map(p => [p.id, clean(get(keyOf(p.id))) || blank()])) }, null, 1)], name, { type: 'application/json' })
  const did = () => { try { localStorage.setItem(BK, String(Date.now())) } catch {} mirror(); if (view === 'lugares') places() }
  try { if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) { await navigator.share({ files: [f] }); return did() } } catch (e) { if (e.name === 'AbortError') return }
  const a = h('a', { href: URL.createObjectURL(f), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); did()
}
async function restore(e) {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return
  let o = null; try { o = JSON.parse(await f.text()) } catch {}
  const old = clean(o), has = d => d.trips.length || Object.keys(d.marks).length || Object.keys(d.full).length
  if (old) { // copia de antes de los perfiles: entra en el perfil abierto
    if (has(db) && !confirm(`La copia tiene ${pl(old.trips.length, 'viaje', 'viajes')}. ¿Reemplazar lo que hay en el perfil de ${nameOf(me())}${nube ? ', para toda la familia' : ''}?`)) return
    const prev = db; db = old; if (!save()) { db = prev; memo = null; return }
    toast('Copia recuperada'); return show('lugares')
  }
  if (!o?.datos || !Array.isArray(o.perfiles?.list) || !o.perfiles.list.length) return toast('Ese archivo no es una copia de Mis viajes.')
  const np = okProf(o.perfiles), data = np.list.map(p => [p.id, clean(o.datos[p.id]) || blank()]), n = data.reduce((a, [, d]) => a + d.trips.length, 0)
  if ((prof.list.length > 1 || has(db)) && !confirm(`La copia tiene ${pl(np.list.length, 'perfil', 'perfiles')} y ${pl(n, 'viaje', 'viajes')}. ¿Reemplazar todo lo que hay ${nube ? 'en la nube, para toda la familia' : 'en este teléfono'}?`)) return
  const prev = prof.list.map(p => [keyOf(p.id), localStorage.getItem(keyOf(p.id))]).concat([[PK, localStorage.getItem(PK)]])
  try {
    for (const [k] of prev) localStorage.removeItem(k)
    for (const [id, d] of data) localStorage.setItem(keyOf(id), JSON.stringify(d))
    localStorage.setItem(PK, JSON.stringify(np))
  } catch {
    for (const [id] of data) localStorage.removeItem(keyOf(id))
    for (const [k, v] of prev) if (v != null) localStorage.setItem(k, v)
    return toast('No se pudo recuperar la copia. Lo que tenías sigue igual.')
  }
  mirror(); prof = np; db = load(); swap(); toast('Copia recuperada'); show('lugares')
}

// ---------- Perfiles ----------
const nameOf = p => p.name || 'Yo'
const saveProf = () => { try { localStorage.setItem(PK, JSON.stringify(prof)); mirror(); return true } catch { toast('No se pudo guardar en este teléfono. Revisa el espacio disponible.'); return false } }
const face = p => h('span', { className: 'face', style: `--c:${p.color}`, 'aria-hidden': 'true' }, [...nameOf(p)][0].toUpperCase())
const who = () => h('button', { className: 'who', type: 'button', 'aria-label': `Perfil: ${nameOf(me())}`, onclick: people }, face(me()))
const top = t => h('div', { className: 'head' }, h('h1', {}, t), who())
const closeEd = () => { const d = $('ed'); d.oncancel = null; if (d.open) d.close(); d.replaceChildren() }
const openEd = (form, cancel) => { const d = $('ed'); d.replaceChildren(form); d.oncancel = e => { e.preventDefault(); cancel() }; if (!d.open) d.showModal(); d.scrollTop = 0 }
function swap() { memo = null; shut(); $('who').replaceChildren(who()); count(); map?.redraw() }
function pickProf(id) {
  closeEd(); if (id === prof.cur) return
  const was = prof.cur; prof.cur = id; if (!saveProf()) { prof.cur = was; return }
  db = load(); swap(); if (view === 'mapa') start(); else show(view); toast(`Viajes de ${nameOf(me())}`)
}
function people() {
  const row = p => { const d = p.id === prof.cur ? db : clean(get(keyOf(p.id))) || blank()
    return h('div', { className: 'person' }, h('button', { type: 'button', className: 'go', 'aria-current': p.id === prof.cur ? 'true' : 'false', onclick: () => pickProf(p.id) }, face(p), h('span', {}, h('b', {}, nameOf(p)), h('small', { className: 'soft' }, p.id === prof.cur ? `Abierto · ${pl(d.trips.filter(t => !t.plan).length, 'viaje', 'viajes')}` : pl(d.trips.filter(t => !t.plan).length, 'viaje', 'viajes')))), h('button', { type: 'button', className: 'link', 'aria-label': `Editar perfil de ${nameOf(p)}`, onclick: () => profile(p) }, 'Editar')) }
  openEd(h('form', { onsubmit: e => e.preventDefault() }, h('div', { className: 'head' }, h('h1', {}, 'Perfiles'), h('button', { type: 'button', className: 'x', 'aria-label': 'Cerrar', onclick: closeEd }, icon('x'))),
    h('div', { className: 'list' }, prof.list.map(row)), h('button', { type: 'button', className: 'btn', onclick: () => profile() }, 'Agregar perfil'),
    h('button', { type: 'button', className: 'mini fam', onclick: () => family() }, h('i', { className: 'cup', style: '--c:#0a84ff' }, icon('cloud')), h('span', {}, h('b', {}, nube ? 'Mi familia' : 'Compartir con mi familia'), h('small', { className: 'soft', id: 'nube' }, cloudSay()))),
    h('p', { className: 'soft' }, 'Cada perfil tiene su propio mapa, diario y álbumes.')), closeEd)
}
function profile(p, first) {
  let color = p?.color || TONES.find(c => !prof.list.some(q => q.color === c)) || TONES[0]
  const back = () => first ? closeEd() : people(), name = h('input', { id: 'p-name', value: p?.name || '', maxLength: 30, autocomplete: 'off', placeholder: 'Nombre' }), er = h('p', { className: 'err', role: 'alert' })
  const tones = h('div', { className: 'tones', role: 'group', 'aria-label': 'Color' }), paint = () => tones.replaceChildren(...TONES.map((c, i) => h('button', { type: 'button', style: `--c:${c}`, 'aria-label': `Color ${['azul', 'morado', 'rosa', 'naranja', 'verde', 'turquesa'][i]}`, 'aria-pressed': String(c === color), onclick: () => { color = c; paint() } })))
  paint()
  openEd(h('form', { noValidate: true, onsubmit: e => {
    e.preventDefault(); const n = name.value.trim(); if (!n) { er.textContent = 'Escribe un nombre.'; return name.focus() }
    const old = structuredClone(prof)
    if (p) Object.assign(prof.list.find(q => q.id === p.id), { name: n, color })
    else { p = { id: 'p' + Date.now().toString(36), name: n, color }; prof.list.push(p); if (!saveProf()) { prof = old; return } pickProf(p.id); return homePick() }
    if (!saveProf()) { prof = old; return }
    $('who').replaceChildren(who()); if (view !== 'mapa') show(view); first && !db.home ? homePick() : back()
  } }, h('div', { className: 'head' }, h('h1', {}, first ? 'Tu perfil' : p ? 'Editar perfil' : 'Nuevo perfil'), h('button', { type: 'button', className: 'x', 'aria-label': 'Cerrar', onclick: back }, icon('x'))),
    h('div', { className: 'field' }, h('label', { htmlFor: 'p-name' }, first ? '¿Cómo te llamas?' : 'Nombre'), name), h('div', { className: 'field' }, h('span', { className: 'lab' }, 'Color'), tones), er,
    h('button', { className: 'btn main' }, 'Guardar perfil'),
    p && !first && p.id === prof.cur && h('button', { type: 'button', className: 'btn', onclick: homePick }, db.home ? 'Cambiar dónde vivo' : 'Marcar dónde vivo'),
    p && !first && prof.list.length > 1 && h('button', { type: 'button', className: 'btn', onclick: () => {
      const d = clean(get(keyOf(p.id))) || blank()
      if (!confirm(`¿Borrar el perfil de ${nameOf(p)} con ${pl(d.trips.length, 'viaje', 'viajes')}${nube ? ', para toda la familia' : ''}? No se puede deshacer.`)) return
      const old = structuredClone(prof); prof.list = prof.list.filter(q => q.id !== p.id); if (prof.cur === p.id) prof.cur = prof.list[0].id
      if (!saveProf()) { prof = old; return }
      localStorage.removeItem(keyOf(p.id)); db = load(); dropPics(d.trips.flatMap(t => t.photos || [])); mirror(); swap(); if (view !== 'mapa') show(view); people()
    } }, 'Borrar perfil')), back)
}

// ---------- Familia: misma información en todos los teléfonos ----------
const cloudSay = () => !nube ? 'Todos ven lo mismo, cada quien en su teléfono' : cloud.state === 'out' ? 'Vuelve a entrar para sincronizar' : cloud.state === 'error' ? 'No se pudo sincronizar. Toca para reintentar' : !navigator.onLine ? 'Sin conexión. Se subirá al volver' : cloud.state === 'ok' ? 'Al día en todos los teléfonos' : cloud.state === 'saving' ? 'Guardando en la nube…' : 'Conectando…'
const connect = () => link = cloud.boot().then(u => { if (!u) { cloud.state = 'out'; return } return Promise.race([cloud.listen().catch(() => {}), new Promise(r => setTimeout(r, 8000))]) }).catch(() => {})
const oops = e => ({ 'auth/invalid-credential': 'El correo o la contraseña no coinciden.', 'auth/wrong-password': 'El correo o la contraseña no coinciden.', 'auth/user-not-found': 'El correo o la contraseña no coinciden.', 'auth/email-already-in-use': 'Ya hay una cuenta con ese correo. Elige “Ya tengo cuenta”.', 'auth/invalid-email': 'Revisa el correo.', 'auth/missing-email': 'Escribe tu correo.', 'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.', 'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.', 'auth/network-request-failed': 'No hay conexión. Inténtalo otra vez.', 'auth/user-disabled': 'Esa cuenta está desactivada.', unavailable: 'No hay conexión. Inténtalo otra vez.' })[e?.code] || (e?.message === 'red' ? 'No hay conexión. Inténtalo otra vez.' : 'No se pudo conectar. Inténtalo otra vez.')
const codeOf = s => s.toUpperCase().replace(/[^A-Z0-9]/g, ''), codeShow = c => (c || '').replace(/(.{4})(?=.)/g, '$1-')
function family(first, step = nube && cloud.state !== 'out' ? 'in' : 'form', isNew = !nube) {
  const back = () => { if (first) { try { localStorage.setItem(SK, '1') } catch {} closeEd(); welcome() } else people() }
  const er = h('p', { className: 'err', role: 'alert' }), head = t => h('div', { className: 'head' }, h('h1', {}, t), h('button', { type: 'button', className: 'x', 'aria-label': 'Cerrar', onclick: back }, icon('x')))
  const box = (id, lab, p, hint) => h('div', { className: 'field' }, h('label', { htmlFor: id }, lab), h('input', { id, ...p }), hint && h('p', { className: 'soft' }, hint))
  const codeBox = () => box('c-code', 'Código de la familia', { autocomplete: 'off', autocapitalize: 'characters', placeholder: 'XXXX-XXXX-XXXX' }, 'Te lo pasa quien te invitó.')
  const go = h('button', { className: 'btn main' }), run = (text, fn) => { go.textContent = text; return async e => { e.preventDefault(); if (go.disabled) return; go.disabled = true; go.textContent = 'Un momento…'; er.textContent = ''; try { await fn() } catch (e) { console.warn(e); er.textContent = e.say || oops(e) } finally { go.disabled = false; go.textContent = text } } }
  const useCode = async () => {
    const c = codeOf($('c-code').value); if (c.length < 8) throw { say: 'Escribe el código completo.' }
    try { await cloud.join(c) } catch (e) { throw e.code === 'permission-denied' ? { say: 'Ese código no es correcto.' } : e }
  }
  const member = async () => { try { return await cloud.isMember() } catch (e) { throw e.code === 'permission-denied' ? { say: 'Falta publicar las reglas en Firebase.' } : e } }
  if (step === 'in') return openEd(h('form', { onsubmit: e => e.preventDefault() }, head('Mi familia'),
    h('div', { className: 'list' }, h('p', { className: 'soft', id: 'nube' }, cloudSay()), cloud.user()?.email && h('p', {}, cloud.user().email)),
    cloud.state === 'error' && h('button', { type: 'button', className: 'btn main', onclick: () => { connect(); people() } }, 'Reintentar'),
    h('button', { type: 'button', className: 'btn main', onclick: invite }, 'Invitar a alguien'),
    h('p', { className: 'soft' }, 'Quien entre con el código ve y puede editar todos los perfiles, viajes, diarios y fotos.'),
    h('button', { type: 'button', className: 'btn', onclick: async () => {
      if (!confirm('¿Salir de la cuenta en este teléfono? Lo que ya está aquí se queda, pero deja de actualizarse.')) return
      if (cloud.pending() && !confirm('Hay cambios que todavía no se suben a la nube. ¿Salir de todos modos?')) return
      nube = null; localStorage.removeItem(NK); copyAll(); await cloud.leave().catch(() => {}); people()
    } }, 'Salir de la cuenta')), back)
  if (step === 'code') return openEd(h('form', { noValidate: true, onsubmit: run('Entrar', async () => { await useCode(); await enter() }) }, head('Código de la familia'), codeBox(), er, go), back)
  const mail = box('c-mail', 'Correo', { type: 'email', autocomplete: 'email', autocapitalize: 'none', placeholder: 'tucorreo@ejemplo.com' }), pass = box('c-pass', 'Contraseña', { type: 'password', autocomplete: isNew ? 'new-password' : 'current-password' }, isNew && 'Crea una para esta app, de al menos 6 caracteres.')
  openEd(h('form', { noValidate: true, onsubmit: run(isNew ? 'Crear cuenta' : 'Entrar', async () => {
    const m = $('c-mail').value.trim(), p = $('c-pass').value; if (!m) throw { say: 'Escribe tu correo.' }; if (!p) throw { say: 'Escribe tu contraseña.' }
    if (isNew && codeOf($('c-code').value).length < 8) throw { say: 'Escribe el código completo.' }
    await (isNew ? cloud.signUp : cloud.signIn)(m, p)
    if (!await member()) { if (!isNew) return family(first, 'code'); try { await useCode() } catch (e) { family(first, 'code'); $('ed').querySelector('.err').textContent = e.say || oops(e); return } }
    await enter()
  }) }, head('Mi familia'), h('p', { className: 'soft' }, 'Con una cuenta, todos ven los mismos perfiles, viajes y fotos, cada quien en su teléfono.'),
    h('div', { className: 'seg', role: 'group', 'aria-label': 'Cuenta' }, [[true, 'Soy nuevo'], [false, 'Ya tengo cuenta']].map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(v === isNew), onclick: () => { const m = $('c-mail').value; family(first, 'form', v); $('c-mail').value = m } }, n))),
    mail, pass, isNew && codeBox(), er, go,
    !isNew && h('button', { type: 'button', className: 'btn', onclick: async () => { const m = $('c-mail').value.trim(); if (!m) return er.textContent = 'Escribe tu correo y vuelve a tocar.'; try { await cloud.reset(m); er.textContent = 'Si ese correo tiene cuenta, te llegará un mensaje para cambiar la contraseña. Revisa también el correo no deseado.' } catch (e) { er.textContent = oops(e) } } }, 'Olvidé mi contraseña'),
    first && h('button', { type: 'button', className: 'btn', onclick: back }, 'Ahora no')), back)
}
async function invite() {
  const text = `Te invito a ver y agregar los viajes de la familia.\n\n1. Abre este enlace en Safari: ${location.origin + location.pathname}\n2. Toca Compartir y luego “Agregar a inicio”.\n3. Abre la app desde el ícono, crea tu cuenta y escribe este código: ${codeShow(cloud.code)}`
  if (!cloud.code) { await cloud.isMember().catch(() => {}); if (!cloud.code) return toast('No se pudo leer el código. Revisa tu conexión.'); return invite() }
  try { if (navigator.share) return await navigator.share({ text }) } catch (e) { if (e.name === 'AbortError') return }
  navigator.clipboard?.writeText(text).then(() => toast('Invitación copiada. Pégala en un mensaje.'), () => toast(`Código: ${codeShow(cloud.code)}`))
}
// Ya con acceso: la primera vez hay que decir qué perfil de la familia es el de este teléfono.
async function enter() {
  await cloud.listen(); link = Promise.resolve()
  if (nube) { closeEd(); cloud.touch(); return toast('Listo, ya estás al día') }
  const R = cloud.remote().perfiles, ids = Object.keys(R).sort()
  if (!ids.length || prof.cur !== 'yo' && R[prof.cur]) return adopt(prof.cur)
  const n = db.trips.length, later = () => { cloud.leave().catch(() => {}); people() }
  openEd(h('form', { onsubmit: e => e.preventDefault() }, h('div', { className: 'head' }, h('h1', {}, '¿Quién eres?'), h('button', { type: 'button', className: 'x', 'aria-label': 'Cerrar', onclick: later }, icon('x'))),
    h('p', { className: 'soft' }, `Elige tu perfil si ya está en la lista.${n ? ` Los ${n === 1 ? 'datos y el viaje' : `datos y los ${n} viajes`} de este teléfono se suman al que elijas.` : ''}`),
    h('div', { className: 'list' }, ids.map(id => h('div', { className: 'person' }, h('button', { type: 'button', className: 'go', onclick: () => adopt(id) }, face(R[id]), h('span', {}, h('b', {}, nameOf(R[id]))))))),
    h('button', { type: 'button', className: 'btn', onclick: () => adopt(prof.cur) }, 'No estoy en la lista')), later)
}
// Une lo de este teléfono con lo de la familia. Nada se borra: marcas y viajes se suman.
function adopt(pick) {
  const L = read(), R = cloud.remote(); if (!L) return toast('No se pudieron leer los datos de este teléfono.')
  const P = cloud.project(R, new Set(Object.keys(R.perfiles))), to = {}, out = { perfiles: { ...P.perfiles }, viajes: { ...P.viajes } }, open = prof.cur
  const fresh = id => id === 'yo' ? 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) : id
  for (const [id, p] of Object.entries(L.perfiles)) {
    const twin = R.perfiles[id] && id !== 'yo' ? id : p.name && Object.keys(R.perfiles).find(k => norm(R.perfiles[k].name) === norm(p.name))
    to[id] = id === open ? (pick === open ? fresh(id) : pick) : twin || fresh(id)
    out.perfiles[to[id]] = out.perfiles[to[id]] ? merge3(undefined, out.perfiles[to[id]], p) : p
  }
  for (const [id, t] of Object.entries(L.viajes)) { const x = { ...t, who: [...new Set(t.who.map(w => to[w]))].sort() }; out.viajes[id] = out.viajes[id] ? merge3(undefined, out.viajes[id], x) : x }
  nube = { base: P, up: [] }; keepNube()
  if (!write(out, to[open])) { nube = null; localStorage.removeItem(NK); return }
  localStorage.removeItem(DRAFT); closeEd(); shut(); if (view === 'mapa') start(); toast('¡Listo! Todos ven la misma información.'); welcome()
}
// Primeras preguntas: nombre y dónde vive.
const welcome = () => { if (!me().name) profile(me(), true); else if (!db.home && !db.asked) homePick() }
let tt; function toast(m) { $('toast').textContent = m; clearTimeout(tt); tt = setTimeout(() => $('toast').textContent = '', 4500) }
function count() {
  if (!map) return
  const s = state(), c = Object.values(map.C).filter(x => s.countries[x.id])
  $('count').textContent = c.length ? `${tally(c)} · ${pl(went().length, 'viaje', 'viajes')}` : 'Toca un lugar al que ya fuiste'
  $('mx').textContent = `${map.C[GOAL].n} ${nReg(GOAL)} de ${map.C[GOAL].regs.length}`
}
const start = () => map.fly(map.C[GOAL].main)
function overview() {
  const s = state(), b = map.box()
  for (const c in s.countries) { const C = map.C[c], rs = C.regs.filter(r => s.regions[r.id]); if (rs.length && s.countries[c] === 1) rs.forEach(r => map.grow(b, r.lab)); else map.grow(b, C.main) }
  if (b[0] > b[2]) return map.fly(map.C.MEX.main)
  const p = Math.max(b[2] - b[0], b[3] - b[1]) * .15 + 4; map.fly([b[0] - p, b[1] - p, b[2] + p, b[3] + p])
}

for (const b of document.querySelectorAll('nav [data-v]')) b.onclick = () => { if (!map) return; if (b.dataset.v === 'mapa' && view === 'mapa') shut(); show(b.dataset.v); if (view === 'mapa' && cur) open(cur) }
$('add').onclick = () => map && edit(null, view === 'mapa' ? cur : null)
$('mx').onclick = () => { if (map) { shut(); start() } }
$('zin').onclick = () => map?.zoom(1.8); $('zout').onclick = () => map?.zoom(1 / 1.8); $('zall').onclick = () => { if (map) { shut(); overview() } }
show('mapa')
const json = f => fetch(f).then(r => { if (!r.ok) throw r.status; return r.json() })
Promise.all([json('data/regiones.json'), json('data/paises.json'), recover().catch(() => {}), Promise.race([pdb('readonly', o => o.getAllKeys()), new Promise(r => setTimeout(r, 2000, []))]).then(l => l.forEach(id => have.add(id))).catch(() => {})]).then(([t, p]) => {
  map = makeMap($('map'), t, p, { state, onTap: x => { $('res').hidden = true; $('q').blur(); x ? open(x) : shut() } })
  $('load').hidden = true; $('who').replaceChildren(who()); mirror(); count(); start()
  const d = get(DRAFT); if (d?.places) edit(null, null, d)
  const web = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone
  if (nube) connect()
  if (!d?.places && !web) nube || localStorage.getItem(SK) ? welcome() : family(true)
  if (web) toast('Para tenerla como app: botón Compartir y “Agregar a inicio”. Hazlo antes de registrar viajes.')
}).catch(e => { console.error(e); $('load').textContent = 'No se pudo cargar el mapa. Revisa tu conexión y vuelve a abrir la app.' })
json('data/ciudades.json').then(j => { cities = j.c; cities.r = j.r }).catch(() => {})
$('ed').addEventListener('close', () => cloud.touch())
const again = () => { cloud.touch(); if (map && nube && !cloud.on && document.visibilityState === 'visible') connect(); const e = $('nube'); if (e) e.textContent = cloudSay() }
addEventListener('online', again); addEventListener('offline', again); document.addEventListener('visibilitychange', again)
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {})
}
