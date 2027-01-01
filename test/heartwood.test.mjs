import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { apply, empty, isLiving, withoutLiving } from '../skills/heartwood/scripts/lib/tree.mjs';
import { readGedcom, writeGedcom } from '../skills/heartwood/scripts/lib/gedcom.mjs';
import { crawlDelay, gaps, mayRead, need, robotsAllow, robotsSay, SITES, whoMay } from '../skills/heartwood/scripts/lib/sites.mjs';
import { findPhotos, getPhoto } from '../skills/heartwood/scripts/lib/photos.mjs';
import { sampleTree } from '../skills/heartwood/scripts/lib/sample.mjs';
import { startServer } from '../skills/heartwood/scripts/server.mjs';

const grow = (ops, who = 'user', t = empty()) => apply(t, ops, who).tree;
const base = () => grow([{ op: 'person', id: 'me', given: 'Ann', surname: 'Lee', birth: { date: '1990' } }, { op: 'person', id: 'dad', given: 'Bo', surname: 'Lee', birth: { date: '1960' }, parentOf: 'me', as: 'father' }]);

test('parents link up and the first person is the root', () => { const t = base(); assert.equal(t.root, 'me'); assert.equal(t.people.me.father, 'dad'); assert.equal(t.people.dad.sex, 'male'); });
test('nobody is their own ancestor, or a parent too young', () => {
  assert.throws(() => grow({ op: 'person', id: 'dad', father: 'me' }, 'agent', base()), /own ancestor/);
  assert.throws(() => grow({ op: 'person', given: 'Kid', birth: { date: '1985' }, parentOf: 'me', as: 'mother' }, 'agent', base()), /too young/);
  assert.throws(() => grow({ op: 'person', given: 'Other', parentOf: 'me', as: 'father' }, 'agent', base()), /already has a father/);
});
test('a failed batch changes nothing', () => { const t = base(), n = JSON.stringify(t); assert.throws(() => apply(t, [{ op: 'person', given: 'X' }, { op: 'nope' }], 'agent')); assert.equal(JSON.stringify(t), n); });
test('the agent cannot call something proven without a record', () => {
  let t = grow({ op: 'person', id: 'gran', given: 'Cy', certainty: 'proven', parentOf: 'dad', as: 'mother' }, 'agent', base());
  assert.equal(t.people.gran.certainty, 'possible'); assert.equal(t.people.gran.review, true);
  t = grow([{ op: 'source', id: 'r', title: 'Census', url: 'https://example.org/1' }, { op: 'person', id: 'gran', certainty: 'proven', sources: ['r'] }], 'agent', t); assert.equal(t.people.gran.certainty, 'proven');
});
test('a record needs somewhere to check it, and links must be web links', () => { assert.throws(() => grow({ op: 'source', title: 'x' }, 'agent'), /needs a url/); assert.throws(() => grow({ op: 'source', title: 'x', url: 'javascript:alert(1)' }, 'agent'), /needs a url/); });
test('only the family approves, and the agent cannot remove what the family added', () => { assert.throws(() => grow({ op: 'review', id: 'me' }, 'agent', base()), /Only the family/); assert.throws(() => grow({ op: 'remove', id: 'dad' }, 'agent', base()), /Only the family/); });
test('a famous link is as weak as its weakest step', () => { const t = grow({ op: 'famous', name: 'Z', certainty: 'proven', path: [{ id: 'me', certainty: 'told' }, { name: 'Q', certainty: 'possible' }] }, 'agent', base()); assert.equal(Object.values(t.famous)[0].certainty, 'possible'); assert.throws(() => grow({ op: 'famous', name: 'Z' }, 'agent', base()), /whole path/); });
test('living: unknown counts as living, old parents do not', () => {
  const t = grow([{ op: 'person', id: 'a', given: 'A' }, { op: 'person', id: 'k', given: 'K', birth: { date: '1900' }, father: 'a' }, { op: 'person', id: 'd', given: 'D', death: { date: '1999' } }, { op: 'person', id: 'dp', given: 'DP', parentOf: 'd', as: 'mother' }]);
  assert.equal(isLiving(t, 'a', 2026), false); assert.equal(isLiving(grow({ op: 'person', id: 'x', given: 'X' }), 'x'), true); assert.equal(isLiving(t, 'd', 2026), false); assert.equal(isLiving(t, 'dp', 2026), true);
});
test('a shared copy holds no living names', () => { const t = grow([{ op: 'person', id: 'old', given: 'Old', surname: 'One', birth: { date: '1850' }, note: 'Ann Lee has the photo' }, { op: 'story', title: 'S', text: 'Told by Ann Lee', certainty: 'told' }], 'user', base()); const out = JSON.stringify(withoutLiving(t)) + writeGedcom(withoutLiving(t)); assert.doesNotMatch(out, /Ann|Bo\b/); assert.match(out, /Old/); });
test('GEDCOM goes out and comes back', () => { const t = sampleTree(), list = readGedcom(writeGedcom(t)); assert.equal(list.length, Object.keys(t.people).length); const s = list.find((p) => p.given === 'Stanisław'); assert.equal(s.surname, 'Wrona'); assert.equal(list.find((p) => p.ref === s.father).given, 'Jan'); assert.equal(list.find((p) => p.ref === s.mother).given, 'Agnieszka'); });
test('GEDCOM: siblings without named parents stay together', () => { const l = readGedcom('0 @A@ INDI\n1 NAME A /X/\n0 @B@ INDI\n1 NAME B /X/\n0 @F@ FAM\n1 CHIL @A@\n1 CHIL @B@\n0 TRLR'); assert.equal(l.length, 3); assert.ok(l[0].father); assert.equal(l[0].father, l[1].father); });
test('the example follows its own rules', () => { const t = sampleTree(); for (const p of Object.values(t.people)) for (const k of ['father', 'mother']) if (p[k] && t.people[p[k]].birth) assert.ok(+p.birth.date - +t.people[p[k]].birth.date >= 15, `${p.id} ${k}`); for (const f of Object.values(t.famous)) for (const s of f.path) assert.ok(t.people[s.id]); });
test('sites for people only stay closed', () => { for (const u of ['https://www.familysearch.org/x', 'https://geneteka.genealodzy.pl/', 'https://www.ancestry.co.uk/', 'https://www.freebmd.org.uk/', 'https://search.geshergalicia.org/']) assert.equal(whoMay(u).who, 'person', u); assert.equal(whoMay('https://archive.org/details/x').who, 'program'); assert.equal(whoMay('https://notfamilysearch.org/').who, 'unknown'); });
test('robots.txt', () => { const r = 'User-agent: bad\nDisallow: /\n\nUser-agent: *\nDisallow: /cgi/\nAllow: /cgi/ok\nDisallow: /*?q='; assert.equal(robotsAllow(r, '/a'), true); assert.equal(robotsAllow(r, '/cgi/x'), false); assert.equal(robotsAllow(r, '/cgi/ok/1'), true); assert.equal(robotsAllow(r, '/s?q=1'), false); assert.equal(robotsAllow('', '/'), true); });
const linkTo = (key, q, t = base()) => Object.values(grow([need(key, q)], 'agent', t).tasks)[0].places[0];
test('every site builds a safe link, with or without something to search for', () => { for (const k of Object.keys(SITES)) for (const record of ['birth', 'marriage', 'death', 'census', 'ship', '']) for (const q of [{}, { surname: 'Żak & Co', given: 'Jan=1', place: 'Kraków, Małopolskie', from: '1880', to: '1890', spouse: 'Ewa #Lis', born: '1860' }]) { const p = linkTo(k, { ...q, record }); assert.match(p.url, /^https:\/\//, k); assert.doesNotMatch(p.url, /undefined|null|NaN|#/, k); if (!q.surname) assert.equal(p.ready, false, k); } });
test('search links carry every filter', () => {
  const q = { given: 'Chaja', surname: 'Roth', place: 'Brody', from: '1890', to: '1900', born: '1873', spouse: 'Abraham Halpern', father: 'Leib Roth', mother: 'Ester Blum', sex: 'female', record: 'marriage' }, get = (k, x = {}) => new URL(linkTo(k, { ...q, ...x }).url).searchParams;
  const fs = get('familysearch'); assert.deepEqual(['q.givenName', 'q.surname', 'q.sex', 'q.marriageLikeDate.from', 'q.marriageLikeDate.to', 'q.marriageLikePlace', 'q.birthLikeDate.from', 'q.spouseSurname', 'q.fatherGivenName', 'q.motherSurname'].map((k) => fs.get(k)), ['Chaja', 'Roth', 'Female', '1890', '1900', 'Brody', '1871', 'Halpern', 'Leib', 'Blum']);
  const an = linkTo('ancestry', q).url; for (const x of ['name=Chaja_Roth', 'birth=1873', 'marriage=1895_Brody', 'spouse=Abraham_Halpern', 'mother=Ester_Blum', 'gender=f']) assert.ok(an.includes(x), x);
  assert.equal(get('geneteka', { region: 'małopolskie' }).get('search_lastname2'), 'Halpern'); assert.equal(linkTo('geneteka', q).ready, false, 'no province, no search');
  assert.equal(get('scotlandspeople', { from: '1800', to: '1820' }).get('dl_rec'), 'church-banns-marriages'); assert.equal(get('scotlandspeople').get('record_type'), 'stat_marriages');
  assert.equal(get('freebmd').get('type'), 'Marriages'); assert.equal(linkTo('gro', q).ready, false); assert.equal(get('gro', { record: 'birth' }).get('MothersSurname'), 'Blum');
  assert.equal(linkTo('pamyat', q).ready, false); assert.equal(get('pamyat', { surname: 'Соколов' }).get('last_name'), 'Соколов');
});
test('links fill in from the tree, keep up with it, and leave living people out', () => {
  let t = grow([{ op: 'person', id: 'gg', given: 'Jan', surname: 'Wrona', sex: 'male', birth: { date: '1870', place: 'Tarnów' }, death: { date: '1922' } }, { op: 'person', id: 'old', given: 'Maciej', surname: 'Wrona', death: { date: '1900' }, certainty: 'likely' }, { op: 'person', id: 'maybe', given: 'Ewa', surname: 'Lis', death: { date: '1901' }, certainty: 'possible' }, { op: 'person', id: 'alive', given: 'Eva', surname: 'Stern', birth: { date: '1990' } }], 'agent', base());
  t = grow({ op: 'task', id: 'k', title: 'Birth of Jan', record: 'birth', person: 'gg', places: [{ site: 'FamilySearch', url: 'https://www.familysearch.org/en/search/' }, { site: 'One page', url: 'https://www.familysearch.org/ark:/61903/1' }] }, 'agent', t);
  const at = () => new URL(t.tasks.k.places[0].url).searchParams; assert.equal(at().get('q.surname'), 'Wrona'); assert.equal(at().get('q.birthLikeDate.from'), '1865', 'a guess gets a wider range'); assert.equal(at().get('q.birthLikePlace'), 'Tarnów'); assert.equal(t.tasks.k.places[1].url, 'https://www.familysearch.org/ark:/61903/1');
  t = grow({ op: 'person', id: 'gg', certainty: 'likely', father: 'old', mother: 'maybe', spouses: ['alive'] }, 'agent', t); assert.equal(at().get('q.birthLikeDate.from'), '1868'); assert.equal(at().get('q.fatherGivenName'), 'Maciej'); assert.equal(at().get('q.motherSurname'), null, 'a guess is not a filter');
  t = grow([{ ...need('familysearch', { person: 'gg', record: 'marriage', given: '-' }), id: 'm' }], 'agent', t); const m = new URL(t.tasks.m.places[0].url).searchParams; assert.equal(t.tasks.m.title, 'Marriage of Jan Wrona'); assert.equal(m.get('q.givenName'), null); assert.equal(m.get('q.surname'), 'Wrona'); assert.equal(m.get('q.spouseSurname'), null);
  t = grow([{ ...need('familysearch', { person: 'alive', record: 'birth' }), id: 'l' }], 'agent', t); assert.equal(t.tasks.l.places[0].ready, false); assert.doesNotMatch(t.tasks.l.places[0].url, /Stern/);
});

test('only allowed: permits, AI agents named in robots.txt, and slow sites', () => {
  for (const u of ['https://www.loc.gov/item/1', 'https://catalog.archives.gov/id/1', 'https://www.familysearch.org/', 'not a link']) assert.equal(mayRead(u).ok, false, u);
  assert.equal(mayRead('https://1950census.archives.gov/').ok, true); assert.equal(mayRead('https://someones-family-blog.example/').ok, true);
  assert.equal(robotsSay('User-agent: *\nAllow: /\n\nUser-agent: Claude-User\nDisallow: /', '/a'), false); assert.equal(robotsSay('User-agent: *\nDisallow: /cgi/', '/a'), true);
  assert.equal(crawlDelay('User-agent: x\nCrawl-delay: 9\nUser-agent: *\nCrawl-delay: 120'), 120);
});
test('checklist: a record with several sites, a retry with a reason, and a result', () => {
  let t = grow([need('gesher,jri', { given: 'Chaja', surname: 'Roth', record: 'marriage', person: 'me' })], 'agent', base()); const [k] = Object.values(t.tasks);
  assert.equal(k.title, 'Marriage of Chaja Roth'); assert.deepEqual(k.places.map((p) => p.site), ['Gesher Galicia', 'JRI-Poland']); assert.throws(() => need('nowhere', {}), /Unknown site/);
  assert.throws(() => grow({ op: 'task', id: k.id, state: 'again' }, 'agent', t), /what was wrong/); t = grow({ op: 'task', id: k.id, state: 'again', problem: 'The left edge is cut off' }, 'agent', t);
  t = grow({ op: 'task', id: k.id, state: 'sent', file: 'a.jpg' }, 'user', t); assert.equal(t.tasks[k.id].problem, ''); t = grow({ op: 'unfile', id: k.id, file: 'a.jpg' }, 'user', t); assert.equal(t.tasks[k.id].state, 'open');
  assert.throws(() => grow({ op: 'task', id: k.id, state: 'done', found: ['nope'] }, 'agent', t), /No record/);
});
test('gaps: nearest people first, and a living person is a question for the family', () => { const t = base(); t.livingIds = ['me', 'dad']; const l = gaps(t); assert.equal(l[0].person, 'dad'); assert.equal(l[0].record, 'home'); });
test('outlines: a role is enough, they stay unproven, and naming one keeps the same person', () => {
  let t = grow([{ op: 'person', id: 'x', role: 'Dad’s mother', parentOf: 'dad', as: 'mother', seeking: true }], 'user', base()); assert.equal(t.people.x.seeking, true); t.livingIds = [];
  assert.ok(gaps(t).some((g) => g.person === 'dad'), 'an outline is still a gap'); assert.ok(!gaps(t).some((g) => g.person === 'x'));
  t = grow({ op: 'person', id: 'x', clue: 'She lived in Leeds' }, 'agent', t); assert.equal(t.people.x.seeking, true); assert.match(JSON.stringify(withoutLiving(t)), /Not found yet/); assert.doesNotMatch(JSON.stringify(withoutLiving(t)), /Leeds|Dad’s/);
  t = grow({ op: 'person', id: 'x', given: 'Ada', surname: 'Hill' }, 'agent', t); assert.equal(t.people.x.seeking, false); assert.equal(t.people.dad.mother, 'x'); assert.ok(t.people.x.named);
});
test('while you were away: only what the agent found since the page closed', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hw-')); writeFileSync(join(dir, 'visit.json'), JSON.stringify({ left: Date.now() - 36e5 })); const t = grow([{ op: 'person', id: 'late', given: 'Late', parentOf: 'me', as: 'mother' }], 'agent', base()); writeFileSync(join(dir, 'tree.json'), JSON.stringify(t));
  const s = await startServer(dir); try { const r = await fetch(`http://127.0.0.1:${s.port}/api/events?k=${s.token}`), { value } = await r.body.getReader().read(); assert.deepEqual(JSON.parse(new TextDecoder().decode(value).slice(6)).away, ['late']); } finally { s.stop(); }
});
test('pictures: only real file names, and only published ones are shared', () => {
  assert.throws(() => grow({ op: 'story', title: 'a', text: 'b', images: [{ file: '../../x.png' }] }), /picture needs/);
  assert.throws(() => grow({ op: 'place', place: '__proto__', text: 'x' }), /needs its name/);
  const t = grow([{ op: 'story', title: 'a', text: 'b', images: [{ file: 'own.jpg' }, { file: 'pub.jpg', credit: 'X', source: 'https://commons.wikimedia.org/x' }] }, { op: 'place', place: 'Brody', photo: { file: 'town.jpg' } }, { op: 'person', id: 'l', given: 'Liv', photo: 'face.jpg' }]);
  const out = JSON.stringify(withoutLiving(t));
  assert.match(out, /pub\.jpg/); assert.doesNotMatch(out, /own\.jpg|town\.jpg|face\.jpg/);
});
test('photo search: busy is never read as nothing found, and only free pictures count', async () => {
  const page = (title, lic) => ({ index: 1, title: `File:${title}.jpg`, imageinfo: [{ width: 900, height: 600, mime: 'image/jpeg', thumburl: 'https://thumb.wikimedia.org/a.jpg', descriptionurl: 'https://commons.wikimedia.org/a', extmetadata: { LicenseShortName: { value: lic }, Artist: { value: '<b>Ann</b>' } } }] });
  let n = 0; const fake = async () => ({ ok: true, json: async () => (++n < 3 ? { error: { info: 'busy' } } : { query: { pages: [page('A', 'Public domain'), page('B', 'Fair use')] } }) });
  assert.deepEqual((await findPhotos('x', { fetchImpl: fake, pause: 1 })).map((p) => [p.title, p.by]), [['A', 'Ann']]);
  await assert.rejects(findPhotos('x', { fetchImpl: async () => ({ ok: true, json: async () => ({ error: { info: 'busy' } }) }), pause: 1 }), /busy/);
  await assert.rejects(getPhoto('https://evil.example/a.jpg'), /Only pictures/);
});
test('server: hold, send, wait, push, and the locks', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hw-')), s = await startServer(dir, { keyFile: join(dir, 'key', '.env') }), url = `http://127.0.0.1:${s.port}`;
  const call = async (p, body, headers = {}) => { const r = await fetch(url + p, { method: body === undefined ? 'GET' : 'POST', headers: { 'x-heartwood': s.token, ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
  try {
    assert.equal((await fetch(`${url}/api/state`)).status, 401);
    assert.equal((await call('/api/state', undefined, { origin: 'https://evil.example' })).status, 403);
    assert.equal(await new Promise((ok) => request({ port: s.port, host: '127.0.0.1', path: '/api/state', headers: { host: 'evil.example' } }, (r) => { r.resume(); ok(r.statusCode); }).end()), 403);
    assert.equal(await new Promise((ok) => request({ port: s.port, host: '127.0.0.1', path: '/../scripts/server.mjs' }, (r) => { r.resume(); ok(r.statusCode); }).end()), 404);
    const add = await call('/api/user', { ops: [{ op: 'person', given: 'Ida', surname: 'Roth' }], tell: { type: 'person', label: 'Ida Roth' } }); const [id] = add.body.ids;
    assert.deepEqual((await call('/api/agent/next?wait=0')).body.events, [], 'held things stay here until they are sent');
    const waiting = call('/api/agent/next?wait=5'); await new Promise((r) => setTimeout(r, 60)); assert.equal((await call('/api/state')).body.listening, true); await call('/api/send', {});
    const { events } = (await waiting).body; assert.equal(events.length, 1); assert.equal(events[0].people[0].given, 'Ida');
    await call('/api/agent/push', { ops: [{ op: 'person', given: 'Max', surname: 'Roth', parentOf: id, as: 'father' }] }); assert.ok((await call('/api/state')).body.people[id].father);
    assert.equal((await call('/api/agent/push', { ops: [{ op: 'x' }] })).status, 400);
    const up = await call('/api/upload', 'hello', { 'x-name': encodeURIComponent('../../evil.html') }); assert.match(up.body.file, /evil\.html$/); assert.equal(readdirSync(join(dir, 'files')).length, 1);
    const f = await fetch(`${url}/api/file/${up.body.file}?k=${s.token}`); assert.equal(f.headers.get('content-type'), 'application/octet-stream');
    await call('/api/key', { key: 'ctx_test_12345' }); assert.match(readFileSync(join(dir, 'key', '.env'), 'utf8'), /ctx_test/); assert.doesNotMatch(JSON.stringify((await call('/api/state')).body), /ctx_test/);
  } finally { s.stop(); }
});
test('server: a GEDCOM import keeps the links, and the tree survives a restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'hw-')); let s = await startServer(dir); const go = (p, body, h = {}) => fetch(`http://127.0.0.1:${s.port}${p}`, { method: body ? 'POST' : 'GET', headers: { 'x-heartwood': s.token, ...h }, body }).then((r) => r.json());
  const r = await go('/api/upload', writeGedcom(sampleTree()), { 'x-name': 'family.ged' }); assert.equal(r.skipped, 0); s.stop(); s = await startServer(dir);
  const t = await go('/api/state'); assert.equal(Object.keys(t.people).length, Object.keys(sampleTree().people).length); assert.equal(Object.values(t.people).filter((p) => p.father).length, Object.values(sampleTree().people).filter((p) => p.father).length); s.stop();
});
