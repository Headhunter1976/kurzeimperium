// ZASADY GRY. Bez grafiki i sterowania, więc telefon i gogle użyją tych samych funkcji.
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const zl = v => (Math.round(v * 100) / 100).toLocaleString('pl-PL', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) + '\u00a0zł';
const eggs = n => n + (n === 1 ? ' jajko' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? ' jajka' : ' jajek');

const freshName = (list, used) => list.find(n => !used.some(h => h.name === n)) || list[Math.random() * list.length | 0];
function addHen(st, id = st.nextId++, tint = (id - 1) % FEATHERS.length, b = 'w') {
  const h = { id, b, name: freshName(NAMES, st.hens), tint, mood: 70, pet: false, lay: [], d0: st.day };
  st.hens.push(h); return h;
}
function newGame() {
  const st = { v: 1, day: 1, t: .04, money: START.money, sack: START.sack, trough: START.trough, basket: 0, nest: 2, grass: [], hens: [], nextId: 1, cust: [], plan: [], task: 0, live: false,
    stats: { collected: 0, sold: 0, grain: 0, fills: 0 }, today: { laid: 0, sold: 0, earned: 0 } };
  upgrade(st); for (let i = 0; i < START.hens; i++) addHen(st);
  planDay(st); return st;
}
function validSave(s) {
  return s && s.v === 1 && [s.day, s.t, s.money, s.sack, s.trough, s.basket, s.nest, s.nextId, s.task].every(Number.isFinite) && [s.hens, s.grass, s.cust, s.plan].every(Array.isArray) && s.hens.length && s.stats && s.today ? upgrade(s) : null;
}
// Dokłada nowości z etapu 2 do starszego zapisu
function upgrade(s) {
  if (s.incLevel === undefined) s.task = Math.min(s.task, 7);
  s.incLevel ??= 0; s.inc ??= []; s.chicks ??= []; s.cocks ??= []; s.coop ??= 0; s.cockRate ??= 1;
  s.sat ??= 0; s.crates ??= 0; s.ride ??= 0; s.trip ??= null; s.deals ??= []; s.pause ??= {}; s.rate ??= 1;
  s.belt ??= false; s.autoFeed ??= false; s.autoBuy ??= false; s.halls ??= []; s.debt ??= 0; s.instal ??= 0;
  if (s.len === undefined) { const was = s.dayLen || 90; delete s.dayLen; s.coop ??= 0; s.len = autoLen(s); if (!s.live && s.day > 1 && s.len > was) s.longer = 1; }   // dłuższy dzień także na starszych farmach
  if (s.yard === undefined) { const n = s.hens.length + s.cocks.length; s.yard = n > 24 ? 2 : n > 11 ? 1 : 0; if (s.won) s.task++; }   // starsze farmy dostają wybieg w prezencie
  s.y0 ??= new Date().getFullYear(); if (s.live === undefined) { s.live = true; s.news = s.day > 1; } s.seen ??= Date.now(); delete s.away; s.incFirst ??= true; s.mixEco ??= true; s.sorter ??= false; s.brand ??= { name: '', color: 0 }; s.fame ??= 0; s.won ??= 0;
  if (s.grader === undefined) { if (s.packer !== undefined && s.task >= TASKS.findIndex(t => t.text === 'Kup sortownicę')) s.task++; s.grader = false; s.sz = [0, 0, 0, 0]; s.clsB = 0; }
  if (s.raw === undefined) { s.raw = 0; s.task = s.task > 20 ? s.task + 2 : Math.min(s.task, 18); } if (s.packer === undefined) { const old = TASKS.filter(t => !t.fresh); s.task = s.task < old.length ? TASKS.indexOf(old[s.task]) : TASKS.length; s.packer = s.link = false; } s.printer ??= false; s.robot ??= false; s.bot = null; s.clima ??= false; s.farmNo ??= '0000' + String(1000 + Math.random() * 9000 | 0);
  s.halls.forEach(hallFix); s.eq ??= { perch: 1, straw: 1 };
  s.ecoB ??= 0; s.ecoNest ??= 0; s.staff ??= []; s.paid ??= []; s.jobs ??= {}; for (const h of s.hens) h.b ??= 'w'; for (const c of [...s.chicks, ...s.inc]) c.b ??= 'w';
  for (const k of ['put', 'hatched', 'cocks', 'signed', 'deliveries', 'market', 'town', 'eco']) s.stats[k] ??= 0;
  if (!s.fix40) { s.fix40 = 1; const id = 'koszyczek', d = s.deals.find(d => d.id === id);   // zamówienia nie dało się zawieźć rowerem, zanim doszły raty: oddajemy umowę i zaufanie
    if (d) d.trust = TRUST; else if (s.pause[id] > now(s)) { delete s.pause[id]; s.deals.push({ id, from: now(s), due: now(s) + 2, trust: TRUST }); s.sorry = true; } }
  if (!s.tv) { s.tv = 1; if (s.task < 15) { const i = TASKS.slice(0, 15).findIndex(t => t.now(s) < t.goal); s.task = i < 0 ? 15 : i; } } s.sur ??= { i: s.day > 3 ? 9 : 0, at: s.day > 3 ? s.day + 1.3 : SURPRISE.first[0][0] }; s.stray ??= null;
  return s;
}
// --- Zbyt: sąsiedzi, targ, umowy, wyjazdy ---
const now = st => st.day + st.t;
const eggPrice = st => Math.round(EGG.price * (1 - SATE.cut * st.sat) * 20) / 20;
function quoteMarket(st, n, eco = 0, f = 1) {   // najpierw jajka eko, bo są droższe
  let r = st.rate, sum = 0; for (let i = 0; i < n + eco; i++) { sum += MARKET.price * mult(st) * r * (i < eco ? ECO.market : 1); r = Math.max(MARKET.floor, r * (1 - MARKET.drop)); } return { pay: Math.round(sum * f * 10) / 10, r };
}
const shop = id => SHOPS.find(s => s.id === id);
const mult = st => (1 + (st.sorter ? SORTER.bonus : 0) + (st.packer ? PACKER.bonus : 0)) * (1 + FAME.bonus * st.fame / 100);   // o ile więcej płaci miasteczko
const dealPrice = (st, s) => Math.round(s.price * mult(st) * 100) / 100;
const canSign = (st, s) => st.ride > 0 && roomy(st, s) && (!s.print || st.printer) && (!s.big || st.grader) && st.fame >= (s.fame || 0) && st.stats.deliveries >= s.need && !st.deals.some(d => d.id === s.id) && !(st.pause[s.id] > now(st));
function sign(st, id) { const s = shop(id); if (!canSign(st, s)) return false; st.deals.push({ id, from: now(st), due: now(st) + s.every, trust: TRUST }); st.stats.signed++; return true; }
const open = (st, d) => now(st) >= d.from;                              // czy można już wieźć kolejną dostawę
function buyRide(st) { const n = RIDES[st.ride + 1]; if (!n || st.trip || st.money < n.price) return false; st.money -= n.price; st.ride++; return true; }
function barterRide(st) { if (st.ride || st.basket < BARTER) return false; st.basket -= BARTER; st.raw = Math.max(0, st.raw - BARTER); st.stats.sold += BARTER; st.today.sold += BARTER; st.ride = 1; return true; }
function buyCrates(st) { const n = CRATES[st.crates + 1]; if (!n || st.money < n.price) return false; st.money -= n.price; st.crates++; return true; }
// --- Sortownica: klasy wagowe. sz to liczba jajek S, M, L i XL w magazynie, razem tyle co stock ---
const SMALL_FIRST = [0, 1, 2, 3], BIG_FIRST = [2, 3, 1, 0], BIG_DOWN = [3, 2, 1, 0], sizesOf = st => st.grader ? [...st.sz] : [0, stock(st), 0, 0];
function takeSz(z, n, order) { let v = 0; for (const i of order) { const k = Math.min(z[i], n); z[i] -= k; n -= k; v += k * GRADER.pay[i]; } return v + n; }   // zwraca wartość zabranych jajek w cenach klasy M
// Młoda kura niesie mniejsze jajka, dojrzała i zadowolona większe. Rasa też ma znaczenie.
const EGG_G = { w: 0, n: 1, z: -2.5, m: 2.5 }, eggGram = (b, age, mood) => 52 + 9 * clamp(age / 20, 0, 1) + 5 * mood / 100 + EGG_G[b];
const below = x => { const t = 1 / (1 + .3275911 * Math.abs(x) / Math.SQRT2), e = 1 - (((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - .284496736) * t * t * Math.exp(-x * x / 2) - .254829592 * t * Math.exp(-x * x / 2); return x < 0 ? (1 - e) / 2 : (1 + e) / 2; };
function sizeMix(st) {   // jaka część jajek wpada do S, M, L i XL
  const out = [0, 0, 0, 0]; let sum = 0; const hot = CLIMATE.small * heatLoss(st) / CLIMATE.max, add = (g, w) => { const c = GRADER.from.map(f => below((f - g + hot) / GRADER.sd)); sum += w; out[0] += w * c[0]; out[1] += w * (c[1] - c[0]); out[2] += w * (c[2] - c[1]); out[3] += w * (1 - c[2]); };
  for (const h of st.hens) add(eggGram(h.b, h.d0 === undefined ? 30 : now(st) - h.d0, h.mood), BREEDS[h.b].lay * (.5 + h.mood / 200));
  for (const h of st.halls) if (h.n) for (const [b, n] of Object.entries(hallFix(h).k)) if (n) add(eggGram(b, h.age, h.mood), n * BREEDS[b].lay * .9);
  return sum ? out.map(v => v / sum) : [.1, .5, .35, .05];
}
function sizeSync(st) {   // nowe jajka przechodzą przez wagę, a z tych, które ubyły, najpierw znikają małe
  const z = st.sz; let n = stock(st) - z.reduce((a, b) => a + b, 0); if (n < 0) takeSz(z, -n, SMALL_FIRST); if (n <= 0) return;
  const m = sizeMix(st); for (; n > 0; n--) { if (Math.random() < GRADER.crack) { if (Math.random() < st.ecoB / stock(st)) st.ecoB--; else if (st.basket) st.basket--; else st.ecoB--; st.clsB++; continue; } let a = Math.random(), i = 0; while (i < 3 && (a -= m[i]) > 0) i++; z[i]++; }
}
const buyGrader = st => !st.grader && st.packer && buy(st, GRADER.price, () => { st.grader = true; st.sz = [0, 0, 0, 0]; st.clsB = 0; sizeSync(st); });
// Podpowiada, co zabrać: najpierw to, co najpilniejsze.
function suggest(st, push) {   // push: magazyn się zapełnia, więc lepsza część zamówienia niż targ
    // najpilniejsze najpierw; część zamówienia tylko wtedy, gdy zapełni pojazd
  const full = RIDES[st.ride]?.cap || 0; let cap = full, n = st.basket, e = st.ecoB, keep = ecoKeep(st); const l = [], z = sizesOf(st);
  for (const d of [...st.deals].sort((a, b) => a.due - b.due)) { const s = shop(d.id); if (s.pickup || !open(st, d) || !cap) continue; const k = Math.min(owes(d), cap, s.eco ? e : n + ecoFree(st, e, keep, d), s.big ? z[2] + z[3] : 1e9); if (!k || k < owes(d) && (push ? k < full * .3 : k < full * .75 || owes(d) <= full)) continue; l.push(d.id); cap -= k; takeSz(z, k, s.big ? BIG_FIRST : SMALL_FIRST); if (s.eco) { e -= k; keep = Math.max(0, keep - k); } else { const m = Math.min(n, k); n -= m; e -= k - m; } }
  return l;
}
// Zwykły kupiec weźmie też jajka eko, gdy brakuje zwykłych. Pan Rysiek i hurtownia zostawiają kupcom eko tyle, ilu jajek kury nie zdążą znieść do terminu. Gdy pakujesz sam, decydujesz o wszystkich.
const ecoDay = st => (perHen(st) >= RUN.perHen ? st.hens.reduce((a, h) => a + (BREEDS[h.b].eco ? BREEDS[h.b].lay : 0), 0) : 0) + st.halls.reduce((a, h) => a + (h.eco ? hallPerDay(st, h) : 0), 0), farmDay = st => layPerDay(st) + st.halls.reduce((a, h) => a + hallPerDay(st, h), 0), wantDay = st => st.deals.reduce((a, d) => a + shop(d.id).n / shop(d.id).every, 0);
const ecoKeep = st => st.deals.reduce((a, d) => a + (shop(d.id).eco && open(st, d) ? clamp(owes(d) - ecoDay(st) * .85 * Math.max(0, d.due - now(st) - .3), 0, owes(d)) : 0), 0), rescue = (st, d) => !!d && open(st, d) && d.due - now(st) < 1, ecoFree = (st, e, keep, d) => st.mixEco || rescue(st, d) ? Math.max(0, Math.floor(e - keep)) : 0;   // rescue: ostatni dzień umowy. Wtedy nadwyżka eko dopełnia zamówienie zawsze, żeby umowa nie przepadła
const owes = d => shop(d.id).n - (d.got || 0);                                 // ile jajek brakuje do pełnego zamówienia
// Ile jajek trzeba trzymać na zamówienia: sprawdza każdy termin po kolei i odejmuje to, co kury zdążą znieść
const holdFor = (st, deals, day) => { let need = 0, hold = 0; for (const d of [...deals].sort((a, b) => a.due - b.due)) { if (shop(d.id).pickup && shop(d.id).n > CRATES[st.crates].cap) continue; need += owes(d); hold = Math.max(hold, need - day * .7 * Math.max(0, d.due - now(st) - .4)); } return Math.ceil(hold); };
// Plan Pana Rysieka: najpierw umowy, a na targ tylko prawdziwa nadwyżka
function plan(st) {
  if (!st.ride || st.trip) return null; const cap = CRATES[st.crates].cap, all = stock(st), full = RIDES[st.ride].cap, busy = all > cap * .75; let ids = suggest(st); if (busy) ids = [...new Set([...ids, ...suggest(st, true)])]; if (!load(st, ids, false).ok) ids = suggest(st);
  const l = load(st, ids, false), rest = st.deals.map(d => { const k = l.q[d.id] || 0; return k < owes(d) ? { id: d.id, got: (d.got || 0) + k, due: d.due } : { id: d.id, got: 0, due: d.due + shop(d.id).every }; }), after = all - l.n; let spare = after - holdFor(st, rest, farmDay(st)); if (all > cap * .92) spare = Math.max(spare, after - cap * .6);
  const big = rest.find(d => shop(d.id).big); if (big && all <= cap * .92) spare = Math.min(spare, l.z[0] + l.z[1] + Math.max(0, l.z[2] + l.z[3] - owes(big)));   // duże jajka czekają na hotel
  if (st.ride > 3 && all <= cap * .5) spare = Math.min(spare, after - cap * .12);   // trochę zapasu zawsze zostaje w chłodni
  spare = Math.floor(clamp(spare, 0, full - l.n)); const ecoUsed = ids.reduce((a, id) => a + (shop(id).eco ? l.q[id] : l.qe[id] || 0), 0), eLeft = st.ecoB - ecoUsed, nLeft = after - eLeft, e = Math.min(spare, Math.max(0, eLeft - holdFor(st, rest.filter(d => shop(d.id).eco), ecoDay(st)))), n = Math.min(spare - e, nLeft);
  const truck = st.ride > 3, top = all > cap * .5 || truck && ids.length > 0;   // ciężarówka zabiera przy okazji nadwyżkę na targ
  if (truck && !busy && l.n + (top ? n + e : 0) < PALLET.egg && ids.length && Math.min(...ids.map(id => st.deals.find(d => d.id === id).due)) - now(st) > .6) return null;   // z kilkoma jajkami nie jedzie, dopóki termin nie nagli
  return ids.length || busy && n + e >= Math.min(20, full * .25) ? { ids, n: top ? n : 0, e: top ? e : 0 } : null;
}
function load(st, ids, market) {   // q: ile jedzie do każdego sklepu, bo duże zamówienie można wozić w ratach; left i leftE: ile jeszcze można zabrać
  let cap = RIDES[st.ride]?.cap || 0, a = st.basket, b = st.ecoB, n = 0, ok = true, keep = 0; const q = {}, qe = {}, z = sizesOf(st);
  for (const id of ids) { const s = shop(id), d = st.deals.find(d => d.id === id), k = q[id] = Math.max(0, Math.min(d ? owes(d) : 0, cap, s.eco ? b : a + ecoFree(st, b, keep, d), s.big ? z[2] + z[3] : 1e9)); if (!k) ok = false; takeSz(z, k, s.big ? BIG_FIRST : SMALL_FIRST); cap -= k; n += k; if (s.eco) b -= k; else { const m = Math.min(a, k); a -= m; b -= qe[id] = k - m; } }
  const me = market && ok ? Math.min(b, cap, market.e ?? 1e9) : 0, mn = market && ok ? Math.min(a, cap - me, market.n ?? 1e9) : 0;
  const zl = [...z], f = mn + me && st.grader ? takeSz(zl, mn + me, st.deals.some(d => shop(d.id).big) ? SMALL_FIRST : BIG_DOWN) / (mn + me) : 1;   // f: ile razy droższe są zabrane klasy
  return { n, ok, z, zl, f, big: z[2] + z[3], q, qe, a, b, cap, keep, left: Math.min(a + ecoFree(st, b, keep), cap), leftE: Math.min(b, cap), mn, me, market: mn + me };
}
const quitDeal = (st, id) => { const n = st.deals.length; st.deals = st.deals.filter(d => d.id !== id); return st.deals.length < n; };   // rezygnacja bez kary, umowę można podpisać znowu
function depart(st, ids, market) {
  if (st.grader) sizeSync(st);
  const l = load(st, ids, market); if (!st.ride || st.trip || !l.ok || !(l.n + l.market)) return false;
  let pay = 0;
  for (const id of ids) { const d = st.deals.find(d => d.id === id), s = shop(id), k = l.q[id]; pay += k * dealPrice(st, s); if (s.eco) st.ecoB -= k; else { st.ecoB -= l.qe[id]; st.basket -= k - l.qe[id]; } if (k < owes(d)) { d.got = (d.got || 0) + k; continue; } d.got = 0; d.from = d.due; d.due += s.every; d.trust = Math.min(TRUST, d.trust + 1); st.stats.deliveries++; }
  if (l.market) { const q = quoteMarket(st, l.mn, l.me, l.f); pay += q.pay; st.rate = q.r; st.stats.market += l.market; st.basket -= l.mn; st.ecoB -= l.me; }
  if (st.grader) st.sz = l.zl; st.stats.sold += l.n + l.market; st.today.sold += l.n + l.market;
  const load1 = l.n + l.market, all = stock(st) + load1, bare = Math.min(st.raw, all), raw = Math.max(0, load1 - (all - bare)); st.raw = bare - raw;   // najpierw jadą te już ostemplowane
  st.trip = { k: 0, dur: RIDES[st.ride].time + STOP * (ids.length + (l.market ? 1 : 0)), pay, eggs: l.n + l.market }; if (st.ride > 3 && st.sorter) { st.trip.pal = Math.min(PALLET.max, Math.ceil(load1 / PALLET.egg)); st.trip.hold = 0; } if (raw) { st.trip.raw = raw; st.trip.k = st.trip.k0 = -raw * PRINTER.byHand / st.trip.dur; } return true;
}
let dock = null;     // scena mówi, czy wózek jeszcze ładuje; bez sceny ciężarówka rusza od razu
function tripStep(st, d, ev) {
  if (!st.trip) return; { const t = st.trip; if (t.pal && t.k >= 0) { if (dock && !st.away && t.hold < PALLET.wait && dock(t)) { t.k = 0; t.hold += d; return; } t.pal = 0; ev('off', t); } }
  st.trip.k += d / st.trip.dur; if (st.trip.k >= 1) { const t = st.trip; st.trip = null; st.money += t.pay; st.today.earned += t.pay; st.stats.town += t.pay; ev('back', t); } }
function trade(st, d, ev) {
  st.sat = Math.max(0, st.sat - SATE.hungry * d); st.rate += (1 - st.rate) * MARKET.recover * d; st.fame = Math.max(0, st.fame - FAME.fade * d);
  tripStep(st, d, ev);
  if (st.away) for (const c of st.deals) c.due += d;                  // terminy stoją, gdy nikogo nie ma
  for (const c of [...st.deals]) if (now(st) > c.due) {
    c.trust--; c.got = 0; c.from = now(st); c.due = now(st) + shop(c.id).every;
    if (c.trust < 1) { st.deals.splice(st.deals.indexOf(c), 1); st.pause[c.id] = now(st) + 4; ev('lost', shop(c.id)); } else ev('late', shop(c.id));
  }
}
// --- Linia produkcyjna: hale liczą kury hurtem ---
// Stado hali: ile kur której rasy. Mieszanka eko niesie tyle, co dawniej zwykła hala eko.
const mixOf = (eco, n) => eco ? { z: Math.round(n / 4), m: n - Math.round(n / 4) } : { w: n }, hallBreeds = h => h.eco ? ['z', 'm'] : ['w', 'n'];
const hallFix = h => { if (!(h.mood >= 0)) h.mood = HALL_MOOD.base; h.k ??= mixOf(h.eco, h.n); h.eq ??= {}; h.age ??= h.n ? 30 : 0; return h; };
// i: numer hali, a -1 to hala główna
const eqOf = (st, i) => i < 0 ? st.eq ??= { perch: 1, straw: 1 } : hallFix(st.halls[i]).eq, eqMood = eq => EQUIP.reduce((a, e) => a + (eq[e.id] ? e.mood : 0), 0), hallBase = h => (h.eco ? HALL_MOOD.eco : HALL_MOOD.base) + eqMood(h.eq), calmOf = st => HEN.calm + (isMain(st) ? eqMood(eqOf(st, -1)) : 0);
function buyEquip(st, i, id) { const e = EQUIP.find(e => e.id === id), eq = eqOf(st, i); return !!e && !eq[id] && (!e.need || !!eq[e.need]) && buy(st, e.price, () => eq[id] = 1); }
const hallHens = st => st.halls.reduce((a, h) => a + h.n, 0);
const buy = (st, price, f) => { if (st.money < price) return false; st.money -= price; f(); return true; };
// Co trzeba mieć wcześniej. Zwraca brakującą rzecz: t to napis na przycisku, go to miejsce, gdzie ją kupić (dział:wiersz albo okienko)
const coldOn = st => st.crates > 3 && !!st.sorter && !!st.link && isMain(st);   // chłodnia stoi osobno, gdy wszystkie jajka idą przez sortownię
const roomy = (st, s) => !s.pickup || CRATES[st.crates].cap >= s.n;   // odbiorca hurtowy bierze wszystko naraz, więc musi się to zmieścić w magazynie
function missing(st, k) {
  const N = { printer: () => !st.belt && ['gniazda z taśmą', 'line:belt'], packer: () => !st.printer && ['drukarka kodów', 'line:printer'], grader: () => !st.packer && ['stół pakujący', 'line:packer'], sorter: () => hallCount(st) < SORTER.halls && [`${SORTER.halls} hale, masz ${hallCount(st)}`, hallCount(st) ? 'halls:hall' : 'halls:main'], link: () => !st.sorter && ['sortownia', 'brand:sorter'], hall: () => st.halls.length >= hallMax(st) && !st.sorter && ['sortownia', 'brand:sorter'], ad: () => !st.brand.name && ['nazwa marki', 'brand:name'], rysiek: () => !st.ride && ['rower', 'town:buyRide'], zosia: () => !st.incLevel && ['inkubator', 'hatch'] };
  const m = N[k]?.(); return m ? { t: m[0], go: m[1] } : null;
}
// Czego brakuje do umowy z kupcem
const shopNeeds = (st, s) => { const m = !st.ride ? ['rower', 'town:buyRide'] : s.print && !st.printer ? ['drukarka kodów', 'line:printer'] : s.big && !st.grader ? ['sortownica', 'line:grader'] : !roomy(st, s) ? ['większy magazyn', 'town:buyCrates'] : null; return m && { t: m[0], go: m[1] }; };
const buyBelt = st => !st.belt && buy(st, BELT.price, () => st.belt = true);
const buyPrinter = st => !st.printer && st.belt && buy(st, PRINTER.price, () => { st.printer = true; st.raw = 0; });
const buyPacker = st => !st.packer && st.printer && buy(st, PACKER.price, () => st.packer = true);
// --- Klimat: długość dnia i temperatura jak w Polsce, a pogoda danego dnia zawsze taka sama ---
const dayOfYear = st => { const q = dateOf(st); return Math.round((Date.UTC(2023, q.m, Math.min(q.d, 28)) - Date.UTC(2023, 0, 1)) / 864e5) + 1; };
const dayLen = st => 12.2 + 4.4 * Math.cos((dayOfYear(st) - 172) / 365 * Math.PI * 2);
function weather(st) {   // hi: najcieplej tego dnia, lo: najzimniej
  const c = weather.c ??= {}; if (c.k !== st.day + '|' + st.y0) { const f = n => { const q = Math.sin((st.day + n) * 12.9898) * 43758.5; return q - Math.floor(q); }, m = 12.5 + 12.5 * Math.cos((dayOfYear(st) - 201) / 365 * Math.PI * 2), w = (f(0) + f(1) * .6 - .8) * 6.5; c.hi = m + w; c.lo = m + w * .6 - 9; c.len = dayLen(st); c.k = st.day + '|' + st.y0; } return c;
}
const tempOut = st => { const w = weather(st), t = st.dark !== undefined ? 1 + st.dark * .5 : st.t; return w.lo + (w.hi - w.lo) * Math.max(0, st.dark !== undefined ? .45 * (1 - st.dark) : Math.sin(Math.PI * Math.min(1, .12 + t * .72))); };
const warmIn = (st, out) => { const v = Math.max(out + CLIMATE.roof, 6 + (out + 10) * .25); return st.clima ? v > 23 ? 23 + (v - 23) * .35 : Math.max(18, v) : v; };   // sterownik: wentylatory w upał, a zimą przymknięte, żeby nie uciekało ciepło
const heatLoss = st => clamp((warmIn(st, weather(st).hi) - CLIMATE.heat) * CLIMATE.perC, 0, CLIMATE.max), lightLoss = st => st.clima ? 0 : clamp((CLIMATE.light - weather(st).len) * CLIMATE.perH, 0, CLIMATE.max);
const climate = st => 1 - heatLoss(st) - lightLoss(st), buyClimate = st => !st.clima && buy(st, CLIMATE.price, () => st.clima = true);
const hallPerDay = (st, h) => Object.entries(hallFix(h).k).reduce((a, [b, n]) => a + n * BREEDS[b].lay, 0) * hallLay(st) * (.7 + .6 * h.mood / 100) * climate(st);
const grainKg = h => Math.ceil(h.n * HALL_MOOD.kg * 10) / 10, canGrain = (st, h) => h.n > 0 && h.fed !== st.day && st.dark === undefined && st.sack >= grainKg(h);
function grainHall(st, i) { const h = st.halls[i]; if (!canGrain(st, h)) return false; st.sack -= grainKg(h); h.fed = st.day; h.mood = Math.min(100, h.mood + HALL_MOOD.grain); return true; }
// Własny obchód: ziarno, jeśli jeszcze go dziś nie było, i premia za wizytę. Zwraca, ile przybyło humoru, albo -1, gdy brakuje paszy.
const visited = (st, i) => (i < 0 ? st.toured : st.halls[i].seen) === st.day;
function visitHall(st, i) {
  if (visited(st, i) || st.dark !== undefined) return 0;
  if (i < 0) { const need = st.hens.length * HALL_MOOD.kg; if (st.sack < need) return -1; st.sack -= need; st.toured = st.day; const up = HALL_MOOD.grain + HALL_MOOD.visit, cap = moodCap(st); for (const h of st.hens) h.mood = Math.min(cap, h.mood + up); return up; }
  const h = st.halls[i]; if (!h.n) return 0; const fed = h.fed === st.day; if (!fed && !grainHall(st, i)) return -1; h.seen = st.day; h.mood = Math.min(100, h.mood + HALL_MOOD.visit); return HALL_MOOD.visit + (fed ? 0 : HALL_MOOD.grain);
}
const hallLay = st => HALL.lay * (st.link ? 1 + LINK.more : 1);
const buyLink = st => !st.link && st.sorter && buy(st, LINK.price, () => st.link = true);
const buyRobot = st => !st.robot && buy(st, ROBOT.price, () => st.robot = true);
const rawEggs = st => Math.min(st.raw, stock(st));                           // jajka bez kodu
// Jaka część jajek na farmie to eko: tak dzielą się kartoniki
const ecoShare = st => { const ok = perHen(st) >= RUN.perHen, e = st.halls.reduce((a, h) => a + (h.eco ? h.n : 0), 0) + (ok ? st.hens.filter(h => BREEDS[h.b].eco).length : 0), all = st.hens.length + hallHens(st); return all ? e / all : 0; };
const codeOf = (st, eco) => `${eco ? 0 : st.hens.length && perHen(st) >= RUN.perHen ? 1 : 2}-PL-${st.farmNo}`;
// Robot: jedzie po najbliższe jajko w trawie. Czas zależy od drogi, żeby zgadzał się z tym, co widać.
function robot(st, sec, ev) {
  if (!st.robot) return;
  while (sec > 0) {
    if (!st.bot) {
      if (room(st) < 1 || !st.grass.length) { st.botAt = null; return; }
      const a = st.botAt || ROBOT, D = e => Math.hypot(e.x - a.x, e.z - a.z), g = st.grass.reduce((m, e) => D(e) < D(m) ? e : m); st.bot = { x: g.x, z: g.z, s: D(g) / ROBOT.speed * 1.25 + 2.2 };
    }
    const q = Math.min(sec, st.bot.s); st.bot.s -= q; sec -= q;
    if (st.bot.s < 1e-6) { const { x, z } = st.bot, i = st.grass.findIndex(g => g.x === x && g.z === z); if (i >= 0 && takeGrass(st, i)) ev('bot'); st.botAt = { x, z }; st.bot = null; }
  }
}
const buyAutoFeed = st => !st.autoFeed && buy(st, AUTOFEED.price, () => st.autoFeed = true);
const hallMax = st => st.sorter ? SORTER.hallMax : HALL.max, hallPrice = st => st.halls.length < HALL.max ? HALL.price : SORTER.hallPrice;
const buySorter = st => !st.sorter && hallCount(st) >= SORTER.halls && buy(st, SORTER.price, () => st.sorter = true);
const advertise = (st, a) => !!st.brand.name && st.fame < 100 && buy(st, a.price, () => st.fame = Math.min(100, st.fame + a.gain));
const mainPrice = st => st.halls.length ? MAIN.again : MAIN.price;
// Kurnik zmienia się w halę: całe stado przechodzi, taśma i łąka są w cenie
const buyMain = st => !isMain(st) && buy(st, mainPrice(st), () => { st.coop = 3; st.yard = 3; st.belt = true; });
const buyHall = st => st.halls.length < hallMax(st) && buy(st, hallPrice(st), () => st.halls.push({ n: 0, acc: 0, eco: false, mood: HALL_MOOD.base, k: {} }));
function fillHall(st, i, n, b = hallBreeds(st.halls[i])[0]) { const h = st.halls[i]; n = Math.min(n, hallCap(h) - h.n, Math.floor(st.money / HALL.hen[b])); if (n < 1 || !hallBreeds(h).includes(b)) return 0; st.money -= n * HALL.hen[b]; h.age = hallFix(h).age * h.n / (h.n + n); h.n += n; h.k[b] = (h.k[b] || 0) + n; return n; }
// Wymiana na lepszą rasę: stara kura odchodzi za kilka złotych
const swapCost = (h, n) => n * (HALL.hen[hallBreeds(h)[1]] - ECO.refund), swapMax = h => Math.min(20, h.k[hallBreeds(h)[0]] || 0);
function swapHens(st, i) { const h = st.halls[i], [a, b] = hallBreeds(h), n = swapMax(h); return n > 0 && buy(st, swapCost(h, n), () => { h.k[a] -= n; h.k[b] = (h.k[b] || 0) + n; h.age *= 1 - n / h.n; }); }
const hallSize = (h, eco) => Math.round((eco ? ECO.hallCap : HALL.cap) * (h.eq?.av ? AVIARY.more : 1)), hallCap = h => hallSize(h, h.eco), hallRun = h => hallSize(h, true) * RUN.perHen;   // hallRun: łąka hali eko
const buyAviary = (st, i) => { const eq = eqOf(st, i); return i >= 0 && !eq.av && !!eq[AVIARY.need] && buy(st, AVIARY.price, () => eq.av = 1); };
// Powrót hali na zwykłą: kury eko odchodzą do rolnika, a hala od razu dostaje komplet niosek
const backPrice = h => ECO.back + hallSize(h) * HALL.hen.n - h.n * ECO.refund;
const plainHall = (st, i) => { const h = st.halls[i]; return h.eco && buy(st, backPrice(h), () => { h.eco = false; h.n = hallCap(h); h.k = { n: h.n }; h.age = 0; }); };
// Bilans: ile jajek dziennie znoszą kury i ile chcą kupcy, osobno zwykłe i eko
const wantOf = (list, eco) => list.reduce((a, s) => a + (!!s.eco === eco ? s.n / s.every : 0), 0);
function balance(st) { const e = ecoDay(st), all = SHOPS.filter(s => st.stats.deliveries >= s.need), mine = st.deals.map(d => shop(d.id)); return { e, n: farmDay(st) - e, we: wantOf(mine, true), wn: wantOf(mine, false), ae: wantOf(all, true), an: wantOf(all, false) }; }
// Ilu jajek dziennie zabraknie po podpisaniu umowy
const lacks = (st, s) => { const b = balance(st), k = s.n / s.every, spare = st.mixEco ? Math.max(0, b.e - b.we) : 0; return Math.max(0, s.eco ? b.we + k - b.e : b.wn + k - b.n - spare); };
function ecoHall(st, i) { const h = st.halls[i]; return !h.eco && buy(st, ECO.hallPrice, () => { h.eco = true; const x = Math.max(0, h.n - hallCap(h)); h.n -= x; h.k = mixOf(true, h.n); st.money += x * ECO.refund; }); }
const buyBulk = st => buy(st, BULK.price, () => { st.sack += BULK.kg; st.bulk = now(st); });   // bulk: kiedy zamówiono, po tym przyjeżdża cysterna
const canLoan = st => !st.debt && st.stats.deliveries >= LOAN.need;
function takeLoan(st, sum) { if (!canLoan(st)) return false; st.money += sum; st.debt = Math.round(sum * (1 + LOAN.cost)); st.instal = Math.ceil(st.debt / LOAN.days); return true; }
function payLoan(st, sum = st.debt) { sum = Math.min(sum, st.debt, st.money); if (sum <= 0) return 0; st.money -= sum; st.debt = Math.max(0, st.debt - sum); if (st.debt < .01) { st.debt = 0; st.instal = 0; } return sum; }
function line(st, d, ev) {
  if (st.belt && nestAll(st) > 0 && room(st) > 0) { const e = st.stats.eco, n = takeNest(st); if (n) ev('belt', { n, e: st.stats.eco - e }); }
  if ((st.autoFeed || isMain(st)) && st.trough < .5) fillTrough(st);
  if (bigFarm(st) && st.autoBuy && st.sack < (hallHens(st) * HALL.eat + (isMain(st) ? eatPerDay(st) : 0)) * .8 + 5) buyBulk(st);
  let need = hallHens(st) * HALL.eat * d; const fed = st.sack >= need && need > 0; if (fed) st.sack -= need;
  const was = st.stop; st.stop = !need ? '' : !fed ? 'pasza' : room(st) < 1 ? 'miejsce' : '';
  if (st.stop && st.stop !== was) ev('stop', st.stop);
  for (const h of st.halls) if (hallFix(h).n) h.age += d;
  for (const h of st.halls) if (h.n) h.mood = st.stop === 'pasza' ? Math.max(10, h.mood - HALL_MOOD.hungry * d) : h.mood + (hallBase(h) - h.mood) * Math.min(1, HALL_MOOD.pull * d);
  for (let i = isMain(st) ? -1 : 0; i < st.halls.length; i++) { const eq = eqOf(st, i); if (eq.perch && eq.manure) eq.dung = Math.min(DUNG.cap, (eq.dung || 0) + (i < 0 ? st.hens.length : st.halls[i].n) * DUNG.kg * d); }   // taśma zapełnia przyczepę
  if (!st.stop) for (const h of st.halls) { h.acc += hallPerDay(st, h) * d; const n = Math.min(Math.floor(h.acc), room(st)); h.acc -= n; h.egg = (h.egg || 0) + n; if (h.eco) { st.ecoB += n; st.stats.eco += n; } else st.basket += n; st.today.laid += n; st.stats.collected += n; if (h.acc > 3) h.acc = 3; }
  for (const c of st.deals) { const s = shop(c.id); if (s.pickup && open(st, c) && st.basket + ecoFree(st, st.ecoB, ecoKeep(st), c) >= s.n) { const pay = s.n * dealPrice(st, s); { const m = Math.min(st.basket, s.n); st.basket -= m; st.ecoB -= s.n - m; } st.money += pay; c.from = c.due; c.due += s.every; c.trust = Math.min(TRUST, c.trust + 1); st.stats.deliveries++; st.stats.sold += s.n; st.stats.town += pay; st.today.sold += s.n; st.today.earned += pay; ev('pickup', { s, pay }); } }
}
// --- Pracownicy: każdy wybiera sobie następną czynność i po chwili ją kończy ---
function hire(st, id) { if (st.staff.includes(id) || missing(st, id)) return false; st.staff.push(id); st.paid.push(id); return true; }
function fire(st, id) { st.staff = st.staff.filter(x => x !== id); st.paid = st.paid.filter(x => x !== id); delete st.jobs[id]; }
// Jajka odłożone na inkubator: tyle, ile ma wolnych miejsc. Gdy brakuje na jutrzejsze pensje i worek paszy, pierwszeństwo ma sprzedaż.
const wages = st => st.staff.reduce((a, id) => a + wageOf(st, STAFF.find(w => w.id === id)), 0);
const broke = st => st.money < wages(st) + FEED.price;
const reserve = st => st.incFirst && st.incLevel && !broke(st) ? Math.max(0, Math.min(slots(st), nestRoom(st))) : 0;
const spare = st => Math.max(0, st.basket - reserve(st));
// O tej porze kury ruszają do kurnika. Ziarno ma sens tylko wtedy, gdy zdążą je zjeść.
const bedTime = st => st.live ? .95 : .84, hensOut = (st, spare = 0) => st.dark === undefined && st.t > (spare ? .04 : 0) && st.t < bedTime(st) - spare;
const pickJob = {
  jadzia(st) {
    const c = st.cust.find(c => c.s === 'wait'); if (c && spare(st)) return { t: 'guest', id: c.id };
    if (room(st) > 0 && st.grass.length && !st.robot) return { t: 'egg', x: st.grass[0].x, z: st.grass[0].z };
    if (room(st) > 0 && nestAll(st) > 1) return { t: 'nest' };
  },
  mirek(st) {
    if (st.trough < 1 && st.sack > .3) return { t: 'trough' };
    if (!st.halls.length && st.sack < eatPerDay(st) * 1.5 && st.money >= FEED.price) return { t: 'sack' };
    if (hensOut(st, st.live ? .05 : .12) && st.sack > 2 && st.hens.reduce((a, h) => a + h.mood, 0) / st.hens.length < Math.min(88, moodCap(st) - 8)) return { t: 'grain', x: rnd(-1.8, 1.4), z: rnd(1.6, 3.4) };
  },
  zosia(st) {
    if (st.cocks.length + 1 > cocksNeeded(st)) return { t: 'cock' };
    if (slots(st) > 0 && nestRoom(st) > 0 && (st.ecoB > 4 || (st.incFirst ? st.basket > 0 && !broke(st) : st.basket > 8))) return { t: 'inc' };
  },
  rysiek(st) { if (plan(st)) return st.loaded || st.ride > 3 && st.sorter ? { t: 'ride', w: 1.5 } : { t: 'load', w: 2 }; st.loaded = false; },   // najpierw po jajka do magazynu, potem w drogę. Ciężarówkę ładuje wózek widłowy
};
// Bartek idzie wzdłuż drogi, od najbliższych hal do najdalszych, a przy wielu halach pracuje sprawniej. Hala, do której wczoraj nie zdążył, jest dziś pierwsza
const ROUND = [0, 1, 3, 2, 4, 5]; pickJob.bartek = st => { const day = i => Math.max(st.halls[i].fed || 0, st.day - 9), i = ROUND.filter(i => st.halls[i] && canGrain(st, st.halls[i])).sort((a, b) => day(a) - day(b))[0]; return i !== undefined && { t: 'hall', i, w: st.halls.length > 4 ? 1.2 : 2.5 }; };
function finish(st, j, ev) {
  if (j.t === 'hall' && st.halls[j.i] && grainHall(st, j.i)) ev('keeper', j.i);
  if (j.t === 'guest') { const r = sellTo(st, j.id, spare(st)); if (r?.n) ev('sold', r); }
  if (j.t === 'egg') { const i = st.grass.findIndex(g => g.x === j.x && g.z === j.z); if (i >= 0) takeGrass(st, i); }
  if (j.t === 'nest') takeNest(st); if (j.t === 'trough') fillTrough(st); if (j.t === 'sack') buyFeed(st); if (j.t === 'cock') sellCock(st);
  if (j.t === 'grain' && hensOut(st, st.live ? .02 : .06) && throwGrain(st)) { if (st.away) for (let i = 0; i < 4 * handful(st); i++) eatGrain(st.hens[Math.random() * st.hens.length | 0]); else ev('grain', j); }
  if (j.t === 'inc') { if (st.ecoB > 4) putEggs(st, st.ecoB - 4, true); else putEggs(st, st.incFirst ? st.basket : st.basket - 8); }
  if (j.t === 'load') st.loaded = true;
  if (j.t === 'ride' && !st.trip) { st.loaded = false; const l = plan(st); if (l && depart(st, l.ids, l)) ev('driver', st.trip); }
}
let atWork = null;   // scena mówi, kto doszedł już na miejsce; bez sceny (gdy Cię nie ma) liczy się sam czas
function work(st, d, ev) {
  for (const id of st.paid) { const j = st.jobs[id]; if (j) { if (atWork && !st.away && !atWork(id)) continue; j.k += d / Math.min(WORK, 4 / lightSec(st)) / (j.w || 1); if (j.k >= 1) { delete st.jobs[id]; finish(st, j, ev); } } else { const n = pickJob[id](st); if (n) st.jobs[id] = { ...n, k: 0 }; } }
}
// --- Stado i inkubator ---
const capOf = st => COOPS[st.coop].cap;
const flock = st => st.hens.length + st.chicks.length + st.cocks.length;
const space = st => capOf(st) - flock(st) - st.inc.length;             // jajka w inkubatorze też rezerwują miejsce
// Gdy hala główna jest pełna, kury przechodzą do hal z wolnym miejscem i zwalniają je pisklętom. Każda hala bierze tylko swoje rasy.
const hallRoom = st => { const own = b => st.hens.filter(h => b.includes(h.b)).length, free = e => st.halls.reduce((a, h) => a + (h.eco === e ? Math.max(0, hallCap(h) - h.n) : 0), 0); return Math.min(free(true), own(['z', 'm'])) + Math.min(free(false), own(['w', 'n'])); };
const nestRoom = st => Math.max(0, space(st)) + hallRoom(st);         // tyle piskląt zmieści cała farma
function moveHen(st) {
  for (let j = st.hens.length; j--;) { const b = st.hens[j].b, h = st.halls.find(h => h.n < hallCap(h) && hallBreeds(h).includes(b)); if (!h) continue; st.hens.splice(j, 1); hallFix(h).age *= h.n / (h.n + 1); h.n++; h.k[b] = (h.k[b] || 0) + 1; return h; }
  return null;
}
const farmHens = st => flock(st) + hallHens(st), farmCap = st => capOf(st) + st.halls.reduce((a, h) => a + hallCap(h), 0);
const farmEats = st => eatPerDay(st) + hallHens(st) * HALL.eat, feedDays = st => st.sack / farmEats(st);
const slots = st => INC[st.incLevel].slots - st.inc.length;
const cocksNeeded = st => Math.max(1, Math.min(4, Math.ceil(st.hens.length / HATCH.hensPerCock)));
const hatchChance = st => HATCH.chance * Math.min(1, (st.cocks.length + 1) / cocksNeeded(st));
const perHen = st => YARDS[st.yard].area / Math.max(1, st.hens.length + st.cocks.length);   // m² na kurę
const moodCap = st => clamp(30 + 17.5 * perHen(st), 45, 100);                             // w ciasnocie kury nie będą w pełni zadowolone
function buyYard(st) { const n = YARDS[st.yard + 1]; if (!n?.price || st.money < n.price) return false; st.money -= n.price; st.yard++; return true; }
const eatPerDay = st => (st.hens.length + st.cocks.length + 1) * HEN.eat + st.chicks.length * CHICK.eat;
const isTeen = c => c.age >= CHICK.teen;
function putEggs(st, n, eco = false) {   // rasa pisklęcia zależy od tego, jakie kury znoszą takie jajka
  const key = eco ? 'ecoB' : 'basket'; n = Math.max(0, Math.min(n, st[key], slots(st), nestRoom(st)));
  const moms = st.hens.filter(h => !!BREEDS[h.b].eco === eco); st.moved = 0;
  for (let i = 0; i < n; i++) { if (space(st) < 1 && moveHen(st)) st.moved++; st.inc.push({ k: 0, b: moms.length ? moms[Math.random() * moms.length | 0].b : eco ? 'z' : 'w' }); }
  st[key] -= n; st.raw = Math.max(0, st.raw - n); st.stats.put += n; return n;
}
function buyInc(st) { const n = INC[st.incLevel + 1]; if (!n || st.money < n.price) return false; st.money -= n.price; st.incLevel++; if (st.incLevel === 1 && !st.stats.hatched) st.inc.push(...[.62, .5].map(k => ({ k, b: 'w', sure: true }))); return true; }   // na start dwa jajka od sąsiadki, które zaraz się wyklują
function buyCoop(st) { const n = COOPS[st.coop + 1]; if (!n?.price || st.money < n.price) return false; st.money -= n.price; st.coop++; return true; }
const cockPrice = st => Math.round(COCK.price * st.cockRate * 2) / 2;
function sellCock(st) { if (!st.cocks.length) return 0; const p = cockPrice(st); st.cocks.pop(); st.money += p; st.today.earned += p; st.stats.cocks++; st.cockRate = Math.max(.4, st.cockRate * (1 - COCK.drop)); return p; }
function brood(st, d, ev) {
  for (const e of st.inc) e.k += d / HATCH.days;
  for (const e of st.inc.filter(e => e.k >= 1)) {
    st.inc.splice(st.inc.indexOf(e), 1);
    if (e.sure || Math.random() < hatchChance(st)) { const c = { id: st.nextId++, age: 0, b: e.b, cock: Math.random() < HATCH.cocks, tint: Math.random() * 30 | 0 }; st.chicks.push(c); st.stats.hatched++; ev('hatch', c); }
    else ev('dud');
  }
  if (st.trough > 0) for (const c of st.chicks) c.age += d;           // głodne pisklęta nie rosną
  for (const c of st.chicks.filter(c => c.age >= CHICK.adult)) {
    st.chicks.splice(st.chicks.indexOf(c), 1);
    if (c.cock) { const k = { id: c.id, name: freshName(COCK_NAMES, st.cocks), tint: c.tint % COCK_TINT.length }; st.cocks.push(k); ev('grown', { cock: true, h: k }); }
    else ev('grown', { cock: false, h: addHen(st, c.id, c.tint % FEATHERS.length, c.b) });
  }
  st.cockRate = Math.min(1, st.cockRate + COCK.recover * d);
}
const flockMood = st => st.hens.reduce((a, h) => a + h.mood, 0) / Math.max(1, st.hens.length);
const layPerDay = st => st.hens.reduce((a, h) => a + (.5 + .5 * h.mood / 100) * BREEDS[h.b].lay + (h.mood >= 80 ? .25 : 0), 0) * climate(st);   // ile jajek zapowiada dzisiejsze zadowolenie
function planDay(st) {
  for (const h of st.hens) {
    h.pet = false; h.lay = [];
    for (let e = (.5 + .5 * h.mood / 100) * BREEDS[h.b].lay * climate(st); e > 0; e--) if (Math.random() < e) h.lay.push(rnd(.05, .6));
    if (h.mood >= 80 && Math.random() < .25 * climate(st)) h.lay.push(rnd(.62, .85)); h.lay.sort((a, b) => a - b);
  }
  const who = [0, 1, 2, 3].sort(() => Math.random() - .5);
  st.plan = Array.from({ length: VISITS.perDay }, (_, i) => ({ who: who[i], at: VISITS.first + i * VISITS.gap + rnd(0, .06), want: Math.round(rnd(...VISITS.want)) }));
}
// Świt: podsumowanie wczoraj, wypłaty, rata i plan na nowy dzień
function dawn(st, ev) {
    const sum = st.today; if (st.clsB) { sum.b = st.clsB; sum.bPay = Math.round(st.clsB * GRADER.b * 100) / 100; st.clsB = 0; st.money += sum.bPay; sum.earned += sum.bPay; st.stats.town += sum.bPay; }   // piekarnia odbiera klasę B
    for (let i = isMain(st) ? -1 : 0; i < st.halls.length; i++) { const eq = eqOf(st, i); if (eq.dung >= DUNG.cap - .01) { eq.dung = 0; sum.dung = (sum.dung || 0) + DUNG.pay; } } if (sum.dung) { st.money += sum.dung; sum.earned += sum.dung; }   // rolnik zabiera pełne przyczepy
    st.day++; st.t = Math.max(0, (st.dark - 1) * nightSec(st) / lightSec(st)); delete st.dark; { const n = autoLen(st); if (n !== (st.len || n) && !st.dayLen && !st.live) sum.len = n; st.len = n; }
    sum.tight = perHen(st) < RUN.perHen && st.hens.some(h => BREEDS[h.b].eco);
    st.paid = []; sum.wages = 0; for (const id of st.staff) { let w = wageOf(st, STAFF.find(s => s.id === id)); if (st.away) w = Math.min(w, Math.max(0, sum.earned - sum.wages));   // gdy Cię nie ma, pensje idą tylko z bieżących zarobków
      if (st.money >= w) { st.money -= w; sum.wages += w; st.paid.push(id); } } st.jobs = {}; st.bot = st.botAt = null; sum.unpaid = st.staff.length - st.paid.length; if (coldOn(st)) { sum.power = Math.min(COLD.power, Math.max(0, Math.floor(st.money))); st.money -= sum.power; }
    if (st.debt && !st.away) { sum.instal = payLoan(st, st.instal); if (st.debt && sum.instal < st.instal) st.debt = Math.round(st.debt * (1 + LOAN.late)); } st.cust = []; st.today = { laid: 0, sold: 0, earned: 0 };
    // Pomoc sąsiedzka, gdy nie ma już z czego ruszyć
    if (st.sack + st.trough < .3 && st.money < FEED.price && st.basket + st.nest + st.grass.length < 5) { st.sack += 5; ev('gift'); }
    if (!st.clima) { const a = lightLoss(st), b = heatLoss(st); if (a > .04) sum.short = a; if (b > .04) sum.hot = b; }
    st.rate = clamp(st.rate + rnd(-MARKET.noise, MARKET.noise), MARKET.floor, 1.25); planDay(st); ev('day', sum);
}
// Posuwa czas. ev(nazwa, dane) mówi grafice, co się stało. spot(kura) podaje miejsce jajka w trawie.
// Niespodzianka: złote jajko w trawie, hojny gość albo zbłąkana kura
function surprise(st, ev, spot) {
  const S = st.sur; if (st.goldNew) { ev('gold', st.goldNew); st.goldNew = 0; } if (st.away || st.day + st.t < S.at || st.t > .8) return;
  let k = S.i < 3 ? SURPRISE.first[S.i][1] : ['gold', 'vip', 'gold', 'stray', 'vip'][Math.random() * 5 | 0]; if (k === 'stray' && (nestRoom(st) < 1 || st.stray || S.i > 3 && Math.random() < .5)) k = 'gold';
  if (k === 'vip') { const have = stock(st) + nestAll(st); if (have < 3) { S.at += .08; return; } const who = [0, 1, 2, 3].find(w => !st.cust.some(c => c.who === w)) ?? 0; st.cust.push({ id: st.nextId++, who, want: Math.max(3, Math.min(10, have)), s: 'in', k: 0, got: 0, vip: true }); }
  if (k === 'gold') st.grass.push({ ...spot(st.hens[0]), e: false, g: 1 });
  if (k === 'stray') st.stray = { id: st.nextId++, b: 'w', name: freshName(NAMES, st.hens), tint: Math.random() * FEATHERS.length | 0, mood: 70, pet: true, lay: [] };
  S.i++; S.at = S.i < 3 ? Math.max(st.day + st.t + .3, SURPRISE.first[S.i][0]) : st.day + st.t + rnd(...SURPRISE.gap); ev('surprise', k);
}
function adopt(st) { const h = st.stray; if (!h || space(st) < 1 && !moveHen(st)) return null; st.stray = null; h.pet = false; st.hens.push(h); return h; }
function step(st, sec, ev, spot) {
  if (st.grader) sizeSync(st);
  if (st.dark !== undefined) {   // noc: wszystko śpi, tylko pojazd dojeżdża do domu, a ostatni sąsiad wraca do siebie
    st.dark += sec / nightSec(st); tripStep(st, sec / lightSec(st), ev); for (const c of st.cust) { if (c.s !== 'out') { c.s = 'out'; c.k = 0; } c.k += sec / walkSec(st); } st.cust = st.cust.filter(c => c.k < 1);
    if (st.dark >= 1) dawn(st, ev); return;
  }
  const d = sec / lightSec(st); st.t += d;
  if (st.away && st.trough < .5) { const n = Math.min(FEED.trough - st.trough, st.sack); st.trough += n; st.sack -= n; }   // gdy Cię nie ma, sąsiad dosypuje z worka
  const fed = st.trough > 0; st.trough = Math.max(0, st.trough - eatPerDay(st) * d); brood(st, d, ev); trade(st, d, ev); line(st, d, ev); work(st, d, ev); robot(st, sec, ev); surprise(st, ev, spot);
  if (fed && !st.trough) ev('hungry');
  const calm = calmOf(st);
  for (const h of st.hens) {
    h.mood = st.trough > 0 ? (h.mood < calm ? Math.min(calm, h.mood + 40 * d) : Math.max(calm, h.mood - HEN.moodDrop * d)) : clamp(h.mood - HEN.hungryDrop * d);
    h.mood = Math.min(h.mood, moodCap(st));
    while (h.lay.length && st.t >= h.lay[0]) {
      h.lay.shift(); if (h.mood < 12 || st.live && nestAll(st) >= Math.max(AWAY.nest, st.hens.length * 2)) continue;
      st.today.laid++;
      const eco = !!BREEDS[h.b].eco && perHen(st) >= RUN.perHen; if (Math.random() < (st.belt ? BELT.inNest : EGG.inNest)) eco ? st.ecoNest++ : st.nest++; else if (st.grass.length < 20) st.grass.push({ ...spot(h), e: eco });
      ev('lay', h);
    }
  }
  // Sąsiad wychodzi z domu dopiero, gdy są dla niego jajka (poza tymi, na które czekają inni). Prosi najwyżej o tyle, ile jest.
  if (st.plan.length && st.t >= st.plan[0].at) {
    const free = st.basket + st.nest - (st.paid.includes('jadzia') ? reserve(st) : 0) - st.cust.reduce((a, c) => a + (c.s === 'out' ? 0 : c.want), 0);
    if (st.t > VISITS.last) st.plan = [];
    else if (free >= VISITS.minEggs && st.cust.filter(c => c.s !== 'out').length < 2) { const p = st.plan.shift(); st.cust.push({ id: st.nextId++, who: p.who, want: Math.min(free, Math.max(2, Math.round(p.want * (1 - .5 * st.sat)))), s: 'in', k: 0, got: 0 }); }
  }
  for (const c of st.cust) {
    c.k += d / (c.s === 'wait' ? VISITS.patience : walkSec(st) / lightSec(st));
    if (c.k >= 1 && c.s === 'in') { c.s = 'wait'; c.k = 0; ev('guest', c); }
    else if (c.k >= 1 && c.s === 'wait') { c.s = 'out'; c.k = 0; }
  }
  st.cust = st.cust.filter(c => !(c.s === 'out' && c.k >= 1));
  if (st.t >= 1) { st.dark = (st.t - 1) * lightSec(st) / nightSec(st); st.t = 1; st.plan = []; st.jobs = {}; st.bot = st.botAt = null; if (st.stray) { const h = adopt(st); st.stray = null; if (h) ev('adopt', h); } ev('dusk'); }
  const k = TASKS[st.task]; if (k && k.now(st) >= k.goal) { st.money += k.pay; st.task++; ev('task', k); }
}
const stock = st => st.basket + st.ecoB, nestAll = st => st.nest + st.ecoNest;
const room = st => CRATES[st.crates].cap - stock(st);
function takeNest(st) {
  const n = Math.min(st.nest, room(st)); st.nest -= n; st.basket += n;
  const e = Math.min(st.ecoNest, room(st)); st.ecoNest -= e; st.ecoB += e; st.stats.eco += e; st.stats.collected += n + e; if (!st.printer) st.raw += n + e; return n + e;
}
function takeGrass(st, i) { const g = st.grass[i]; if (g?.g) { const [a, b, c] = SURPRISE.gold, p = Math.round(Math.min(c, a + b * (st.hens.length + hallHens(st)))); st.grass.splice(i, 1); st.money += p; st.today.earned += p; st.goldNew = p; return 1; } if (!g || room(st) < 1) return 0; st.grass.splice(i, 1); if (g.e) { st.ecoB++; st.stats.eco++; } else st.basket++; if (!st.printer) st.raw++; st.stats.collected++; return 1; }
function fillTrough(st) {
  const n = Math.min(FEED.trough - st.trough, st.sack); if (n < .05) return 0;
  st.trough += n; st.sack = Math.max(0, st.sack - n); st.stats.fills++; return n;
}
const handful = (st, n = st.hens.length) => Math.max(1, Math.ceil(n / 7));   // większe stado, większa garść
function throwGrain(st) { const n = FEED.handful * handful(st); if (st.sack < n) return false; st.sack -= n; st.stats.grain++; return true; }
function eatGrain(h) { h.mood = clamp(h.mood + FEED.joy); }
// W dużej hali każda biegająca kura prowadzi małą grupę: co zje albo dostanie ona, dostaje cała grupa
function groupOf(st, h) { const i = st.hens.indexOf(h); if (i < 0 || i >= MAIN.sim) return [h]; const g = [h]; for (let j = i + MAIN.sim; j < st.hens.length; j += MAIN.sim) g.push(st.hens[j]); return g; }
function petHen(h) { if (h.pet) return false; h.pet = true; h.mood = clamp(h.mood + 6); return true; }
function sellTo(st, id, max = st.basket) {
  const c = st.cust.find(c => c.id === id); if (!c || c.s !== 'wait') return null;
  const n = Math.min(c.want, max); if (!n) return { n: 0, c };
  const pay = n * eggPrice(st) * (c.vip ? SURPRISE.vip : 1); st.sat = Math.min(1, st.sat + n * SATE.full); st.basket -= n; st.raw = Math.max(0, st.raw - n); c.want -= n; c.got += n; st.money += pay; st.stats.sold += n; st.today.sold += n; st.today.earned += pay;
  if (!c.want) { c.s = 'out'; c.k = 0; } return { n, pay, c };
}
const henPrice = (st, b) => isMain(st) ? HALL.hen[b] : BREEDS[b].price;   // do hali kury kupuje się hurtem
function buyHen(st, b = 'w') { const p = henPrice(st, b); if (st.money < p || space(st) < 1) return null; st.money -= p; return addHen(st, undefined, undefined, b); }
function buyFeed(st) { if (st.money < FEED.price) return false; st.money -= FEED.price; st.sack += FEED.bag; return true; }

// Czas, gdy gra była zamknięta: farma żyje dalej, tylko liczona większymi krokami
function whileAway(st, sec, spot) {
  const r = { sec, laid: 0, hatched: 0, grown: 0, lost: 0, money: st.money, day: st.day, hungry: false, sold: st.stats.sold }; let left = Math.min(sec, AWAY.max); st.away = true;
  while (left > 0) { const q = Math.min(AWAY.step, left); left -= q; step(st, q, n => { if (n === 'lay') r.laid++; if (n === 'hatch') r.hatched++; if (n === 'grown') r.grown++; if (n === 'hungry') r.hungry = true; }, spot); }
  delete st.away; r.money = st.money - r.money; r.day = st.day - r.day; r.sold = st.stats.sold - r.sold; r.hungry = st.trough <= 0; return r;
}
// --- PORADNIK: ile da kura, po ilu dniach się zwróci i co teraz najbardziej się opłaca ---
const eggVal = (st, eco) => { const b = balance(st), good = eco && b.e < b.ae * 1.5 + 20, l = st.deals.map(d => shop(d.id)).filter(s => !!s.eco === !!good), n = l.reduce((a, s) => a + s.n / s.every, 0); return mult(st) * (n ? l.reduce((a, s) => a + s.price * s.n / s.every, 0) / n : bigFarm(st) ? MARKET.price * (good ? ECO.market : 1) : EGG.price); };   // średnia cena z umów, a bez nich targ albo sąsiedzi   // gdy jajek eko jest za dużo, idą po zwykłej cenie
const henLays = (st, b, h) => h ? hallPerDay(st, { ...hallFix(h), n: 1, k: { [b]: 1 }, mood: Math.max(60, h.mood) }) : BREEDS[b].lay * .92 * climate(st);
const henBack = (st, b, price, h) => { const p = henLays(st, b, h) * eggVal(st, BREEDS[b].eco) - (h ? HALL.eat : HEN.eat) * (bigFarm(st) ? BULK.price / BULK.kg : FEED.price / FEED.bag); return p > 0 ? Math.max(1, Math.round(price / p)) : 0; };
const stageOf = st => !bigFarm(st) ? 0 : !st.sorter ? 1 : hallCount(st) < 6 || !st.link || st.crates < 4 ? 2 : 3;
// Podpowiedzi od najpilniejszej. t: co zrobić, d: dlaczego, go: gdzie to jest, cost: cena
function advise(st) {
  const A = [], add = (ok, t, d, go, cost = 0) => ok && A.push({ t, d, go, cost }), b = balance(st), big = bigFarm(st), H = st.halls, spare = st.mixEco ? Math.max(0, b.e - b.we) : 0, short = b.wn - b.n - spare, cap = CRATES[st.crates].cap, no = i => i + 1 + isMain(st);
  add(feedDays(st) < 1 && !st.autoBuy, 'Kup paszę', 'Zostało jej na mniej niż dzień. Głodne kury przestają się nieść.', 'feed', big ? BULK.price : FEED.price);
  add(!isMain(st) && perHen(st) < RUN.perHen && !!YARDS[st.yard + 1]?.price, 'Dokup łąkę', 'Kurom jest ciasno. Każda potrzebuje 4 m², żeby mieć dobry humor.', 'flock:buyYard', YARDS[st.yard + 1]?.price);
  add(!st.incLevel, 'Kup inkubator', 'Z własnych jajek wyklujesz kury prawie za darmo.', 'hatch', INC[1].price);
  add(!st.ride, 'Kup rower', 'Sąsiedzi szybko się przejadają. Z rowerem zawieziesz jajka do sklepów.', 'town:buyRide', RIDES[1].price);
  const buyer = st.ride ? SHOPS.filter(s => canSign(st, s) && lacks(st, s) < 1).sort((x, y) => y.price * y.n / y.every - x.price * x.n / x.every)[0] : null;
  add(!!buyer, 'Podpisz nową umowę', buyer ? `${buyer.name} weźmie ${buyer.n} jajek co ${buyer.every} dni. Jajek Ci na to wystarczy.` : '', buyer ? 'sign:' + buyer.id : '');
  add(st.basket + st.ecoB > cap * .8 && !!CRATES[st.crates + 1], 'Powiększ magazyn', 'Jest prawie pełny. Gdy zabraknie w nim miejsca, jajka się zmarnują.', 'town:buyCrates', CRATES[st.crates + 1]?.price);
  add(st.ride > 0 && !!RIDES[st.ride + 1] && farmDay(st) > RIDES[st.ride].cap * 1.2, 'Kup większy pojazd', 'Kury znoszą więcej, niż wozisz jednym kursem.', 'town:buyRide', RIDES[st.ride + 1]?.price);
  const empty = H.findIndex(h => h.n < hallCap(h)); add(empty >= 0, empty >= 0 ? `Dokup kury do hali ${no(empty)}` : '', empty >= 0 ? H[empty].eco ? 'Są w niej wolne miejsca. Wybierz maransy: niosą więcej niż zielononóżki.' : 'Są w niej wolne miejsca. Wybierz nioski: jedzą tyle samo co wiejskie, a niosą o 30% więcej.' : '', 'hall:' + empty, empty >= 0 ? (hallCap(H[empty]) - H[empty].n) * HALL.hen[H[empty].eco ? 'm' : 'n'] : 0);
  const plain = H.findIndex(h => h.eco), many = H.filter(h => h.eco).length; add(many > 1 && b.e > b.ae * 1.5 + 20 && b.n < b.an, plain >= 0 ? `Przestaw halę ${no(H.map(h => h.eco).lastIndexOf(true))} na zwykłą` : '', 'Jajek eko masz więcej, niż chcą kupcy, a zwykłych za mało.', 'hall:' + H.map(h => h.eco).lastIndexOf(true), plain >= 0 ? backPrice(H[plain]) : 0);
  add(!big && space(st) < 1 && !!COOPS[st.coop + 1]?.price && st.money < MAIN.price * .5, 'Powiększ kurnik', 'Nie ma już miejsca dla nowych kur.', 'flock:buyCoop', COOPS[st.coop + 1]?.price);
  add(!st.belt && !big && st.hens.length >= 12, 'Załóż taśmę przy kurniku', 'Sama zbiera jajka z gniazd, a mniej ich ginie w trawie.', 'line:belt', BELT.price);
  add(st.belt && !st.printer, 'Kup drukarkę kodów', 'Bez równych kodów nie podpiszą umowy większe sklepy.', 'line:printer', PRINTER.price);
  add(st.printer && !st.packer, 'Kup stół pakujący', `Za jajka w kartonikach miasteczko płaci o ${Math.round(PACKER.bonus * 100)}% więcej, już na zawsze.`, 'line:packer', PACKER.price);
  add(!big && st.hens.length >= 18 && st.stats.deliveries >= 6, 'Zbieraj na halę główną', `Pomieści ${COOPS[3].cap} zwierząt, a taśma, karmienie i łąka są w cenie. Nie wydawaj już na większy kurnik.`, 'halls:main', MAIN.price);
  const bare = H.findIndex(h => !h.eq?.perch || !h.eq?.litter || !h.eq?.dust); add(bare >= 0 && H[bare].n > 0, bare >= 0 ? `Wyposaż halę ${no(bare)}` : '', 'Ściółka, grzędy i kąpiel piaskowa podnoszą humor na stałe, a wesołe kury niosą więcej.', 'hall:' + bare, EQUIP[0].price);
  add(st.packer && !st.grader && big, 'Kup sortownicę', 'Duże jajka są droższe, a Hotel Pod Dębem bierze tylko takie.', 'line:grader', GRADER.price);
  add(big && hallCount(st) < SORTER.halls && st.packer, 'Postaw drugą halę', `Od ${SORTER.halls} hal możesz zbudować sortownię.`, isMain(st) ? 'halls:hall' : 'halls:main', isMain(st) ? hallPrice(st) : mainPrice(st));
  add(!st.sorter && hallCount(st) >= SORTER.halls, 'Zbuduj sortownię', `Miasteczko zapłaci o ${SORTER.bonus * 100}% więcej, a Ty nazwiesz własną markę i postawisz kolejne hale.`, 'brand:sorter', SORTER.price);
  add(H.length > 1 && !st.staff.includes('bartek'), 'Zatrudnij Pana Bartka', 'Codziennie sypie ziarno we wszystkich halach, więc kury mają lepszy humor.', 'people:bartek');
  add(st.ride > 0 && st.deals.length > 2 && !st.staff.includes('rysiek'), 'Zatrudnij Pana Ryśka', 'Sam rozwozi zamówienia i pilnuje terminów.', 'people:rysiek');
  add(st.sorter && !st.brand.name, 'Nazwij markę', 'Znana marka dostaje lepsze ceny i większych kupców.', 'brand:name');
  add(st.sorter && !st.link && H.length > 0, 'Kup wspólną taśmę', `Hale dają dzięki niej o ${Math.round(LINK.more * 100)}% więcej jajek.`, 'halls:link', LINK.price);
  add(!st.clima && big, 'Kup sterownik klimatu', 'Zimą i w upały kury niosą mniej. Sterownik temu zapobiega.', 'line:clima', CLIMATE.price);
  add(!!st.brand.name && st.fame < 60, 'Zamów reklamę', 'Centrala Krajowa i Eksport chcą znanej marki, a im jest głośniejsza, tym lepsze ceny.', 'brand:ads', ADS[0].price);
  const up = H.findIndex(h => !h.eco && !h.eq?.av && h.eq?.perch && h.n >= hallCap(h)), want = b.n < b.an; add(want && short < 1 && st.sorter && H.length < hallMax(st), 'Postaw kolejną halę', 'Kupcy chcą więcej zwykłych jajek, niż masz. Od razu wybierz do niej nioski.', 'halls:hall', hallPrice(st));
  add(want && up >= 0 && st.sorter, up >= 0 ? `Postaw wolierę w hali ${no(up)}` : '', `W tym samym budynku zmieści się ${hallSize({ eq: { av: 1 } }, false)} kur zamiast ${HALL.cap}.`, 'hall:' + up, AVIARY.price);
  if (short >= 1) A.unshift({ t: 'Masz za dużo umów', d: `Kurom brakuje około ${Math.ceil(short)} jajek dziennie. ${big ? 'Dokup kury, postaw wolierę albo zrezygnuj z najtańszego kupca.' : 'Dokup kury albo zrezygnuj z najtańszego kupca.'}`, go: big ? 'flock' : 'town:demand', cost: 0 });
  return A.slice(0, 3);
}
