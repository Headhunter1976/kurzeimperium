// GOGLE (WebXR): ta sama farma w prawdziwej skali. Zasady gry się nie zmieniają, ręce wywołują te same czynności co palec.
const PAD = { w: 440, h: 640 };   // tablet w ręce: rozmiar w pikselach strony
// Tablet: przerysowuje okienka gry ze strony na płótno, a dotknięcie promieniem naciska prawdziwy przycisk
class Tablet {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = PAD.w * 2; this.c.height = PAD.h * 2; this.x = this.c.getContext('2d'); this.pics = new Map(); this.dirty = true; this.at = 0;
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter; this.tex.anisotropy = 4;
    this.eye = new MutationObserver(() => this.dirty = true);
  }
  watch(on) { this.eye.disconnect(); if (on) for (const e of document.querySelectorAll('header,footer,#task,#msg,#vrbar,#side,dialog')) this.eye.observe(e, { childList: true, subtree: true, characterData: true, attributes: true }); this.dirty = true; }
  get dialog() { return [...document.querySelectorAll('dialog[open]')].pop(); }
  roots() { const d = this.dialog; return d ? [d] : ['header', '#task', '#sleep', '#msg', '#vrbar', 'footer'].map(q => document.querySelector(q)).filter(Boolean); }
  paint(now) {
    if (!this.dirty || now - this.at < 280) return; this.at = now; this.dirty = false; const x = this.x; x.setTransform(2, 0, 0, 2, 0, 0); x.globalAlpha = 1; x.fillStyle = '#6b4a35'; x.fillRect(0, 0, PAD.w, PAD.h);
    for (const r of this.roots()) { x.save(); if (r.tagName === 'DIALOG') { const b = r.getBoundingClientRect(); x.beginPath(); x.roundRect(b.x, b.y, b.width, b.height, 20); x.clip(); } this.draw(r, 1); x.restore(); } this.tex.needsUpdate = true;
  }
  draw(el, alpha) {
    const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden') return; const r = el.getBoundingClientRect(), x = this.x; if (r.bottom < 0 || r.top > PAD.h || r.width === 0) return; const a = alpha * s.opacity; if (a < .02) return; x.globalAlpha = a;
    if (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && r.height) { x.fillStyle = s.backgroundColor; x.beginPath(); x.roundRect(r.x, r.y, r.width, r.height, Math.min(parseFloat(s.borderTopLeftRadius) || 0, r.height / 2, r.width / 2)); x.fill(); }
    const bw = parseFloat(s.borderTopWidth); if (bw) { x.strokeStyle = s.borderTopColor; x.lineWidth = bw; if (parseFloat(s.borderLeftWidth)) { x.beginPath(); x.roundRect(r.x + bw / 2, r.y + bw / 2, r.width - bw, r.height - bw, parseFloat(s.borderTopLeftRadius) || 0); x.stroke(); } else { x.beginPath(); x.moveTo(r.x, r.y + bw / 2); x.lineTo(r.right, r.y + bw / 2); x.stroke(); } }
    const bb = parseFloat(s.borderBottomWidth); if (bb && !bw) { x.strokeStyle = s.borderBottomColor; x.lineWidth = bb; x.beginPath(); x.moveTo(r.x, r.bottom - bb / 2); x.lineTo(r.right, r.bottom - bb / 2); x.stroke(); }
    if (el.tagName === 'svg') return this.pic(el, r, s);
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') { x.fillStyle = s.color; x.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(el.value || el.placeholder || '', r.x + 12, r.y + r.height / 2, r.width - 20); return; }
    const kids = [...el.childNodes].sort((p, q) => !!p.classList?.contains('top') - !!q.classList?.contains('top'));   // przyklejony nagłówek na wierzch
    for (const n of kids) if (n.nodeType === 1) { this.draw(n, a); x.globalAlpha = a; } else if (n.nodeType === 3 && n.data.trim()) this.text(n, s);
    if (el.classList.contains('call')) { x.fillStyle = '#ffb71f'; x.beginPath(); x.arc(r.x + 10, r.y + 9, 6, 0, 7); x.fill(); }
  }
  text(n, s) {   // przeglądarka już złamała tekst na wiersze, więc tylko odczytujemy, gdzie stoi każdy z nich
    const x = this.x, R = this.range ??= document.createRange(), L = []; for (const m of n.data.matchAll(/\S+/g)) { R.setStart(n, m.index); R.setEnd(n, m.index + m[0].length); const q = R.getClientRects()[0]; if (!q) continue; const l = L.at(-1); if (l && Math.abs(l.y - q.y) < 3) { l.t += ' ' + m[0]; l.r = q.right; } else L.push({ t: m[0], x: q.x, y: q.y, h: q.height, r: q.right }); }
    x.fillStyle = s.color; x.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; x.textBaseline = 'middle'; x.textAlign = 'left'; const up = s.textTransform === 'uppercase'; for (const l of L) if (l.y < PAD.h && l.y + l.h > 0) x.fillText(up ? l.t.toUpperCase() : l.t, l.x, l.y + l.h * .53, l.r - l.x + 1);
  }
  pic(el, r, s) {
    const src = new XMLSerializer().serializeToString(el).replace(/currentColor/g, s.color), f = s.fill, key = src + f; let p = this.pics.get(key);
    if (!p) { p = new Image(); p.onload = () => { p.ok = true; this.dirty = true; }; const vb = el.viewBox.baseVal; p.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src.replace('<svg', `<svg width="${(vb?.width || 24) * 4}" height="${(vb?.height || 24) * 4}" fill="${f}" color="${s.color}"`)); if (this.pics.size > 90) this.pics.clear(); this.pics.set(key, p); }
    if (p.ok) this.x.drawImage(p, r.x, r.y, r.width, r.height);
  }
  find(px, py) {
    for (const r of this.roots().reverse()) { const b = r.getBoundingClientRect(); if (r.tagName === 'DIALOG' && (py < b.top || py > b.bottom)) continue; const all = [...(r.matches('button') ? [r] : []), ...r.querySelectorAll('button')].reverse(); for (const e of all) { const q = e.getBoundingClientRect(); if (px >= q.left && px <= q.right && py >= q.top && py <= q.bottom && q.width && getComputedStyle(e).visibility !== 'hidden') return e.disabled ? null : e; } } return null;
  }
}
// Napisy w przestrzeni: dymki sąsiadów, „+3” nad gniazdem, podpowiedź przy celowniku
const PILLS = new Map();
function pill(t, bg, fg) {
  const key = t + bg; if (PILLS.has(key)) return PILLS.get(key); if (PILLS.size > 120) { for (const p of PILLS.values()) p.dispose(); PILLS.clear(); }
  const c = document.createElement('canvas'), x = c.getContext('2d'), F = '600 44px Fredoka, system-ui, sans-serif'; x.font = F; c.width = Math.ceil(x.measureText(t).width) + 56; c.height = 76; x.font = F; if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, c.width, 76, 38); x.fill(); } x.textAlign = 'center'; x.textBaseline = 'middle'; if (!bg) { x.lineWidth = 12; x.lineJoin = 'round'; x.strokeStyle = '#2c1a12'; x.strokeText(t, c.width / 2, 40); } x.fillStyle = fg; x.fillText(t, c.width / 2, 40);
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.ratio = c.width / 76; PILLS.set(key, m); return m;
}
class Note {
  constructor(parent, z = 9) { this.m = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); this.m.renderOrder = z; this.m.visible = false; parent.add(this.m); }
  show(t, h, bg = '#fffaf0', fg = '#2c1a12', a = 1) { const k = t + bg; if (this.k !== k || !PILLS.has(k)) { this.k = k; this.m.material.map = pill(t, bg, fg); this.m.material.needsUpdate = true; } this.m.material.opacity = a; h /= Note.S; this.m.scale.set(h * this.m.material.map.ratio, h, 1); this.m.visible = true; return this.m.position; }
  hide() { this.m.visible = false; }
}
Note.S = 1;   // napis liczy rozmiar w oczach gracza, więc przy makiecie trzeba go zmniejszyć tyle razy, ile razy większy jest gracz
function makeGlove(s) {   // rękawica robocza, s: 1 prawa, -1 lewa
  const c = 0xc79a5b, d = 0xb0854a, r = 0xb5352a, p = [[ball(.043, 16, 12), c, M(0, 0, 0, 0, 0, 0, .95, .5, 1.12), 'matte'], [cyl(.036, .046, .075, 18), r, M(0, 0, .072, Math.PI / 2), 'matte'], [cyl(.048, .048, .012, 18), 0x8f261d, M(0, 0, .108, Math.PI / 2), 'matte']];
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .0195, l = [.062, .072, .069, .054][s > 0 ? i : 3 - i]; p.push(rod([x, 0, -.034], [x * 1.1, -.004, -.034 - l * .55], .0098, c, 'matte', 10), rod([x * 1.1, -.004, -.034 - l * .55], [x * 1.12, -.022, -.034 - l], .0092, d, 'matte', 10), [ball(.0094, 10, 8), d, M(x * 1.12, -.022, -.034 - l), 'matte']); }
  p.push(rod([-s * .034, -.004, .004], [-s * .058, -.012, -.034], .0115, c, 'matte', 10), [ball(.0112, 10, 8), d, M(-s * .058, -.012, -.034), 'matte']); return solid(p);
}
const VR_NAME = { guest: 'Sprzedaj jajka', egg: 'Podnieś jajko', nest: 'Zbierz jajka', trough: 'Dosyp paszy', inc: 'Inkubator', store: 'Magazyn', bird: 'Pogłaszcz', ride: 'Miasteczko', sorter: 'Marka', hall: 'Hale', grain: 'Rzuć ziarno', tour: 'Rzuć ziarno', go: 'Idź tutaj' };
class Goggles {
  constructor(api) { this.api = api; this.farm = api.farm; this.pad = new Tablet(); this.main = 'right'; try { this.main = localStorage.getItem('kurze-reka') || 'right'; } catch {} }
  async enter() {
    const f = this.farm, X = f.r.xr, ses = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'bounded-floor'] });
    this.keep = { view: { ...f.view }, tufts: f.tufts.count, ratio: f.r.getPixelRatio(), shadow: f.sun.castShadow }; X.enabled = true; X.setReferenceSpaceType('local-floor'); await X.setSession(ses); X.setFoveation(1); this.ses = ses; try { ses.updateTargetFrameRate?.(72)?.catch?.(() => {}); } catch {}
    if (!this.rig) this.make(); const cam = f.cam; cam.position.set(0, 0, 0); cam.quaternion.identity(); cam.scale.set(1, 1, 1); cam.clearViewOffset(); cam.near = .06; cam.far = 320; cam.updateProjectionMatrix(); this.rig.add(cam); f.s.add(this.rig); f.vr = this; goggles = true; f.trip = null; LEAF_FADE.value = 0; this.model = false; this.rig.scale.setScalar(1); this.rig.rotation.set(0, 0, 0); this.rig.position.set(.1, 0, 2.7);
    f.eye = new V3(0, 1.6, 2.7); f.tufts.count = f.low ? 1800 : 3800; this.thin = f.s.children.filter(m => m.isInstancedMesh && m !== f.tufts && m.count > 200 && (m.geometry.index?.count || m.geometry.attributes.position.count) > 600).map(m => [m, m.count]); for (const [m, n] of this.thin) m.count = n >> 1; this.shadow(1024); f.r.shadowMap.autoUpdate = false; this.fps = { t: 0, n: 0, s: 0 }; document.body.classList.add('vr'); if (this.api.home()) this.api.leaveHome(); this.pad.watch(true); this.show = true; Sound.wake();
    ses.addEventListener('end', () => this.leave());
  }
  shadow(n) { const s = this.farm.sun.shadow; s.mapSize.set(n, n); s.map?.dispose(); s.map = null; }
  leave() {
    const f = this.farm, c = f.cam; f.vr = null; goggles = false; f.r.xr.enabled = false; this.rig.remove(c); f.s.remove(this.rig); for (const t of this.tags.values()) t.hide(); f.eye = c.position; c.scale.set(1, 1, 1); c.fov = 38; f.r.shadowMap.autoUpdate = true; f.sun.castShadow = this.keep.shadow; this.shadow(2048); LEAF_FADE.value = 1; f.tufts.count = this.keep.tufts; for (const t of f.trees || []) if (t.position.z > 6) t.visible = true; for (const [m, n] of this.thin) m.count = n; f.r.setPixelRatio(this.keep.ratio); Object.assign(f.view, this.keep.view); this.pad.watch(false); document.body.classList.remove('vr'); document.querySelectorAll('dialog[open]').forEach(d => d.close()); f.resize(); this.api.goHome();
  }
  make() {
    const f = this.farm, X = f.r.xr, R = this.rig = new THREE.Group(); this.hands = [0, 1].map(i => { const ray = X.getController(i), grip = X.getControllerGrip(i), h = { ray, grip, gloves: {}, hold: null }; R.add(ray, grip); for (const s of ['left', 'right']) { const g = h.gloves[s] = makeGlove(s === 'right' ? 1 : -1); g.visible = false; g.castShadow = false; grip.add(g); }
      ray.addEventListener('connected', e => { h.src = e.data; h.side = e.data.handedness; for (const s in h.gloves) h.gloves[s].visible = s === h.side; }); ray.addEventListener('disconnected', () => { h.src = null; h.side = ''; for (const s in h.gloves) h.gloves[s].visible = false; });
      ray.addEventListener('selectstart', () => this.press(h)); ray.addEventListener('selectend', () => this.release(h)); ray.addEventListener('squeezestart', () => this.press(h)); ray.addEventListener('squeezeend', () => this.release(h)); return h; });
    const t = this.slab = new THREE.Group(), W = .3, H = W * PAD.h / PAD.w; t.add(solid([[box(W + .022, H + .022, .012), 0x2c1a12, M(0, 0, -.0075)], [box(W + .03, .012, .016), 0xffb71f, M(0, H / 2 + .012, -.0075)]])); this.glass = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: this.pad.tex, side: THREE.DoubleSide, toneMapped: false, fog: false })); t.add(this.glass); t.position.set(0, .25, -.1); t.rotation.x = -.55; t.traverse(m => m.castShadow = false);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.0018, .0032, 1, 8, 1, true).translate(0, -.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .55, fog: false, toneMapped: false, depthWrite: false })); this.dot = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffb71f, fog: false, toneMapped: false, depthTest: false, transparent: true })); this.dot.renderOrder = 8;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.22, .3, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb71f, transparent: true, opacity: .85, fog: false, toneMapped: false, depthTest: false })); this.ring.renderOrder = 8; this.ring.visible = false;
    this.veil = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0x1a100b, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); this.veil.renderOrder = 20; f.cam.add(this.veil); R.add(this.beam, this.dot, this.ring); this.tip = new Note(f.s, 10); this.toast = new Note(f.cam, 11); this.tags = new Map(); this.floats = []; this.q = new THREE.Quaternion(); this.o = new V3(); this.d = new V3(); this.head = new V3(); this.hit = new THREE.Raycaster();
  }
  // Cele: to samo co pod palcem, tylko w metrach
  targets() {
    const st = this.api.st(), f = this.farm, T = [], add = (x, y, z, r, hit) => T.push({ x, y, z, r, hit }); for (const c of st.cust) if (c.s === 'wait') { const p = f.people.get(c.id); if (p) add(p.position.x, 1.2, p.position.z, .5, { k: 'guest', id: c.id }); }
    st.grass.forEach((e, i) => add(e.x, .04, e.z, .16, { k: 'egg', i })); if (nestAll(st) && !YARD.big) add(NEST.x, .72, NEST.z, .42, { k: 'nest' }); if (st.trough < FEED.trough - .3) add(TROUGH.x, .15, TROUGH.z, .42, { k: 'trough' }); if (st.incLevel) add(HATCHERY.x, .65, HATCHERY.z, .42, { k: 'inc' });
    for (const b of f.birds.values()) if (b.bed !== 'in' && !b.h.pet) add(b.x, .24, b.z, .22, { k: 'bird', b }); if (st.ride && !st.trip) add(f.parkX(), .8, 5.3, 1, { k: 'ride' }); if (st.crates && !f.central) add(f.storeX(), 1, 4.7, .8, { k: 'store' }); if (st.sorter) add(SORTER_AT.x, 1.6, SORTER_AT.z, 2.6, { k: 'sorter' }); if (f.coldM) add(CS.x, 1.6, -1.6, 3, { k: 'cold' }); st.halls.forEach((h, i) => { const c = HALL_AT(i); add(c.x, 1.5, c.z, 2.6, { k: 'hall', i }); }); return T;
  }
  aim(h) {   // na co wskazuje ręka
    h.ray.getWorldPosition(this.o); this.d.set(0, 0, -1).applyQuaternion(h.ray.getWorldQuaternion(this.q)).normalize(); const S = this.rig.scale.x, o = this.o, d = this.d;
    if (this.slab.visible && this.slab.parent && this.slab.parent !== h.ray) { this.hit.set(o, d); const g = this.hit.intersectObject(this.glass)[0]; if (g) return { pad: true, px: g.uv.x * PAD.w, py: (1 - g.uv.y) * PAD.h, at: g.point.clone(), l: g.distance }; }
    let best = null, bd = 1; for (const t of this.targets()) { const x = t.x - o.x, y = t.y - o.y, z = t.z - o.z, l = x * d.x + y * d.y + z * d.z; if (l < .02) continue; const m = Math.hypot(x - d.x * l, y - d.y * l, z - d.z * l) / Math.max(t.r, l * .022); if (m < bd) { bd = m; best = { t, l }; } }
    if (this.farm.tour && !this.model) { if (d.y > -.05) return null; const l = Math.min(9, (.07 - o.y) / d.y), at = o.clone().addScaledVector(d, l); return { hit: { k: 'tour', x: at.x, z: at.z }, at, l }; }   // w hali promień sypie ziarno
    if (best) return { hit: best.t.hit, at: new V3(best.t.x, best.t.y, best.t.z), l: best.l }; if (d.y > -.03) return null; const l = -o.y / d.y; if (l > 45 * Math.max(1, S)) return null; const at = o.clone().addScaledVector(d, l); return onGrass(at.x, at.z) ? { hit: { k: 'grain', x: at.x, z: at.z }, at, l } : this.model ? null : { go: true, at, l };
  }
  buzz(h, v = .4, ms = 25) { try { h.src?.gamepad?.hapticActuators?.[0]?.pulse?.(v, ms); } catch {} }
  press(h) {
    if (h.side !== this.main) { this.show = !this.show; return; } const a = this.aim(h); if (!a) return; if (a.pad) { h.hold = { y: a.py, x: a.px, y0: a.py, moved: 0 }; return; } this.buzz(h); if (a.go) return this.jump(a.at); this.api.did(a.hit);
  }
  release(h) { const k = h.hold; h.hold = null; if (!k || k.moved > 14) return; const b = this.pad.find(k.x, k.y0); if (b) { this.buzz(h, .5, 30); b.click(); this.pad.dirty = true; this.pad.at = 0; } }
  jump(p) { this.goal = { x: clamp(p.x, -26, YARD.big ? 46 : 26), z: clamp(p.z, -46, 13) }; this.fade = 1; }
  put(x, z) { this.farm.cam.getWorldPosition(this.head); this.rig.position.x += x - this.head.x; this.rig.position.z += z - this.head.z; }
  spin(a) { this.farm.cam.getWorldPosition(this.head); const h = this.head.clone(); this.rig.position.sub(h).applyAxisAngle(V3.UP ??= new V3(0, 1, 0), a).add(h); this.rig.rotation.y += a; this.rig.updateMatrixWorld(true); }
  toggleModel() {   // makieta: cała farma mieści się przed Tobą na wysokości stołu
    const R = this.rig, L = this.api.st().halls.length; if (this.model) { this.model = false; R.scale.setScalar(1); R.rotation.set(0, 0, 0); R.position.copy(this.was); } else { this.was = R.position.clone(); this.model = true; const S = L > 3 ? 28 : L ? 21 : 9; R.scale.setScalar(S); R.rotation.set(0, 0, 0); R.position.set(0, -.8 * S, 0); R.updateMatrixWorld(true); this.put(L > 3 ? -4 : L ? 0 : 1.5, (L ? 4 : 3) + .34 * S); } this.farm.r.shadowMap.needsUpdate = true;
  }
  frame(dt, real) {
    const f = this.farm, st = this.api.st(), R = this.rig, S = Note.S = R.scale.x, now = performance.now(); R.updateMatrixWorld(true); f.cam.getWorldPosition(f.eye); f.trip = null; const e = f.eye;
    if (this.goal && this.fade > .98) { this.put(this.goal.x, this.goal.z); this.goal = null; R.updateMatrixWorld(true); f.cam.getWorldPosition(e); } this.fade = Math.max(0, (this.fade || 0) - real * 4); this.veil.material.opacity = Math.min(1, this.fade * 1.4); this.veil.visible = this.fade > 0;
    if (this.model) Object.assign(f.view, { zoom: 3, x: 0, z: -8 }); else Object.assign(f.view, { zoom: e.z < (f.view.zoom > 1.75 ? -5 : -6.5) ? 2 : 1, x: e.x, z: e.z }); f.s.fog.near = this.model ? 160 : 26; f.s.fog.far = this.model ? 420 : 105; if ((this.tick = (this.tick || 0) + 1) % 3 === 0) f.r.shadowMap.needsUpdate = true;
    let main = this.hands.find(h => h.src && h.side === this.main), other = this.hands.find(h => h.src && h !== main); if (!main && other) { main = other; other = null; }
    for (const h of this.hands) if (h.src) this.sticks(h, h === main, real, S); this.touch(st);
    const holder = other?.ray; if (holder && this.slab.parent !== holder) holder.add(this.slab); this.slab.visible = !!holder && (this.show || !!this.pad.dialog); if (this.pad.dialog) this.show = true; if (this.slab.visible) this.pad.paint(now);
    for (const t of f.trees || []) if (t.position.z > 6) t.visible = !this.model;   // drzewa przed farmą zasłaniałyby makietę
    // promień, celownik i podpowiedź
    const a = main && this.aim(main); this.beam.visible = !!main; this.dot.visible = !!a; this.tip.hide(); if (main) { const l = Math.min(a ? a.l / S : 3, 40); R.worldToLocal(this.beam.position.copy(this.o)); this.beam.quaternion.copy(main.ray.quaternion); this.beam.scale.set(1, 1, l); }
    if (a) { R.worldToLocal(this.dot.position.copy(a.at)); this.dot.scale.setScalar(clamp(a.l / S * .006, .003, .05)); const n = a.go ? 'go' : a.hit?.k, k = a.pad ? this.pad.find(a.px, a.py) : n === 'bird' ? a.hit.b : n; if (k !== this.lastK) { this.lastK = k; if (k && n !== 'grain' && n !== 'go') this.buzz(main, .15, 10); } if (n && (n !== 'go' || a.l < 14)) { const h = Math.max(.035 * S, a.l * .045); this.tip.show(VR_NAME[n], h).copy(a.at).y += h * 1.6 + (n === 'bird' ? .25 : 0); }
      if (main.hold && a.pad) { const k = main.hold, d = a.py - k.y; k.moved = Math.max(k.moved, Math.abs(a.py - k.y0)); if (k.moved > 14 && this.pad.dialog) { this.pad.dialog.scrollTop -= d; this.pad.dirty = true; } k.y = a.py; } }
    this.words(S); this.pace(real);
  }
  sticks(h, main, dt, S) {
    const g = h.src.gamepad; if (!g || h.src.hand) return; const x = g.axes[2] || 0, y = g.axes[3] || 0, a = !!g.buttons[4]?.pressed, b = !!g.buttons[5]?.pressed;
    if (a && !h.a) { if (main) this.toggleModel(); else this.show = !this.show; } if (b && !h.b && main) { const d = this.pad.dialog; if (d) d.close(); } h.a = a; h.b = b;
    if (!main) { const l = Math.hypot(x, y); if (l > .15) { const c = this.farm.cam, d = this.d.set(0, 0, -1).applyQuaternion(c.getWorldQuaternion(this.q)), yaw = Math.atan2(-d.x, -d.z), v = 1.9 * dt * (S > 1 ? S * .35 : 1); this.rig.position.x += (x * Math.cos(yaw) + y * Math.sin(yaw)) * v; this.rig.position.z += (y * Math.cos(yaw) - x * Math.sin(yaw)) * v; if (S === 1) { this.rig.updateMatrixWorld(true); c.getWorldPosition(this.head); const X = clamp(this.head.x, -26, 26), Z = clamp(this.head.z, -46, 13); if (X !== this.head.x || Z !== this.head.z) this.put(X, Z); } } return; }
    const A = this.pad.dialog && this.aim(h)?.pad; if (A && Math.abs(y) > .2) { this.pad.dialog.scrollTop += y * 620 * dt; this.pad.dirty = true; return; }
    if (Math.abs(x) > .7 && !h.turn) { h.turn = true; this.spin(-Math.sign(x) * Math.PI / 6); } else if (Math.abs(x) < .3) h.turn = false;
    if (y < -.7 && !this.model) { h.jump = true; const t = this.aim(h), p = t?.at; this.ring.visible = !!p && !t.pad; if (this.ring.visible) { this.rig.worldToLocal(this.ring.position.set(p.x, .03, p.z)); h.to = p.clone(); } else h.to = null; } else if (h.jump) { h.jump = false; this.ring.visible = false; if (h.to) this.jump(h.to); }
  }
  touch(st) {   // jajko, gniazdo i kura reagują na samą dłoń
    if (this.model) return; const now = performance.now(); for (const h of this.hands) if (h.src && !(h.wait > now)) { const p = h.tip ??= new V3(); h.grip.localToWorld(p.set(0, -.01, -.07)); const act = (hit, ms) => { h.wait = now + ms; this.buzz(h, .7, 40); this.api.did(hit); };
      const i = st.grass.findIndex(e => Math.hypot(e.x - p.x, p.y - .04, e.z - p.z) < .13); if (i >= 0) { act({ k: 'egg', i }, 350); continue; } if (nestAll(st) && !YARD.big && Math.abs(p.x - NEST.x) < .3 && Math.abs(p.z - NEST.z) < .6 && Math.abs(p.y - .66) < .16) { act({ k: 'nest' }, 1200); continue; }
      for (const b of this.farm.birds.values()) if (b.bed !== 'in' && !b.h.pet && p.y < .62 && Math.hypot(b.x - p.x, b.z - p.z) < .2) { act({ k: 'bird', b }, 900); break; } }
  }
  words(S) {
    const f = this.farm, seen = new Set(), at = (n, x, y, z, t, bg, fg, a = 1, k = 1) => { const d = f.eye.distanceTo(this.o.set(x, y, z)); n.show(t, Math.max(.055 * S, d * .042) * k, bg, fg, a).set(x, y, z); };
    f.vrTags(this, (k, pos, t, cls) => { seen.add(k); let n = this.tags.get(k); if (!n) this.tags.set(k, n = new Note(f.s)); at(n, pos[0], pos[1] + .12, pos[2], t, cls.includes('bad') ? '#cf3324' : cls.includes('want') ? '#ffb71f' : '#fffaf0', cls.includes('bad') ? '#fff' : '#2c1a12'); }, p => { let n = this.floats.find(q => !q.m.visible || q.p === p); if (!n) this.floats.push(n = new Note(f.s)); n.p = p; n.on = true; at(n, p.x, p.y + .35 + p.k * .35, p.z, p.e.textContent, '', '#fff', 1 - p.k * p.k, 1.15); });
    for (const [k, n] of this.tags) if (!seen.has(k)) { n.hide(); f.s.remove(n.m); this.tags.delete(k); } for (const n of this.floats) { if (!n.on) { n.hide(); n.p = null; } n.on = false; }
    const m = document.getElementById('msg').textContent; if (m) { const L = m.length > 46 ? m.slice(0, 44).replace(/\s+\S*$/, '') + '…' : m; this.toast.show(L, .042, '#2c1a12', '#fffaf0').set(0, -.3, -1.05); } else this.toast.hide();
  }
  pace(real) { const p = this.fps, f = this.farm; if (real > .5) return; p.t += real; p.n++; if (p.t < 3) return; const v = this.rate = p.n / p.t; p.t = p.n = 0; if (v > 62 || p.s > 3) return; p.s++; if (p.s < 4) f.tufts.count = Math.min(f.tufts.count, [0, 2400, 1300, 600][p.s]); if (p.s === 3) this.shadow(512); if (p.s === 4) f.sun.castShadow = false; }
}
