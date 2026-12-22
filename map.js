// Mapa en canvas: proyección Mercator propia, sin teselas ni internet.
function makeMap(cv, topo, paises, { state, onTap }) {
  const ctx = cv.getContext('2d'), W = 1000, R = {}, C = {}
  const X = lon => (lon + 180) / 360 * W
  const Y = lat => (0.5 - Math.log(Math.tan(Math.PI / 4 + Math.max(-84, Math.min(84, lat)) * Math.PI / 360)) / (2 * Math.PI)) * W
  const box = () => [1e9, 1e9, -1e9, -1e9]
  const grow = (b, c) => { b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]); b[2] = Math.max(b[2], c[2]); b[3] = Math.max(b[3], c[3]) }
  const by = {}
  for (const g of topo.objects.r.geometries) if (g.arcs) (by[g.properties.c] ??= []).push(g)
  const lines = m => { const p = new Path2D(); for (const l of m.coordinates) l.forEach(([x, y], i) => i ? p.lineTo(X(x), Y(y)) : p.moveTo(X(x), Y(y))); return p }
  for (const c in by) {
    const co = C[c] = { id: c, n: paises[c].n, k: paises[c].k, un: !!paises[c].u, geo: 0, regs: [], b: box(), path: new Path2D(), area: 0 }
    for (const g of by[c]) {
      const f = topojson.feature(topo, g).geometry, r = R[g.id] = { id: g.id, n: g.properties.n, c, b: box(), polys: [], path: new Path2D(), area: 0, geo: 0 }
      let big = 0
      for (const P of f.type === 'Polygon' ? [f.coordinates] : f.coordinates) {
        // Superficie real sobre la esfera; los huecos se restan.
        P.forEach((ring, i) => { let a = 0; for (let j = 1; j < ring.length; j++) a += (ring[j][0] - ring[j - 1][0]) * (Math.sin(ring[j][1] * Math.PI / 180) + Math.sin(ring[j - 1][1] * Math.PI / 180)); r.geo += (i ? -1 : 1) * Math.abs(a) })
        const b = box(), rings = P.map(ring => ring.map(([x, y]) => [X(x), Y(y)]))
        let a = 0
        rings[0].forEach((p, i, l) => { grow(b, [p[0], p[1], p[0], p[1]]); const q = l[(i + 1) % l.length]; a += p[0] * q[1] - q[0] * p[1] })
        a = Math.abs(a / 2)
        for (const ring of rings) { ring.forEach((p, i) => i ? r.path.lineTo(p[0], p[1]) : r.path.moveTo(p[0], p[1])); r.path.closePath() }
        r.polys.push({ b, rings }); r.area += a; grow(r.b, b)
        if (a >= big) { big = a; r.lab = b }
      }
      co.path.addPath(r.path); co.regs.push(r); co.area += r.area; co.geo += r.geo; grow(co.b, r.b)
    }
    const gc = { type: 'GeometryCollection', geometries: by[c] }
    co.inner = lines(topojson.mesh(topo, gc, (a, b) => a !== b))
    co.outer = lines(topojson.mesh(topo, gc, (a, b) => a === b))
    // Encuadre principal: ignora territorios muy lejanos (Hawái, Canarias, ultramar).
    const mid = r => [(r.lab[0] + r.lab[2]) / 2, (r.lab[1] + r.lab[3]) / 2]
    const med = i => co.regs.map(r => mid(r)[i]).sort((a, b) => a - b)[co.regs.length >> 1]
    const m = [med(0), med(1)], dist = r => Math.hypot(mid(r)[0] - m[0], mid(r)[1] - m[1])
    const lim = 3 * co.regs.map(dist).sort((a, b) => a - b)[co.regs.length >> 1] + .01
    co.main = box(); for (const r of co.regs) if (dist(r) <= lim) grow(co.main, r.lab)
    const big = co.regs.reduce((a, r) => r.area > a.area ? r : a)
    co.lab = co.regs.length > 1 ? co.main : big.lab
  }
  const all = Object.values(C)
  // Un color por país, siempre el mismo, y distinto al de sus vecinos.
  const COLORS = ['#7d5ce6', '#0a84ff', '#f08c00', '#16a673', '#12a5bf', '#c25ad6'], gs = topo.objects.r.geometries, near = {}
  topojson.neighbors(gs).forEach((l, i) => { const a = gs[i].properties.c; for (const j of l) if (gs[j].properties.c !== a) (near[a] ??= new Set()).add(gs[j].properties.c) })
  const rank = ['MEX', 'USA', ...Object.keys(C).sort()], used6 = COLORS.map(() => 0)
  for (const c of rank) if (!C[c].color) {
    const busy = new Set([...near[c] || []].map(n => C[n]?.color)), free = COLORS.map((x, i) => i).filter(i => !busy.has(COLORS[i])), i = (free.length ? free : [0]).reduce((a, b) => used6[b] < used6[a] ? b : a)
    C[c].color = COLORS[i]; used6[i]++
  }
  let w = 1, h = 1, dpr = 1, k = 1, tx = 0, ty = 0, sel = null, raf = 0, col = {}, anim = 0, u = 1
  const pal = () => { const s = getComputedStyle(document.documentElement); for (const n of ['sea', 'land', 'line', 'ink']) col[n] = s.getPropertyValue('--' + n).trim(); u = Math.max(.8, Math.min(1.7, parseFloat(s.fontSize) / 17)) }
  const lim = () => {
    const min = Math.min(w, h * 1.3) / W * .95
    k = Math.max(min, Math.min(k, 260))
    const cx = (w / 2 - tx) / k, cy = (h / 2 - ty) / k
    tx = w / 2 - Math.max(20, Math.min(W - 20, cx)) * k; ty = h / 2 - Math.max(80, Math.min(780, cy)) * k
  }
  // Al mover el mapa en un teléfono lento, se desplaza la última imagen y se redibuja completo cada tanto.
  const snap = document.createElement('canvas'), sx = snap.getContext('2d')
  let cost = 0, done = 0, was = null, quick = true, timer = 0
  const redraw = move => { if (move !== true) quick = false; raf ||= requestAnimationFrame(draw) }
  function draw() {
    raf = 0; clearTimeout(timer)
    const t = performance.now()
    if (quick && was && cost > 28 && t - done < Math.max(150, cost * 3)) {
      const f = k / was.k
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = col.sea; ctx.fillRect(0, 0, cv.width, cv.height)
      ctx.drawImage(snap, (tx - was.tx * f) * dpr, (ty - was.ty * f) * dpr, snap.width * f, snap.height * f)
      timer = setTimeout(redraw, 120); return
    }
    paint(); quick = true; done = performance.now(); was = null
    const v = { k, tx, ty }
    // El costo real incluye la GPU: se mide hasta el cuadro siguiente.
    requestAnimationFrame(n => { cost = n - t; if (cost > 28) { snap.width = cv.width; snap.height = cv.height; sx.drawImage(cv, 0, 0); was = v } })
  }
  // ¿Se distinguen los estados de este país con el acercamiento actual?
  const fine = c => c.regs.length > 1 && Math.sqrt(c.area / c.regs.length) * k > 20
  const seen = b => b[2] * k + tx > 0 && b[0] * k + tx < w && b[3] * k + ty > 0 && b[1] * k + ty < h
  function paint() {
    const s = state(), vis = all.filter(c => seen(c.b)), S = dpr * k
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = col.sea; ctx.fillRect(0, 0, w, h)
    ctx.setTransform(S, 0, 0, S, tx * dpr, ty * dpr); ctx.lineJoin = 'round'
    for (const c of vis) {
      const tone = s.countries[c.id]
      ctx.fillStyle = tone === 2 ? c.color : col.land; ctx.fill(c.path)
      if (!tone && c.id === s.goal) { ctx.fillStyle = c.color; ctx.globalAlpha = .16; ctx.fill(c.path); ctx.globalAlpha = 1 }
      if (tone === 1) { ctx.fillStyle = c.color; ctx.globalAlpha = c.id === s.goal ? .42 : .22; ctx.fill(c.path); ctx.globalAlpha = 1; for (const r of c.regs) if (s.regions[r.id] && seen(r.b)) ctx.fill(r.path) }
      if (fine(c)) { ctx.strokeStyle = tone ? col.land : col.line; ctx.globalAlpha = tone ? .75 : .55; ctx.lineWidth = .8 / k; ctx.stroke(c.inner); ctx.globalAlpha = 1 }
    }
    ctx.strokeStyle = col.line; ctx.lineWidth = .8 / k
    for (const c of vis) ctx.stroke(c.outer)
    // Selección sin contorno: solo un velo suave del color del país si aún no está pintado.
    if (sel && !(sel.regs ? s.countries[sel.id] : s.regions[sel.id] || s.countries[sel.c] === 2)) { ctx.fillStyle = (sel.regs ? sel : C[sel.c]).color; ctx.globalAlpha = .16; ctx.fill(sel.path); ctx.globalAlpha = 1 }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    const used = []
    const label = (t, x, y, room, size, weight) => {
      size *= u; ctx.font = `${weight} ${size}px -apple-system,BlinkMacSystemFont,system-ui,sans-serif`
      const m = ctx.measureText(t).width, b = [x - m / 2 - 3, y - size / 2 - 2, x + m / 2 + 3, y + size / 2 + 2]
      if (m > room || b[2] < 0 || b[0] > w || used.some(u => u[0] < b[2] && u[2] > b[0] && u[1] < b[3] && u[3] > b[1])) return
      used.push(b); ctx.lineWidth = 3; ctx.strokeStyle = col.land; ctx.globalAlpha = .85; ctx.strokeText(t, x, y); ctx.globalAlpha = 1; ctx.fillStyle = col.ink; ctx.fillText(t, x, y)
    }
    const at = b => [(b[0] + b[2]) / 2 * k + tx, (b[1] + b[3]) / 2 * k + ty]
    let hx = -99, hy = -99
    if (s.home && (R[s.home.id] || C[s.home.id])) { // casa
      const t = s.home, p = R[t.id] || C[t.id], [x, y] = t.x != null ? [X(t.x) * k + tx, Y(t.y) * k + ty] : at(p.lab)
      hx = x; hy = y
      ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fillStyle = '#0071e3'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke()
      ctx.beginPath(); for (const [i, [a, b]] of [[0, -5.5], [6, 0], [4, 0], [4, 5], [-4, 5], [-4, 0], [-6, 0]].entries()) i ? ctx.lineTo(x + a, y + b) : ctx.moveTo(x + a, y + b)
      ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); used.push([x - 12, y - 12, x + 12, y + 12])
      if (k > 5) label(t.n || p.n, x, y - 14 - 6 * u, 200, 12, 700)
    }
    for (const t of s.towns) {
      const x = X(t.x) * k + tx, y = Y(t.y) * k + ty
      if (k < 3 || Math.hypot(x - hx, y - hy) < 17 || x < 0 || x > w || y < 0 || y > h) continue
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = (C[t.id] || C[R[t.id].c]).color; ctx.stroke()
      if (k > 12) label(t.n, x, y - 6 - 6 * u, 200, 12, 700)
    }
    // Próximos viajes: punto naranja; no pintan el país hasta que ya fuiste.
    for (const t of s.plans) {
      const p = R[t.id] || C[t.id]; if (!p) continue
      const [x, y] = t.x != null ? [X(t.x) * k + tx, Y(t.y) * k + ty] : at(p.lab)
      if (x < 0 || x > w || y < 0 || y > h) continue
      ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fillStyle = '#f08c00'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke()
      if (k > 5) label(t.n || p.n, x, y - 9 - 6 * u, 200, 12, 700)
    }
    for (const c of vis.sort((a, b) => b.area - a.area)) {
      if (fine(c)) { for (const r of c.regs) if (seen(r.b)) label(r.n, ...at(r.lab), (r.lab[2] - r.lab[0]) * k, 11, 600) }
      else label(c.n, ...at(c.lab), (c.lab[2] - c.lab[0]) * k * 1.1, 12, 700)
    }
  }
  const inPoly = (P, x, y) => {
    if (x < P.b[0] || x > P.b[2] || y < P.b[1] || y > P.b[3]) return false
    let s = false
    for (const r of P.rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) s = !s
    return s
  }
  const hit = (x, y) => { let best; for (const c of all) if (x >= c.b[0] && x <= c.b[2] && y >= c.b[1] && y <= c.b[3]) for (const r of c.regs) if ((!best || r.area < best.area) && r.polys.some(P => inPoly(P, x, y))) best = r; return best }
  function pick(px, py) {
    // Si el toque cae en el mar, busca alrededor: ayuda con islas pequeñas.
    for (const d of [0, 7, 14]) for (let a = 0; a < (d ? 8 : 1); a++) {
      const r = hit((px + d * Math.cos(a * Math.PI / 4) - tx) / k, (py + d * Math.sin(a * Math.PI / 4) - ty) / k)
      if (r) return fine(C[r.c]) || C[r.c].regs.length === 1 ? r : C[r.c]
    }
    return null
  }
  const zoomAt = (px, py, f) => { const o = k, x = (px - tx) / k, y = (py - ty) / k; k *= f; lim(); if (k !== o) { tx = px - x * k; ty = py - y * k; lim() } redraw(true) }
  function fly(b, pad = { t: 90, b: 40 }, max = 60) {
    cancelAnimationFrame(anim)
    const H = h - pad.t - pad.b, K = Math.min(max, (w - 40) / (b[2] - b[0] || .01), H / (b[3] - b[1] || .01))
    const from = [k, (w / 2 - tx) / k, (h / 2 - ty) / k], to = [K, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2 - (pad.t - pad.b) / 2 / K]
    const set = e => { k = from[0] * (to[0] / from[0]) ** e; const x = from[1] + (to[1] - from[1]) * e, y = from[2] + (to[2] - from[2]) * e; tx = w / 2 - x * k; ty = h / 2 - y * k; lim(); redraw(true) }
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return set(1)
    const t0 = performance.now(), step = t => { const p = Math.max(0, Math.min(1, (t - t0) / 450)); set(1 - (1 - p) ** 3); if (p < 1) anim = requestAnimationFrame(step) }
    anim = requestAnimationFrame(step)
  }
  const pts = new Map(); let moved = 0, t0 = 0, vx = 0, vy = 0, last = 0
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  cv.addEventListener('pointerdown', e => { cancelAnimationFrame(anim); try { cv.setPointerCapture(e.pointerId) } catch {} pts.set(e.pointerId, pos(e)); if (pts.size === 1) { moved = 0; t0 = e.timeStamp } else moved = 99; vx = vy = 0; last = e.timeStamp })
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return
    const old = [...pts.values()].map(p => [...p]), p = pos(e), q = pts.get(e.pointerId)
    if (pts.size === 1) {
      const dx = p[0] - q[0], dy = p[1] - q[1], dt = Math.max(1, e.timeStamp - last)
      moved += Math.hypot(dx, dy); if (moved > 8) { tx += dx; ty += dy; vx = dx / dt; vy = dy / dt; lim(); redraw(true) }
      last = e.timeStamp; pts.set(e.pointerId, p)
    } else {
      pts.set(e.pointerId, p)
      const now = [...pts.values()], mid = l => [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2], len = l => Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) || 1
      const a = mid(old), b = mid(now); tx += b[0] - a[0]; ty += b[1] - a[1]; zoomAt(b[0], b[1], len(now) / len(old))
    }
  })
  const up = e => {
    if (!pts.delete(e.pointerId) || pts.size) return
    if (e.type === 'pointerup' && moved <= 8 && e.timeStamp - t0 < 600) return onTap(pick(...pos(e)))
    if (moved === 99 || e.timeStamp - last > 60 || matchMedia('(prefers-reduced-motion:reduce)').matches) return
    let t = performance.now()
    const glide = n => { const d = Math.max(0, n - t); t = n; tx += vx * d; ty += vy * d; const f = .995 ** d; vx *= f; vy *= f; lim(); redraw(true); if (Math.hypot(vx, vy) > .02) anim = requestAnimationFrame(glide) }
    anim = requestAnimationFrame(glide)
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up)
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(...pos(e), Math.exp(-e.deltaY * .002)) }, { passive: false })
  const size = () => {
    const nw = cv.clientWidth, nh = cv.clientHeight; if (!nw || !nh) return
    tx += (nw - w) / 2; ty += (nh - h) / 2; w = nw; h = nh; dpr = Math.min(2, devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr; lim(); redraw()
  }
  new ResizeObserver(size).observe(cv); size(); pal()
  document.addEventListener('visibilitychange', () => { pal(); redraw() }) // por si cambió el tamaño de letra
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { pal(); redraw() })
  return {
    R, C, redraw, fly, grow, box, zoom: f => zoomAt(w / 2, h / 2, f), select: p => { sel = p; redraw() },
    at: (lon, lat, d = 1.2) => [X(lon) - d, Y(lat) - d, X(lon) + d, Y(lat) + d],
  }
}
