// REALISTYCZNE PTAKI. Jedno polecenie rysuje całe stado, a ruch kości jest policzony raz i leży w teksturze.
const B64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const PUFF = n => n === 'chick' || n === 'teen';   // modele z arkuszy autora gry
const BIRD = { meta: null, kinds: {} };
const FEATHER_GLSL = `
  float fh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
  // rzędy zachodzących na siebie piór: x wysokość 0-1 (dachówka), y stosina, z numer pióra
  vec3 plume(vec2 p){ float r = floor(p.y); vec3 best = vec3(0.); for (int k = 0; k < 2; k++) { float q = r + float(k); vec2 c = vec2(p.x + mod(q, 2.) * .5, p.y - q); float id = floor(c.x); vec2 f = vec2(fract(c.x) - .5, c.y);
    float edge = 1. - 3.1 * f.x * f.x - max(0., f.y) * 0.; float d = f.y + 1. - (1. - edge) ; if (d > 0. && (k == 0 || best.x <= 0.)) best = vec3(clamp(d, 0., 1.), f.x, fh(vec2(id, q))); } return best; }`;
const SHIRT = { man: 'step(1.25, c0.g / max(c0.r, .01)) * step(1.15, c0.g / max(c0.b, .01))', woman: 'smoothstep(4.2, 6.5, c0.r / max(c0.b, .008)) * smoothstep(.3, .4, c0.g / max(c0.r, .01)) * smoothstep(.05, .1, c0.r) * step(.46, vRest.y)' };   // gdzie jest bluzka, której kolor zmieniamy
function birdMaterial(tex, bones, depth, far, human) {   // far: kolor z wierzchołków zamiast tekstury
  const m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) : new THREE.MeshStandardMaterial({ map: far ? null : tex, roughness: .82, metalness: 0 });
  m.onBeforeCompile = sh => {
    sh.uniforms.bones = { value: bones };
    sh.vertexShader = (far ? 'attribute vec3 vc; varying vec3 vCol;\n' : '') + (PUFF(human) && !depth ? 'attribute float shd; varying float vShd;\n' : '') + `attribute vec4 ji, jw, iAnim; attribute vec4 iLook; uniform sampler2D bones; varying vec3 vRest; varying vec4 vLook; varying vec3 vRN;
      mat4 bone(float j, float f){ int r = int(f + .5), c = int(j + .5) * 3; vec4 a = texelFetch(bones, ivec2(c, r), 0), b = texelFetch(bones, ivec2(c + 1, r), 0), d = texelFetch(bones, ivec2(c + 2, r), 0); return transpose(mat4(a, b, d, vec4(0., 0., 0., 1.))); }
      mat4 pose(float f){ return bone(ji.x, f) * jw.x + bone(ji.y, f) * jw.y + bone(ji.z, f) * jw.z + bone(ji.w, f) * jw.w; }\n` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'mat4 sk = pose(iAnim.x); if (iAnim.z > .01) sk = sk * (1. - iAnim.z) + pose(iAnim.y) * iAnim.z; vec3 objectNormal = mat3(sk) * normal; vRN = normal;')
      .replace('#include <begin_vertex>', (depth ? 'mat4 sk = pose(iAnim.x); if (iAnim.z > .01) sk = sk * (1. - iAnim.z) + pose(iAnim.y) * iAnim.z;' : '') + ' vec3 rp = position * 1.2 / (30000. / 32767.); vRest = rp; vLook = iLook; ' + (PUFF(human) && !depth ? 'vShd = shd * 1.275;' : '') + (far ? 'vCol = pow(vc, vec3(2.2));' : '') + ' vec3 transformed = (sk * vec4(rp, 1.)).xyz;');
    if (!depth && PUFF(human)) sh.fragmentShader = 'varying float vShd; varying vec3 vRest; varying vec4 vLook; varying vec3 vRN;\n' + (far ? 'varying vec3 vCol;\n' : '') + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        ${far ? 'diffuseColor.rgb = vCol;' : ''} vec3 c0 = diffuseColor.rgb; float down = max(smoothstep(.45, .56, c0.g / max(c0.r, .01)), smoothstep(.2, .12, c0.b / max(c0.r, .01))) * smoothstep(.1, .22, c0.r) * step(c0.b * 1.15, c0.r);
        ${human === 'teen' ? 'down = smoothstep(.5, .66, c0.g / max(c0.r, .01)) * smoothstep(.02, .06, c0.r) * smoothstep(.23, .27, vRest.y);' : ''} float stripe = vLook.a > .5 && ${human === 'teen' ? 'false' : 'true'} ? smoothstep(.035, .02, abs(abs(vRest.x) - .07)) * smoothstep(.2, .7, vRN.y) : 0.; c0 *= vShd * vShd; vec3 dc = c0 * vLook.rgb * (1. - stripe * .6);
        float rim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.); dc = dc * (1. + rim * .3); diffuseColor.rgb = mix(c0, dc, down);`);
    else if (!depth && human) sh.fragmentShader = 'varying vec3 vRest; varying vec4 vLook; varying vec3 vRN;\n' + (far ? 'varying vec3 vCol;\n' : '') + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        ${far ? 'diffuseColor.rgb = vCol;' : ''} vec3 c0 = diffuseColor.rgb; float sh1 = ${SHIRT[human] || '0.'}; if (vLook.a > .5) { float l = dot(c0, vec3(.3, .6, .1)); diffuseColor.rgb = mix(c0, vLook.rgb * l * 3.2, sh1); } diffuseColor.rgb *= mix(.72, 1., smoothstep(-1., .3, vRN.y));`);
    else if (!depth) sh.fragmentShader = 'varying vec3 vRest; varying vec4 vLook; varying vec3 vRN;\n' + (far ? 'varying vec3 vCol;\n' : '') + FEATHER_GLSL + '\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        ${far ? 'diffuseColor.rgb = vCol;' : ''} vec3 c0 = diffuseColor.rgb; float mx = max(c0.r, max(c0.g, c0.b)), mn = min(c0.r, min(c0.g, c0.b)), sat = (mx - mn) / max(mx, .02);
        float leg = 1. - smoothstep(.17, .2, vRest.y), bare = smoothstep(.72, .85, sat) * smoothstep(.55, .72, vRest.y) * step(c0.b, c0.r) * smoothstep(1.6, 3.2, c0.r / max(c0.g, .01));
        float plum = (1. - leg) * (1. - bare);
        diffuseColor.rgb = mix(c0, c0 * vLook.rgb, plum); if (vLook.a > .5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .2, .07) * (.4 + mx), leg);
        float side = abs(vRN.x), top = abs(vRN.y); vec2 uvF = side > .45 ? vec2(vRest.y - vRest.z * .35, vRest.z + vRest.y * .15) : vec2(vRest.x, vRest.z + vRest.y * .8);
        float big = smoothstep(.05, -.2, vRest.z), dens = mix(26., 15., big); vec3 pl = plume(vec2(uvF.x * dens, uvF.y * dens * .75)); vec3 pf = plume(vec2(uvF.x * 60. + 3., uvF.y * 42.));
        float barb = .5 + .5 * sin((pl.y * 2. + pl.x * 1.1) * 26.), neck = smoothstep(.52, .66, vRest.y) * smoothstep(-.05, .1, vRest.z); pl = mix(pl, pf, neck);
        float sh1 = mix(.62, 1.12, smoothstep(0., .5, pl.x)) * mix(.93, 1.05, barb) * mix(.9, 1.1, pl.z); float quill = 1. + .16 * (1. - smoothstep(.0, .05, abs(pl.y))) * pl.x;
        diffuseColor.rgb *= mix(1., sh1 * quill, plum * .85); float feather = plum;
        float skinN = fh(floor(vRest.zy * 160.)) * .25; diffuseColor.rgb *= 1. - bare * skinN; float ao = smoothstep(.1, .5, vRest.y) * .35 + .65; diffuseColor.rgb *= mix(1., ao, plum * smoothstep(.3, -.6, vRN.y));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.55, .42, bare), mix(.92, .62, pl.x * barb), feather);')
      .replace('#include <normal_fragment_maps>', `{ vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float hgt = pl.x * feather * .0035 + barb * feather * .0004; vec2 dh = vec2(dFdx(hgt), dFdy(hgt)); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1); vec3 gr = sign(det) * (dh.x * r1 + dh.y * r2); float far = smoothstep(9., 3., length(vViewPosition)); normal = normalize(mix(normal, normalize(abs(det) * normal - gr), far * .8)); }`);
  }; m.customProgramCacheKey = () => 'ptak' + (depth ? 'd' : far ? 'f' : '') + (human || ''); return m;
}
async function loadBirds(data, human) {   // data: {meta, anim, hip, bins:{}, tex:{}}
  if ((data.meta.birds.chick || data.meta.birds.teen)) data.meta.clips = { ...data.meta.clips };
  const meta = data.meta, nb = meta.names.length, F0 = meta.frames, q0 = new Int16Array(data.anim), hp0 = new Int16Array(data.hip), eat = meta.clips.Eat, F = F0 + (eat ? eat[1] : 0), n0 = nb * 4;
  if (eat) meta.clips.Feed = [F0, eat[1]];
  await Promise.all(Object.entries(meta.birds).map(async ([name, b]) => {
    // kinematyka: macierze kości dla każdej klatki
    const mat = new Float32Array(F * nb * 12), J = b.joints, G = Array.from({ length: nb }, () => new THREE.Matrix4()), L = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), O = new THREE.Vector3(1, 1, 1), I = new THREE.Matrix4();
    const q = new Int16Array(F * n0), hp = new Int16Array(F * 3); q.set(q0); hp.set(hp0); let beak = null;
    // jedzenie z koryta: dziobanie podniesione tak, żeby dziób trafiał w paszę, a nie w ziemię
    const lift = w => { const A = new THREE.Quaternion(), B = new THREE.Quaternion(); for (let f = 0; f < eat[1]; f++) { const s = eat[0] + f, d = F0 + f; for (let i = 0; i < nb; i++) { A.fromArray(q0, i * 4).normalize(); B.fromArray(q0, s * n0 + i * 4).normalize(); A.slerp(B, w); [A.x, A.y, A.z, A.w].forEach((v, k) => q[d * n0 + i * 4 + k] = v * 32767); } for (let k = 0; k < 3; k++) hp[d * 3 + k] = hp0[k] + (hp0[s * 3 + k] - hp0[k]) * w; } };
    const ord = []; const add = i => { if (ord.includes(i)) return; if (meta.parent[i] >= 0) add(meta.parent[i]); ord.push(i); }; for (let i = 0; i < nb; i++) add(i);
    const fk = (f0, f1) => { for (let f = f0; f < f1; f++) for (const i of ord) {
      const p = meta.parent[i], k = (f * nb + i) * 4; Q.set(q[k], q[k + 1], q[k + 2], q[k + 3]).normalize(); p < 0 ? P.set(J[i][0] + hp[f * 3] / 32767, J[i][1] + hp[f * 3 + 1] / 32767, J[i][2] + hp[f * 3 + 2] / 32767) : P.set(J[i][0] - J[p][0], J[i][1] - J[p][1], J[i][2] - J[p][2]);
      L.compose(P, Q, O); G[i].copy(L); if (p >= 0) G[i].premultiply(G[p]);
      if (name === 'farmer' && /^R(Arm|Fore|Hand)$/.test(meta.names[i])) {   // widły zawsze pionowo
        Q.identity(); if (meta.names[i] === 'RHand') { const u = new THREE.Quaternion(); G[p].decompose(new THREE.Vector3(), u, new THREE.Vector3()); Q.copy(u.invert()); } G[i].copy(L.compose(P, Q, O)).premultiply(G[p]); } I.copy(G[i]).multiply(L.makeTranslation(-J[i][0], -J[i][1], -J[i][2])); const e = I.elements, o = (f * nb + i) * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) mat[o + r * 4 + c] = e[c * 4 + r];
    } };
    if (eat) {
      const l = b.lod[0], dv = new DataView(data.bins[name], l.o, l.v * 24), hd = meta.names.indexOf('Head'); let bz = -1; for (let v = 0; v < l.v; v++) if (dv.getUint8(v * 24 + 16) === hd && dv.getUint8(v * 24 + 20) > 150) { const z = dv.getInt16(v * 24 + 4, true) / 32767 * 1.2 / (30000 / 32767); if (z > bz) { bz = z; beak = [dv.getInt16(v * 24, true), dv.getInt16(v * 24 + 2, true), dv.getInt16(v * 24 + 4, true)].map(n => n / 30000 * 1.2); } }
      const tip = f => { const o = (f * nb + hd) * 12, m = mat; return [1, 2].map(r => (m[o + r * 4] * beak[0] + m[o + r * 4 + 1] * beak[1] + m[o + r * 4 + 2] * beak[2] + m[o + r * 4 + 3]) * b.size); };
      let lo = 0, hi = 1.45, low; for (let k = 0; k < 9; k++) { const w = (lo + hi) / 2; lift(w); fk(F0, F); low = [9, 0]; for (let f = F0; f < F; f++) { const t = tip(f); if (t[0] < low[0]) low = t; } low[0] > .14 ? lo = w : hi = w; } b.reach = low[1]; b.low = low[0]; b.w = lo;
    }
    fk(0, F0);
    const bones = new THREE.DataTexture(mat, nb * 3, F, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true;
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = data.tex[name]; }), tex = new THREE.Texture(img); tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
    const lods = b.lod.map((l, li) => { const src = data.bins[name], ib = new THREE.InterleavedBuffer(new Int16Array(src, l.o, l.v * 12), 12), raw = new Uint8Array(src, l.o, l.v * 24), g = new THREE.InstancedBufferGeometry();
      const pick = (off, n, T, norm) => { const a = new T(l.v * n), dv = new DataView(src, l.o, l.v * 24); for (let v = 0; v < l.v; v++) for (let k = 0; k < n; k++) a[v * n + k] = T === Uint16Array ? dv.getUint16(v * 24 + off + k * 2, true) : T === Int16Array ? dv.getInt16(v * 24 + off + k * 2, true) : T === Int8Array ? dv.getInt8(v * 24 + off + k) : dv.getUint8(v * 24 + off + k); return new THREE.BufferAttribute(a, n, norm); };
      g.setAttribute('position', pick(0, 3, Int16Array, true)); g.setAttribute('normal', pick(8, 3, Int8Array, true)); if (PUFF(name)) { const a = new Uint8Array(l.v); for (let v = 0; v < l.v; v++) a[v] = li ? 200 : raw[v * 24 + 11]; g.setAttribute('shd', new THREE.BufferAttribute(a, 1, true)); } li ? g.setAttribute('vc', pick(12, 3, Uint8Array, true)) : g.setAttribute('uv', pick(12, 2, Uint16Array, true)); g.setAttribute('ji', pick(16, 4, Uint8Array, false)); g.setAttribute('jw', pick(20, 4, Uint8Array, true));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(src.slice(l.o + l.v * 24, l.o + l.v * 24 + l.i * 2)), 1)); return g; });
    BIRD.kinds[name] = { size: b.size, reach: b.reach, low: b.low, w: b.w, clips: meta.clips, lods, mat: birdMaterial(tex, bones, false, false, (human || PUFF(name)) && name), matF: birdMaterial(null, bones, false, true, (human || PUFF(name)) && name), dep: birdMaterial(null, bones, true) }; if (!human && !PUFF(name)) BIRD.meta = meta;
  }));
}
// Jedno stado = jeden gatunek, trzy poziomy szczegółów
class Birds {
  constructor(scene, kind, max) {
    const K = this.K = BIRD.kinds[kind]; this.max = max; this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.m = new THREE.Matrix4();
    this.L = K.lods.map((g0, li) => { const g = g0.clone(); g.index = g0.index; for (const [n, k] of [['iAnim', 4], ['iLook', 4]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
      const m = new THREE.InstancedMesh(g, li ? K.matF : K.mat, max); m.customDepthMaterial = K.dep; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; });
  }
  begin() { for (const m of this.L) m.count = 0; }
  // b: x,y,z,yaw,f1,f2,mix ; look: [r,g,b], legs
  put(b, size, look, legs, lod) { const m = this.L[lod], i = m.count++; if (i >= this.max) { m.count = this.max; return; } this.m.compose(this.p.set(b.x, b.y, b.z), this.q.setFromEuler(this.e.set(0, b.yaw, 0)), this.s.setScalar(size * this.K.size)); m.setMatrixAt(i, this.m); m.geometry.attributes.iAnim.setXYZW(i, b.f1, b.f2, b.mix, 0); m.geometry.attributes.iLook.setXYZW(i, look[0], look[1], look[2], legs ? 1 : 0); }
  end() { for (const m of this.L) if (m.count) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iAnim.needsUpdate = true; m.geometry.attributes.iLook.needsUpdate = true; } }
}
// Płynne przechodzenie między ruchami
function animate(b, clip, dt, rate = 1, C = BIRD.meta.clips) { if (b.clip !== clip) { b.f2 = b.f1 ?? 0; b.mix = b.clip ? 1 : 0; b.clip = clip; b.ct = clip === 'Walk' || clip === 'Run' || clip === 'Work' ? 0 : Math.random() * C[clip][1]; if (clip === 'Jump' || clip === 'Call') b.ct = 0; }
  b.ct = (b.ct + dt * 30 * rate) % C[clip][1]; b.f1 = Math.min(C[clip][0] + C[clip][1] - 1, C[clip][0] + Math.floor(b.ct)); b.mix = Math.max(0, (b.mix || 0) - dt / .18);
}
