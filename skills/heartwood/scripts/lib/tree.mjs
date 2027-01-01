// The family tree itself: one plain object, changed only through apply().
import { basics, cleanSearch, fillIn, siteKey, SITES, titleFor } from './sites.mjs';
export const CERTAINTY = ['proven', 'likely', 'possible', 'told'];
const PERSON = ['given', 'surname', 'maiden', 'sex', 'birth', 'death', 'occupation', 'father', 'mother', 'spouses', 'note', 'certainty', 'sources', 'living', 'why', 'altNames', 'role', 'clue', 'seeking'];
const NOW = () => new Date().toISOString();

export const empty = (name = 'My family') => ({
  version: 1, name, root: null, sample: false, rev: 0,
  people: {}, stories: {}, famous: {}, sources: {}, tasks: {}, places: {}, plan: [], web: [], activity: [], regions: [],
  agent: { state: 'waiting', text: '', seen: null },
});

const slug = (s) => String(s || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/ł/g, 'l').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40);
export function newId(box, hint) {
  const base = slug(hint) || 'item';
  let id = base;
  for (let n = 2; Object.hasOwn(box, id) || ['__proto__', 'constructor', 'prototype'].includes(id); n++) id = `${base}-${n}`;
  return id;
}
export const yearOf = (d) => { const m = /(?<!\d)(1[0-9]{3}|20\d{2})(?!\d)/.exec(typeof d === 'object' ? d?.date || '' : d || ''); return m ? +m[1] : null; };
export const fullName = (p) => [p?.given, p?.surname].filter(Boolean).join(' ') || p?.role || 'Unknown';
export const safeUrl = (u) => { try { const x = new URL(u); return ['http:', 'https:'].includes(x.protocol) ? x.href : ''; } catch { return ''; } };

// The latest year this person can have been born, from their own record or from their children.
function bornBy(tree, id, seen = new Set()) {
  if (seen.has(id)) return null;
  seen.add(id);
  const p = tree.people[id], own = yearOf(p.birth);
  if (own) return own;
  const limits = Object.values(tree.people).filter((c) => c.father === id || c.mother === id).map((c) => bornBy(tree, c.id, seen)).filter(Boolean).map((y) => y - 15);
  if (yearOf(p.death)) limits.push(yearOf(p.death));
  return limits.length ? Math.min(...limits) : null;
}
// No death on record and no proof of a birth over 110 years ago: treat as living.
export function isLiving(tree, id, year = new Date().getFullYear()) {
  const p = tree.people[id];
  if (!p || p.living === false || (p.death && (p.death.date || p.death.place))) return false;
  if (p.living === true) return true;
  const b = bornBy(tree, id);
  return !b || year - b <= 110;
}

const text = (v, max = 4000) => (v == null ? v : String(v).slice(0, max));
function event(v) {
  if (v == null) return null;
  if (typeof v === 'string') return { date: text(v, 80) };
  const out = {};
  for (const k of ['date', 'place', 'region']) if (v[k]) out[k] = text(v[k], 160);
  for (const k of ['lat', 'lng']) if (v[k] !== '' && v[k] != null && Number.isFinite(+v[k])) out[k] = +v[k];
  if (Math.abs(out.lat) > 90 || Math.abs(out.lng) > 180) { delete out.lat; delete out.lng; }
  return Object.keys(out).length ? out : null;
}

// A picture is a file in the tree's folder. A credit and a source page say where it came from.
export function picture(v) {
  if (!v) return null;
  const file = String(typeof v === 'string' ? v : v.file || '');
  if (!/^(sample:)?[\p{L}\p{N}][\p{L}\p{N}._-]{0,120}$/u.test(file)) throw new Error('A picture needs the "file" name that "photos --get" or an upload gave you');
  return { file, caption: text(v.caption, 300) || '', credit: text(v.credit, 200) || '', source: v.source ? safeUrl(v.source) : '' };
}

function wouldLoop(tree, child, parent) {
  const todo = [parent], seen = new Set();
  while (todo.length) {
    const id = todo.pop();
    if (id === child) return true;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    todo.push(tree.people[id]?.father, tree.people[id]?.mother);
  }
  return false;
}

// Every problem throws, and nothing is half-applied: apply() works on a copy.
export function apply(tree, ops, who = 'agent') {
  const t = structuredClone(tree);
  const out = [];
  const need = (box, id, what) => { if (!Object.hasOwn(t[box], id)) throw new Error(`No ${what} with id "${id}"`); return t[box][id]; };
  const say = (kind, line, ref) => { t.activity.unshift({ at: NOW(), who, kind, text: text(line, 300), ref }); t.activity.length = Math.min(t.activity.length, 200); };
  const sources = (ids = []) => { for (const s of ids) need('sources', s, 'record'); return [...new Set(ids)]; };
  // Proof is a record, and a claim without one is only a lead.
  const grade = (c, ids) => {
    if (!CERTAINTY.includes(c)) c = who === 'user' ? 'told' : 'possible';
    if (who === 'agent' && c === 'proven' && !ids.length) return 'possible';
    return c;
  };

  for (const op of Array.isArray(ops) ? ops : [ops]) {
    switch (op.op) {
      case 'tree': if (op.name) t.name = text(op.name, 80); if (op.regions) t.regions = op.regions.map((r) => text(r, 30)).slice(0, 20);
        if (op.root) { need('people', op.root, 'person'); t.root = op.root; } break;
      case 'person': {
        const old = op.id && Object.hasOwn(t.people, op.id) ? t.people[op.id] : null;
        const id = old ? op.id : newId(t.people, op.id || fullName(op));
        const p = old ? { ...old } : { id, added: NOW(), by: who, spouses: [], sources: [] };
        for (const k of PERSON) {
          if (!(k in op)) continue;
          if (k === 'birth' || k === 'death') p[k] = event(op[k]);
          else if (k === 'father' || k === 'mother') p[k] = op[k] || null;
          else if (k === 'spouses' || k === 'altNames') p[k] = (op[k] || []).map((x) => text(x, 120));
          else if (k === 'sources') p.sources = sources(op.sources);
          else if (k === 'seeking') p.seeking = !!op.seeking;
          else if (k === 'living') p.living = op.living == null ? undefined : !!op.living;
          else if (k !== 'certainty') p[k] = text(op[k]);
        }
        if ('photo' in op) p.photo = picture(op.photo);
        // An outline keeps being looked for until it has a name.
        if (who === 'agent' && old && !('seeking' in op) && (p.given || p.surname)) p.seeking = false;
        const named = old && !old.given && !old.surname && (p.given || p.surname);
        p.certainty = grade(op.certainty ?? p.certainty, p.sources);
        t.people[id] = p;
        for (const k of ['father', 'mother']) if (p[k]) {
          need('people', p[k], 'person');
          if (wouldLoop(t, id, p[k])) throw new Error(`${fullName(p)} cannot be their own ancestor`);
          const a = yearOf(p.birth), b = yearOf(t.people[p[k]].birth);
          if (a && b && a - b < 12) throw new Error(`${fullName(t.people[p[k]])} (born ${b}) is too young to be a parent of ${fullName(p)} (born ${a})`);
        }
        for (const c of op.childOf ? [] : op.parentOf ? [].concat(op.parentOf) : []) {
          const child = need('people', c, 'person'), slot = op.as || (p.sex === 'female' ? 'mother' : p.sex === 'male' ? 'father' : child.father ? 'mother' : 'father');
          if (!['father', 'mother'].includes(slot)) throw new Error('"as" must be father or mother');
          if (child[slot] && child[slot] !== id) throw new Error(`${fullName(child)} already has a ${slot}: ${fullName(t.people[child[slot]])}. Change that link first.`);
          if (wouldLoop(t, c, id)) throw new Error(`${fullName(p)} cannot be their own ancestor`);
          const a = yearOf(child.birth), b = yearOf(p.birth);
          if (a && b && a - b < 12) throw new Error(`${fullName(p)} (born ${b}) is too young to be a parent of ${fullName(child)} (born ${a})`);
          child[slot] = id;
          if (!p.sex) p.sex = slot === 'father' ? 'male' : 'female';
        }
        for (const s of p.spouses) { const o = need('people', s, 'person'); if (!o.spouses.includes(id)) o.spouses.push(id); }
        if (who === 'agent') { p.review = true; if (named) p.named = NOW(); say('person', `${old && !named ? 'Updated' : 'Found'} ${fullName(p)}`, id); }
        if (!t.root) t.root = id;
        out.push(id); break;
      }
      case 'remove': {
        const box = op.kind || 'people';
        if (!['people', 'stories', 'famous', 'sources', 'tasks'].includes(box)) throw new Error('Cannot remove that');
        const gone = need(box, op.id, 'item');
        if (box === 'people' && op.id === t.root) throw new Error('This is the person the tree starts from');
        if (who === 'agent' && (gone.by === 'user' || !gone.review)) throw new Error('Only the family can remove this. Ask them.');
        delete t[box][op.id];
        if (box === 'people') {
          for (const p of Object.values(t.people)) { for (const k of ['father', 'mother']) if (p[k] === op.id) p[k] = null; p.spouses = p.spouses.filter((s) => s !== op.id); }
          for (const s of [...Object.values(t.stories), ...Object.values(t.sources)]) s.people = (s.people || []).filter((x) => x !== op.id);
          for (const f of Object.values(t.famous)) f.path = f.path.map((x) => (x.id === op.id ? { ...x, id: null } : x));
        }
        if (box === 'sources') for (const x of [...Object.values(t.people), ...Object.values(t.stories), ...Object.values(t.famous)]) x.sources = (x.sources || []).filter((s) => s !== op.id);
        break;
      }
      case 'review': { // only the family settles a find
        if (who !== 'user') throw new Error('Only the family can approve a find');
        const x = need(op.kind || 'people', op.id, 'item'); x.review = false; x.kept = NOW(); break;
      }
      case 'source': {
        const old = op.id && Object.hasOwn(t.sources, op.id) ? t.sources[op.id] : null;
        const id = old ? op.id : newId(t.sources, op.id || op.title);
        const s = { ...(old || { id, by: who, added: NOW(), people: [] }) };
        for (const k of ['title', 'archive', 'reference', 'date', 'language', 'original', 'translation', 'note', 'file', 'kind']) if (k in op) s[k] = text(op[k], k === 'original' || k === 'translation' ? 12000 : 500);
        if ('url' in op) s.url = safeUrl(op.url);
        if ('photo' in op) s.photo = picture(op.photo);
        if (op.people) s.people = op.people.map((p) => need('people', p, 'person').id);
        if (!s.title) throw new Error('A record needs a title');
        if (!s.url && !s.file && !s.reference) throw new Error(`"${s.title}" needs a url, a file or an archive reference, so the family can check it`);
        t.sources[id] = s; if (who === 'agent') s.review = true;
        if (!old && who === 'agent') say('source', `Read ${s.title}`, id);
        out.push(id); break;
      }
      case 'story': case 'famous': {
        const box = op.op === 'story' ? 'stories' : 'famous';
        const old = op.id && Object.hasOwn(t[box], op.id) ? t[box][op.id] : null;
        const id = old ? op.id : newId(t[box], op.id || op.title || op.name);
        const x = { ...(old || { id, by: who, added: NOW(), people: [], sources: [], path: [] }) };
        for (const k of ['title', 'text', 'year', 'place', 'name', 'known', 'relation', 'years']) if (k in op) x[k] = text(op[k], k === 'text' ? 8000 : 300);
        if (op.people) x.people = op.people.map((p) => need('people', p, 'person').id);
        if (op.sources) x.sources = sources(op.sources);
        if (op.images) x.images = op.images.slice(0, 12).map(picture).filter(Boolean);
        if ('photo' in op) x.photo = picture(op.photo);
        if (op.path) x.path = op.path.map((s) => ({ id: s.id ? need('people', s.id, 'person').id : null, name: text(s.name || (s.id ? fullName(t.people[s.id]) : 'Unknown'), 120), certainty: grade(s.certainty, s.sources ? sources(s.sources) : []), note: text(s.note, 200) }));
        x.certainty = grade(op.certainty ?? x.certainty, x.sources);
        if (box === 'famous') {
          if (!x.name || x.path.length < 2) throw new Error('A famous relative needs a name and the whole path of people that connects them');
          // A chain is only as strong as its weakest link.
          const weak = ['proven', 'likely', 'told', 'possible'];
          x.certainty = weak[Math.max(...[x, ...x.path].map((s) => weak.indexOf(s.certainty)))];
        } else if (!x.title || !x.text) throw new Error('A story needs a title and text');
        t[box][id] = x; if (who === 'agent') x.review = true;
        if (!old && who === 'agent') say(op.op, box === 'famous' ? `Found a link to ${x.name}` : `Wrote “${x.title}”`, id);
        out.push(id); break;
      }
      case 'place': { // what a town looked like, and a line or two about it
        const key = text(op.place, 160); if (!key || ['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('A place needs its name, as written in the tree');
        const x = { ...(Object.hasOwn(t.places ||= {}, key) ? t.places[key] : {}) }; if ('text' in op) x.text = text(op.text, 800); if ('photo' in op) x.photo = picture(op.photo); t.places[key] = x; break;
      }
      case 'plan': // the whole plan, in order
        t.plan = (op.steps || []).slice(0, 40).map((s, i) => ({ id: s.id || `step-${i + 1}`, title: text(s.title, 160), why: text(s.why, 300), state: ['done', 'doing', 'next', 'skipped'].includes(s.state) ? s.state : 'next', result: text(s.result, 300), region: text(s.region, 30) })); break;
      case 'step': { const s = t.plan.find((x) => x.id === op.id); if (!s) throw new Error(`No step "${op.id}" in the plan`);
        if (op.state) { if (!['done', 'doing', 'next', 'skipped'].includes(op.state)) throw new Error('A step is done, doing, next or skipped'); s.state = op.state; } if ('result' in op) s.result = text(op.result, 300); break; }
      case 'order': if (Array.isArray(op.ids)) t.plan.sort((a, b) => op.ids.indexOf(a.id) - op.ids.indexOf(b.id)); break;
      case 'task': {
        const old = op.id && Object.hasOwn(t.tasks, op.id) ? t.tasks[op.id] : null;
        if (!old && !op.title && op.search && op.person) op.title = titleFor(op.record, fullName(need('people', op.person, 'person')));
        const id = old ? op.id : newId(t.tasks, op.id || op.title);
        const k = { ...(old || { id, by: who, added: NOW(), state: 'open', files: [] }) };
        for (const f of ['title', 'why', 'site', 'kind', 'question', 'person', 'look', 'answer', 'record', 'result', 'problem']) if (f in op) k[f] = text(op[f], f === 'answer' ? 20000 : 600);
        if ('url' in op) k.url = safeUrl(op.url);
        if (k.person) need('people', k.person, 'person');
        if (op.found) k.found = sources(op.found);
        if (op.places) k.places = op.places.slice(0, 6).map((p) => (p.key && Object.hasOwn(SITES, p.key) ? fillIn(p.key, {}) : { site: text(p.site, 80), url: safeUrl(p.url), cost: text(p.cost, 60) || '', ready: !!p.ready, rules: p.rules ? safeUrl(p.rules) : '' })).filter((p) => p.url);
        if (op.search) k.search = { ...(k.search || {}), ...cleanSearch(op.search) };
        if (op.fields) k.fields = op.fields.slice(0, 12).map(([a, b]) => [text(a, 60), text(b, 160)]);
        if (op.state) { if (!['open', 'sent', 'reading', 'again', 'done', 'skipped'].includes(op.state)) throw new Error('A task is open, sent, reading, again, done or skipped'); if (op.state === 'again' && !(op.problem || k.problem)) throw new Error('Say what was wrong in "problem", so the family can fix it'); k.state = op.state; if (op.state === 'sent') k.problem = ''; }
        if (op.file && who === 'user') k.files = [...k.files, text(op.file, 200)];
        if (!k.title) throw new Error('A task needs a title');
        t.tasks[id] = k; out.push(id); break;
      }
      case 'web': // what Context.dev searched or read, so the family can watch
        (t.web ||= []).unshift({ at: NOW(), kind: op.kind === 'search' ? 'search' : 'read', text: text(op.text, 200), url: op.url ? safeUrl(op.url) : '' }); t.web.length = Math.min(t.web.length, 150); t.webCount = (t.webCount || 0) + 1; break;
      case 'unfile': { const k = need('tasks', op.id, 'task'); k.files = k.files.filter((f) => f !== op.file); if (!k.files.length && k.state === 'sent') k.state = 'open'; break; }
      case 'say': t.agent = { ...t.agent, state: op.state || 'working', text: text(op.text, 200) }; if (op.log !== false && op.text) say('say', op.text); break;
      default: throw new Error(`Unknown op "${op.op}"`);
    }
  }
  fillLinks(t); t.rev += 1;
  return { tree: t, ids: out };
}

// What to search for: what the agent asked, then whatever the tree knows about the person.
function searchFor(t, k) {
  const q = { ...(k.search || {}) };
  if (!k.search) for (const [a, b] of k.fields || []) { const f = { Surname: 'surname', 'First name': 'given', Place: 'place' }[a]; if (f) q[f] = b; if (a === 'Years') { const y = b.match(/\d{4}/g) || []; q.from = y[0]; q.to = y[1] || y[0]; } }
  q.record ||= k.record || '';
  const p = k.person && t.people[k.person], sure = (x) => x && x.certainty !== 'possible';
  if (p && !isLiving(t, k.person)) {
    const kin = (id) => { const x = id && t.people[id]; return sure(x) && !isLiving(t, id) ? [x.given, x.maiden || x.surname].filter(Boolean).join(' ') : ''; }, set = (key, v) => { if (!q[key] && v) q[key] = String(v); };
    const born = yearOf(p.birth), died = yearOf(p.death), give = sure(p) ? 2 : 5; // a guess gets a wider range
    set('given', p.given); set('surname', p.maiden || p.surname); set('sex', p.sex); if (sure(p)) set('born', born);
    if (q.record === 'birth') { if (!q.from && !q.to && born) { q.from = String(born - give); q.to = String(born + give); } set('place', p.birth?.place); }
    if (['death', 'grave'].includes(q.record)) { if (!q.from && !q.to && died) { q.from = String(died - give); q.to = String(died + give); } set('place', p.death?.place); }
    set('father', kin(p.father)); set('mother', kin(p.mother)); if (q.record !== 'birth' && p.spouses?.length === 1) set('spouse', kin(p.spouses[0]));
  }
  for (const key of Object.keys(q)) if (!q[key] || q[key] === '-') delete q[key];
  return q;
}
// Keeps every open link filled in, so it gets better as the tree learns more.
export function fillLinks(t) {
  for (const k of Object.values(t.tasks || {})) {
    if (!k.places?.length || !['open', 'again', 'sent'].includes(k.state)) continue;
    const q = searchFor(t, k); if (k.search) k.fields = basics(q);
    k.places = k.places.map((p) => { const key = p.key || siteKey(p.url); return key && Object.hasOwn(SITES, key) ? { ...fillIn(key, q), site: p.site || SITES[key].name } : p; });
  }
  return t;
}

// A copy that is safe to hand to other people.
export function withoutLiving(tree) {
  const t = structuredClone(tree);
  const hide = new Set(Object.keys(t.people).filter((id) => isLiving(tree, id)));
  for (const id of hide) { const p = t.people[id]; const blank = !p.given && !p.surname; t.people[id] = { id, given: blank ? '' : 'Living', surname: '', role: blank ? 'Not found yet' : undefined, sex: p.sex, father: p.father, mother: p.mother, spouses: p.spouses, sources: [], certainty: p.certainty, hidden: true }; }
  const touches = (x) => (x.people || []).some((p) => hide.has(p));
  const names = [...hide].map((id) => fullName(tree.people[id])).filter((n) => n.includes(' ')).map((n) => n.toLowerCase());
  const mentions = (x) => names.some((n) => JSON.stringify(x).toLowerCase().includes(n));
  for (const box of ['stories', 'sources']) for (const [id, x] of Object.entries(t[box])) if (touches(x) || mentions(x)) delete t[box][id];
  for (const [id, f] of Object.entries(t.famous)) { f.path = f.path.map((s) => (hide.has(s.id) ? { ...s, name: 'Living', note: '' } : s)); if (mentions(f)) delete t.famous[id]; }
  for (const x of [...Object.values(t.people), ...Object.values(t.famous), ...Object.values(t.stories)]) x.sources = (x.sources || []).filter((s) => t.sources[s]);
  for (const p of Object.values(t.people)) if (mentions(p)) { delete p.note; delete p.why; }
  for (const s of Object.values(t.sources)) { delete s.file; if (!s.photo?.source) delete s.photo; }
  // A family's own photos can show living people. Only published pictures go along.
  for (const x of Object.values(t.stories)) x.images = (x.images || []).filter((i) => i.source);
  for (const x of Object.values(t.places || {})) if (!x.photo?.source) delete x.photo;
  Object.assign(t, { tasks: {}, web: [], webCount: 0, plan: [], activity: [], agent: { state: 'off', text: '' } });
  return t;
}
