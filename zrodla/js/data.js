// LICZBY GRY: tutaj zmieniasz ceny i tempo.
// DŁUGOŚĆ DNIA w sekundach. Sama rośnie z farmą: mały kurnik, pierwsza hala, sortownia. W goglach dzień jest dłuższy, bo ruchy rąk zajmują więcej czasu.
const DAY = { small: 120, hall: 180, plant: 300, vr: 600 };
let goggles = false;            // gogle włączają to na czas gry
const DAY_CHOICES = [[0, 'Sama'], [120, '2 min'], [180, '3 min'], [300, '5 min'], [600, '10 min']];
const START = { money: 60, sack: 8, trough: 2, hens: 5 };
const HEN = { price: 25, eat: .13, moodDrop: 22, hungryDrop: 60, calm: 45 };   // calm: poniżej tego nie spada zadowolenie najedzonej kury, eat: kg paszy na dzień
const EGG = { price: 1.5, inNest: .72 };                          // inNest: jaka część trafia do gniazd
const FEED = { bag: 10, price: 16, trough: 3, handful: .08, joy: 11 };
// INKUBATOR I STADO
const COOPS = [{ cap: 14 }, { cap: 24, price: 110 }, { cap: 36, price: 280 }, { cap: 120 }];   // miejsc dla kur, młodych i kogutów (Gustaw ma swoje)
// WYBIEG: r to prawy brzeg podwórka w metrach, area to jego powierzchnia. perHen: tyle m² na kurę wymagają jajka eko.
const YARDS = [{ r: 2.8, area: 45 }, { r: 9.1, area: 96, price: 90 }, { r: 15.2, area: 146, price: 240 }, { r: 47, area: 480 }];
// HALA GŁÓWNA zastępuje kurnik. again: cena, gdy stoi już inna hala. sim: tyle kur biega osobno, reszta chodzi za nimi grupami. edge: za tą linią łąka sięga w głąb
const MAIN = { price: 1400, again: 900, sim: 40, x: 3.865, z: -2.95, front: -1.75, edge: 12, back: -7.4 };
const isMain = st => st.coop > 2, bigFarm = st => st.halls.length > 0 || isMain(st), hallCount = st => st.halls.length + isMain(st);
// PORY ROKU: na razie zmieniają tylko wygląd
const SEASONS = ['Wiosna', 'Lato', 'Jesień', 'Zima'];
// KALENDARZ: farma zaczyna 1 marca, miesiące mają prawdziwą liczbę dni. Na żywo każdy miesiąc trwa dobę.
const MONTHS = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const MONTH = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
const dateOf = st => { const d = new Date(Date.UTC(st.y0, 2, st.day)), m = d.getUTCMonth(), y = d.getUTCFullYear(); return { d: d.getUTCDate(), m, y, len: new Date(Date.UTC(y, m + 1, 0)).getUTCDate() }; };
const dateTxt = st => { const q = dateOf(st); return q.d + ' ' + MONTHS[q.m]; };
const seasonOf = st => [3, 3, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3][dateOf(st).m];
const daySec = st => st.live ? 86400 / dateOf(st).len : goggles ? DAY.vr : st.dayLen || st.len || autoLen(st);   // ile prawdziwych sekund trwa dzień
const autoLen = st => st.sorter ? DAY.plant : bigFarm(st) ? DAY.hall : DAY.small;   // zmienia się tylko o świcie, żeby dzień nie skakał w połowie
const nightSec = st => st.live ? .2 * daySec(st) : Math.min(28, .25 * daySec(st));   // noc: na żywo około 9 minut, w szybkim kilkanaście sekund
const lightSec = st => st.live ? .8 * daySec(st) : daySec(st);                       // dzień od 5:00 do 21:00
const fullSec = st => lightSec(st) + nightSec(st);
const walkSec = st => Math.min(8, .07 * lightSec(st));                                 // tyle sąsiad idzie do stolika
const AWAY = { max: 72 * 3600, step: 15, nest: 30 };                                 // nieobecność: najwyżej 3 doby naraz, nest: ile jajek mieszczą gniazda
const RUN = { perHen: 4, hall: 320 };                                         // hall: wybieg hali eko (80 kur po 4 m²)
const INC = [{ slots: 0 }, { slots: 6, price: 30 }, { slots: 12, price: 110 }];
const HATCH = { days: 2, chance: .9, hensPerCock: 10, cocks: .58 };               // cocks: jaka część piskląt to koguty
const CHICK = { teen: 1.5, adult: 3, eat: .05 };                                    // dni do podlotka i do dorosłości
const COCK = { price: 15, drop: .08, recover: .1 };                               // każda sprzedaż obniża cenę, potem ona wraca
const COCK_NAMES = ['Bolek', 'Wacek', 'Kazik', 'Tadek', 'Mundek', 'Franek', 'Zbyszek', 'Rysiek', 'Lucek', 'Edek'];
const COCK_TINT = [0xa8481f, 0xe9d9bd, 0x6b3a2a, 0xc4702c, 0x4d4440];
const NEIGHBOURS = [
  { name: 'Pani Helena', k: 'woman', c: [.2, .09, .32], shirt: 0x7a4fa0, hat: 0xc9473a }, { name: 'Pan Staszek', k: 'man', c: [.08, .17, .36], shirt: 0x2f6f9f, hat: 0x3b4a3a },
  { name: 'Pani Krysia', k: 'woman', c: [.42, .1, .15], shirt: 0xd8567a, hat: 0xffffff }, { name: 'Pan Zenek', k: 'man', c: [.4, .22, .07], shirt: 0xb5702e, hat: 0x5a6b4a },
];
const VISITS = { perDay: 3, want: [3, 6], patience: .5, first: .2, gap: .18, last: .8, minEggs: 3 };
// patience: jaka część dnia czekają, first/gap: pora pierwszego i odstęp, minEggs: bez tylu jajek nikt nie przychodzi
// ZBYT. Sąsiedzi się przejadają: full za każde kupione jajko, hungry na dzień, cut: o ile najwyżej spada cena.
const SATE = { full: .045, hungry: .35, cut: .4 };
const BARTER = 45;                                                            // tyle jajek kosztuje pierwszy rower, gdy brakuje pieniędzy
const CRATES = [{ cap: 30, name: 'Koszyk' }, { cap: 90, price: 35, name: 'Skrzynki' }, { cap: 220, price: 120, name: 'Spiżarnia' }, { cap: 1200, price: 420, name: 'Magazyn jaj' }, { cap: 5000, price: 1600, name: 'Chłodnia' }];
const RIDES = [null, { name: 'Rower z przyczepką', cap: 40, price: 50, time: .2 }, { name: 'Stary pickup', cap: 160, price: 380, time: .13 }, { name: 'Dostawczak', cap: 320, price: 950, time: .11 }, { name: 'Ciężarówka', cap: 1200, price: 2800, time: .12 }];  // time: część dnia na wyjazd
// ZAŁADUNEK CIĘŻARÓWKI przy sortowni: egg: jajek na palecie, max: tyle palet widać, wait: najdłuższe czekanie na wózek (część dnia)
const PALLET = { egg: 120, max: 2, wait: .4 };
// CHŁODNIA obok sortowni: egg: jajek na jednej palecie w regale, slots: miejsc w regałach, power: prąd na dzień w złotych, temp: stopnie w środku
const COLD = { egg: 250, slots: 20, power: 25, temp: 10 };
const STOP = .03;                                                             // każdy przystanek trochę wydłuża wyjazd
const MARKET = { price: 1.2, drop: .005, floor: .45, recover: .35, noise: .12 };
// n: ile jajek co every dni, need: po ilu dostawach się odzywają
const SHOPS = [
  { id: 'basia', name: 'Sklep U Basi', n: 12, every: 2, price: 1.35, need: 0 },
  { id: 'rogalik', name: 'Piekarnia Rogalik', n: 24, every: 2, price: 1.3, need: 3 },
  { id: 'koszyczek', print: true, name: 'Market Koszyczek', n: 45, every: 2, price: 1.2, need: 8 },
  { id: 'siec', print: true, name: 'Sieć marketów Dobry Koszyk', n: 150, every: 2, price: 1.15, need: 10 },
  { id: 'skorupka', print: true, name: 'Hurtownia Skorupka', n: 600, every: 3, price: 1.05, need: 16, pickup: true },   // pickup: odbierają sami
  { id: 'listek', name: 'Delikatesy Zielony Listek', n: 14, every: 2, price: 2.4, need: 5, eco: true },
  { id: 'kogut', name: 'Restauracja Pod Kogutem', n: 30, every: 2, price: 2.6, need: 10, eco: true },
  { id: 'ekosiec', print: true, name: 'Sieć Eko Spiżarnia', n: 120, every: 2, price: 2.1, need: 15, eco: true },
  { id: 'hotel', print: true, name: 'Hotel Pod Dębem', n: 36, every: 2, price: 2, need: 8, big: true },   // big: tylko klasy L i XL
  { id: 'centrala', print: true, name: 'Centrala Krajowa', n: 1200, every: 3, price: 1.1, need: 22, pickup: true, fame: 30 },
  { id: 'eksport', print: true, name: 'Eksport za granicę', n: 2000, every: 4, price: 1.3, need: 28, pickup: true, fame: 60 },   // fame: potrzebna rozpoznawalność marki
];
// LINIA PRODUKCYJNA
const BELT = { price: 160, inNest: .92 };                                     // taśma przy kurniku
const AUTOFEED = { price: 90 };
const HALL = { price: 1400, cap: 120, hen: { w: 10, n: 16, z: 14, m: 22 }, eat: .11, lay: .9, max: 3 };   // hen: cena młodej kury kupowanej hurtem
// Humor całej hali: start 50, czyli tyle jajek co dawniej. grain: ile dodaje ziarno raz dziennie, pull: jak szybko humor wraca do zwykłego poziomu
const HALL_MOOD = { base: 50, eco: 60, grain: 12, pull: .5, hungry: 30, kg: .012, visit: 8 };   // visit: premia za własny obchód raz dziennie
// Wyposażenie hali: kupujesz raz, a zwykły humor jest wyższy na stałe
const EQUIP = [
  { id: 'litter', name: 'Świeża ściółka', price: 90, mood: 6 },
  { id: 'perch', name: 'Grzędy', price: 120, mood: 8 },
  { id: 'straw', name: 'Bele słomy', price: 140, mood: 8 },
  { id: 'dust', name: 'Kąpiel piaskowa', price: 160, mood: 10 },
  { id: 'manure', name: 'Taśma do pomiotu', price: 260, mood: 8, need: 'perch' },   // need: co trzeba kupić wcześniej
];
// WOLIERA: piętra dla kur w hali. more: ile razy więcej kur się mieści, need: co musi już stać. Łąka hali eko rośnie razem z nią
const AVIARY = { price: 2400, more: 1.5, need: 'perch' };
// KLIMAT: poniżej light godzin dnia i powyżej heat stopni kury niosą mniej. perH, perC: jaka część jajek na godzinę i na stopień, roof: o ile cieplej jest w hali niż na dworze
const CLIMATE = { price: 260, light: 11, lamps: 15, perH: .06, heat: 27, perC: .035, max: .25, roof: 3, small: 3 };
// OBORNIK: kg na kurę dziennie, ile mieści przyczepa i ile rolnik płaci za pełną
const DUNG = { kg: .13, cap: 60, pay: 25 };
const BULK = { kg: 150, price: 170 };
const LOANS = [1500, 3000, 6000, 15000], LOAN = { cost: .12, days: 40, need: 5, late: .01 };   // cost: odsetki, need: tylu dostaw chce bank
// RASY. lay: ile niesie względem wiejskiej, eco: znosi jajka ekologiczne, body/head/leg: kolory (leg to mnożnik)
const BREEDS = {
  w: { name: 'Kura wiejska', many: 'wiejskie', price: 25, lay: 1, note: 'zwykłe jajka, każda innego koloru' },
  n: { name: 'Nioska', many: 'nioski', price: 45, lay: 1.3, note: 'niesie najwięcej zwykłych jajek', body: 0xc4662a },
  z: { name: 'Zielononóżka', many: 'zielononóżki', price: 60, lay: .85, eco: true, note: 'jajka eko, zielone nogi', body: 0x9a7448, head: 0xc98a3c, leg: [.42, .95, 1.1] },
  m: { name: 'Marans', many: 'maransy', price: 95, lay: 1.05, eco: true, note: 'najwięcej jajek eko', body: 0x37302f, head: 0xb5602a },
};
const ECO = { market: 1.7, hallPrice: 800, hallCap: 80, refund: 5, back: 400 };          // back: przestawienie hali z powrotem na zwykłą, bez kur; market: ile razy droższe na targu, refund: za kurę, która się nie mieści
// PRACOWNICY: płaca za dzień
const STAFF = [
  { id: 'jadzia', k: 'lady', name: 'Pani Jadzia', wage: 12, job: 'Zbiera jajka i sprzedaje sąsiadom', shirt: 0x2f8f83, hat: 0xffb71f, lady: true },
  { id: 'mirek', k: 'farmer', name: 'Pan Mirek', wage: 12, job: 'Karmi, rzuca ziarno, kupuje paszę', shirt: 0xc4502c, hat: 0xe8cf8a },
  { id: 'zosia', k: 'woman', c: [.07, .26, .27], name: 'Pani Zosia', wage: 14, job: 'Pilnuje inkubatora i sprzedaje koguty', shirt: 0x5b6fb8, hat: 0xf4f0e6, lady: true },
  { id: 'rysiek', k: 'man', c: [.16, .17, .19], name: 'Pan Rysiek', wage: 20, job: 'Wozi zamówienia i nadwyżkę na targ', shirt: 0x46607a, hat: 0x26364a },
  { id: 'bartek', k: 'man', c: [.2, .11, .05], name: 'Pan Bartek', wage: 16, job: 'Codziennie obchodzi hale i sypie kurom ziarno', halls: true },
];
// Pensja rośnie razem z farmą: pełna dopiero od 80 kur
const wageOf = (st, w) => Math.round(w.wage * (.25 + .75 * Math.min(1, (st.hens.length + st.halls.reduce((a, h) => a + h.n, 0)) / 80)) * 2) / 2;
const WORK = .022;                                                            // część dnia na jedną czynność
// IMPERIUM: sortownia, marka i reklama
const SORTER = { price: 2600, halls: 2, bonus: .15, hallMax: 6, hallPrice: 2200 };   // bonus: o ile drożej w miasteczku, hallMax: limit hal z sortownią
const FAME = { bonus: .4, fade: 1.2 };                                         // bonus przy 100% rozpoznawalności, fade: ile znika dziennie
const ADS = [{ id: 'gazetka', name: 'Ulotki w skrzynkach', price: 250, gain: 8 }, { id: 'radio', name: 'Reklama w radiu', price: 800, gain: 24 }, { id: 'tv', name: 'Reklama w telewizji', price: 2200, gain: 55 }];
const BRAND_COLORS = [0xcf3324, 0x1f7a6d, 0x2c5fa8, 0xe08a1a, 0x7a3f8c];
const EMPIRE = 30000;                                                         // tyle na koncie, bez długu i z sześcioma halami, kończy grę
const TRUST = 3;                                                              // tyle spóźnień kończy umowę
const NAMES = ['Kropka', 'Ruda', 'Gdula', 'Balbina', 'Czarna', 'Pestka', 'Zośka', 'Fruzia', 'Kluska', 'Mania', 'Perełka', 'Hrabina',
  'Biedronka', 'Iskra', 'Jagoda', 'Pyza', 'Malina', 'Stokrotka', 'Kminka', 'Bułka', 'Gwiazdka', 'Rózia', 'Trusia', 'Wanilia', 'Poziomka', 'Łatka', 'Marcysia', 'Śnieżka', 'Frania', 'Lusia', 'Cynamonka', 'Pola', 'Tosia', 'Dziunia', 'Kasza', 'Szyszka'];
const FEATHERS = [0xfff6e6, 0xb8602c, 0x4a3a38, 0xd99a55, 0xf3dfc0, 0x8f4526];
// CELE: krótki samouczek, potem dalsze zadania
const TASKS = [
  { text: 'Zbierz 3 jajka', now: s => s.stats.collected, goal: 3, pay: 5 },
  { text: 'Sprzedaj jajka sąsiadowi', now: s => s.stats.sold, goal: 1, pay: 5 },
  { text: 'Rzuć ziarno na trawę', now: s => s.stats.grain, goal: 1, pay: 5 },
  { text: 'Dosyp paszy do karmidła', now: s => s.stats.fills, goal: 1, pay: 5 },
  { text: 'Kup inkubator', now: s => s.incLevel, goal: 1, pay: 15, btn: 'incBtn' },
  { text: 'Włóż jajka do inkubatora', now: s => s.stats.put, goal: 2, pay: 10, btn: 'incBtn' },
  { text: 'Kup kurę', now: s => s.hens.length, goal: 6, pay: 10, btn: 'flockBtn' },
  { text: 'Doczekaj się piskląt', now: s => s.stats.hatched, goal: 2, pay: 15 },
  { text: 'Miej 8 kur', now: s => s.hens.length, goal: 8, pay: 20, btn: 'flockBtn' },
  { text: 'Sprzedaj 20 jajek', now: s => s.stats.sold, goal: 20, pay: 20 },
  { text: 'Kup rower z przyczepką', now: s => s.ride, goal: 1, pay: 15, btn: 'townBtn' },
  { text: 'Podpisz umowę ze sklepem', now: s => s.stats.signed, goal: 1, pay: 10, btn: 'townBtn' },
  { text: 'Sprzedaj koguta', now: s => s.stats.cocks, goal: 1, pay: 10 },
  { text: 'Powiększ kurnik', now: s => s.coop, goal: 1, pay: 30 },
  { text: 'Miej 18 kur', now: s => s.hens.length, goal: 18, pay: 50 },
  { text: 'Miej 25 kur', now: s => s.hens.length, goal: 25, pay: 100 },
  { text: 'Dostarcz zamówienia', now: s => s.stats.deliveries, goal: 3, pay: 30 },
  { text: 'Sprzedaj jajka na targu', now: s => s.stats.market, goal: 60, pay: 40 },
  { text: 'Załóż taśmę przy kurniku', now: s => +s.belt, goal: 1, pay: 40 },
  { text: 'Kup drukarkę kodów', now: s => +s.printer, goal: 1, pay: 30 },
  { text: 'Umowa z Marketem Koszyczek', now: s => +s.deals.some(d => d.id === 'koszyczek'), goal: 1, pay: 60 },
  { text: 'Zarób w miasteczku', now: s => Math.floor(s.stats.town), goal: 1000, pay: 150 },
  { text: 'Kup robota zbieracza', now: s => +s.robot, goal: 1, pay: 60 },
  { text: 'Kup stół pakujący', now: s => +s.packer, goal: 1, pay: 60, fresh: 1 },
  { text: 'Zbuduj halę', now: s => hallCount(s), goal: 1, pay: 150 },
  { text: 'Kup sortownicę', now: s => +!!s.grader, goal: 1, pay: 100, fresh: 1 },
  { text: 'Miej 100 kur w halach', now: s => hallHens(s) + (isMain(s) ? s.hens.length : 0), goal: 100, pay: 200 },
  { text: 'Umowa z Siecią marketów', now: s => +s.deals.some(d => d.id === 'siec'), goal: 1, pay: 250 },
  { text: 'Zapełnij trzy hale', now: s => s.halls.filter(h => h.n >= hallCap(h)).length + (isMain(s) && space(s) < 1), goal: 3, pay: 800 },
  { text: 'Kup kurę rasową', now: s => s.hens.filter(h => h.b !== 'w').length, goal: 1, pay: 30 },
  { text: 'Zbierz jajka eko', now: s => s.stats.eco, goal: 20, pay: 60 },
  { text: 'Zatrudnij pracownika', now: s => s.staff.length, goal: 1, pay: 50 },
  { text: 'Umowa na jajka eko', now: s => s.deals.filter(d => shop(d.id).eco).length, goal: 1, pay: 80 },
  { text: 'Przestaw halę na eko', now: s => s.halls.filter(h => h.eco).length, goal: 1, pay: 400 },
  { text: 'Zatrudnij całą ekipę', now: s => s.staff.length, goal: 4, pay: 500 },
  { text: 'Zbuduj sortownię', now: s => +s.sorter, goal: 1, pay: 300 },
  { text: 'Połącz hale z sortownią', now: s => +s.link, goal: 1, pay: 400, fresh: 1 },
  { text: 'Nazwij swoją markę', now: s => +!!s.brand.name, goal: 1, pay: 200 },
  { text: 'Rozpoznawalność marki', now: s => Math.floor(s.fame), goal: 30, pay: 400 },
  { text: 'Postaw sześć hal', now: s => hallCount(s), goal: 6, pay: 1000 },
  { text: 'Podpisz umowę na eksport', now: s => +s.deals.some(d => d.id === 'eksport'), goal: 1, pay: 1500 },
  { text: 'Daj kurom po 4 m² wybiegu', now: s => +(perHen(s) >= RUN.perHen && s.yard > 0), goal: 1, pay: 150 },
  { text: 'Imperium: 30 000 zł bez długu', now: s => +(s.money >= EMPIRE && !s.debt && hallCount(s) >= 6), goal: 1, pay: 5000, end: true },
];

// Znakowanie: cyfra mówi, jak żyją kury (0 eko, 1 wolny wybieg, 2 ściółka), dalej kraj i numer farmy. Numer zaczyna się od zer, więc nie trafi w prawdziwą farmę.
const PRINTER = { price: 90, byHand: .0025 };                                 // byHand: część dnia na jedno ręcznie stemplowane jajko
const ROBOT = { price: 120, speed: .62, x: 2.4, z: 3.72 };                    // x, z: stacja ładowania

const PACKER = { price: 180, bonus: .1 };                                     // bonus: o ile drożej płaci miasteczko za jajka w kartonikach
// SORTOWNICA: pay to mnożnik ceny na targu dla S, M, L i XL, from to dolne granice klas w gramach, crack to część pękniętych jajek, b to cena klasy B
const GRADER = { price: 450, pay: [.85, 1, 1.1, 1.25], from: [53, 63, 73], sd: 6, crack: .03, b: .6 };
const LINK = { price: 1200, more: .1 };                                       // wspólna taśma hal: more: o ile więcej całych jajek

// NIESPODZIANKI: pierwsze trzy o stałej porze, żeby początek był ciekawy, potem co kilka dni losowo
const SURPRISE = { first: [[1.6, 'gold'], [2.3, 'vip'], [3.25, 'stray']], gap: [1.6, 3.4], gold: [15, .4, 60], vip: 2 };   // gold: podstawa, dodatek za kurę, najwyżej
