// Nube de la familia (Firebase). El teléfono siempre trabaja con su copia local; aquí se compara
// contra lo último que confirmó el servidor (base) y se mezclan los cambios de cada lado.
// Esta configuración es pública por diseño: lo que protege los datos son firestore.rules y el inicio de sesión.
const CFG = { apiKey: 'AIzaSyBl-dnU_S81s0rCUkeERY8CqE98tjsmp7w', authDomain: 'mis-viajes-29cef.firebaseapp.com', projectId: 'mis-viajes-29cef', appId: '1:969973602551:web:bc20006394fb7364da9bf2' }

const plain = v => v && typeof v === 'object' && !Array.isArray(v)
const canon = v => Array.isArray(v) ? v.map(canon) : plain(v) ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => [k, canon(v[k])])) : v
const same = (a, b) => a === b || JSON.stringify(canon(a)) === JSON.stringify(canon(b))
const words = v => Array.isArray(v) && v.every(x => typeof x === 'string')
// Mezcla de tres vías: b = base, l = este teléfono, r = nube. Si ambos cambiaron lo mismo, gana este teléfono.
function merge3(b, l, r) {
  if (same(l, r) || same(l, b)) return r
  if (same(r, b)) return l
  if (l === undefined) return r // borrar nunca le gana a un cambio de alguien más
  if (r === undefined) return l
  if (words(l) && words(r)) { const old = words(b) ? b : []; return [...r.filter(x => l.includes(x) || !old.includes(x)), ...l.filter(x => !r.includes(x) && !old.includes(x))] }
  if (plain(l) && plain(r)) { const o = {}; for (const k of new Set([...Object.keys(r), ...Object.keys(l)])) { const v = merge3(plain(b) ? b[k] : undefined, l[k], r[k]); if (v !== undefined) o[k] = v } return o }
  return l
}
const COLS = ['perfiles', 'viajes'], none = () => ({ perfiles: {}, viajes: {} })
// Un viaje solo existe en el teléfono si se conoce algún perfil suyo (los perfiles pueden llegar después).
const project = (R, ids) => ({ perfiles: R.perfiles, viajes: Object.fromEntries(Object.entries(R.viajes).map(([k, t]) => [k, { ...t, who: (t.who || []).filter(w => ids.has(w)).sort() }]).filter(([, t]) => t.who.length)) })

// io: read() -> {perfiles,viajes} | null, write(estado), busy(), base(), setBase(b), changed()
function makeCloud(io) {
  let F, auth, fs, user, ready, stops = [], R = none(), got = new Set(), timer, halted = false
  const wait = new Map(), self = { on: false, state: 'off', user: () => user, member: false }
  const say = s => { if (self.state !== s) { self.state = s; io.changed() } }
  const script = () => new Promise((ok, no) => { if (window.FB) return ok(); const e = document.createElement('script'); e.src = 'vendor/firebase.js'; e.onload = () => ok(); e.onerror = () => { e.remove(); no(new Error('red')) }; document.head.append(e) })
  // Carga Firebase una vez y espera a saber si hay sesión.
  const boot = self.boot = () => ready ??= script().then(() => {
    F = window.FB; const app = F.initializeApp(CFG); auth = F.initializeAuth(app, { persistence: F.indexedDBLocalPersistence }); fs = F.getFirestore(app)
    return new Promise(ok => F.onAuthStateChanged(auth, u => { user = u; if (!u && self.on) { stop(); say('out') } ok(u) }))
  }).catch(e => { ready = null; throw e })
  const ref = (c, id) => F.doc(fs, c, id)

  self.signUp = async (mail, pass) => { await boot(); user = (await F.createUserWithEmailAndPassword(auth, mail, pass)).user }
  self.signIn = async (mail, pass) => { await boot(); user = (await F.signInWithEmailAndPassword(auth, mail, pass)).user }
  self.reset = async mail => { await boot(); await F.sendPasswordResetEmail(auth, mail) }
  self.isMember = async () => { const d = await F.getDoc(ref('miembros', user.uid)); self.code = d.exists() ? d.data().codigo : ''; return d.exists() }
  self.join = async codigo => { await F.setDoc(ref('miembros', user.uid), { codigo }); self.code = codigo }
  self.leave = async () => { stop(); self.state = 'off'; await boot(); await F.signOut(auth) }

  function stop() { stops.forEach(f => f()); stops = []; got = new Set(); R = none(); wait.clear(); self.on = false; clearTimeout(timer) }
  // Escucha la nube; se resuelve con el primer estado completo del servidor.
  self.listen = () => new Promise((ok, no) => {
    stop(); halted = false; self.on = true
    stops = COLS.map(c => F.onSnapshot(F.collection(fs, c), { includeMetadataChanges: true }, s => {
      if (s.metadata.fromCache && !got.has(c)) return
      R[c] = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); got.add(c)
      if (got.size === COLS.length) { ok(R); self.touch() }
    }, e => { const first = got.size < COLS.length; stop(); say('error'); if (first) no(e) }))
  })
  self.remote = () => R
  self.project = project
  self.touch = () => { if (!self.on) return; clearTimeout(timer); timer = setTimeout(sync, 60) }
  self.pending = () => wait.size

  function put(c, id, m, r) {
    const k = c + '/' + id, n = (wait.get(k) || 0) + 1; wait.set(k, n)
    let job
    if (!m) job = F.deleteDoc(ref(c, id))
    else if (!r) job = F.setDoc(ref(c, id), JSON.parse(JSON.stringify(m)))
    else { // solo los campos que cambiaron, para no pisar lo que otra persona guarde al mismo tiempo
      const args = [], add = (path, v) => args.push(new F.FieldPath(...path), v === undefined ? F.deleteField() : JSON.parse(JSON.stringify(v)))
      for (const f of new Set([...Object.keys(m), ...Object.keys(r)])) {
        if (same(m[f], r[f])) continue
        if (['marks', 'full', 'albums'].includes(f) && plain(m[f]) && plain(r[f])) { for (const x of new Set([...Object.keys(m[f]), ...Object.keys(r[f])])) if (!same(m[f][x], r[f][x])) add([f, x], m[f][x]) }
        else add([f], m[f])
      }
      job = F.updateDoc(ref(c, id), ...args)
    }
    const end = () => { if (wait.get(k) === n) wait.delete(k); self.touch() }
    job.then(end, e => { if (e.code !== 'not-found') { halted = true; console.error(e) } end() })
  }
  function sync() {
    if (!self.on || got.size < COLS.length || io.busy() || !io.base()) return
    const L = io.read(); if (!L) return say('error')
    const B = io.base(), M = none(), jobs = []
    const mix = (c, l, r, b) => { for (const id of new Set([...Object.keys(l), ...Object.keys(r), ...Object.keys(b)])) { const m = merge3(b[id], l[id], r[id]); if (m !== undefined) M[c][id] = m; if (!same(m, r[id])) jobs.push([c, id, m]) } }
    mix('perfiles', L.perfiles, R.perfiles, B.perfiles)
    if (!Object.keys(M.perfiles).length) return say('error')
    const ids = new Set(Object.keys(M.perfiles)), P = project(R, ids)
    for (const t of Object.values(L.viajes)) t.who.sort()
    mix('viajes', L.viajes, P.viajes, B.viajes)
    if (!same(M, L) && !io.write(M)) return say('error')
    const next = none() // la base avanza solo en lo que el servidor ya confirmó
    const sending = new Set(jobs.map(([c, id]) => c + '/' + id))
    for (const c of COLS) for (const id of new Set([...Object.keys(P[c]), ...Object.keys(B[c])])) { const k = c + '/' + id, v = wait.has(k) || sending.has(k) ? B[c][id] : P[c][id]; if (v !== undefined) next[c][id] = v }
    if (!same(next, B)) io.setBase(next)
    if (!halted) for (const [c, id, m] of jobs) {
      const r = R[c][id], extra = c === 'viajes' && m && r ? (r.who || []).filter(w => !ids.has(w)) : []
      put(c, id, extra.length ? { ...m, who: [...m.who, ...extra] } : m, r)
    }
    say(halted ? 'error' : wait.size ? 'saving' : 'ok')
    if (!halted) pics()
  }

  // ---------- Fotos: cada una en dos documentos (miniatura y grande), porque Firestore admite 1 MB por documento ----------
  let sending = false
  async function pics() {
    if (sending) return; sending = true
    try { for (;;) {
      const id = io.nextPic(); if (!id || !self.on) break
      const rec = await io.pic(id); if (!rec?.big) { io.sent(id); continue }
      await F.setDoc(ref('fotos', id), { d: F.Bytes.fromUint8Array(new Uint8Array(await io.fit(rec.big))) })
      await F.setDoc(ref('minis', id), { d: F.Bytes.fromUint8Array(new Uint8Array(rec.small)) })
      io.sent(id)
    } } catch (e) { console.error(e) } finally { sending = false }
  }
  self.fetchPic = async (id, big) => { if (!self.on) return null; const d = await F.getDoc(ref(big ? 'fotos' : 'minis', id)); return d.exists() ? d.data().d.toUint8Array().slice().buffer : null }
  self.dropPic = id => { if (self.on) for (const c of ['fotos', 'minis']) F.deleteDoc(ref(c, id)).catch(() => {}) }
  return self
}
