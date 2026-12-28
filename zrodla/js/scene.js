// SCENA: światło, podwórko, ruch kur i sąsiadów, kamera.
const YARD = { x: 2.8, r: 2.8, z0: -4, z1: 4.1, big: false }   // r: prawy brzeg, rośnie z dokupionym wybiegiem
  , COOP = { x: -.25, z: -2.75 }, HATCHERY = { x: 2.1, z: .35 }, TROUGH = { x: -1.75, z: .7 }, GATE = { x: 1.55, z: 4.75 };
const NEST = new V3(COOP_SIZE[0].x + 1.65, .62, COOP.z + .15);
// Kury chodzą po całej łące oprócz kawałka zajętego przez kurnik i gniazda
const coopEdge = () => YARD.big ? MAIN.edge : NEST.x + .75, front = () => YARD.big ? -.78 : -1.35, onGrass = (x, z) => x > -YARD.x + .1 && x < YARD.r - .1 && z > YARD.z0 + .1 && z < YARD.z1 - .1 && (z > front() - .25 || x > coopEdge());
function keepIn(o, m = .28) {   // cofa ptaka lub ziarno na dostępną trawę
  o.x = clamp(o.x, -YARD.x + m, YARD.r - m); o.z = clamp(o.z, YARD.z0 + m, YARD.z1 - m);
  if (o.z < front() && o.x < coopEdge()) { if (YARD.r > 4 && coopEdge() - o.x < front() - o.z) o.x = coopEdge(); else o.z = front(); } return o;
}
// PRZESZKODY: prostokąty [x, z, pół szerokości, pół głębokości, obrót]. Nikt przez nie nie przechodzi.
let SOLIDS = [];
const MEADOW_TREES = [[7.4, -2.5, .62], [12.6, 1.7, .7], [13.6, -2.8, .58]], PADDOCK_TREES = [[14.6, 1.9, .7], [17.5, -4.6, .75], [23, .6, .66], [28.5, -3.6, .78], [34.5, 1.4, .7], [40.5, -4, .74]], treesOn = () => YARD.big ? PADDOCK_TREES : MEADOW_TREES;
function setSolids(inc, robot) {
  SOLIDS = [[TROUGH.x, TROUGH.z, .58, .19, .5], [-2.55, -.35, .47, .27, 0], [-2.5, .1, .5, .19, 0], [-2.6, .42, .3, .2, 0], YARD.big ? [(MAIN.edge - YARD.x) / 2, -4.325, (MAIN.edge + YARD.x) / 2, 3.275, 0] : [-.8, -1.45, .17, .5, 0]]; if (robot) SOLIDS.push([ROBOT.x, ROBOT.z, .23, .24, 0]);
  for (const [x, z] of treesOn()) if (x < YARD.r - 1) SOLIDS.push([x, z, .1, .1, 0]);
  if (inc) SOLIDS.push([HATCHERY.x - (inc > 1 ? .1 : 0), HATCHERY.z, inc > 1 ? .67 : .45, .3, -.35]);
}
const toLocal = (o, x, z) => { const c = Math.cos(o[4]), n = Math.sin(o[4]), dx = x - o[0], dz = z - o[1]; return [dx * c - dz * n, dx * n + dz * c]; },
  toWorld = (o, u, v) => { const c = Math.cos(o[4]), n = Math.sin(o[4]); return [o[0] + u * c + v * n, o[1] - u * n + v * c]; },
  hits = (o, x, z, R) => { const [u, v] = toLocal(o, x, z); return Math.abs(u) < o[2] + R && Math.abs(v) < o[3] + R; };
const fits = (x, z, R, m = .27) => x > -YARD.x + m && x < YARD.r - m && z < YARD.z1 - m && (z >= front() - .01 || x >= coopEdge()) && z > YARD.z0 + m && !SOLIDS.some(o => hits(o, x, z, R));
function pushOut(b, R) {   // wypycha do najbliższego wolnego miejsca przy krawędzi
  const inside = SOLIDS.filter(o => hits(o, b.x, b.z, R - .001)); if (!inside.length) return b; let best = null, bd = 1e9;
  for (const o of inside) { const [u, v] = toLocal(o, b.x, b.z), h = o[2] + R + .002, w = o[3] + R + .002; for (const [a, c] of [[-h, v], [h, v], [u, -w], [u, w], [-h, -w], [-h, w], [h, -w], [h, w]]) { const [x, z] = toWorld(o, a, c), d = Math.hypot(x - b.x, z - b.z); if (d < bd && fits(x, z, R)) { bd = d; best = [x, z]; } } }
  if (best) [b.x, b.z] = best; return b;
}
function crosses(o, x, z, X, Z, R) {   // czy odcinek przecina przeszkodę
  const a = toLocal(o, x, z), b = toLocal(o, X, Z), h = [o[2] + R, o[3] + R]; let t0 = 0, t1 = 1;
  for (const i of [0, 1]) { const d = b[i] - a[i]; if (Math.abs(d) < 1e-6) { if (Math.abs(a[i]) >= h[i]) return false; continue; } let p = (-h[i] - a[i]) / d, q = (h[i] - a[i]) / d; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 >= t1) return false; } return true;
}
function route(x, z, X, Z, R) {   // najkrótsza droga po rogach przeszkód: zwraca najbliższy punkt pośredni
  { const q = pushOut({ x, z }, R); if (Math.hypot(q.x - x, q.z - z) > .025) return [q.x, q.z]; }   // za blisko przeszkody: najpierw krok od niej
  const r = R - .02, clear = (a, b) => !SOLIDS.some(o => crosses(o, a[0], a[1], b[0], b[1], r)); if (clear([x, z], [X, Z])) return [X, Z];
  const N = [[x, z], [X, Z]]; for (const o of SOLIDS) for (const i of [-1, 1]) for (const j of [-1, 1]) { const c = toWorld(o, i * (o[2] + R + .03), j * (o[3] + R + .03)); if (fits(c[0], c[1], r)) N.push(c); }
  const D = N.map(() => 1e9), from = [], done = []; D[0] = 0;
  for (;;) { let i = -1; N.forEach((_, k) => { if (!done[k] && D[k] < 1e9 && (i < 0 || D[k] < D[i])) i = k; }); if (i < 0) return [X, Z]; if (i === 1) break; done[i] = true; N.forEach((n, k) => { if (!done[k]) { const d = D[i] + Math.hypot(n[0] - N[i][0], n[1] - N[i][1]); if (d < D[k] && clear(N[i], n)) { D[k] = d; from[k] = i; } } }); }
  let k = 1; while (from[k]) k = from[k]; return N[k];
}
const YOUNG = { w: [1, 1, 1], n: [.86, .5, .28], z: [.56, .43, .3], m: [.27, .21, .19] };   // pierwsze pióra
const DOWN = { w: [1, 1, 1], n: [1, .74, .5], z: [.6, .47, .36], m: [.3, .24, .22] };   // kolor puchu po rodzicach
const troughAt = b => (b.kd && b.kd !== 'chick' ? BIRD.kinds[b.kd].reach * b.sz + .05 : .19 + girth(b) + .02);   // skąd dziób trafia w środek koryta
const NIGHT = { moon: new THREE.Color(0xa9c0ff), sky: new THREE.Color(0x5f7ad0), top: new THREE.Color(0x101c42), low: new THREE.Color(0x33467a) };
// Trap do kurnika: dół, próg i miejsce w środku
const RAMP = { x: -.8, z0: -.6, foot: -.7, top: -1.92, in: -2.45 }, DOORS = FLAPS.map(x => ({ x: MAIN.x + x, z0: -.72, foot: -1.07, top: -1.68, in: -2.2, h: .42 })), doorOf = b => YARD.big ? DOORS[b.h.id % DOORS.length] : RAMP, rampY = (z, Q) => z > Q.foot ? 0 : Math.min(Q.h || .56, (Q.foot - z) / (Q.foot - Q.top) * (Q.h || .56));
// Droga pracowników do domu: przez furtkę w lewym płocie
// DOM: DOOR to drzwi w układzie domu. Trasa do domu liczy się z położenia domu, więc po jego przestawieniu sama się zgadza.
const HOUSE = { x: -12.4, z: -11, a: .45 }, DOOR = { x: -1.4 }, atHouse = (x, z) => [HOUSE.x + x * Math.cos(HOUSE.a) + z * Math.sin(HOUSE.a), HOUSE.z - x * Math.sin(HOUSE.a) + z * Math.cos(HOUSE.a)];
const WAY = [[-2.3, 3], [-3.5, 3], [-7.6, -3.2], atHouse(DOOR.x, 4.5), atHouse(DOOR.x, 3), atHouse(DOOR.x, 1.55), atHouse(-.05, 1.55)];
const doorStep = (x, z) => { const a = x - HOUSE.x, b = z - HOUSE.z, u = a * Math.cos(HOUSE.a) - b * Math.sin(HOUSE.a), v = a * Math.sin(HOUSE.a) + b * Math.cos(HOUSE.a); return u > -2.2 && u < .8 && v > .8 ? .155 * (clamp((3.56 - v) / .14, 0, 1) + clamp((3.16 - v) / .14, 0, 1)) : 0; };
// Bez sterownika wentylatory stoją. Zimą ledwo się kręcą, w upał pełną parą.
const fanSpeed = st => st.clima ? 1.2 + clamp((tempOut(st) + CLIMATE.roof - 14) / 14, 0, 1) * 13 : 0;
const eqKey = eq => EQUIP.map(e => +!!eq[e.id]).join('');
const tourZ = t => { const k = t.deck ? clamp((.1 - t.u) / 1.1, 0, 1) : 0; return .1 + .64 * k * k * (3 - 2 * k); };   // przy podeście idziesz przejściem wzdłuż ściany
const PRINT_Z = 2.35, onRoad = st => st.trip && st.trip.k >= 0;
const girth = b => b.h.age === undefined ? .23 : .1 + Math.min(.1, b.h.age * .02);
function puff() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
class Farm {
  constructor(canvas, st) {
    this.st = st; this.canvas = canvas; setSolids(st.incLevel, st.robot);
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.06; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const s = this.s = new THREE.Scene(); s.fog = new THREE.Fog(0xdcecec, 26, 95);
    this.cam = new THREE.PerspectiveCamera(38, 1, .1, 320);
    this.eye = this.cam.position;   // skąd patrzymy: kamera albo głowa w goglach
    this.view = { az: .32, el: .64, zoom: 1, x: 0, z: .55 };
    this.hemi = new THREE.HemisphereLight(0xcfe8ff, 0x8fa860, 1.5); this.sun = new THREE.DirectionalLight(0xfff0d0, 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .02;
    Object.assign(this.sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 }); s.add(this.hemi, this.sun, this.sun.target);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
      vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b;varying float h;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(0.,.45,h)),1.);\n#include <colorspace_fragment>\n}' })); s.add(this.sky);
    this.sky.material = SKY; realLand.call(this);
    this.kinds = Object.fromEntries(['farm', 'white', 'black', 'cock', 'chick', 'teen'].map(k => [k, new Birds(s, k, 160)])); this.folk = Object.fromEntries(['man', 'woman', 'farmer', 'lady', 'pickup'].map(k => [k, new Birds(s, k, 10)])); this.birds = new Map();
    this.rooster = this.newBird({ id: 0 }, 0xa8481f);
    this.eggM = new THREE.InstancedMesh(eggGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55 }), 400); this.eggM.castShadow = true; this.eggM.frustumCulled = false; s.add(this.eggM);
    this.grains = []; this.grainM = new THREE.InstancedMesh(ball(.02, 5, 4), new THREE.MeshLambertMaterial({ color: 0xffc83d }), 400); this.grainM.frustumCulled = false; s.add(this.grainM);
    this.halls = []; this.rolling = [];  this.farC = new THREE.Color();
    this.people = new Map(); this.tmp = new THREE.Object3D(); this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new V3(0, 1, 0), 0); this.v = new V3();
    // dym, motyle, płatki i latarnia przy furtce
    this.chim = new V3(-12.4 + 1.3 * Math.cos(.45) - .4 * Math.sin(.45), 5.4, -11 - 1.3 * Math.sin(.45) - .4 * Math.cos(.45));
    this.smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ color: 0xdedcd6, map: puff(), transparent: true, opacity: .34, depthWrite: false }), 14); this.smoke.frustumCulled = false;
    const wc = document.createElement('canvas'); wc.width = wc.height = 64; { const x = wc.getContext('2d'), lobe = (c, k) => { x.fillStyle = c; for (const [a, b, r, s, t] of [[30, 20, 27, 15, -.45], [22, 46, 18, 13, .5]]) { x.beginPath(); x.ellipse(a, b, r * k, s * k, t, 0, 7); x.fill(); } }; lobe('#3a2a20', 1); lobe('#ffffff', .82); x.fillStyle = '#3a2a20'; for (const [a, b] of [[45, 13], [38, 24], [29, 49]]) { x.beginPath(); x.arc(a, b, 2.6, 0, 7); x.fill(); } }
    const wt = new THREE.CanvasTexture(wc); wt.colorSpace = THREE.SRGBColorSpace; const wingG = new THREE.PlaneGeometry(.075, .085); wingG.rotateX(-Math.PI / 2); wingG.translate(.0375, 0, 0); this.flies = new THREE.InstancedMesh(wingG, new THREE.MeshBasicMaterial({ map: wt, alphaTest: .5, side: THREE.DoubleSide }), 14); this.flies.frustumCulled = false;
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(780), 3)); this.flakes = new THREE.Points(fg, new THREE.PointsMaterial({ size: .07, transparent: true, opacity: .9 })); this.flakes.frustumCulled = false;
    const post = solid([[cyl(.035, .045, 1.75, 8), 0x3f3a36, M(0, .87, 0)], [box(.3, .035, .035), 0x3f3a36, M(-.12, 1.72, 0)], [cone(.11, .08, 8), 0x3f3a36, M(-.24, 1.69, 0)]]); post.position.set(2.45, 0, 4.4); this.lampM = new THREE.Mesh(ball(.065), new THREE.MeshBasicMaterial({ color: 0xcfc3a8 })); this.lampM.position.set(-.24, 1.6, 0); post.add(this.lampM); this.lamp = new THREE.PointLight(0xffc46a, 0, 9, 1.6); this.lamp.position.set(2.2, 1.6, 4.5);
    s.add(this.smoke, this.flies, this.flakes, post, this.lamp);
    { const n = 420, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = Math.pow(Math.random(), .8) * .95 + .05, r = Math.sqrt(1 - y * y), f = Math.random() * 6.283; a.set([Math.cos(f) * r * 150, y * 150, Math.sin(f) * r * 150], i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.7, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false })); this.stars.frustumCulled = false;
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(78), 3)); this.glowM = new THREE.Points(q, new THREE.PointsMaterial({ color: 0xe6ff8a, map: puff(), size: .09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.glowM.frustumCulled = false; s.add(this.stars, this.glowM); }
    this.resize();
  }
  land() {
    const s = this.s, S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), px = v => (v + 14) / 28 * S;
    // ziemia blisko: trawa, droga, wydeptane miejsca
    x.fillStyle = '#86b84a'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) { x.fillStyle = ['#7aad42', '#93c455', '#6fa23c', '#9fca5c'][i % 4] + '70'; x.beginPath(); x.ellipse(Math.random() * S, Math.random() * S, rnd(4, 22), rnd(3, 12), rnd(0, 3), 0, 7); x.fill(); }
    const dirt = (a, b, r, k = 1) => { for (let i = 0; i < 26; i++) { x.fillStyle = ['#c79a62', '#b98a54', '#d2a871'][i % 3] + '58'; x.beginPath(); x.ellipse(px(a) + rnd(-r, r) * 20 * k, px(b) + rnd(-r, r) * 20, rnd(.4, 1) * r * 24 * k, rnd(.4, 1) * r * 18, 0, 0, 7); x.fill(); } };
    dirt(COOP.x - .55, COOP.z + 2, .8); dirt(TROUGH.x, TROUGH.z, .75, 1.3); dirt(GATE.x, 4.2, .7); dirt(NEST.x + .3, NEST.z, .5);
    x.fillStyle = '#d6bd92'; x.fillRect(0, px(5), S, px(7.4) - px(5)); x.fillStyle = '#c4a878'; x.fillRect(0, px(5.45), S, 14); x.fillRect(0, px(6.6), S, 14);
    for (let i = 0; i < 500; i++) { x.fillStyle = i % 2 ? '#e6d2ac80' : '#a98c6080'; x.fillRect(Math.random() * S, px(5) + Math.random() * (px(7.4) - px(5)), 3, 2); }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const near = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), seasonal(new THREE.MeshLambertMaterial({ map: tx }))); near.rotation.x = -Math.PI / 2; near.receiveShadow = true; s.add(near);
    // szachownica pól wokół
    const f = [], cols = [0x8fbf4f, 0xe3c566, 0xc9d36a, 0x9dbb55, 0xd8b45a, 0x7fae48, 0xb99a62], pl = new THREE.PlaneGeometry(1, 1);
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 4; j++) if (Math.abs(i) > 0 || Math.abs(j) > 0) {
      const w = i ? 13 : 28, X = i ? Math.sign(i) * (14.4 + (Math.abs(i) - .5) * 13.6) : 0, Z = j ? Math.sign(j) * (14.4 + (Math.abs(j) - .5) * 13.6) : 0, d = j ? 13 : 28;
      f.push([pl, cols[Math.abs(i * 5 + j * 3 + i * j) % 7], M(X, -.02, Z, -Math.PI / 2, 0, 0, w, d, 1)]);
      if ((i + j) % 2) for (let k = 0; k < 9; k++) f.push([pl, shade(cols[Math.abs(i * 5 + j * 3 + i * j) % 7], .9), M(X + (k - 4) * w / 9.5, -.01, Z, -Math.PI / 2, 0, 0, w / 22, d, 1)]);
    }
    f.push([pl, 0xcdb68a, M(0, -.05, 0, -Math.PI / 2, 0, 0, 400, 400, 1)], [pl, 0xd6bd92, M(0, .004, 6.2, -Math.PI / 2, 0, 0, 200, 2.4, 1)]);
    const far = solid(f, false); far.receiveShadow = false; s.add(far);
    const hills = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28; hills.push([ball(1, 18, 8), i % 2 ? 0x8fb06a : 0x7ea264, M(Math.cos(a) * 105, -4, Math.sin(a) * 105, 0, a, 0, rnd(20, 34), rnd(9, 17), 26)]); } s.add(solid(hills, false));
    for (const [X, Z, k, a] of [[-6.8, -4.5, 1.5, 0], [6.4, -6.5, 1.7, 1], [-9, 3, 1.4, 1], [8.8, .5, 1.5, 0], [-4, -11, 1.8, 1], [3, -12, 1.5, 0], [-12, -9, 1.9, 0], [12, -11, 1.8, 1], [-8, 11, 1.5, 0], [9, 11, 1.6, 1]]) { const t = makeTree(k, a ? 0x4f8f3c : 0x3f7f3a, a ? 0x79b34d : 0x68a548); t.position.set(X, 0, Z); t.rotation.y = X; s.add(t); (this.trees ??= []).push(t); }
    const far2 = []; for (let i = 0; i < 46; i++) { const a = Math.random() * 6.28, d = rnd(28, 80), fx = Math.cos(a) * d, fz = Math.sin(a) * d; if (fx > -25 && fx < 17 && fz < 0 && fz > -46 || fz < -6 && fz > -46 && fx > -66 && fx < 55 || Math.abs(fz) < 9 && fx > 0 && fx < 20) continue; far2.push([new THREE.IcosahedronGeometry(1, 1), i % 2 ? 0x55903f : 0x6ba34a, M(Math.cos(a) * d, 1.7, Math.sin(a) * d, 0, 0, 0, rnd(1, 1.7), rnd(1.3, 2.1), 1.3)], [cyl(.2, .25, 1), 0x7a4e30, M(Math.cos(a) * d, .4, Math.sin(a) * d)]); } s.add(solid(far2, false));
    const h = makeHouse(); h.position.set(-8.5, 0, -10); h.rotation.y = .45; s.add(h);
    const Y = YARD; s.add(makeFence(-Y.x, Y.z0, -Y.x, Y.z1), makeFence(-Y.x, Y.z1, GATE.x - .65, Y.z1));
    const stall = makeStall(); stall.position.set(GATE.x, 0, Y.z1); s.add(stall);
    const tr = makeTrough(); tr.position.set(TROUGH.x, 0, TROUGH.z); tr.rotation.y = .5; tr.scale.y = .72; s.add(tr);
    this.food = new THREE.Mesh(box(1.04, .08, .24), new THREE.MeshLambertMaterial({ color: 0xe2b04a })); this.food.position.set(TROUGH.x, .14, TROUGH.z); this.food.rotation.y = .5; s.add(this.food);
    s.add(solid([[cyl(.26, .3, .62, 12), 0xd8b98a, M(-2.35, .31, -.35)], [ball(.24), 0xd8b98a, M(-2.35, .62, -.35, 0, 0, 0, 1, .45, 1)], [cyl(.2, .2, .03, 12), 0xe2b04a, M(-2.35, .72, -.35)], [cyl(.22, .17, .3, 14), 0x8fa3ad, M(-2.2, .15, .1)]]));
    // źdźbła i kwiaty
    const free = (X, Z) => !(Math.abs(X - COOP.x) < 1.4 && Math.abs(Z - COOP.z) < 1) && !(Z > 4.8 && Z < 7.6) && Math.hypot(X - TROUGH.x, Z - TROUGH.z) > .8 && Math.hypot(X - COOP.x + .55, Z - COOP.z - 1.9) > .9;
    const blade = merge([-.5, 0, .5].map(a => [cone(.013, .13, 3), 0xffffff, M(a * .045, .06, a * .02, 0, 0, -a * .7)])), scatter = (geo, n, colors, size) => {
      const m = new THREE.InstancedMesh(geo, MAT, n), o = new THREE.Object3D(), q = new THREE.Color(); let i = 0;
      while (i < n) { const X = rnd(-9, 9), Z = rnd(-8, 9.5); if (!free(X, Z)) continue; o.position.set(X, 0, Z); o.rotation.y = rnd(0, 6); o.scale.setScalar(rnd(...size)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i++, q.set(colors[Math.random() * colors.length | 0])); } m.receiveShadow = true; s.add(m); };
    scatter(blade, 2600, [0x6aa038, 0x82b846, 0x9acb58, 0x5d9434], [.7, 1.5]);
    scatter(merge([...[0, 1, 2, 3, 4].map(i => [ball(1, 5, 4), 0xffffff, M(Math.cos(i * 1.257) * .026, .1, Math.sin(i * 1.257) * .026, 0, 0, 0, .02, .008, .02)]), [ball(.014, 6, 4), 0xffc21f, M(0, .106, 0)], [cyl(.004, .004, .1, 3), 0x5d9434, M(0, .05, 0)]]), 130, [0xffffff, 0xffffff, 0xffe36b, 0xffc4d6], [1, 1.6]);
    this.clouds = new THREE.Group(); const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }); for (let i = 0; i < 9; i++) { const g = new THREE.Mesh(merge([[ball(3), 0xffffff, M(0, 0, 0, 0, 0, 0, 1.5, .6, 1)], [ball(2.4), 0xffffff, M(3, .5, 0, 0, 0, 0, 1.2, .8, 1)], [ball(2.2), 0xffffff, M(-3, .2, 0, 0, 0, 0, 1.2, .6, 1)]]), cm); const a = i / 9 * 6.28 + .4; g.position.set(Math.cos(a) * 95, rnd(26, 44), Math.sin(a) * 95); g.lookAt(0, 30, 0); this.clouds.add(g); } s.add(this.clouds);
  }
  look(h) {   // rasa → model, odcień piór, zielone nogi
    if (h.b === 'n') return { k: 'farm', c: [1.12, .92, .8] }; if (h.b === 'z') return { k: 'farm', c: [.66, .6, .5], leg: 1 }; if (h.b === 'm') return { k: 'black', c: [.5, .42, .36] };
    const L = [['white', [1, 1, 1]], ['farm', [1, .95, .9]], ['white', [.13, .1, .085]], ['white', [.62, .42, .24]], ['white', [.92, .8, .62]], ['farm', [.55, .45, .4]]][h.tint % 6]; return { k: L[0], c: L[1] };
  }
  // Pracownicy chodzą do swoich zajęć
  pack(dt, egg) {   // kartoniki jadą, dopóki z taśmy spadają jajka
    const m = this.packM; if (!m) return; const on = (this.packT = Math.max(0, (this.packT || 0) - dt)) > 0 && this.st.dark === undefined; if (on || this.packA === undefined) this.packA = ((this.packA || 0) + (on ? dt * .045 : 0)) % 1;
    if (m.S) { if (!((this.mixT = (this.mixT || 0) - dt) > 0)) { this.mixT = 3; this.mixS = sizeMix(this.st); } if (on) gradeStep(m, dt, true, ecoShare(this.st), this.mixS); gradeDraw(m, egg); return; }
    m.boxes.forEach((s, i) => {   // każdy kartonik ma jajka jednego rodzaju
      const u = (this.packA + i / 4) % 1, x = -.62 + u * 1.42; if (s.eco === undefined || u < (s.u ?? 0)) { this.mix = (this.mix ?? .5) + ecoShare(this.st); s.eco = this.mix >= 1; if (s.eco) this.mix--; } s.u = u;
      const on = (s.eco ? 2 : 0) + (u < .73 ? 0 : 1); s.forEach((q, k) => { q.visible = k === on; q.position.set(x, PACK.y - .008, 0); });
    });
  }
  storeX() { return (this.st.packer && this.st.belt ? this.st.grader ? 8 : 5.55 : this.st.belt ? 3.75 : 3) + STORE.w[this.st.crates] / 2; }   // środek magazynu
  paintCode(c) {   // osobny napis dla zwykłych jajek i dla eko (kod zaczyna się od zera)
    this.codeM ??= [0xf0c79c, 0xa8623a].map(col => { const C = document.createElement('canvas'); C.width = 512; C.height = 256; const t = new THREE.CanvasTexture(C); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.InstancedMesh(eggGeo, new THREE.MeshStandardMaterial({ map: t, color: col, roughness: .55 }), 80); m.castShadow = true; m.frustumCulled = false; this.s.add(m); return m; });
    this.codeM.forEach((m, e) => { const t = m.material.map, x = t.image.getContext('2d'), k = e ? '0' + c.slice(1) : c; x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 256); x.fillStyle = e ? '#4a0f0c' : '#b3201c'; x.font = '700 50px monospace'; x.textAlign = 'center'; x.save(); x.translate(384, 128); x.fillText(k.slice(0, 4), 0, 0); x.font = '700 34px monospace'; x.fillText(k.slice(5), 0, 40); x.restore(); t.needsUpdate = true; });
  }
  // Robot zbieracz: jedzie do jajka, sięga ramieniem, a bez pracy wraca na stację
  robot(dt) {
    const m = this.botM, st = this.st; if (!m) return; const p = this.bot ??= { x: ROBOT.x, z: ROBOT.z - .02, yaw: Math.PI, n: 0, arm: 0, home: true }, j = st.bot, front = ROBOT.z - .55, D = Math.hypot; let v = 0, tx, tz;
    if (p.home) { if (j) { tx = ROBOT.x; tz = front; v = .4; if (p.z <= front + .03) p.home = false; } else { p.n = 0; if (p.z < ROBOT.z - .02) { p.z = Math.min(ROBOT.z - .02, p.z + dt * .25); for (const w of m.wheels) w.rotation.x -= dt * .25 / .078; } p.yaw += Math.atan2(Math.sin(Math.PI - p.yaw), Math.cos(Math.PI - p.yaw)) * Math.min(1, dt * 5); } }
    else { [tx, tz] = j ? [j.x, j.z] : [ROBOT.x, front]; const d = D(tx - p.x, tz - p.z); if (d > (j ? .4 : .06)) { v = ROBOT.speed; } else if (!j) p.home = true; }
    const reach = !p.home && j && !v ? 1 : 0; p.arm += (reach - p.arm) * Math.min(1, dt * 4); if (p.had && !j && p.had.n !== st.stats.collected) p.n = Math.min(9, p.n + 1); p.had = j && { n: st.stats.collected };
    if (tx !== undefined) {
      if (v && !p.home) [tx, tz] = route(p.x, p.z, tx, tz, .24); const want = Math.atan2(tx - p.x, tz - p.z), da = Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)); p.yaw += da * Math.min(1, dt * 5); if (Math.abs(da) > .7) v *= .15;
      if (v && dt) for (const b of this.birds.values()) { const dx = b.x - p.x, dz = b.z - p.z, d = D(dx, dz), f = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw); if (d < .5 && f > .05) { v *= d < .4 ? .12 : .5; if (!b.eat && b.s !== 'walk' && b.s !== 'grain') { b.s = 'walk'; b.wait = 5; [b.tx, b.tz] = this.freeSpot(); } } }   // kury mają pierwszeństwo
      p.x += Math.sin(p.yaw) * v * dt; p.z += Math.cos(p.yaw) * v * dt; if (!p.home) { pushOut(p, .22); } for (const w of m.wheels) w.rotation.x += v * dt / .078;
    }
    m.position.set(p.x, 0, p.z); m.rotation.y = p.yaw; m.arm.rotation.x = p.arm * .95 + (p.home ? -.25 : 0);
  }
  staff(dt) {
    if (this.gate) { let near = false; for (const p of this.crew?.values() || []) if (!p.gone && p.way !== undefined && Math.hypot(p.x + 2.8, p.z - 3) < 1.3) near = true;   // tylko gdy ktoś naprawdę przechodzi
      const to = near ? 1.45 : 0; this.gate.rotation.y += (to - this.gate.rotation.y) * Math.min(1, dt * 5); }
    if (this.house) { const [X, Z] = atHouse(DOOR.x, 2.4); let near = false; for (const p of this.crew?.values() || []) if (!p.gone && p.way !== undefined && Math.hypot(p.x - X, p.z - Z) < 1.9) near = true; const d = this.house.door; d.rotation.y += clamp((near ? 1.5 : 0) - d.rotation.y, -dt * 2.2, dt * 2.8); }   // drzwi otwierają się do środka
    const P = { nest: this.st.belt ? [1.6, -.8] : [NEST.x + .55, NEST.z + .75], trough: [TROUGH.x + .2, TROUGH.z + .75], sack: [-1.7, -.35], guest: [GATE.x - .1, 3.5], inc: [HATCHERY.x - .55, HATCHERY.z + .85], cock: [.2, 3.4], ride: this.st.ride > 1 ? [this.parkX() - .9, 3.75] : [this.parkX() + .3, 4.6], load: [this.storeX(), 5.32] }, home = { jadzia: [.2, 3.3], mirek: [-1.35, 2.2], zosia: [1.35, 1.5], rysiek: [-2.4, 4.65], bartek: [-7.1, -7.6] };
    this.crew ??= new Map();
    for (const w of STAFF) {
      let p = this.crew.get(w.id); if (!this.st.staff.includes(w.id)) { this.crew.delete(w.id); continue; }
      if (!p) { p = { x: home[w.id][0], z: home[w.id][1], yaw: 0, rest: 0 }; this.crew.set(w.id, p); }
      const night = this.st.dark !== undefined || this.st.t > .985;   // po pracy do domu, rano z powrotem
      if (night && p.way === undefined && dt) { p.lag = (p.lag ?? STAFF.indexOf(w) * 1.7) - dt; if (p.lag > 0) { if (!(w.id === 'rysiek' && onRoad(this.st))) this.actor(p, w.k, 'Idle', dt, 1.4, w.c, stepY(this.linkM?.steps, p.x, p.z)); continue; } } else if (!night) p.lag = undefined;
      if (p.gone && !night && dt && (p.late = (p.late ?? STAFF.indexOf(w) * 1.7) - dt) > 0) continue; if (!p.gone) p.late = undefined;
      if (night || p.way !== undefined) {
        const W = w.id === 'rysiek' ? [[-3.3, 4], ...WAY.slice(1)] : w.id === 'bartek' ? WAY.slice(3) : WAY; if (p.gone) { if (night || !dt) continue; p.gone = false; p.way = W.length - 1; }
        const i = night ? p.way = Math.max(p.way ?? 0, 0) : (p.way ??= 0), g = night ? W[Math.min(i, W.length - 1)] : i > 0 ? W[i - 1] : home[w.id], v = i > (w.id === 'bartek' ? 0 : 3) ? 1.35 : 2.1, [X, Z] = w.id === 'bartek' ? i > 0 ? g : this.keeper(p, g) : w.id === 'rysiek' && i < 2 ? this.rick(p, g) : i > 1 ? g : route(p.x, p.z, g[0], g[1], .2), ex = X - p.x, ez = Z - p.z, e = Math.hypot(ex, ez) || 1, m = Math.min(e, v * dt); p.x += ex / e * m; p.z += ez / e * m; this.turn(p, Math.atan2(ex, ez), dt);
        if (Math.hypot(g[0] - p.x, g[1] - p.z) < .12) { if (night) { if (++p.way >= W.length) { p.gone = true; continue; } } else if (--p.way < 0) { p.way = undefined; p.goal = null; } }
        if (!(w.id === 'rysiek' && onRoad(this.st))) this.actor(p, w.k, 'Walk', dt, v / 1.36, w.c, stepY(this.linkM?.steps, p.x, p.z) + doorStep(p.x, p.z)); continue;
      }
      if (w.id === 'rysiek' && onRoad(this.st)) { [p.x, p.z] = P.ride; p.goal = null; p.rest = 0; if (this.carryM) this.carryM.visible = false; continue; }   // siedzi w aucie
      const j = this.st.jobs[w.id]; if (j) { p.goal = j.t === 'hall' ? (c => [c.x + 2.6, c.z + 2.05])(HALL_AT(j.i)) : P[j.t] || (q => [q.x, q.z])(pushOut({ x: j.x + .3, z: j.z + .3 }, .22)); p.rest = 0; } else if ((p.rest += dt) > 3) p.goal = home[w.id];
      const g = p.goal || home[w.id], dx = g[0] - p.x, dz = g[1] - p.z, d = Math.hypot(dx, dz), v = j ? 2.2 : 1.45, walk = d > .06; if (dt) { p.slow = j && walk ? (p.slow || 0) + dt : 0; p.at = !!j && (d < .5 || p.slow > (j.t === 'hall' ? 60 : 12)); }   // gdy ktoś zastawi drogę, po chwili pracuje i tak
      if (walk) { const [X, Z] = w.id === 'bartek' ? this.keeper(p, g) : w.id === 'rysiek' ? this.rick(p, g) : route(p.x, p.z, g[0], g[1], .2), ex = X - p.x, ez = Z - p.z, e = Math.hypot(ex, ez) || 1, m = Math.min(e, (w.id === 'rysiek' && j ? 2.7 : v) * dt); p.x += ex / e * m; p.z += ez / e * m; this.turn(p, Math.atan2(ex, ez), dt); }
      for (const [id, o] of this.crew) if (id !== w.id && dt) { const ax = p.x - o.x, az = p.z - o.z, ad = Math.hypot(ax, az); if (ad < .55) { const q = Math.min(1, dt * 3) * (.55 - ad), nx = ad > .01 ? ax / ad : 1; p.x += nx * q; p.z += (ad > .01 ? az / ad : 0) * q; } }
      if (w.id === 'rysiek') { const c = this.carryM ??= (() => { const c = solid(eggBox(0, 0, 0, .8)); this.s.add(c); return c; })(); c.visible = !!this.st.loaded && !onRoad(this.st); if (c.visible) { c.position.set(p.x + Math.sin(p.yaw) * .36, 1.02, p.z + Math.cos(p.yaw) * .36); c.rotation.y = p.yaw; } }
      const busy = !walk && j ? j.t === 'guest' || j.t === 'cock' ? 'Talk' : 'Work' : null; if (busy && dt) p.hold = .9; else p.hold = Math.max(0, (p.hold || 0) - dt);
      if (!(w.id === 'rysiek' && onRoad(this.st))) this.actor(p, w.k, walk ? 'Walk' : busy || (p.hold > 0 && p.clip === 'Work' ? 'Work' : 'Idle'), dt, walk ? v / 1.36 : 1.4, w.c, stepY(this.linkM?.steps, p.x, p.z));
    }
  }
  parkX() { return [0, -5, -6.3, -6.5, -7.4][this.st.ride] || -5; }   // auta stoją na lewo od furtki, żeby nikt przez nie nie przechodził
  turn(p, to, dt) { const a = to - p.yaw; p.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 8); }
  // Człowiek albo pojazd: jedno wywołanie na klatkę
  actor(p, k, clip, dt, rate, c, y = 0) {
    animate(p, clip, dt, rate, BIRD.kinds[k].clips); const px = this.perMeter * 1.8 / this.eye.distanceTo(this.v.set(p.x, 1, p.z));
    this.folk[k].put({ x: p.x, y, z: p.z, yaw: p.yaw, f1: p.f1, f2: p.f2, mix: p.mix }, 1, c || [1, 1, 1], !!c, px > 150 && !this.low ? 0 : px > 50 ? 1 : 2);
  }
  // Stawia kurnik i inkubator w aktualnej wielkości
  // Płot, trawa i drzewa na dokupionym wybiegu
  yard() {
    const L = this.st.yard; if (this.yardL === L) return; this.yardL = L; YARD.r = YARDS[L].r; YARD.big = isMain(this.st); YARD.z0 = YARD.big ? MAIN.back : -4; const Y = YARD, s = this.s, r = Y.r; if (this.yardM) s.remove(this.yardM);
    const g = this.yardM = new THREE.Group(); g.add(...(Y.big ? [makeFence(MAIN.edge, Y.z0, r, Y.z0), makeFence(MAIN.edge, -1.3, MAIN.edge, -5.55), makeFence(MAIN.edge, -7.2, MAIN.edge, Y.z0), makeFence(MAIN.x + 6.05, -1.3, MAIN.edge, -1.3), makeFence(-Y.x, -1.75, MAIN.x - 6.05, -1.75)] : [makeFence(-Y.x, Y.z0, r, Y.z0)]), ...(Y.big ? [makeFence(r, Y.z0, r, -7.2), makeFence(r, -5.55, r, Y.z1)] : [makeFence(r, Y.z0, r, Y.z1)]), makeFence(GATE.x + .65, Y.z1, r, Y.z1));
    this.farmGates = Y.big ? [MAIN.edge, r].map(x => { const m = new THREE.Group(); m.add(makeFence(0, 0, 0, 1.62)); m.position.set(x, 0, -7.18); g.add(m); return m; }) : [];   // bramy dla rolnika
    GU.uYardR.value = r; if (0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(r - 2.8, Y.z1 - Y.z0), seasonal(new THREE.MeshLambertMaterial({ color: 0x84b748 }))); m.rotation.x = -Math.PI / 2; m.position.set((r + 2.8) / 2, .008, (Y.z0 + Y.z1) / 2); m.receiveShadow = true; g.add(m); }
    for (const [x, z, k] of treesOn()) if (x < r - 1) { const t = makeTree(k, 0x4f8f3c, 0x86bb52); t.position.set(x, 0, z); g.add(t); }
    if (Y.big && this.daisies) { const m = new THREE.Matrix4(), d = this.daisies; for (let i = 0; i < d.count; i++) { d.getMatrixAt(i, m); const [x, z] = [m.elements[12], m.elements[14]]; if (x > -2.4 && x < MAIN.edge && z < -.9) d.setMatrixAt(i, m.makeScale(0, 0, 0)); } d.instanceMatrix.needsUpdate = true; }   // pod halą nic nie rośnie
    // wydeptana ziemia, widoczna, gdy kurom jest ciasno
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const q = c.getContext('2d'); for (let i = 0; i < 240; i++) { q.fillStyle = ['#b98a5455', '#a87a4855', '#c79a6255'][i % 3]; q.beginPath(); q.ellipse(Math.random() * 512, Math.random() * 256, rnd(12, 46), rnd(8, 30), 0, 0, 7); q.fill(); }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; this.mud = new THREE.Mesh(new THREE.PlaneGeometry(r + Y.x - .1, Y.z1 - Y.z0 - .1), new THREE.MeshLambertMaterial({ map: tx, transparent: true, depthWrite: false })); this.mud.rotation.x = -Math.PI / 2; this.mud.position.set((r - Y.x) / 2, .014, (Y.z0 + Y.z1) / 2); 
    s.add(g); this.wide = -1;
  }
  build() {
    this.yard(); const st = this.st; if (isMain(st) && this.coopM?.flaps) { const k = eqKey(eqOf(st, -1)); if (this.coopM.eqK !== k) { this.coopM.eqK = k; if (this.coopM.eqM) this.coopM.remove(this.coopM.eqM); this.coopM.add(this.coopM.eqM = makeEquip(eqOf(st, -1))); } } this.mud.material.opacity = clamp((RUN.perHen - perHen(st)) / 2.2, 0, 1); GU.uMud.value = this.mud.material.opacity; GU.uLane.value = st.halls.length ? 1 : 0; GU.uWide.value.set(st.halls.slice(3).some(h => h.eco) ? -65 : -26, isMain(st) || st.halls.slice(0, 3).some(h => h.eco) ? 54 : 22);
    const swap = (key, level, make, x, z) => { if (this[key + 'L'] === level) return; this[key + 'L'] = level; if (this[key]) { this.s.remove(this[key]); this[key].traverse(m => m.geometry?.dispose()); } this[key] = make && make(level); if (this[key]) { this[key].position.set(x, 0, z); this.s.add(this[key]); } };
    YEAR.dry.value[0].set(MAIN.x, MAIN.z - .7, isMain(st) ? 5.92 : -1, 1.83);
    const main = isMain(st); swap('coopM', st.coop, main ? () => makeMain('C') : makeCoop, main ? MAIN.x : COOP_SIZE[st.coop].x, main ? MAIN.z : COOP.z); NEST.x = main ? 3.2 : COOP_SIZE[st.coop].x + COOP_SIZE[st.coop].w / 2 + .4; { const k = st.coop + '|' + YARD.r; if (this.sown !== k) { this.sown = k; sowGrass(this); GU.uSpots.value[3].x = NEST.x + .2; } }
    setSolids(st.incLevel, st.robot); swap('nestM', st.belt && !main ? st.coop + 1 : 0, st.belt && !main ? () => makeRollNest(st.coop) : null, main ? 0 : COOP_SIZE[st.coop].x, COOP.z);
    swap('dockM', st.robot, st.robot ? makeDock : null, ROBOT.x, ROBOT.z); swap('botM', st.robot, st.robot ? makeRobot : null, ROBOT.x, ROBOT.z - .02); if (!st.robot) this.bot = null;
    { const c = codeOf(st), k = st.belt && st.printer && c; swap('printM', k, k ? () => makePrinter(c) : null, 3.2, PRINT_Z); if (this.printM) this.printM.position.y = .77; if (this.codeK !== c) { this.codeK = c; this.paintCode(c); } }
    swap('incM', st.incLevel, st.incLevel ? makeIncubator : null, HATCHERY.x - (st.incLevel > 1 ? .1 : 0), HATCHERY.z); if (this.incM) this.incM.rotation.y = -.35;
    const bk = st.brand.name + '|' + st.brand.color; swap('rideM', st.ride > 3 ? '4' + bk : st.ride, () => makeRide(st.ride, st.brand), -1.6, 5.3); swap('sortM', st.sorter && bk, st.sorter ? () => makeSorter(st.brand) : null, SORTER_AT.x, SORTER_AT.z); this.park = st.ride > 3 ? -5.2 : -1.6;
    const key = st.belt ? st.coop + 1 : 0; if (this.beltK !== key) { this.beltK = key; if (this.belt) { this.s.remove(this.belt); this.belt.geometry.dispose(); } this.belt = null; if (key) { this.belt = main ? makeBelt([[3.2, .8, -5.25], [3.2, .8, -1.8], [3.2, .77, 3.3], [3.2, .76, 4.36]]) : (() => { const x = NEST.x + .46, c = COOP.z; return makeBelt([[x, .47, c - .5], [x, .47, c + .8], [x + .12, .5, c + 1.02], [3.05, .7, c + 1.5], [3.2, .77, c + 1.8], [3.2, .77, 3.3], [3.2, .76, 4.36]]); })(); this.s.add(this.belt); } }
    { const eco = ecoShare(st) > 0, k = st.belt && st.packer && (st.grader ? 9 : 1 + eco), G = k === 9; swap('packM', k, G ? makeGrader : k ? () => makePacker(eco) : null, G ? GRADE.x : PACK.x, PACK.z); if (G && !this.packM.warm) { this.packM.warm = 1; for (let i = 0; i < 700; i++) gradeStep(this.packM, .1, true, ecoShare(st), sizeMix(st)); } }
    swap('storeM', st.crates, st.crates ? makeStore : null, 0, STORE.z); swap('trayM', st.belt && !st.packer, st.belt && !st.packer ? () => solid([[box(.62, .04, .46), 0xb08555, M(0, .5, 0)], ...[-.26, .26].flatMap(x => [-.18, .18].map(z => [box(.05, .5, .05), 0x6d4c30, M(x, .25, z)])), ...eggBox(0, .62, 0)]) : null, 3.2, 4.66);
    if (this.storeM) { const n = Math.ceil(clamp(stock(st) / CRATES[st.crates].cap, 0, 1) * storeCols(st.crates) * 3); const ne = st.ecoB && stock(st) ? Math.max(1, Math.round(n * st.ecoB / stock(st))) : 0; swap('goodsM', n ? [st.crates, n, ne, !!st.packer].join() : 0, n ? () => makeGoods(st.crates, n, st.packer, ne) : null, 0, STORE.z); this.storeM.position.x = this.storeX() - STORE.w[st.crates] / 2; if (this.goodsM) this.goodsM.position.x = this.storeM.position.x; } else swap('goodsM', 0, null, 0, 0);
    const how = st.link ? 'L' : st.belt && st.halls.length ? 'F' : ''; if (this.linkedK !== how) { this.linkedK = how; while (this.halls.length) this.s.remove(this.halls.pop()); } { const k = how && how + st.halls.length + '|' + st.coop; swap('linkM', k, k ? () => how === 'L' ? makeLink(st.halls.length) : makeFeed(st.halls.length, this.belt, main) : null, 0, 0); if (this.linkM && !this.linkM.ways) this.linkM.ways = st.halls.map((_, i) => this.linkM.way(i)); }
    while (this.halls.length > st.halls.length) this.s.remove(this.halls.pop());
    while (this.halls.length < st.halls.length) { const h = makeHall(this.halls.length, how === 'F' ? this.halls.length < 3 && 'F' : st.link); this.halls.push(h); this.s.add(h); }
    { const set = (m, i, zb) => { if (!m) return; const on = !!(eqOf(st, i).perch && eqOf(st, i).manure); if (on === !!m.dung) return; if (m.dung) { m.remove(m.dung); m.dung = null; } else m.add(m.dung = makeDungOut(zb)); }; if (main) set(this.coopM, -1, -2.6); this.halls.forEach((m, i) => set(m, i, -3.2)); }
    if (0) { this.lane = solid([[box(2, .03, 42), 0xd6bd92, M(-5.6, .015, -16)], [box(.16, .035, 42), 0xc4a878, M(-6.1, .017, -16)], [box(.16, .035, 42), 0xc4a878, M(-5.1, .017, -16)]], false); this.s.add(this.lane); }
    if (this.lane) this.lane.visible = st.halls.length > 0; for (const t of this.trees) t.visible = !(st.halls.length && t.position.x > -7.5 && t.position.x < 13 && t.position.z < -6) && !(st.sorter && t.position.x > -17 && t.position.x < -5 && t.position.z > -6 && t.position.z < 5) && !(st.yard && t.position.x > 4 && t.position.x < 17 && t.position.z > -6 && t.position.z < 5) && !(main && t.position.x > -4.5 && t.position.x < 49 && t.position.z > -9.5 && t.position.z < 5) && !(st.halls.length && t.position.x < -5 && t.position.x > -7.5);
    for (let i = 0; i < 6; i++) { this.past ??= []; const on = !!st.halls[i]?.eco; if (on && !this.past[i]) { const c = HALL_AT(i), m = makePasture(i); m.position.set(c.x, 0, c.z); this.past[i] = m; this.s.add(m); } else if (!on && this.past[i]) { this.s.remove(this.past[i]); this.past[i] = null; } }
  }
  newBird(h, tint) { const b = { h, tint, y: 0, yaw: rnd(0, 6), walk: rnd(0, 6), peck: 0, sit: 0, moving: false, s: 'idle', wait: rnd(.2, 2), hop: 0 }; [b.x, b.z] = this.freeSpot(); this.birds.set(h.id, b); return b; }
  freeSpot() { for (;;) { const x = rnd(-YARD.x + .35, Math.min(YARD.r, 17.5) - .35), z = rnd(YARD.z0 + .4, YARD.z1 - .45); if (onGrass(x, z) && (z > front() + .15 || x > coopEdge()) && !SOLIDS.some(o => hits(o, x, z, .27))) return [x, z]; } }
  spot(h) { const b = this.birds.get(h.id); if (b && !(this.st.belt && !this.st.robot && b.x > 2.45)) return { x: b.x, z: b.z }; const [x, z] = this.freeSpot(); return { x: this.st.belt && !this.st.robot && x > 2.45 ? rnd(-1, 1.2) : x, z: this.st.belt && !this.st.robot && x > 2.45 ? rnd(1.6, 3) : z }; }   // przy taśmie bez robota jajka z trawy leżą po stronie stolika, żeby nikt nie przechodził przez taśmę
  // Miejsce przy korycie jest wolne, gdy nikt tam nie stoi ani nie idzie
  freeSeat(b) { for (const o of this.birds.values()) if (o !== b) { const go = o.eat && o.s === 'walk', x = go ? o.tx : o.x, z = go ? o.tz : o.z; if ((go || !o.moving) && Math.hypot(b.tx - x, b.tz - z) < .32) return false; } return true; }
  // Wieczorem gęsiego po trapie do kurnika, rano tak samo z powrotem
  // Ile miejsca zajmuje ptak: przy korycie ścieśnia się, a po odejściu prostuje dopiero wtedy, gdy ma gdzie
  room(b, dt, tight) {
    const full = girth(b); if (tight < full) return b.R = tight; let R = Math.min(full, (b.R ?? full) + dt * .4);
    for (let k = 0; k < 9 && R > .03; k++) { if (!SOLIDS.some(o => hits(o, b.x, b.z, R - .001))) break; const q = pushOut({ x: b.x, z: b.z }, R), d = Math.hypot(q.x - b.x, q.z - b.z); if (d && d < .05) break; R *= .8; } return b.R = R;
  }
  settle(b, R, X, Z, dt) {   // nigdy nie przeskakuje: w jednej klatce przesunie się najwyżej o krok biegu
    if (SOLIDS.some(o => hits(o, b.x, b.z, 0)) && !SOLIDS.some(o => hits(o, X, Z, 0))) { b.x = X; b.z = Z; }   // przepchnięta w przeszkodę zostaje tam, gdzie stała
    for (let k = 0; k < 6; k++) { const q = pushOut({ x: b.x, z: b.z }, R); if (k === 5 || Math.hypot(q.x - b.x, q.z - b.z) < .1) { b.x = q.x; b.z = q.z; break; } b.R = R *= .75; }   // za ciasno: ścieśnia się, zamiast iść przez przeszkodę
    keepIn(b); const dx = b.x - X, dz = b.z - Z, d = Math.hypot(dx, dz), m = 1.7 * dt; if (d > m) { b.x = X + dx / d * m; b.z = Z + dz / d * m; }
  }
  roost(b, dt) {
    const X0 = b.x, Z0 = b.z, R = b.bed ? 0 : this.room(b, dt, 9), st = this.st, fast = st.live ? 1 : 1.9, v = (b.h.age === undefined ? .8 : .62) * fast, Q = doorOf(b); b.peck = 0; b.flap = 0; b.jt = 0; b.hop = 0;
    if (st.dark === undefined && st.t < .8) {   // pobudka
      if (b.bed === 'in') { b.wake -= dt; if (b.wake > 0) return; for (const o of this.birds.values()) if (o !== b && o.bed === 'out' && doorOf(o) === Q && o.z < Q.top + .25) return; b.bed = 'out'; b.x = Q.x; b.z = Q.in; b.yaw = 0; }
      if (b.bed === 'out') { b.z += v * dt; b.yaw = 0; b.moving = true; b.y = rampY(b.z, Q); if (b.z > Q.z0) { b.bed = null; b.y = 0; b.s = 'walk'; b.eat = false; b.wait = 16; [b.tx, b.tz] = this.freeSpot(); } } else b.bed = null; return;
    }
    if (b.bed === 'in') { b.stray = 0; b.wake = rnd(0, st.live ? 25 : 3); return; }
    if (b.bed === 'up' || b.bed === 'out') { b.bed = 'up'; b.x += (Q.x - b.x) * Math.min(1, dt * 6); b.z -= v * dt; b.yaw = Math.PI; b.moving = true; b.y = rampY(b.z, Q); if (b.z < Q.in) { b.bed = 'in'; b.y = 0; b.moving = false; } return; }
    const d = Math.hypot(b.x - Q.x, b.z - Q.z0); if (d < .3) { let free = true; for (const o of this.birds.values()) if (o.bed === 'up' && doorOf(o) === Q && o.z > Q.z0 - .42) free = false; b.moving = false; if (free) b.bed = 'up'; return; }
    let [tx, tz] = b.stray > 45 ? [Q.x, Q.z0] : route(b.x, b.z, Q.x, Q.z0, R), da = Math.atan2(tx - b.x, tz - b.z) - b.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); b.yaw += da * Math.min(1, dt * 7); const s = v * (Math.abs(da) > 1.2 ? .3 : 1); let near = false;
    if (d < 1.6) for (const o of this.birds.values()) if (o !== b && !o.bed && doorOf(o) === Q && Math.hypot(o.x - Q.x, o.z - Q.z0) < d - .02 && Math.hypot(o.x - b.x, o.z - b.z) < .33) near = true;   // czeka na swoją kolej
    b.moving = !near; if (!near) { b.x += Math.sin(b.yaw) * s * dt; b.z += Math.cos(b.yaw) * s * dt; } b.stray = (b.stray || 0) + dt; if (b.stray < 45) this.settle(b, R, X0, Z0, dt);   // gdyby jednak utknęła, po chwili idzie prosto do celu
  }
  bird(b, dt) {
    const late = this.st.dark !== undefined || this.st.t > (this.st.live ? .95 : .84); if (late || b.bed) { if (b.nap === undefined || !late) b.nap = rnd(0, this.st.live ? 20 : 2.5); if (b.bed || (b.nap -= dt) < 0) return this.roost(b, dt); } else b.nap = undefined;
    b.hop = Math.max(0, b.hop - dt * 2.5); b.y = Math.sin(b.hop * Math.PI) * .2;
    if (Math.random() < dt * .025) b.fl = 1; b.fl = Math.max(0, (b.fl || 0) - dt * .9);   // od czasu do czasu trzepie skrzydłami
    const want = b.hop > 0 ? .5 + .5 * Math.sin(b.hop * 24) : b.fl > 0 ? Math.abs(Math.sin(b.fl * 17)) * Math.min(1, b.fl * 4) : b.s === 'grain' && b.moving ? .12 + .22 * Math.abs(Math.sin(b.walk * 1.3)) : 0; b.flap = (b.flap || 0) + (want - (b.flap || 0)) * Math.min(1, dt * 22);
    // najbliższe ziarno kusi
    b.skip = Math.max(0, (b.skip || 0) - dt); if (!b.skip && (b.h.id !== 0 || Math.random() < .3)) { let best = null, bd = this.st.yard ? 4.2 : 2.6; for (const g of this.grains) if (g.y <= .02) { const d = Math.hypot(g.x - b.x, g.z - b.z); if (d < bd) { bd = d; best = g; } }
      if (best) { b.s = 'grain'; b.goal = best; } else if (b.s === 'grain') { b.s = 'idle'; b.wait = .4; } }
    let speed = 0, tx, tz;
    if (b.s === 'grain') {
      const g = b.goal, d = Math.hypot(g.x - b.x, g.z - b.z); tx = g.x; tz = g.z;
      if (d < .27) { b.peck = Math.min(1, b.peck + dt * 6); if (b.peck >= 1) { this.grains = this.grains.filter(q => q !== g); b.peck = .25; b.ate = (b.ate || 0) + 1; if (b.ate >= 3) { b.ate = 0; if (b.h.mood !== undefined) for (const h of groupOf(this.st, b.h)) eatGrain(h); } } } else speed = 1.25;
    } else if (b.s === 'walk') { tx = b.tx; tz = b.tz; if (Math.hypot(tx - b.x, tz - b.z) < .1 || (b.wait -= dt) < 0) { b.eat = b.eat && Math.hypot(tx - b.x, tz - b.z) < .35; b.s = b.eat ? 'eat' : Math.random() < .6 ? 'peck' : 'idle'; b.wait = b.eat ? rnd(3, 6) : rnd(1, 3); } else speed = .42; }
    else {
      b.wait -= dt; if (b.s === 'eat') [tx, tz] = toWorld(SOLIDS[0], clamp(toLocal(SOLIDS[0], b.x, b.z)[0], -.45, .45), 0);
      if (b.wait < 0) { b.eat = Math.random() < .3 && this.st.trough > 0; b.s = 'walk'; b.wait = 16; if (b.eat) { const o = SOLIDS[0], g = girth(b); let ok = false; for (let k = 0; k < 24; k++) { b.eu = rnd(-.45, .45); [b.tx, b.tz] = toWorld(o, b.eu, (Math.random() < .65 ? 1 : -1) * troughAt(b)); if (fits(b.tx, b.tz, Math.min(g, troughAt(b) - o[3] - .01)) && this.freeSeat(b)) { ok = true; break; } } if (!ok) { b.eat = false; [b.tx, b.tz] = this.freeSpot(); }
        } else [b.tx, b.tz] = this.freeSpot(); }
    }
    if (b.s !== 'grain') { const peck = b.s === 'peck' || b.s === 'eat' ? Math.max(0, Math.sin((b.phase = (b.phase || 0) + dt * 6))) : 0; b.peck += (peck - b.peck) * Math.min(1, dt * 14); } else if (speed) b.peck *= 1 - Math.min(1, dt * 8);
    b.moving = speed > 0; const X0 = b.x, Z0 = b.z, full = speed * dt;
    const R = this.room(b, dt, b.eat && (b.s === 'walk' || b.s === 'eat') ? troughAt(b) - SOLIDS[0][3] - .01 : 9);   // do koryta wolno podejść bliżej
    if (speed) [tx, tz] = route(b.x, b.z, tx, tz, R);
    if (speed) {   // stojących i jedzących obchodzi łukiem
      const dx = tx - b.x, dz = tz - b.z, D = Math.hypot(dx, dz) || 1, fx = dx / D, fz = dz / D; let near = .75, side = 0;
      for (const o of this.birds.values()) if (o !== b && !o.moving) { const ox = o.x - b.x, oz = o.z - b.z, f = ox * fx + oz * fz, l = ox * fz - oz * fx; if (f > 0 && f < Math.min(near, D + .05) && Math.abs(l) < .36) { near = f; side = (l > 0 ? -1 : 1) * (1 - Math.abs(l) / .5) * (1.15 - f); } }
      if (side) { tx = b.x + (fx + fz * side * 1.7) * .5; tz = b.z + (fz - fx * side * 1.7) * .5; }
    }
    if (tx !== undefined) { let da = Math.atan2(tx - b.x, tz - b.z) - b.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); b.yaw += da * Math.min(1, dt * 7); if (Math.abs(da) > 1.2) speed *= .3; }
    if (speed) { b.x += Math.sin(b.yaw) * speed * dt; b.z += Math.cos(b.yaw) * speed * dt; b.walk += dt * speed * 17; }
    for (const o of this.birds.values()) if (o !== b) {   // ustępuje tylko ten, kto idzie; jedząca kura stoi jak stała
      const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz), tight = b.eat || o.s === 'eat', m = b.h.age !== undefined || o.h.age !== undefined ? .24 : tight ? .31 : .4; if (d >= m || d < .001) continue;
      const k = !b.moving ? (b.s === 'eat' || b.s === 'grain' || o.moving || d > .2 ? 0 : .02) : o.moving ? .3 : 1; b.x += dx / d * (m - d) * k; b.z += dz / d * (m - d) * k;
    }
    this.settle(b, R, X0, Z0, dt);
    if (full > 0) { b.slow = Math.hypot(b.x - X0, b.z - Z0) < full * .25 ? (b.slow || 0) + dt : Math.max(0, (b.slow || 0) - dt); if (b.slow > .7) { b.slow = 0; if (b.s === 'grain') b.skip = 1.5; b.eat = false; b.s = 'idle'; b.wait = rnd(.3, 1); b.moving = false; } } else b.slow = 0;   // nie drepcze w miejscu, gdy droga zajęta
  }
  throwAt(x, z) { const k = handful(this.st, Math.min(MAIN.sim, this.st.hens.length)), R = .55 * Math.sqrt(k); for (let i = 0; i < 12 * k; i++) if (this.grains.length < 400) { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * R; const g = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y: rnd(.7, 1.2), life: 25 }; keepIn(g); this.grains.push(keepIn(pushOut(g, .24))); } }
  // Reszta dużego stada: spaceruje po dalekiej łące, a kilka kur zostaje w hali
  crowd(T) {
    const st = this.st; if (!YARD.big || this.nf >= .25) return; const C = BIRD.meta.clips;
    for (let j = MAIN.sim; j < st.hens.length; j++) { const h = st.hens[j], s = h.id * 12.9898, f = v => { const q = Math.sin(v) * 43758.5; return q - Math.floor(q); }, w = .16 + f(s + 2) * .2, inn = j % 7 === 0, wx = Math.sin(T * w + s), wz = Math.cos(T * w * .8 + s);
      const x = inn ? MAIN.x - 5.2 + f(s) * 10.4 + wx * .3 : 13.2 + Math.pow(f(s), 1.35) * 32 + wx * 1.1, z = inn ? MAIN.z - 1.2 + f(s + 1) * 1.7 + wz * .2 : YARD.z0 + 1.4 + f(s + 1) * 8.6 + wz * 1.1;
      if (!inn && treesOn().some(t => Math.hypot(t[0] - x, t[1] - z) < .3)) continue; const cl = Math.sin(T * w + s) > .1 ? 'Walk' : 'Eat', q = C[cl], lk = this.look(h); this.kinds[lk.k].put({ x, y: inn ? .06 : .01, z, yaw: Math.atan2(Math.cos(T * w + s), -Math.sin(T * w * .8 + s) * .8), f1: q[0] + Math.floor((T * (cl === 'Walk' ? 22 : 30) + s * 7) % q[1]), f2: 0, mix: 0 }, 1, lk.c, lk.leg, this.eye.distanceTo(this.v.set(x, .2, z)) < 11 ? 1 : 2); }
  }
  // Rano klapy idą w górę i brama się odsuwa, wieczorem wszystko się zamyka za ostatnią kurą
  doors(dt) {
    const g = this.coopM; if (!g?.flaps) return; const st = this.st; if (g.fan) g.fan.rotation.x -= dt * fanSpeed(st); g.eqM?.live?.(this.clock || 0); g.lamps.visible = !!st.clima; g.collect?.live(this.clock || 0, ecoShare(st) > .5); let out = st.dark === undefined; if (!out) for (const b of this.birds.values()) if (b.bed !== 'in') { out = true; break; }
    const to = out ? 1 : 0; g.open += clamp(to - g.open, -dt * .7, dt * .7); const e = g.open * g.open * (3 - 2 * g.open); for (const f of g.flaps) f.rotation.x = Math.PI / 2 - e * 2.15; const day = st.dark === undefined ? 1 : 0; g.slid = (g.slid ?? day) + clamp(day - (g.slid ?? day), -dt * .5, dt * .5); g.gate.position.x = g.gx + g.slid * g.slid * (3 - 2 * g.slid) * 1.3;
  }
  // --- OBCHÓD: jesteś w środku hali. Prawdziwy budynek na ten czas znika, a w jego miejscu stoi pusta w środku sala. ---
  enter(i) {
    const c = i < 0 ? { x: MAIN.x, z: MAIN.z } : HALL_AT(i); this.leave(); const ex = i < 0 ? 'C' : i > 2 && this.st.link ? 'R' : 'L'; this.rooms ??= {}; this.hallRoom = this.rooms[ex]; if (!this.hallRoom) { this.hallRoom = this.rooms[ex] = makeMain(ex); this.hallRoom.gate.position.x = this.hallRoom.gx + 1.3; for (const f of this.hallRoom.flaps) f.rotation.x = Math.PI / 2 - 2.15; }
    const eq = eqOf(this.st, i), g = this.hallRoom; if (this.roomEq) this.roomEq.removeFromParent(); g.add(this.roomEq = makeEquip(eq)); g.position.set(c.x, 0, c.z); this.s.add(g); this.mow(c); YEAR.dry.value[1].set(c.x, c.z - .7, 5.92, 1.83);
    this.tour = { i, c, u: 5.2, uu: 5.2, yaw: .12, yy: .12, el: -.2, g: 0, key: eqKey(eq), gr: [], hop: {}, far: this.cam.far };
  }
  // Trawa nie przebija przez podłogę hali: kępy pod budynkiem znikają na czas obchodu
  mow(c) {
    if (this.mown) { for (const [m, i, a] of this.mown) { m.setMatrixAt(i, a); m.instanceMatrix.needsUpdate = true; } this.mown = null; } if (!c) return; this.mown = []; const M4 = new THREE.Matrix4(), O = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const m of this.s.children) if (m.isInstancedMesh && (m === this.tufts || m.userData.grass)) for (let i = 0; i < m.instanceMatrix.count; i++) { m.getMatrixAt(i, M4); const x = M4.elements[12] - c.x, z = M4.elements[14] - c.z; if (Math.abs(x) < 6 && z > -2.6 && z < 1.25) { this.mown.push([m, i, M4.clone()]); O.elements[12] = c.x; O.elements[13] = -9; O.elements[14] = c.z; m.setMatrixAt(i, O); m.instanceMatrix.needsUpdate = true; } }
  }
  leave() { if (!this.tour) return; this.mow(); YEAR.dry.value[1].z = -1; this.s.remove(this.hallRoom); this.tour = null; if (this.tourM) this.tourM.count = 0; }
  look1(dx, dy) { if (this.peek) { const p = this.peek; p.az = clamp(p.az + p.s * dx * .003, .06, .5); p.r = clamp(p.r + dy * .015, 3.4, 9); return; } const t = this.tour; t.uu = clamp(t.uu + dy * .014, -4.9, 5.3); t.yy = clamp(t.yy - dx * .004, -1.35, 1.35); }
  tourAt(px, py) {   // miejsce na podłodze pod palcem
    this.ray.setFromCamera({ x: px / this.w * 2 - 1, y: 1 - py / this.h * 2 }, this.cam); const t = this.tour, d = this.ray.ray.direction, o = this.ray.ray.origin, k = d.y < -.03 ? Math.min(7, (.07 - o.y) / d.y) : 3.2; return { x: clamp(o.x + d.x * k - t.c.x, -5.3, 5.3), z: clamp(o.z + d.z * k - t.c.z, -2, .95) };
  }
  tourGrain(q) { const t = this.tour; if (t.deck && q.x < DECK.x1 + .3 && q.z > DECK.z0 - .3 && q.z < DECK.z1 + .3) q = q.x > DECK.x1 - .8 ? { x: DECK.x1 + .5, z: q.z } : { x: q.x, z: DECK.z1 + .36 }; t.pt = q; t.g = 11; t.gr = Array.from({ length: 110 }, () => { const a = rnd(0, 6.28), r = Math.sqrt(Math.random()) * 1.15; return { x: clamp(q.x + Math.cos(a) * r, -5.7, 5.7), z: clamp(q.z + Math.sin(a) * r * .8, -2.3, 1), y: rnd(.8, 1.5), life: rnd(5, 11) }; }); }
  inside(dt, T) {
    const t = this.tour, st = this.st; if (!t) return; const h = t.i < 0 ? null : st.halls[t.i]; if (t.i >= 0 && !h) return this.leave(); const eq = eqOf(st, t.i), key = eqKey(eq); if (key !== t.key) { t.key = key; this.hallRoom.remove(this.roomEq); this.hallRoom.add(this.roomEq = makeEquip(eq)); }
    t.deck = !!eq.perch; this.roomEq.live?.(T); this.hallRoom.collect.live(st.stop ? 0 : T, h ? h.eco : ecoShare(st) > .5);
    { const g = this.hallRoom, b = h ? hallPerDay(st, h) : layPerDay(st), k = h ? h.n * HALL.eat : eatPerDay(st); g.fan.rotation.x -= dt * fanSpeed(st); g.lamps.visible = !!st.clima; g.panel([['Temperatura', Math.round(warmIn(st, tempOut(st))) + '°C'], ['Światło', Math.round(st.clima ? Math.max(CLIMATE.lamps, weather(st).len) : weather(st).len) + ' godz.'], ['Pasza na dzień', Math.round(k) + ' kg'], ['Woda na dzień', Math.round(k * 1.9) + ' l'], ['Jajka na dzień', '' + Math.round(b)]]); }
    const m = Math.min(1, dt * 5); t.u += (t.uu - t.u) * m; t.yaw += (t.yy - t.yaw) * m; if (t.g > 0) t.g -= dt; const n = h ? h.n : st.hens.length, N = Math.min(this.vr ? 24 : this.low ? 26 : 46, Math.ceil(n * .6)), C = BIRD.meta.clips, mix = h ? Object.entries(h.k) : null, step = Math.max(1, n / N);
    for (let k = 0; k < N; k++) {
      const f = v => { const q = Math.sin(k * 12.9898 + v * 37.7) * 43758.5; return q - Math.floor(q); }; let b = 'w'; if (mix) { let a = (k * .618034 + .31) % 1 * n; for (const [x, c] of mix) { if (a < c) { b = x; break; } a -= c; } } const lk = this.look(h ? { b, tint: k } : st.hens[Math.floor(k * step)]);
      const s = t.mem ??= [], q = s[k] ??= { x: -5.3 + f(1) * 10.6, z: -1.75 + f(2) * 2.7, y: .07, yaw: f(3) * 6.28, f1: 0, f2: 0, mix: 0, rest: f(4) * 6 }, sit = eq.perch && k % 4 === 0, deck = eq.perch && !sit && k % 9 === 5, bath = !sit && !deck && eq.dust && k % 9 === 1;
      if (sit) { const n = k / 4, [z, y] = PERCHES[n % 4]; q.x = DECK.x0 + .3 + ((n >> 2) * 1.13 + (n % 4) * .41) % (DECK.x1 - DECK.x0 - .5); q.z = z; q.y = y + .018; q.yaw = z > -.3 ? .15 : 3; animate(q, f(6) > .5 ? 'LookAround' : 'Idle', dt, 1, C); }
      else if (deck) {   // spacer po ruszcie między grzędami
        if (q.y < DECK.y) { q.z = [-.62, .02][k % 2]; q.x = DECK.x0 + .4 + (k * .29) % 3.7; q.y = DECK.y; } for (let j = 5; j < k; j += 9) { const o = s[j]; if (o && o.y === DECK.y && o.z === q.z && Math.abs(q.x - o.x) < .48) { q.x += (q.x < o.x ? -1 : 1) * dt * .5; q.go = null; } } q.x = clamp(q.x, DECK.x0 + .25, DECK.x1 - .2); if ((q.rest -= dt) < 0) { q.rest = 4 + Math.random() * 7; q.go = clamp(q.x + rnd(-1.2, 1.2), DECK.x0 + .3, DECK.x1 - .3); } let clip = q.rest % 4 > 2 ? 'LookAround' : 'Eat'; if (typeof q.go === 'number') { const d = q.go - q.x; if (Math.abs(d) > .04) { q.x += Math.sign(d) * Math.min(Math.abs(d), .35 * dt); this.turn(q, Math.sign(d) * Math.PI / 2, dt); clip = 'Walk'; } else q.go = null; } animate(q, clip, dt, 1, C); }
      else {
        if (t.g > 0) { const a = k * 2.399963, R = .2 + .15 * Math.sqrt(k); q.go = [clamp(t.pt.x + Math.cos(a) * R, -5.5, 5.5), clamp(t.pt.z + Math.sin(a) * R * .8, -2, .95)]; q.fast = true; }
        else if (bath) { q.go = [-4 + f(7) * 1.4, .72 + f(8) * .12]; q.fast = false; } else if ((q.rest -= dt) < 0) { q.rest = 3 + Math.random() * 7; q.fast = false; const w = Math.random(); q.face = null; if (eq.perch && q.z > DECK.z1 && q.x < DECK.x1 - .2) { q.go = w < .75 ? [rnd(-.7, .6), .5] : [clamp(q.x + rnd(-1, 1), -5.4, -1.8), rnd(.55, .95)]; } else if (w < .42) { const L = PANS.filter(x => Math.abs(x - q.x) < 2.2), c = L[Math.random() * L.length | 0] ?? PANS[0], a = eq.perch && c < DECK.x1 + .3 ? rnd(2.9, 6.5) : rnd(0, 6.28); q.go = [c + Math.cos(a) * .36, FEED_Z + Math.sin(a) * .36]; q.face = [c, FEED_Z, 1]; q.rest = rnd(6, 14); } else if (w < .72 && q.x > WATER[0] - 1.5) { const X = clamp(q.x + rnd(-1.2, 1.2), WATER[0] + .1, WATER[1] - .1), s = X < 1.6 && Math.random() < .5 ? 1 : -1; q.go = [X, WATER_Z + s * .27]; q.face = [X, WATER_Z, 0]; q.rest = rnd(5, 9); } else q.go = [clamp(q.x + rnd(-1.6, 1.6), -5.4, 5.4), clamp(q.z + rnd(-1, 1), -1.9, .95)]; }
        let clip = q.face ? q.face[2] ? 'Eat' : 'LookAround' : q.rest % 4 > 1.4 ? 'Eat' : 'LookAround', sp = 1; if (q.fast) q.face = null; if (!q.go && q.face) this.turn(q, Math.atan2(q.face[0] - q.x, q.face[1] - q.z), dt); if (q.go) { const dx = q.go[0] - q.x, dz = q.go[1] - q.z, d = Math.hypot(dx, dz), v = q.fast ? 1.5 : .42; if (d > .05) { const w = Math.min(d, v * dt); q.x += dx / d * w; q.z += dz / d * w; this.turn(q, Math.atan2(dx, dz), dt); clip = q.fast && d > .35 ? 'Run' : 'Walk'; sp = q.fast ? 1.2 : 1; } else { if (q.fast && t.g > 0 && Math.hypot(t.pt.x - q.x, t.pt.z - q.z) > .1) this.turn(q, Math.atan2(t.pt.x - q.x, t.pt.z - q.z), dt); if (t.g <= 0) q.go = null; clip = 'Eat'; } }
        for (let j = 0; j < k; j++) { const o = s[j]; if (o.y > .2) continue; const ax = q.x - o.x, az = q.z - o.z, d = Math.hypot(ax, az); if (d < .26 && d > .001) { const w = (.26 - d) * Math.min(1, dt * 6); q.x += ax / d * w; q.z += az / d * w; } }
        if (eq.perch) { const D = DECK, m = .17; if (q.x < D.x1 + m && q.z > D.z0 - m && q.z < D.z1 + m) { const a = q.z - (D.z0 - m), b = D.z1 + m - q.z, e = D.x1 + m - q.x, w = Math.min(a, b, e); if (w === a) q.z = D.z0 - m; else if (w === b) q.z = D.z1 + m; else q.x = D.x1 + m; if ((q.stuck = (q.stuck || 0) + dt) > .5) { if (q.fast) clip = 'Eat'; else { q.go = null; q.stuck = 0; } } } else q.stuck = 0; if (Math.abs(q.x + 1.36) < .32 && q.z > .5) q.x = q.x < -1.36 ? -1.68 : -1.04; }
        for (const c of PANS) { const ax = q.x - c, az = q.z - FEED_Z, d = Math.hypot(ax, az); if (d < .33 && d > .001) { q.x += ax / d * (.33 - d); q.z += az / d * (.33 - d); } }
        const near = this.vr ? 9 : Math.hypot(q.x - t.u, q.z - tourZ(t)); if (near < .75) q.x -= (.75 - near) * Math.min(1, dt * 4);
        const hp = t.hop[k] = Math.max(0, (t.hop[k] || 0) - dt * 1.6); q.y = (bath && !q.fast ? .15 : .07) + Math.sin(hp * Math.PI) * .22; animate(q, hp > 0 ? 'Jump' : clip, dt, sp, C);
      }
      const X = t.c.x + q.x, Z = t.c.z + q.z, d = this.eye.distanceTo(this.v.set(X, q.y, Z)); this.kinds[lk.k].put({ x: X, y: q.y, z: Z, yaw: q.yaw, f1: q.f1, f2: q.f2, mix: q.mix }, 1, lk.c, lk.leg, d < 2.6 && !this.low && !this.vr ? 0 : d < 6 ? 1 : 2);
    }
    const G = this.tourM ??= (() => { const m = new THREE.InstancedMesh(ball(.018, 6, 5), new THREE.MeshLambertMaterial({ color: 0xffc83d }), 120); m.frustumCulled = false; this.s.add(m); return m; })(); t.gr = t.gr.filter(g => (g.life -= dt) > 0); G.count = t.gr.length; const M4 = this.tourMx ??= new THREE.Matrix4(); t.gr.forEach((g, i) => { g.y = Math.max(.085, g.y - dt * 3); G.setMatrixAt(i, M4.makeTranslation(t.c.x + g.x, g.y, t.c.z + g.z)); }); G.instanceMatrix.needsUpdate = true;
  }
  // Rolnik: nocą cofa traktorem za halę, zaczepia pełną przyczepę i odjeżdża
  farmer(dt) {
    const st = this.st, full = [], on = st.dark !== undefined; this.visit = null; for (let i = isMain(st) ? -1 : 0; i < st.halls.length; i++) { const m = i < 0 ? this.coopM : this.halls[i]; if (m?.dung) { m.dung.clumps.visible = !on; if (on && (eqOf(st, i).dung || 0) >= DUNG.cap - .01) full.push([i, m.dung]); else { const d = m.dung; d.took = false; d.trailer.visible = true; d.trailer.position.x = TRAILER; if (d.tractor) d.tractor.visible = false; } } }
    let gate = 0; full.forEach(([i, d], k) => {
      const v = dungVisit(st.dark * nightSec(st), nightSec(st), k); if (!v) return; const q = d.tractor ??= (() => { const m = makeTractor(); m.position.z = d.trailer.position.z; d.add(m); return m; })(), was = q.position.x; q.visible = v.x !== undefined && v.x < 33.9; d.took = !v.full; d.trailer.visible = !v.gone && v.t < 33.9; if (!v.gone) d.trailer.position.x = TRAILER + v.t;
      if (q.visible) { q.position.x = HITCH + v.x; for (const w of q.wheels) w.rotation.z -= (q.position.x - was) / w.r * (Math.abs(q.position.x - was) < 3 ? 1 : 0); q.beacon.visible = (this.clock * 2 | 0) % 2 === 0; this.visit ??= { i, x: v.x }; if (i < 0) gate = 1; }
    });
    for (const g of this.farmGates || []) g.rotation.y += clamp(gate * 1.5 - g.rotation.y, -dt * 1.2, dt * 1.2);
  }
  // Widok za halę, na przyczepę i podajnik
  look2(i) { const c = i < 0 ? { x: MAIN.x, z: MAIN.z - 3.4 } : { x: HALL_AT(i).x, z: HALL_AT(i).z - 4 }; this.leave(); this.peek = { i, c, s: i > 2 ? -1 : 1, az: .42, r: 6.4, f: 0 }; }
  // Kury przed halami i jajka na taśmach
  factory(dt, egg) {
    const st = this.st, o = this.tmp, T = this.clock = (this.clock || 0) + dt; let n = 0; if (st.dark === undefined) BELT_TEX.offset.y = -(T * 2.2 % 1);
    for (const b of [this.belt, this.linkM?.main, this.linkM?.left, ...this.halls.map(h => h.belt)]) b?.rods?.(T * .55);
    this.farmer(dt); for (const m of [this.coopM, ...this.halls]) if (st.dark === undefined) m?.dung?.live(T); { const v = fanSpeed(st) * dt; for (const m of this.halls) for (const f of m.fans || []) f.rotation.x -= v; } { const f = (m, i) => m?.dung?.fill(m.dung.took ? 0 : (eqOf(st, i).dung || 0) / DUNG.cap); if (isMain(st)) f(this.coopM, -1); this.halls.forEach((m, i) => st.halls[i] && f(m, i)); } this.inside(dt, T); this.crowd(T); st.halls.forEach((h, i) => {
      const eats = (this.fed?.[i] || 0) > 0; if (eats) this.fed[i] -= dt; const mix = Object.entries(hallFix(h).k); const kind = k => { let a = (k * .618034 + .31) % 1 * h.n; for (const [b, n] of mix) { if (a < n) return b; a -= n; } return mix[0]?.[0] || 'w'; };
      const c = HALL_AT(i), m = Math.min(this.vr ? 16 : st.halls.length > 3 ? 30 : 36, Math.ceil(h.n / 3.4));
      if (this.nf < .25) for (let k = 0; k < m; k++) { const s = k * 12.9898 + i * 78, f = v => { const q = Math.sin(v) * 43758.5; return q - Math.floor(q); }, bx = -6 + f(s) * 12, bz = 1.9 + f(s + 1) * 2.1, w = .25 + f(s + 2) * .3, x = bx + Math.sin(T * w + s) * .7, z = clamp(bz + Math.cos(T * w * .8 + s) * .4, 1.7, 4.1), peck = Math.max(0, Math.sin(T * 1.3 + s * 3) - .35) * .9;
        const out = h.eco && k % 4 ? (i < 3 ? 1 : -1) * (8 + f(s + 3) * 38.4) : 0; o.position.set(c.x + (out ? out + (x - bx) : Math.max(-6.2, Math.min(6.2, x))), .05, c.z + (out ? -2.8 + f(s + 4) * 6.6 : z)); if (!out && Math.abs(x + 2.6) < 1 && z > 2.8) o.position.z = c.z + 2.5; o.rotation.set(peck * Math.abs(Math.sin(T * 5 + s)), Math.atan2(Math.cos(T * w + s), -Math.sin(T * w * .8 + s) * .5), 0, 'YXZ'); o.scale.setScalar(1.05); o.updateMatrix(); { const C = BIRD.meta.clips, cl = !eats && Math.sin(T * w + s) > .2 ? 'Walk' : 'Eat', q = C[cl], lk = this.look({ b: kind(k), tint: k % 5 === 2 ? 0 : k }); this.kinds[lk.k].put({ x: o.position.x, y: .01, z: o.position.z, yaw: o.rotation.y, f1: q[0] + Math.floor((T * 30 + s * 7) % q[1]), f2: 0, mix: 0 }, 1, lk.c, lk.leg, this.view.zoom < 1.4 ? 1 : 2); } }
      if (h.n && !st.stop && st.dark === undefined) { const lk = this.linkM?.ways?.[i], B = this.halls[i].belt; if (lk) {   // jajko jedzie kolejno po wszystkich odcinkach swojej drogi
          const W = [[B, 0, 1, c], ...lk], L = W.reduce((a, w) => a + w[0].len * (w[2] - w[1]), 0), q = Math.max(3, Math.round(h.n / hallCap(h) * Math.min(30, L / 1.05)));
          for (let k = 0; k < q; k++) { let e = ((k + (k * .37 % 1) * .5) / q * L + T * .55) % L; for (const [b, u0, u1, at] of W) { const l = b.len * (u1 - u0); if (e < l) { const a = b.curve.getPointAt(u0 + e / b.len); const done = b === this.belt && st.printer && a.z > PRINT_Z; if (b === this.belt) this.packT = Math.max(this.packT || 0, 6); let ox = (k % 3 - 1) * .05, oz = (k % 2 - .5) * .05; if (b.lane) { const l1 = u0 * b.len + e, t = b.curve.getTangentAt(l1 / b.len), w = b.lane(l1, u0 * b.len) + (k % 3 - 1) * .03, m = Math.hypot(t.x, t.z); ox = t.z / m * w; oz = -t.x / m * w; } else if (b !== this.belt) { const t = b.curve.getTangentAt(u0 + e / b.len), w = (k % 3 - 1) * .035, m = Math.hypot(t.x, t.z); ox = t.z / m * w; oz = -t.x / m * w; } egg(a.x + (at?.x || 0) + ox, a.y + .024, a.z + (at?.z || 0) + oz, done ? Math.PI + (k % 3 - 1) * .15 : k, h.eco, 1, done); break; } e -= l; } } return; } const q = Math.max(3, Math.round(h.n / hallCap(h) * 22)); for (let k = 0; k < q; k++) { const u = (k / q + T * .55 / B.len + (k * .37 % 1) * .02) % 1, a = B.curve.getPointAt(u); egg(c.x + a.x + (k % 3 - 1) * .07, a.y + .024, c.z + a.z, k, h.eco); } }
    });
    o.rotation.order = 'XYZ'; for (const k in this.kinds) this.kinds[k].end();
    if (!this.belt) { this.rolling = []; return; } const B = this.belt, z0 = COOP.z - .5;   // jajko zjeżdża po macie, wpada na taśmę, a pod drukarką dostaje kod
    this.rolling = this.rolling.filter(r => { if (r.p < 1) { r.p += dt * 1.1; if (YARD.big && r.p > 0) r.p = 1; if (r.p >= 1) r.u = YARD.big ? (2.2 + r.c * .4) / B.len : (COOP.z - .26 + r.c * .405 - z0) / B.len; } else r.u += dt * .5 / B.len; return r.p < 1 || r.u < 1; }); if (this.rolling.length) this.packT = 14; this.pack(dt, egg);
    for (const r of this.rolling) if (r.p > 0) { if (r.p < 1) { const q = r.p * r.p; egg(NEST.x + .05 + q * .41, r.p < .8 ? .628 - q * .055 : .59 - (r.p - .8) * .48, COOP.z - .26 + r.c * .405, r.p * 9, r.e); } else { const a = B.curve.getPointAt(r.u), done = st.printer && a.z > PRINT_Z; egg(a.x + r.o * .9, a.y + .024, a.z, done ? Math.PI + r.o * 3 : r.o * 9 + 1, r.e, 1, done); } }
  }
  // Oszczędna grafika: mniej punktów obrazu i bez cieni
  // Gdy urządzenie nie nadąża, obraz robi się odrobinę mniej ostry, ale ruch zostaje płynny
  get perMeter() { return this.vr ? 640 : this.h / (2 * Math.tan(this.cam.fov * Math.PI / 360)); }   // ile pikseli ma metr z odległości metra
  pace(real) {
    if (this.vr) return;
    if (real > 1.5) return; const p = this.pc ??= { t: 0, n: 0, s: 0, bad: -1 }; p.t += real; p.n++; if (p.t < 2.5) return; const fps = p.n / p.t; p.t = p.n = 0;
    p.bad = fps < 34 ? p.bad + 1 : Math.min(p.bad, 0); if (p.bad < 2 || p.s > 3) return; p.bad = 0; p.s++; const base = this.low ? 1 : Math.min(devicePixelRatio || 1, 2); this.r.setPixelRatio(Math.max(.6, base * [1, .8, .65, .5, .5][p.s])); if (p.s > 1) this.tufts.count = Math.min(this.tufts.count, [0, 0, 9000, 5000, 3000][p.s]); this.resize();
  }
  quality(q) { this.pc = null; const low = this.low = q === 'low'; this.r.setPixelRatio(low ? 1 : Math.min(devicePixelRatio || 1, 2)); this.sun.castShadow = !low; this.tufts.count = low ? 3500 : 15000; this.resize(); }
  roll(n, eco = 0) { const k = Math.min(n, 12); for (let i = 0; i < k; i++) this.rolling.push({ e: Math.floor((i + 1) * eco / n + .5) > Math.floor(i * eco / n + .5), c: Math.random() * 3 | 0, p: -i * .5, o: rnd(-.06, .06) }); }
  // Płynny przelot kamery
  fly(to) { this.trip = { from: { ...this.view }, to: { ...this.view, ...to }, k: 0 }; }
  // Wyjazd: pojazd rusza drogą w prawo i wraca z lewej strony
  drive(dt) {
    const m = this.rideM, t = this.st.trip; if (!m) return;
    const car = this.st.ride === 2 ? (clip, rate) => { const q = this.carP ??= { yaw: 0 }; q.x = m.position.x; q.z = m.position.z; q.yaw = m.rotation.y; this.actor(q, 'pickup', clip, dt, rate); } : null;
    if (!t || t.k < 0) { m.visible = true; m.position.set(this.parkX(), 0, this.st.ride > 3 ? 6.1 : 5.3); m.rotation.y = Math.PI / 2; car?.('Stop', 0); if (m.stand) { m.stand.visible = true; m.load.visible = !!t; } return; }
    // Ktoś jest jeszcze na jezdni: kierowca czeka z ruszeniem, aż zejdzie
    if (this.tripT !== t) { this.tripT = t; this.held = 0; this.off = t.k * t.dur * lightSec(this.st) > 3; }
    if (!this.off) { if (this.held < 6 && this.st.cust.some(c => { const q = this.people.get(c.id); return q && q.z > 4.95 && q.z < 8.3; })) this.held = t.k * t.dur * lightSec(this.st); else this.off = true; }
    const out = Math.max(0, t.k * t.dur * lightSec(this.st) - this.held), home = (1 - t.k) * t.dur * lightSec(this.st), v = this.st.ride > 1 ? 7 : 4.5;
    const q0 = Math.max(0, Math.min(out, home)), go = v * q0 * q0 / (q0 + 1.6), away = go > 26; m.visible = !away; const e = Math.min(1, go / 3);
    m.position.set(out < home ? this.parkX() + go : this.parkX() - go, 0, this.st.ride > 3 ? 6.1 + e * .5 : 5.3 + e * 1.15); m.rotation.y = Math.PI / 2 - (out < home ? 1 : -1) * Math.sin(e * Math.PI) * .25; if (away) return; if (m.spin && this.st.ride > 1) for (const [w, r] of m.spin) w.rotation.x += v * dt / r;
    if (car) car('Roll', v / (2 * Math.PI * .36) * .8); if (this.st.ride === 1) { const q = this.bikeP ??= { yaw: 0 }, a = m.rotation.y; q.yaw = a; q.x = m.position.x; q.z = m.position.z; this.actor(q, 'man', 'Bike', dt, 1.3, [.42, .16, .05]);
      m.stand.visible = false; m.load.visible = out < home; for (const [w, r] of m.spin) w.rotation.x += v * dt / r; const c = BIRD.kinds.man.clips.Bike, th = (q.f1 - c[0]) / c[1] * Math.PI * 2; m.crank.rotation.x = th; for (const s of m.pedals) s.rotation.x = -th; }
  }
  // Opiekun hal: drogą między halami, a potem wzdłuż frontu do czerwonej bramy
  keeper(p, g) { const L = -5.42; if (Math.abs(p.z - g[1]) < .06 || Math.abs(p.x - g[0]) < .5 && Math.abs(p.z - g[1]) < 1.2) return g; return Math.abs(p.x - L) > .15 ? [L, p.z] : [L, g[1]]; }
  // Rysiek chodzi brzegiem drogi, a auto obchodzi od strony płotu
  rick(p, g) {
    if (g[0] < -3) return p.x > -2.5 ? [p.z > 5.15 ? -2.7 : p.x - .35, 5.38] : p.x > -3.15 ? [-3.2, 3.8] : g;
    if (p.x < -3.25) return [-3.2, 3.8]; if (p.x < -2.62 && g[0] > -2.5) return [-2.5, 5.2]; const dx = g[0] - p.x; return Math.abs(dx) > .7 ? [p.z > 5.15 ? g[0] : p.x + Math.sign(dx) * .35, 5.38] : g;
  }
  // Czy pracownik jest już tam, gdzie ma coś zrobić? W drodze z domu i w nocy nie.
  arrived(id) { const p = this.crew?.get(id); return !!p && !p.gone && p.way === undefined && this.st.dark === undefined && !!p.at; }
  person(c, dt) {
    let p = this.people.get(c.id); const n = NEIGHBOURS[c.who], side = c.id % 2 ? 1 : -1; if (!p) { p = { position: new V3(), yaw: -side * Math.PI / 2 }; this.people.set(c.id, p); }
    const slot = this.st.cust.filter(o => o.s === 'wait' && o.id < c.id).length, gx = GATE.x + (c.s === 'wait' ? [0, 1, -1.2][slot % 3] * .85 - .1 : -.1), k = c.s === 'in' ? 1 - c.k : c.s === 'out' ? c.k : 0, walk = c.s !== 'wait';
    // Od stolika prosto na drugą stronę drogi, a potem jej brzegiem. Przed jadącym pojazdem sąsiad czeka.
    const at = d => { const a = Math.min(d, 8.7 - GATE.z), b = d - a; return [gx + side * (a * .1 + b), GATE.z + .1 + a]; }, goal = k * 14, m = this.rideM, rolls = m?.visible && onRoad(this.st);
    p.d ??= goal; const lane = d => rolls && at(d)[1] > 4.95 && at(d)[1] < 8.3, sp = lane(p.d) ? 4.2 : 2.7, next = p.d + clamp(goal - p.d, -sp * dt, sp * dt); if (!(lane(next) && !lane(p.d) && Math.abs(at(next)[0] - m.position.x) < 12)) p.d = next;
    [p.x, p.z] = at(p.d); const go = walk || p.d > .06; p.position.set(p.x, 0, p.z); this.turn(p, !go ? Math.PI : p.d < 8.7 - GATE.z ? (c.s === 'out' ? 0 : Math.PI) : (c.s === 'out' ? side : -side) * Math.PI / 2, dt);
    this.actor(p, n.k, go ? 'Walk' : (c.k * 9 + c.id) % 3 < 1 ? 'Talk' : 'Idle', dt, go ? 1.25 : 1, n.c);

  }
  // Pora roku: łagodnie przechodzi w następną
  weather(dt) {
    const k = seasonOf(this.st), f = Math.min(1, dt * .8), to = (u, v) => u.value += (v - u.value) * (this.started ? f : 1);
    to(YEAR.spring, k === 0 ? 1 : 0); to(YEAR.autumn, k === 2 ? 1 : 0); to(YEAR.snow, k === 3 ? 1 : 0); this.started = true;
    const T = performance.now() / 1000, F = this.flakes, on = k > 1 && !this.low; F.visible = on;
    if (on) { const a = F.geometry.attributes.position, v = this.view, w = 7 * Math.max(1, v.zoom); F.material.color.setHex(k === 3 ? 0xffffff : 0xe07a26); F.material.size = k === 3 ? .07 * Math.max(1, v.zoom) : .13; const n = k === 3 ? 260 : 46; F.geometry.setDrawRange(0, n);
      for (let i = 0; i < n; i++) { const sp = k === 3 ? .7 : .55, y = 7 - (T * sp + i * .618 * 7) % 7; a.setXYZ(i, v.x + ((i * 7.31) % 2 - 1) * w + Math.sin(T * .8 + i) * .5, y, v.z + ((i * 3.77) % 2 - 1) * w + Math.cos(T * .6 + i * 2) * .4); } a.needsUpdate = true; }
    const o = this.tmp; let n = 0;   // dym z komina
    for (let i = 0; i < 14; i++) { const q = (T * .11 + i / 14) % 1; o.position.set(this.chim.x + q * q * 2.6 + Math.sin(T + i) * .1, this.chim.y + q * 4.2, this.chim.z + Math.sin(i * 3 + T * .4) * .25 * q); o.quaternion.copy(this.vr ? this.cam.getWorldQuaternion(this.wq ??= new THREE.Quaternion()) : this.cam.quaternion); o.scale.setScalar((.16 + q * .75) * Math.sin(Math.PI * Math.min(1, q * 1.02)) + .001); o.updateMatrix(); this.smoke.setMatrixAt(n++, o.matrix); } this.smoke.instanceMatrix.needsUpdate = true;
    this.flies.visible = k < 2 && !this.low && this.st.t < .85; if (this.flies.visible) { let m = 0; for (let i = 0; i < 7; i++) { const c = T * (.32 + i * .03) + i * 9, x = -1 + ((i * 2.9) % (YARD.r + 2)) + Math.sin(c) * 1.6, z = 1 + Math.sin(c * 1.7 + i) * 2.4, y = .55 + Math.sin(c * 3.1) * .25, yaw = Math.atan2(Math.cos(c), Math.cos(c * 1.7 + i) * 2); for (const q of [-1, 1]) { o.position.set(x, y, z); o.rotation.set(0, yaw, q * (.25 + Math.abs(Math.sin(T * 13 + i)) * 1.1), 'YXZ'); o.scale.set(q * .7, 1, .7); o.updateMatrix(); this.flies.setMatrixAt(m, o.matrix); this.flies.setColorAt(m++, this.farC.setHex([0xffffff, 0xffb71f, 0x7fc4e8, 0xf28ab2][i % 4])); } } o.rotation.order = 'XYZ'; this.flies.instanceMatrix.needsUpdate = true; if (this.flies.instanceColor) this.flies.instanceColor.needsUpdate = true; }
  }
  light() {
    const t = this.st.t, noon = 1 - Math.abs(t - .45) / .55, warm = clamp(1 - noon * 2.2, 0, 1), a = -1.15 + t * 2.3;
    const big = this.st.halls.length > 3, wide = this.view.zoom > 1.75 ? big ? 2 : 1 : 0; if (wide !== this.wide) { this.wide = wide; const c = this.sun.shadow.camera, r = [12 + Math.min(2, this.st.yard) * 2.2, 29, 40][wide]; Object.assign(c, { left: -r, right: r, top: r, bottom: -r, far: wide ? 130 : 60 }); c.updateProjectionMatrix(); this.sun.shadow.normalBias = wide ? .08 : .035; }
    const far = wide ? 3 : 1, cx = [Math.min(2, this.st.yard) * 3.1, 1, -4][wide], cz = [0, -13, -17][wide]; this.sun.target.position.set(cx, 0, cz);
    this.sun.position.set(cx + Math.sin(a) * 13 * far, (5 + noon * 11) * far, cz + 7 * far); this.sun.color.setHex(0xfff2d8).lerp(new THREE.Color(0xff9a4a), warm * .75); const dusk = clamp((t - .84) / .16, 0, 1), snow = YEAR.snow.value; this.sun.intensity = 1.5 * (2.7 - warm * .8) * (1 - dusk * .48) * (1 - snow * .12); this.hemi.intensity = .16 * (1.55 - warm * .45) * (1 - dusk * .42); this.hemi.color.setHex(0xcfe8ff).lerp(new THREE.Color(0x7f8fe0), dusk);
    this.expo ??= this.r.toneMappingExposure; this.r.toneMappingExposure = this.expo * (!this.tour ? 1 : this.st.clima ? 1.08 : 1 - lightLoss(this.st) * 2.2);   // bez lamp zimą w hali jest ponuro
    if (this.tour) { this.hemi.intensity = this.st.clima ? 1.2 : .95; this.hemi.color.setHex(this.st.clima ? 0xffe6bd : 0xe9dcc4); }   // w hali świecą ciepłe lampy
    const nf = this.nf = this.st.dark === undefined ? 0 : clamp(Math.min(this.st.dark / .16, (1 - this.st.dark) / .12), 0, 1), ns = nf * nf * (3 - 2 * nf);
    if (ns) {   // księżyc zamiast słońca
      this.sun.position.lerp(this.v.set(cx - 7 * far, 13 * far, cz + 9 * far), ns); this.sun.color.lerp(NIGHT.moon, ns); this.sun.intensity += (1.75 - this.sun.intensity) * ns; this.hemi.intensity += (1.1 - this.hemi.intensity) * ns; this.hemi.color.lerp(NIGHT.sky, ns);
    }
    this.stars.visible = ns > .02; this.stars.material.opacity = ns; this.glowM.visible = ns > .05 && seasonOf(this.st) < 2 && !this.low;
    if (this.glowM.visible) { const T = performance.now() / 1000, a = this.glowM.geometry.attributes.position; for (let i = 0; i < 26; i++) { const c = T * .25 + i * 7; a.setXYZ(i, -2 + (i * 3.7) % (Math.min(18, YARD.r) + 4) + Math.sin(c) * 1.2, .35 + Math.sin(c * 2.3) * .25 + (i % 4) * .12 - (Math.sin(T * 1.7 + i * 2.4) > .1 ? 0 : 50), -3 + (i * 2.3) % 7 + Math.cos(c * 1.3)); } a.needsUpdate = true; this.glowM.material.opacity = ns; }
    const dawn = clamp((.1 - t) / .1, 0, 1), lit = Math.max(dusk, dawn * .6); GLOW.color.setHex(0x2c373c).lerp(new THREE.Color(0xffc85e), lit); this.lamp.intensity = lit * 9; this.lampM.material.color.setHex(lit > .1 ? 0xffe7a0 : 0xcfc3a8);
    const u = this.sky.material.uniforms; u.a.value.setHex(0x3f7fc0).lerp(new THREE.Color(0x6f7fc0), warm * .7); u.b.value.setHex(0xc9dbe6).lerp(new THREE.Color(0xffc48a), warm); if (dusk) { u.a.value.lerp(new THREE.Color(0x2b2f6b), dusk * .8); u.b.value.lerp(new THREE.Color(0xd9786a), dusk * .55); } if (ns) { u.a.value.lerp(NIGHT.top, ns); u.b.value.lerp(NIGHT.low, ns); } this.s.fog.color.copy(u.b.value).lerp(u.a.value, .18); u.sd.value.copy(this.sun.position).sub(this.sun.target.position).normalize(); u.sc.value.copy(this.sun.color).multiplyScalar((1 - dusk * .6) * (1 - ns * .62)); u.cov.value = snow > .5 ? .3 : .46; WIND.value = performance.now() / 1000; skyLight(this, Math.floor(t * 9) + '|' + Math.round(ns * 4) + '|' + seasonOf(this.st) + (snow > .5 ? 's' : ''));
  }
  resize() {
    if (this.vr) return;
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.w = w; this.h = h; this.r.setSize(w, h, false); this.cam.aspect = w / h;
    // w pionie obraz przesuwamy w górę, żeby dolny panel nie zasłaniał furtki
    this.cam.setViewOffset(w, h, 0, h > w ? h * .035 : h * .04, w, h); this.cam.updateProjectionMatrix();
  }
  place() {
    if (this.peek) { const p = this.peek, on = this.visit?.i === p.i ? clamp(this.visit.x, 0, 9) : 0; p.f += (on - p.f) * .06; const x = p.c.x + p.s * (3.9 + p.f * .75); this.cam.position.set(p.c.x + p.s * (4.4 + p.f * .5 + Math.cos(p.az) * p.r), 1.5 + p.r * .2, p.c.z - Math.sin(p.az) * p.r); this.cam.lookAt(x, .75, p.c.z); this.s.fog.near = 30; this.s.fog.far = 140; if (this.cam.near !== .06) { this.cam.near = .06; this.cam.updateProjectionMatrix(); } return; }
    if (this.tour) { const t = this.tour, a = -Math.PI / 2 + t.yaw; this.cam.position.set(t.c.x + t.u, 1.5, t.c.z + tourZ(t)); this.cam.lookAt(t.c.x + t.u + Math.sin(a) * 3, 1.5 - .75, t.c.z + tourZ(t) - Math.cos(a) * 3 * (t.yaw ? 1 : 1) + 0); this.s.fog.near = 30; this.s.fog.far = 140; if (this.cam.near !== .06) { this.cam.near = .06; this.cam.updateProjectionMatrix(); } return; }
    const v = this.view, tan = Math.tan(this.cam.fov * Math.PI / 360), d = Math.max(8.2 / (2 * tan), 6.7 / (2 * tan * this.cam.aspect)) * v.zoom;
    this.cam.position.set(v.x + Math.sin(v.az) * Math.cos(v.el) * d, .4 + Math.sin(v.el) * d, v.z + Math.cos(v.az) * Math.cos(v.el) * d); this.cam.lookAt(v.x, .4, v.z);
    this.s.fog.near = d + 14 + v.zoom * 8; this.s.fog.far = d + 95; const near = Math.max(.1, d * .06); if (Math.abs(near - this.cam.near) > .05) { this.cam.near = near; this.cam.updateProjectionMatrix(); }
  }
  update(dt, move) {
    const st = this.st, o = this.tmp, main = isMain(st);
    this.build(); this.doors(move ? dt : 0);
    // Każdy ptak: do którego stada należy, jaki ma kolor i wielkość
    const all = [{ h: this.rooster.h, k: 'cock', c: [.82, .6, .46], size: 1 }];
    for (const h of main ? st.hens.slice(0, MAIN.sim) : st.hens) all.push({ h, ...this.look(h), size: 1 });
    if (st.stray) all.push({ h: st.stray, ...this.look(st.stray), size: 1 });
    for (const h of st.cocks) all.push({ h, k: 'cock', c: [[.8, .6, .5], [1.25, 1.2, 1.1], [.5, .36, .3], [1, .85, .6], [.4, .38, .4]][h.tint], size: .94 });
    for (const h of st.chicks) all.push(isTeen(h) ? { h, k: 'teen', c: (YOUNG[h.b] || YOUNG.w).map((v, i) => h.cock ? v * [1, .86, .72][i] : v), leg: h.b === 'z', size: .55 + (h.age - CHICK.teen) / (CHICK.adult - CHICK.teen) * .3 } : { h, k: 'chick', c: DOWN[h.b] || DOWN.w, leg: h.b === 'z', size: .72 + h.age * .2 });
    const ids = new Set(all.map(a => a.h.id));
    for (const id of this.birds.keys()) if (!ids.has(id)) this.birds.delete(id);
    for (const a of all) { if (!this.birds.has(a.h.id)) { const b = this.newBird(a.h, a.tint); if (a.h.age < .05) { b.x = HATCHERY.x - .5; b.z = HATCHERY.z + .7; b.hop = 1; } } a.b = this.birds.get(a.h.id); a.b.h = a.h; a.b.tint = a.tint; a.b.kd = a.k; a.b.sz = a.size; a.b.head = a.head; a.b.leg = a.leg; }
    if (this.bedAll) { this.bedAll = false; const on = st.dark !== undefined; for (const b of this.birds.values()) { b.bed = on ? 'in' : null; b.wake = rnd(0, 6); b.y = 0; } }
    if (move) { const n = Math.ceil(dt / .05); for (let i = 0; i < n; i++) for (const b of this.birds.values()) this.bird(b, dt / n); }
    // wybór ruchu i poziomu szczegółów: duże tylko te, które naprawdę widać z bliska
    for (const k in this.kinds) this.kinds[k].begin(); const pm = this.perMeter, big = all.filter(a => a.k).map(a => { a.px = pm * (a.k === 'chick' ? .26 : .45) * a.size / this.eye.distanceTo(this.v.set(a.b.x, .2, a.b.z)); return a; }).sort((p, q) => q.px - p.px), ad = move ? dt : 0;
    let cn = 0; big.forEach((a, i) => { const b = a.b; if (b.bed === 'in') return; if (b.hop > .97 && !(b.jt > 0)) b.jt = .66; b.jt = Math.max(0, (b.jt || 0) - ad); if (b.s === 'idle' && b.ls !== 'idle') b.lk = Math.random() < .5 ? 'LookAround' : 'Idle'; b.ls = b.s; const run = b.s === 'grain' && b.moving && !b.bed && st.dark === undefined;
      const clip = b.jt > 0 ? 'Jump' : !b.h.id && st.t < .05 ? 'Call' : run ? 'Run' : b.moving ? 'Walk' : b.bed || st.dark !== undefined ? 'Idle' : b.s === 'grain' || b.s === 'peck' ? 'Eat' : b.s === 'eat' ? (a.k === 'chick' ? 'Eat' : 'Feed') : b.lk || 'Idle'; animate(b, clip, ad, clip === 'Walk' ? 1.05 : clip === 'Run' ? 1.15 : clip === 'Eat' && b.s === 'grain' ? 1.8 : 1); if (!b.bed) b.y = 0;
      if (PUFF(a.k)) return this.kinds[a.k].put(b, a.size, a.c, a.leg, a.px > 26 && cn++ < (this.vr ? 3 : 8) && !this.low ? 0 : a.px > 7 ? 1 : 2);   // puch widać też z daleka
      this.kinds[a.k].put(b, a.size, a.c, a.leg, a.px > (this.vr ? 150 : 70) && i < (this.vr ? 4 : 9) && !this.low ? 0 : a.px > 26 ? 1 : 2); });
    let n = 0; const cream = this.v2 ??= new THREE.Color(0xf0c79c), dark = this.v3 ??= new THREE.Color(0xa8623a), gold = this.v4 ??= new THREE.Color(1.25, .58, .015); const nc = [0, 0]; const egg = (x, y, z, ry, e, big = 1, code) => { if (code && nc[+!!e] < 80) { const m = this.codeM[+!!e]; o.position.set(x, y, z); o.rotation.set(1.45, 0, ry); o.scale.setScalar(big); o.updateMatrix(); m.setMatrixAt(nc[+!!e]++, o.matrix); return; } o.position.set(x, y, z); o.rotation.set(1.45, 0, ry); o.scale.setScalar(big); o.updateMatrix(); this.eggM.setMatrixAt(n, o.matrix); this.eggM.setColorAt(n++, e === 2 ? gold : e ? dark : cream); };
    for (let i = 0; i < (main ? 0 : Math.min(nestAll(st), 15)); i++) { const c = i % 3, k = i / 3 | 0; egg(NEST.x + .02 + Math.cos(k * 1.9) * .037, (st.belt ? .632 : .534) + (k > 3 ? .034 : 0), COOP.z - .26 + c * .405 + Math.sin(k * 1.9) * .037, k, i >= st.nest); }
    st.inc.forEach((e, i) => { const w = st.incLevel > 1 ? 6 : 3, c = i % w, r = i / w | 0, X = (c - (w - 1) / 2) * .13, Z = r * .13 - .03, a = -.35; egg(this.incM.position.x + X * Math.cos(a) + Z * Math.sin(a), .494, HATCHERY.z - X * Math.sin(a) + Z * Math.cos(a), i + (e.k > .85 ? Math.sin(performance.now() / 60 + i) * .3 : 0), BREEDS[e.b].eco); });
    this.factory(dt, (...a) => { if (n < 396) egg(...a); });
    const L = this.lay ??= (() => { const S = [], g = []; for (let i = 0; i < 46; i++) { const a = i * 2.4, r = .055 + (i % 5) * .011; g.push([box(.003, .003, .075 + (i % 3) * .02), i % 3 ? 0xc9a65a : 0xa98544, M(Math.cos(a) * r, .008 + (i % 4) * .005, Math.sin(a) * r, (i % 3 - 1) * .12, -a + (i % 2 ? .4 : -.4))]); } const m = new THREE.InstancedMesh(merge(g), MAT, 60); m.frustumCulled = false; m.receiveShadow = true; this.s.add(m); return m; })();
    L.count = Math.min(60, st.grass.length); st.grass.forEach((e, i) => { const far = clamp(this.eye.distanceTo(this.v.set(e.x, 0, e.z)) / 7, 1, 1.7); if (e.g) { const k = far * 1.45; egg(e.x, .035 * k, e.z, performance.now() / 900, 2, k); } else egg(e.x, .03 * far, e.z, i, e.e, far); if (i < 60) { o.position.set(e.x, .012, e.z); o.rotation.set(0, i, 0); o.scale.setScalar(1.1 * far); o.updateMatrix(); L.setMatrixAt(i, o.matrix); } }); L.instanceMatrix.needsUpdate = true; if (this.botM && this.bot) { const p = this.bot, c = Math.cos(p.yaw), q = Math.sin(p.yaw); for (let i = 0; i < p.n; i++) { const u = (i % 3 - 1) * .06, v = -.12 + (i / 3 | 0) * .07; egg(p.x + u * c + v * q, .33, p.z - u * q + v * c, i); } } this.codeM.forEach((m, i) => { m.count = nc[i]; m.instanceMatrix.needsUpdate = true; }); this.eggM.count = n; this.eggM.instanceMatrix.needsUpdate = true; if (this.eggM.instanceColor) this.eggM.instanceColor.needsUpdate = true;
    this.grains = this.grains.filter(g => (g.life -= dt) > 0); this.grains.forEach((g, i) => { if (g.y > .015) g.y = Math.max(.015, g.y - dt * 3); o.position.set(g.x, g.y, g.z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); this.grainM.setMatrixAt(i, o.matrix); }); this.grainM.count = this.grains.length; this.grainM.instanceMatrix.needsUpdate = true;
    const f = st.trough / FEED.trough; this.food.visible = f > .01; this.food.scale.y = (.3 + f) * .72; this.food.position.y = .09 + f * .035;
    for (const k in this.folk) this.folk[k].begin(); this.staff(move ? dt : 0); this.robot(move ? dt : 0); this.drive(move ? dt : 0); for (const c of st.cust) this.person(c, move ? dt : 0); for (const k in this.folk) this.folk[k].end();
    for (const [id, p] of this.people) if (!st.cust.some(c => c.id === id)) this.people.delete(id);
    if (this.trip) { const t = this.trip; const q = performance.now(); t.k = Math.min(1, t.k + Math.min(120, q - (t.q || q)) / 1600); t.q = q; const e = t.k * t.k * (3 - 2 * t.k); for (const k in t.to) this.view[k] = t.from[k] + (t.to[k] - t.from[k]) * e; if (t.k >= 1) this.trip = null; }
    { const t = this.tour; if (t && st.dark !== undefined) this.leave(); this.coopM.visible = !(this.tour && this.tour.i < 0); this.halls.forEach((h, i) => h.visible = !(this.tour && this.tour.i === i)); }
    this.clouds.visible = this.view.zoom < 1.7; this.clouds.rotation.y += dt * .003; this.weather(dt); this.light(); if (!this.vr) this.place(); this.r.render(this.s, this.cam);
  }
  toScreen(x, y, z) { const v = this.v.set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h, v.z < 1]; }
  ground(px, py) { this.ray.setFromCamera({ x: px / this.w * 2 - 1, y: 1 - py / this.h * 2 }, this.cam); const p = this.ray.ray.intersectPlane(this.plane, new V3()); return p && onGrass(p.x, p.z) ? p : null; }
  // Co jest pod palcem? Szuka najbliższej rzeczy, z zapasem na grubość palca.
  pick(px, py) {
    const g = this.ground(px, py), v = this.view, ppm = this.h / (2 * Math.tan(this.cam.fov * Math.PI / 360) * this.eye.distanceTo(this.v.set(v.x, 0, v.z)));   // piksele na metr
    let best = null, bd = 1; const test = (x, y, z, r, hit) => { const [a, b, ok] = this.toScreen(x, y, z), d = Math.hypot(a - px, b - py) / r; if (ok && d < bd) { bd = d; best = hit; } }, size = (m, lo, hi) => Math.max(lo, Math.min(hi, m * ppm));
    for (const c of this.st.cust) if (c.s === 'wait') { const p = this.people.get(c.id); if (p) test(p.position.x, 1, p.position.z, size(.9, 18, 46), { k: 'guest', id: c.id }); }
    this.st.grass.forEach((e, i) => test(e.x, .06, e.z, size(.4, 16, 32), { k: 'egg', i }));
    if (nestAll(this.st) && !YARD.big) test(NEST.x, NEST.y, NEST.z, size(.8, 16, 46), { k: 'nest' });
    if (this.st.trough < FEED.trough - .3) test(TROUGH.x, .2, TROUGH.z, size(.65, 14, 38), { k: 'trough' });   // pełne karmidło nie łapie palca
    if (this.st.incLevel) test(HATCHERY.x, .5, HATCHERY.z, size(.55, 12, 36), { k: 'inc' });
    if (!best) for (const b of this.birds.values()) if (!b.h.pet && b.bed !== 'in') test(b.x, .28 * (b.y + 1), b.z, size(.2, 5, 24), { k: 'bird', b });          // pogłaskana już dziś kura też nie
    if (best || g) return best;   // na trawie nic innego nie przeszkadza
    if (this.st.ride && !this.st.trip) test(this.parkX(), .7, 5.3, size(1.6, 20, 60), { k: 'ride' }); if (this.st.crates) test(this.storeX(), .9, 4.7, size(1.3, 20, 60), { k: 'store' }); if (this.st.sorter) test(SORTER_AT.x, 1.5, SORTER_AT.z, size(3.6, 24, 120), { k: 'sorter' });
    if (YARD.big) test(MAIN.x, 1.5, MAIN.z, size(5, 24, 120), { k: 'main' }); this.st.halls.forEach((h, i) => { const c = HALL_AT(i); test(c.x, 1.5, c.z, size(5, 24, 120), { k: 'hall' }); });
    return best;
  }

}
