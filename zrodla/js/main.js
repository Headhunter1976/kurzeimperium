{ // STEROWANIE, PRZYCISKI I ZAPIS
const KEY = 'kurze-realizm-1',   // nazwa zapisu musi zostać, bo pod nią jest farma gracza
  $ = id => document.getElementById(id), kg = v => v.toLocaleString('pl-PL', { maximumFractionDigits: v < 100 ? 1 : 0 }) + ' kg';
let st, farm, speed = 1, armed = false, hush, saveAt = 0;
const loadGame = () => { try { return validSave(JSON.parse(localStorage.getItem(KEY))); } catch { return null; } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
const say = t => { $('msg').textContent = t; clearTimeout(hush); hush = setTimeout(() => $('msg').textContent = '', 2600 + t.length * 45); };
const put = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
function pop(x, y, z, t) { const e = document.createElement('div'); e.className = 'pop'; e.textContent = t; $('labels').append(e); pops.push({ e, x, y, z, k: 0 }); }
// Na ile dni starczy paszy: poniżej dwóch dni z jedną cyfrą po przecinku
const lasts = st => { const d = feedDays(st); return d >= 100 ? 'ponad 99 dni' : d >= 1.95 ? days(Math.floor(d + .05)) : d >= 1 && d < 1.1 ? days(1) : d.toLocaleString('pl-PL', { maximumFractionDigits: 1 }) + ' dnia'; };
// Humor wszędzie w tych samych kolorach
const tone = m => m < 50 ? 'bad' : m < 80 ? '' : 'good', bar = m => `<div class="bar"><u style="width:${m}%;background:${toneBg(m)}"></u></div>`, toneBg = m => m < 50 ? 'var(--red)' : m < 80 ? 'var(--yolk)' : '#2f7a43';
const pops = [], tags = new Map(); let hintAt = null;
function ui() {
  const h = st.dark === undefined ? 5 + st.t * 16 : (21 + Math.min(.999, st.dark) * 8) % 24, k = TASKS[st.task]; $('sleep').hidden = st.live || st.dark === undefined || home;
  put('money', st.money >= 1000 ? Math.floor(st.money).toLocaleString('pl-PL') + '\u00a0zł' : zl(st.money)); $('money').classList.toggle('long', st.money >= 1e4);
  $('debt').hidden = !st.debt; put('debt', 'Kredyt ' + zl(Math.round(st.debt))); $('look').hidden = !bigFarm(st); put('look', farm && farm.view.zoom > 1.75 ? 'Podwórko' : 'Cała farma'); put('buildTxt', st.halls.length ? `Hale ${st.halls.length + isMain(st)}/${hallMax(st) + isMain(st)}` : 'Buduj'); put('day', `${dateTxt(st.dark > .375 ? { y0: st.y0, day: st.day + 1 } : st)}, ${String(h | 0).padStart(2, '0')}:${String((h % 1 * 6 | 0) * 10).padStart(2, '0')}`);
  put('basketL', st.ecoB || st.stats.eco ? `W tym eko: ${st.ecoB}` : 'Jajka'); put('basket', `${stock(st)}/${CRATES[st.crates].cap}`); put('hens', `${farmHens(st)}/${farmCap(st)}`); put('sackL', bigFarm(st) ? `Pasza na ${lasts(st)}` : 'Pasza'); put('sack', kg(st.sack));
  { const e = `${stock(st)}/${CRATES[st.crates].cap}`, full = room(st) < 1; put('cityVal', e.length < 7 ? e : innerWidth < 380 ? stock(st) : `zapas ${stock(st)}`); $('cityVal').classList.toggle('full', full); put('flockVal', `${farmHens(st)}/${farmCap(st)}`); put('feedVal', bigFarm(st) ? lasts(st) : st.sack < 100 ? kg(Math.round(st.sack)) : Math.round(st.sack) + ' kg'); }
  put('flockTxt', 'Stado'); put('cityTxt', 'Miasto'); put('incTxt', st.incLevel ? `Wylęg ${st.inc.length}/${INC[st.incLevel].slots}` : 'Inkubator');
  $('basket').classList.toggle('long', $('basket').textContent.length > 7);
  const fp = bigFarm(st) ? BULK.price : FEED.price; put('feedTxt', bigFarm(st) ? 'Pasza' : zl(fp)); $('buyFeed').setAttribute('aria-label', bigFarm(st) ? 'Pasza' : 'Kup paszę za ' + zl(fp)); $('buyFeed').disabled = !bigFarm(st) && st.money < fp;
  // Pasek zbytu: pokazuje to, co najpilniejsze
  const soon = [...st.deals].sort((a, b) => a.due - b.due).find(d => open(st, d) && !shop(d.id).pickup), T = $('townBtn');
  const line = st.trip && st.trip.k < 0 ? `Stemplujesz jajka, zostało ${Math.ceil(st.trip.raw * st.trip.k / st.trip.k0)}` : st.trip?.pal ? `Wózek ładuje ciężarówkę: ${eggs(st.trip.eggs)}` : st.trip ? 'W drodze. Zarobek po powrocie: ' + zl(st.trip.pay) : !st.ride ? 'Miasteczko: szukaj nowych kupców' : soon ? `${shop(soon.id).name}: ${eggs(owes(soon))}, ${left(soon.due)}` : st.deals.length ? 'Miasteczko: dostawy na razie zrobione' : 'Miasteczko: targ i umowy';
  put('townTxt', line); $('townLine').hidden = !st.trip && !soon; T.classList.toggle('call', !st.trip && suggest(st).length > 0); $('incBtn').classList.toggle('call', slots(st) > 0 && nestRoom(st) > 0 && st.basket > (st.incFirst && st.staff.includes('jadzia') ? 0 : 3) && !st.staff.includes('zosia')); $('flockBtn').classList.toggle('call', st.halls.some(h => canGrain(st, h)) || (perHen(st) < RUN.perHen && !!YARDS[st.yard + 1] && st.money >= YARDS[st.yard + 1].price) || st.cocks.length + 1 > cocksNeeded(st) && !st.staff.includes('zosia')); $('buyFeed').classList.toggle('call', st.sack < eatPerDay(st) + hallHens(st) * HALL.eat && !st.autoBuy); $('townLine').classList.toggle('urgent', !st.trip && !!soon && soon.due - now(st) < .6); $('townBar').style.width = $('tripBar').style.width = (st.trip ? (st.trip.k < 0 ? 1 - st.trip.k / st.trip.k0 : st.trip.k) * 100 : 0) + '%'; $('tripLine').hidden = !st.trip;
  const key = k ? st.task + ':' + Math.min(k.goal, k.now(st)) : 'end';
  if ($('task').dataset.k !== key) { $('task').dataset.k = key; $('task').innerHTML = k ? `${k.text}${k.goal > 1 ? ` (${Math.min(k.goal, k.now(st))} z ${k.goal})` : ''} <b>+${zl(k.pay)}</b>` : 'Masz imperium! Co dalej?'; }
}
// Dymki nad gniazdem, karmidłem i sąsiadami
function label(key, cls, html, pos, act, lift = 0) {
  let t = tags.get(key); if (!t) { t = document.createElement('button'); t.onclick = () => t.act(); $('labels').append(t); tags.set(key, t); }
  t.act = act; t.live = true; t.pos = pos; const c = 'tag ' + cls; if (t.className !== c) t.className = c; if (t.src !== html) t.innerHTML = t.src = html;
  let [x, y, ok] = farm.toScreen(...pos); const w = t.offsetWidth / 2 + 6; if (ok && t.classList.contains('want') && y > -farm.h * .4 && y < farm.h ) { const q = $('task'), b = (q.offsetHeight ? q.offsetTop + q.offsetHeight : 90) + 8; y = Math.max(y, b + t.offsetHeight + lift); }   // sąsiad nigdy nie chowa się pod górnym paskiem
  if (!t.classList.contains('want')) { const q = $('task'); t.style.visibility = y - lift < q.offsetTop + q.offsetHeight + 34 && x < q.offsetLeft + q.offsetWidth + w || y - lift < 100 ? 'hidden' : ''; }   // inne dymki znikają, zamiast wystawać spod paska
  t.style.transform = `translate(${Math.max(w, Math.min(farm.w - w, x))}px,${y - lift}px) translate(-50%,-100%)`;
}
function labels(dt) {
  { const n = !home && TASKS[st.task]?.btn; for (const id of ['incBtn', 'flockBtn', 'townBtn']) $(id).classList.toggle('guide', id === n && st.day < 9 && !document.querySelector('dialog[open]')); }
  tags.forEach(t => t.live = false);
  if (nestAll(st) && (!st.belt || room(st) <= 0)) label('nest', '', eggs(nestAll(st)), [NEST.x, 1.25, NEST.z], () => did({ k: 'nest' }));
  if (st.trough < .4) label('trough', 'bad', st.trough > 0 ? 'Mało paszy' : 'Głodne!', [TROUGH.x, .5, TROUGH.z], () => did({ k: 'trough' }));
  let row = 0; { const g = st.grass.find(e => e.g), b = st.stray && farm.birds.get(st.stray.id); if (g) { farm.lastGold = g; label('gold', 'gold', 'Złote jajko!', [g.x, .4, g.z], () => did({ k: 'egg', i: st.grass.indexOf(g) })); } if (b && b.bed !== 'in') label('stray', 'want', 'Przygarnij kurę', [b.x, .75, b.z], () => did({ k: 'bird', b })); }
  for (const c of st.cust) if (c.s === 'wait') { const p = farm.people.get(c.id); if (p) label('c' + c.id, c.vip ? 'want vip' : 'want', `${NEIGHBOURS[c.who].name}: ${eggs(c.want)}${c.vip ? ', płaci podwójnie' : ''}<i><u style="width:${Math.round((1 - c.k) * 25) * 4}%"></u></i>`, [p.position.x, 2.1, p.position.z], () => did({ k: 'guest', id: c.id }), row++ * 46); }
  st.halls.forEach((h, i) => { const c = HALL_AT(i); if (!h.n) label('h' + i, 'want', 'Pusta hala: kup kury', [c.x, 4.6, c.z], () => did({ k: 'hall', i })); else if (st.stop) label('h' + i, 'bad', st.stop === 'pasza' ? 'Brak paszy' : 'Pełny magazyn', [c.x, 4.6, c.z], st.stop === 'pasza' ? openFeed : openTown); });
  const g = !home && st.task < 4 && st.day < 6 && !document.querySelector('dialog[open]') && [nestAll(st) && !isMain(st) && ['Dotknij gniazda', NEST.x, 1.85, NEST.z], null, ['Dotknij trawy', 0, .35, 2.4], st.trough < FEED.trough - .1 && ['Dotknij karmidła', TROUGH.x, .55, TROUGH.z]][st.task], H = $('hint');
  H.hidden = !g; hintAt = g && g.slice(1); if (g) { if (H.textContent !== g[0]) H.textContent = g[0]; const [x, y] = farm.toScreen(g[1], g[2], g[3]), w = H.offsetWidth / 2 + 8; H.style.left = Math.max(w, Math.min(farm.w - w, x)) + 'px'; H.style.top = y + 'px'; }
  tags.forEach((t, k) => { if (!t.live) { t.remove(); tags.delete(k); } });
  for (let i = pops.length; i--;) { const p = pops[i]; p.k += dt / 1.1; if (p.k >= 1) { p.e.remove(); pops.splice(i, 1); continue; } const [x, y] = farm.toScreen(p.x, p.y, p.z); p.e.style.transform = `translate(${x}px,${y - p.k * 46}px) translate(-50%,-100%)`; p.e.style.opacity = 1 - p.k * p.k; }
}
const lookCold = () => { farm.peekCold(true); farm.fly({ zoom: farm.h > farm.w ? 1.25 : .95, x: CS.x, z: -1.4, el: .72, az: -.12 }); };
// Jedna funkcja na wszystkie czynności. W goglach wywołają ją ręce.
// Obchód hali
// Numer hali: hala główna jest pierwsza, więc następna to druga
const hallNo = i => i + 1 + (isMain(st) ? 1 : 0);
// Dotknięta hala: okienko otwiera się od razu na niej
const openAt = new Set();   // rozwinięte hale w okienku Stado
function openStado(i) { if (i !== undefined) { openAt.clear(); openAt.add(i); } panels(); if (!$('stado').open) $('stado').showModal(); const c = i !== undefined && $('stado').querySelector(`[data-hall="${i}"]`); if (c) { const d = $('stado'); d.scrollTop += c.getBoundingClientRect().top - d.getBoundingClientRect().top - 14; glow(c); } }
const openHall = i => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); openStado(i); };
function goTour(i) { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (st.dark !== undefined) return say('Kury już śpią. Obchód zrób rano.'); if (farm.vr) { if (vr.model) vr.toggleModel(); tourBack ??= [vr.head.x, vr.head.z]; farm.enter(i); vr.put(farm.tour.c.x + farm.tour.m * 4.4, farm.tour.c.z + .1); say('Jesteś w hali. Wskaż podłogę i naciśnij spust, żeby sypnąć ziarno.'); return; } farm.enter(i); document.body.classList.add('tour'); const c = $('tour'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); tourUi(); }
let tourBack = null;
const goPeek = i => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (farm.vr) return; farm.look2(i); document.body.classList.add('tour'); const c = $('tour'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); tourUi(); };
function endTour() { farm.peek = null; if (tourBack) { vr.put(...tourBack); tourBack = null; } farm.leave(); document.body.classList.remove('tour'); }
function peekUi() { const p = farm.peek, took = (p.i < 0 ? farm.coopM : farm.halls[p.i])?.dung?.took, d = took ? 0 : eqOf(st, p.i).dung || 0, m = Math.floor(d / DUNG.cap * 100); put('tourT', p.i < 0 ? 'Za halą główną' : `Za halą ${hallNo(p.i)}`); put('tourM', `Przyczepa ${m}%`); $('tourBar').style.width = m + '%'; $('tourBar').style.background = 'var(--yolk)'; put('tourH', took ? `Obornik zabrany. Rano dostaniesz ${zl(DUNG.pay)}.` : farm.visit?.i === p.i ? `Rolnik zabiera obornik. Rano dostaniesz ${zl(DUNG.pay)}.` : m < 100 ? 'Gdy przyczepa się zapełni, rolnik przyjedzie po nią w nocy.' : 'Pełna! Rolnik przyjedzie po nią dziś w nocy.'); }
function tourUi() { $('steps').hidden = !farm.tour || !!farm.vr; $('tourB').hidden = !!farm.peek; $('see').hidden = !farm.visit || !!farm.peek || !!farm.tour || !!farm.vr; if (farm.peek) return peekUi(); const t = farm.tour; if (!t) return (tourBack || document.body.classList.contains('tour')) && endTour(); if (farm.vr) return; const h = st.halls[t.i], m = Math.round(h ? h.mood : flockMood(st)); put('tourT', h ? `Hala ${hallNo(t.i)}: ${h.n} kur` : `Hala główna: ${st.hens.length} kur`); put('tourM', `Humor ${m}%`); $('tourBar').style.width = m + '%'; $('tourBar').style.background = toneBg(m); put('tourH', visited(st, t.i) ? 'Obchód na dziś zrobiony. Przeciągnij palcem, żeby się rozejrzeć. Strzałkami chodzisz.' : 'Dotknij podłogi, żeby sypnąć ziarno. Przeciągnij, żeby się rozejrzeć, strzałkami chodzisz.'); }
const tourTap = (x, y) => tourDo(farm.tourAt(x, y));
function tourDo(q) {
  const t = farm.tour, up = visitHall(st, t.i); if (up < 0) return say('Za mało paszy na ziarno dla całej hali.');
  if (up) { farm.tourGrain(q); Sound.play('grain'); say(`Kury się zbiegają! Humor +${up}%.`); if (t.i >= 0) (farm.fed ??= {})[t.i] = 9; save(); tourUi(); return; }
  let b = -1, bd = 1.1; (t.mem || []).forEach((o, k) => { const d = Math.hypot(o.x - q.x, o.z - q.z); if (o.y < .2 && d < bd) { bd = d; b = k; } }); if (b >= 0) { t.hop[b] = 1; Sound.play('cluck'); }
}
function did(hit) {
  if (hit.k === 'tour') return tourDo({ x: clamp(farm.tour.m * (hit.x - farm.tour.c.x), -5.3, 5.3), z: clamp(hit.z - farm.tour.c.z, -2, .95) }); const b4 = stock(st), m4 = st.money; act(hit);
  if (st.money > m4) Sound.play('coin'); else if (stock(st) > b4) Sound.play('egg'); else if (hit.k === 'grain' || hit.k === 'trough') Sound.play('grain'); else if (hit.k === 'bird') Sound.play(hit.b.h.age !== undefined && !isTeen(hit.b.h) ? 'peep' : hit.b.h.id ? 'cluck' : 'crow');
}
function act(hit) {
  if (hit.k === 'nest') { const n = takeNest(st); if (n) pop(NEST.x, 1, NEST.z, '+' + n); else say(nestAll(st) ? 'Nie ma już miejsca na jajka. Sprzedaj je w miasteczku albo dokup skrzynki.' : 'Gniazda są puste.'); }
  if (hit.k === 'egg') { const e = st.grass[hit.i]; if (e?.g) takeGrass(st, hit.i); else if (takeGrass(st, hit.i)) pop(e.x, .3, e.z, '+1'); else say('Nie ma już miejsca na jajka. Sprzedaj je albo dokup skrzynki.'); }
  if (hit.k === 'trough') { const n = fillTrough(st); if (n) pop(TROUGH.x, .5, TROUGH.z, '+' + kg(n)); else say(st.sack < .05 ? 'Worek jest pusty. Kup paszę.' : 'Karmidło jest pełne.'); }
  if (hit.k === 'bird' && hit.b.h === st.stray) { welcome(); save(); ui(); return; }
  if (hit.k === 'bird') { const b = hit.b; b.hop = 1; const near = [...farm.birds.values()].filter(o => o.h.mood !== undefined && !o.h.pet && o.bed !== 'in' && Math.hypot(o.x - b.x, o.z - b.z) < 1.6); if (near.length > 1 || near.length && groupOf(st, near[0].h).length > 1) { let sum = 0; for (const o of near) { for (const h of groupOf(st, o.h)) sum += petHen(h); o.hop = 1; pop(o.x, .6, o.z, 'Koo!'); } const left = st.hens.filter(h => !h.pet).length; say(`Pogłaskane kury: ${sum}. ${left ? `Zostało jeszcze: ${left}.` : 'Dziś już wszystkie!'} Humor stada: ${Math.round(flockMood(st))}%.`); save(); ui(); return; } if (!b.h.id) say('Kogut Gustaw pilnuje podwórka.'); else { if (b.h.age !== undefined) { say(isTeen(b.h) ? `Podlotek: rośnie ${b.h.cock ? 'kogut' : 'kura'}. Dorośnie za ${days(CHICK.adult - b.h.age)}.` : `Pisklę. Za ${days(CHICK.teen - b.h.age)} będzie widać, czy to kura.`); return; } if (b.h.mood === undefined) { say(`Kogut ${b.h.name}. Sprzedasz go w okienku Stado.`); return; } const up = petHen(b.h); if (up) pop(b.x, .6, b.z, 'Koo!'); say(`${b.h.name}, ${BREEDS[b.h.b].name.toLowerCase()}: humor ${Math.round(b.h.mood)}%.`); } }
  if (hit.k === 'main' || hit.k === 'hall') return openHall(hit.k === 'main' ? -1 : hit.i);
  if (hit.k === 'cold') { say(`Chłodnia: ${eggs(stock(st))} z ${CRATES[st.crates].cap}, w środku ${COLD.temp} stopni.`); if (!farm.vr) lookCold(); return; }
  if (hit.k === 'sorter') { tab = 'brand'; openBuild(); return; }
  if (hit.k === 'ride' || hit.k === 'store') { openTown(); return; }
  if (hit.k === 'inc') { panels(); $('hatch').showModal(); return; }
  if (hit.k === 'guest') { const r = sellTo(st, hit.id); if (r?.n) { pop(GATE.x, 1.3, YARD.z1, '+' + zl(r.pay)); if (!r.c.want) say(NEIGHBOURS[r.c.who].name + (st.sat > .55 ? ': dziękuję, ale mamy już tyle jajek, że zapłacę mniej.' : ': dziękuję, do zobaczenia!')); } else if (r) say('Koszyk jest pusty. Najpierw zbierz jajka.'); }
  if (hit.k === 'grain') { if (!hensOut(st)) say('Kury już śpią. Ziarno rzuć rano.'); else if (throwGrain(st)) farm.throwAt(hit.x, hit.z); else say('Worek jest pusty. Kup paszę.'); }
  save(); ui();
}
function welcome(h = adopt(st)) { if (!h) return say(isMain(st) ? 'Na farmie nie ma miejsca. Postaw kolejną halę, a kura zostanie.' : 'W kurniku nie ma miejsca. Powiększ go, a kura zostanie.'); const b = farm.birds.get(h.id); if (b) { b.hop = 1; pop(b.x, .8, b.z, '+1'); } Sound.play('win'); say(`${h.name} zostaje u Ciebie!`); }
function ev(n, d) {
  if (n === 'gold') { Sound.play('win'); const b = farm.lastGold; if (b) pop(b.x, .5, b.z, '+' + zl(d)); say(`Złote jajko! Kolekcjoner płaci za nie ${zl(d)}.`); }
  if (n === 'surprise') { if (d === 'gold') { Sound.play('peep'); say('Coś błyszczy w trawie. Rozejrzyj się!'); } if (d === 'vip') say('Idzie hojny gość. Dziś płaci podwójnie!'); if (d === 'stray') { Sound.play('cluck'); say('Zabłąkała się obca kura. Dotknij jej, żeby ją przygarnąć.'); } }
  if (n === 'adopt') welcome(d); if (n === 'keeper') (farm.fed ??= {})[d] = 9;
  const s = { hatch: 'peep', back: 'coin', pickup: 'coin', task: 'win', day: 'crow', stop: 'no', late: 'no', sold: 'coin' }[n]; if (s) Sound.play(s); if (n === 'lay' && !farm.tour && performance.now() > (ev.lay || 0)) { ev.lay = performance.now() + 9000 + Math.random() * 14000; const b = farm.birds.get(d.id); Sound.play('lay', b && { x: b.x, z: b.z, v: .7 }); }
  if (n === 'task' && d.end) win();
  if (n === 'lay') { const b = farm.birds.get(d.id); if (b) b.hop = 1; }
  if (n === 'dusk') say(st.halls.some((h, i) => (eqOf(st, i).dung || 0) >= DUNG.cap - .01) || isMain(st) && (eqOf(st, -1).dung || 0) >= DUNG.cap - .01 ? 'Zapada noc. Rolnik jedzie po obornik.' : 'Zapada noc. Kury idą spać.');
  if (n === 'hungry') say('Karmidło jest puste! Głodne kury przestaną się nieść.');
  if (n === 'hatch') { pop(HATCHERY.x, 1.1, HATCHERY.z, 'Pi pi!'); say('Wykluło się pisklę!'); }
  if (n === 'dud') say('Z jednego jajka nic się nie wykluło.');
  if (n === 'grown') say(d.cock ? `Dorósł kogut ${d.h.name}. Możesz go sprzedać.` : `Dorosła kura ${d.h.name}. Zacznie się nieść.`);
  if (n === 'sold') pop(GATE.x, 1.3, YARD.z1, '+' + zl(d.pay));
  if (n === 'grain') farm.throwAt(d.x, d.z);
  if (n === 'driver') say(d.pal ? `Wózek ładuje ciężarówkę: ${eggs(d.eggs)}. Pan Rysiek czeka.` : `Pan Rysiek wiezie ${eggs(d.eggs)}.`);
  if (n === 'off') say(`Ciężarówka załadowana i rusza: ${eggs(d.eggs)}.`);
  if (n === 'belt') farm.roll(d.n, d.e); if (n === 'bot' && farm.view.zoom < 1.75) Sound.play('peep');
  if (n === 'stop') say(d === 'pasza' ? 'Hale stoją: skończyła się pasza.' : 'Hale stoją: nie ma miejsca na jajka.');
  if (n === 'pickup') say(`${d.s.name} odebrała ${eggs(d.s.n)}: +${zl(d.pay)}.`);
  if (n === 'back') { pop(-1.6, 1.4, 5.3, '+' + zl(d.pay)); say(`Powrót z miasteczka: ${eggs(d.eggs)}, ${zl(d.pay)}.`); }
  if (n === 'late') say(`${d.name}: dostawa nie dotarła. Tracisz trochę zaufania.`);
  if (n === 'lost') say(`${d.name} rozwiązuje umowę. Za kilka dni można spróbować znowu.`);
  if (n === 'gift') say('Sąsiad podrzucił 5 kg paszy na dobry początek.');
  if (n === 'task') say(`Zadanie wykonane: +${zl(d.pay)}.`);
  if (n === 'day') { const e = $('night'); e.children[0].textContent = dateTxt(st) + (dateOf(st).d === 1 && dateOf(st).m % 3 === 2 ? '. ' + SEASONS[seasonOf(st)] : ''); e.children[1].textContent = `Wczoraj: ${eggs(d.laid)}\nZarobek: ${zl(d.earned)}${d.instal ? `\nRata kredytu: ${zl(d.instal)}` : ''}${d.wages ? `\nWypłaty: ${zl(d.wages)}` : ''}${d.b ? `\nKlasa B dla piekarni: ${eggs(d.b)}, ${zl(d.bPay)}` : ''}${d.short ? `\nKrótki dzień, jajek mniej o ${Math.round(d.short * 100)}%` : ''}${d.hot ? `\nDziś upał, jajek mniej o ${Math.round(d.hot * 100)}%` : ''}${d.power ? `\nPrąd w chłodni: ${zl(d.power)}` : ''}${d.len ? `\nFarma urosła, dzień trwa teraz ${mins(d.len)}` : ''}${d.dung ? `\nRolnik zabrał obornik: ${zl(d.dung)}` : ''}${d.tight ? '\nZa ciasno na jajka eko, potrzeba 4 m² na kurę' : ''}${d.unpaid ? '\nNie starczyło na wszystkie wypłaty' : ''}`; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 1500); farm.grains = []; save(); }
}
// Palce i mysz: dotknięcie działa, przeciąganie obraca, dwa palce przybliżają i przesuwają
function controls(cv) {
  const P = new Map(); let moved = 0, two = null, pan = false; const v = () => farm.view; const T = () => farm.tour || farm.peek;
  const slide = (dx, dy) => { const k = .011 * v().zoom, c = Math.cos(v().az), s = Math.sin(v().az); const far = st.halls.length; v().x = clamp(v().x - (dx * c + dy * s) * k, far > 3 ? -20 : st.sorter ? -14 : far ? -7 : -3, Math.max(far ? 14 : 3, YARD.r) + (st.halls.some(h => h.eco) ? 30 : 0)); v().z = clamp(v().z - (dy * c - dx * s) * k, far ? -6 - Math.min(4.5, far) * 9 : isMain(st) ? -7 : -3.5, 4.5); };
  cv.addEventListener('pointerdown', e => { farm.trip = null; try { cv.setPointerCapture(e.pointerId); } catch {} P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 1) { moved = 0; pan = e.button === 2; } else moved = 99; two = null; });
  cv.addEventListener('pointermove', e => {
    const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (T()) { moved += Math.hypot(dx, dy); if (moved > 9) farm.look1(dx, dy); return; }
    if (P.size === 1) { moved += Math.hypot(dx, dy); if (moved > 9) { if (pan) slide(dx, dy); else { v().az -= dx * .006; v().el = clamp(v().el + dy * .005, .28, 1.35); } } }
    else if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (two) v().zoom = clamp(v().zoom * two / d, .32, st.halls.length ? st.halls.length > 3 ? 5.5 : 4.2 : 1.7 + st.yard * .5); two = d; slide(dx / 2, dy / 2); }
  });
  const up = e => { const p = P.get(e.pointerId); P.delete(e.pointerId); two = null; if (!p || e.type === 'pointercancel' || moved > 9 || P.size || pan) return;
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (farm.peek) return; if (T()) return tourTap(x, y); const hit = farm.pick(x, y); if (hit) return did(hit); const g = farm.ground(x, y); if (g) did({ k: 'grain', x: g.x, z: g.z }); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); if (farm.tour) return farm.walk1(-e.deltaY * .004); if (T()) return farm.look1(0, -e.deltaY * .3); v().zoom = clamp(v().zoom * Math.exp(e.deltaY * .001), .32, st.halls.length ? st.halls.length > 3 ? 5.5 : 4.2 : 1.7 + st.yard * .5); }, { passive: false });
}
function setSpeed(s) { speed = s; document.querySelectorAll('[data-s]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === s)); }
document.querySelectorAll('[data-s]').forEach(b => b.onclick = () => setSpeed(+b.dataset.s));
function win() {
  st.won = st.day; $('winTxt').textContent = `${st.brand.name ? `Markę „${st.brand.name}” zna cały kraj. ` : ''}Zaczynałeś od pięciu kur i koguta Gustawa, a skończyłeś na sześciu halach.`;
  $('winStats').innerHTML = [['Dni na farmie', st.day], ['Kury', st.hens.length + hallHens(st)], ['Sprzedane jajka', st.stats.sold], ['Wyklute pisklęta', st.stats.hatched]].map(([a, b]) => `<div><b>${b.toLocaleString('pl-PL')}</b>${a}</div>`).join(''); $('win').showModal();
}
// Okienka: inkubator i stado
const days = v => { const n = Math.max(1, Math.ceil(v)); return n === 1 ? '1 dzień' : n + ' dni'; };
// Ile prawdziwych minut zostało przy prędkości 1x
const realTime = d => { const q = Math.max(1, Math.ceil(d * fullSec(st))); return q >= 3600 ? `${q / 3600 | 0}h ${String(q % 3600 / 60 | 0).padStart(2, '0')}m` : st.live ? Math.ceil(q / 60) + ' min' : `${q / 60 | 0}:${String(q % 60).padStart(2, '0')}`; };
const clockOf = t => { const h = 5 + t * 16; return `${String(h | 0).padStart(2, '0')}:${String((h % 1 * 6 | 0) * 10).padStart(2, '0')}`; };
const whenClock = d => { const t = st.t + d, n = Math.floor(t); return (n === 0 ? 'dziś' : n === 1 ? 'jutro' : 'pojutrze') + ' około ' + clockOf(t - n); };
const canHall = st => st.halls.length < hallMax(st) || !st.sorter;
function panels() {
  const lv = INC[st.incLevel], next = INC[st.incLevel + 1], fit = Math.min(st.basket, slots(st), nestRoom(st)), fitE = Math.min(st.ecoB, slots(st), nestRoom(st)), ch = Math.round(hatchChance(st) * 100);
  $('hatchInfo').innerHTML = !st.incLevel ? `Zamiast sprzedawać jajko, możesz wykluć z niego kurę. Trwa to ${days(HATCH.days)}, a potem pisklę rośnie jeszcze ${days(CHICK.adult)}.` : `Szansa wylęgu: <b>${ch}%</b>. Więcej wykluwa się kogutów niż kurek.${st.cocks.length + 1 < cocksNeeded(st) ? ` <b class="bad">Masz ${st.hens.length} kur, przyda się ${cocksNeeded(st)}. kogut.</b>` : ''}`;
  $('nestgrid').innerHTML = Array.from({ length: lv.slots }, (_, i) => { const e = st.inc[i]; return `<div class="${e ? 'full' : ''}"><i></i>${e ? `<div class="prog"><u style="width:${Math.round(e.k * 100)}%"></u></div>` : ''}<span>${e ? realTime((1 - e.k) * HATCH.days) : 'wolne'}</span></div>`; }).join('');
  { const k = Math.max(0, ...st.inc.map(e => e.k)); $('hatchNext').hidden = !st.inc.length; $('hatchNext').textContent = st.inc.length ? `Najbliższe pisklę: ${whenClock((1 - k) * HATCH.days)}. ${st.live ? 'Pod jajkiem widzisz prawdziwy czas.' : 'Czas pod jajkiem to minuty przy zwykłej prędkości gry.'}` : ''; }
  $('put1').hidden = $('putAll').hidden = !st.incLevel; $('put1').disabled = fit < 1; $('putAll').disabled = fit < 2; $('put1').textContent = 'Włóż 1 jajko'; $('putEco').hidden = !st.incLevel || !(st.ecoB || st.stats.eco); $('putEco').disabled = fitE < 1; $('putEco').textContent = fitE ? `Włóż eko: ${eggs(fitE)}` : 'Brak jajek eko'; $('putAll').textContent = fit > 1 ? `Włóż ${eggs(fit)}` : 'Włóż wszystkie';
  $('firstBox').hidden = !st.incLevel || !st.staff.includes('jadzia'); $('first').innerHTML = [[1, 'Inkubator'], [0, 'Sąsiedzi']].map(([v, t]) => `<button data-v="${v}" aria-pressed="${+st.incFirst === v}">${t}</button>`).join('');
  $('firstNote').textContent = st.incFirst ? 'Pani Jadzia zostawia w koszyku tyle jajek, ile jest wolnych miejsc w inkubatorze, i sprzedaje dopiero resztę. Wyjątek: gdy nie starcza na jutrzejszą pensję i worek paszy.' : 'Pani Jadzia sprzedaje sąsiadom wszystko, co zbierze.';
  $('hatchNote').textContent = !st.incLevel ? '' : stock(st) < 1 ? 'Koszyk jest pusty. Zbierz jajka z gniazd.' : slots(st) < 1 ? 'Wszystkie miejsca zajęte.' : nestRoom(st) < 1 ? (!isMain(st) ? 'W kurniku brakuje miejsca na nowe pisklęta. Powiększ go albo sprzedaj koguty.' : canHall(st) ? 'Cała farma jest pełna, więc nie ma gdzie trzymać piskląt. Postaw kolejną halę, a kury same się do niej przeniosą.' : 'Cała farma jest pełna i ma już wszystkie hale. Miejsce zwolni się, gdy sprzedasz koguta.') : `W zapasie: ${eggs(st.basket)}${st.ecoB ? ` i ${st.ecoB} eko` : ''}. Pisklę dziedziczy rasę po Twoich kurach.${space(st) < 1 ? ' Hala główna jest pełna, więc dorosłe kury zrobią mu miejsce i przejdą do innej hali.' : ''}`;
  $('hatchHall').hidden = !st.incLevel || slots(st) < 1 || nestRoom(st) > 0 || !isMain(st) || !canHall(st);
  $('buyInc').hidden = !next; if (next) { $('buyInc').textContent = `${st.incLevel ? 'Większy inkubator' : 'Kup inkubator'} (${next.slots} miejsc): ${zl(next.price)}`; $('buyInc').disabled = st.money < next.price; }
  const young = st.chicks.filter(c => !isTeen(c)).length, teens = st.chicks.length - young, free = Math.max(0, space(st)), nc = COOPS[st.coop + 1]?.price && COOPS[st.coop + 1];
  $('flockInfo').innerHTML = [['Kury', st.hens.length], ['Koguty', st.cocks.length + 1], ['Podlotki', teens], ['Pisklęta', young]].map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join('');
  $('spaceInfo').textContent = `Zajęte miejsca: ${flock(st)} z ${capOf(st)}${st.inc.length ? `, a ${st.inc.length} czeka na pisklęta z inkubatora` : ''}. Gustaw ma swoje własne.`; barns();
  const m2 = perHen(st), ny = YARDS[st.yard + 1]?.price && YARDS[st.yard + 1], num = v => v.toLocaleString('pl-PL', { maximumFractionDigits: 1 }), low = m2 < RUN.perHen;
  { const m = Math.round(flockMood(st)), a = layPerDay(st); $('moodInfo').innerHTML = `<b class="${tone(m)}">${m}%</b><span>Przy takim humorze stado zniesie około ${a.toFixed(1).replace('.', ',')} jajka dziennie. ${m < 80 ? 'Rzuć ziarno na trawę i pogłaszcz kury: od 80% niektóre znoszą po dwa jajka.' : 'Niektóre kury znoszą teraz po dwa jajka.'}</span>`; $('moodBar').style.width = m + '%'; $('moodBar').style.background = toneBg(m); }
  $('runInfo').innerHTML = `<b class="${low ? 'bad' : 'good'}">${num(Math.floor(m2 * 10) / 10)} m² na kurę</b><span>Wybieg ma ${YARDS[st.yard].area} m². ${low ? `Do 4 m² brakuje ${Math.ceil((st.hens.length + st.cocks.length) * RUN.perHen - YARDS[st.yard].area)} m². W ciasnocie kury mają gorszy humor, a rasy eko znoszą zwykłe jajka.` : 'Kury mają dość miejsca, więc jajka eko są naprawdę eko.'}</span>`;
  $('runBar').style.width = Math.min(100, m2 / RUN.perHen * 100) + '%'; $('runBar').style.background = low ? '' : '#2f7a43';
  $('buyYard').hidden = !ny; if (ny) { $('buyYard').textContent = `Dokup łąkę, razem ${ny.area} m²: ${zl(ny.price)}`; $('buyYard').disabled = st.money < ny.price; }
  $('breeds').innerHTML = free < 1 ? `<p class="mix">${Object.entries(BREEDS).map(([k, b]) => [b.name, st.hens.filter(h => h.b === k).length]).filter(q => q[1]).map(q => `<span>${q[0]} <b>${q[1]}</b></span>`).join('')}</p>` : Object.entries(BREEDS).map(([k, b]) => `<div class="deal"><b>${b.name}: ${st.hens.filter(h => h.b === k).length}</b><p>${b.note[0].toUpperCase() + b.note.slice(1)}${b.eco && ny && YARDS[st.yard].area / (st.hens.length + st.cocks.length + 1) < RUN.perHen ? '<br><b class="bad">Najpierw dokup łąkę: przy tylu kurach jajka będą zwykłe</b>' : ''}<br>${henTip(k, henPrice(st, k))}</p>${(isMain(st) && free > 1 ? [1, Math.min(10, free)] : [1]).map(n => { const p = henPrice(st, k) * n; return `<button data-hen="${k}" data-n="${n}" ${free >= n && st.money >= p ? '' : 'disabled'}>${(n > 1 ? `+${n}: ` : '') + zl(p)}</button>`; }).join('')}</div>`).join('');
  $('buyT').textContent = free < 1 ? 'Rasy w komplecie' : 'Dokup kury';
  $('cockInfo').textContent = st.cocks.length ? `Gustaw zostaje zawsze. Przy ${st.hens.length} kurach najlepszy wylęg daje ${cocksNeeded(st)} ${cocksNeeded(st) === 1 ? 'kogut' : cocksNeeded(st) < 5 ? 'koguty' : 'kogutów'} razem z nim.` : 'Masz tylko Gustawa. Koguty na sprzedaż pojawią się z inkubatora.'; $('cockWhy').hidden = !bigFarm(st);
  $('sellCock').textContent = 'Sprzedaj koguta: ' + zl(cockPrice(st)); $('sellCock').disabled = !st.cocks.length;
  $('buyCoop').hidden = !nc; if (nc) { $('buyCoop').textContent = `Większy kurnik (${nc.cap} miejsc): ${zl(nc.price)}`; $('buyCoop').disabled = st.money < nc.price; }
}
// Cała farma w jednym okienku: suma, a pod nią hale, które rozwija się dotknięciem
function barns() {
  const many = st.halls.length > 0, up = isMain(st), wide = many || up, full = farmHens(st) >= farmCap(st), lay = layPerDay(st) + st.halls.reduce((a, h) => a + hallPerDay(st, h), 0), n = st.halls.filter(h => canGrain(st, h)).length;
  $('farmInfo').hidden = !many; $('farmInfo').innerHTML = many ? `<div><b>${farmHens(st)} z ${farmCap(st)}</b>zajęte miejsca</div><div><b>około ${Math.round(lay)}</b>jajek dziennie</div>` : '';
  $('grainAll').innerHTML = n > 1 ? cardB('grains', 'Sypnij ziarno we wszystkich halach', true, 'go') : '';
  $('barnMain').innerHTML = many ? head(-1, up ? 'Hala główna' : 'Kurnik', flock(st), capOf(st), layPerDay(st), Math.round(flockMood(st))) : ''; $('mainBox').hidden = many && !openAt.has(-1);
  $('mainX').innerHTML = up ? hallExtras(-1, cardB) : '';
  $('barnList').innerHTML = st.halls.map((h, i) => head(i, `Hala ${hallNo(i)}${h.eco ? ' eko' : ''}`, h.n, hallCap(h), hallPerDay(st, h), Math.round(h.mood)) + (openAt.has(i) ? hallCard(h, i) : '')).join('');
  $('nextHall').hidden = !wide || !full || !canHall(st);
}
const head = (i, t, n, cap, lay, m) => `<button class="bhead" data-hall="${i}" data-open="${i}" aria-expanded="${openAt.has(i)}"><b>${t}</b><b>${n}/${cap}<i></i></b>${n ? `<span>${eggs(Math.round(lay))} dziennie</span><span>humor ${m}%</span>${bar(m)}` : '<span>Pusta, wybierz kury</span>'}</button>`;
// Okienko paszy: ile jest, na ile starczy i ile kosztuje dostawa
function feedUi() {
  $('feedInfo').innerHTML = `<div><b>${kg(st.sack)}</b>w zapasie</div><div><b>${lasts(st)}</b>na tyle starczy</div>`; $('feedNote').textContent = `Cała farma zjada około ${kg(farmEats(st))} dziennie.`;
  $('feedBuy').textContent = `Kup ${BULK.kg} kg za ${zl(BULK.price)}`; $('feedBuy').disabled = st.money < BULK.price; $('feedAuto').innerHTML = `Stała dostawa: ${st.autoBuy ? 'włączona' : 'wyłączona'}<small>${st.autoBuy ? 'Pasza zamawia się sama, gdy się kończy' : 'Włącz, a pasza będzie zamawiać się sama'}</small>`; $('feedAuto').setAttribute('aria-pressed', st.autoBuy);
}
const openFeed = () => { feedUi(); if (!$('feed').open) $('feed').showModal(); };
// PORADNIK: trzy podpowiedzi dla tej farmy i cztery etapy gry
const STAGES = [
  ['Kurnik na podwórku', ['Kupuj kury wiejskie: są najtańsze i najszybciej się zwracają. Kury eko dopiero wtedy, gdy masz po 4 m² łąki na każdą.', 'Resztę kur wykluj w inkubatorze. Koguty sprzedawaj, jeden wystarcza na 10 kur.', 'Rower, umowy ze sklepami, a potem kolejno: taśma, drukarka kodów i stół pakujący.', 'Mając około 20 kur, zbieraj już na halę główną. Łąka i taśma są w jej cenie.']],
  ['Pierwsze hale', ['Do hali zwykłej kupuj nioski. Są droższe od wiejskich, ale niosą o 30% więcej i jedzą tyle samo.', 'Od razu dokup grzędy, ściółkę i kąpiel piaskową, bo podnoszą humor na stałe.', 'Włącz stałą dostawę paszy i kup większy pojazd.', 'Drugą halę postaw, żeby móc zbudować sortownię.']],
  ['Sortownia i marka', ['Nazwij markę i kup reklamę: rosną ceny i zgłaszają się więksi kupcy.', 'Wspólna taśma daje więcej jajek z każdej hali.', 'Na eko wystarczy jedna hala, bo takich kupców jest mało. Pozostałe zostaw zwykłe, z nioskami.', 'Zatrudnij Pana Bartka i Pana Ryśka, a sam pilnuj umów. Potem chłodnia i ciężarówka.']],
  ['Duża farma', ['Patrz na bilans w Miasteczku: ile jajek znoszą kury, a ile chcą kupcy.', 'Gdy brakuje jajek, postaw wolierę w hali zwykłej i dokup do niej nioski.', 'Największe umowy, czyli Centralę Krajową i Eksport, podpisuj dopiero, gdy nie widać przy nich czerwonego ostrzeżenia.']],
]; let gStage = -1;
function guideUi() {
  const k = TASKS[st.task], A = advise(st), now0 = stageOf(st); $('gTask').hidden = !k; $('gTask').innerHTML = k ? `Zadanie: <b>${k.text}</b>. Nagroda ${zl(k.pay)}.` : '';
  $('gNow').innerHTML = A.length ? A.map((a, i) => `<div class="deal"><b><i class="step">${i + 1}</i>${a.t}</b><p>${a.d}${a.cost ? `<br>${a.cost > st.money ? `Kosztuje ${zl(a.cost)}, brakuje Ci ${zl(Math.ceil(a.cost - st.money))}` : `Kosztuje ${zl(a.cost)}, stać Cię`}` : ''}</p><button data-guide="${a.go}">Pokaż</button></div>`).join('') : '<p>Farma działa świetnie i nic pilnego nie ma. Odkładaj pieniądze i zaglądaj do kur.</p>';
  $('gStages').innerHTML = STAGES.map(([t, l], i) => `<button class="bhead" data-stage="${i}" aria-expanded="${i === gStage}"><b>${i + 1}. ${t}</b><b>${i === now0 ? '<em>tu jesteś</em>' : ''}<i></i></b></button>${i === gStage ? `<ul>${l.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}`).join('');
}
const openGuide = () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); gStage = stageOf(st); guideUi(); $('guide').showModal(); };
$('task').onclick = $('gOpen').onclick = openGuide; $('task').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') openGuide(); };
$('guide').onclick = e => {
  const s = e.target.closest('[data-stage]')?.dataset.stage; if (s !== undefined) { gStage = gStage === +s ? -1 : +s; guideUi(); return; }
  const go = e.target.closest('[data-guide]')?.dataset.guide; if (!go) return; $('guide').close(); const [a, b] = go.split(':'), show = t => { if (t) { t.scrollIntoView({ block: 'center' }); glow(t); } };
  if (a === 'feed') return bigFarm(st) ? openFeed() : glow($('buyFeed')); if (a === 'hall') return openHall(+b); if (a === 'flock') { openStado(!bigFarm(st) || b ? -1 : undefined); if (b) show($(b)); return; } if (a === 'sign') { openTown(); return show(document.querySelector(`[data-sign="${b}"]`)?.closest('.deal')); }
  goNeed(go);
};
// Ile da jedna kura tej rasy i po ilu dniach się zwróci
const henTip = (k, price, h) => { const n = henBack(st, k, price, h); return `Około ${henLays(st, k, h).toLocaleString('pl-PL', { maximumFractionDigits: 1 })} jajka dziennie${n ? `, zwraca się po ${n === 1 ? '1 dniu' : n + ' dniach'}` : ''}`; };
// Okienko miasteczka
const left = due => { const h = (due - now(st)) * 24; return h < 24 ? `zostało ${Math.max(1, Math.round(h))} godz.` : `zostało ${days(due - now(st) - .3)}`; };
let take = new Set(), market = false;
function openTown() { take = new Set(suggest(st)); market = !st.deals.length; town(); $('town').showModal(); }
const codeEgg = eco => `<svg class="cegg" viewBox="0 0 64 50" role="img" aria-label="Kod ${codeOf(st, eco)}"><path fill="${eco ? '#c98a5b' : '#f3cfa6'}" stroke="#2c1a12" stroke-width="2" d="M3 26C3 12 18 3 34 3s27 10 27 22-11 22-27 22S3 39 3 26z"/><g fill="#b3201c" font-family="monospace" font-weight="700" text-anchor="middle"><text x="33" y="23" font-size="12">${codeOf(st, eco).slice(0, 4)}</text><text x="33" y="35" font-size="10">${st.farmNo}</text></g></svg>`;
const climaTxt = () => { const w = weather(st), a = lightLoss(st), b = heatLoss(st); return `Dziś ${Math.round(w.len)} godz. dnia i do ${Math.round(w.hi)}°C. ` + (a + b > .005 ? `Jajek mniej o ${Math.max(1, Math.round((a + b) * 100))}%${a > b ? ', bo dzień jest krótki.' : ', bo jest za gorąco.'}` : 'Kurom to nie przeszkadza.'); };
const sizeCard = () => { const m = sizeMix(st), k = m.map(v => Math.round(v * 100)); return `<div class="sizes">${SIZES.map((s, i) => `<div style="--c:#${s.c.toString(16).padStart(6, '0')}"><b>${s.id}</b><span>${st.sz[i]}</span><small>${k[i]}%</small></div>`).join('')}<div style="--c:#6d767b"><b>B</b><span>${st.clsB}</span><small>${Math.round(GRADER.crack * 100)}%</small></div><p>Na górze liczba jajek w magazynie, niżej ile procent takich znoszą teraz kury. Młode kury niosą mniejsze jajka, starsze i zadowolone większe. Maransy niosą największe. Pęknięte (B) co noc odbiera piekarnia, po ${zl(GRADER.b)}.</p></div>`; };
function town() {
  for (const id of take) { const d = st.deals.find(d => d.id === id); if (!d || !open(st, d)) take.delete(id); }
  const ride = RIDES[st.ride], nr = RIDES[st.ride + 1], ncr = CRATES[st.crates + 1], l = load(st, [...take], market), q = quoteMarket(st, l.mn, l.me, l.f);
  $('nbInfo').innerHTML = st.sat > .55 ? `<b class="bad">Sąsiedzi przejedli się jajkami</b> i płacą ${zl(eggPrice(st))} za sztukę.` : st.sat > .2 ? `Sąsiedzi mają jajek coraz więcej, płacą ${zl(eggPrice(st))} za sztukę.` : `Sąsiedzi chętnie kupują po ${zl(eggPrice(st))}, ale tylko po kilka sztuk.`;
  { const b = balance(st), o = $('demand'), R = Math.round, spare = st.mixEco ? Math.max(0, b.e - b.we) : 0, short = R(b.wn - b.n - spare), shortE = R(b.we - b.e), cell = (v, bad) => `<b class="${bad ? 'bad' : ''}">${R(v)}</b>`; o.hidden = !st.deals.length && !bigFarm(st);
    o.innerHTML = `<div class="bal"><span>Jajka na dzień</span><span>Zwykłe</span><span>Eko</span><span>Znoszą kury</span>${cell(b.n)}${cell(b.e)}<span>Masz w umowach</span>${cell(b.wn, short > 0)}${cell(b.we, shortE > 0)}<span>Chcą wszyscy kupcy</span>${cell(b.an)}${cell(b.ae)}</div>` + (shortE > 0 ? `<p class="bad">Brakuje ${R(shortE)} jajek eko dziennie. Przestaw halę na eko albo zrezygnuj z umowy.</p>` : short > 0 ? `<p class="bad">Brakuje ${short} jajek dziennie. ${bigFarm(st) ? 'Dołóż wolierę, przestaw halę eko na zwykłą albo zrezygnuj z umowy.' : 'Dokup kury albo zrezygnuj z umowy.'}</p>` : b.wn > b.n + 1 ? '<p>Zwykłych jest za mało, więc brakujące sztuki to jajka eko po zwykłej cenie.</p>' : b.e > b.ae * 1.5 + 20 && b.n < b.an ? '<p>Jajek eko masz więcej, niż chcą kupcy. Bardziej opłaci się hala zwykła.</p>' : ''); }
  $('deals').innerHTML = SHOPS.filter(s => (!s.fame || st.sorter) && (!s.eco || st.stats.eco || st.deals.some(d => d.id === s.id))).map(s => {
    const d = st.deals.find(d => d.id === s.id), terms = `${eggs(s.n)}${s.eco ? ' eko' : ''} co ${days(s.every)}, po ${zl(dealPrice(st, s))}${s.big ? '. Tylko L i XL' : ''}`;
    if (d && s.pickup && !roomy(st, s)) return `<div class="deal"><b>${s.name}</b><p class="wide">${terms}<br><b class="bad">Nie dotrzymasz tej umowy: magazyn mieści ${CRATES[st.crates].cap} jajek. Powiększ go albo zrezygnuj.</b></p><button class="quit" data-quit="${s.id}">${quitting === s.id ? 'Na pewno? Dotknij jeszcze raz' : 'Zrezygnuj z umowy'}</button></div>`;
    if (d && s.pickup) return `<div class="deal"><b>${s.name}</b><span class="hearts" aria-label="Zaufanie ${d.trust} z ${TRUST}">${'<i></i>'.repeat(d.trust)}${'<i class="no"></i>'.repeat(TRUST - d.trust)}</span><p class="wide">${terms}<br>Odbierają sami, gdy masz tyle w magazynie. ${open(st, d) ? left(d.due)[0].toUpperCase() + left(d.due).slice(1) : 'Następny odbiór za ' + days(d.from - now(st))}.</p></div>`;
    if (d) { const ok = open(st, d), on = take.has(s.id), fit = Math.min(owes(d), s.eco ? l.leftE : Math.min(l.cap, l.a + ecoFree(st, l.b, l.keep, d)), s.big ? l.big : 1e9), can = on || fit > 0, part = (k, all, t) => k < all ? `${t} ${k}` : t, few = ok && !s.eco && !on && l.a < owes(d) && l.b > l.keep, tip = !few ? '' : ecoFree(st, l.b, l.keep, d) ? `<br>Zwykłych jajek masz tylko ${l.a}, więc resztę dopełnią jajka eko.` : `<br><b class="bad">Zwykłych jajek masz tylko ${l.a}, reszta to eko.</b> <button class="mini" data-mix="1">Dopełniaj eko</button>`; return `<div class="deal"><b>${s.name}</b><span class="hearts" aria-label="Zaufanie ${d.trust} z ${TRUST}">${'<i></i>'.repeat(d.trust)}${'<i class="no"></i>'.repeat(TRUST - d.trust)}</span><p>${terms}<br>${ok && d.got ? `Dowiezione ${d.got} z ${s.n}, ` : ''}${ok ? left(d.due) : `następna dostawa za ${days(d.from - now(st))}`}${on && l.qe[s.id] ? `<br>W tym jajka eko: ${l.qe[s.id]}` : ''}${tip}</p><button data-take="${s.id}" aria-pressed="${on}" ${ok && can && !st.trip ? '' : 'disabled'}>${on ? part(l.q[s.id], owes(d), 'Zabieram') : !ok ? 'Dostarczone' : st.trip ? 'Auto w drodze' : can ? part(fit, owes(d), 'Zabierz') : s.big && !l.big ? 'Brak L i XL' : (s.eco ? st.ecoB : st.basket) ? 'Nie zmieści się' : 'Brak jajek'}</button><button class="quit" data-quit="${s.id}">${quitting === s.id ? 'Na pewno? Dotknij jeszcze raz' : 'Zrezygnuj z umowy'}</button></div>`; }
    const wait = st.pause[s.id] > now(st), need = shopNeeds(st, s); return `<div class="deal ${canSign(st, s) ? '' : 'locked'}"><b>${s.name}</b><p>${terms}${!st.ride ? '' : wait ? '<br>Obrażeni jeszcze ' + days(st.pause[s.id] - now(st)) : st.stats.deliveries < s.need ? `<br>Odezwą się po ${s.need} dostawach (masz ${st.stats.deliveries})`  : s.print && !st.printer ? '<br>Chcą równych kodów z drukarki (Buduj, zakładka Sprzęt)' : s.big && !st.grader ? '<br>Chcą jajek z sortownicy (Buduj, zakładka Sprzęt)' : !roomy(st, s) ? `<br>Biorą wszystko naraz, a Twój magazyn mieści ${CRATES[st.crates].cap}. Najpierw go powiększ.` : st.fame < (s.fame || 0) ? `<br>Chcą marki znanej w ${s.fame}% (masz ${Math.floor(st.fame)}%)` : ''}${canSign(st, s) && lacks(st, s) >= 1 ? `<br><b class="bad">Zabraknie Ci około ${Math.ceil(lacks(st, s))} jajek dziennie</b>` : ''}</p>${canSign(st, s) ? `<button data-sign="${s.id}">Podpisz umowę</button>` : need ? `<button class="need" data-go="${need.go}">Najpierw<small>${need.t}</small></button>` : ''}</div>`;
  }).join('') + (st.stats.eco ? `<div class="deal"><b>Gdy brakuje zwykłych jajek</b><p>${st.mixEco ? 'Zwykli kupcy dostają też eko, ale po zwykłej cenie. Pan Rysiek pilnuje, żeby nie zabrakło dla kupców eko.' : 'Zwykli kupcy dostają eko dopiero w ostatnim dniu umowy, żeby nie przepadła. Do tego czasu eko czeka na droższych kupców.'}</p><button data-mix="1" aria-pressed="${st.mixEco}">${st.mixEco ? 'Dopełniam eko' : 'Oszczędzam eko'}</button></div>` : '') + `<div class="deal"><b>Targ</b><p>Dziś ${zl(Math.round(MARKET.price * mult(st) * st.rate * 100) / 100)} za sztukę. ${st.stats.eco ? `Eko po ${zl(Math.round(MARKET.price * mult(st) * st.rate * ECO.market * 100) / 100)}. ` : ''}Im więcej naraz, tym taniej.${st.grader ? ' Klasa S jest tańsza o 15%, L droższa o 10%, a XL o 25%.' : ''}</p><button id="mk" data-market="1" aria-pressed="${market}" ${st.ride && !st.trip ? '' : 'disabled'}>${market ? 'Reszta na targ' : 'Zabierz resztę'}</button></div>`;
  const total = l.n + l.market, pay = [...take].reduce((a, id) => a + l.q[id] * dealPrice(st, shop(id)), 0) + q.pay;
  $('go').disabled = !st.ride || !!st.trip || !total; $('go').textContent = !st.ride ? 'Najpierw kup rower' : st.trip?.pal ? 'Trwa załadunek' : st.trip ? 'Jesteś w drodze' : total ? `W drogę: ${eggs(total)} za ${zl(pay)}` : stock(st) ? 'Wybierz, dokąd jedziesz' : 'Nie masz jajek';
  $('rideInfo').textContent = ride ? `${ride.name}: zabiera do ${ride.cap} jajek. W zapasie masz ${stock(st)} z ${CRATES[st.crates].cap}${st.ecoB ? `, w tym ${st.ecoB} eko` : ''}.` : 'Do miasteczka trzeba czymś dojechać. Na początek wystarczy rower z przyczepką na 40 jajek.';
  $('buyRide').hidden = !nr; if (nr) { $('buyRide').innerHTML = `${nr.name}<br>${nr.cap} jajek: ${zl(nr.price)}`; $('buyRide').disabled = !!st.trip || st.money < nr.price; }
  $('stampInfo').innerHTML = codeEgg() + (st.printer ? '<p>Drukarka nabija kod na każde jajko, więc jedziesz od razu.</p>' : `<p>Do miasteczka jadą tylko jajka z kodem. ${rawEggs(st) ? `Bez kodu masz ${eggs(rawEggs(st))}: ostemplujesz je ręcznie przed wyjazdem.` : 'Wszystkie w zapasie mają już kod.'} Sąsiedzi kupują bez kodu.</p>`);
  $('go').hidden = !st.ride; $('barter').hidden = !!st.ride; $('barter').disabled = st.basket < BARTER; $('barter').textContent = `Zamień ${BARTER} jajek na rower`;
  $('buyCrates').hidden = !ncr; if (ncr) { $('buyCrates').innerHTML = `${ncr.name}<br>${ncr.cap} jajek: ${zl(ncr.price)}`; $('buyCrates').disabled = st.money < ncr.price; }
}
$('townBtn').onclick = $('townLine').onclick = openTown;
let quitting = null;
$('deals').onclick = e => { const go = e.target.closest('[data-go]')?.dataset.go; if (go) return goNeed(go); const d = e.target.dataset; if (d.quit) { if (quitting === d.quit) { quitDeal(st, d.quit); take.delete(d.quit); quitting = null; say(`Umowa zakończona: ${shop(d.quit).name}. Możesz ją podpisać znowu.`); save(); ui(); } else quitting = d.quit; } else quitting = null; if (d.take) take.has(d.take) ? take.delete(d.take) : take.add(d.take); else if (d.market) market = !market; else if (d.mix) { st.mixEco = !st.mixEco; save(); } else if (d.sign) { if (sign(st, d.sign)) { say(`Umowa podpisana: ${shop(d.sign).name}.`); if (!shop(d.sign).pickup && load(st, [...take, d.sign], false).ok) take.add(d.sign); save(); ui(); } } else if (!d.quit) return; town(); };
$('go').onclick = () => { if (depart(st, [...take], market)) { $('town').close(); if (st.ride < 2) Sound.play('bike'); say(st.trip.raw ? `Najpierw kody: stemplujesz ${eggs(st.trip.raw)}.` : st.trip.pal ? `Wózek ładuje ciężarówkę: ${eggs(st.trip.eggs)}.` : `Jedziesz do miasteczka: ${eggs(st.trip.eggs)}.`); save(); ui(); } };
$('buyRide').onclick = () => { if (buyRide(st)) { say(`${RIDES[st.ride].name} czeka przy furtce.`); save(); ui(); town(); } }; $('barter').onclick = () => { if (barterRide(st)) { say('Sąsiad wziął jajka, a Ty masz rower!'); save(); ui(); town(); } }; $('buyCrates').onclick = () => { if (buyCrates(st)) { say(`Zmieścisz teraz ${CRATES[st.crates].cap} jajek.`); save(); ui(); town(); } };
// Okienko rozbudowy
let tab = 'line';
function build() {
  const row = (t, d, b) => `<div class="deal"><b>${t}</b><p>${d}</p>${b}</div>`, btn = (k, t, ok) => `<button data-b="${k}" ${ok ? '' : 'disabled'}>${t}</button>`, have = '<span class="have">Masz</span>', H = hallHens(st), L = st.halls.length;
  document.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === tab; b.setAttribute('aria-pressed', on); $('tab-' + b.dataset.tab).hidden = !on; });
  // przycisk zakupu: cena, ile brakuje pieniędzy albo co trzeba kupić wcześniej
  const buyB = (k, price, id = k) => { const m = missing(st, k), d = price - st.money; return m ? `<button class="need" data-go="${m.go}">Najpierw<small>${m.t}</small></button>` : `<button data-b="${id}" ${d > 0 ? 'disabled' : ''}>${zl(price)}${d > 0 ? `<small>brakuje ${zl(Math.ceil(d))}</small>` : ''}</button>`; };
  const item = (k, t, d, b) => `<div class="deal" data-row="${k}"><b>${t}</b><p>${d}</p>${b}</div>`, step = (n, k, t, d, b, on) => item(k, `<i class="step${on ? ' ok' : ''}">${n}</i>${t}`, d, b);
  $('lineList').innerHTML = `<h3>Droga jajka: kupuj po kolei</h3>` +
    step(1, 'belt', 'Gniazda z taśmą', 'Podłoga gniazd ma spadek, więc jajko samo zjeżdża na taśmę i jedzie do skrzynek.' + (st.belt ? '' : ' Hala główna ma taśmę w cenie.'), st.belt ? have : buyB('belt', BELT.price), st.belt) +
    step(2, 'printer', 'Drukarka kodów', 'Nabija kod na każde jajko, więc nie stemplujesz ręcznie przed wyjazdem. Bez niej duże sklepy nie podpiszą umowy.', st.printer ? have : buyB('printer', PRINTER.price), st.printer) +
    step(3, 'packer', 'Stół pakujący', `Prześwietla jajka i zamyka je po 10 w kartoniki. Miasteczko płaci o ${Math.round(PACKER.bonus * 100)}% więcej.`, st.packer ? have : buyB('packer', PACKER.price), st.packer) +
    step(4, 'grader', 'Sortownica', st.grader ? 'Prześwietla, waży i pakuje jajka osobno według klas. Pan Rysiek sam dobiera klasy do zamówień.' : 'Staje w miejscu stołu, a jego premia zostaje. Waży jajka i dzieli na S, M, L i XL. Duże są droższe na targu, a Hotel Pod Dębem dobrze za nie płaci.', st.grader ? have : buyB('grader', GRADER.price), st.grader) + (st.grader ? sizeCard() : '') +
    `<h3>Ułatwienia: w dowolnej kolejności</h3>` + item('robot', 'Robot zbieracz', 'Jeździ po trawie, omija kury i zbiera zgubione jajka. Nocą się ładuje.', st.robot ? have : buyB('robot', ROBOT.price)) +
    item('auto', 'Automatyczne karmidło', isMain(st) ? 'Hala główna karmi kury sama, więc nie musisz go kupować.' : 'Samo dosypuje paszę z worka.' + (st.autoFeed ? '' : ' Hala główna ma karmienie w cenie.'), st.autoFeed || isMain(st) ? have : buyB('auto', AUTOFEED.price)) +
    item('clima', 'Sterownik klimatu', (st.clima ? `Sam włącza lampy i wentylatory we wszystkich halach i w kurniku. Kury mają zawsze co najmniej ${CLIMATE.lamps} godzin światła.` : 'Zimą doświetla kury lampami, a latem chłodzi je wentylatorami. Jeden na całą farmę, także na hale, które dopiero postawisz.') + `<br>${climaTxt()}`, st.clima ? have : buyB('clima', CLIMATE.price)) +
    `<div class="deal codes"><b>Twój kod na jajku</b>${codeEgg()}<p>${{ 0: '', 1: '<b>1</b> to wolny wybieg: kury mają po 4 m² i więcej.', 2: '<b>2</b> to chów ściółkowy, bo kury mają mniej niż 4 m² wybiegu. Dokup łąkę, a będzie 1.' }[codeOf(st)[0]]} ${st.stats.eco ? 'Jajka eko mają na początku <b>0</b>. ' : ''}<b>PL</b> to Polska, a dalej jest numer Twojej farmy.</p></div>`;
  $('hallList').innerHTML = (bigFarm(st) ? item('mine', `Stoi hal: ${hallCount(st)} z ${hallMax(st) + isMain(st)}`, 'Kury, ziarno, obchód i wyposażenie są w okienku Stado.', '<button data-b="flock">Otwórz Stado</button>') : '') + (isMain(st) ? '' : item('main', L ? 'Przebuduj kurnik na halę' : 'Pierwsza hala', `Kurnik znika, a na jego miejscu staje hala na ${COOPS[3].cap} zwierząt. Całe stado przechodzi do niej razem z Gustawem. Taśma, karmienie i łąka ${YARDS[3].area} m² są w cenie, więc jeśli na nią zbierasz, nie kupuj już większego kurnika ani łąki.`, buyB('main', mainPrice(st)))) +
    (!hallCount(st) ? '' : L < hallMax(st) || !st.sorter ? item('hall', 'Kolejna hala', `Miejsce na ${HALL.cap} kur, taśma i silos w cenie. Kury kupujesz hurtem, od ${zl(HALL.hen.w)}.`, buyB('hall', hallPrice(st))) : '') + (L ? item('link', 'Wspólna taśma', `${isMain(st) ? 'Łączy wszystkie hale, także główną, z sortownią. Maszyny z podwórka przenoszą się do środka, a Pan Rysiek ładuje jajka przy jej drzwiach.' : 'Zabiera jajka ze wszystkich hal i wiezie nad drogą prosto do sortowni.'} Mniej się tłucze, więc hale dają o ${Math.round(LINK.more * 100)}% więcej.`, st.link ? have : buyB('link', LINK.price)) : '') + (coldOn(st) ? row('Chłodnia', `W środku jest ${eggs(stock(st))}, a zmieści się ${CRATES[st.crates].cap}. Wózek wozi tu palety z sortowni i stąd ładuje ciężarówkę. Prąd kosztuje ${zl(COLD.power)} dziennie.`, '<button data-b="coldin">Zajrzyj do środka</button>') : '') + (bigFarm(st) ? row('Stała dostawa paszy', `Gdy pasza się kończy, sama zamawia ${BULK.kg} kg za ${zl(BULK.price)}.`, `<button data-b="buy" aria-pressed="${st.autoBuy}">${st.autoBuy ? 'Włączona' : 'Włącz'}</button>`) : '');
  $('sorter').innerHTML = item('sorter', 'Sortownia', st.sorter ? `Miasteczko płaci Ci teraz o ${Math.round((mult(st) - 1) * 100)}% więcej niż na początku.` : `Pakuje jajka w kartony z Twoim logo. Miasteczko płaci o ${SORTER.bonus * 100}% więcej, a dalszych hal może być sześć. Dopiero z nią nazwiesz markę i kupisz reklamy, wspólną taśmę oraz kolejne hale.`, st.sorter ? st.link && isMain(st) ? '<button data-b="inside">Zajrzyj do środka</button>' : have : buyB('sorter', SORTER.price));
  $('brandBox').hidden = !st.sorter; $('swatches').innerHTML = BRAND_COLORS.map((c, i) => `<button data-col="${i}" aria-pressed="${st.brand.color === i}" aria-label="Kolor ${i + 1}" style="background:#${c.toString(16).padStart(6, '0')}"></button>`).join('');
  $('fameTxt').textContent = st.brand.name ? `Rozpoznawalność: ${Math.floor(st.fame)}%. Im wyższa, tym lepsze ceny i więksi klienci. Powoli spada, więc przypominaj o sobie.` : 'Najpierw nazwij markę, potem możesz ją reklamować.'; $('fameBar').style.width = st.fame + '%';
  $('ads').innerHTML = ADS.map((a, i) => row(a.name, `+${a.gain}% rozpoznawalności`, st.fame >= 100 ? have : buyB('ad', a.price, 'ad' + i))).join('');
  $('crew').innerHTML = STAFF.filter(w => !w.halls || L || st.staff.includes(w.id)).map(w => { const on = st.staff.includes(w.id); return item(w.id, w.name, `${w.job}. ${zl(wageOf(st, w))} dziennie${on && !st.paid.includes(w.id) ? '<br><b class="bad">Dziś nie pracuje, brakło na wypłatę</b>' : ''}`, !on && missing(st, w.id) ? buyB(w.id, 0) : `<button data-b="${on ? 'fire' : 'hire'}-${w.id}">${on ? 'Zwolnij' : 'Zatrudnij'}</button>`); }).join('');
  $('wages').textContent = st.staff.length ? `Pensje rosną razem z farmą. Wypłaty co rano: ${zl(st.staff.reduce((a, id) => a + wageOf(st, STAFF.find(w => w.id === id)), 0))}.` : 'Pracownicy robią za Ciebie codzienne rzeczy, a Ty zajmujesz się rozwojem. Wypłata schodzi co rano.';
  $('loanInfo').textContent = st.debt ? `Do spłaty: ${zl(Math.round(st.debt))}. Rata ${zl(st.instal)} schodzi co rano. Gdy zabraknie pieniędzy, dług trochę urośnie, ale farmy nikt nie zabierze.` : st.stats.deliveries < LOAN.need ? `Bank rozmawia z tymi, którzy mają co najmniej ${LOAN.need} dostaw. Masz ${st.stats.deliveries}.` : `Oddajesz ${Math.round(LOAN.cost * 100)}% więcej w ${LOAN.days} dziennych ratach.`;
  $('loans').innerHTML = st.debt ? btn('pay', st.money >= st.debt ? 'Spłać całość' : `Wpłać ${zl(Math.floor(st.money / 2))}`, st.money >= 2) : LOANS.filter(s => s < 9999 || st.sorter).map(s => btn('loan' + s, `${zl(s)}<small>rata ${zl(Math.ceil(Math.round(s * (1 + LOAN.cost)) / LOAN.days))}</small>`, canLoan(st))).join('');
}
// Wyposażenie i obchód, wspólne dla wszystkich hal
const eqOpen = new Set();
function hallExtras(i, B) {
  const eq = eqOf(st, i), n = EQUIP.filter(e => eq[e.id]).length, seen = visited(st, i), open = eqOpen.has(i);
  return (eq.perch && eq.manure ? B('peek' + i, `Zajrzyj za halę<small>przyczepa pełna w ${Math.floor((eq.dung || 0) / DUNG.cap * 100)}%</small>`, true, 'wide') : '') + B('tour' + i, farm.tour?.i === i ? 'Wyjdź z hali' : `Obchód: wejdź do środka<small>${seen ? 'Dziś już byłeś, ale możesz zajrzeć' : `ziarno i humor +${HALL_MOOD.visit}% ekstra`}</small>`, st.dark === undefined && (i < 0 || st.halls[i].n), 'wide go') +
    `<button class="wide" data-b="eqo${i}" aria-expanded="${open}">Wyposażenie: ${n} z ${EQUIP.length}</button>` + (open ? EQUIP.map(e => B(`eq-${i}-${e.id}`.replace('eq--1', 'eq-M'), `${e.name}<small>${eq[e.id] ? e.id === 'manure' ? `Masz. Przyczepa pełna w ${Math.floor((eq.dung || 0) / DUNG.cap * 100)}%` : 'Masz' : e.need && !eq[e.need] ? 'Najpierw kup grzędy' : `${zl(e.price)}${st.money < e.price ? ` (brakuje ${zl(Math.ceil(e.price - st.money))})` : ''}, humor +${e.mood}%${e.id === 'manure' ? `, rolnik płaci ${zl(DUNG.pay)} za przyczepę` : ''}`}</small>`, !eq[e.id] && (!e.need || eq[e.need]) && st.money >= e.price, eq[e.id] ? 'got' : '')).join('') : '');
}
const cardB = (k, t, ok, c = '') => `<button class="${c}" data-b="${k}" ${ok ? '' : 'disabled'}>${t}</button>`;
const plainDay = h => hallPerDay(st, { ...h, eco: false, n: hallSize(h), k: { n: hallSize(h) } });
const ecoNote = () => { const b = balance(st); return `Kupcy eko biorą razem ${Math.round(b.ae)} jajek dziennie, a Ty masz już ${Math.round(b.e)}`; };
// Jedna hala: jakie kury, humor, ziarno i dokupowanie
function hallCard(h, i) {
  const own = hallBreeds(h).filter(b => h.k[b]).map(b => `${BREEDS[b].many} ${h.k[b]}`).join(', '), free = hallCap(h) - h.n, [a, b] = hallBreeds(h), sw = swapMax(h), q = Math.min(20, free);
  const B = cardB;
  return '<div class="hall">' + (h.n ? `<p>Rasy: ${own}</p><p>Zjadają ${kg(h.n * HALL.eat)} paszy dziennie</p>${h.eco ? `<p>Wybieg: ${hallRun(h)} m²</p>` : ''}` : '<p>Stoi pusta. Wybierz, jakie kury mają tu mieszkać.</p>') + '<div class="two">' +
    (h.n ? B('grain' + i, h.fed === st.day ? 'Ziarno już dziś było' : st.dark !== undefined ? 'Kury już śpią' : `Sypnij ziarno<small>${kg(grainKg(h))} paszy, humor +${HALL_MOOD.grain}%</small>`, canGrain(st, h), 'wide') + hallExtras(i, B) : '') +
    (free ? `<p class="wide tip">${st.money >= q * HALL.hen[b] ? `Polecamy ${BREEDS[b].many}: niosą o ${Math.round((BREEDS[b].lay / BREEDS[a].lay - 1) * 100)}% więcej, a jedzą tyle samo. Zwracają się po ${henBack(st, b, HALL.hen[b], h)} dniach.` : `Na ${BREEDS[b].many} brakuje pieniędzy. Zacznij od tańszych, potem je wymienisz.`}</p>` : '') +
    (free ? [a, b].flatMap(x => [q, free].filter((n, z) => !z || n > q).map(n => B(`hen${i}-${n}-${x}`, `${BREEDS[x].many} +${n}<small>${zl(n * HALL.hen[x])}, ${eggs(Math.round(n * henLays(st, x, h)))} dziennie</small>`, st.money >= n * HALL.hen[x]))).join('') : '') +
    (sw ? B('swap' + i, `Wymień ${sw} na ${BREEDS[b].many}<small>${zl(swapCost(h, sw))}, niosą o ${Math.round((BREEDS[b].lay / BREEDS[a].lay - 1) * 100)}% więcej</small>`, st.money >= swapCost(h, sw), 'wide') : '') +
    (h.eq?.av ? '' : B('av' + i, `Woliera, drugie piętro: ${zl(AVIARY.price)}<small>${h.eq?.[AVIARY.need] ? `${hallSize({ eq: { av: 1 } }, h.eco)} kur zamiast ${hallCap(h)}${h.eco ? `, łąka rośnie do ${hallRun({ eq: { av: 1 } })} m²` : ''}. Kury dokupisz osobno` : 'Najpierw kup grzędy w Wyposażeniu'}</small>`, !!h.eq?.[AVIARY.need] && st.money >= AVIARY.price, 'wide')) +
    (h.eco ? B('plain' + i, `Przestaw halę ${hallNo(i)} na zwykłą: ${zl(backPrice(h))}<small>${hallSize(h)} niosek zamiast ${h.n} kur eko, nioski w cenie. Około ${Math.round(plainDay(h))} jajek dziennie zamiast ${Math.round(hallPerDay(st, h))}</small>`, st.money >= backPrice(h), 'wide') :
      B('eco' + i, `Przestaw halę ${hallNo(i)} na eko: ${zl(ECO.hallPrice)}<small>${hallSize(h, true)} kur zamiast ${hallCap(h)}, łąka w cenie. ${ecoNote()}</small>`, st.money >= ECO.hallPrice, 'wide')) + '</div></div>';
}
const openBuild = () => { $('brandName').value = st.brand.name; build(); if (!$('build').open) $('build').showModal(); }, wide = () => !st.halls.length ? { zoom: farm.h > farm.w ? 3 : 2.3, x: 9, z: -1.5, el: .62, az: .25 } : st.halls.length > 3 ? { zoom: farm.h > farm.w ? 4.3 : 4, x: -4.5, z: -15, el: .8, az: .2 } : ({ zoom: farm.h > farm.w ? 2.15 + st.halls.length * .35 : 2.5 + st.halls.length * .5, x: 2.2, z: -3.5 - st.halls.length * 3.6, el: .72, az: .3 });
$('buildBtn').onclick = openBuild;
// Czas płynie także przy otwartym okienku, więc ceny i braki odświeżają się same (nie w chwili dotknięcia)
let pressed = 0, shownKey = ''; for (const n of ['pointerdown', 'pointerup']) addEventListener(n, () => pressed = performance.now() + (n === 'pointerdown' ? 3000 : 400), true);
setInterval(() => { const d = ['build', 'town', 'stado', 'feed'].map($).find(d => d.open); if (!d || performance.now() < pressed || document.querySelector('.glow')) return; const k = [d.id, Math.floor(st.money), st.basket, st.ecoB, farmHens(st), Math.round(flockMood(st))].join(); if (k === shownKey) return; const first = !shownKey.startsWith(d.id); shownKey = k; if (first) return; const y = d.scrollTop, f = document.activeElement?.dataset || {}, q = ['b', 'go', 'sign', 'take', 'open', 'hen'].find(x => f[x]); ({ build, town, stado: panels, feed: feedUi })[d.id](); d.scrollTop = y; if (q) d.querySelector(`[data-${q}="${f[q]}"]`)?.focus({ preventScroll: true }); }, 1000);
// Dotknięcie „Najpierw…” przenosi do brakującej rzeczy i ją podświetla
const glow = t => { t.classList.add('glow'); setTimeout(() => t.classList.remove('glow'), 2700); };
function goNeed(go) {
  const [a, b] = go.split(':'), show = t => { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); glow(t); };
  if (a === 'town') { $('build').close(); if (!$('town').open) openTown(); return show($(b)); }
  if (a === 'hatch') { $('build').close(); panels(); $('hatch').showModal(); return show($('buyInc')); }
  if ($('town').open) $('town').close();
  tab = a; if (!$('build').open) openBuild(); else build(); const t = b === 'name' ? $('brandForm') : document.querySelector(`#build [data-row="${b}"]`) || $(b); if (t) show(t);
}
const redo = () => { build(); if ($('stado').open) panels(); };
$('build').onclick = $('stado').onclick = e => {
  const o = e.target.closest('[data-open]')?.dataset.open; if (o !== undefined) { const i = +o, was = openAt.has(i); openAt.clear(); if (!was) openAt.add(i); panels(); const d = $('stado'), c = d.querySelector(`[data-open="${o}"]`); c.focus({ preventScroll: true }); if (!was) d.scrollTop += c.getBoundingClientRect().top - d.getBoundingClientRect().top - 14; return; }
  if (e.target.dataset.col) { st.brand.color = +e.target.dataset.col; save(); build(); return; }
  if (e.target.dataset.tab) { tab = e.target.dataset.tab; build(); return; }
  const go = e.target.closest('[data-go]')?.dataset.go; if (go) return goNeed(go);
  const k = e.target.closest('[data-b]')?.dataset.b; if (!k) return; let t;
  if (k === 'belt') t = buyBelt(st) && 'Taśma działa. Popatrz, jak jadą jajka!'; if (k === 'printer') t = buyPrinter(st) && 'Drukarka działa. Podejdź bliżej, a zobaczysz kod na jajkach.'; if (k === 'robot') t = buyRobot(st) && 'Robot wyjeżdża na trawę!'; if (k === 'packer') t = buyPacker(st) && 'Stół stoi za płotem. Jajka jadą teraz w kartonikach.'; if (k === 'clima') t = buyClimate(st) && 'Sterownik działa. Wentylatory ruszyły, a lampy pilnują długości dnia.'; if (k === 'grader' && buyGrader(st)) { $('build').close(); farm.fly({ zoom: farm.h > farm.w ? 1.5 : 1, x: 5.3, z: 3.6, el: .5, az: 0 }); t = 'Sortownica działa! Pierwsze jajka już świecą w prześwietlarce.'; } if (k === 'link' && buyLink(st)) { $('build').close(); farm.fly({ zoom: farm.h > farm.w ? 2.6 : 1.9, x: -5, z: -9, el: .6, az: -.5 }); t = 'Wspólna taśma ruszyła. Popatrz, jak jajka jadą nad drogą!'; } if (k === 'auto') t = buyAutoFeed(st) && 'Karmidło napełnia się samo.'; if (k === 'buy') { st.autoBuy = !st.autoBuy; t = st.autoBuy ? 'Pasza będzie zamawiana sama.' : 'Paszę kupujesz znowu ręcznie.'; }
  if (k === 'sorter' && buySorter(st)) { $('build').close(); farm.fly({ zoom: 1.7, x: -8.5, z: 0, el: .5, az: -.3 }); t = 'Sortownia stoi! Teraz nazwij swoją markę.'; tab = 'brand'; }
  if (k.startsWith('ad') && advertise(st, ADS[+k.slice(2)])) t = `Reklama działa: znają Cię w ${Math.floor(st.fame)}%.`;
  if (k === 'coldin') { $('build').close(); lookCold(); return; }
  if (k === 'inside') { $('build').close(); farm.peekSorter(true); farm.fly({ zoom: farm.h > farm.w ? .95 : .72, x: -11.9, z: -.9, el: .8, az: -.16 }); return; }
  if (k.startsWith('peek')) return goPeek(+k.slice(4));
  if (k.startsWith('tour')) { const i = +k.slice(4); if (farm.tour?.i === i) { endTour(); $('build').close(); } else goTour(i); return; }
  if (k.startsWith('eqo')) { const i = +k.slice(3); if (!eqOpen.delete(i)) eqOpen.add(i); redo(); return; }
  if (k.startsWith('eq-')) { const [, i, id] = k.split('-'), n = i === 'M' ? -1 : +i; if (buyEquip(st, n, id)) t = id === 'manure' ? 'Taśma ruszyła. Zajrzyj za halę, tam zapełnia się przyczepa!' : `${EQUIP.find(e => e.id === id).name}: kury już to wypróbowały!`; }
  if (k === 'flock') { $('build').close(); openStado(); return; }
  if (k === 'main' && buyMain(st)) { $('build').close(); farm.bedAll = true; farm.rolling = []; farm.grains = []; farm.fly({ zoom: farm.h > farm.w ? 2.2 : 1.7, x: 6, z: -.5, el: .5, az: .22 }); Sound.play('build'); t = 'Hala stoi, a całe stado już się wprowadziło!'; }
  if (k === 'hall' && buyHall(st)) { $('build').close(); openAt.clear(); openAt.add(st.halls.length - 1); farm.fly(wide()); t = 'Hala stoi! Teraz kup do niej kury.'; }
  if (k.startsWith('eco') && ecoHall(st, +k.slice(3))) t = `Hala ${hallNo(+k.slice(3))} dostała łąkę i znosi teraz jajka eko.`;
  if (k.startsWith('hire-')) { const w = STAFF.find(w => w.id === k.slice(5)); if (hire(st, w.id)) t = `${w.name} zaczyna pracę.`; } if (k.startsWith('fire-')) { fire(st, k.slice(5)); t = 'Pracownik odchodzi.'; }
  if (k.startsWith('hen')) { const [i, n, b] = k.slice(3).split('-'), g = fillHall(st, +i, +n, b); t = g && `Do hali ${hallNo(+i)} trafiło ${g} kur.`; }
  if (k.startsWith('grain')) { let g = 0; st.halls.forEach((h, i) => { if ((k === 'grains' || k === 'grain' + i) && grainHall(st, i)) { g++; (farm.fed ??= {})[i] = 9; } }); t = g && (g > 1 ? 'Ziarno wysypane we wszystkich halach. Kury się cieszą!' : 'Ziarno wysypane. Cała hala się cieszy!'); }
  if (k.startsWith('plain') && plainHall(st, +k.slice(5))) t = `Hala ${hallNo(+k.slice(5))} ma teraz same nioski i znosi zwykłe jajka.`;
  if (k.startsWith('av') && buyAviary(st, +k.slice(2))) t = `Woliera stoi! W hali ${hallNo(+k.slice(2))} zmieści się teraz ${hallCap(st.halls[+k.slice(2)])} kur.`;
  if (k.startsWith('swap') && swapHens(st, +k.slice(4))) t = 'Nowe kury już się wprowadziły.';
  if (k.startsWith('loan')) t = takeLoan(st, +k.slice(4)) && 'Pieniądze są na koncie. Pierwsza rata jutro rano.'; if (k === 'pay') { payLoan(st, st.money >= st.debt ? st.debt : Math.floor(st.money / 2)); t = st.debt ? `Zostało do spłaty ${zl(Math.round(st.debt))}.` : 'Kredyt spłacony!'; }
  if (t) { Sound.play(['belt', 'printer', 'robot', 'packer', 'grader', 'clima', 'link', 'hall', 'sorter', 'auto'].includes(k) ? 'build' : 'coin'); say(t); save(); ui(); redo(); }
};
$('brandForm').onsubmit = e => { e.preventDefault(); const n = $('brandName').value.trim().slice(0, 18); if (!n) return; st.brand.name = n; $('brandName').blur(); say(`Od dziś sprzedajesz pod marką „${n}”.`); Sound.play('win'); save(); ui(); build(); };
for (const [id, s] of [['stepF', 1], ['stepB', -1]]) { const b = $(id), go = v => { if (farm.tour) farm.tour.go = v; }; b.onpointerdown = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} go(s); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => go(0)); b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') farm.walk1(s * .5); }; }
for (const [n, d] of [['keydown', 1], ['keyup', 0]]) addEventListener(n, e => { const t = farm?.tour, k = e.key; if (!t || document.querySelector('dialog[open]')) return; if (k === 'ArrowUp' || k === 'w') t.go = d; else if (k === 'ArrowDown' || k === 's') t.go = -d; else if (d && (k === 'ArrowLeft' || k === 'a')) farm.look1(30, 0); else if (d && (k === 'ArrowRight' || k === 'd')) farm.look1(-30, 0); });
$('tourX').onclick = endTour; $('see').onclick = () => farm.visit && goPeek(farm.visit.i); $('tourB').onclick = () => { const i = farm.tour.i; eqOpen.add(i); endTour(); openHall(i); };
$('look').onclick = () => farm.fly(farm.view.zoom > 1.75 ? { zoom: 1 + Math.min(2, st.yard) * .3, x: Math.min(2, st.yard) * 1.6, z: .55, el: .64, az: .32 } : wide());
const deal = (id, f) => { $(id).onclick = () => { const t = f(); if (t) { say(t); save(); ui(); panels(); } }; };
$('incBtn').onclick = () => { panels(); $('hatch').showModal(); }; $('flockBtn').onclick = () => { openAt.clear(); openStado(); };
$('nextHall').onclick = $('hatchHall').onclick = () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); goNeed('halls:hall'); };
const moved = () => st.moved ? ` Kury, które zrobiły miejsce i przeszły do hal: ${st.moved}.` : '';
deal('put1', () => putEggs(st, 1) && 'Jajko w inkubatorze. Pisklę za ' + days(HATCH.days) + '.' + moved()); deal('putEco', () => { const n = putEggs(st, 99, true); return n && `W inkubatorze: ${eggs(n)} eko.` + moved(); }); deal('putAll', () => { const n = putEggs(st, 99); return n && `W inkubatorze: ${eggs(n)}. Pisklęta za ${days(HATCH.days)}.` + moved(); });
$('first').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.incFirst = b.dataset.v === '1'; save(); ui(); panels(); }; deal('buyInc', () => buyInc(st) && (st.inc.some(e => e.sure) ? 'Pani Helena dorzuciła dwa jajka, które zaraz się wyklują!' : 'Inkubator stoi przy płocie. Włóż do niego jajka.')); $('buyYard').onclick = () => { if (buyYard(st)) { $('stado').close(); farm.fly({ zoom: 1 + st.yard * .32, x: st.yard * 3, z: .3, el: .62, az: .2 }); Sound.play('build'); say(`Wybieg ma teraz ${YARDS[st.yard].area} m².`); save(); ui(); } }; deal('buyCoop', () => buyCoop(st) && `Kurnik powiększony: ${capOf(st)} miejsc.`);
deal('sellCock', () => { const p = sellCock(st); return p && `Kogut sprzedany za ${zl(p)}.`; });
$('breeds').onclick = e => { const k = e.target.dataset.hen; let h; for (let i = 0; k && i < +e.target.dataset.n; i++) h = buyHen(st, k) || h; if (h) { say(`Nowa kura: ${h.name}, ${BREEDS[k].name.toLowerCase()}.`); save(); ui(); panels(); } };
document.querySelectorAll('.shut').forEach(b => b.onclick = () => b.closest('dialog').close());
$('feedBuy').onclick = () => { if (buyBulk(st)) { Sound.play('coin'); say(`Kupione hurtem: ${BULK.kg} kg paszy.`); save(); ui(); feedUi(); } }; $('feedAuto').onclick = () => { st.autoBuy = !st.autoBuy; save(); ui(); feedUi(); };
$('buyFeed').onclick = () => { if (bigFarm(st)) openFeed(); else if (buyFeed(st)) { say(`Kupione: ${FEED.bag} kg paszy.`); save(); ui(); } };
// Menu główne i ustawienia
const mark = (id, opts, cur) => { $(id).innerHTML = opts.map(([v, n]) => `<button data-v="${v}" aria-pressed="${v === cur}">${n}</button>`).join(''); };
let gfx = 'high'; try { gfx = localStorage.getItem('kurze-grafika') || 'high'; } catch {}
const mins = s => { const m = Math.round(s / 60); return m + (m % 10 > 1 && m % 10 < 5 && (m < 12 || m > 14) ? ' minuty' : ' minut'); };
const settings = () => { mark('snd', [[1, 'Włączony'], [0, 'Wyłączony']], +Sound.on); $('vols').hidden = !Sound.on; $('volFx').value = Sound.vol.fx * 100; $('volAmb').value = Sound.vol.amb * 100; mark('len', DAY_CHOICES, st.dayLen || 0); $('lenT').textContent = `Teraz dzień trwa ${mins(daySec(st))}, a potem jest krótka noc. „Sama” wydłuża dzień razem z farmą: ${mins(DAY.small)}, od pierwszej hali ${mins(DAY.hall)}, od sortowni ${mins(DAY.plant)}. W goglach dzień trwa zawsze ${mins(DAY.vr)}.`; clockPick(); mark('lang', LANGS, lang); mark('gfx', [['high', 'Ładna'], ['low', 'Oszczędna']], gfx); };
const CLOCKS = [[1, 'Na żywo'], [0, 'Szybki']], clockNote = () => st.live ? `Miesiąc na farmie trwa prawdziwą dobę, więc dzień to około ${Math.round(daySec(st) / 60)} minut. Farma żyje też wtedy, gdy gra jest zamknięta.` : 'Dzień trwa minuty, możesz go zatrzymać i przyspieszyć. Gdy zamkniesz grę albo otworzysz okienko, czas stoi.';
function clockPick() { for (const id of ['clock1', 'clock2']) { mark(id, CLOCKS, +st.live); $(id + 'T').textContent = clockNote(); } $('lenBox').hidden = st.live; document.body.classList.toggle('live', st.live); if (st.live) setSpeed(1); }
$('clock1').onclick = $('clock2').onclick = e => { const v = e.target.dataset.v; if (!v) return; st.live = v === '1'; st.seen = Date.now(); clockPick(); save(); ui(); };
// Powrót po przerwie
let back = null;
const span = s => { const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return h ? h + ' godz.' + (m ? ' ' + m + ' min' : '') : Math.max(1, m) + ' min'; };
function showBack() {
  if (home || document.querySelector('dialog[open]')) return; if (st.news) { st.news = false; back = null; $('backT').textContent = 'Farma na żywo'; $('backI').textContent = `Od teraz miesiąc na farmie trwa prawdziwą dobę i farma żyje także bez Ciebie. Masz ${dateTxt(st)}. Tempo zmienisz w Ustawieniach.`; $('backS').innerHTML = ''; $('backW').textContent = ''; return $('back').showModal(); }
  if (!back) return; const r = back; back = null; $('backT').textContent = 'Witaj z powrotem!'; $('backI').textContent = `Nie było Cię ${span(r.sec)}. Na farmie jest ${dateTxt(st)}.`;
  $('backS').innerHTML = [['Zniesione jajka', r.laid], ['Wyklute pisklęta', r.hatched], ['Dorosłe', r.grown], ['Zarobek', zl(Math.round(r.money))]].map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join('');
  $('backW').textContent = r.hungry ? 'Skończyła się pasza! Kury czekają na Ciebie i na razie się nie niosą.' : nestAll(st) >= AWAY.nest ? 'Gniazda są pełne. Zbierz jajka, żeby kury mogły dalej się nieść.' : ''; $('back').showModal();
}
$('sleep').onclick = () => { if (st.dark !== undefined) st.dark = 1; };
function catchUp(sec) { const r = whileAway(st, sec, h => farm.spot(h)); farm.grains = []; farm.bedAll = true; if (sec >= 300 || back) { if (back) for (const k of ['sec', 'laid', 'hatched', 'grown', 'money', 'day', 'sold']) r[k] += back[k]; back = r; } save(); }
$('snd').onclick = e => { const v = e.target.dataset.v; if (v && +v !== +Sound.on) Sound.toggle(); settings(); };
$('volFx').oninput = e => Sound.setVol('fx', e.target.value / 100); $('volAmb').oninput = e => Sound.setVol('amb', e.target.value / 100); $('volFx').onchange = () => Sound.play('cluck');
addEventListener('click', e => { if (e.target.closest?.('button') && !e.target.closest('#snd')) Sound.play('tap'); }, true);
$('len').onclick = e => { const v = e.target.dataset.v; if (v !== undefined) { if (+v) st.dayLen = +v; else { delete st.dayLen; st.len = autoLen(st); } save(); settings(); } };
const LANGS = [['pl', 'Polski'], ['en', 'English']], lang = window.LANG || 'pl', setLang = v => { if (v === lang) return; save(); try { localStorage.setItem('kurze-jezyk', v); } catch {} location.reload(); };
$('lang').onclick = e => setLang(e.target.dataset.v || lang); $('langBtn').textContent = lang === 'pl' ? 'English' : 'Polski'; $('langBtn').onclick = () => setLang(lang === 'pl' ? 'en' : 'pl');
$('gfx').onclick = e => { const v = e.target.dataset.v; if (v) { gfx = v; try { localStorage.setItem('kurze-grafika', v); } catch {} farm.quality(v); settings(); } };
$('toSet').onclick = () => { settings(); $('settings').showModal(); }; $('toHelp').onclick = () => $('menu').showModal();
// Przenoszenie farmy kodem: zapis spakowany do zwykłego tekstu
const squeeze = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S)).arrayBuffer());
async function farmCode() { let s = ''; for (const b of await squeeze(new TextEncoder().encode(JSON.stringify(st)), new CompressionStream('gzip'))) s += String.fromCharCode(b); return 'KI1' + btoa(s); }
async function readCode(t) {
  t = t.replace(/\s+/g, ''); if (!t.startsWith('KI1')) return null;
  try { const raw = Uint8Array.from(atob(t.slice(3)), c => c.charCodeAt(0)), txt = new TextDecoder().decode(await squeeze(raw, new DecompressionStream('gzip'))); return validSave(JSON.parse(txt, (k, v) => typeof v === 'string' ? v.replace(/[<>&"'`]/g, '') : v)); } catch { return null; }
}
let found = null; const codeState = (m, b) => { $('codeMsg').textContent = m; $('loadCode').textContent = b; };
$('toMove').onclick = async () => { save(); found = null; $('codeIn').value = ''; codeState('', 'Sprawdź kod'); $('copyCode').textContent = 'Skopiuj kod'; $('settings').close(); $('move').showModal(); $('codeOut').value = await farmCode(); };
$('copyCode').onclick = async () => { const o = $('codeOut'); o.focus(); o.select(); let ok = false; try { await navigator.clipboard.writeText(o.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch {} } $('copyCode').textContent = ok ? 'Skopiowane' : 'Zaznaczone: przytrzymaj i wybierz Kopiuj'; };
$('codeIn').oninput = () => { found = null; codeState('', 'Sprawdź kod'); };
$('loadCode').onclick = async () => {
  if (!found) { found = await readCode($('codeIn').value); return found ? codeState(`Znaleziona farma: ${dateTxt(found)}, ${zl(found.money)}, kur: ${found.hens.length + hallHens(found)}. Zastąpi farmę, którą masz tutaj.`, 'Wczytaj tę farmę') : codeState('To nie jest pełny kod farmy. Skopiuj go jeszcze raz w całości, od KI1 do końca.', 'Sprawdź kod'); }
  st = farm.st = found; found = null; st.seen = Date.now(); back = null; clockPick(); farm.grains = []; farm.rolling = []; farm.bot = null; farm.bedAll = true; farm.birds.clear(); farm.build(); seen = { zoom: 1, x: 0, z: .55, el: .64, az: .32 }; save(); ui(); $('move').close(); if (home) goHome(); say('Farma przeniesiona!');
};
let home = false, seen = null, vr = null;
const untouched = () => st.day === 1 && !st.stats.collected;
function goHome() {
  save(); home = true; armed = false; document.body.classList.add('home'); farm.trip = null; seen = { ...farm.view }; $('fresh').textContent = 'Nowa gra'; $('fresh').hidden = untouched();
  put('playTxt', untouched() ? 'Zaczynamy' : 'Graj dalej'); put('playSub', untouched() ? 'Pięć kur, kogut i kawałek trawy' : `${dateTxt(st)}, ${Math.floor(st.money).toLocaleString('pl-PL')} zł, ${(st.hens.length + hallHens(st)).toLocaleString('pl-PL')} kur`);
  const L = st.halls.length; Object.assign(farm.view, L ? { zoom: farm.h > farm.w ? 2.3 : 2, x: 1.5, z: -5, el: .42, az: .1 } : { zoom: .85, x: 0, z: 0, el: .34, az: .1 });
}
function leaveHome() { home = false; document.body.classList.remove('home'); const v = farm.view, turn = Math.PI * 2; v.az = ((v.az + Math.PI) % turn + turn) % turn - Math.PI; farm.fly(seen); if (untouched()) { clockPick(); $('hello').showModal(); } }
$('vr').onclick = async () => { try { await vr.enter(); } catch (e) { console.error(e); farm.vr = null; goggles = false; farm.r.xr.enabled = false; $('vr').textContent = 'Gogle nie odpowiadają. Spróbuj jeszcze raz'; } };
$('vrModel').onclick = () => { vr.toggleModel(); $('vrModel').textContent = vr.model ? 'Wróć na farmę' : 'Makieta farmy'; }; $('vrHand').onclick = () => { vr.main = vr.main === 'right' ? 'left' : 'right'; try { localStorage.setItem('kurze-reka', vr.main); } catch {} }; $('vrSet').onclick = () => $('toSet').click(); $('vrHelp').onclick = () => $('vrInfo').showModal(); $('vrExit').onclick = () => vr.ses.end();
$('help').onclick = goHome; $('play').onclick = leaveHome;
$('fresh').onclick = () => {
  if (!armed) { armed = true; $('fresh').textContent = 'Obecna farma przepadnie. Na pewno?'; return; }
  const len = st.dayLen, live = st.live; st = farm.st = newGame(); st.live = live; if (len) st.dayLen = len; back = null; clockPick(); farm.grains = []; farm.rolling = []; for (const id of [...farm.birds.keys()]) if (id) farm.birds.delete(id);
  seen = { zoom: 1, x: 0, z: .55, el: .64, az: .32 }; save(); ui(); leaveHome();
};
// Każde okienko: krzyżyk i zamykanie dotknięciem obok
document.querySelectorAll('dialog').forEach(d => { const h = d.querySelector('h2'), x = document.createElement('button'), top = document.createElement('div'); top.className = 'top'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Zamknij'); x.onclick = () => d.close(); h.before(top); top.append(h, x); d.addEventListener('pointerdown', e => { const r = d.getBoundingClientRect(); if (e.target === d && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) { e.preventDefault(); d.close(); } }); });
async function start(d) {
  try { await loadReal(); } catch (e) { console.error(e); }
  document.getElementById('wait')?.remove();
  st = validSave(d?.st) || loadGame() || newGame();
  try { farm = new Farm($('view'), st); } catch (e) { console.error(e); $('task').textContent = 'Ta przeglądarka nie obsługuje grafiki 3D. Otwórz grę w Chrome.'; return; }
  atWork = id => farm.arrived(id); dock = t => farm.loading(t); farm.bedAll = true; controls($('view')); setSpeed(1); clockPick(); ui(); const ro = new ResizeObserver(() => farm.resize()); ro.observe($('view'));
  let last = performance.now(), fc = 0, ft = last;
  const loop = now => {
    const real = Math.max(0, (now - last) / 1000), dt = Math.min(.25, real); last = now; farm.pace(real); const run = st.live ? 1 : home || document.querySelector('dialog[open]') ? 0 : speed; if (home) farm.view.az += dt * .05;
    if (st.live) { const t = Date.now(), gap = Math.max(0, (t - st.seen) / 1000); st.seen = t; if (gap > 5) catchUp(gap); else if (gap) step(st, gap, ev, h => farm.spot(h)); showBack(); }
    else for (let i = 0; i < run; i++) step(st, dt, ev, h => farm.spot(h));
    if (st.longer && !home && !document.querySelector('dialog[open]')) { delete st.longer; say(`Dzień jest teraz dłuższy: ${mins(daySec(st))}. Nikt nie musi się spieszyć. Zmienisz to w Ustawieniach.`); }
    if (st.sorry && !home && !document.querySelector('dialog[open]')) { delete st.sorry; say('Market Koszyczek wraca i przeprasza: duże zamówienia możesz teraz wozić w ratach.'); }
    if (farm.vr) farm.vr.frame(dt, dt); farm.update(dt * (run || 1), run > 0 || home); Sound.frame(dt, farm, st, run, home); labels(dt); ui(); tourUi(); if (now - saveAt > 4000) { saveAt = now; save(); }
  };
  for (const n of ['pointerdown', 'keydown', 'touchend']) addEventListener(n, () => Sound.wake()); farm.quality(gfx); if (!d?.playing) goHome();
  farm.vrTags = (g, tag, float) => { tags.forEach((t, k) => tag(k, t.pos, t.textContent, t.className)); if (!$('hint').hidden && hintAt) tag('hint', hintAt, $('hint').textContent, 'want'); pops.forEach(float); };
  vr = new Goggles({ farm, st: () => st, did, home: () => home, leaveHome, goHome }); navigator.xr?.isSessionSupported?.('immersive-vr').then(ok => $('vr').hidden = !ok).catch(() => {});
  // Tę samą pętlę napędza ekran albo gogle, a błąd w jednej klatce nie zatrzymuje gry
  farm.r.setAnimationLoop(() => { try { loop(performance.now()); } catch (e) { console.error(e); } }); window.KI = { vr, get st() { return st; }, farm };
}
addEventListener('visibilitychange', () => { if (document.hidden && st) save(); });
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ st, playing: !home })); hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}
