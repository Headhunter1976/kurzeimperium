// DŹWIĘKI: prawdziwe nagrania (sounds-data.js) i proste odgłosy tworzone w kodzie. Ruszają po pierwszym dotknięciu.
// play(nazwa, {x, y, z, v}): pojedynczy odgłos, z miejsca na farmie słychać go z odpowiedniej strony i odległości. frame(): tło zależne od tego, co się dzieje.
const Sound = (() => {
  let ac, fx, amb, wet, master, end, on = true, vol = { fx: .8, amb: .7 }; const buf = {}, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], lim = (v, a, b) => Math.max(a, Math.min(b, v));
  try { on = localStorage.getItem('kurze-dzwiek') !== '0'; vol = { ...vol, ...JSON.parse(localStorage.getItem('kurze-glos') || '{}') }; } catch {}
  function start() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; ac = new A(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 9; comp.attack.value = .003; comp.release.value = .18; master = ac.createGain(); master.gain.value = 2.7; end = ac.createGain(); end.gain.value = .85; master.connect(comp).connect(end).connect(ac.destination);   // głośniej, ale szczyty nie trzeszczą
    fx = ac.createGain(); amb = ac.createGain(); fx.connect(master); amb.connect(master); levels();
    const n = ac.sampleRate * 1.1 | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (const c of [0, 1]) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < 400 ? i / 400 : 1); } const conv = ac.createConvolver(); conv.buffer = ir; wet = ac.createGain(); wet.gain.value = .05; fx.connect(conv); amb.connect(conv); conv.connect(wet).connect(master);   // pogłos, w hali mocniejszy
    for (const [k, s] of Object.entries(CLIPS)) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); try { ac.decodeAudioData(u.buffer, r => buf[k] = r, () => {}); } catch {} } return true;
  }
  const levels = () => { if (!ac) return; fx.gain.value = vol.fx * vol.fx * 1.25; amb.gain.value = vol.amb * vol.amb * 1.25; };
  const wake = () => { if (!on) return false; if (!ac && !start()) return false; if (ac.state !== 'running') ac.resume().catch(() => {}); return true; };
  // SŁUCHACZ. Z góry liczy się odległość od miejsca, na które patrzysz, a w hali i w goglach od Ciebie
  const ear = { x: 0, z: 0, k: 1, near: 5, rx: 1, rz: 0, cx: 0, cz: 0 };
  function place(p) { if (!p || p.x === undefined) return { g: p?.v ?? 1, pan: 0 }; const d = Math.hypot(p.x - ear.x, p.z - ear.z), dx = p.x - ear.cx, dz = p.z - ear.cz, l = Math.hypot(dx, dz) || 1; return { g: (p.v ?? 1) * ear.k * ear.near / (ear.near + d), pan: lim((dx * ear.rx + dz * ear.rz) / l * .9, -.8, .8) }; }
  const out = (g, pan, bus = fx) => { const a = ac.createGain(); a.gain.value = g; if (ac.createStereoPanner) { const s = ac.createStereoPanner(); s.pan.value = pan; a.connect(s).connect(bus); } else a.connect(bus); return a; };
  function clip(k, at = 0, v = 1, rate = 1, p, bus) { const b = buf[k]; if (!b) return; const { g, pan } = place(p); if (g * v < .012) return; const s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(out(g * v, pan, bus)); s.start(ac.currentTime + at); return s; }
  // Dzwoneczek i drewienko: kilka składowych, które gasną w różnym tempie
  function bell(at, f, v, len = .9, parts = [[1, 1, 1], [2.76, .35, .5], [5.4, .14, .25]], p) { const { g, pan } = place(p), o = out(g * v, pan), t = ac.currentTime + at; for (const [m, a, l] of parts) { const s = ac.createOscillator(), e = ac.createGain(); s.frequency.value = f * m; e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(a, t + .004); e.gain.exponentialRampToValueAtTime(.0001, t + len * l); s.connect(e).connect(o); s.start(t); s.stop(t + len * l + .02); } }
  const WOOD = [[1, 1, .5], [3.9, .3, .18], [9.2, .1, .08]], wood = (at, f, v, p) => bell(at, f, v, .45, WOOD, p);
  let NB; const nbuf = () => NB ??= (() => { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  function hiss(at, len, v, f, q = 1.2, p, type = 'bandpass') { const { g, pan } = place(p), t = ac.currentTime + at, s = ac.createBufferSource(), l = ac.createBiquadFilter(), e = ac.createGain(); s.buffer = nbuf(); l.type = type; l.frequency.value = f; l.Q.value = q; e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(v * g + .0002, t + Math.min(.01, len * .2)); e.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(l).connect(e).connect(out(1, pan)); s.start(t, Math.random()); s.stop(t + len + .02); }
  const S = {
    cluck(p) { const r = rnd(.88, 1.14), n = pick([1, 2, 2, 3, 4]), k = 1 + (Math.random() * 11 | 0); let t = 0; for (let i = 0; i < n; i++) { clip('kl' + (1 + (k + (Math.random() < .5 ? 0 : 1)) % 11), t, rnd(.4, .62), r * rnd(.97, 1.03), p); t += rnd(.17, .3); } },
    lay(p) { clip(pick(['jajo1', 'jajo2', 'jajo2', 'jajo3']), 0, .42, rnd(.94, 1.08), p); },
    crow(p) { clip(pick(['pieje1', 'pieje2', 'pieje3', 'pieje4']), 0, .5, rnd(.95, 1.05), p); },
    peep(p) { let t = 0; const r = rnd(.95, 1.12); for (let i = pick([1, 2, 3]); i > 0; i--) { clip('pisk' + (1 + (Math.random() * 6 | 0)), t, .3, r * rnd(.97, 1.04), p); t += rnd(.2, .38); } },
    egg(p) { wood(0, 520 * rnd(.96, 1.05), .3, p); wood(.055, 780 * rnd(.97, 1.04), .2, p); },
    coin(p) { bell(0, 1318, .1, .5, undefined, p); bell(.07, 1760, .13, .9, undefined, p); for (let i = 0; i < 4; i++) bell(.1 + i * rnd(.03, .05), rnd(3200, 5200), .025, .16, undefined, p); },
    grain(p) { for (let i = 0; i < 26; i++) hiss(Math.pow(Math.random(), 1.4) * .5, rnd(.012, .03), rnd(.05, .2), rnd(2600, 7200), 3, p); hiss(0, .3, .1, 4200, .7, p); },
    build(p) { for (const [a, f] of [[0, 1], [.21, 1.05], [.42, .97], [.63, 1.1]]) { hiss(a, .05, .5, 1900, .8, p); wood(a, 185 * f, .55, p); wood(a, 410 * f, .2, p); } [523, 659, 784].forEach((f, i) => bell(.86 + i * .09, f, .1, .9, undefined, p)); },
    win(p) { [523, 659, 784, 1047, 1319].forEach((f, i) => bell(i * .1, f, .13, 1.4, undefined, p)); bell(.5, 2093, .05, 1.6, undefined, p); },
    no(p) { wood(0, 233, .4, p); wood(.13, 196, .42, p); },
    tap() { wood(0, 640, .07); }, tick(p) { hiss(0, .03, .16, 2600, 2, p); wood(0, 900 * rnd(.94, 1.06), .07, p); }, tok(p) { wood(0, 640 * rnd(.92, 1.08), .1, p); },
    bike(p) { for (const t of [0, .17]) { bell(t, 2350, .09, .7, undefined, p); bell(t + .02, 2480, .05, .6, undefined, p); } },
    creak(p) { clip('skrzyp', 0, .22, rnd(.85, 1.05), p); }, door(p) { clip('drzwi', 0, .16, rnd(1.1, 1.3), p); },
  };
  // TŁO: nagranie gra w kółko, a kolejne kopie zachodzą na siebie, więc nie słychać szwu
  const beds = {}; function bed(k, v, p, rate = 1, bus = amb) {
    const b = beds[k] ??= { cur: 0, next: 0 }, { g, pan } = place(p), want = v * g; b.cur += (want - b.cur) * .08; if (b.cur < .004 && want < .004) { b.cur = 0; if (b.n) b.n.gain.value = 0; return; } const B = buf[k]; if (!B) return;
    if (!b.n) { b.n = ac.createGain(); if (ac.createStereoPanner) { b.p = ac.createStereoPanner(); b.n.connect(b.p).connect(bus); } else b.n.connect(bus); } b.n.gain.setTargetAtTime(b.cur, ac.currentTime, .05); b.p?.pan.setTargetAtTime(pan, ac.currentTime, .1);
    b.rate = rate; b.live = (b.live || []).filter(s => { if (s.end < ac.currentTime) return false; s.n.playbackRate.setTargetAtTime(rate, ac.currentTime, .15); return true; });
    if (ac.currentTime > b.next) { const s = ac.createBufferSource(), e = ac.createGain(), F = Math.min(1, B.duration * .22), r = rate * rnd(.985, 1.015), len = B.duration / r, t = ac.currentTime + .02; s.buffer = B; s.playbackRate.value = r; e.gain.setValueCurveAtTime(Float32Array.from({ length: 17 }, (_, i) => Math.sin(i / 16 * Math.PI / 2)), t, F); e.gain.setValueCurveAtTime(Float32Array.from({ length: 17 }, (_, i) => Math.cos(i / 16 * Math.PI / 2)), t + len - F - .02, F); s.connect(e).connect(b.n); s.start(t); s.stop(t + len); b.live.push({ n: s, end: t + len }); b.next = t + len - F - .04; }
  }
  // Maszyny tworzone w kodzie: szum przez filtr i ewentualnie buczenie silnika
  const mach = {}; function engine(k, v, p, { f = 400, q = .7, hum = 0, hv = 0, type = 'lowpass', am = 0 }) {
    const { g, pan } = place(p), want = v * g, m = mach[k]; if (!m && want < .003) return; const M = m || (mach[k] = (() => { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), n = ac.createGain(), a = ac.createGain(), o = ac.createOscillator(), h = ac.createGain(), P = ac.createStereoPanner?.(); s.buffer = nbuf(); s.loop = true; l.type = type; n.gain.value = 0; o.type = 'triangle'; const w = ac.createOscillator(), wg = ac.createGain(); w.connect(wg).connect(a.gain); s.connect(l).connect(a).connect(n); o.connect(h).connect(n); P ? n.connect(P).connect(amb) : n.connect(amb); s.start(); o.start(); w.start(); return { l, n, o, h, P, w, wg }; })()), t = ac.currentTime;
    M.n.gain.setTargetAtTime(want, t, .18); M.l.frequency.setTargetAtTime(f, t, .1); M.l.Q.value = q; M.o.frequency.setTargetAtTime(hum || 50, t, .1); M.h.gain.setTargetAtTime(hv, t, .1); M.w.frequency.setTargetAtTime(am || 1, t, .1); M.wg.gain.setTargetAtTime(am ? .45 : 0, t, .1); M.P?.pan.setTargetAtTime(pan, t, .1);
  }
  // CO KLATKĘ: patrzy, co dzieje się na farmie, i z tego układa dźwięki
  const T = { hen: 2, chick: 3, cock: 25, bird: 4, lay: 0, tick: 0, beep: 0 }, was = {}, V = window.THREE && new THREE.Vector3();
  function frame(dt, farm, st, run, home) {
    if (!on || !ac || ac.state !== 'running') return; const cam = farm.cam, E = cam.matrixWorld.elements, t = farm.tour, inside = !!t, vr = !!farm.vr, own = inside || vr, v = farm.view, zoom = v.zoom || 1; ear.cx = E[12]; ear.cz = E[14]; ear.rx = E[0]; ear.rz = E[2];
    if (own) { ear.x = E[12]; ear.z = E[14]; ear.k = 1; ear.near = 2.6; } else { ear.x = v.x; ear.z = v.z; ear.k = lim(1.05 / Math.pow(zoom, .75), .2, 1.15); ear.near = 3 + zoom * 1.5; }
    wet.gain.setTargetAtTime(inside ? .3 : .05, ac.currentTime, .3); const quiet = run ? 1 : home ? .7 : .35, outd = inside ? .22 : 1, night = st.dark !== undefined, cold = tempOut(st), day = night ? 0 : lim(Math.min(st.t / .06, (1 - st.t) / .1), 0, 1), far = own ? 1 : lim(.55 + zoom * .12, .6, 1);
    // pora dnia i pogoda
    const warm = lim((cold - 1) / 8, 0, 1); bed('ptaki', .55 * day * warm * outd * quiet * far); bed('swierszcze', .42 * (1 - day) * lim((cold - 7) / 6, 0, 1) * outd * quiet * far); bed('wiatr', (.1 + .5 * (1 - warm) + (own ? 0 : lim((zoom - 1.5) * .05, 0, .15))) * outd * quiet);
    if (run && (T.bird -= dt) < 0) { T.bird = rnd(3, 11); if (day > .5 && warm > .4 && !inside) { const p = { x: ear.x + rnd(-14, 14), z: ear.z + rnd(-14, 4), v: .55 }; Math.random() < .2 ? clip('drozd', 0, .5, rnd(.95, 1.05), p, amb) : clip(pick(['ptak1', 'ptak2', 'ptak3']), 0, .45, rnd(.92, 1.12), p, amb); } }
    // kury, pisklęta i kogut
    const hall = t ? t.i < 0 ? st.hens.length : st.halls[t.i]?.n || 0 : 0; bed('stado', inside && !night ? .28 + Math.min(.34, hall / 260) : 0); bed('stado2', inside && !night ? .12 + Math.min(.22, hall / 400) : 0, undefined, .97);
    if (run && (T.hen -= dt) < 0) { let p = null, n = 0; if (inside) { const q = t.mem && pick(t.mem.filter(Boolean)); n = hall; if (q && !night) p = { x: t.c.x + t.m * q.x, z: t.c.z + q.z }; } else { const L = [...farm.birds.values()].filter(b => b.bed !== 'in' && b.kd !== 'cock' && b.kd !== 'chick' && Math.hypot(b.x - ear.x, b.z - ear.z) < 14); n = L.length; if (n) p = pick(L); } if (p) play('cluck', { x: p.x, z: p.z, v: inside ? .8 : .75 }); T.hen = rnd(.7, 2.6) * lim(9 / Math.max(3, n), .45, 2.2) * (night ? 4 : 1); }
    if (run && st.chicks.length && (T.chick -= dt) < 0) { const L = [...farm.birds.values()].filter(b => b.kd === 'chick' && b.bed !== 'in'); if (L.length && !inside) { const b = pick(L); play('peep', { x: b.x, z: b.z, v: .75 }); } T.chick = rnd(1.6, 5) / Math.min(2, .7 + L.length / 4); }
    if (run && !night && (T.cock -= dt) < 0) { const b = farm.birds.get(farm.rooster.h.id); if (b && b.bed !== 'in') { play('crow', { x: b.x, z: b.z, v: inside ? .35 : .6 }); if (Math.random() < .4) clip(pick(['pieje1', 'pieje4']), rnd(3, 5), .06, .93, undefined, amb); } T.cock = rnd(45, 130); }
    T.lay -= dt; for (const e of t?.nest || []) if (e.laid && !e.heard) { e.heard = 1; if (T.lay < 0) { T.lay = 5; play('lay', { x: t.c.x + t.m * e.x, z: t.c.z - 2, v: .9 }); } }
    // taśmy, sortownica i wentylatory
    const belt = farm.busy && run ? 1 : 0; engine('tasma', .1 * belt, inside ? t.i < 0 ? { x: 3.2, z: t.c.z } : { x: t.c.x, z: t.c.z - 1.9 } : farm.central ? { x: -6, z: -1 } : { x: 3.2, z: .6 }, { f: 620, hum: 98, hv: .16, am: 7.5 });
    const S2 = farm.packM?.S; if (S2 && run) { T.tick -= dt; const k = S2.kick.findIndex(x => x > .93); if (k >= 0 && T.tick < 0) { T.tick = .25; play('tick', { x: GRADE.x + (k ? GRADE.lane[k - 1] : GRADE.out), z: GRADE.z, v: .8 }); play('tok', { x: GRADE.x + 2, z: GRADE.z, v: .5 }); } engine('sort', S2.eggs.length || S2.out.length ? .05 : 0, { x: GRADE.x + 1.8, z: GRADE.z }, { f: 900, hum: 140, hv: .1, am: 12 }); }
    const fs = st.clima ? fanSpeed(st) : 0; { let p = { x: MAIN.x - 6, z: MAIN.z }, best = isMain(st) ? Math.hypot(p.x - ear.x, p.z - ear.z) : 1e9; st.halls.forEach((h, i) => { const c = HALL_AT(i), d = Math.hypot(c.x - 6 - ear.x, c.z - ear.z); if (d < best) { best = d; p = { x: c.x - 6, z: c.z }; } }); engine('wentylator', best < 1e8 && run ? Math.min(.16, fs * .014) : 0, inside ? { x: t.c.x - 6, z: t.c.z } : p, { f: 260 + fs * 26, hum: 34 + fs * 3.2, hv: .22, am: 2 + fs * .8 }); }
    // pojazdy
    let tr = null; for (const m of [farm.coopM, ...farm.halls]) { const q = m?.dung?.tractor; if (q?.visible) tr = q; } const at = m => { m.getWorldPosition(V); return { x: V.x, z: V.z }; }, sp = (k, p) => { const w = was[k] || p, s = Math.hypot(p.x - w.x, p.z - w.z) / Math.max(dt, .001); was[k] = p; was[k + 's'] = (was[k + 's'] || 0) * .9 + Math.min(s, 6) * .1; return was[k + 's']; };
    if (tr) { const p = at(tr), s = sp('tr', p); bed('diesel', .75, p, .78 + s * .07, fx); } else { was.tr = null; bed('diesel', 0, undefined, .8, fx); }
    const fe = farm.feedM?.visible ? farm.feedM : null, ri = farm.rideM?.visible && onRoad(st) && st.ride > 1 ? farm.rideM : null; if (fe && (!ri || st.ride < 4)) { const p = at(fe); bed('ciezarowka', .7, p, .85 + sp('fe', p) * .08, fx); } else if (ri && st.ride > 3) { const p = at(ri); bed('ciezarowka', .75, p, .85 + sp('ri', p) * .09, fx); } else bed('ciezarowka', 0, undefined, 1, fx);
    if (ri && st.ride < 4) { const p = at(ri); bed('auto', .75, p, .9 + sp('ri', p) * .16, fx); } else bed('auto', 0, undefined, 1, fx); if (!ri && !fe) was.ri = was.fe = null;
    const y = farm.yardW; if (y && run && y.path.length) { const c = y.path[0], p = { x: y.x, z: y.z }, s = sp('wozek', p); engine('wozek', .035 + Math.min(.06, s * .04), p, { f: 700 + s * 300, hum: 210 + s * 120, hv: .3 }); if (c[0] === 'back' && (T.beep -= dt) < 0) { T.beep = .85; bell(0, 1180, .05, .32, [[1, 1, 1], [2, .2, 1]], p); } } else engine('wozek', 0, undefined, { f: 700 });
    // bramy, klapy i drzwi domu: skrzypnięcie, gdy ruszają
    let roll = null; [farm.coopM, ...farm.halls].forEach((m, i) => { if (!m?.move) return; const go = m.slid > .01 && m.slid < .99, p = { x: m.position.x + 3, z: m.position.z + 1.2 }; if (go) roll = p; if (go && !was['g' + i] && run) play('creak', { ...p, v: .7 }); was['g' + i] = go; }); engine('brama', roll && run ? .1 : 0, roll || was.roll, { f: 340, am: 9 }); was.roll = roll || was.roll;
    const d = farm.house?.door?.rotation.y || 0; if (d > .15 && !was.door && run) { const [x, z] = atHouse(DOOR.x, 2); play('door', { x, z, v: .7 }); } was.door = d > .15;
  }
  function play(n, p) { try { if (wake()) S[n]?.(p); } catch {} }
  const save = () => { try { localStorage.setItem('kurze-dzwiek', on ? '1' : '0'); localStorage.setItem('kurze-glos', JSON.stringify(vol)); } catch {} };
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : on && ac.resume(); });
  return { play, wake, frame(...a) { try { frame(...a); } catch (e) { if (!Sound.err) console.error(Sound.err = e); } }, get on() { return on; }, vol, setVol(k, v) { vol[k] = v; levels(); save(); }, toggle() { on = !on; save(); if (on) { wake(); play('coin'); } else ac?.suspend(); return on; }, get ac() { return ac; }, buf, get master() { return end; } };
})();
