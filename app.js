{
const $ = id => document.getElementById(id), KEY = 'viajes.v1', DRAFT = 'viajes.borrador'
const h = (tag, p = {}, ...kids) => { const e = Object.assign(document.createElement(tag), p); for (const [k, v] of Object.entries(p)) if (k.includes('-')) e.setAttribute(k, v); e.append(...kids.flat().filter(x => x != null && x !== false)); return e }
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const DIV = {}
for (const [n, l] of Object.entries({ estados: 'MEX USA BRA VEN IND AUS DEU AUT NGA MYS', provincias: 'ARG CAN CHN CUB CRI ECU PAN DOM TUR ZAF NLD BEL THA IDN', departamentos: 'COL PER BOL PRY URY GTM HND SLV NIC HTI', prefecturas: 'JPN', cantones: 'CHE' })) for (const c of l.split(' ')) DIV[c] = n
const div = c => DIV[c] || 'regiones'
const join = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + (/^h?i/i.test(norm(l.at(-1))) ? ' e ' : ' y ') + l.at(-1)
const ICON = { x: 'M5 5l14 14M19 5L5 19', pin: 'M12 21s7-6.5 7-12a7 7 0 10-14 0c0 5.5 7 12 7 12zM12 11.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z', globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18', bag: 'M5 8h14v12H5zM9 8V4h6v4M9 12v4M15 12v4' }
const icon = n => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`; return t.content.firstChild }
const tint = id => { const p = place(id); return `--c:${p ? map.C[cc(p)].color : 'var(--btn)'}` }
const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`

// ---------- Datos: viven solo en este teléfono ----------
// viaje: {id,title,places:[{id: región o país, n?,x?,y?}],y,m,d (salida),y2,m2,d2 (regreso),text,album}; los primeros viajes traen days en vez de regreso
const blank = () => ({ trips: [], marks: {}, full: {}, albums: {} })
const clean = o => {
  if (!o || !Array.isArray(o.trips)) return null
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  return { trips: o.trips.filter(t => t && t.id && Array.isArray(t.places)), marks: obj(o.marks), full: obj(o.full), albums: obj(o.albums) }
}
const get = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
// Perfiles: cada uno tiene su propia clave. 'yo' conserva la clave original.
const PK = 'viajes.perfiles', BK = 'viajes.copia', TONES = ['#0a84ff', '#7d5ce6', '#c25ad6', '#f08c00', '#16a673', '#12a5bf']
const keyOf = id => id === 'yo' ? KEY : `${KEY}.${id}`
const okProf = o => {
  const list = (Array.isArray(o?.list) ? o.list : []).filter(p => p && /^[a-z0-9]+$/.test(p.id)).map(p => ({ id: p.id, name: String(p.name || '').slice(0, 30), color: TONES.includes(p.color) ? p.color : TONES[0] }))
  return list.length ? { cur: list.some(p => p.id === o.cur) ? o.cur : list[0].id, list } : { cur: 'yo', list: [{ id: 'yo', name: '', color: TONES[0] }] }
}
let prof = okProf(get(PK))
const me = () => prof.list.find(p => p.id === prof.cur)
const load = () => clean(get(keyOf(prof.cur))) || blank()
// Segunda copia automática en IndexedDB, por si iOS vacía localStorage.
const idb = (mode, run) => new Promise((ok, no) => { const o = indexedDB.open('viajes', 1); o.onupgradeneeded = () => o.result.createObjectStore('kv'); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction('kv', mode), q = run(t.objectStore('kv')); t.oncomplete = () => { o.result.close(); ok(q.result) }; t.onabort = () => { o.result.close(); no(t.error) } } })
const mirror = () => { try { const all = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('viajes.') && k !== DRAFT) all[k] = localStorage.getItem(k) } idb('readwrite', o => o.put(all, 'todo')).catch(() => {}) } catch {} }
async function recover() {
  if (localStorage.getItem(PK) || localStorage.getItem(KEY)) return
  const all = await Promise.race([idb('readonly', o => o.get('todo')), new Promise(r => setTimeout(r, 1500))])
  if (!all) return
  for (const k in all) localStorage.setItem(k, all[k])
  prof = okProf(get(PK)); db = load(); memo = null
}
let db = load(), map, cities = null, cur = null, view = 'mapa', memo = null
const save = () => {
  memo = null; let ok = true
  try { localStorage.setItem(keyOf(prof.cur), JSON.stringify(db)); mirror() } catch { ok = false; toast('No se pudo guardar en este teléfono. Revisa el espacio disponible.') }
  navigator.storage?.persist?.().catch(() => {}); map?.redraw(); count(); return ok
}
const place = id => map.R[id] || map.C[id]
const isC = p => !!p.regs, cc = p => isC(p) ? p.id : p.c
// Un país de una sola región se trata como país completo.
function state() {
  if (memo) return memo
  const regions = {}, countries = {}, towns = [], seen = new Set()
  const hit = id => { const p = place(id); if (!p) return; countries[cc(p)] = 1; if (!isC(p)) regions[id] = 1 }
  for (const id in db.marks) hit(id)
  for (const t of db.trips) for (const p of t.places) { hit(p.id); if (p.x != null && !seen.has(p.n + p.id)) { seen.add(p.n + p.id); towns.push(p) } }
  for (const c in db.full) if (map.C[c]) countries[c] = 2
  for (const c in countries) { const rs = map.C[c].regs; if (rs.length === 1 || rs.every(r => regions[r.id])) countries[c] = 2 }
  return memo = { regions, countries, towns }
}
const nReg = c => { const s = state(); return db.full[c] ? map.C[c].regs.length : map.C[c].regs.filter(r => s.regions[r.id]).length }
const key = t => (t.y || 0) * 10000 + (t.m || 0) * 100 + (t.d || 0)
const sorted = l => [...l].sort((a, b) => key(b) - key(a))
const tripsAt = p => sorted(db.trips.filter(t => t.places.some(q => q.id === p.id || isC(p) && map.R[q.id]?.c === p.id)))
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

function tell(p) {
  const ts = tripsAt(p), s = state(), c = cc(p), out = [], single = map.C[c].regs.length === 1
  const been = isC(p) ? s.countries[c] : s.regions[p.id] || s.countries[c] === 2
  if (!been) return `Todavía no has ido a ${p.n}.`
  if (ts.length) {
    const ys = [...new Set(ts.map(t => +t.y).filter(Boolean))].sort(), days = ts.reduce((a, t) => a + daysOf(t), 0)
    const span = ys.length > 1 ? `, entre ${ys[0]} y ${ys.at(-1)}` : ys.length ? `, en ${ts.length === 1 && ts[0].m ? MES[ts[0].m - 1] + ' de ' : ''}${ys[0]}` : ''
    out.push(`Has ido ${ts.length === 1 ? 'una vez' : ts.length + ' veces'} a ${p.n}${span}.`)
    if (days) out.push(ts.length === 1 ? `Estuviste ${pl(days, 'día', 'días')}.` : `Sumas ${pl(days, 'día', 'días')} de viaje.`)
    const tw = [...new Set(ts.flatMap(t => t.places.filter(q => q.n && (q.id === p.id || isC(p) && map.R[q.id]?.c === c)).map(q => q.n)))]
    if (tw.length) out.push(`Conoces ${join(tw.length > 8 ? [...tw.slice(0, 7), `${tw.length - 7} lugares más`] : tw)}.`)
  } else out.push(`Ya fuiste a ${p.n}. Agrega un viaje para contar cómo fue.`)
  if (isC(p) && !single) {
    const n = nReg(c), all = map.C[c].regs.length
    out.push(s.countries[c] === 2 ? 'Ya recorriste todo el país.' : n ? `Llevas ${n} de ${all} ${div(c)}.` : `Falta elegir qué ${div(c)} visitaste.`)
  }
  return out.join(' ')
}

// ---------- Fotos ----------
const albumUrl = s => { const m = (s || '').match(/https:\/\/[^\s<>"]+/); try { const u = new URL(m[0]); return /(^|\.)icloud\.com$/.test(u.hostname) ? u.href : null } catch { return null } }
const albumLink = (url, text, main) => { const u = albumUrl(url); return u && h('a', { className: main ? 'btn main' : '', href: u, target: '_blank', rel: 'noopener' }, text) }
function photos(p) {
  const list = new Map()
  const put = (u, n) => { if (albumUrl(u) && !list.has(u)) list.set(u, n) }
  put(db.albums[p.id], `Ver fotos de ${p.n}`)
  if (isC(p)) for (const r of p.regs) put(db.albums[r.id], `Ver fotos de ${r.n}`)
  for (const t of tripsAt(p)) put(t.album, `Fotos: ${title(t)}${t.y ? ` (${t.y})` : ''}`)
  const out = [...list].map(([u, n], i) => albumLink(u, n, i === 0))
  // Sin álbum enlazado: copia el nombre y abre la app Fotos para pegarlo en su buscador.
  if (!list.size) out.push(h('a', { className: 'btn main', href: 'photos-redirect://', onclick: () => { navigator.clipboard?.writeText(p.n).then(() => toast(`Copié “${p.n}”. Pégalo en el buscador de Fotos.`), () => toast(`Busca “${p.n}” en Fotos.`)) } }, `Buscar “${p.n}” en Fotos`))
  return out
}
function albumForm(p) {
  const i = h('input', { id: 'alb', type: 'url', value: db.albums[p.id] || '', placeholder: 'https://www.icloud.com/sharedalbum/…' }), er = h('p', { className: 'err' })
  const box = h('form', { className: 'field', noValidate: true, onsubmit: e => {
    e.preventDefault()
    if (!i.value.trim()) delete db.albums[p.id]
    else { const u = albumUrl(i.value); if (!u) return er.textContent = 'Ese enlace no es de iCloud. Debe empezar con https:// y ser de icloud.com.'; db.albums[p.id] = u }
    if (save()) toast('Álbum guardado'); open(p)
  } }, h('label', { htmlFor: 'alb' }, `Enlace del álbum de ${p.n}`), i, er, h('p', { className: 'soft' }, 'En Fotos, abre un álbum compartido, activa “Sitio web público” y copia el enlace. Quien tenga ese enlace podrá ver las fotos.'), h('button', { className: 'btn', style: 'margin-top:10px' }, 'Guardar enlace'))
  return box
}

// ---------- Ficha del lugar ----------
const tripCard = t => h('article', { className: 'trip' },
  h('div', { className: 'top' }, h('div', { className: 'cal', style: tint(t.places[0]?.id), 'aria-hidden': 'true' }, t.m ? [MES[t.m - 1].slice(0, 3), h('b', {}, t.d || String(t.y).slice(2).padStart(3, '’'))] : t.y || icon('bag')), h('div', {}, h('h3', {}, title(t)),
  h('div', { className: 'soft' }, [when(t), daysOf(t) > 0 && pl(daysOf(t), 'día', 'días'), t.title && names(t).join(', ')].filter(Boolean).join(' · ')))),
  t.text && h('p', {}, t.text),
  h('div', { className: 'acts' }, albumLink(t.album, 'Ver fotos'), h('button', { className: 'link', onclick: () => edit(t) }, 'Editar')))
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
    ts.length ? h('div', { className: 'trips' }, ts.map(tripCard)) : '')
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
function edit(trip, at, draft) {
  const t = structuredClone(draft || trip || { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: '', places: at ? [{ id: at.id }] : [], text: '', album: '' })
  if (t.days && t.d && !t.y2) { const e = new Date(Date.UTC(t.y, t.m - 1, t.d + +t.days - 1)); t.y2 = e.getUTCFullYear(); t.m2 = e.getUTCMonth() + 1; t.d2 = e.getUTCDate() }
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
  const done = () => { localStorage.removeItem(DRAFT); dlg.oncancel = null; dlg.close(); dlg.replaceChildren() }
  const cancel = () => { if ((!draft && JSON.stringify(t) === first) || confirm('¿Descartar lo que escribiste?')) done() }
  const yr = new Date().getFullYear()
  dlg.replaceChildren(h('form', { noValidate: true, onsubmit: e => {
    e.preventDefault(); const bad = (m, id) => { er.textContent = m; $(id)?.focus() }
    if (!t.places.length) return bad('Elige al menos un lugar de la lista.', 'e-pq')
    for (const [x, cual] of [['', 'salida'], ['2', 'regreso']]) {
      const y = +t['y' + x] || null, m = t['m' + x], d = t['d' + x]
      if (t['y' + x] && !(y >= 1900 && y <= yr + 5)) return bad(`Revisa el año de ${cual}.`, 'e-y' + x)
      if ((m || d) && !y) return bad(`Falta el año de ${cual}.`, 'e-y' + x)
      if (d && !m) return bad(`Falta el mes de ${cual}.`, 'e-m' + x)
      if (d && new Date(y, m - 1, d).getDate() !== d) return bad(`La fecha de ${cual} no existe.`, 'e-d' + x)
      t['y' + x] = y
    }
    if (t.y2 && !t.y) return bad('Falta la fecha de salida.', 'e-y')
    const both = t.m && t.m2, days = both && t.d && t.d2
    if (t.y2 && (t.y2 - t.y || both && t.m2 - t.m || days && t.d2 - t.d) < 0) return bad('El regreso no puede ser antes de la salida.', 'e-d2')
    if (days) delete t.days
    if (t.album?.trim()) { const u = albumUrl(t.album); if (!u) return bad('El enlace de fotos debe ser de icloud.com y empezar con https://', 'e-album'); t.album = u }
    t.title = (t.title || '').trim()
    const old = db.trips; db.trips = [...old.filter(x => x.id !== t.id), t]
    if (!save()) { db.trips = old; memo = null; return }
    done(); toast('Viaje guardado'); after(place(t.places[0].id))
  } },
    h('div', { className: 'head' }, h('h1', {}, exists ? 'Editar viaje' : 'Nuevo viaje'), h('button', { type: 'button', className: 'x', 'aria-label': 'Cerrar', onclick: cancel }, icon('x'))),
    h('div', { className: 'field' }, h('label', { htmlFor: 'e-pq' }, '¿A dónde fuiste?'), chips, pq, ul),
    dates('', 'Salida'), dates('2', 'Regreso', 'Si no recuerdas el día o el mes, déjalos vacíos.'),
    f('title', 'Nombre del viaje', inp('title', { placeholder: 'Opcional', maxLength: 80 })),
    f('text', 'Diario', h('textarea', { id: 'e-text', value: t.text || '', placeholder: 'Qué hiciste, con quién fuiste, qué comiste, qué quieres recordar…', oninput: e => { t.text = e.target.value; keep() } })),
    f('album', 'Álbum de iCloud', inp('album', { type: 'url', placeholder: 'https://www.icloud.com/sharedalbum/…' }), 'Opcional. Pega el enlace de un álbum compartido con “Sitio web público” activado. Quien tenga el enlace podrá ver las fotos.'),
    er, h('button', { className: 'btn main' }, 'Guardar viaje'),
    exists && h('button', { type: 'button', className: 'btn', onclick: () => { if (!confirm(`¿Borrar “${title(t)}”? No se puede deshacer.`)) return; db.trips = db.trips.filter(x => x.id !== t.id); save(); done(); toast('Viaje borrado'); after(cur) } }, 'Borrar viaje')))
  paint(); dlg.oncancel = e => { e.preventDefault(); cancel() }; dlg.showModal(); dlg.scrollTop = 0; if (at) document.activeElement?.blur?.()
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
  const out = [top('Diario')]; let y
  if (!db.trips.length) out.push(empty('Aquí van tus viajes, del más reciente al más antiguo, con lo que quieras recordar de cada uno.'))
  for (const t of sorted(db.trips)) { const n = t.y || 'Sin fecha'; if (n !== y) out.push(h('h2', { className: 'year' }, n)); y = n; out.push(tripCard(t)) }
  $('v-diario').replaceChildren(...out)
}
function places() {
  const s = state(), cs = Object.keys(s.countries).map(c => map.C[c]).sort((a, b) => nReg(b.id) - nReg(a.id) || a.n.localeCompare(b.n, 'es'))
  const num = (n, a, b, i, c) => h('div', { style: '--c:' + c }, h('i', {}, icon(i)), h('b', {}, n), n === 1 ? a : b), regs = cs.filter(c => c.regs.length > 1).reduce((a, c) => a + nReg(c.id), 0)
  const stamp = +get(BK), last = stamp ? new Date(stamp) : null
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: restore })
  $('v-lugares').replaceChildren(top('Lugares'),
    h('div', { className: 'nums' }, num(cs.length, 'país', 'países', 'globe', '#0a84ff'), num(regs, 'estado', 'estados', 'pin', '#16a673'), num(db.trips.length, 'viaje', 'viajes', 'bag', '#f08c00')),
    cs.length ? h('div', { className: 'list' }, cs.map(c => { const all = c.regs.length, n = s.countries[c.id] === 2 ? all : nReg(c.id); return h('button', { className: 'pais', style: tint(c.id), onclick: () => open(c, 1) }, h('span', {}, h('b', {}, c.n), h('span', { className: 'soft' }, all === 1 || n === all ? 'Completo' : `${n} de ${all} ${div(c.id)}`)), h('span', { className: 'bar' }, h('i', { style: `width:${n / all * 100}%` }))) })) : empty('Todavía no hay lugares. Toca uno en el mapa o agrega un viaje.'),
    h('div', { className: 'back' }, h('h3', {}, 'Respaldo'), h('p', {}, `Los viajes se guardan solos en este teléfono. Guarda también una copia en iCloud Drive: es lo que te permite recuperarlos si cambias de teléfono o borras la app. Incluye todos los perfiles.`), h('p', {}, last ? `Última copia: ${fecha(last.getFullYear(), last.getMonth() + 1, last.getDate())}.` : 'Todavía no has guardado ninguna copia.'),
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
    if (has(db) && !confirm(`La copia tiene ${pl(old.trips.length, 'viaje', 'viajes')}. ¿Reemplazar lo que hay en el perfil de ${nameOf(me())}?`)) return
    const prev = db; db = old; if (!save()) { db = prev; memo = null; return }
    toast('Copia recuperada'); return show('lugares')
  }
  if (!o?.datos || !Array.isArray(o.perfiles?.list) || !o.perfiles.list.length) return toast('Ese archivo no es una copia de Mis viajes.')
  const np = okProf(o.perfiles), data = np.list.map(p => [p.id, clean(o.datos[p.id]) || blank()]), n = data.reduce((a, [, d]) => a + d.trips.length, 0)
  if ((prof.list.length > 1 || has(db)) && !confirm(`La copia tiene ${pl(np.list.length, 'perfil', 'perfiles')} y ${pl(n, 'viaje', 'viajes')}. ¿Reemplazar todo lo que hay en este teléfono?`)) return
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
  db = load(); swap(); if (view === 'mapa') overview(); else show(view); toast(`Viajes de ${nameOf(me())}`)
}
function people() {
  const row = p => { const d = p.id === prof.cur ? db : clean(get(keyOf(p.id))) || blank()
    return h('div', { className: 'person' }, h('button', { type: 'button', className: 'go', 'aria-current': p.id === prof.cur ? 'true' : 'false', onclick: () => pickProf(p.id) }, face(p), h('span', {}, h('b', {}, nameOf(p)), h('small', { className: 'soft' }, p.id === prof.cur ? `Abierto · ${pl(d.trips.length, 'viaje', 'viajes')}` : pl(d.trips.length, 'viaje', 'viajes')))), h('button', { type: 'button', className: 'link', 'aria-label': `Editar perfil de ${nameOf(p)}`, onclick: () => profile(p) }, 'Editar')) }
  openEd(h('form', { onsubmit: e => e.preventDefault() }, h('div', { className: 'head' }, h('h1', {}, 'Perfiles'), h('button', { type: 'button', className: 'x', 'aria-label': 'Cerrar', onclick: closeEd }, icon('x'))),
    h('div', { className: 'list' }, prof.list.map(row)), h('button', { type: 'button', className: 'btn', onclick: () => profile() }, 'Agregar perfil'),
    h('p', { className: 'soft' }, 'Cada perfil tiene su propio mapa, diario y álbumes. Todos se guardan en este teléfono.')), closeEd)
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
    else { p = { id: 'p' + Date.now().toString(36), name: n, color }; prof.list.push(p); if (!saveProf()) { prof = old; return } return pickProf(p.id) }
    if (!saveProf()) { prof = old; return }
    $('who').replaceChildren(who()); if (view !== 'mapa') show(view); back()
  } }, h('div', { className: 'head' }, h('h1', {}, first ? 'Tu perfil' : p ? 'Editar perfil' : 'Nuevo perfil'), h('button', { type: 'button', className: 'x', 'aria-label': 'Cerrar', onclick: back }, icon('x'))),
    h('div', { className: 'field' }, h('label', { htmlFor: 'p-name' }, first ? '¿Cómo te llamas?' : 'Nombre'), name), h('div', { className: 'field' }, h('span', { className: 'lab' }, 'Color'), tones), er,
    h('button', { className: 'btn main' }, 'Guardar perfil'),
    p && !first && prof.list.length > 1 && h('button', { type: 'button', className: 'btn', onclick: () => {
      const d = clean(get(keyOf(p.id))) || blank()
      if (!confirm(`¿Borrar el perfil de ${nameOf(p)} con ${pl(d.trips.length, 'viaje', 'viajes')}? No se puede deshacer.`)) return
      const old = structuredClone(prof); prof.list = prof.list.filter(q => q.id !== p.id); if (prof.cur === p.id) prof.cur = prof.list[0].id
      if (!saveProf()) { prof = old; return }
      localStorage.removeItem(keyOf(p.id)); mirror(); db = load(); swap(); if (view !== 'mapa') show(view); people()
    } }, 'Borrar perfil')), back)
}
let tt; function toast(m) { $('toast').textContent = m; clearTimeout(tt); tt = setTimeout(() => $('toast').textContent = '', 4500) }
function count() {
  if (!map) return
  const s = state(), c = Object.keys(s.countries).length
  $('count').textContent = c ? `${pl(c, 'país', 'países')} · ${pl(db.trips.length, 'viaje', 'viajes')}` : 'Toca un lugar al que ya fuiste'
}
function overview() {
  const s = state(), b = map.box()
  for (const c in s.countries) { const C = map.C[c], rs = C.regs.filter(r => s.regions[r.id]); if (rs.length && s.countries[c] === 1) rs.forEach(r => map.grow(b, r.lab)); else map.grow(b, C.main) }
  if (b[0] > b[2]) return map.fly(map.C.MEX.main)
  const p = Math.max(b[2] - b[0], b[3] - b[1]) * .15 + 4; map.fly([b[0] - p, b[1] - p, b[2] + p, b[3] + p])
}

for (const b of document.querySelectorAll('nav [data-v]')) b.onclick = () => { if (!map) return; if (b.dataset.v === 'mapa' && view === 'mapa') shut(); show(b.dataset.v); if (view === 'mapa' && cur) open(cur) }
$('add').onclick = () => map && edit(null, view === 'mapa' ? cur : null)
$('zin').onclick = () => map?.zoom(1.8); $('zout').onclick = () => map?.zoom(1 / 1.8); $('zall').onclick = () => { if (map) { shut(); overview() } }
show('mapa')
const json = f => fetch(f).then(r => { if (!r.ok) throw r.status; return r.json() })
Promise.all([json('data/regiones.json'), json('data/paises.json'), recover().catch(() => {})]).then(([t, p]) => {
  map = makeMap($('map'), t, p, { state, onTap: x => { $('res').hidden = true; $('q').blur(); x ? open(x) : shut() } })
  $('load').hidden = true; $('who').replaceChildren(who()); mirror(); count(); overview()
  const d = get(DRAFT); if (d?.places) edit(null, null, d)
  const web = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone
  if (!d?.places && !web && !me().name) profile(me(), true)
  if (web) toast('Para tenerla como app: botón Compartir y “Agregar a inicio”. Hazlo antes de registrar viajes.')
}).catch(e => { console.error(e); $('load').textContent = 'No se pudo cargar el mapa. Revisa tu conexión y vuelve a abrir la app.' })
json('data/ciudades.json').then(j => { cities = j.c; cities.r = j.r }).catch(() => {})
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {})
}
