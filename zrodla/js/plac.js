// --- Plac przy sortowni: wózek widłowy i palety. Przód wózka patrzy w +z, paleta wisi 1,15 m przed jego środkiem. ---
const FK = { x: -11.9, home: 3.4, reach: 1.15, egg: 120, spots: [[-14.05, 3.1], [-15.1, 3.1], [-9.75, 3.1], [-14.05, 4.12], [-15.1, 4.12], [-9.75, 4.12]].map(([x, z]) => ({ x, z, s: Math.sign(x + 11.9) })) };
FK.spots = [FK.spots[1], FK.spots[0], FK.spots[2], FK.spots[4], FK.spots[3], FK.spots[5]];   // najpierw dalsze miejsca, żeby nie zastawić drogi
function makePallet() {
  const p = [], w = 0xb08555, d = 0x8f6a40, cb = [0xc79a64, 0xbf9159, 0xcfa46f]; for (const x of [-.36, -.12, .12, .36]) p.push([box(.17, .022, 1), w, M(x, .133, 0), 'wood']); for (const z of [-.45, 0, .45]) p.push([box(.9, .022, .1), d, M(0, .112, z), 'wood'], [box(.9, .02, .1), d, M(0, .012, z), 'wood'], ...[-.38, 0, .38].map(x => [box(.12, .085, .1), d, M(x, .06, z), 'wood']));
  for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) for (let z = 0; z < 3; z++) p.push([box(.425, .235, .315), cb[(x + y * 2 + z) % 3], M((x - .5) * .432, .27 + y * .242, (z - 1) * .322), 'matte'], ...(x ? [[box(.003, .012, .3), 0xe8dcc0, M(.43, .3 + y * .242, (z - 1) * .322), 'matte']] : [[box(.003, .012, .3), 0xe8dcc0, M(-.43, .3 + y * .242, (z - 1) * .322), 'matte']]));
  for (let y = 0; y < 4; y++) for (let z = 0; z < 3; z++) for (const q of [-1, 1]) p.push([ball(.05, 10, 8), 0xf3dcb8, M(q * .43, .25 + y * .242, (z - 1) * .322, 0, 0, 0, .06, 1.15, .85), 'matte']);
  p.push(...[.42, .9].map(y => [box(.875, .014, .98), 0x2d6f9a, M(0, y, 0), 'matte'])); return solid(p);
}
function makeForklift() {
  const g = new THREE.Group(), p = [], ye = 0xf0a81c, dk = 0x2b2f33, gy = 0x6d7478, st = 0x9aa3a7;
  p.push([crease(extr(poly([[-.78, .22], [.42, .22], [.42, .5], [.1, .56], [-.1, .8], [-.7, .86], [-.82, .7]]), .7, .05)), ye, null, 'lak'], [crease(extr(poly([[-.84, .2], [-.6, .2], [-.6, .78], [-.72, .8], [-.86, .66]]), .72, .05)), dk, null, 'matte'], [box(.44, .1, .46), dk, M(0, .87, -.32), 'rubber'], [box(.42, .46, .1), dk, M(0, 1.12, -.56, -.15), 'rubber'], [box(.7, .03, .4), dk, M(0, .53, .22), 'rubber'], rod([0, .52, .42], [0, .98, .22], .025, dk, 'matte'), [new THREE.TorusGeometry(.13, .014, 6, 18), dk, M(0, .99, .21, -1.1), 'rubber']);
  p.push(...pair(q => [rod([q * .4, .55, .4], [q * .36, 1.98, .22], .026, dk, 'tin'), rod([q * .38, .84, -.7], [q * .36, 1.98, -.5], .026, dk, 'tin'), rod([q * .36, 1.98, .22], [q * .36, 1.98, -.5], .026, dk, 'tin')]), ...[-.45, -.27, -.09, .09, .2].map(z => rod([-.36, 1.98, z], [.36, 1.98, z], .014, dk, 'tin')), ...pair(q => [[box(.07, 1.75, .09), gy, M(q * .3, 1.0, .56), 'tin'], [box(.03, 1.75, .12), dk, M(q * .34, 1.0, .56), 'tin'], rod([q * .19, .3, .54], [q * .19, 1.55, .54], .026, st, 'chrome', 10)]), [box(.62, .06, .08), gy, M(0, 1.86, .56), 'tin'], [box(.62, .06, .08), gy, M(0, .16, .56), 'tin']);
  // operator
  p.push([box(.34, .4, .22), 0xd8752a, M(0, 1.14, -.4), 'matte'], ...pair(q => [[box(.05, .4, .225), 0xe9e27a, M(q * .1, 1.14, -.398), 'matte'], rod([q * .19, 1.27, -.4], [q * .1, 1.02, .16], .038, 0xd8752a, 'matte'), rod([q * .1, .92, -.3], [q * .13, .9, .06], .06, 0x3b4a58, 'matte'), rod([q * .13, .9, .06], [q * .13, .56, .14], .05, 0x3b4a58, 'matte'), [box(.09, .07, .2), 0x2a2320, M(q * .13, .57, .2), 'matte']]), [ball(.105, 14, 10), 0xe0a883, M(0, 1.46, -.38), 'matte'], [ball(.125, 14, 8), 0xf2f3f0, M(0, 1.51, -.38, 0, 0, 0, 1, .72, 1.05), 'lak'], [box(.2, .015, .1), 0xf2f3f0, M(0, 1.5, -.25), 'lak']);
  g.add(solid(p)); const f = g.forks = solid([[box(.64, .5, .05), dk, M(0, .3, .64), 'tin'], ...[0, 1, 2, 3].map(k => [box(.02, .62, .03), dk, M(-.27 + k * .18, .8, .65), 'tin']), [box(.62, .03, .03), dk, M(0, 1.1, .65), 'tin'], ...pair(q => [[box(.1, .035, .98), st, M(q * .2, .06, 1.15), 'chrome'], [box(.1, .42, .04), st, M(q * .2, .26, .68), 'chrome']])]); g.add(f);
  g.wheels = []; for (const [r, w, x, z] of [[.22, .15, .475, .36], [.22, .15, -.475, .36], [.19, .13, .465, -.5], [.19, .13, -.465, -.5]]) { const m = solid([[cyl(r, r, w, 24), 0x191b1c, M(0, 0, 0, 0, 0, Math.PI / 2), 'rubber'], [cyl(r * .58, r * .58, w + .01, 18), 0xe9e6da, M(0, 0, 0, 0, 0, Math.PI / 2), 'lak'], ...[0, 1, 2, 3, 4].map(k => [cyl(.016, .016, w + .02, 8), gy, M(0, Math.cos(k * 1.257) * r * .36, Math.sin(k * 1.257) * r * .36, 0, 0, Math.PI / 2), 'tin'])]); m.position.set(x, r, z); m.r = r; g.add(m); g.wheels.push(m); }
  g.beacon = new THREE.Mesh(merge([[cyl(.045, .05, .08, 14), 0xffffff, M(0, 2.05, -.42)]]), new THREE.MeshBasicMaterial({ color: 0xff9a1e })); g.add(g.beacon); g.load = makePallet(); g.load.position.set(0, .0, FK.reach); g.load.visible = false; f.add(g.load); return g;
}
const turnTo = (a, b, m) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return Math.abs(d) <= m ? [b, true] : [a + Math.sign(d) * m, false]; };
class Yard {   // sam decyduje, co przewieźć: z sortowni na plac, z placu na ciężarówkę albo z powrotem do środka
  constructor(s) { this.s = s; this.g = new THREE.Group(); s.add(this.g); this.f = makeForklift(); this.g.add(this.f); this.x = FK.x; this.z = FK.home; this.a = Math.PI; this.h = 0; this.path = []; this.n = 0; this.L = 0; this.door = 0; this.gap = 0; this.stack = FK.spots.map(q => { const m = makePallet(); m.position.set(q.x, .07, q.z); m.rotation.y = q.s * Math.PI / 2; m.visible = false; this.g.add(m); return m; }); this.place(); }
  drop() { this.s.remove(this.g); }
  run(kind) {
    const out = kind !== 'in', k = out ? this.n - 1 : this.n, q = FK.spots[k], side = q.s * Math.PI / 2, P = this.path = [], X = FK.x, bx = q.x - q.s * FK.reach; this.kind = kind;
    if (!out) P.push(['door', 1], ['go', X, FK.home], ['turn', Math.PI], ['wait', .7], ['go', X, 1.65], ['load', 1], ['lift', .16], ['back', X, q.z], ['door', 0], ['turn', side], ['go', bx, q.z], ['lift', 0], ['load', 0], ['stack', 1], ['back', X, q.z], ['turn', Math.PI]);
    else { P.push([q.z > this.z ? 'back' : 'go', X, q.z], ['turn', side], ['go', bx, q.z], ['stack', -1], ['load', 1], ['lift', .16], ['back', X, q.z]);
      if (kind === 'truck') P.push(...(q.s > 0 ? [['turn', Math.PI], ['turn', -Math.PI / 2]] : []), ['go', -12.3, 5.2], ['go', -13.7, 7.2], ['go', -12.95, 6.1], ['turn', Math.PI / 2], ['rear', 1], ['lift', 1.02], ['wait', .5], ['go', -11.72, 6.1], ['load', 0], ['L', 1], ['back', -12.95, 6.1], ['lift', 0], ['back', -13.4, 6.2], ['go', X, 4.9], ['go', X, FK.home], ['turn', Math.PI]);
      else P.push(['door', 1], ['turn', Math.PI], ['wait', .5], ['go', X, 1.65], ['load', 0], ['back', X, FK.home], ['door', 0]); }
  }
  get atTruck() { return this.kind === 'truck' && this.path.length && this.x < -11 && this.z > 5.9 && this.x > -12.94; }
  place() { const f = this.f; f.position.set(this.x, .07, this.z); f.rotation.y = this.a; f.forks.position.y = this.h; this.stack.forEach((m, i) => m.visible = i < this.n); }
  // full: ile palet ma stać na placu, truck: czy ciężarówka stoi i jest co wozić
  step(dt, full, truck, work, here = truck, rush = false) {   // here: ciężarówka stoi, rush: kierowca już czeka
    if (this.first === undefined) { this.first = 1; this.n = Math.min(this.stack.length, full); }
    if (!here && this.L && !this.path.length) this.L = 0;
    if (!this.path.length && work && (this.gap -= dt) < 0) { this.gap = rush ? .2 : 1.5; this.pick(full, truck, here); }
    if (this.kind === 'truck' && !here) this.stop();
    this.go(dt);
  }
  pick(full, truck) { if (truck && this.L < 5 && this.n) this.run('truck'); else if (this.n < Math.min(FK.spots.length, full - this.L)) this.run('in'); else if (this.n > Math.max(0, full - this.L)) this.run('back'); }
  stop() { const i = this.path.findIndex(p => p[0] === 'go' && p[1] === -12.3); if (i >= 0) { this.kind = 'back'; this.path.splice(i, 99, ['door', 1], ['turn', Math.PI], ['wait', .5], ['go', FK.x, 1.65], ['load', 0], ['back', FK.x, FK.home], ['door', 0]); } else if (this.f.load.visible && this.path[0] && this.z > 4.5) { this.kind = 'back'; this.path = [...(this.x > -12.9 ? [['back', -13.1, 6.1]] : []), ['lift', .16], ['go', -12.3, 5.2], ['door', 1], ['go', FK.x, FK.home], ['turn', Math.PI], ['go', FK.x, 1.65], ['load', 0], ['back', FK.x, FK.home], ['door', 0]]; } }
  go(dt) {
    let t = dt, guard = 0; const was = [this.x, this.z]; while (t > 0 && this.path.length && guard++ < 12) {
      const [c, a, b] = this.path[0]; let ok = true;
      if (c === 'go' || c === 'back') { const dx = a - this.x, dz = b - this.z, d = Math.hypot(dx, dz); if (d > .02) { const [n, on] = turnTo(this.a, Math.atan2(dx, dz) + (c === 'back' ? Math.PI : 0), 1.7 * t); this.a = n; if (on) { this.v = Math.min((this.v || 0) + t * 2, this.f.load.visible ? 1.35 : 1.8, .35 + d * 1.6); const m = Math.min(d, this.v * t); this.x += dx / d * m; this.z += dz / d * m; ok = m >= d - .001; } else { ok = false; this.v = 0; } } else { this.x = a; this.z = b; } if (!ok) t = 0; else this.v = 0; }
      else if (c === 'turn') { const [n, on] = turnTo(this.a, a, 1.7 * t); this.a = n; ok = on; if (!ok) t = 0; }
      else if (c === 'lift') { const m = .55 * t; ok = Math.abs(a - this.h) <= m; this.h = ok ? a : this.h + Math.sign(a - this.h) * m; if (!ok) t = 0; }
      else if (c === 'wait') { this.path[0][1] -= t; ok = this.path[0][1] <= 0; t = 0; }
      else if (c === 'load') this.f.load.visible = !!a; else if (c === 'stack') this.n += a; else if (c === 'door') this.want = a; else if (c === 'gate') this.want2 = a; else if (c === 'L') this.L++;
      if (ok) this.path.shift(); else break;
    }
    const m = Math.hypot(this.x - was[0], this.z - was[1]) * Math.sign(Math.sin(this.a) * (this.x - was[0]) + Math.cos(this.a) * (this.z - was[1]) || 1); for (const w of this.f.wheels) w.rotation.x += m / w.r; this.f.beacon.visible = !this.path.length || (performance.now() / 350 | 0) % 2 === 0;
    this.door += clamp((this.want || 0) - this.door, -dt * .9, dt * 1.3); this.door2 = (this.door2 || 0) + clamp((this.want2 || 0) - (this.door2 || 0), -dt * .9, dt * 1.6); this.place();
  }
}
// --- CHŁODNIA: osobny budynek po lewej stronie sortowni. Wózek wozi do niej palety z sortowni, układa je w regale i stamtąd ładuje ciężarówkę. ---
const CS = { x: -22, zf: 1.1, zb: -5.9, W: 8.6, H: 3.5, home: 3.6, lane: -1.7, rest: -16.9 };
const RACK = [0, 4, 1, 3, 2].flatMap(c => [[-5.2, 0], [-5.2, 1.42], [-4.12, 0], [-4.12, 1.42]].map(([z, y]) => ({ x: CS.x + (c - 2) * 1.2, z, y })));   // najpierw głębokie miejsca, środkowa kolumna na końcu
function makeCold(brand) {
  const g = new THREE.Group(), col = BRAND_COLORS[brand.color], W = CS.W, D = CS.zf - CS.zb, H = CS.H, zc = (CS.zf + CS.zb) / 2, pan = 0xeef1f2, inn = 0xf4f6f6, dk = 0x343c42, alu = 0xc4c9cc, gate = 1.25, gh = 2.75, base = [], front = [], roof = [];
  base.push([box(W + 1.6, .08, D + 3.6), 0xaaa59b, M(.3, .03, zc + 1.4), 'concrete'], [box(W - .1, .03, D - .1), 0xb9c1c4, M(0, .075, zc), 'lak']);
  base.push([box(W, H, .14), pan, M(0, H / 2, CS.zb + .07), 'lak'], [box(.14, H, D), pan, M(W / 2 - .07, H / 2, zc), 'lak'], [box(.012, .3, D - .3), 0x2d5f8a, M(W / 2 - .146, 1.1, zc), 'lak'], [box(W - .3, .3, .012), 0x2d5f8a, M(0, 1.1, CS.zb + .146), 'lak']);
  // regał wjezdny: słupy, szyny pod drugim poziomem i odboje
  for (let k = 0; k <= 5; k++) { const x = (k - 2.5) * 1.2; for (const z of [-5.68, -4.66, -3.62]) base.push([box(.07, 2.75, .07), 0x2d5f8a, M(x, 1.46, z), 'lak'], [box(.14, .012, .14), dk, M(x, .096, z), 'tin']); base.push([box(.05, .05, 2.1), 0xe0782a, M(x, 2.8, -4.65), 'lak'], ...[-1, 1].filter(q => Math.abs(x + q * .6) < 3).map(q => [box(.13, .05, 2.1), 0xe0782a, M(x + q * .07, 1.44, -4.65), 'lak']), [box(.12, .32, .12), 0xe2b81f, M(x, .24, -3.5), 'lak']); }
  base.push([box(6.1, .07, .05), 0xe0782a, M(0, 2.8, -5.7), 'lak'], ...pair(q => [box(.07, .004, 4.6), 0xe2b81f, M(q * 1.35, .094, -1.2), 'lak']));
  // chłodnice pod sufitem, zostają widoczne po zajrzeniu do środka
  for (const x of [-1.9, 1.9]) base.push([box(1.9, .5, .55), 0xd9dee0, M(x, 3.12, CS.zb + .5), 'tin'], ...pair(q => [cyl(.2, .2, .03, 24), dk, M(x + q * .45, 3.12, CS.zb + .79, Math.PI / 2), 'matte']), ...pair(q => [cyl(.06, .06, .05, 14), alu, M(x + q * .45, 3.12, CS.zb + .81, Math.PI / 2), 'chrome']));
  g.add(solid(base));
  const zf = CS.zf - .07, side = W / 2 - gate; front.push([box(.14, H, D), pan, M(-W / 2 + .07, H / 2, zc), 'lak'], ...pair(q => [box(side, H, .14), pan, M(q * (gate + side / 2), H / 2, zf), 'lak']), [box(gate * 2, H - gh, .14), pan, M(0, (H + gh) / 2, zf), 'lak']);
  for (let k = 1; k < 8; k++) { const x = -W / 2 + k * W / 8; if (Math.abs(x) > gate) front.push([box(.018, H, .01), 0xc9d0d3, M(x, H / 2, CS.zf + .003), 'lak']); }
  for (let k = 1; k < 7; k++) front.push(...pair(q => [box(.01, H, .018), 0xc9d0d3, M(q * (W / 2 + .003), H / 2, CS.zb + k * D / 7), 'lak']));
  front.push(...pair(q => [box(.16, gh + .1, .2), 0xe2b81f, M(q * (gate + .08), gh / 2 + .05, CS.zf + .04), 'lak']), [box(gate * 2 + .5, .34, .34), dk, M(0, gh + .17, CS.zf + .13), 'tin'], ...pair(q => [cyl(.09, .1, .9, 18), 0xe2b81f, M(q * (gate + .42), .5, CS.zf + .55), 'lak']), [box(.95, 2.05, .06), 0xd3dadd, M(3.3, 1.1, CS.zf + .02), 'lak'], [box(.05, .22, .07), dk, M(3.66, 1.1, CS.zf + .07), 'chrome']);
  roof.push([box(W + .1, .14, D + .1), 0x5b6469, M(0, H + .07, zc), 'matte'], [box(W + .24, .42, .1), col, M(0, H + .1, CS.zf + .07), 'lak'], [box(W + .24, .42, .1), col, M(0, H + .1, CS.zb - .07), 'lak'], ...pair(q => [box(.1, .42, D + .24), col, M(q * (W / 2 + .07), H + .1, zc), 'lak']));
  for (const x of [-2.1, .3, 2.7]) roof.push([box(1.7, .75, 1.1), 0xd3d8da, M(x, H + .56, zc - 1), 'tin'], ...pair(q => [cyl(.33, .33, .05, 26), dk, M(x + q * .41, H + .95, zc - 1), 'matte']), rod([x, H + .3, zc - .45], [x, H + .3, zc + 1.4], .045, 0xc77b45, 'chrome', 10));   // skraplacze i miedziana rura
  roof.push(rod([-2.1, H + .3, zc + 1.4], [2.7, H + .3, zc + 1.4], .045, 0xc77b45, 'chrome', 10));
  const shell = g.shell = solid([...front, ...roof]); g.add(shell);
  const s = brandSign(brand, 3, .62); s.position.set(-2.3, H + .72, CS.zf + .13); shell.add(s, solid([[box(3.1, .72, .1), dk, M(-2.3, H + .72, CS.zf + .06), 'tin']]));
  // tablica przy bramie: temperatura i zapas
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .75), new THREE.MeshBasicMaterial({ map: tx })); scr.position.set(-2.75, 2.1, CS.zf + .075); shell.add(scr, solid([[box(1.62, .87, .06), dk, M(-2.75, 2.1, CS.zf + .035), 'tin']]));
  g.show = n => { if (g.shown === n) return; g.shown = n; const c = cv.getContext('2d'); c.fillStyle = '#0d1f2b'; c.fillRect(0, 0, 512, 256); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#9fd8ff'; c.font = '700 52px system-ui, sans-serif'; c.fillText('CHŁODNIA', 256, 46); c.fillStyle = '#ffffff'; c.font = '800 88px system-ui, sans-serif'; c.fillText(COLD.temp + ' °C', 256, 126); c.fillStyle = '#ffcf5a'; c.font = '700 54px system-ui, sans-serif'; c.fillText(eggs(n), 256, 210); tx.needsUpdate = true; };
  // brama szybkobieżna: zwija się do góry, za nią kurtyna z pasków
  const roll = g.roll = new THREE.Group(); roll.add(solid([[box(gate * 2, gh, .04), 0x2d6fa8, M(0, -gh / 2, 0), 'lak'], [box(gate * 2, .16, .05), 0xe2b81f, M(0, -gh + .08, 0), 'lak'], ...pair(q => [box(.5, .34, .046), 0xbfe0f2, M(q * .55, -1.15, 0), 'glass'])])); roll.position.set(0, gh + .02, CS.zf + .03); shell.add(roll);
  g.strips = solid(Array.from({ length: 13 }, (_, k) => [box(.185, gh - .1, .008), 0xb9dcec, M(-gate + .1 + k * .192, gh / 2 + .05, CS.zf - .18 - (k % 2) * .012), 'glass'])); g.strips.traverse(m => { if (m.material) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = .38; m.material.depthWrite = false; m.castShadow = false; } }); shell.add(g.strips);
  return g;
}
class ColdYard extends Yard {
  constructor(s) {
    super(s); for (const m of this.stack) this.g.remove(m); this.x = CS.rest; this.z = CS.home; this.a = -Math.PI / 2; this.cold = true; this.see = false;
    this.stack = RACK.map(q => { const m = makePallet(); m.position.set(q.x, q.y + .07, q.z); m.visible = false; this.g.add(m); return m; }); this.place();
  }
  place() { super.place(); if (!this.cold) return; const on = this.see || this.door2 > .02; this.stack.forEach((m, i) => m.visible = on && i < this.n); }
  enter(q) { return [['gate', 1], ['go', CS.x, CS.home], ['turn', Math.PI], ['wait', .9], ['go', CS.x, CS.lane], ...(q.x === CS.x ? [] : [['go', q.x, CS.lane]]), ['turn', Math.PI], ['lift', q.y + .16], ['go', q.x, q.z + FK.reach]]; }
  leave(q) { return [['back', q.x, CS.lane], ['lift', .16], ...(q.x === CS.x ? [] : [['go', CS.x, CS.lane]]), ['go', CS.x, CS.home], ['gate', 0]]; }
  put() { const q = RACK[Math.min(this.n, RACK.length - 1)]; return [...this.enter(q), ['lift', q.y], ['load', 0], ['stack', 1], ...this.leave(q), ['lift', 0], ['go', CS.rest, CS.home]]; }
  run(kind) {
    this.kind = kind;
    if (kind === 'in') this.path = [['go', FK.x, CS.home], ['door', 1], ['turn', Math.PI], ['wait', .8], ['go', FK.x, 1.65], ['load', 1], ['lift', .16], ['back', FK.x, CS.home], ['door', 0], ...this.put()];
    else { const q = RACK[this.n - 1]; this.path = [...this.enter(q).map(p => p[0] === 'lift' ? ['lift', q.y] : p), ['stack', -1], ['load', 1], ['lift', q.y + .16], ...this.leave(q), ['go', -18.6, 5.7], ['go', -14.6, 6.1], ['go', -12.95, 6.1], ['turn', Math.PI / 2], ['rear', 1], ['lift', 1.02], ['wait', .5], ['go', -11.72, 6.1], ['load', 0], ['L', 1], ['back', -12.95, 6.1], ['lift', 0], ['back', -14.4, 6.1], ['go', CS.rest, CS.home], ['turn', -Math.PI / 2]]; }
  }
  pick(full, truck, here) {
    full = Math.min(RACK.length, full); if (this.n > Math.max(0, full - (here ? this.L : 0)) && !(truck && this.L < 5)) { this.n = Math.max(0, full - (here ? this.L : 0)); return; }   // sprzedane palety znikają z regału
    if (truck && this.n) this.run('truck'); else if (this.n < full - (here ? this.L : 0)) this.run('in');
  }
  stop() { if (!this.path.some(p => p[0] === 'L')) return; this.kind = 'back'; const inside = this.z < CS.zf; if (inside || !this.f.load.visible) return; this.path = [...(this.x > -14 ? [['back', -14.4, 6.1]] : []), ['lift', .16], ...this.put()]; }   // auto odjechało wcześniej: paleta wraca do regału
}
// --- Pasza: cysterna podjeżdża tyłem do punktu przy drodze i wdmuchuje paszę rurami do silosów ---
const FEEDP = { x: 13.6, z: 4.72 };
function makeFeedPoint(n) {
  const p = [], gy = 0x8f979b, dk = 0x39434a, cap = [0xd23a2a, 0x2d6fa8, 0xe2b81f, 0x3c8a4a, 0xe0782a, 0x7a4fa0, 0xf0f1ee], w = n * .3 + .2; p.push([box(w + .5, .08, .9), 0xa8a297, M(0, .04, .1), 'concrete'], ...pair(q => rod([q * w / 2, .05, 0], [q * w / 2, 1.9, 0], .035, dk, 'tin')), rod([-w / 2, .95, 0], [w / 2, .95, 0], .03, dk, 'tin'), rod([-w / 2, 1.9, 0], [w / 2, 1.9, 0], .03, dk, 'tin'));
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * .3; p.push(hose([[x, 0, -.02], [x, .6, -.02], [x, .86, .02], [x, .92, .14]], .055, gy, 'chrome', 16), [cyl(.075, .075, .05, 18), dk, M(x, .925, .16, Math.PI / 2), 'tin'], [cyl(.07, .07, .05, 18), cap[i % 7], M(x, .925, .2, Math.PI / 2), 'lak'], [box(.1, .03, .03), cap[i % 7], M(x, .925, .235), 'lak']); }
  const g = solid(p), s = decal(Math.max(.9, w), .36, (c, A, B) => { c.fillStyle = '#f4f1e6'; c.fillRect(0, 0, A, B); c.strokeStyle = '#39434a'; c.lineWidth = B * .06; c.strokeRect(0, 0, A, B); c.fillStyle = '#2c1a12'; c.font = `800 ${B * .56}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PASZA', A / 2, B * .54); }, 384); s.position.set(0, 1.62, .035); g.add(s, solid([[box(Math.max(.94, w + .04), .4, .03), dk, M(0, 1.62, 0), 'tin']])); return g;
}
function makeFeedTruck() {   // przód w +x, początek układu to tylny koniec z króćcem
  const g = new THREE.Group(), p = [], cr = 0xf1efe6, gn = 0x2f7a55, dk = 0x2b2f33, gy = 0x9aa3a7, R = .68;
  p.push([box(5.6, .16, .5), dk, M(2.95, .72, 0), 'matte'], ...pair(q => [box(5.6, .2, .08), dk, M(2.95, .7, q * .36), 'tin']));
  p.push([cyl(R, R, 3.5, 32), cr, M(2.2, 1.55, 0, 0, 0, Math.PI / 2), 'lak'], ...[[.45, -1], [3.95, 1]].map(([x, q]) => [ball(R, 28, 16), cr, M(x, 1.55, 0, 0, 0, 0, .3, 1, 1), 'lak']), ...[.62, 1.7, 2.75, 3.78].map(x => [new THREE.TorusGeometry(R + .004, .018, 6, 34), gy, M(x, 1.55, 0, 0, Math.PI / 2), 'chrome']), [box(3.2, .03, .34), gy, M(2.2, 2.25, 0), 'tin'], ...[1.1, 2.2, 3.3].flatMap(x => [[cyl(.2, .2, .1, 20), gy, M(x, 2.3, 0), 'chrome'], [cone(.36, .5, 18), cr, M(x, .98, 0, Math.PI), 'lak'], rod([x, .74, 0], [x, .56, 0], .06, gy, 'chrome', 10)]), rod([3.3, .55, 0], [.02, .55, 0], .055, gy, 'chrome', 12), [cyl(.085, .085, .06, 18), 0xd23a2a, M(0, .55, 0, 0, 0, Math.PI / 2), 'lak'], ...pair(q => [box(3.3, .16, .012), gn, M(2.2, 1.55, q * (R + .004)), 'lak']));
  p.push(...pair(q => [rod([.38, .75, q * .3], [.38, 2.28, q * .16], .016, gy), ...[]]), ...[0, 1, 2, 3, 4, 5].map(k => rod([.38, .95 + k * .23, -.28 + k * .022], [.38, .95 + k * .23, .28 - k * .022], .012, gy)), [box(.5, .42, .5), dk, M(4.1, .98, .55), 'matte'], [cyl(.16, .16, .5, 18), gy, M(4.1, 1.0, -.55, Math.PI / 2), 'chrome']);
  const s = new THREE.Shape(); s.moveTo(4.35, .55); s.lineTo(4.35, 2.2); s.quadraticCurveTo(4.36, 2.36, 4.55, 2.37); s.lineTo(5.35, 2.34); s.quadraticCurveTo(5.6, 2.3, 5.68, 2.05); s.lineTo(5.86, 1.45); s.quadraticCurveTo(5.93, 1.2, 5.92, .5); s.lineTo(5.5, .5); s.absarc(5.05, .5, .46, 0, Math.PI, false); s.lineTo(4.35, .55); const cab = new THREE.ExtrudeGeometry(s, { depth: 1.62, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2 }); cab.translate(0, 0, -.81);
  p.push([crease(cab), gn, null, 'lak'], ...pair(q => [[box(.72, .56, .012), 0x222d33, M(4.98, 1.82, q * .855), 'glass'], [box(.012, 1.5, .01), 0x1d4f38, M(4.55, 1.35, q * .856), 'matte'], [box(.1, .03, .02), dk, M(4.68, 1.35, q * .862), 'matte'], [box(.1, .34, .16), dk, M(5.62, 1.85, q * 1.0), 'matte'], [box(.04, .13, .26), 0xdfe6ea, M(5.945, .78, q * .56), 'glass'], [box(.05, .1, .12), 0xf0911f, M(5.93, .95, q * .7), 'lak'], [box(.03, .1, .16), 0xa3170f, M(.12, .82, q * .5), 'glass']]), [box(.02, .62, 1.42), 0x222d33, M(5.76, 1.83, 0, 0, 0, .29), 'glass'], [box(.03, .34, 1.1), dk, M(5.945, 1.12, 0), 'matte'], [box(.1, .22, 1.6), dk, M(5.93, .5, 0), 'matte'], [box(.012, .11, .5), 0xf4f4f0, M(5.985, .5, 0), 'lak'], ...pair(q => [box(1.1, .04, .3), dk, M(1.6, 1.04, q * .72), 'matte']));
  g.add(solid(p)); g.wheels = []; for (const [x, z, w] of [[5.05, .72, .24], [5.05, -.72, .24], [1.2, .7, .34], [1.2, -.7, .34], [2.05, .7, .34], [2.05, -.7, .34]]) { const q = [[cyl(.42, .42, w, 28), 0x1a1c1d, M(0, 0, 0, Math.PI / 2), 'rubber'], [cyl(.24, .24, w + .012, 20), 0xd5d9da, M(0, 0, 0, Math.PI / 2), 'chrome'], ...[0, 1, 2, 3, 4, 5].map(k => [cyl(.022, .022, w + .03, 8), 0x54595c, M(Math.cos(k * 1.047) * .15, Math.sin(k * 1.047) * .15, 0, Math.PI / 2), 'tin'])]; for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; q.push([box(.05, .02, w * .9), 0x111213, M(Math.cos(a) * .42, Math.sin(a) * .42, 0, 0, 0, a), 'rubber']); } const m = solid(q); m.position.set(x, .42, z); m.r = .42; g.add(m); g.wheels.push(m); }
  for (const q of [-1, 1]) { const d = decal(1.9, .5, (c, A, B) => { c.fillStyle = '#2f7a55'; c.font = `800 ${B * .62}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PASZA', A / 2, B * .54); }); d.position.set(2.2, 1.86, q * .64); d.rotation.set(-.42, 0, 0); if (q < 0) { d.rotation.set(.42, Math.PI, 0); d.rotation.order = 'YXZ'; d.rotation.set(-.42, Math.PI, 0); } d.position.z = q * .625; g.add(d); }
  g.hose = solid([hose([[0, .55, 0], [-.32, .5, -.1], [-.52, .16, -.3], [-.6, .12, -.62], [-.62, .5, -.86], [-.62, .92, -.95]], .055, 0x2d6fa8, 'rubber', 30), [cyl(.08, .08, .09, 18), gy, M(-.62, .925, -.97, Math.PI / 2), 'chrome']]); g.hose.visible = false; g.add(g.hose);
  g.lamp = new THREE.Mesh(merge([[cyl(.06, .065, .09, 14), 0xffffff, M(4.7, 2.42, 0)]]), new THREE.MeshBasicMaterial({ color: 0xff9a1e })); g.add(g.lamp); return g;
}
// Wizyta cysterny: f to czas od zamówienia w sekundach. Zwraca, jak daleko jest od punktu i czy tłoczy.
const FEED_T = { in: 8, hook: 2, pump: 12, off: 1.6, out: 8 };
function feedVisit(f) { const T = FEED_T, E = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, far = 36; if (f < T.in) return { d: far * (1 - E(f / T.in)) }; f -= T.in; if (f < T.hook) return { d: 0 }; f -= T.hook; if (f < T.pump) return { d: 0, pump: 1 }; f -= T.pump; if (f < T.off) return { d: 0 }; f -= T.off; return f < T.out ? { d: far * E(f / T.out) } : null; }
