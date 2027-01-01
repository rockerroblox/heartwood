// Who may search where, and ready-made searches for the sites that only a person may use.
import { readFileSync } from 'node:fs';
const register = JSON.parse(readFileSync(new URL('../data/archives.json', import.meta.url), 'utf8')).archives;
const link = (base, o) => { const u = new URL(base); for (const [k, v] of Object.entries(o)) if (v) u.searchParams.set(k, v); return u.href; };

// Found while building Heartwood; the register above does not list these.
const extra = [
  { hosts: ['yandex.ru', 'ya.ru'], name: 'Yandex archive search', who: 'person', why: 'It shows a CAPTCHA to programs.' },
  { hosts: ['pamyat-naroda.ru', 'podvignaroda.ru'], name: 'Pamyat Naroda', who: 'person', why: 'It refuses programs (HTTP 401).' },
  { hosts: ['jri-poland.org'], name: 'JRI-Poland', who: 'person', why: 'Its terms allow personal, non-commercial use and say nothing for programs.' },
];

export function whoMay(url) {
  let host; try { host = new URL(url).hostname.toLowerCase(); } catch { return { who: 'person', name: url, why: 'This is not a web address.' }; }
  let best = null, len = 0;
  for (const a of [...register, ...extra]) for (const h of a.hosts) if ((host === h || host.endsWith(`.${h}`)) && h.length > len) { best = a; len = h.length; }
  return best || { who: 'unknown', name: host, why: 'Nobody has checked this site yet.' };
}

// The rules in robots.txt that hold for every robot.
export function robotsAllow(txt, path) {
  let on = false, grouping = false, best = { len: -1, ok: true };
  for (const raw of txt.split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(raw);
    if (!m) continue;
    const key = m[1].toLowerCase(), v = m[2].trim();
    if (key === 'user-agent') { on = grouping ? on || v === '*' : v === '*'; grouping = true; continue; }
    grouping = false;
    if (!on || !v) continue;
    const re = new RegExp('^' + v.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$(?!$)/g, '\\$'));
    if (re.test(path) && (v.length > best.len || (v.length === best.len && key === 'allow'))) best = { len: v.length, ok: key === 'allow' };
  }
  return best.ok;
}

const REGIONS = { 'dolnośląskie': '01ds', 'kujawsko-pomorskie': '02kp', lubelskie: '03lb', lubuskie: '04ls', 'łódzkie': '05ld', 'małopolskie': '06mp', mazowieckie: '07mz', warszawa: '71wa', opolskie: '08op', podkarpackie: '09pk', podlaskie: '10pl', pomorskie: '11pm', 'śląskie': '12sl', 'świętokrzyskie': '13sk', 'warmińsko-mazurskie': '14wm', wielkopolskie: '15wp', zachodniopomorskie: '16zp', ukraina: '21uk', 'białoruś': '22br', litwa: '23lt' };
const plain = (s) => String(s || '').normalize('NFKD').replace(/\p{M}/gu, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').toLowerCase();
export const genetekaRegion = (s) => Object.entries(REGIONS).find(([k]) => plain(s).includes(plain(k)))?.[1];
const basics = (q) => [['Surname', q.surname], ['First name', q.given], ['Place', q.place], ['Years', [q.from, q.to].filter(Boolean).join(' to ')]].filter((x) => x[1]);

// full: the link already holds the search. Otherwise the app shows the words to copy.
export const SITES = {
  familysearch: { name: 'FamilySearch', regions: ['us', 'uk', 'poland', 'galicia', 'jewish', 'russia'], full: true, cost: 'free account', url: (q) => { const e = { birth: 'birthLike', marriage: 'marriageLike', death: 'deathLike' }[q.event] || 'any'; return link('https://www.familysearch.org/en/search/record/results', { 'q.givenName': q.given, 'q.surname': q.surname, [`q.${e}Date.from`]: q.from, [`q.${e}Date.to`]: q.to, [`q.${e}Place`]: q.place, 'q.spouseSurname': q.spouse }); } },
  'familysearch-text': { name: 'FamilySearch full text', regions: ['us', 'uk', 'poland', 'galicia', 'jewish', 'russia'], full: true, cost: 'free account', url: (q) => link('https://www.familysearch.org/en/search/full-text/results', { 'q.text': [q.given, q.surname].filter(Boolean).map((w) => `+${w}`).join(' ') }) },
  ancestry: { name: 'Ancestry', regions: ['us', 'uk', 'jewish'], full: true, cost: 'paid', url: (q) => `https://www.ancestry.com/search/?name=${encodeURIComponent(q.given || '')}_${encodeURIComponent(q.surname || '')}${q.from && q.event === 'birth' ? `&birth=${q.from}` : ''}` },
  findagrave: { name: 'Find a Grave', regions: ['us', 'uk'], full: true, cost: 'free', url: (q) => link('https://www.findagrave.com/memorial/search', { firstname: q.given, lastname: q.surname }) },
  ellis: { name: 'Ellis Island passenger search', regions: ['us'], cost: 'free account', url: () => 'https://heritage.statueofliberty.org/passenger' },
  freebmd: { name: 'FreeBMD', regions: ['uk'], cost: 'free', url: () => 'https://www.freebmd.org.uk/' },
  freecen: { name: 'FreeCEN', regions: ['uk'], cost: 'free', url: () => 'https://www.freecen.org.uk/' },
  freereg: { name: 'FreeREG', regions: ['uk'], cost: 'free', url: () => 'https://www.freereg.org.uk/' },
  gro: { name: 'General Register Office index', regions: ['uk'], cost: 'free account', url: () => 'https://www.gro.gov.uk/gro/content/certificates/' },
  findmypast: { name: 'Findmypast', regions: ['uk'], cost: 'paid', url: () => 'https://www.findmypast.co.uk/search' },
  scotlandspeople: { name: 'ScotlandsPeople', regions: ['uk'], cost: 'free search, paid images', url: () => 'https://www.scotlandspeople.gov.uk/' },
  'tna-discovery': { name: 'The National Archives (UK)', regions: ['uk'], full: true, cost: 'free', url: (q) => link('https://discovery.nationalarchives.gov.uk/results/r', { _q: [q.given, q.surname].filter(Boolean).join(' ') }) },
  geneteka: { name: 'Geneteka', regions: ['poland', 'galicia'], full: true, cost: 'free', url: (q) => { const w = genetekaRegion(q.region || q.place), b = { birth: 'B', marriage: 'S', death: 'D' }[q.event] || 'B'; return w ? link('https://geneteka.genealodzy.pl/index.php', { op: 'gt', lang: 'eng', bdm: b, w, rid: b, search_lastname: q.surname, search_name: q.given, search_lastname2: q.spouse, from_date: q.from, to_date: q.to }) : 'https://geneteka.genealodzy.pl/index.php?op=se&lang=eng'; } },
  szukaj: { name: 'Szukaj w Archiwach', regions: ['poland', 'galicia', 'jewish'], cost: 'free', url: () => 'https://www.szukajwarchiwach.gov.pl/en/wyszukiwarka' },
  poznan: { name: 'Poznań Project', regions: ['poland'], cost: 'free', url: () => 'https://poznan-project.psnc.pl/' },
  gesher: { name: 'Gesher Galicia', regions: ['galicia', 'jewish'], cost: 'free search', url: () => 'https://search.geshergalicia.org/' },
  jewishgen: { name: 'JewishGen', regions: ['jewish', 'galicia', 'russia'], cost: 'free account', url: () => 'https://www.jewishgen.org/databases/all/' },
  jri: { name: 'JRI-Poland', regions: ['jewish', 'poland', 'galicia'], cost: 'free', url: () => 'https://www.jri-poland.org/' },
  yadvashem: { name: 'Yad Vashem names database', regions: ['jewish'], cost: 'free', url: () => 'https://collections.yadvashem.org/en/names' },
  arolsen: { name: 'Arolsen Archives', regions: ['jewish', 'poland'], cost: 'free', url: () => 'https://collections.arolsen-archives.org/en/search' },
  yandex: { name: 'Yandex archive search', regions: ['russia', 'jewish'], cost: 'free', url: () => 'https://yandex.ru/archive/' },
  pamyat: { name: 'Pamyat Naroda', regions: ['russia'], cost: 'free', url: () => 'https://pamyat-naroda.ru/' },
};
export function ask(key, q) {
  const s = SITES[key]; if (!s) throw new Error(`Unknown site "${key}". Try: ${Object.keys(SITES).join(', ')}`);
  return { op: 'task', kind: 'search', site: s.name, url: s.url(q), fields: basics(q), title: `Search ${s.name} for ${[q.given, q.surname].filter(Boolean).join(' ') || q.place || 'this family'}`, why: q.why || '', look: q.look || '', person: q.person };
}
