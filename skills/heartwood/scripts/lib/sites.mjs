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

// Open by API only, or with a permit. A page reader must stay out.
const KEYED = ['loc.gov', 'catalog.archives.gov', 'api.dp.la', 'api.govinfo.gov', 'api.repo.nypl.org', 'api.europeana.eu'];
export function mayRead(url) {
  const w = whoMay(url); let host = ''; try { host = new URL(url).hostname.toLowerCase(); } catch {}
  if (KEYED.includes(host.replace(/^www\./, ''))) return { ...w, ok: false, why: 'It needs its own key or permit, so a page reader may not open it.' };
  return { ...w, ok: w.who === 'program' || w.who === 'unknown' };
}
// Agents that act for a person count too: a site that turns them away has said no.
export const AGENTS = ['*', 'contextdevbot', 'claude-user', 'chatgpt-user'];
export const robotsSay = (txt, path) => AGENTS.every((a) => robotsAllow(txt, path, a));
export const crawlDelay = (txt) => { let on = false, last = '', d = 0; for (const l of txt.split(/\r?\n/)) { const m = /^\s*([\w-]+)\s*:\s*([^#]*)/.exec(l); if (!m) continue; const k = m[1].toLowerCase(), v = m[2].trim(); if (k === 'user-agent') { on = (last === k && on) || v === '*'; } else if (k === 'crawl-delay' && on) d = Number(v) || 0; last = k; } return d; };

// The rules in robots.txt for one robot.
export function robotsAllow(txt, path, agent = '*') {
  let on = false, grouping = false, best = { len: -1, ok: true };
  for (const raw of txt.split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(raw);
    if (!m) continue;
    const key = m[1].toLowerCase(), v = m[2].trim();
    if (key === 'user-agent') { const me = v.toLowerCase() === agent; on = grouping ? on || me : me; grouping = true; continue; }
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
// What a search knows, in words the family can copy.
export const basics = (q) => [['Surname', q.surname], ['First name', q.given], ['Place', q.place], ['Years', [...new Set([q.from, q.to].filter(Boolean))].join(' to ')], ['Born about', q.record === 'birth' ? '' : q.born], ['Husband or wife', q.spouse], ['Father', q.father], ['Mother', q.mother]].filter((x) => x[1]).map(([a, b]) => [a, String(b)]);
const ascii = (x) => String(x || '').normalize('NFKD').replace(/\p{M}/gu, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').trim();
const split = (n) => { const w = String(n || '').trim().split(/\s+/).filter(Boolean); return w.length > 1 ? [w.slice(0, -1).join(' '), w.at(-1)] : ['', w[0] || '']; }; // one word is a surname
const mid = (q) => (q.from && q.to ? Math.round((+q.from + +q.to) / 2) : +q.from || +q.to || '');
const reach = (q, steps) => { const n = q.from && q.to ? Math.ceil((q.to - q.from) / 2) : 2; return steps.find((x) => x >= n) ?? steps.at(-1); };
const LIKE = { birth: 'birthLike', marriage: 'marriageLike', death: 'deathLike', grave: 'deathLike', census: 'residence' };
const named = (q) => !!(q.surname || q.given), cyrillic = (x) => /\p{Script=Cyrillic}/u.test(x || '');
const plus = (x) => encodeURI(ascii(x).replace(/[&?#=_]/g, ' ').trim().replace(/,\s*/g, '-').replace(/\s+/g, '+')), pair = (g, f) => (g || f ? `${plus(g)}${f ? `_${plus(f)}` : ''}` : '');
const sex = (q, m, f) => ({ male: m, female: f })[q.sex];
const BMD = { birth: 'Births', marriage: 'Marriages', death: 'Deaths' };

// full: the link already holds the search. Otherwise the site only has a form, and the app gives the words to copy.
// Link patterns for the sites below were checked against WikiTree Sourcer (MIT), which keeps them current.
export const SITES = {
  familysearch: { name: 'FamilySearch', regions: ['us', 'uk', 'poland', 'galicia', 'jewish', 'russia'], full: named, cost: 'free account', url: (q) => { const e = LIKE[q.record] || 'any', [sg, sf] = split(q.spouse), [fg, ff] = split(q.father), [mg, mf] = split(q.mother); return link('https://www.familysearch.org/en/search/record/results', { 'q.givenName': q.given, 'q.surname': q.surname, 'q.sex': sex(q, 'Male', 'Female'), ...(e !== 'birthLike' && q.born ? { 'q.birthLikeDate.from': q.born - 2, 'q.birthLikeDate.to': +q.born + 2 } : {}), [`q.${e}Date.from`]: q.from, [`q.${e}Date.to`]: q.to, [`q.${e}Place`]: q.place, 'q.spouseGivenName': sg, 'q.spouseSurname': sf, 'q.fatherGivenName': fg, 'q.fatherSurname': ff, 'q.motherGivenName': mg, 'q.motherSurname': mf }); } },
  'familysearch-text': { name: 'FamilySearch full text', regions: ['us', 'uk', 'poland', 'galicia', 'jewish', 'russia'], full: named, cost: 'free account', url: (q) => link('https://www.familysearch.org/en/search/full-text/results', { 'q.text': [q.given, q.surname].filter(Boolean).map((w) => `+${w}`).join(' ') }) },
  ancestry: { name: 'Ancestry', regions: ['us', 'uk', 'jewish'], full: named, cost: 'paid', url: (q) => {
    const at = (y, p) => (y || p ? `${y || ''}${p ? `_${plus(p)}` : ''}` : ''), e = { birth: 'birth', marriage: 'marriage', death: 'death', grave: 'death', census: 'residence' }[q.record];
    const o = { name: pair(q.given, q.surname), birth: q.born || '', ...(e ? { [e]: at(e === 'residence' ? '' : mid(q), q.place) } : {}), gender: sex(q, 'm', 'f'), spouse: pair(...split(q.spouse)), father: pair(...split(q.father)), mother: pair(...split(q.mother)) };
    const l = Object.entries(o).filter((x) => x[1]).map(([a, b]) => `${a}=${b}`).join('&'); return `https://www.ancestry.com/search/${l && `?${l}`}`; } },
  findagrave: { name: 'Find a Grave', regions: ['us', 'uk'], full: named, cost: 'free', url: (q) => { const d = ['death', 'grave'].includes(q.record) ? mid(q) : ''; return link('https://www.findagrave.com/memorial/search', { firstname: ascii(q.given), lastname: ascii(q.surname), birthyear: q.born, birthyearfilter: q.born ? '3' : '', deathyear: d, deathyearfilter: d ? String(reach(q, [3, 10])) : '' }); } },
  ellis: { name: 'Ellis Island passenger search', regions: ['us'], cost: 'free account', url: () => 'https://heritage.statueofliberty.org/passenger' },
  freebmd: { name: 'FreeBMD', regions: ['uk'], full: (q) => !!q.surname && !!BMD[q.record], cost: 'free', url: (q) => (BMD[q.record] && q.surname ? link('https://www.freebmd.org.uk/cgi/search.pl', { type: BMD[q.record], surname: ascii(q.surname), given: ascii(q.given), s_surname: q.record === 'marriage' ? ascii(split(q.spouse)[1]) : '', start: q.from, end: q.to }) : 'https://www.freebmd.org.uk/') },
  freecen: { name: 'FreeCEN', regions: ['uk'], cost: 'free', url: () => 'https://www.freecen.org.uk/' },
  freereg: { name: 'FreeREG', regions: ['uk'], cost: 'free', url: () => 'https://www.freereg.org.uk/' },
  gro: { name: 'General Register Office index', regions: ['uk'], full: (q) => !!q.surname && ['birth', 'death'].includes(q.record), cost: 'free account', url: (q) => (q.surname && ['birth', 'death'].includes(q.record) ? link('https://www.gro.gov.uk/gro/content/certificates/indexes_search.asp', { index: q.record === 'birth' ? 'EW_Birth' : 'EW_Death', Year: mid(q), Range: mid(q) ? String(reach(q, [1, 2])) : '', Surname: ascii(q.surname), Forename1: ascii(q.given).split(' ')[0], MothersSurname: q.record === 'birth' ? ascii(split(q.mother)[1]) : '', Gender: sex(q, 'M', 'F') }) : 'https://www.gro.gov.uk/gro/content/certificates/') },
  findmypast: { name: 'Findmypast', regions: ['uk'], full: named, cost: 'paid', url: (q) => { if (!named(q)) return 'https://www.findmypast.co.uk/search'; const y = mid(q), r = String(reach(q, [0, 1, 2, 5, 10, 20, 40])), born = q.record === 'birth' ? y : q.born; return link('https://www.findmypast.co.uk/search/results', { firstname: ascii(q.given), firstname_variants: q.given && 'true', lastname: ascii(q.surname), lastname_variants: q.surname && 'true', yearofbirth: born, yearofbirth_offset: born ? (q.record === 'birth' ? r : '2') : '', ...(y && q.record === 'death' ? { yearofdeath: y, yearofdeath_offset: r } : y && q.record !== 'birth' ? { eventyear: y, eventyear_offset: r } : {}), keywordsplace: ascii(q.place).replace(/,\s*United Kingdom$/i, ''), keywordsplace_proximity: q.place && '5' }); } },
  scotlandspeople: { name: 'ScotlandsPeople', regions: ['uk'], full: (q) => !!q.surname && !!(BMD[q.record] || q.record === 'census'), cost: 'free search, paid images', url: (q) => {
    if (!q.surname || !(BMD[q.record] || q.record === 'census')) return 'https://www.scotlandspeople.gov.uk/';
    const who = { surname: ascii(q.surname), surname_so: 'exact', forename: ascii(q.given), forename_so: 'starts', sex: sex(q, 'M', 'F') }, years = { from_year: q.from, to_year: q.to }, r = q.record, base = 'https://www.scotlandspeople.gov.uk/record-results?search_type=people';
    if (r === 'census') return link(base, { dl_cat: 'census', record_type: 'census', ...who });
    if (q.to && q.to < 1855) return link(base, { event: { birth: '(B OR C OR S)', marriage: 'M', death: 'D' }[r], 'record_type[0]': `opr_${r}s`, church_type: 'Old Parish Registers', dl_cat: 'church', dl_rec: { birth: 'church-births-baptisms', marriage: 'church-banns-marriages', death: 'church-deaths-burials' }[r], ...who, ...years }); // civil records start in 1855
    return link(base, { dl_cat: 'statutory', dl_rec: `statutory-${r}s`, record_type: `stat_${r}s`, ...who, ...years }); } },
  'tna-discovery': { name: 'The National Archives (UK)', regions: ['uk'], full: named, cost: 'free', url: (q) => link('https://discovery.nationalarchives.gov.uk/results/r', { _q: [q.given, q.surname].filter(Boolean).join(' ') }) },
  geneteka: { name: 'Geneteka', regions: ['poland', 'galicia'], full: (q) => named(q) && !!genetekaRegion(q.region || q.place), cost: 'free', url: (q) => { const w = genetekaRegion(q.region || q.place), b = { birth: 'B', marriage: 'S', death: 'D' }[q.record] || 'B'; return w ? link('https://geneteka.genealodzy.pl/index.php', { op: 'gt', lang: 'eng', bdm: b, w, rid: b, search_lastname: q.surname, search_name: q.given, search_lastname2: b === 'S' ? split(q.spouse)[1] : '', from_date: q.from, to_date: q.to }) : 'https://geneteka.genealodzy.pl/index.php?op=se&lang=eng'; } },
  szukaj: { name: 'Szukaj w Archiwach', regions: ['poland', 'galicia', 'jewish'], cost: 'free', url: () => 'https://www.szukajwarchiwach.gov.pl/en/wyszukiwarka' },
  poznan: { name: 'Poznań Project', regions: ['poland'], cost: 'free', url: () => 'https://poznan-project.psnc.pl/' },
  gesher: { name: 'Gesher Galicia', regions: ['galicia', 'jewish'], cost: 'free search', url: () => 'https://search.geshergalicia.org/' },
  jewishgen: { name: 'JewishGen', regions: ['jewish', 'galicia', 'russia'], cost: 'free account', url: () => 'https://www.jewishgen.org/databases/all/' },
  jri: { name: 'JRI-Poland', regions: ['jewish', 'poland', 'galicia'], cost: 'free', url: () => 'https://www.jri-poland.org/' },
  yadvashem: { name: 'Yad Vashem names database', regions: ['jewish'], full: named, cost: 'free', url: (q) => (named(q) ? link('https://collections.yadvashem.org/en/names/search-results', { s_last_name_search_en: ascii(q.surname), t_last_name_search_en: q.surname && 'yvSynonym', s_first_name_search_en: ascii(q.given), t_first_name_search_en: q.given && 'yvSynonym', s_year_birth_search: q.born, t_year_birth_search: q.born && 'rangeFive' }) : 'https://collections.yadvashem.org/en/names') },
  arolsen: { name: 'Arolsen Archives', regions: ['jewish', 'poland'], full: named, cost: 'free', url: (q) => link('https://collections.arolsen-archives.org/en/search', { s: [q.surname, q.given, q.born].filter(Boolean).map(ascii).join(' ') }) },
  yandex: { name: 'Yandex archive search', regions: ['russia', 'jewish'], cost: 'free', url: () => 'https://yandex.ru/archive/' },
  pamyat: { name: 'Pamyat Naroda', regions: ['russia'], full: (q) => cyrillic(q.surname), cost: 'free', url: (q) => (cyrillic(q.surname) ? link('https://pamyat-naroda.ru/heroes/', { last_name: q.surname, first_name: cyrillic(q.given) ? q.given : '', date_birth: q.born }) : 'https://pamyat-naroda.ru/') }, // it only understands Russian letters
};
const WHAT = { birth: 'Birth or baptism', marriage: 'Marriage', death: 'Death or burial', census: 'Census page', ship: 'Ship arrival', military: 'Military record', naturalization: 'Naturalization', grave: 'Gravestone', holocaust: 'Holocaust record', newspaper: 'Newspaper notice' };
const KEYS = ['surname', 'given', 'place', 'region', 'from', 'to', 'born', 'spouse', 'father', 'mother', 'sex', 'record'];
// A "-" leaves a filter out on purpose, even when the tree knows the answer.
export const cleanSearch = (q) => { const o = {}; for (const k of KEYS) { const v = String(q?.[k] ?? '').trim().slice(0, 160); if (!v || v === 'true') continue; if (v !== '-' && ['from', 'to', 'born'].includes(k)) { const y = /(?<!\d)(1\d{3}|20\d\d)(?!\d)/.exec(v); if (y) o[k] = y[1]; } else o[k] = v; } return o; };
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
// A link to a site's front door can be filled in. A link to one exact page is left alone.
export function siteKey(url) {
  let u; try { u = new URL(url); } catch { return null; }
  if (u.search) return null; const path = u.pathname.replace(/\/$/, '');
  return Object.keys(SITES).find((k) => { const home = SITES[k].url({}); return hostOf(home) === hostOf(url) && (/^(\/[a-z]{2})?(\/search)?$/.test(path) || new URL(home).pathname.replace(/\/$/, '') === path); }) || null;
}
export function fillIn(key, q) { const s = SITES[key], ready = typeof s.full === 'function' ? s.full(q) : !!s.full, url = s.url(q); return { key, site: s.name, url, cost: s.cost, ready, rules: whoMay(url).terms || '' }; }

export const titleFor = (record, who) => `${WHAT[record] || 'Record'}${who ? ` of ${who}` : ''}`;

// One record the family can fetch, with one or more sites to try. The tree fills in the links.
export function need(keys, q) {
  const list = String(keys).split(',').map((k) => k.trim()).filter(Boolean), who = [q.given, q.surname].filter((x) => x && x !== '-').join(' ');
  for (const k of list) if (!Object.hasOwn(SITES, k)) throw new Error(`Unknown site "${k}". Try: ${Object.keys(SITES).join(', ')}`);
  const record = q.record || q.event || '';
  return { op: 'task', kind: 'record', record, title: q.title || (who || !q.person ? titleFor(record, who) : ''), why: q.why || '', look: q.look || '', person: q.person, search: cleanSearch({ ...q, record }), places: list.map((key) => ({ key })) };
}
// The records that would move the tree on most, nearest generation first.
export function gaps(tree, limit = 12) {
  const out = [], seen = new Set(), todo = [[tree.root, 0]];
  while (todo.length) {
    const [id, g] = todo.shift(), p = tree.people[id]; if (!p || seen.has(id)) continue; seen.add(id);
    if (g > 0 && (p.given || p.surname)) { const has = (w) => Object.values(tree.sources).some((s) => s.people?.includes(id) && new RegExp(w, 'i').test(s.title)), living = tree.livingIds?.includes(id);
      const un = (x) => !tree.people[x]?.given && !tree.people[x]?.surname, missing = [un(p.father) && 'father', un(p.mother) && 'mother'].filter(Boolean);
      if (living) { if (missing.length) out.push({ person: id, generation: g, record: 'home', why: `May be living. Ask the family for the certificate that names the ${missing.join(' and ')}` }); }
      else if (missing.length) out.push({ person: id, generation: g, record: has('marriage|wedding') ? 'birth' : 'marriage', why: `Should name the ${missing.join(' and ')}` });
      else if (!p.sources?.length && p.certainty !== 'proven') out.push({ person: id, generation: g, record: 'birth', why: 'Nothing proves this person yet' }); }
    todo.push([p.father, g + 1], [p.mother, g + 1]);
  }
  return out.slice(0, limit);
}
