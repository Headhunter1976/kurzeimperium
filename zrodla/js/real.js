// REALISTYCZNE OTOCZENIE: materiały ze zdjęć, ziemia, trawa, drzewa, niebo.
const TEX = {}, NOR = {};
for (const n of ['grass', 'wood', 'dirt', 'roof', 'paint']) { const t = TEX[n] = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
for (const n of ['grass', 'wood', 'dirt', 'roof']) { const t = NOR[n] = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
async function loadReal() {
  const img = (t, s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { t.image = i; t.needsUpdate = true; ok(); }; i.onerror = no; i.src = s; });
  await Promise.all([...Object.keys(TEX).map(n => img(TEX[n], DATA.maps[n])), ...Object.keys(NOR).map(n => img(NOR[n], DATA.normals[n])), ...[DATA.birds, DATA.chick, DATA.teen, DATA.people, DATA.car].map((d, i) => loadBirds({ meta: d.meta, anim: B64(d.anim), hip: B64(d.hip), bins: Object.fromEntries(Object.entries(d.bins).map(([k, v]) => [k, B64(v)])), tex: d.tex }, i > 2))]);
}
const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, ...o });
const RM = {
  lak: std({ roughness: .32, metalness: .25 }), chrome: std({ roughness: .24, metalness: .92 }), rubber: std({ roughness: .9 }), hide: std({ roughness: .62 }),   // lakier, chrom, guma, skóra i wiklina
 
  wood: seasonal(std({ map: TEX.wood, normalMap: NOR.wood })), paint: seasonal(std({ map: TEX.paint, normalMap: NOR.wood, normalScale: new THREE.Vector2(.6, .6), roughness: .72 })),
  roof: seasonal(std({ map: TEX.roof, normalMap: NOR.roof, normalScale: new THREE.Vector2(1.5, 1.5) })), plaster: seasonal(std({ normalMap: NOR.dirt, normalScale: new THREE.Vector2(.5, .5), roughness: .95 })),
};
// --- Ziemia: trawa i klepisko mieszane w cieniowaniu, w metrach świata ---
const GU = { tG: { value: TEX.grass }, tD: { value: TEX.dirt }, nG: { value: NOR.grass }, nD: { value: NOR.dirt }, uMud: { value: 0 }, uYardR: { value: 2.8 }, uLane: { value: 0 }, uWide: { value: new THREE.Vector2(-26, 22) }, uSpots: { value: [] } };
const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ return vn(p) * .5 + vn(p * 2.03 + 7.) * .27 + vn(p * 4.1 + 3.) * .15 + vn(p * 8.3) * .08; }`;
const GROUND = (() => {
  const m = seasonal(new THREE.MeshStandardMaterial({ roughness: 1 })), base = m.onBeforeCompile;
  m.onBeforeCompile = sh => {
    base(sh); Object.assign(sh.uniforms, GU);
    sh.fragmentShader = `uniform sampler2D tG, tD, nG, nD; uniform float uMud, uYardR, uLane; uniform vec2 uWide; uniform vec4 uSpots[4];\n${NOISE}
      float track(float d, float n){ return smoothstep(1.5, .95, d + (n - .5) * .9) * (1. - smoothstep(.42, .16, d + (n - .5) * .3) * .8); }\n` + sh.fragmentShader
      .replace('#include <map_fragment>', `
        vec2 w = vPos.xz; float n1 = fbm(w * .55), n2 = vn(w * .13 + 4.), n3 = fbm(w * 1.9 + 11.); mat2 rot = mat2(.8, -.6, .6, .8);
        vec3 g1 = texture2D(tG, w / 2.4).rgb, g2 = texture2D(tG, rot * w / 5.7 + .37).rgb; vec3 gr = mix(g1, g2, smoothstep(.3, .7, n3)); gr = mix(vec3(dot(gr, vec3(.3, .6, .1))), gr, .86) * vec3(1.02, .92, .95);
        gr *= mix(.62, 1.18, n1); gr = mix(gr, gr * vec3(1.35, 1.12, .7), smoothstep(.5, .85, n2) * .55); gr = mix(gr, gr * vec3(.8, 1.02, .85), smoothstep(.5, .15, n2) * .5);
        vec3 d1 = texture2D(tD, w / 2.1).rgb, d2 = texture2D(tD, rot * w / 4.3).rgb; vec3 di = mix(d1, d2, n3) * mix(.82, 1.12, n1);
        float dm = 0.; for (int i = 0; i < 4; i++) { vec2 q = (w - uSpots[i].xy) / uSpots[i].zw; dm = max(dm, 1. - length(q) * .62); }
        float inY = step(-2.75, w.x) * step(w.x, uYardR - .05) * step(-3.95, w.y) * step(w.y, 4.05); dm = max(dm, inY * uMud * mix(.45, 1.15, n1));
        float rd = track(abs(w.y - 6.2), n3); rd = max(rd, uLane * track(abs(w.x + 5.6 + .9 * (1. - smoothstep(-19., -8., w.y))), n3) * step(w.y, 5.3) * step(-37., w.y)); dm = max(dm, rd);
        float hg = dot(gr, vec3(.4, .5, .1)) * 2.2; float dirtK = smoothstep(.34, .6, dm + (n3 - .5) * .5 - hg * .35);
        di = mix(di, di * vec3(1.12, 1.08, 1.) , rd); vec3 col = mix(gr, di, dirtK); col *= 1. - .35 * smoothstep(.0, .5, dirtK) * smoothstep(1., .5, dirtK);
        // dalekie pola: łąki, zboże i orka z miedzami
        vec2 lo = vec2(uWide.x, -48.), hi = vec2(uWide.y, 15.); vec2 bd = max(lo - w, w - hi); float outK = smoothstep(0., 1.5, max(bd.x, bd.y));
        if (outK > 0.) { vec2 fw = w + vec2(vn(w * .02) * 6., 0.); vec2 cs = vec2(31., 24.); vec2 id = floor(fw / cs), fr = fract(fw / cs) * cs; float r = h2(id + 3.), rows = .5 + .5 * sin((r > .5 ? fw.x : fw.y) * 5.);
          float fadeR = smoothstep(70., 25., length(vViewPosition)); rows = mix(.5, rows, fadeR); vec3 fc = r < .34 ? gr * mix(.85, 1.15, rows * .5 + .25) : r < .56 ? vec3(.46, .33, .12) * mix(.75, 1.1, rows) * mix(.85, 1.15, n1) : r < .72 ? di * vec3(.62, .55, .5) * mix(.7, 1.1, rows) : gr * vec3(1.25, 1.2, .8);
          float edge = min(min(fr.x, cs.x - fr.x), min(fr.y, cs.y - fr.y)); fc = mix(gr * .6, fc, smoothstep(.5, 1.6, edge)); col = mix(col, fc, outK * (1. - rd)); dirtK *= 1. - outK; }
        diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', `{ vec3 a = texture2D(nG, w / 2.4).xyz * 2. - 1., b = texture2D(nD, w / 2.1).xyz * 2. - 1.; float fd = smoothstep(22., 4., length(vViewPosition)); vec3 q = mix(a * vec3(1.3, 1.3, 1.), b * vec3(1.2, 1.2, 1.), dirtK); q.xy *= fd; normal = normalize((viewMatrix * vec4(normalize(vec3(q.x, q.z, -q.y)), 0.)).xyz); }`);
  }; m.customProgramCacheKey = () => 'ziemia'; return m;
})();
// --- Składanie modeli: sam dobiera materiał do koloru i kładzie słoje wzdłuż deski ---
const RC = new THREE.Color();
function kindOf(geo, color) {
  RC.set(color); const h = {}; RC.getHSL(h, THREE.SRGBColorSpace); const t = geo.type, flat = /Box|Cylinder|Cone|Plane/.test(t); if (!flat) return 'plain';
  if (t === 'BoxGeometry' && h.h > .17 && h.h < .4 && h.s > .25) return 'ground'; if (h.h > .045 && h.h < .125 && h.s > .22 && h.s < .8 && h.l < .66) return 'wood'; return 'paint';
}
function uvMerge(parts, kind) {
  const P = [], N = [], C = [], U = [], c = new THREE.Color(), v = new V3();
  parts.forEach(([geo, color, m, , uvS], pi) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.computeBoundingBox(); const b = g.boundingBox, sz = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z], L = sz.indexOf(Math.max(...sz)), p = g.attributes.position.array, n = g.attributes.normal.array, seed = Math.sin(pi * 12.9 + sz[0] * 7) * 43758.5, r1 = seed - Math.floor(seed), r2 = (r1 * 17.3) % 1, plank = Math.floor(r1 * 10), round = geo.type !== 'BoxGeometry', gu = g.attributes.uv?.array;
    c.set(color); if (kind === 'wood') { const l = (c.r * .3 + c.g * .59 + c.b * .11) / .17, k = Math.pow(l, .55) * .92; c.setRGB(k * 1.04, k, k * .92); }
    for (let i = 0; i < p.length; i += 3) {
      if (kind === 'roof') U.push(gu[i / 3 * 2] * uvS[0], gu[i / 3 * 2 + 1] * uvS[1]);
      else if (kind !== 'plain') {
        const q = [p[i], p[i + 1], p[i + 2]], an = [Math.abs(n[i]), Math.abs(n[i + 1]), Math.abs(n[i + 2])], A = an.indexOf(Math.max(...an)); let u, w;
        if (round) { u = r1 + gu[i / 3 * 2] * Math.max(.3, sz[0] * 1.6); w = gu[i / 3 * 2 + 1] * sz[1] / 1.45 + r2; }
        else { const o = A === L ? (L + 1) % 3 : 3 - A - L; w = (A === L ? q[3 - A - o] : q[L]) / 1.45 + r2; u = sz[o] < .34 && A !== L ? (plank + .08 + .84 * ((q[o] - b.min.getComponent(o)) / (sz[o] || 1))) / 10 : q[o] / 1.45 + r1; }
        U.push(u, w);
      } else U.push(0, 0);
      C.push(c.r, c.g, c.b);
    }
    if (m) g.applyMatrix4(m); for (const x of g.attributes.position.array) P.push(x); for (const x of g.attributes.normal.array) N.push(x);
  });
  const o = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2]]) o.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return o;
}
function solidReal(parts, cast) {
  const G = {}; for (const p of parts) (G[p[3] || kindOf(p[0], p[1])] ??= []).push(p); let root;
  for (const k in G) { const m = new THREE.Mesh(uvMerge(G[k], k), k === 'ground' ? GROUND : RM[k] || MAT); m.castShadow = cast && k !== 'ground'; m.receiveShadow = true; root ? root.add(m) : root = m; } return root;
}
// Dachówka: falista blacha wierzchołków dopasowana do zdjęcia (11 kolumn, 6 rzędów)
function tiles(w, len) {
  const cw = .2, rh = .33, nx = Math.round(w / cw) * 6, rows = Math.ceil(len / rh), P = [], N = [], U = [], idx = [];
  for (let r = 0; r < rows; r++) for (let k = 0; k < 2; k++) for (let i = 0; i <= nx; i++) { const x = i / nx * w, y = Math.min(len, (r + k) * rh), f = x / cw * Math.PI * 2; P.push(x - w / 2, (k ? .035 : .0) + Math.sin(f) * .017 + .02, y); N.push(-Math.cos(f) * .35, 1, .1); U.push(x / cw / 11, -(y / rh) / 6 - (k ? -.0004 : 0)); }
  const s = nx + 1; for (let r = 0; r < rows; r++) for (let i = 0; i < nx; i++) { const a = r * 2 * s + i, b = a + s; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(idx); return g;
}
const roofSide = (w, len, top, slope, s, z0 = 0) => [tiles(w, len), 0xffffff, new THREE.Matrix4().makeTranslation(0, top, z0).multiply(new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI)).multiply(new THREE.Matrix4().makeRotationX(slope)), 'roof', [1, 1]];
function makeHouse() {
  const W = 6.4, D = 4.8, H = 2.7, p = [], wall = 0xe9dfca, top = H + 2.02, sl = .7, len = 3.75;
  // za drzwiami jest prawdziwa sień: ludzie wchodzą do środka i skręcają za ścianę
  const f = D / 2, inn = 0xd9c9a6, base = 0x8b8378, a = DOOR.x - .5, b = DOOR.x + .5, y0 = .31, top1 = 2.375, back = .85, hx = .7; p.push([box(W, H, f + back), wall, M(0, H / 2, (back - f) / 2), 'plaster'], ...[[-W / 2, a], [b, W / 2]].map(([u, v]) => [box(v - u, H, .1), wall, M((u + v) / 2, H / 2, f - .05), 'plaster']), [box(1, H - top1, .1), wall, M(DOOR.x, (H + top1) / 2, f - .05), 'plaster'], ...[-1, 1].map(q => [box(.1, H, f - back), wall, M(q * (W / 2 - .05), H / 2, (f + back) / 2), 'plaster']),
    [box(W - .1, y0, f - back), 0x9a7448, M(0, y0 / 2, (f + back) / 2), 'wood'], [box(W, .05, f - back), inn, M(0, H - .03, (f + back) / 2), 'plaster'], [box(2.7, H - y0, .03), inn, M(-.6, (H + y0) / 2, back + .015), 'plaster'], [box(.04, H - y0, f - back - .1), inn, M(a - .06, (H + y0) / 2, (f + back) / 2 - .05), 'plaster'], [box(.04, H - y0, f - back - .1), inn, M(hx, (H + y0) / 2, (f + back) / 2 - .05), 'plaster'],
    [box(W + .12, .45, .06), base, M(0, .22, -f - .03), 'plaster'], ...[-1, 1].map(q => [box(.06, .45, D + .12), base, M(q * (W / 2 + .03), .22, 0), 'plaster']), ...[[-W / 2 - .06, a], [b, W / 2 + .06]].map(([u, v]) => [box(v - u, .45, .06), base, M((u + v) / 2, .22, f + .03), 'plaster']),
    ...[a - .04, b + .04].map(x => [box(.09, top1 - y0 + .06, .16), 0xf3efe6, M(x, (top1 + y0) / 2 + .03, f), 'paint']), [box(1.17, .09, .16), 0xf3efe6, M(DOOR.x, top1 + .04, f), 'paint'], [box(1.4, y0, .7), 0x9a938a, M(DOOR.x, y0 / 2, f + .35), 'plaster'], [box(1.4, y0 / 2, .4), 0x9a938a, M(DOOR.x, y0 / 4, f + .9), 'plaster'], [box(.7, .02, .45), 0x7a4f35, M(DOOR.x, y0 + .01, f - .45), 'rubber'], [box(.62, 1.7, .62), 0x9c5a45, M(1.3, top + .15, -.5), 'plaster'], [box(.74, .1, .74), 0x6b625b, M(1.3, top + 1, -.5), 'plaster']);
  for (const x of [.55, 2.1]) { for (const [w, h, X, Y] of [[1.12, .09, 0, .6], [1.24, .11, 0, -.62], [.09, 1.2, -.52, 0], [.09, 1.2, .52, 0], [.05, 1.15, 0, 0], [1, .05, 0, .12]]) p.push([box(w, h, .1), 0xf3efe6, M(x + X, 1.65 + Y, D / 2 + .03), 'paint']); for (const q of [-1, 1]) p.push([box(.42, 1.25, .05), 0x3d5a4c, M(x + q * .8, 1.65, D / 2 + .03), 'paint']); }
  const tri = new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, 2.02)]); p.push([new THREE.ExtrudeGeometry(tri, { depth: W, bevelEnabled: false }), wall, M(-W / 2, H, 0, 0, Math.PI / 2), 'plaster']);
  for (const s of [-1, 1]) { p.push(roofSide(W + .8, len, top + .1, sl, s)); p.push([box(W + .8, .08, len), 0x5b4433, new THREE.Matrix4().makeRotationX(s * sl).setPosition(0, top + .06, 0).multiply(M(0, -.05, s * len / 2)), 'wood']); }
  p.push([cyl(.09, .09, W + .84, 10), 0x9a4a34, M(0, top + .16, 0, 0, 0, Math.PI / 2), 'plaster']);
  const dr = 0x3d5a4c, d2 = 0x2c4338, leaf = solid([[box(.98, 2.04, .05), dr, M(.49, 1.02, 0), 'paint'], ...[.52, 1.5].flatMap(y => [-1, 1].map(q => [box(.7, .74, .012), d2, M(.49, y, q * .028), 'paint'])), ...[-1, 1].map(q => [box(.13, .025, .025), 0xd9b45a, M(.88, 1.0, q * .065), 'chrome']), ...[-1, 1].map(q => [box(.03, .16, .012), 0xd9b45a, M(.9, 1.0, q * .032), 'chrome'])]);
  const m = solid(p); m.add(glowing([...[.55, 2.1].map(x => [box(1, 1.12, .06), 0xffffff, M(x, 1.65, D / 2 + .015)]), [box(.34, .05, .34), 0xffffff, M(DOOR.x, H - .08, 1.6)]])); leaf.position.set(DOOR.x - .49, .325, D / 2 - .02); m.add(leaf); m.door = leaf; return m;
}
// Drzewo: pień, gałęzie i kępy prawdziwych liści z przezroczystością
const LEAF_FADE = { value: 1 };   // 0 w goglach
function leafMat(t) {   // liście tuż przed kamerą znikają, żeby drzewo nie zasłoniło widoku
  const m = seasonal(new THREE.MeshStandardMaterial({ map: t, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: .7 })), base = m.onBeforeCompile;
  m.onBeforeCompile = sh => { base(sh); sh.uniforms.uFade = LEAF_FADE; sh.fragmentShader = 'uniform float uFade;\n' + sh.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n float nr = length(vViewPosition); if (uFade > .5 && nr < 9. && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.99, 78.23))) * 43758.5) > smoothstep(4., 9., nr)) discard;'); }; m.customProgramCacheKey = () => 'lisc'; return m;
}
const LEAF = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); let sd = 5; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  x.strokeStyle = '#4a3a24'; x.lineWidth = 3; for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(128, 128); const a = i * .9 + .2; x.quadraticCurveTo(128 + Math.cos(a) * 50, 128 + Math.sin(a) * 50, 128 + Math.cos(a + .3) * 105, 128 + Math.sin(a + .3) * 105); x.stroke(); }
  for (let i = 0; i < 150; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 112, px = 128 + Math.cos(a) * r, py = 128 + Math.sin(a) * r, s = 9 + R() * 8, l = 26 + R() * 26, hu = 78 + R() * 26; x.save(); x.translate(px, py); x.rotate(a + R() * 1.6 - .8); const g = x.createLinearGradient(-s, -s * .4, s, s * .4); g.addColorStop(0, `hsl(${hu},48%,${l * .72}%)`); g.addColorStop(1, `hsl(${hu},46%,${l}%)`); x.fillStyle = g; x.beginPath(); x.moveTo(-s, 0); x.quadraticCurveTo(-s * .2, -s * .62, s, 0); x.quadraticCurveTo(-s * .2, s * .62, -s, 0); x.fill(); x.strokeStyle = `hsla(${hu},40%,${l + 14}%,.55)`; x.lineWidth = .8; x.beginPath(); x.moveTo(-s, 0); x.lineTo(s, 0); x.stroke(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return leafMat(t);
})();
function leaves(blobs, per, size, seed) {
  let sd = seed; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, P = [], N = [], U = [], C = [], I = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new V3(), all = new THREE.Box3(); blobs.forEach(b => all.expandByPoint(v.set(b[0], b[1], b[2]))); const mid = all.getCenter(new V3());
  for (const [x, y, z, r] of blobs) for (let k = 0; k < per; k++) {
    const a = R() * 6.28, u = R() * 2 - 1, rr = r * (.55 + .5 * Math.cbrt(R())), s = Math.sqrt(1 - u * u), c = new V3(x + Math.cos(a) * s * rr, y + u * rr * .85, z + Math.sin(a) * s * rr), n = c.clone().sub(mid).setY((c.y - mid.y) * 1.3 + .35).normalize(), S = size * (.75 + R() * .5), l = .5 + .5 * clamp((c.y - (y - r)) / (2 * r), 0, 1) * (.75 + R() * .5); e.set(R() * 3, R() * 6.28, R() * 3); q.setFromEuler(e); const o = P.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(i * S / 2, j * S / 2, 0).applyQuaternion(q).add(c); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); U.push((i + 1) / 2, (j + 1) / 2); C.push(l, l, l * .95); } I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(I); return g;
}
const TREES = {}; let treeN = 0;
function makeTree(s) {
  const k = treeN++ % 3, B = [[[0, 2.1, 0, .85], [.62, 1.75, .25, .6], [-.6, 1.8, -.15, .62], [-.1, 2.75, .1, .62], [.3, 2.3, -.5, .55], [-.25, 1.9, .6, .5]], [[0, 2.3, 0, .8], [.5, 2, -.35, .55], [-.55, 2.05, .3, .6], [.1, 3, 0, .6], [.45, 2.6, .4, .5]], [[0, 1.95, 0, .9], [.75, 1.8, 0, .6], [-.7, 1.7, .2, .65], [.1, 2.45, .3, .65], [-.3, 2.3, -.45, .6], [.35, 1.6, .65, .5]]][k];
  if (!TREES[k]) { const bark = 0x43382e, p = [[cyl(.05, .1, 1.7, 10), bark, M(0, .8, 0, .03, 0, .03), 'wood']]; for (const b of B) { const A = new V3(0, 1.15 + b[1] * .1, 0), E = new V3(b[0], b[1], b[2]), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), E.clone().sub(A).normalize()); p.push([cyl(.012, .04, A.distanceTo(E), 6), bark, new THREE.Matrix4().compose(A.clone().add(E).multiplyScalar(.5), q, new V3(1, 1, 1)), 'wood']); } TREES[k] = [uvMerge(p, 'wood'), leaves(B, 46, .62, 7 + k * 13)]; }
  const g = new THREE.Mesh(TREES[k][0], RM.wood), l = new THREE.Mesh(TREES[k][1], LEAF); g.castShadow = l.castShadow = g.receiveShadow = l.receiveShadow = true; g.add(l); g.scale.setScalar(s * 1.12); return g;
}
// Trawa: kępy cienkich źdźbeł, które kołysze wiatr
const WIND = { value: 0 };
const BLADE = (() => { const m = seasonal(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8 })), base = m.onBeforeCompile; m.onBeforeCompile = sh => { base(sh); sh.uniforms.uT = WIND; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = instanceMatrix * vec4(transformed, 1.); vec4 wp = modelMatrix * mvPosition; float bend = position.y * position.y * 6.; mvPosition.x += (sin(uT * 1.7 + wp.x * .9 + wp.z * .5) * .5 + sin(uT * 3.9 + wp.x * 3.1) * .2 + .25) * bend * .35; mvPosition.z += sin(uT * 1.3 + wp.z * 1.3) * bend * .15; mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;'); }; m.customProgramCacheKey = () => 'zdzblo'; return m; })();
const TUFT = (() => { const P = [], N = [], C = [], I = []; for (let k = 0; k < 7; k++) { const a = k * 2.4, r = .012 + (k % 3) * .016, h = .1 * (.65 + (k * 37 % 10) / 18), w = .0042, lean = .022 + (k % 4) * .012, cx = Math.cos(a) * r, cz = Math.sin(a) * r, dx = Math.cos(a), dz = Math.sin(a), o = P.length / 3; for (const [y, l, ww] of [[0, 0, 1], [.55, .35, .8], [1, 1, 0]]) for (const s of ww ? [-1, 1] : [0]) { P.push(cx + dx * lean * l - dz * w * ww * s, y * h, cz + dz * lean * l + dx * w * ww * s); N.push(dx * .25, 1, dz * .25); const q = .32 + y * .85; C.push(q, q, q * .8); } I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); } const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(I); return g; })();
// --- Niebo z chmurami, z którego bierze się też światło odbite ---
const SKY = new THREE.ShaderMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, sd: { value: new V3(0, 1, 0) }, sc: { value: new THREE.Color(0xfff0d0) }, uT: WIND, cov: { value: .5 } },
  vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform vec3 a, b, sd, sc; uniform float uT, cov; varying vec3 d; ${NOISE}
    void main(){ vec3 v = normalize(d); float h = max(v.y, 0.); vec3 c = mix(b, a, pow(h, .42)); float s = max(dot(v, normalize(sd)), 0.); c += sc * (pow(s, 8.) * .12 + pow(s, 64.) * .25 + smoothstep(.9994, .9998, s) * 3.);
      vec2 p = v.xz / (h + .16) * 1.15 + uT * .004; float n = fbm(p) + .35 * (fbm(p * 2.7 + 5.) - .5), k = smoothstep(cov, cov + .28, n) * smoothstep(.02, .16, h); float sh = fbm(p + normalize(sd).xz * .12);
      vec3 cl = mix(mix(a, vec3(.62, .66, .72), .7) * .95, sc * 1.02 + .05, smoothstep(.75, .3, sh)); c = mix(c, cl, k * .92); if (v.y < 0.) c = mix(b, vec3(.2, .23, .11), smoothstep(0., -.12, v.y)); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n }` });
function realLand() {
  const s = this.s, g = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), GROUND); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; s.add(g);
  GU.uSpots.value = [new THREE.Vector4(COOP.x - .55, COOP.z + 1.75, 1.05, .8), new THREE.Vector4(TROUGH.x, TROUGH.z, 1.05, .8), new THREE.Vector4(GATE.x, 4.25, .95, .75), new THREE.Vector4(NEST.x + .2, NEST.z + .2, .7, .8)];
  const hills = []; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.28; hills.push([ball(1, 22, 9), i % 2 ? 0x5f7350 : 0x546a4c, M(Math.cos(a) * 118, -5, Math.sin(a) * 118, 0, a, 0, rnd(24, 40), rnd(10, 19), 28)]); } s.add(solid(hills, false));
  for (const [X, Z, k] of [[-6.8, -4.6, 1.9], [6.6, -7, 2.1], [-9, 3, 1.8], [8.8, .5, 1.8], [-4, -11, 2.2], [3, -12.5, 1.9], [-19.8, -7.6, 2.4], [12, -11, 2.3], [-14, 13, 1.9], [17, 12, 2]]) { const t = makeTree(k); t.position.set(X, 0, Z); t.rotation.y = X * 2; s.add(t); (this.trees ??= []).push(t); }
  // dalekie drzewa i ściana lasu
  const FG = leaves([[0, 1.5, 0, 1], [.5, 1.1, .2, .7], [-.5, 1.2, -.2, .7], [0, 2.3, 0, .7]], 9, 1.25, 31), pts = []; for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, d = rnd(30, 85), x = Math.cos(a) * d, z = Math.sin(a) * d; if (x > -66 && x < 55 && z < 0 && z > -48 || Math.abs(z - 6) < 4) continue; pts.push([x, z, rnd(1.7, 3)]); } for (let i = 0; i < 230; i++) { const a = i / 230 * 6.28 + rnd(-.01, .01), d = rnd(90, 104); pts.push([Math.cos(a) * d, Math.sin(a) * d, rnd(2.4, 4)]); }
  const ft = new THREE.InstancedMesh(FG, LEAF, pts.length), o = new THREE.Object3D(); pts.forEach(([x, z, k], i) => { o.position.set(x, -.2, z); o.rotation.y = i; o.scale.setScalar(k); o.updateMatrix(); ft.setMatrixAt(i, o.matrix); }); ft.frustumCulled = false; s.add(ft);
  const h = this.house = makeHouse(); h.position.set(HOUSE.x, 0, HOUSE.z); h.rotation.y = HOUSE.a; s.add(h);
  const Y = YARD; s.add(makeFence(-Y.x, Y.z0, -Y.x, 2.56), makeFence(-Y.x, 3.44, -Y.x, Y.z1), makeFence(-Y.x, Y.z1, GATE.x - .65, Y.z1)); this.gate = new THREE.Group(); this.gate.add(makeFence(0, 0, 0, .8)); this.gate.position.set(-Y.x, 0, 2.6); s.add(this.gate);   // furtka dla pracowników
  const stall = makeStall(); stall.position.set(GATE.x, 0, Y.z1); s.add(stall);
  const tr = makeTrough(); tr.position.set(TROUGH.x, 0, TROUGH.z); tr.rotation.y = .5; tr.scale.y = .72; s.add(tr); this.food = new THREE.Mesh(box(1.04, .08, .24), new THREE.MeshStandardMaterial({ color: 0xb8904a, normalMap: NOR.dirt, roughness: 1 })); this.food.position.set(TROUGH.x, .14, TROUGH.z); this.food.rotation.y = .5; s.add(this.food);
  const sack = new THREE.CylinderGeometry(1, 1, 1, 36, 26, true), sp = sack.attributes.position; for (let i = 0; i < sp.count; i++) { const y = sp.getY(i) + .5, a = Math.atan2(sp.getZ(i), sp.getX(i)), neck = clamp((y - .72) / .12, 0, 1), top = clamp((y - .86) / .14, 0, 1), body = .235 * (1 + .1 * Math.sin(y * 4) - .55 * Math.pow(1 - Math.min(1, y * 9), 2)), r = (body * (1 - neck) + .06 * neck + top * .075) * (1 + .035 * Math.sin(a * 5 + y * 7) + (neck * .22 + .03) * Math.sin(a * 11)) ; sp.setXYZ(i, Math.cos(a) * r, y * .66 + .025 * Math.sin(a * 3) * top, Math.sin(a) * r * .84); } sack.computeVertexNormals();
  s.add(solid([[sack, 0x9a8058, M(-2.35, 0, -.3, 0, .4, .05), 'plaster'], [new THREE.TorusGeometry(.062, .008, 6, 16), 0x5b4630, M(-2.375, .53, -.3, Math.PI / 2), 'plain'], [cyl(.2, .15, .28, 20), 0x8d979c, M(-2.12, .14, .16), 'plain'], [new THREE.TorusGeometry(.2, .009, 6, 24), 0x6f787d, M(-2.12, .28, .16, Math.PI / 2), 'plain'], [cyl(.18, .18, .02, 20), 0x33434a, M(-2.12, .255, .16), 'plain']]));
  this.tufts = new THREE.InstancedMesh(TUFT, BLADE, 15000); this.tufts.receiveShadow = true; this.tufts.frustumCulled = false; s.add(this.tufts); sowGrass(this); const free = freeGrass(0);
  // stokrotki
  const petals = merge([...Array.from({ length: 9 }, (_, k) => [ball(1, 6, 3), 0xffffff, M(Math.cos(k * .698) * .011, .1, Math.sin(k * .698) * .011, 0, -k * .698, .15, .008, .0012, .0032)]), [ball(.0048, 7, 5), 0xf0b414, M(0, .1015, 0)], [cyl(.0011, .0014, .1, 4), 0x4c6a24, M(0, .05, 0)]]), dm = new THREE.InstancedMesh(petals, MAT, 260); for (let k = 0; k < 260;) { const x = rnd(-6, 15), z = rnd(-4, 10); if (!free(x, z)) continue; o.position.set(x, rnd(-.03, .01), z); o.rotation.set(rnd(-.25, .25), rnd(0, 6), 0); o.scale.setScalar(rnd(1.1, 1.8)); o.updateMatrix(); dm.setMatrixAt(k++, o.matrix); } s.add(dm); this.daisies = dm;
  this.clouds = new THREE.Group();
}
function freeGrass(coop) {   // gdzie wolno rosnąć: nie na drodze, nie pod kurnikiem i nie na klepisku
  const C = COOP_SIZE[coop], nx = C.x + C.w / 2 + .4, spots = [[COOP.x - .55, COOP.z + 1.75, 1], [TROUGH.x, TROUGH.z, 1], [GATE.x, 4.25, .8], [nx + .2, NEST.z, .7]];
  if (YARD.big) return (x, z) => !(x > -2.6 && x < 12 && z < -.95 && z > -6.4) && !(x > -4.4 && x < 3.8 && z < -5.6 && z > -6.6) && !(z > 4.95 && z < 7.45 && Math.abs(z - 6.2) > .2) && [[TROUGH.x, TROUGH.z, 1], [GATE.x, 4.25, .8]].every(([a, b, r]) => Math.hypot(x - a, z - b) > r + rnd(-.3, .2)) && !(x < -7 && z < -6.5) && !(x > (z < -9 ? -7.9 : -6.9) && x < -4.3 && z < 5);
  return (x, z) => !(x > C.x - C.w / 2 - .5 && x < nx + .45 && z < -1.9 && z > -3.7) && !(z > 4.95 && z < 7.45 && Math.abs(z - 6.2) > .2) && spots.every(([a, b, r]) => Math.hypot(x - a, z - b) > r + rnd(-.3, .2)) && !(x < -7 && z < -6.5) && !(x > (z < -9 ? -7.9 : -6.9) && x < -4.3 && z < 5);
}
// Trawa: krótka na wybiegu, wyższa przy płotach i na poboczu. Sadzona od nowa, gdy przesunie się płot albo urośnie kurnik.
function sowGrass(farm) {
  farm.mown = null;
  const Y = YARD, tm = farm.tufts, n = 15000, o = new THREE.Object3D(), col = new THREE.Color(), free0 = freeGrass(farm.st.coop), free = (x, z) => !farm.st.halls.some((_, i) => { const c = HALL_AT(i); return Math.abs(x - c.x) < 6 && z - c.z > -3.2 && z - c.z < 1.25; }) && !(YARD.plac && x > -16.7 && x < -7.1 && z > -3.7 && z < 4.7) && !(YARD.cold && x > -26.8 && x < -16 && z > -6.3 && z < 4.8) && !(YARD.feed && Math.abs(x - FEEDP.x) < 1.6 && Math.abs(z - FEEDP.z - .1) < .6) && free0(x, z), R = Math.min(Y.r, 21), mid = (R - Y.x) / 2, half = (R + Y.x) / 2, gs = () => Math.random() + Math.random() + Math.random() - 1.5;
  for (let i = 0; i < n;) {
    const q = i % 5, yard = q < 4, x = !yard ? gs() * 17 + 3 : q < 3 && half > 4 ? mid + rnd(-half - 1.2, half + 1.2) : mid + gs() * (half + 3.4), z = yard ? (half > 4 ? rnd(Y.z0 - 1.4, 5.4) : gs() * 6.4 + .3) : gs() * 13 + 1.5; if (!free(x, z)) continue;
    const inside = x > -Y.x && x < Y.r && z > Y.z0 && z < Y.z1 && !(Y.big && x < MAIN.edge && z < -1.3), nearF = inside ? Math.min(x + Y.x, Y.r - x, Y.z1 - z, z - Y.z0) : Math.hypot(Math.max(-Y.x - x, x - Y.r, 0), Math.max(Y.z0 - z, z - Y.z1, 0)), tall = inside ? (nearF < .16 ? 1.5 : .62) : 1 + 1.35 * Math.exp(-nearF * 2.6) + (nearF > 3 ? .25 : 0), s1 = tall * rnd(.65, 1.3), v = rnd(.75, 1.15);
    o.position.set(x, 0, z); o.rotation.set(0, rnd(0, 6.3), 0); o.scale.set(s1 * 1.5, s1, s1 * 1.5); o.updateMatrix(); tm.setMatrixAt(i, o.matrix); tm.setColorAt(i++, col.setRGB(.205 * v * rnd(.85, 1.3), .3 * v, .07 * v));
  } tm.instanceMatrix.needsUpdate = true; tm.instanceColor.needsUpdate = true;
}
// Światło odbite z nieba, odświeżane kilka razy dziennie
function skyLight(farm, key) {
  if (farm.envKey === key) return; farm.envKey = key; const P = farm.pm ??= new THREE.PMREMGenerator(farm.r), sc = farm.envS ??= (() => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), SKY)); return s; })(); const old = farm.envT; const xr = farm.r.xr.enabled; farm.r.xr.enabled = false; farm.envT = P.fromScene(sc, .02, .1, 100); farm.r.xr.enabled = xr; farm.s.environment = farm.envT.texture; old?.dispose();
}
