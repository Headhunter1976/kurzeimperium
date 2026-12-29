// MODELE 3D budowane w kodzie. 1 jednostka = 1 metr (ważne dla gogli).
const V3 = THREE.Vector3;
const COOP_SIZE = [{ w: 2.5, x: -.25 }, { w: 3.4, x: -.55 }, { w: 4, x: -.62 }, { w: 12, x: 3.865 }];   // szerokość kurnika i jego środek
// Składa wiele kształtów w jeden, z kolorem w wierzchołkach. Mniej pracy dla telefonu.
function merge(parts) {
  const P = [], N = [], C = [], col = new THREE.Color();
  for (const [geo, color, m] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (m) g.applyMatrix4(m);
    P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); col.set(color);
    for (let i = 0; i < g.attributes.position.count; i++) C.push(col.r, col.g, col.b);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return o;
}
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), ball = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b);
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
// Pory roku działają w jednym miejscu: zieleń zmienia barwę, a na wszystkim, co patrzy w niebo, kładzie się śnieg.
const YEAR = { snow: { value: 0 }, autumn: { value: 0 }, spring: { value: 0 }, dry: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -1, -1)) } };   // dry: wnętrza hal, w nich śnieg nie leży (środek x, z i połowy boków)
function seasonal(m) {
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uSnow: YEAR.snow, uAutumn: YEAR.autumn, uSpring: YEAR.spring, uDry: YEAR.dry });
    sh.vertexShader = 'varying vec3 vUp; varying vec3 vPos;\n' + sh.vertexShader.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n vUp = normalize(mat3(modelMatrix) * objectNormal);').replace('#include <begin_vertex>', '#include <begin_vertex>\n vPos = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = 'uniform float uSnow, uAutumn, uSpring; uniform vec4 uDry[8]; varying vec3 vUp; varying vec3 vPos;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float sn = uSnow; for (int i = 0; i < 8; i++) if (vPos.y < 2.25 && abs(vPos.x - uDry[i].x) < uDry[i].z && abs(vPos.z - uDry[i].y) < uDry[i].w) sn = 0.;
        vec3 c = diffuseColor.rgb; float leaf = smoothstep(1.05, 1.5, c.g / max(c.r, .02)) * smoothstep(1.4, 2.2, c.g / max(c.b, .02)), up = smoothstep(.35, .8, normalize(vUp).y);
        float n = .5 + .5 * sin(vPos.x * 1.7 + vPos.y * 2.3) * sin(vPos.z * 1.9 + vPos.y * 1.1), high = smoothstep(.5, 1.2, vPos.y), l = dot(c, vec3(.3, .6, .1));
        vec3 fall = mix(mix(vec3(.62, .5, .16), vec3(.75, .6, .14), n), mix(vec3(1.5, .42, .05), vec3(1.45, .85, .08), n), high) * l * 1.75;
        c = mix(c, fall, leaf * uAutumn * mix(.55, .95, high)); c = mix(c, c * vec3(1.04, 1.06, .95) + vec3(.01, .015, .0), leaf * uSpring);
        c = mix(c, vec3(.42, .5, .46) * (.5 + l), leaf * sn * .65); float sand = smoothstep(.06, .2, c.r - c.b) * step(.28, c.g);
        diffuseColor.rgb = mix(c, vec3(.8, .87, .96), up * sn * mix(.94, .5, sand)); }`);
  }; m.customProgramCacheKey = () => 'rok'; return m;
}
const MAT = seasonal(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 })), LIVE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });   // LIVE: ptaki i ludzie, bez śniegu
const GLOW = new THREE.MeshBasicMaterial({ color: 0xffcf73 });                       // szyby, wieczorem świecą
const glowing = parts => new THREE.Mesh(merge(parts), GLOW);
const solid = (parts, cast = true, mat = MAT) => { if (mat !== LIVE) return solidReal(parts, cast); const m = new THREE.Mesh(merge(parts), mat); m.castShadow = cast; m.receiveShadow = true; return m; };
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();

// --- Kura: przód to +z. Pióra białe, bo kolor daje się każdej kurze osobno. ---
function birdParts(cock) {
  const W = 0xffffff, D = 0xd8cec4, E = 0xb9ada2, gold = 0xf0a040, k = cock ? 1.5 : 1, tail = [];
  const body = new THREE.SphereGeometry(.15, 18, 13), p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {   // zad uniesiony, pierś pełna
    const z = p.getZ(i), y = p.getY(i);
    p.setXYZ(i, p.getX(i) * (z > 0 ? .95 : .95 + z * 1.6), y * .95 + (z < 0 ? z * z * 3.4 : -z * .1), z * 1.28);
  }
  body.computeVertexNormals();
  if (cock) {   // sierpówki koguta: wygięte, zielonkawe pióra
    for (const [r, x, c] of [[.17, -.03, 0x17302e], [.2, .015, 0x1f4b43], [.15, .04, 0x245c4e], [.12, -.012, 0x17302e], [.21, -.012, 0x122624]]) tail.push([new THREE.TorusGeometry(r, .02, 5, 12, 2.2), c, M(x, .1, -.17 - r * .55, 0, Math.PI / 2, 0, 1, 1, .8).multiply(M(0, 0, 0, 0, 0, .45))]);
    for (let i = -2; i <= 2; i++) tail.push([ball(1, 8, 6), i % 2 ? 0x1f4b43 : 0x17302e, M(i * .02, .1, -.2, -.7, 0, i * .12, .026, .12, .035)]);
  } else for (let i = -3; i <= 3; i++) tail.push([ball(1, 8, 6), i % 2 ? E : D, M(i * .017, .1 - Math.abs(i) * .006, -.195, -.72 + Math.abs(i) * .1, 0, i * .13, .024, .1, .03)]);
  const fluff = [[ball(1, 9, 7), cock ? 0xa0481e : 0xf4efe8, M(0, -.075, -.1, 0, 0, 0, .1, .07, .1)], [ball(1, 10, 8), cock ? gold : W, M(0, .045, .12, .5, 0, 0, .092, .1, .09)]];   // puch pod ogonem i kryza
  const wing = s => merge([[ball(1, 10, 8), cock ? 0x8c3a1c : D, M(s * .008, -.03, -.055, .2, 0, 0, .03, .078, .125)], ...[0, 1, 2, 3].map(i => [ball(1, 7, 5), cock ? (i % 2 ? 0x1f4b43 : 0x5a2412) : i % 2 ? D : E, M(s * .016, -.045 - i * .014, -.115 - i * .008, .32 + i * .1, 0, 0, .014, .026, .105 - i * .012)])]);
  return {
    body: merge([[body, W], ...fluff, ...tail]), wingL: wing(-1), wingR: wing(1),
    head: merge([[cyl(.04, .09, .17, 12), cock ? gold : W, M(0, .06, .02, .3)], [ball(.057, 14, 10), cock ? gold : W, M(0, .155, .052)], [ball(1, 8, 6), cock ? gold : W, M(0, .148, .088, 0, 0, 0, .036, .034, .03)]]),
    face: merge([...[0, 1, 2, 3].slice(cock ? 0 : 1).map(i => [ball(1, 8, 6), 0xd6281f, M(0, .212 + (cock ? .018 : 0) - Math.abs(i - 1.6) * .009, .095 - i * .028, 0, 0, 0, .011, cock ? .036 : .021, .018)]),
      [cone(.019, .055, 7), 0xf2a01e, M(0, .152, .133, 1.62)], [cone(.014, .036, 6), 0xd98a18, M(0, .14, .124, 1.75)], ...[-1, 1].flatMap(s => [[ball(1, 7, 6), 0xd6281f, M(s * .043, .158, .075, 0, 0, 0, .014, .022, .022)], [ball(.0125, 8, 6), 0xf6b93b, M(s * .05, .168, .078)], [ball(.0088, 7, 5), 0x120c0a, M(s * .0565, .168, .081)], [ball(.003, 5, 4), 0xffffff, M(s * .063, .172, .085)], [ball(1, 6, 5), 0xd6281f, M(s * .014, .108, .1, 0, 0, 0, .012, cock ? .034 : .022, .013)]])]),
    leg: merge([[cyl(.011, .012, .15, 6), 0xf0a52c, M(0, -.075, 0)], ...[-.5, 0, .5].map(a => [box(.013, .012, .075), 0xf0a52c, M(Math.sin(a) * .033, -.148, Math.cos(a) * .033, 0, a)]), [box(.012, .012, .035), 0xf0a52c, M(0, -.146, -.02)], [ball(1, 8, 6), cock ? 0xa0481e : 0xeee4da, M(0, .002, 0, 0, 0, 0, .042, .055, .05)]]),
  };
}
// Rysuje całe stado kilkoma poleceniami, więc później udźwignie setki kur.
class Flock {
  constructor(scene, p, max) { this.o = {};
    for (const [n, geo] of [['body', p.body], ['head', p.head], ['face', p.face], ['legL', p.leg], ['legR', p.leg], ['wingL', p.wingL], ['wingR', p.wingR]]) {
      if (!geo) continue; const m = new THREE.InstancedMesh(geo, LIVE, max); m.castShadow = n !== 'face'; m.frustumCulled = false; m.count = 0; scene.add(m); this.o[n] = m;
    }
    this.a = new THREE.Matrix4(); this.b = new THREE.Matrix4(); this.e = new THREE.Euler(); this.q = new THREE.Quaternion(); this.v = new V3(); this.s = new V3(); this.c = new THREE.Color();
  }
  part(n, i, x, y, z, rx, rz = 0) { this.b.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(rx, 0, rz)), this.s.set(1, 1, 1)); this.o[n].setMatrixAt(i, this.b.premultiply(this.a)); }
  put(i, b, size) {   // b: x, y, z, yaw, walk (faza kroku), peck 0-1, sit 0-1
    this.a.compose(this.v.set(b.x, b.y, b.z), this.q.setFromEuler(this.e.set(0, b.yaw, 0)), this.s.set(size, size, size));
    const w = b.moving ? Math.sin(b.walk) : 0, up = .27 - b.sit * .12;
    this.part('body', i, 0, up + Math.abs(w) * .012, 0, b.peck * .28, w * .05);
    const hy = up + .06 - b.peck * .1, hz = .12 + b.peck * .03 + (b.moving ? Math.sin(b.walk * 2) * .016 : 0);
    if (this.o.wingL) for (const [n, s] of [['wingL', -1], ['wingR', 1]]) { const f = b.flap || 0; this.part(n, i, s * .122, up + .055, .045 - b.peck * .02, b.peck * .28 - f * .25, s * (.06 + f * 1.5)); this.o[n].setColorAt(i, this.c.set(b.tint)); }
    this.part('head', i, 0, hy, hz, b.peck * 1.75); this.part('face', i, 0, hy, hz, b.peck * 1.75);
    this.part('legL', i, -.055, .152 - b.sit * .09, 0, w * .6); this.part('legR', i, .055, .152 - b.sit * .09, 0, -w * .6);
    this.o.body.setColorAt(i, this.c.set(b.tint)); this.o.head.setColorAt(i, this.c.set(b.head || b.tint)); const l = b.leg || [1, 1, 1]; this.c.setRGB(l[0], l[1], l[2]); this.o.legL.setColorAt(i, this.c); this.o.legR.setColorAt(i, this.c);
  }
  done(n) { for (const k in this.o) { const m = this.o[k]; m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
}
// Pisklę: te same wymiary co kura (potem jest pomniejszane), dlatego rusza się tak samo.
function chickParts() {
  const Y = 0xffd34d, L = 0xffe27a;
  return {
    body: merge([[ball(.165, 14, 10), Y, M(0, .03, 0, 0, 0, 0, 1, .98, 1.1)], ...[-1, 1].map(s => [ball(1, 8, 6), 0xf4be35, M(s * .15, .03, -.02, .3, 0, 0, .03, .07, .1)]), [cone(.05, .1, 8), Y, M(0, .08, -.18, -2)]]),
    head: merge([[ball(.125, 14, 10), L, M(0, .13, .03)]]),
    face: merge([[cone(.028, .07, 6), 0xf28a1e, M(0, .12, .165, 1.6)], ...[-1, 1].map(s => [ball(.02, 8, 6), 0x1a100a, M(s * .085, .155, .115)])]),
    leg: merge([[cyl(.014, .014, .15, 6), 0xf0932c, M(0, -.075, 0)], ...[-.5, 0, .5].map(a => [box(.018, .014, .08), 0xf0932c, M(Math.sin(a) * .035, -.148, Math.cos(a) * .035, 0, a)])]),
  };
}
// Inkubator: skrzynka z szybą i ciepłą żarówką
function makeIncubator(level) {
  const w = level > 1 ? 1.3 : .85, d = .55, p = [], wood = 0xd9a05a, dark = 0x8d5730;
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.push([box(.06, .3, .06), dark, M(x * (w / 2 - .05), .15, z * (d / 2 - .05))]);
  p.push([box(w, .06, d), dark, M(0, .32, 0)], [box(w, .1, d), wood, M(0, .39, 0)], [box(w, .38, .04), wood, M(0, .6, -d / 2 + .02)], [box(w + .06, .05, d + .06), 0xcf3324, M(0, .82, 0)], [box(w - .06, .04, d - .06), 0xf0cd6c, M(0, .45, 0)]);
  for (const s of [-1, 1]) p.push([box(.05, .4, d), wood, M(s * (w / 2 - .025), .61, 0)]);
  p.push([cyl(.03, .05, .06, 10), 0x55606a, M(0, .775, 0)], [cyl(.05, .05, .025, 14), 0xfff3dc, M(w / 2 - .14, .385, d / 2 + .01, Math.PI / 2)], [box(.008, .03, .01), 0xcf3324, M(w / 2 - .14, .392, d / 2 + .026, 0, 0, -.5)]);
  const g = solid(p), bulb = new THREE.Mesh(ball(.045), new THREE.MeshBasicMaterial({ color: 0xffd98a })); bulb.position.y = .72; g.add(bulb);
  const glow = new THREE.Mesh(box(w - .1, .36, .02), new THREE.MeshBasicMaterial({ color: 0xffb648, transparent: true, opacity: .35 })); glow.position.set(0, .62, -d / 2 + .06); g.add(glow);
  const glass = new THREE.Mesh(box(w - .08, .37, .012), new THREE.MeshLambertMaterial({ color: 0xd8f2ff, transparent: true, opacity: .2 })); glass.position.set(0, .61, d / 2 - .02); g.add(glass);
  return g;
}
function makeCoop(level = 0) {
  const p = [], wood = [0xd98f45, 0xcf843b, 0xe09a50, 0xc97d38], W = COOP_SIZE[level].w, D = 1.7, H = 1.25, y0 = .5;
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.push([box(.12, y0 + .1, .12), 0x7b4a28, M(x * (W / 2 - .1), y0 / 2, z * (D / 2 - .1))]);
  p.push([box(W + .1, .1, D + .1), 0x8d5730, M(0, y0, 0)]);
  const doorX = -.8 - COOP_SIZE[level].x, n = Math.round(W / .178), pw = W / n, wins = level ? level > 1 ? [doorX + .93, doorX + 1.76] : [doorX + 1.2] : [.55];
  for (let i = 0; i < n; i++) {   // deski przodu z otworem drzwi i oknem
    const x = -W / 2 + pw * (i + .5), c = wood[i % 4], z = D / 2;
    const gaps = Math.abs(x - doorX) < .3 ? [[.72, H]] : wins.some(w => Math.abs(x - w) < .36) ? [[0, .45], [.95, H]] : [[0, H]];
    for (const [a, b] of gaps) p.push([box(pw - .012, b - a, .05), c, M(x, y0 + .05 + (a + b) / 2, z)]);
    p.push([box(pw - .012, H, .05), shade(c, .9), M(x, y0 + .05 + H / 2, -z)]);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = -D / 2 + D / 9 * (i + .5), h = H + (D / 2 - Math.abs(z)) * .85; p.push([box(.05, h, D / 9 - .012), shade(wood[i % 4], .95), M(s * W / 2, y0 + .05 + h / 2, z)]); }
  p.push([box(W - .1, .05, D - .1), 0xe3b85c, M(0, y0 + .08, 0)], [box(W - .1, H, .03), 0x4a2a18, M(0, y0 + H / 2, -.2)]);
  const cr = 0xfff3dc;   // białe listwy
  for (const [w, h, x, y] of [[.07, .8, doorX - .32, .4], [.07, .8, doorX + .32, .4], [.72, .07, doorX, .77], ...wins.flatMap(w => [[.82, .06, w, .43], [.82, .06, w, .97], [.06, .56, w - .38, .7], [.06, .56, w + .38, .7], [.04, .5, w, .7]])]) p.push([box(w, h, .05), cr, M(x, y0 + .05 + y, D / 2 + .035)]);
  for (const s of [-1, 1]) p.push([box(.09, H, .09), cr, M(s * W / 2, y0 + .05 + H / 2, D / 2)]);
  // dach z gontów
  const rw = W + (level > 1 ? .3 : .5), rn = Math.round(rw / .23), slope = .7, len = 1.32, top = y0 + .05 + H + .74, red = [0xb23a22, 0xc2482a, 0xa5331e, 0xcf5732, 0xb84226];
  for (const s of [-1, 1]) {
    const R = new THREE.Matrix4().makeRotationX(s * slope).setPosition(0, top, 0);
    p.push([box(rw, .05, len), 0x6b4a33, R.clone().multiply(M(0, -.03, s * len / 2))], roofSide(rw, len, top, slope, s));
    for (let r = 0; r < 0; r++) for (let i = 0; i < rn; i++) p.push([box(rw / rn - .012, .035, .23), red[(i * 7 + r * 3 + (i * r) % 4) % 5], R.clone().multiply(M(-rw / 2 + rw / rn * (i + .5) , .012 + ((i * 5 + r) % 3) * .006, s * (.11 + r * .185), s * .09))]);
  }
  p.push([cyl(.055, .055, rw + .04, 10), 0x9a4a34, M(0, top + .06, 0, 0, 0, Math.PI / 2), 'plaster']);
  for (let i = 0; i < 2; i++) p.push([box(.34 - .0, .03, 1.35), 0xa8713f, M(doorX, .3, D / 2 + .62, .42)]);
  for (let i = 0; i < 6; i++) p.push([box(.34, .03, .035), 0x7b4a28, M(doorX, .53 - i * .092, D / 2 + .1 + i * .205, .42)]);
  // gniazda z boku, otwarte od przodu
  const nx = W / 2 + .36;
  p.push([box(.66, .05, 1.25), 0x8d5730, M(nx, .42, .15)], [box(.05, .5, 1.25), 0xc97d38, M(nx - .3, .66, .15)], [box(.72, .05, 1.36), 0x8f5a36, M(nx + .02, .98, .15, 0, 0, -.16)]);
  for (let i = 0; i < 4; i++) p.push([box(.6, .5, .04), 0xd98f45, M(nx, .66, -.46 + i * .405)]);
  for (let i = 0; i < 3; i++) p.push([cyl(.19, .16, .09, 12), 0xf0cd6c, M(nx + .04, .49, -.26 + i * .405)]);
  p.push([box(.05, .14, 1.25), 0xfff3dc, M(nx + .31, .49, .15)]);
  for (const z of [-.4, .7]) p.push([box(.08, .42, .08), 0x7b4a28, M(nx + .26, .21, z)]);
  const m = solid(p); m.add(glowing(wins.map(w => [box(.7, .46, .02), 0xffffff, M(w, y0 + .05 + .7, D / 2 - .06)]))); return m;
}
// Jajko w prawdziwej wielkości: 6 cm długości, 4,6 cm szerokości
const makeEgg = (a, b) => { const g = ball(.023, a, b), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * (1 - y * 5.7), y * 1.3, p.getZ(i) * (1 - y * 5.7)); } g.computeVertexNormals(); return g; };
const eggGeo = makeEgg(14, 10), eggLow = makeEgg(7, 5), SHELL = [0xf6d9b4, 0xe2a878, 0xefc79c, 0xf3e3cc], PALE = [0xf6e2c6, 0xf3dcb8, 0xf1d6ae, 0xf5e6d0], DARK = [0xb06a3c, 0xa8623a, 0xb87546, 0x9c5833];
function makeTrough() {
  return solid([[box(1.1, .04, .3), 0x9a6234, M(0, .1, 0)], [box(1.1, .16, .04), 0xb8773f, M(0, .16, .15, .25)], [box(1.1, .16, .04), 0xb8773f, M(0, .16, -.15, -.25)], ...[-1, 1].flatMap(s => [[box(.05, .24, .38), 0x7b4a28, M(s * .55, .13, 0)]])]);
}
function makeFence(x0, z0, x1, z1) {
  const p = [], L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), n = Math.round(L / .2);
  const at = (d, y, m) => M(x0 + (x1 - x0) * d, y, z0 + (z1 - z0) * d, 0, -a).multiply(m);
  for (let i = 0; i <= n; i++) { const h = .58 + (i * 7 % 3) * .02, c = i % 3 ? 0xf6e9d0 : 0xeadbbd; p.push([box(.11, h, .03), c, at(i / n, h / 2 + .04, M())], [box(.078, .078, .03), c, at(i / n, h + .04, M(0, 0, 0, 0, 0, Math.PI / 4))]); }
  for (const y of [.2, .46]) p.push([box(L, .06, .035), 0xd9c7a3, at(.5, y, M(0, 0, -.03))]);
  return solid(p);
}
function makeStall() {
  const g = solid([[box(1.1, .05, .5), 0xc98a4c, M(0, .72, 0)], ...[-1, 1].flatMap(x => [-1, 1].map(z => [box(.06, .72, .06), 0x8d5730, M(x * .48, .36, z * .18)])), [box(1.12, .3, .02), 0xcf3324, M(0, .58, .25)], [cyl(.17, .13, .12, 14), 0xb9803f, M(-.3, .81, 0)],
    ...Array.from({ length: 17 }, (_, i) => { const r = i < 10 ? .115 : i < 16 ? .062 : 0, a = i * (i < 10 ? .628 : 1.047); return [eggLow, SHELL[i * 7 % 4], M(-.3 + Math.cos(a) * r, .875 + (i < 10 ? 0 : i < 16 ? .02 : .035), Math.sin(a) * r, 1.3, i)]; })]);
  const c = document.createElement('canvas'); c.width = 256; c.height = 80; const x = c.getContext('2d'); x.fillStyle = '#fff3dc'; x.fillRect(0, 0, 256, 80); x.fillStyle = '#2c1a12'; x.font = '700 58px Fredoka,system-ui,sans-serif'; x.textAlign = 'center'; x.fillText('JAJKA', 128, 61);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(.8, .25), new THREE.MeshLambertMaterial({ map: tx })); s.position.set(0, .57, .262); g.add(s);
  return g;
}
const lathe = (pts, a = 0, b = Math.PI * 2, n = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n, a, b);
function makePerson(shirt, hat, lady, basket = true) {
  const g = new THREE.Group(), skin = 0xf3c19a, blush = 0xe99a80, denim = 0x3f5478, seed = (shirt >> 3) % 4, hair = [0x6b4226, 0xb9b2a8, 0x3a2820, 0x9a5a2c][seed], live = q => solid(q, true, LIVE), straw = hat === 0xe8cf8a, p = [];
  if (lady) p.push([lathe([[.31, .4], [.3, .46], [.235, .8], [.17, 1.02], [.19, 1.2], [.168, 1.36], [.06, 1.45]]), shirt], [lathe([[.318, .5], [.245, .8], [.18, 1.02]], -.75, 1.5, 10), 0xfffaf0], [lathe([[.198, 1.05], [.198, 1.24]], -.42, .84, 6), 0xfffaf0], [cyl(.178, .178, .045, 18), shade(shirt, .7), M(0, 1.02, 0)], [ball(1, 10, 8), 0xfffaf0, M(0, 1.42, .06, .4, 0, 0, .1, .025, .07)]);
  else p.push([lathe([[.19, .98], [.215, 1.1], [.2, 1.28], [.165, 1.4], [.06, 1.47]]), shirt], [lathe([[.1, .66], [.2, .72], [.222, .88], [.222, 1.04], [.206, 1.08]]), denim], [box(.23, .2, .03), denim, M(0, 1.16, .195, -.06)], ...[-1, 1].flatMap(q => [[box(.045, .3, .02), denim, M(q * .1, 1.33, .16, -.42)], [box(.045, .4, .02), denim, M(q * .08, 1.24, -.185, .16)], [ball(.014, 6, 5), 0xf2c14a, M(q * .09, 1.24, .215)]]), [box(.11, .08, .02), shade(denim, .85), M(0, 1.15, .214, -.06)]);
  p.push([cyl(.058, .066, .1, 12), skin, M(0, 1.49, 0)], [ball(.158, 20, 16), skin, M(0, 1.665, 0, 0, 0, 0, 1, 1.1, .98)], [ball(1, 10, 8), blush, M(0, 1.645, .16, 0, 0, 0, .027, .025, .028)], [new THREE.TorusGeometry(.045, .0075, 5, 10, 2.2), 0x8f2f26, M(0, 1.628, .163, .3, 0, Math.PI + .47)]);
  for (const q of [-1, 1]) p.push([ball(1, 10, 8), 0xffffff, M(q * .056, 1.7, .134, 0, q * .3, 0, .026, .032, .016)], [ball(1, 8, 6), 0x2a1a14, M(q * .056, 1.698, .148, 0, q * .3, 0, .0145, .019, .01)], [ball(.0045, 5, 4), 0xffffff, M(q * .056 + .006, 1.706, .158)], [box(.05, .011, .012), hair, M(q * .057, 1.75, .142, 0, q * .3, q * -.12)], [ball(1, 8, 6), blush, M(q * .092, 1.64, .112, 0, q * .7, 0, .026, .018, .008)], [ball(1, 8, 6), skin, M(q * .158, 1.665, 0, 0, 0, 0, .02, .036, .028)]);
  if (lady) p.push([ball(1, 16, 12), hair, M(0, 1.705, -.012, 0, 0, 0, .168, .165, .165)], [ball(.143, 16, 12), skin, M(0, 1.655, .03, 0, 0, 0, .98, 1.06, .95)], [ball(1, 16, 12), hat, M(0, 1.735, -.034, -.25, 0, 0, .176, .155, .17)], [ball(.05, 10, 8), hat, M(0, 1.6, -.17)], ...[-1, 1].map(q => [cone(.035, .11, 8), hat, M(q * .045, 1.545, -.185, .25, 0, q * .5)]));
  else { p.push([ball(1, 16, 12), hair, M(0, 1.69, -.02, 0, 0, 0, .166, .15, .165)], [ball(.146, 16, 12), skin, M(0, 1.655, .028, 0, 0, 0, .98, 1.05, .95)]); if (seed % 2 === 0) p.push(...[-1, 1].map(q => [ball(1, 8, 6), hair, M(q * .032, 1.628, .152, 0, 0, q * -.3, .036, .014, .014)]));
    if (straw) p.push([cyl(.27, .28, .022, 22), hat, M(0, 1.775, 0, -.06)], [lathe([[0, .15], [.09, .145], [.135, .1], [.155, 0]]), hat, M(0, 1.78, 0, -.06)], [cyl(.158, .16, .04, 20), 0xb5432c, M(0, 1.805, 0, -.06)]);
    else p.push([lathe([[0, .125], [.08, .115], [.14, .07], [.168, 0]]), hat, M(0, 1.775, -.005, -.08)], [ball(1, 12, 6), shade(hat, .8), M(0, 1.782, .15, .12, 0, 0, .115, .012, .1)], [ball(.014, 6, 5), shade(hat, .8), M(0, 1.9, -.015)]); }
  g.add(live(p));
  const leg = () => live(lady ? [[cyl(.06, .05, .3, 10), skin, M(0, -.42, 0)], [cyl(.056, .062, .16, 10), 0x7a4a30, M(0, -.57, 0)], [ball(1, 10, 7), 0x7a4a30, M(0, -.655, .05, 0, 0, 0, .062, .05, .115)]] : [[cyl(.088, .072, .5, 12), denim, M(0, -.24, 0)], [cyl(.082, .078, .24, 12), 0x4a5a3a, M(0, -.55, 0)], [ball(1, 10, 7), 0x3f4d32, M(0, -.65, .05, 0, 0, 0, .075, .055, .135)]]);
  g.legs = [-1, 1].map(q => { const l = leg(); l.position.set(q * .1, .7, 0); g.add(l); return l; });
  const cuff = shade(shirt, .82);
  g.arms = [-1, 1].map(q => { const a = live([[ball(.07, 10, 8), shirt], [cyl(.064, .054, .26, 10), shirt, M(0, -.13, 0)], [cyl(.056, .056, .035, 10), cuff, M(0, -.26, .004)], [cyl(.042, .036, .24, 10), skin, M(0, -.375, .028, -.2)], [ball(1, 10, 8), skin, M(0, -.51, .058, 0, 0, 0, .042, .052, .045)], [ball(1, 6, 5), skin, M(q * -.035, -.5, .075, 0, 0, 0, .014, .03, .016)],
      ...(q > 0 && basket ? [[lathe([[.1, 0], [.14, .13], [.128, .13], [.09, .02]]), 0xc08a48, M(0, -.76, .06)], [cyl(.1, .1, .02, 14), 0x9a6234, M(0, -.75, .06)], [new THREE.TorusGeometry(.128, .01, 5, 14, Math.PI), 0x9a6234, M(0, -.64, .06)], ...[0, 1, 2].map(e => [eggGeo, e ? 0xf6d9b4 : 0xe2a878, M(Math.cos(e * 2.1) * .05, -.66, .06 + Math.sin(e * 2.1) * .05, 1.2, e, 0, .8)])] : [])]); a.position.set(q * .225, 1.385, 0); a.rotation.z = q * .12; g.add(a); return a; });
  return g;
}
// Pojazdy: przód to +z
const wheel = (r, x, z, w = .04, y = r) => [[new THREE.TorusGeometry(r - w / 2, w / 2, 6, 20), 0x26211f, M(x, y, z, 0, Math.PI / 2)], [cyl(.03, .03, w + .02, 8), 0xb9c0c4, M(x, y, z, 0, 0, Math.PI / 2)], ...[0, 1, 2].map(i => [box(.008, r * 1.8, .008), 0xb9c0c4, M(x, y, z, i * 1.05)])];
const eggBox = (x, y, z, s = 1, eco) => [[box(.5 * s, .2 * s, .36 * s), 0xc98a4c, M(x, y, z)], [box(.44 * s, .02, .3 * s), 0xf0cd6c, M(x, y + .1 * s, z)], ...Array.from({ length: 35 }, (_, i) => [eggLow, eco === undefined ? SHELL[i * 5 % 4] : (eco ? DARK : PALE)[i * 5 % 4], M(x + (i % 7 - 3) * .06 * s, y + .125 * s, z + ((i / 7 | 0) - 2) * .057 * s, 1.35, i, 0, s, s, s)])];
// Szyld z nazwą marki gracza
function brandSign(brand, w, h) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const x = c.getContext('2d'), col = '#' + BRAND_COLORS[brand.color].toString(16).padStart(6, '0'), H = c.height, t = brand.name || 'Moje jajka';
  x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 512, H); x.fillStyle = col; x.fillRect(0, H * .86, 512, H * .14); x.beginPath(); x.ellipse(70, H * .45, H * .24, H * .32, 0, 0, 7); x.fill(); x.fillStyle = '#ffb71f'; x.beginPath(); x.arc(70, H * .5, H * .12, 0, 7); x.fill();
  let f = H * .5; x.fillStyle = '#2c1a12'; x.textBaseline = 'middle'; do { x.font = `700 ${f}px Fredoka,system-ui,sans-serif`; f -= 2; } while (x.measureText(t).width > 355 && f > 10); x.fillText(t, 135, H * .45);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tx }));
}
function makeSorter(brand) {
  const p = [], col = BRAND_COLORS[brand.color], wall = 0xfff4dc, W = 7, D = 4.6, H = 2.7;
  p.push([box(9, .1, 8), 0x7a5230, M(0, 0, .8)], [box(9, .06, 8), 0xcdbfa4, M(0, .06, .8)], [box(W, H, D), wall, M(0, .1 + H / 2, -.8)], [box(W + .3, .3, D + .3), col, M(0, H + .2, -.8)], [box(W + .1, .25, D + .1), 0xb5aaa0, M(0, .22, -.8)]);
  for (let i = 0; i < 5; i++) p.push([box(1.05, .12, D + .1), i % 2 ? 0xf6f1e4 : 0x9ec5d6, M(-2.7 + i * 1.35, H + .4, -.8, .0)]);
  for (const x of [-2.1, 0, 2.1]) { p.push([box(1.5, 1.7, .08), 0xd9dee0, M(x, 1, 1.52)], ...[0, 1, 2, 3].map(k => [box(1.5, .03, .1), 0xa9b4b9, M(x, .5 + k * .38, 1.53)]), [box(1.7, .1, .7), col, M(x, 1.98, 1.8, .18)], [box(1.4, .28, .4), 0x55504a, M(x, .24, 1.75)]); }
  for (let i = 0; i < 4; i++) p.push(...eggBox(-3.6 + (i % 2) * .55, .22 + (i > 1 ? .22 : 0), 3.4, 1.05)); p.push([cyl(.05, .05, 3.4, 8), 0x7d8a90, M(3.7, 1.7, 3.6)], [box(.9, .55, .03), col, M(3.24, 3.05, 3.6)]);
  const g = solid(p), s = brandSign(brand, 4.6, .95); s.position.set(0, H + .95, 1.62); g.add(s, solid([[box(4.8, 1.12, .08), 0x2c1a12, M(0, H + .95, 1.56)]])); return g;
}
// ROWER Z PRZYCZEPKĄ. Wymiary w metrach, przód to +z. Koła i korba obracają się osobno.
function makeBike() {
  const green = 0x1f4d3a, cream = 0xeee0c0, chrome = 0xd9dcdf, steel = 0x9aa0a5, rubber = 0x1b1918, hide = 0x7a4220, wood = 0xa9713f;
  const bar = (a, b, r, c, k = 'lak', n = 12, r2 = r) => { const A = new V3(...a), B = new V3(...b), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize()); return [cyl(r2, r, A.distanceTo(B), n), c, new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), q, new V3(1, 1, 1)), k]; };
  const tor = (R, r, a = 8, b = 48, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, a, b, arc), T = (x, y, z, rz = 0, sx = 1) => M(x, y, z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationZ(rz)).multiply(new THREE.Matrix4().makeScale(1, 1, sx));
  const tube = (pts, r, c, k, n = 40) => [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), n, r, 8), c, null, k];
  const both = f => [f(-1), f(1)].flatMap(r => r[0].isBufferGeometry ? [r] : r);
  // koło: opona, jasny bok, obręcz, piasta i szprychy krzyżowane jak w prawdziwym
  const wheel = (R, w, spokes, tr) => {
    const p = [[tor(R - tr, tr), rubber, T(0, 0, 0), 'rubber'], [tor(R - tr * 1.9, tr * .72), 0xc9ad7c, T(0, 0, 0, 0, 1.15), 'rubber'], [tor(R - tr * 2.7, tr * .62), chrome, T(0, 0, 0, 0, 1.25), 'chrome'], [cyl(.017, .017, w, 14), chrome, M(0, 0, 0, 0, 0, Math.PI / 2), 'chrome'], ...both(s => [[cyl(.031, .031, .005, 16), chrome, M(s * w * .36, 0, 0, 0, 0, Math.PI / 2), 'chrome'], [cyl(.009, .009, .02, 8), steel, M(s * (w / 2 + .008), 0, 0, 0, 0, Math.PI / 2), 'chrome']])];
    for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2, s = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? 1 : -1) * 1.15, r = R - tr * 2.7; p.push(bar([s * w * .36, Math.cos(b) * .028, Math.sin(b) * .028], [0, Math.cos(a) * r, Math.sin(a) * r], .0014, 0xe4e6e8, 'chrome', 4)); }
    return solid(p);
  };
  const R = .345, rear = [0, R, -.53], front = [0, R, .56], bb = [0, .29, -.08], g = new THREE.Group(), p = [];
  // rama
  p.push(bar([0, .655, .412], [0, .85, .352], .021, green), bar([0, .665, .409], [0, .69, .401], .025, chrome, 'chrome'), bar([0, .825, .36], [0, .85, .352], .025, chrome, 'chrome'), bar([0, .80, .36], [0, .755, -.215], .0145, green), bar(bb, [0, .69, .398], .0165, green), bar(bb, [0, .79, -.225], .0155, green), bar([0, .79, -.225], [0, .865, -.247], .0125, chrome, 'chrome'), bar([-.04, .29, -.08], [.04, .29, -.08], .024, green),
    ...both(s => [bar([s * .02, .29, -.1], [s * .058, R, -.53], .0095, green), bar([s * .012, .75, -.215], [s * .058, R, -.53], .0085, green), tube([[s * .03, .655, .415], [s * .05, .6, .43], [s * .053, .45, .478], [s * .052, R, .56]], .0115, green, 'lak', 14)]), [box(.085, .03, .04), chrome, M(0, .655, .413, -.3), 'chrome']);
  // błotniki z podpórkami
  const fender = (z, a, b) => { const q = tor(R + .022, .03, 8, 34, b - a); return [q, cream, T(0, R, z, a, .95), 'lak']; };
  p.push(fender(.56, .52, 2.35), fender(-.53, .35, 3.25), ...both(s => [bar([s * .058, R, .56], [s * .03, R + Math.sin(2.2) * .36, .56 - Math.cos(2.2) * .36 - .42], .0025, chrome, 'chrome', 5), bar([s * .058, R, -.53], [s * .03, R + .13, -.53 - .345], .0025, chrome, 'chrome', 5)]));
  // siodełko na sprężynach
  p.push([ball(1, 22, 14), hide, M(0, .893, -.3, 0, 0, 0, .088, .03, .088), 'hide'], [ball(1, 18, 12), hide, M(0, .899, -.2, .05, 0, 0, .042, .024, .125), 'hide'], ...both(s => [0, 1, 2, 3].map(i => [tor(.017, .0032, 5, 14), chrome, M(s * .05, .828 + i * .013, -.335, Math.PI / 2), 'chrome'])), bar([0, .845, -.24], [0, .87, -.2], .01, steel, 'chrome'));
  // kierownica, chwyty, dzwonek, hamulce
  p.push(bar([0, .85, .352], [0, 1, .306], .0125, chrome, 'chrome'), bar([0, .985, .31], [0, 1, .36], .014, chrome, 'chrome'), tube([[-.262, 1.07, .18], [-.26, 1.075, .29], [-.2, 1.07, .375], [-.08, 1.01, .372], [0, 1, .36], [.08, 1.01, .372], [.2, 1.07, .375], [.26, 1.075, .29], [.262, 1.07, .18]], .0105, chrome, 'chrome', 60),
    ...both(s => [bar([s * .262, 1.069, .165], [s * .2615, 1.075, .28], .0165, hide, 'hide', 12), bar([s * .262, 1.069, .16], [s * .262, 1.069, .166], .019, hide, 'hide', 12), tube([[s * .25, 1.055, .3], [s * .253, 1.035, .25], [s * .258, 1.03, .19]], .004, chrome, 'chrome', 10), tube([[s * .245, 1.06, .31], [s * .16, 1.02, .47], [s * .05, .9, .44], [s * .02, .72, .42]], .003, rubber, 'rubber', 18)]), [ball(.021, 12, 8), chrome, M(.15, 1.075, .37, 0, 0, 0, 1, .75, 1), 'chrome']);
  // lampa i wiklinowy koszyk
  p.push([lathe([[.012, -.03], [.03, -.012], [.036, .012], [.034, .018]], 0, Math.PI * 2, 18), chrome, M(0, .69, .475, Math.PI / 2), 'chrome'], [ball(.032, 12, 8), 0xfff2c4, M(0, .69, .487, 0, 0, 0, 1, 1, .35), 'lak'], bar([0, .665, .43], [0, .685, .47], .006, steel, 'chrome'));
  const K = [0, .79, .555]; for (let i = 0; i < 9; i++) { const u = i / 8, w = .125 + u * .035, d = .095 + u * .03; p.push([tor(1, .05, 5, 30), i === 8 ? 0x9a6a35 : i % 2 ? 0xc79a5b : 0xb68748, M(K[0], K[1] + u * .17, K[2], Math.PI / 2, 0, 0, w, d, i === 8 ? .2 : .16), 'hide']); }
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; p.push(bar([Math.cos(a) * .123, K[1] - .005, K[2] + Math.sin(a) * .093], [Math.cos(a) * .16, K[1] + .175, K[2] + Math.sin(a) * .125], .0042, 0xa87a40, 'hide', 5)); }
  p.push([cyl(.123, .118, .008, 24), 0xa87a40, M(K[0], K[1] - .004, K[2], 0, 0, 0, 1, 1, .77), 'hide'], ...both(s => bar([s * .06, .795, .5], [s * .045, 1, .368], .004, chrome, 'chrome', 6)));
  // bagażnik, osłona łańcucha, łańcuch, odblask
  p.push(...both(s => [bar([s * .055, .755, -.3], [s * .055, .755, -.78], .005, chrome, 'chrome', 6), bar([s * .055, .755, -.7], [s * .06, R, -.53], .0045, chrome, 'chrome', 6)]), ...[-.36, -.5, -.64, -.78].map(z => bar([-.055, .755, z], [.055, .755, z], .0045, chrome, 'chrome', 6)), [cyl(.02, .02, .012, 14), 0xb3170f, M(0, .745, -.788, Math.PI / 2), 'lak'],
    [box(.005, .062, .33), green, M(.052, .345, -.265, .12), 'lak'], [cyl(.088, .088, .005, 26), green, M(.052, .29, -.08, 0, 0, Math.PI / 2), 'lak'], bar([.047, .377, -.08], [.047, .372, -.53], .004, 0x4c4640, 'chrome', 5), bar([.047, .203, -.08], [.047, .318, -.53], .004, 0x4c4640, 'chrome', 5), [cyl(.032, .032, .012, 16), 0x6a645d, M(.047, R, -.53, 0, 0, Math.PI / 2), 'chrome']);
  // dyszel i przyczepka z desek
  p.push(tube([[-.07, R, -.53], [-.1, .35, -.66], [-.08, .33, -.86], [0, .32, -1.0]], .011, green, 'lak', 20), [ball(.018, 10, 8), chrome, M(-.07, R, -.545), 'chrome']);
  const Z = -1.43, W = .56, D = .9; for (let i = 0; i < 6; i++) p.push([box(.088, .018, D), i % 2 ? wood : 0x9b6536, M(-W / 2 + .047 + i * .0935, .335, Z)]);
  for (const y of [.385, .465, .545]) p.push(...both(s => [[box(.016, .07, D), y > .5 ? 0xb67d48 : wood, M(s * (W / 2 + .008), y, Z)], [box(W + .03, .07, .016), y > .5 ? 0x9b6536 : 0xb67d48, M(0, y, Z + s * (D / 2 + .008))]]));
  p.push(...both(s => [-1, 1].flatMap(t => [[box(.035, .27, .035), 0x7b4a28, M(s * (W / 2 - .012), .455, Z + t * (D / 2 - .012))], [box(.004, .24, .05), 0x3a3633, M(s * (W / 2 + .018), .465, Z + t * (D / 2 - .02)), 'chrome'], [box(.05, .24, .004), 0x3a3633, M(s * (W / 2 - .02), .465, Z + t * (D / 2 + .018)), 'chrome']])), [box(.04, .035, D + .1), 0x3a3633, M(0, .308, Z), 'lak'], bar([-.37, .25, Z], [.37, .25, Z], .012, steel, 'chrome'), ...[-1, 1].map(s => [box(.03, .07, .05), 0x3a3633, M(s * .22, .285, Z), 'lak']));
  for (let i = 0; i < 60; i++) p.push([box(.004, .004, .1 + (i % 4) * .03), i % 3 ? 0xcfac5e : 0xb08c45, M(-.24 + (i * .37 % 1) * .48, .35 + (i % 5) * .007, Z - .4 + (i * .61 % 1) * .8, (i % 3 - 1) * .2, i * 1.7), 'hide']);
  g.add(solid(p));
  const wh = (R, w, n, tr, x, y, z) => { const m = wheel(R, w, n, tr); m.position.set(x, y, z); g.add(m); return m; };
  g.spin = [[wh(R, .1, 32, .017, ...front), R], [wh(R, .1, 32, .017, ...rear), R], [wh(.25, .07, 20, .016, -.36, .25, Z), .25], [wh(.25, .07, 20, .016, .36, .25, Z), .25]];
  // korba z pedałami: lewa u góry przy kącie 0
  const c = [[cyl(.012, .012, .15, 10), steel, M(0, 0, 0, 0, 0, Math.PI / 2), 'chrome'], [tor(.082, .005, 6, 36), chrome, T(.047, 0, 0), 'chrome'], ...[0, 1, 2, 3, 4].map(i => bar([.047, 0, 0], [.047, Math.cos(i * 1.257) * .08, Math.sin(i * 1.257) * .08], .005, chrome, 'chrome', 6)), ...both(s => [bar([s * .07, 0, 0], [s * .075, s * .165, 0], .0085, chrome, 'chrome', 8), bar([s * .075, s * .165, 0], [s * .165, s * .165, 0], .005, steel, 'chrome', 6)])];
  g.crank = solid(c); g.crank.position.set(...bb); g.add(g.crank); g.pedals = [1, -1].map(s => { const m = solid([[box(.085, .006, .012), steel, M(0, .012, .034), 'chrome'], [box(.085, .006, .012), steel, M(0, .012, -.034), 'chrome'], [box(.02, .02, .075), rubber, M(-.03, 0, 0), 'rubber'], [box(.02, .02, .075), rubber, M(.03, 0, 0), 'rubber']]); m.position.set(s * .12, s * .165, 0); g.crank.add(m); return m; });
  g.stand = solid([bar([-.045, .315, -.2], [-.17, .008, -.24], .008, chrome, 'chrome', 8), [ball(.014, 8, 6), rubber, M(-.17, .012, -.24), 'rubber']]); g.add(g.stand);
  g.load = solid([...eggBox(0, .46, Z + .21), ...eggBox(0, .46, Z - .21)]); g.add(g.load);
  g.traverse(m => m.isMesh && (m.castShadow = true)); return g;
}
function makeRide(level, brand) {
  if (!level) return null;
  if (level === 2) return new THREE.Group();   // pickup rysuje się razem z postaciami
  if (level === 4) {   // ciężarówka z logo
    const col = BRAND_COLORS[brand.color], g = solid([[box(2.1, 2.2, 5), 0xfffaf0, M(0, 1.95, -.9)], [box(2.14, .2, 5.04), col, M(0, .95, -.9)], [box(2, 1.9, 1.5), col, M(0, 1.45, 2.5)], [box(1.75, .75, .05), 0x7fb4cc, M(0, 1.85, 3.26)], [box(1.9, .25, .12), 0x55504a, M(0, .55, 3.28)], [box(1.4, .16, 6.4), 0x3c3733, M(0, .62, 0)], ...[-1, 1].flatMap(x => [[box(.05, .6, .7), 0x7fb4cc, M(x * 1, 1.9, 2.65)], [cyl(.11, .11, .05, 12), 0xfff0b0, M(x * .7, .9, 3.27, Math.PI / 2)], ...[-2.5, -1.5, 2.4].flatMap(z => [[cyl(.45, .45, .28, 18), 0x26211f, M(x * .92, .45, z, 0, 0, Math.PI / 2)], [cyl(.22, .22, .31, 12), 0xd5d5d0, M(x * .92, .45, z, 0, 0, Math.PI / 2)]])])]);
    for (const s of [-1, 1]) { const b = brandSign(brand, 4.4, 1.25); b.position.set(s * 1.065, 2.05, -.9); b.rotation.y = s * Math.PI / 2; g.add(b); } return g;
  }
  if (level === 1) return makeBike();
  if (level === 3) {   // dostawczak
    const c = 0xfff3dc, r = 0xcf3324, w = 0x7fb4cc;
    return solid([[box(1.8, 1.6, 2.9), c, M(0, 1.35, -.7)], [box(1.82, .22, 2.92), r, M(0, .8, -.7)], [box(1.7, .7, 1.3), r, M(0, .8, 1.4)], [box(1.6, .7, .95), r, M(0, 1.45, 1.15)], [box(1.45, .5, .05), w, M(0, 1.47, 1.64)], ...[-1, 1].flatMap(x => [[box(.05, .45, .7), w, M(x * .8, 1.48, 1.15)], [cyl(.1, .1, .04, 12), 0xfff0b0, M(x * .6, .8, 2.06, Math.PI / 2)], [eggGeo, 0xe2a878, M(x * .91, 1.6, -.7, 0, 0, 0, 1.2, 6.5, 6.5)], ...[-1.4, 1.35].flatMap(z => [[cyl(.36, .36, .22, 16), 0x26211f, M(x * .82, .36, z, 0, 0, Math.PI / 2)], [cyl(.18, .18, .25, 12), 0xd5d5d0, M(x * .82, .36, z, 0, 0, Math.PI / 2)]])]), [box(1.7, .12, 4), 0x55504a, M(0, .5, 0)]]);
  }
  const c = 0x3b7f8c, w = 0xd6ecf2;
  return solid([[box(1.5, .5, 3.6), c, M(0, .58, 0)], [box(1.36, .5, 2.3), w, M(0, 1.05, -.45)], [box(1.42, .06, 2.4), c, M(0, 1.33, -.45)], ...[-1.55, -.45, .68].flatMap(z => [-1, 1].map(s => [box(.06, .5, .1), c, M(s * .68, 1.06, z)])), [box(1.52, .1, 3.7), 0xc9c4b8, M(0, .4, 0)],
    ...[-1, 1].flatMap(x => [[cyl(.09, .09, .04, 12), 0xfff0b0, M(x * .52, .66, 1.81, Math.PI / 2)], [box(.2, .12, .03), 0xcf3324, M(x * .55, .68, -1.81)], ...[-1.1, 1.15].flatMap(z => [[cyl(.31, .31, .2, 16), 0x26211f, M(x * .7, .31, z, 0, 0, Math.PI / 2)], [cyl(.16, .16, .22, 12), 0xd5d5d0, M(x * .7, .31, z, 0, 0, Math.PI / 2)]])]),
    ...[-1, 1].map(x => [box(.05, .05, 2), 0x55606a, M(x * .5, 1.4, -.45)]), ...eggBox(-.3, 1.52, -.1, 1.1), ...eggBox(.3, 1.52, -.1, 1.1), ...eggBox(-.3, 1.52, -.75, 1.1), ...eggBox(.3, 1.52, -.75, 1.1)]);
}
// Taśma na jajka wzdłuż zadanych punktów
function makeBelt(points) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new V3(...p)), false, 'catmullrom', .12), len = curve.getLength(), n = Math.ceil(len / .22), p = [];
  for (let i = 0; i < n; i++) {
    const a = curve.getPointAt(i / n), b = curve.getPointAt((i + 1) / n), c = a.clone().add(b).multiplyScalar(.5), yaw = Math.atan2(b.x - a.x, b.z - a.z), at = m => M(c.x, c.y, c.z, 0, yaw).multiply(m);
    p.push([box(.3, .03, .24), i % 2 ? 0x3f8f84 : 0x37847a, at(M())], ...[-1, 1].map(s => [box(.025, .09, .25), 0xf3ead6, at(M(s * .165, .02, 0))]));
    if (i % 7 === 3) p.push(...[-1, 1].map(s => [box(.035, c.y, .035), 0x7d8a90, at(M(s * .15, -c.y / 2, 0))]));
  }
  const g = solid(p); g.curve = curve; g.len = len; return g;
}
// Prosta kura do wielkich stad: mało trójkątów, bo widać ją z daleka
const farHen = merge([[new THREE.SphereGeometry(.16, 7, 5), 0xffffff, M(0, .27, 0, 0, 0, 0, .9, .9, 1.25)], [cone(.075, .22, 5), 0xffffff, M(0, .4, .13, .25)], [cone(.08, .2, 4), 0xe4dad0, M(0, .38, -.19, -.9)], [box(.02, .05, .07), 0xd6281f, M(0, .535, .15)], [cone(.02, .05, 4), 0xf2a01e, M(0, .47, .21, 1.6)], ...[-1, 1].map(s => [box(.018, .14, .018), 0xf0a52c, M(s * .05, .07, 0)])]);
const HALL_AT = i => i < 3 ? { x: 3.5, z: -12 - i * 9 } : { x: -16.55, z: -21 - (i - 3) * 9 };
const flip = i => i > 2 ? -1 : 1;   // hale po lewej są lustrzanym odbiciem prawych
const SORTER_AT = { x: -11.9, z: -.4 };
// Wybieg hali eko: 40 na 8 metrów, na zewnątrz od środka farmy
function makePasture(i) {
  const s = i < 3 ? 1 : -1, x0 = s * 7.35, g = solid([[box(40, .1, 8), 0x7a5230, M(x0 + s * 20, 0, .5)], [box(40, .06, 8), 0x82b846, M(x0 + s * 20, .06, .5)], ...[6, 15, 24, 33].flatMap((d, k) => [[cyl(.07, .12, 1.1), 0x7a4e30, M(x0 + s * d, .6, k % 2 ? -1.6 : 2.2)], [new THREE.IcosahedronGeometry(.85, 1), 0x4f8f3c, M(x0 + s * d, 1.75, k % 2 ? -1.6 : 2.2)], [new THREE.IcosahedronGeometry(.5, 1), 0x79b34d, M(x0 + s * d - .2, 2.25, (k % 2 ? -1.6 : 2.2) + .2)]])]);
  const a = x0, b = x0 + s * 40; g.add(makeFence(Math.min(a, b), 4.35, Math.max(a, b), 4.35), makeFence(Math.min(a, b), -3.4, Math.max(a, b), -3.4), makeFence(b, -3.4, b, 4.35)); return g;
}
function makeHall(i) {
  const W = 12, D = 4.4, H = 1.9, p = [], wall = 0xfff0d2, trim = 0xffffff, roof = 0x4f7f8f, door = 0xf0a92c;
  p.push([box(14.6, .1, 8), 0x7a5230, M(0, .0, .5)], [box(14.6, .06, 8), 0x86b84a, M(0, .06, .5)], [box(W + .2, .22, D + .2), 0xa9a39a, M(0, .2, -1)], [box(W, H, D), wall, M(0, .3 + H / 2, -1)]);
  for (let k = 0; k < 9; k++) {   // okna z ciepłym światłem i otwarte klapy
    const x = -W / 2 + .75 + k * 1.31, z = D / 2 - 1; if (k === 6) { p.push([box(1, 1.65, .08), door, M(x, 1.12, z + .02)], [box(.06, 1.65, .1), trim, M(x, 1.12, z + .03)], [box(1.14, .08, .1), trim, M(x, 1.98, z + .03)]); continue; }
    p.push([box(1.06, .62, .06), trim, M(x, 1.72, z + .01)], [box(.04, .5, .1), trim, M(x, 1.72, z + .01)], [box(1, .56, .05), 0x5a3a22, M(x, .74, z + .01)], [box(1, .04, .52), door, M(x, 1.1, z + .25, .45)], [box(.7, .03, .55), 0xa8713f, M(x, .28, z + .28, .5)]);
  }
  const top = .3 + H + 1.15, len = 2.86, slope = .47;
  for (const s of [-1, 1]) {
    const R = new THREE.Matrix4().makeRotationX(s * slope).setPosition(0, top, -1); p.push([box(W + .7, .09, len), s > 0 ? roof : shade(roof, .85), R.clone().multiply(M(0, 0, s * len / 2))]);
    for (let k = 0; k <= 20; k++) p.push([box(.06, .05, len), shade(roof, s > 0 ? 1.14 : .95), R.clone().multiply(M(-W / 2 - .3 + k * (W + .6) / 20, .06, s * len / 2))]);
    for (let k = 0; k < 4; k++) p.push([box(1.1, .05, 1), 0xfff3cf, R.clone().multiply(M(-4.2 + k * 2.8, .09, s * 1.35))]);
  }
  const tri = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, 1.12)]);
  p.push([new THREE.ExtrudeGeometry(tri, { depth: W, bevelEnabled: false }), wall, M(-W / 2, .3 + H, -1, 0, Math.PI / 2)], [box(W + .75, .12, .3), trim, M(0, top + .05, -1)]);
  for (let k = 0; k < 5; k++) p.push([cyl(.14, .14, .4, 10), 0xaeb8bd, M(-4.8 + k * 2.4, top + .28, -1)], [cone(.24, .16, 10), 0x8d999f, M(-4.8 + k * 2.4, top + .55, -1)]);
  // silos na paszę
  const sx = W / 2 + .85; p.push([cyl(.62, .62, 2.3, 18), 0xd5dbdd, M(sx, 2.05, .7)], [cone(.68, .55, 18), door, M(sx, 3.47, .7)], [cyl(.62, .16, .6, 18), 0xaeb8bd, M(sx, .62, .7)]);
  for (let k = 0; k < 6; k++) p.push([cyl(.635, .635, .035, 18), 0xa4afb4, M(sx, 1.1 + k * .38, .7)]); for (const a of [.8, 2.4, 3.9, 5.5]) p.push([box(.07, 1, .07), 0x7d8a90, M(sx + Math.cos(a) * .5, .55, .7 + Math.sin(a) * .5)]);
  // stół do pakowania na końcu taśmy
  p.push([box(1.3, .06, .8), 0xc98a4c, M(-2.6, .78, 3.4)], ...[-1, 1].flatMap(a => [-1, 1].map(b => [box(.07, .75, .07), 0x8d5730, M(-2.6 + a * .55, .4, 3.4 + b * .3)])), ...eggBox(-2.35, .92, 3.4, .9));
  const glow = []; for (let k = 0; k < 9; k++) if (k !== 6) glow.push([box(.94, .5, .085), 0xffffff, M(-W / 2 + .75 + k * 1.31, 1.72, D / 2 - .99)]);
  const g = solid(p), c = HALL_AT(i), f = makeFence(-7, 4.35, 7, 4.35); g.add(f);
  g.belt = makeBelt([[-5.95, .95, -.4], [-6.75, .95, -.4], [-6.75, .9, .6], [-6.75, .86, 3.4], [-6.2, .85, 3.4], [-3.2, .85, 3.4]]); g.add(g.belt, glowing(glow)); g.position.set(c.x, 0, c.z);
  return g;
}
const makeCrates = level => level ? solid(Array.from({ length: Math.min(6, level * 3) }, (_, i) => eggBox((i % 3 === 2 ? .28 : (i % 3) * .56) + 0, .12 + (i % 3 === 2 ? .22 : 0), (i / 3 | 0) * .42)).flat()) : null;
function makeTree(s, c1, c2) {
  const p = [[cyl(.09, .16, 1.3), 0x7a4e30, M(0, .65, 0)]];
  for (const [x, y, z, r, c] of [[0, 1.9, 0, .85, c1], [.5, 1.6, .2, .55, c1], [-.5, 1.65, -.1, .6, c1], [-.12, 2.35, .15, .6, c2], [.25, 2.05, .45, .45, c2]]) p.push([new THREE.IcosahedronGeometry(r, 2), c, M(x, y, z)]);
  const m = solid(p); m.scale.setScalar(s); return m;
}
function makeHouse() {
  const p = [[box(5, 2.6, 4), 0xfff1d6, M(0, 1.3, 0)], [box(5.1, .3, 4.1), 0xb9a184, M(0, .15, 0)], [box(.9, 1.9, .1), 0x1f5f6b, M(-1, 1.05, 2.02)], [box(.5, 1.5, .5), 0xa5533a, M(1.3, 4.4, -.4)]];
  for (const x of [.4, 1.6]) p.push([box(.95, 1, .08), 0xffffff, M(x, 1.6, 2.02)], [box(.06, .85, .12), 0xffffff, M(x, 1.6, 2.04)]);
  const g = new THREE.Shape([new THREE.Vector2(-2, 0), new THREE.Vector2(2, 0), new THREE.Vector2(0, 1.7)]);
  p.push([new THREE.ExtrudeGeometry(g, { depth: 5, bevelEnabled: false }), 0xf6e3c0, M(-2.5, 2.6, 0, 0, Math.PI / 2)]);
  for (const s of [-1, 1]) p.push([box(5.6, .12, 2.95), s > 0 ? 0xc65a35 : 0xa84527, new THREE.Matrix4().makeRotationX(s * .705).setPosition(0, 4.36, 0).multiply(M(0, .03, s * 1.42))]);
  const m = solid(p); m.add(glowing([.4, 1.6].map(x => [box(.8, .85, .1), 0xffffff, M(x, 1.6, 2.03)]))); return m;
}
