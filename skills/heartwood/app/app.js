// The creator. Everything from records or the web is set as text, never as HTML.
const NS = 'http://www.w3.org/2000/svg';
const put = (el, kids) => { for (const k of kids.flat(9)) if (k != null && k !== false) el.append(k.nodeType ? k : String(k)); return el; };
const set = (el, a) => { for (const [k, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x); else if (k in el && ['value', 'checked', 'disabled', 'hidden'].includes(k)) el[k] = v; else el.setAttribute(k, v === true ? '' : v); } return el; };
const h = (tag, a, ...kids) => put(set(document.createElement(tag), a), kids);
const s = (tag, a, ...kids) => put(set(document.createElementNS(NS, tag), a), kids);
const $ = (q, r = document) => r.querySelector(q);

const shared = $('#shared') ? JSON.parse($('#shared').textContent) : null;
const readonly = !!shared;
const fromHash = new URLSearchParams(location.hash.slice(1)).get('k');
if (fromHash) { try { sessionStorage.setItem('k', fromHash); } catch {} history.replaceState(null, '', location.pathname); }
let KEY = fromHash; try { KEY ||= sessionStorage.getItem('k'); } catch {}

const api = async (path, body, headers) => {
  const r = await fetch(path, { method: body === undefined ? 'GET' : 'POST', headers: { 'x-heartwood': KEY, ...headers }, body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body) });
  const j = await r.json().catch(() => ({ error: 'The creator stopped. Ask your agent to open it again.' }));
  if (!r.ok) { toast(j.error); throw new Error(j.error); }
  return j;
};
let toastTimer; const toast = (t) => { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3600); };

// ---------- state ----------
let T = null, MAP = null, seen = null, fresh = new Set();
const ui = { view: 'rings', tab: 'plan', person: null, add: null, colour: 'line', menu: false, key: false, step: 0, year: null, replay: null, box: {}, story: false, region: null, started: false, draft: '' };
const person = (id) => T.people[id];
const name = (p) => [p?.given, p?.surname].filter(Boolean).join(' ') || 'Unknown';
const year = (e) => { const m = /(?<!\d)(1\d{3}|20\d\d)(?!\d)/.exec(e?.date || ''); return m ? +m[1] : null; };
const life = (p) => { const b = year(p.birth), d = year(p.death); return b && d ? `${b} to ${d}` : b ? `born ${b}` : d ? `died ${d}` : ''; };
const SURE = { proven: 'Proven by a record', likely: 'Likely', possible: 'Only a lead', told: 'Family memory' };
const DYE = { woad: '#215a86', leaf: '#2f7552', madder: '#bb3f2c', weld: '#dca11d', orchil: '#7c3f6c' };
const LINES = [DYE.woad, DYE.leaf, DYE.madder, DYE.weld];
const MORE = [DYE.woad, DYE.madder, DYE.weld, DYE.leaf, DYE.orchil, '#4f8fa3', '#99602e', '#6a7f2f', '#a8546f', '#4b5a8f'];
const mix = (hex, to, a) => { const p = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); const A = p(hex), B = p(to); return '#' + A.map((v, i) => Math.round(v * a + B[i] * (1 - a)).toString(16).padStart(2, '0')).join(''); };
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const inkOn = (hex) => (lum(hex) > .2 ? '#14231d' : '#ffffff');

// Every direct ancestor with their place in the fan: generation g, slot i.
function ancestors() {
  const out = []; const go = (id, g, i, path) => { if (!person(id) || g > 9) return; out.push({ p: person(id), g, i, path: [...path, id] }); go(person(id).father, g + 1, i * 2, [...path, id]); go(person(id).mother, g + 1, i * 2 + 1, [...path, id]); };
  if (T.root) go(T.root, 0, 0, []); return out;
}
const lineOf = (g, i) => (g === 0 ? null : g === 1 ? (i ? 2 : 0) : Math.floor(i / 2 ** (g - 2)));
const regionOf = (p) => p.birth?.region || p.birth?.place?.split(',').pop().trim() || '';
function regionColours() { const n = {}; for (const a of ancestors()) { const r = regionOf(a.p); if (r) n[r] = (n[r] || 0) + 1 / 2 ** a.g; } return Object.fromEntries(Object.entries(n).sort((a, b) => b[1] - a[1]).map(([r], i) => [r, MORE[i % MORE.length]])); }
function colourOf(p, g, i, regions) {
  const base = ui.colour === 'origin' ? regions[regionOf(p)] || '#98a59e' : ui.colour === 'certainty' ? { proven: DYE.leaf, likely: DYE.weld, possible: DYE.madder, told: DYE.woad }[p.certainty] : g ? LINES[lineOf(g, i)] : '#14231d';
  if (ui.colour === 'certainty') return base;
  return mix(base, '#eef2ef', { proven: 1, likely: .72, told: .86, possible: .3 }[p.certainty] ?? .8);
}
const great = (n) => (n > 3 ? `${n} × great-` : 'great-'.repeat(n));
function relation(id) {
  if (id === T.root) return 'The start of this tree';
  const A = ancestors(), me = A.find((a) => a.p.id === id), p = person(id), f = p.sex === 'female', m = p.sex === 'male';
  const cap = (x) => x[0].toUpperCase() + x.slice(1);
  if (me) { const w = f ? 'mother' : m ? 'father' : 'parent'; return cap(me.g === 1 ? w : `${great(me.g - 2)}grand${w}`); }
  const up = A.filter((a) => a.g > 0 && (p.father === a.p.id || p.mother === a.p.id)).sort((a, b) => a.g - b.g)[0];
  if (up) return cap(up.g === 1 ? (f ? 'sister' : m ? 'brother' : 'sibling') : `${great(up.g - 2)}${f ? 'aunt' : m ? 'uncle' : 'aunt or uncle'}`);
  if (p.father === T.root || p.mother === T.root) return f ? 'Daughter' : m ? 'Son' : 'Child';
  if (person(T.root)?.spouses?.includes(id)) return 'Partner';
  return 'Relative';
}

// ---------- talking to the agent ----------
let sendTimer = null; const WAIT = 7000;
const holdOn = () => { clearTimeout(sendTimer); sendTimer = setTimeout(sendNow, WAIT); };
async function sendNow() { clearTimeout(sendTimer); sendTimer = null; const r = await api('/api/send', {}); if (r.sent && !T.listening && T.agent.state !== 'working') toast('Saved. Your agent gets it the next time it looks.'); }
async function change(ops, tell) { const r = await api('/api/user', { ops: [].concat(ops), tell }); if (tell && ui.started) holdOn(); return r.ids; }
async function upload(files, task) {
  for (const f of files) { const r = await api(`/api/upload${task ? `?task=${encodeURIComponent(task)}` : ''}`, f, { 'x-name': encodeURIComponent(f.name) }); if (r.people) { toast(`${r.people} people are in your tree`); if (r.pick) ui.pick = true; ui.started = true; } else toast(`${f.name} is ready for your agent`); }
  if (files.length && ui.started) holdOn(); render();
}
async function save(path, file) { const r = await fetch(path, { headers: { 'x-heartwood': KEY } }); down(await r.blob(), file); }
function down(blob, file) { const a = h('a', { href: URL.createObjectURL(blob), download: file }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

// ---------- pan and zoom ----------
function stageSvg(kind, box, aria) {
  const v = ui.box[kind] ||= { ...box }; const svg = s('svg', { role: 'group', 'aria-label': aria });
  const show = () => { svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`); svg.dispatchEvent(new Event('zoomed')); };
  const at = (e) => { const r = svg.getBoundingClientRect(), k = Math.max(v.w / r.width, v.h / r.height); return { k, x: v.x + v.w / 2 + (e.clientX - r.left - r.width / 2) * k, y: v.y + v.h / 2 + (e.clientY - r.top - r.height / 2) * k }; };
  const zoom = (f, p = { x: v.x + v.w / 2, y: v.y + v.h / 2 }) => { const w = Math.max(box.w / 40, Math.min(box.w * 1.8, v.w * f)); f = w / v.w; v.x = p.x - (p.x - v.x) * f; v.y = p.y - (p.y - v.y) * f; v.w *= f; v.h *= f; show(); };
  svg.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * .0014), at(e)); }, { passive: false });
  const fingers = new Map(); let moved = 0, gap = 0;
  svg.addEventListener('pointerdown', (e) => { fingers.set(e.pointerId, e); moved = 0; gap = 0; });
  svg.addEventListener('pointermove', (e) => {
    const old = fingers.get(e.pointerId); if (!old) return; fingers.set(e.pointerId, e);
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (gap) zoom(gap / d, at({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 })); gap = d; moved = 99; return; }
    const dx = e.clientX - old.clientX, dy = e.clientY - old.clientY; moved += Math.abs(dx) + Math.abs(dy); if (moved < 5) return;
    if (!svg.hasPointerCapture(e.pointerId)) svg.setPointerCapture(e.pointerId); svg.classList.add('drag'); const { k } = at(e); v.x -= dx * k; v.y -= dy * k; show();
  });
  const up = (e) => { fingers.delete(e.pointerId); gap = 0; svg.classList.remove('drag'); }; svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('click', (e) => { if (moved > 5) { e.stopPropagation(); e.preventDefault(); } }, true);
  show();
  const buttons = h('div', { class: 'zoom' }, h('button', { 'aria-label': 'Zoom in', onclick: () => zoom(.75) }, '+'), h('button', { 'aria-label': 'Zoom out', onclick: () => zoom(1.33) }, '−'), h('button', { 'aria-label': 'Show everything', title: 'Show everything', onclick: () => { Object.assign(v, box); show(); } }, '◎'));
  return { svg, buttons, v };
}
const press = (fn) => ({ tabindex: 0, role: 'button', onclick: fn, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } } });
const open = (id) => { ui.person = id; ui.add = null; ui.pick = false; render(); $('.side')?.scrollTo(0, 0); };
const startAdd = (child, slot) => { ui.add = { child, slot }; ui.person = null; render(); $('.side input')?.focus(); };
const hatch = () => s('defs', null, s('pattern', { id: 'hatch', width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, s('rect', { width: 2, height: 7, fill: '#14231d', opacity: .22 })));

// ---------- rings ----------
const DEPTH = [70, 78, 76, 74, 74, 104, 104, 96, 96, 96];
const RAD = DEPTH.reduce((a, d) => [...a, a.at(-1) + d], [0]);
const pt = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)]; };
const n1 = (x) => x.toFixed(2);
function arcShape(r0, r1, a0, a1) { const g0 = 1.6 / r0 * 57.3, g1 = 1.6 / r1 * 57.3, big = a1 - a0 > 180 ? 1 : 0; const [A, B, C, D] = [pt(r0, a0 + g0), pt(r1, a0 + g1), pt(r1, a1 - g1), pt(r0, a1 - g0)]; return `M${A.map(n1)}L${B.map(n1)}A${r1} ${r1} 0 ${big} 1 ${C.map(n1)}L${D.map(n1)}A${r0} ${r0} 0 ${big} 0 ${A.map(n1)}Z`; }
const clip = (t, width, size) => { const n = Math.floor(width / (size * .57)); return t.length <= n ? t : n < 3 ? '' : `${t.slice(0, n - 1)}…`; };
let arcNo = 0;
function label(lines, g, a0, a1, r0, r1, ink, size) {
  const out = [], mid = (a0 + a1) / 2, norm = ((mid % 360) + 360) % 360;
  if (g <= 4) {
    const low = norm > 90 && norm < 270, span = (a1 - a0) * Math.PI / 180;
    lines.forEach(([t, k, w], n) => {
      const fs = size * k, off = (n - (lines.length - 1) / 2) * size * 1.18, r = (r0 + r1) / 2 - (low ? -off : off) + (low ? fs * .36 : -fs * .36), id = `a${++arcNo}`;
      const [p, q] = low ? [pt(r, a1), pt(r, a0)] : [pt(r, a0), pt(r, a1)];
      out.push(s('path', { id, d: `M${p.map(n1)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} ${low ? 0 : 1} ${q.map(n1)}`, fill: 'none' }), s('text', { 'font-size': n1(fs), 'font-weight': w, fill: ink, 'text-anchor': 'middle' }, s('textPath', { href: `#${id}`, startOffset: '50%' }, clip(t, r * span - 14, fs))));
    });
  } else {
    const left = norm > 180, [x, y] = pt((r0 + r1) / 2, mid), room = (r0 + r1) / 2 * (a1 - a0) * Math.PI / 180, show = lines.slice(0, room > size * 2.3 ? 2 : 1);
    if (room > size * .9) show.forEach(([t, k, w], n) => out.push(s('text', { transform: `translate(${n1(x)} ${n1(y)}) rotate(${n1(mid + (left ? 90 : -90))})`, 'font-size': n1(size * k), 'font-weight': w, fill: ink, 'text-anchor': 'middle', y: n1((n - (show.length - 1) / 2) * size * 1.16 + size * .34) }, clip(room > size * 2.3 ? t : lines.full, r1 - r0 - 12, size * k))));
  }
  return out;
}
function rings({ mask = false } = {}) {
  arcNo = 0;
  const A = ancestors(), regions = regionColours(), deep = Math.max(2, ...A.map((a) => a.g)), max = Math.min(9, deep + 1), edge = RAD[Math.max(3, deep + 1)] + 34;
  const sel = ui.person && A.find((a) => a.p.id === ui.person), onPath = new Set(sel?.path), G = s('g', { class: sel ? 'dim' : '' });
  const shown = (g) => ui.replay == null || g <= ui.replay;
  const SIZE = [17, 17, 16, 14.5, 12.5, 12.5, 11, 9.5, 7, 5];
  for (const a of A) {
    if (!shown(a.g)) continue;
    const { p, g, i } = a, w = 360 / 2 ** g, a0 = -180 + i * w, fill = colourOf(p, g, i, regions), ink = inkOn(fill), hide = mask && T.livingIds.includes(p.id);
    const first = hide ? 'Living' : p.given || '', last = hide ? '' : p.surname || '', yr = hide ? '' : life(p).replace(' to ', '–');
    const lines = [[first || last || 'Unknown', 1, 600], ...(first && last ? [[last, 1, 600]] : []), ...(yr && g < 4 ? [[yr, .78, 400]] : [])]; lines.full = `${first.split(' ')[0]} ${last}`.trim();
    const isNew = fresh.has(p.id) || (ui.replay != null && g === ui.replay);
    const el = s('g', { class: ['seg', ui.started && T.pendingIds?.includes(p.id) && 'held', isNew && 'arrive', onPath.has(p.id) && 'path'].filter(Boolean).join(' '), 'aria-label': `${hide ? 'Living person' : name(p)}, ${relation(p.id)}, ${life(p)}, ${SURE[p.certainty]}`, style: { '--i': ui.replay != null ? (i % 8) * .5 : [...fresh].indexOf(p.id) }, ...press(() => open(p.id)) });
    const shape = g ? { d: arcShape(RAD[g] + 1.2, RAD[g + 1] - 1.2, a0, a0 + w) } : { d: `M0 -${RAD[1] - 2}A${RAD[1] - 2} ${RAD[1] - 2} 0 1 1 -.01 -${RAD[1] - 2}Z` };
    const edgeLine = onPath.has(p.id) ? { stroke: '#14231d', 'stroke-width': 3 } : p.review ? { stroke: DYE.weld, 'stroke-width': 3.5 } : {};
    put(el, [s('path', { class: 'shape', ...shape, fill, ...edgeLine }), p.certainty === 'possible' && s('path', { ...shape, fill: 'url(#hatch)', 'pointer-events': 'none' }), p.certainty === 'told' && s('circle', { cx: n1(pt(RAD[g + 1] - 8, a0 + w / 2)[0]), cy: n1(pt(RAD[g + 1] - 8, a0 + w / 2)[1]), r: 2.4, fill: ink, 'pointer-events': 'none' })]);
    if (!g) lines.forEach(([t, k, wt], n) => el.append(s('text', { 'text-anchor': 'middle', 'font-size': n1(SIZE[0] * k), 'font-weight': wt, fill: ink, y: n1((n - (lines.length - 1) / 2) * 20 + 5) }, clip(t, 124, SIZE[0] * k))));
    else put(el, label(lines, g, a0, a0 + w, RAD[g], RAD[g + 1], ink, SIZE[g]));
    G.append(el);
  }
  if (!readonly && !mask && ui.replay == null) for (const { p, g, i } of A) for (const [slot, n] of [['father', 0], ['mother', 1]]) {
    if (p[slot] || g + 1 > max || g > 7) continue; const G1 = g + 1, w = 360 / 2 ** G1, a0 = -180 + (i * 2 + n) * w, [x, y] = pt((RAD[G1] + RAD[G1 + 1]) / 2, a0 + w / 2);
    G.append(s('g', { class: 'seg ghost', 'aria-label': `Add the ${slot} of ${name(p)}`, ...press(() => startAdd(p.id, slot)) }, s('path', { class: 'shape', d: arcShape(RAD[G1], RAD[G1 + 1], a0, a0 + w) }), s('text', { x: n1(x), y: n1(y + 6), 'text-anchor': 'middle', 'font-size': G1 < 5 ? 20 : 13 }, '+')));
  }
  return { G, edge };
}
const swatch = (c) => s('svg', { viewBox: '0 0 20 13', 'aria-hidden': 'true' }, s('rect', { width: 20, height: 13, rx: 3, fill: c === 'proven' ? '#2f7552' : mix('#2f7552', '#eef2ef', { likely: .72, told: .86, possible: .3 }[c]) }), c === 'possible' && s('path', { d: 'M3 13L16 0M9 13L20 2M0 8L8 0', stroke: '#14231d', 'stroke-opacity': .35, 'stroke-width': 2 }), c === 'told' && s('circle', { cx: 10, cy: 6.5, r: 2.5, fill: '#fff' }));
const sure = (c) => h('span', { class: 'sure' }, swatch(c), SURE[c] || '');
function ringStage() {
  const { G, edge } = rings(), { svg, buttons } = stageSvg('rings', { x: -edge, y: -edge, w: edge * 2, h: edge * 2 * (readonly ? 1 : 1.2) }, 'Family tree in rings. Each ring is one generation.');
  put(svg, [hatch(), G]); const regions = regionColours();
  return [svg, buttons, h('div', { class: 'tools' }, h('label', null, 'Colour by', h('select', { onchange: (e) => { ui.colour = e.target.value; render(); } }, [['line', 'grandparent line'], ['origin', 'place of origin'], ['certainty', 'certainty']].map(([v, t]) => { const o = h('option', { value: v }, t); o.selected = ui.colour === v; return o; }))), h('button', { class: 'btn', onclick: replay }, ui.replay == null ? 'Watch it grow' : 'Stop')),
    h('div', { class: 'key' }, ui.colour === 'line' ? Object.keys(SURE).map(sure) : ui.colour === 'origin' ? Object.entries(regions).slice(0, 7).map(([r, c]) => h('span', null, s('svg', { viewBox: '0 0 20 13' }, s('rect', { width: 20, height: 13, rx: 3, fill: c })), r)) : [['proven', DYE.leaf], ['likely', DYE.weld], ['possible', DYE.madder], ['told', DYE.woad]].map(([k, c]) => h('span', null, s('svg', { viewBox: '0 0 20 13' }, s('rect', { width: 20, height: 13, rx: 3, fill: c })), SURE[k])))];
}
let replayTimer; function replay() { clearInterval(replayTimer); if (ui.replay != null) { ui.replay = null; return render(); } ui.person = null; ui.replay = 0; const max = Math.max(...ancestors().map((a) => a.g)); render(); replayTimer = setInterval(() => { ui.replay += 1; if (ui.replay > max) { clearInterval(replayTimer); ui.replay = null; } render(); }, 1150); }

// ---------- classic tree ----------
function classicStage() {
  const nodes = [], links = []; let row = 0; const W = 190, H = 62, X = 250, regions = regionColours();
  const sel = ui.person && ancestors().find((a) => a.p.id === ui.person), onPath = new Set(sel?.path);
  const go = (id, g, i) => {
    const p = person(id), kids = [], both = !p.father && !p.mother;
    if (both && !readonly && g < 8) { const y = row++ * 74; nodes.push({ ghost: 'father', both, of: p, x: (g + 1) * X, y }); kids.push({ y }); } else for (const [slot, n] of [['father', 0], ['mother', 1]]) { if (p[slot] && g < 9) kids.push({ id: p[slot], y: go(p[slot], g + 1, i * 2 + n) }); else if (!readonly && g < 8) { const y = row++ * 74; nodes.push({ ghost: slot, of: p, x: (g + 1) * X, y }); kids.push({ y }); } }
    const y = kids.length ? kids.reduce((a, k) => a + k.y, 0) / kids.length : row++ * 74; for (const k of kids) links.push({ x: g * X + W, y, x2: (g + 1) * X, y2: k.y, id: k.id, c: k.id });
    nodes.push({ p, g, i, x: g * X, y }); return y;
  }; go(T.root, 0, 0);
  const all = nodes.map((n) => n.y), top = Math.min(...all) - 90, hgt = Math.max(...all) - top + 190, wid = Math.max(...nodes.map((n) => n.x)) + W + 80;
  const r = $('.stage')?.getBoundingClientRect(), view = { x: -40, y: top, w: wid, h: hgt };
  const { svg, buttons, v } = stageSvg('tree', view, 'Family tree from left to right');
  if (!ui.box.treeSet && r?.width) { ui.box.treeSet = true; const k = 1.3, me = nodes.find((n) => n.g === 0); Object.assign(v, { w: r.width * k, h: r.height * k, x: -40, y: me.y - r.height * k / 2 + 30 }); svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`); }
  const G = s('g', { class: sel ? 'dim' : '' });
  for (const l of links) G.append(s('path', { class: `link ${onPath.has(l.id) ? 'path' : ''}`, d: `M${l.x} ${l.y + H / 2}C${l.x + 32} ${l.y + H / 2} ${l.x2 - 32} ${l.y2 + H / 2} ${l.x2} ${l.y2 + H / 2}`, fill: 'none', stroke: onPath.has(l.id) ? '#14231d' : '#a9b9b0', 'stroke-width': onPath.has(l.id) ? 3 : 1.5, 'stroke-dasharray': l.id ? null : '3 5' }));
  for (const n of nodes) {
    if (n.ghost) { G.append(s('g', { class: 'seg ghost', 'aria-label': `Add the ${n.both ? 'parents' : n.ghost} of ${name(n.of)}`, ...press(() => startAdd(n.of.id, n.ghost)) }, s('rect', { class: 'shape', x: n.x, y: n.y + 13, width: 118, height: 36, rx: 8 }), s('text', { x: n.x + 14, y: n.y + 36, 'font-size': 13 }, n.both ? '+ Parents' : `+ ${n.ghost[0].toUpperCase()}${n.ghost.slice(1)}`))); continue; }
    const { p, g, i } = n, c = g ? colourOf(p, g, i, regions) : '#14231d', sib = siblings(p).length;
    G.append(s('g', { class: ['seg', ui.started && T.pendingIds?.includes(p.id) && 'held', fresh.has(p.id) && 'arrive', onPath.has(p.id) && 'path'].filter(Boolean).join(' '), style: { '--ox': `${n.x}px`, '--oy': `${n.y + H / 2}px`, '--i': [...fresh].indexOf(p.id) }, 'aria-label': `${name(p)}, ${relation(p.id)}`, ...press(() => open(p.id)) },
      s('rect', { class: 'shape', x: n.x, y: n.y, width: W, height: H, rx: 9, fill: '#fff', stroke: p.review ? DYE.weld : ui.person === p.id ? '#14231d' : '#c5d1ca', 'stroke-width': p.review || ui.person === p.id ? 3 : 1.2 }), s('path', { d: `M${n.x + 9} ${n.y}h7v${H}h-7a9 9 0 0 1-9-9v-${H - 18}a9 9 0 0 1 9-9z`, fill: c }),
      s('text', { x: n.x + 27, y: n.y + 26, 'font-size': 14.5, 'font-weight': 600, fill: '#14231d' }, clip(name(p), W - 36, 14.5)), s('text', { x: n.x + 27, y: n.y + 45, 'font-size': 12, fill: '#53635b' }, clip([life(p), sib && `${sib} sibling${sib > 1 ? 's' : ''}`].filter(Boolean).join(', ') || 'No dates yet', W - 36, 12))));
  }
  put(svg, [hatch(), G]); return [svg, buttons];
}
const siblings = (p) => Object.values(T.people).filter((o) => o.id !== p.id && ((p.father && o.father === p.father) || (p.mother && o.mother === p.mother)));
const childrenOf = (id) => Object.values(T.people).filter((o) => o.father === id || o.mother === id);

// ---------- places ----------
const GAZ = { london: [51.51, -.13], manchester: [53.48, -2.24], liverpool: [53.41, -2.98], birmingham: [52.49, -1.9], leeds: [53.8, -1.55], glasgow: [55.86, -4.25], edinburgh: [55.95, -3.19], belfast: [54.6, -5.93], dublin: [53.35, -6.26], cardiff: [51.48, -3.18], 'new york': [40.71, -74], brooklyn: [40.68, -73.94], boston: [42.36, -71.06], chicago: [41.88, -87.63], philadelphia: [39.95, -75.17], cleveland: [41.5, -81.69], 'los angeles': [34.05, -118.24], warsaw: [52.23, 21.01], warszawa: [52.23, 21.01], krakow: [50.06, 19.94], lodz: [51.76, 19.46], lublin: [51.25, 22.57], poznan: [52.41, 16.93], gdansk: [54.35, 18.65], wroclaw: [51.11, 17.04], przemysl: [49.78, 22.77], tarnow: [50.01, 20.99], rzeszow: [50.04, 22], lwow: [49.84, 24.03], lviv: [49.84, 24.03], lemberg: [49.84, 24.03], brody: [50.08, 25.15], tarnopol: [49.55, 25.59], stanislawow: [48.92, 24.71], czernowitz: [48.29, 25.94], vilna: [54.69, 25.28], vilnius: [54.69, 25.28], minsk: [53.9, 27.57], kyiv: [50.45, 30.52], kiev: [50.45, 30.52], odessa: [46.48, 30.72], odesa: [46.48, 30.72], moscow: [55.76, 37.62], 'st petersburg': [59.94, 30.31], berlin: [52.52, 13.4], vienna: [48.21, 16.37], budapest: [47.5, 19.04], prague: [50.08, 14.44], jerusalem: [31.77, 35.22], 'tel aviv': [32.08, 34.78] };
const plain = (t) => (t || '').normalize('NFKD').replace(/\p{M}/gu, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').toLowerCase();
const spot = (e) => { if (!e) return null; const g = e.lat != null && e.lng != null ? [e.lat, e.lng] : GAZ[plain(e.place).split(',')[0].trim()]; if (!g) return null; return { lat: g[0], lng: g[1], x: g[1], y: -Math.log(Math.tan(Math.PI / 4 + Math.max(-60, Math.min(78, g[0])) * Math.PI / 360)) * 180 / Math.PI }; };
let playing = null;
function placeStage() {
  if (!MAP) { loadMap(); return h('p', { class: 'boot' }, 'Drawing the map'); }
  const A = ancestors(), all = A.map((a) => ({ ...a, at: spot(a.p.birth), y0: year(a.p.birth) })).filter((a) => a.at), stop = (p) => () => { clearInterval(playing); playing = null; p(); };
  if (!all.length) return h('div', { class: 'page' }, h('h1', null, 'No places yet'), h('p', { class: 'muted' }, 'Add where someone was born and they appear here.'));
  const ys = all.map((a) => a.y0).filter(Boolean), lo = Math.min(...ys, new Date().getFullYear()), hi = Math.max(...ys, lo + 1); ui.year ??= hi;
  const xs = all.map((a) => a.at.x), yy = all.map((a) => a.at.y), w = Math.max(14, Math.max(...xs) - Math.min(...xs)), hh = Math.max(9, Math.max(...yy) - Math.min(...yy)), px = w * .13, py = hh * .3;
  const { svg, buttons, v } = stageSvg('places', { x: Math.min(...xs) - px, y: Math.min(...yy) - py, w: w + px * 2, h: hh + py * 2.6 }, 'Map of where your ancestors were born');
  const routes = s('g'), pins = s('g'); put(svg, [s('path', { class: 'land', d: MAP.land }), s('path', { class: 'borders', d: MAP.borders }), routes, pins]);
  const out = h('output'), who = h('p'); const slide = h('input', { type: 'range', min: lo, max: hi, value: ui.year, 'aria-label': 'Year', oninput: (e) => { stop(() => { btn.textContent = 'Play'; })(); ui.year = +e.target.value; draw(); } });
  let last = new Set();
  const draw = () => {
    const box = svg.getBoundingClientRect(), k = Math.max(v.w / (box.width || 900), v.h / (box.height || 700)), vis = all.filter((a) => !a.y0 || a.y0 <= ui.year), by = new Map();
    for (const a of vis) { const key = `${a.at.x},${a.at.y}`; (by.get(key) || by.set(key, []).get(key)).push(a); }
    routes.replaceChildren(); pins.replaceChildren();
    for (const a of vis) { const c = all.find((b) => b.p.id === a.path.at(-2)); if (!c || !vis.includes(c) || (c.at.x === a.at.x && c.at.y === a.at.y)) continue; const mx = (a.at.x + c.at.x) / 2, my = (a.at.y + c.at.y) / 2 - Math.abs(a.at.x - c.at.x) * .16; routes.append(s('path', { class: 'route', d: `M${a.at.x} ${a.at.y}Q${mx} ${my} ${c.at.x} ${c.at.y}`, stroke: LINES[lineOf(a.g, a.i)] || '#14231d' })); }
    const size = (l) => (6 + Math.sqrt(l.length) * 3.4) * k, taken = [...by.values()].map((l) => { const { x, y } = l[0].at, r = size(l) * .8; return [x - r, y - r, x + r, y + r]; });
    for (const [key, list] of [...by].sort((a, b) => b[1].length - a[1].length)) {
      const { x, y } = list[0].at, r = size(list), c = list[0].g ? LINES[lineOf(list[0].g, list[0].i)] : '#14231d', town = (list[0].p.birth.place || '').split(',')[0], fs = 13 * k, wide = town.length * fs * .62, spots = [[x + r + 4 * k, y + 4.5 * k, 'start', [x + r, y - fs * .7, x + r + wide, y + fs * .7]], [x - r - 4 * k, y + 4.5 * k, 'end', [x - r - wide, y - fs * .7, x - r, y + fs * .7]], [x, y + r + fs, 'middle', [x - wide / 2, y + r, x + wide / 2, y + r + fs * 1.3]], [x, y - r - 5 * k, 'middle', [x - wide / 2, y - r - fs * 1.3, x + wide / 2, y - r]]];
      const free = spots.find(([, , , b]) => !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1])); if (free) taken.push(free[3]);
      pins.append(s('g', { class: `pin seg ${last.has(key) ? '' : 'arrive'}`, style: { '--ox': `${x}px`, '--oy': `${y}px` }, 'aria-label': `${town}: ${list.map((a) => name(a.p)).join(', ')}`, ...press(() => { ui.spot = list.map((a) => a.p.id); ui.person = null; render(); }) }, s('circle', { class: 'shape', cx: x, cy: y, r, fill: c, stroke: '#fff', 'stroke-width': 2 * k }), list.length > 1 && s('text', { x, y: y + 4.2 * k, 'text-anchor': 'middle', 'font-size': 12 * k, 'font-weight': 600, fill: inkOn(c) }, list.length), free && s('text', { x: free[0], y: free[1], 'text-anchor': free[2], 'font-size': fs, 'font-weight': 500, fill: '#14231d', stroke: '#eef2ef', 'stroke-width': 3.5 * k, 'paint-order': 'stroke', 'stroke-linejoin': 'round' }, town)));
    }
    last = new Set(by.keys()); out.textContent = ui.year; const b = all.filter((a) => a.y0 && a.y0 <= ui.year).sort((a, c) => c.y0 - a.y0)[0]; who.textContent = b ? `${name(b.p)} is born in ${(b.p.birth.place || '').split(',')[0]}, ${b.y0}` : '';
    slide.value = ui.year;
  };
  let zt; svg.addEventListener('zoomed', () => { cancelAnimationFrame(zt); zt = requestAnimationFrame(draw); });
  const btn = h('button', { class: 'btn', onclick: () => { if (playing) return stop(() => { btn.textContent = 'Play'; })(); if (ui.year >= hi) ui.year = lo; btn.textContent = 'Pause'; playing = setInterval(() => { if (!svg.isConnected) return stop(() => {})(); ui.year += 1; if (ui.year >= hi) { ui.year = hi; stop(() => { btn.textContent = 'Play'; })(); } draw(); }, 70); } }, 'Play');
  requestAnimationFrame(draw);
  return [svg, buttons, h('div', { class: 'tools small muted' }, 'Borders are today’s.'), h('div', { class: 'years' }, btn, out, slide, who)];
}
async function loadMap() { MAP = shared?.map || await (await fetch('map.json')).json(); if (ui.view === 'places') render(); }

// ---------- origins, stories, famous ----------
const GEN = (g) => ['You', 'Parents', 'Grandparents', 'Great-grandparents'][g] || `${great(g - 2)}grandparents`.replace(/^./, (c) => c.toUpperCase());
function originPage() {
  const A = ancestors(), colours = regionColours(), deep = Math.max(1, ...A.map((a) => a.g)); let best = 1; for (let g = 1; g <= deep; g++) if (A.filter((a) => a.g === g && regionOf(a.p)).length >= 2 ** g * .7) best = g;
  const at = A.filter((a) => a.g === best && regionOf(a.p)), tally = Object.entries(at.reduce((o, a) => ({ ...o, [regionOf(a.p)]: (o[regionOf(a.p)] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const names = Object.entries(A.reduce((o, a) => (a.p.surname && a.g > 1 ? { ...o, [a.p.surname]: [...(o[a.p.surname] || []), a] } : o), {})).sort((a, b) => b[1].length - a[1].length);
  return h('div', { class: 'page' }, h('h1', null, tally.length ? `${tally[0][1]} of ${2 ** best} ${GEN(best).toLowerCase()} came from ${tally[0][0]}` : 'Where your family began'),
    h('p', { class: 'muted' }, 'Counted from birthplaces in this tree. It shows where people were born. It is not a DNA result.'),
    h('div', { class: 'bands' }, Array.from({ length: Math.min(deep, 7) }, (_, n) => n + 1).map((g) => { const here = A.filter((a) => a.g === g && regionOf(a.p)), by = {}; for (const a of here) (by[regionOf(a.p)] ||= []).push(a); const gap = 2 ** g - here.length;
      return h('div', { class: 'band fade', style: { '--i': g } }, h('span', null, GEN(g), h('small', { class: 'muted', style: { display: 'block' } }, gap ? `${here.length} of ${2 ** g} known` : `all ${2 ** g} known`)), h('div', null, Object.entries(by).sort((a, b) => Object.keys(colours).indexOf(a[0]) - Object.keys(colours).indexOf(b[0])).map(([r, l]) => h('button', { title: `${r}: ${l.length}`, 'aria-label': `${r}: ${l.length} people`, style: { background: colours[r], color: inkOn(colours[r]), flex: `0 0 ${l.length / 2 ** g * 100}%` }, onclick: () => { ui.spot = l.map((a) => a.p.id); ui.person = null; render(); } }, l.length / 2 ** g > .1 ? `${r} ${l.length}` : '')))); })),
    h('div', { class: 'row', style: { 'margin-bottom': '40px' } }, h('button', { class: 'btn', onclick: () => { ui.colour = 'origin'; go('rings'); } }, 'Colour the rings by origin')),
    h('h2', null, 'Family names'), h('p', { class: 'muted', style: { margin: '6px 0 14px' } }, 'Every surname among your ancestors.'), h('div', { class: 'row' }, names.map(([n, l]) => h('button', { class: 'chip', onclick: () => { ui.spot = l.map((a) => a.p.id); ui.person = null; render(); } }, h('b', null, n), l.length > 1 && h('span', { class: 'muted' }, l.length)))));
}
const chips = (ids) => h('div', { class: 'row' }, (ids || []).filter(person).map((id) => h('button', { class: 'chip', onclick: () => open(id) }, h('b', null, name(person(id))))));
const verdict = (kind, x) => x.review && !readonly && !T.sample ? h('div', { class: 'row' }, h('button', { class: 'btn main', onclick: () => change({ op: 'review', kind, id: x.id }) }, 'Keep'), h('button', { class: 'btn', onclick: () => change({ op: 'remove', kind, id: x.id }, { type: 'rejected', label: `Not ours: ${x.title || x.name}`, data: { kind, was: x } }) }, 'Not ours')) : null;
const recordLink = (id) => { const r = T.sources[id]; return r && h('button', { class: 'chip', onclick: () => { ui.person = null; ui.spot = null; ui.tab = 'records'; ui.record = id; render(); } }, h('b', null, r.title)); };
function storyPage() {
  const list = Object.values(T.stories).sort((a, b) => (year({ date: a.year }) || 9999) - (year({ date: b.year }) || 9999));
  return h('div', { class: 'page' }, h('h1', null, list.length ? 'The stories behind the names' : 'Every family has one story they always tell'), h('p', { class: 'muted' }, 'Each story says what a record proves and what is still a family memory.'),
    !readonly && !T.sample && h('div', { style: { margin: '18px 0 0', 'max-width': '620px' } }, ui.story ? h('form', { class: 'form', onsubmit: async (e) => { e.preventDefault(); const t = e.target.story.value.trim(); if (!t) return; ui.story = false; await change({ op: 'story', title: t.split(/[.!?\n]/)[0].slice(0, 70), text: t, certainty: 'told' }, { type: 'story', label: t.slice(0, 60), data: { text: t } }); } }, h('label', null, 'Tell it the way your family does', h('textarea', { name: 'story', autofocus: true })), h('div', { class: 'row' }, h('button', { class: 'btn main' }, 'Add story'), h('button', { type: 'button', class: 'btn quiet', onclick: () => { ui.story = false; render(); } }, 'Cancel'))) : h('button', { class: 'btn main', onclick: () => { ui.story = true; render(); $('textarea')?.focus(); } }, 'Tell a story')),
    h('div', { class: 'stories' }, list.map((x, i) => { const a = ancestors().find((n) => x.people?.includes(n.p.id)); return h('article', { class: `story ${fresh.has(x.id) ? 'arrive' : 'fade'}`, style: { '--i': i, '--c': a?.g ? mix(LINES[lineOf(a.g, a.i)], '#14231d', .8) : 'var(--ink)' } }, h('time', null, x.year || ''), h('div', null, h('h2', null, x.title), x.place && h('p', { class: 'muted small', style: { 'margin-bottom': '10px' } }, x.place), h('p', { class: 'body' }, x.text), h('div', { class: 'form' }, sure(x.certainty), chips(x.people), x.sources?.length > 0 && h('div', { class: 'row' }, x.sources.map(recordLink)), verdict('stories', x)))); })));
}
function famousPage() {
  const list = Object.values(T.famous);
  return h('div', { class: 'page' }, h('h1', null, list.length ? 'Well-known relatives' : 'Nobody famous yet'), h('p', { class: 'muted' }, list.length ? 'You can see every step between you. A link is only as sure as its weakest step.' : 'When your agent finds a well-known relative, every step between you shows up here.'),
    !readonly && !T.sample && h('button', { class: 'btn', style: { 'margin-top': '18px' }, onclick: () => change([], { type: 'request', label: 'Look for well-known relatives', data: { text: 'Look for well-known relatives. Only add one with the full path of people between us.' } }) }, 'Ask your agent to look'),
    list.map((f, i) => h('article', { class: `fame ${fresh.has(f.id) ? 'arrive' : 'fade'}`, style: { '--i': i } }, h('h2', null, f.name), h('p', { class: 'muted' }, [f.known, f.years].filter(Boolean).join(', ')), h('p', { style: { margin: '10px 0' } }, f.relation, ' ', sure(f.certainty)), h('ol', { class: 'chain' }, f.path.map((n) => h('li', { class: n.certainty }, n.id && person(n.id) ? h('button', { onclick: () => open(n.id) }, n.name, n.note && h('small', null, n.note)) : h('b', null, n.name, n.note && h('small', null, n.note))))), h('div', { class: 'row', style: { 'margin-top': '16px' } }, f.sources?.map(recordLink), verdict('famous', f)))));
}

// ---------- side panel ----------
const dropBox = (text, task) => { const el = h('label', { class: 'drop' }, text, h('input', { type: 'file', multiple: true, onchange: (e) => upload([...e.target.files], task) })); el.ondragover = (e) => { e.preventDefault(); el.classList.add('over'); }; el.ondragleave = () => el.classList.remove('over'); el.ondrop = (e) => { e.preventDefault(); e.stopPropagation(); el.classList.remove('over'); document.body.classList.remove('dragging'); upload([...e.dataTransfer.files], task); }; return el; };
const copy = (t) => navigator.clipboard.writeText(t).then(() => toast('Copied'), () => toast('Select the text and copy it'));
function planPane() {
  const P = T.plan, live = T.activity.slice(0, 6), act = (id, state) => change({ op: 'step', id, state }, { type: 'plan', label: state === 'skipped' ? 'Skip a step' : 'Put a step back', data: { step: id, state } });
  return h('div', { class: 'pane' }, h('h2', null, P.length ? 'What your agent is doing' : 'The plan starts here'), !P.length && h('p', { class: 'muted' }, 'Add someone, or tell your agent what you want to find out. Its plan shows up here.'),
    h('ol', { class: 'steps' }, P.map((p, i) => h('li', { class: p.state }, h('i'), h('div', null, h('div', null, p.title), h('p', { class: 'muted small' }, p.result || p.why)), p.state === 'next' && !readonly && !T.sample ? h('div', { class: 'row' }, i > 0 && h('button', { class: 'tiny', 'aria-label': `Do “${p.title}” first`, title: 'Do this first', onclick: () => { const rest = P.filter((x) => x.id !== p.id), n = rest.findIndex((x) => x.state === 'next'); rest.splice(n < 0 ? rest.length : n, 0, p); change({ op: 'order', ids: rest.map((x) => x.id) }, { type: 'plan', label: `First: ${p.title}`, data: { first: p.id } }); } }, '↑'), h('button', { class: 'tiny', onclick: () => act(p.id, 'skipped') }, 'Skip')) : p.state === 'skipped' && !T.sample ? h('button', { class: 'btn quiet small', onclick: () => act(p.id, 'next') }, 'Undo') : h('span')))),
    live.length > 0 && h('div', { class: 'item' }, h('h3', null, 'Lately'), live.map((a) => h('p', { class: 'small muted' }, a.text))));
}
function taskPane() {
  const K = Object.values(T.tasks).filter((k) => k.state === 'open'), sent = Object.values(T.tasks).filter((k) => k.state === 'sent');
  return h('div', { class: 'pane' }, h('h2', null, K.length ? 'You click, your agent reads' : 'Nothing needs you right now'), h('p', { class: 'muted' }, K.length ? 'These sites only let people search. Open one, then drop in the page or a screenshot.' : 'When a site only lets people in, the search shows up here, ready to open.'),
    K.map((k) => h('section', { class: `task ${fresh.has(k.id) ? 'arrive' : ''}` }, h('div', null, h('h3', null, k.title), k.why && h('p', { class: 'muted small' }, k.why)),
      k.kind === 'relative' ? [h('p', { class: 'quote' }, k.question), h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); const t = e.target.a.value.trim(); if (t) change({ op: 'task', id: k.id, state: 'sent', answer: t }, { type: 'answer', label: t.slice(0, 60), data: { task: k.id, question: k.question, answer: t } }); } }, h('label', null, 'What did they say?', h('textarea', { name: 'a' })), h('div', { class: 'row' }, h('button', { class: 'btn main' }, 'Send answer'), h('button', { type: 'button', class: 'btn', onclick: () => copy(k.question) }, 'Copy question')))]
        : [k.look && h('p', { class: 'small' }, h('b', null, 'Look for: '), k.look), k.fields?.length > 0 && h('div', { class: 'fields' }, k.fields.map(([a, b]) => h('button', { title: 'Copy', onclick: () => copy(b) }, h('span', null, a), b, h('span', null, 'Copy')))), k.url && h('a', { class: 'btn main', href: k.url, target: '_blank', rel: 'noreferrer' }, `Open ${k.site || 'the site'}`), !T.sample && dropBox('Drop the page, scan or screenshot here, or choose a file', k.id)],
      !T.sample && h('button', { class: 'btn quiet small', style: { 'justify-self': 'start' }, onclick: () => change({ op: 'task', id: k.id, state: 'skipped' }, { type: 'nothing', label: `Nothing found: ${k.title}`, data: { task: k.id } }) }, k.kind === 'relative' ? 'Nobody knows' : 'I found nothing'))),
    sent.length > 0 && h('p', { class: 'muted small' }, `${sent.length} with your agent to read.`));
}
function recordPane() {
  const R = Object.values(T.sources).sort((a, b) => (b.review ? 1 : 0) - (a.review ? 1 : 0) || (b.added || '').localeCompare(a.added || '')); if (ui.record) R.sort((a, b) => (b.id === ui.record) - (a.id === ui.record));
  return h('div', { class: 'pane' }, h('h2', null, R.length ? 'Records' : 'No records yet'), !R.length && h('p', { class: 'muted' }, 'Each record shows the original words, a translation and where it came from.'), R.map((r) => { const img = r.file && !readonly && /\.(png|jpe?g|webp|gif)$/i.test(r.file) && h('img', { alt: r.title, loading: 'lazy', src: `/api/file/${encodeURIComponent(r.file)}?k=${KEY}` });
    return h('article', { class: `item ${fresh.has(r.id) ? 'arrive' : ''}` }, h('h3', null, r.title), h('p', { class: 'muted small' }, [r.archive, r.reference, r.date].filter(Boolean).join(', ')), img, r.original && h('p', { class: 'quote', dir: 'auto' }, r.original), r.translation && h('p', null, r.translation), chips(r.people), h('div', { class: 'row' }, r.url && h('a', { class: 'btn', href: r.url, target: '_blank', rel: 'noreferrer' }, 'See the original'), verdict('sources', r))); }));
}
function personPane() {
  const p = person(ui.person), kids = childrenOf(p.id), sibs = siblings(p), edit = ui.edit === p.id;
  const fam = [['Parents', [p.father, p.mother].filter(Boolean)], ['Partner', p.spouses], ['Children', kids.map((k) => k.id)], ['Siblings', sibs.map((k) => k.id)]].filter((x) => x[1]?.length);
  return h('div', { class: 'pane person' }, h('button', { class: 'btn quiet', style: { 'justify-self': 'start', 'margin-left': '-8px' }, onclick: () => { ui.person = null; ui.edit = null; render(); } }, 'Back'),
    h('div', null, h('p', { class: 'muted' }, relation(p.id)), h('h2', null, name(p)), h('div', { style: { 'margin-top': '8px' } }, sure(p.certainty))),
    p.review && !readonly && !T.sample && h('div', { class: 'review' }, h('p', null, p.why || 'Your agent found this person. Does it fit what you know?'), h('div', { class: 'row' }, h('button', { class: 'btn main', onclick: () => change({ op: 'review', id: p.id }) }, 'Keep'), p.id !== T.root && h('button', { class: 'btn', onclick: () => { ui.person = null; change({ op: 'remove', id: p.id }, { type: 'rejected', label: `Not ours: ${name(p)}`, data: { kind: 'people', was: p } }); } }, 'Not our family'))),
    edit ? personForm(p, (v) => { ui.edit = null; change({ op: 'person', id: p.id, ...v }, { type: 'edit', label: `Changed ${name(p)}` }); }, 'Save') : h('dl', { class: 'facts' }, [['Born', [p.birth?.date, p.birth?.place].filter(Boolean).join(', ')], ['Died', [p.death?.date, p.death?.place].filter(Boolean).join(', ')], ['Work', p.occupation], ['Also', (p.altNames || []).join(', ')]].filter((x) => x[1]).flatMap(([a, b]) => [h('dt', null, a), h('dd', null, b)])),
    p.note && !edit && h('p', { style: { 'white-space': 'pre-wrap' } }, p.note), fam.map(([t, ids]) => h('div', { class: 'form', style: { gap: '6px' } }, h('p', { class: 'muted small' }, t), chips(ids))),
    p.sources?.length > 0 && h('div', { class: 'form', style: { gap: '6px' } }, h('p', { class: 'muted small' }, 'Records'), h('div', { class: 'row' }, p.sources.map(recordLink))),
    !readonly && !T.sample && !edit && h('div', { class: 'row' }, h('button', { class: 'btn main', onclick: () => change([], { type: 'request', label: `Find more about ${name(p)}`, data: { person: p.id, text: 'Find more about this person' } }) }, 'Find out more'), h('button', { class: 'btn', onclick: () => { ui.edit = p.id; render(); } }, 'Edit'), ['father', 'mother'].filter((k) => !p[k]).map((k) => h('button', { class: 'btn', onclick: () => startAdd(p.id, k) }, `Add ${k}`)), h('button', { class: 'btn', onclick: () => startAdd(p.id, 'child') }, 'Add child')));
}
function personForm(p, done, go = 'Add to the tree', extra) {
  return h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); const f = new FormData(e.target), g = (k) => String(f.get(k) || '').trim(); if (!g('given') && !g('surname')) return toast('Add a first name or a surname'); const keep = (old, date, place) => (date || place ? { ...(old?.place === place ? old : {}), date, place } : null); done({ given: g('given'), surname: g('surname'), birth: keep(p?.birth, g('born'), g('place')), ...(f.has('died') ? { death: g('died') ? { ...(p?.death || {}), date: g('died') } : null } : {}), note: g('note'), ...(f.has('sex') ? { sex: g('sex') } : {}) }, e.submitter?.value); } },
    h('div', { class: 'two' }, h('label', null, 'First name', h('input', { name: 'given', value: p?.given || '', autocomplete: 'off' })), h('label', null, 'Surname at birth', h('input', { name: 'surname', value: p?.surname || '', autocomplete: 'off' }))), h('div', { class: 'two' }, h('label', null, 'Born, roughly', h('input', { name: 'born', value: p?.birth?.date || '', placeholder: '1921', autocomplete: 'off' })), extra?.noDeath ? h('label', null, 'Where', h('input', { name: 'place', value: p?.birth?.place || '', autocomplete: 'off' })) : h('label', null, 'Died', h('input', { name: 'died', value: p?.death?.date || '', autocomplete: 'off' }))), !extra?.noDeath && h('label', null, 'Where they were born', h('input', { name: 'place', value: p?.birth?.place || '', placeholder: 'Town, country', autocomplete: 'off' })), extra?.sex && h('label', null, 'Son or daughter', h('select', { name: 'sex' }, h('option', { value: 'female' }, 'Daughter'), h('option', { value: 'male' }, 'Son'))),
    !extra?.noNote && h('label', null, 'Anything you remember', h('textarea', { name: 'note' }, p?.note || '')), h('div', { class: 'row' }, h('button', { class: 'btn main' }, go), extra?.more));
}
function addPane() {
  const { child, slot } = ui.add, c = person(child), isChild = slot === 'child';
  return h('div', { class: 'pane' }, h('h2', null, isChild ? `Who was ${name(c)}’s child?` : `Who was ${name(c)}’s ${slot}?`), h('p', { class: 'muted' }, 'A name is enough. Your agent looks for the rest.'),
    personForm(slot === 'father' ? { surname: c.surname } : null, async (v) => { ui.add = null; const ids = await change(isChild ? { op: 'person', ...v, [c.sex === 'male' ? 'father' : 'mother']: child, certainty: 'told' } : { op: 'person', ...v, parentOf: child, as: slot, certainty: 'told' }, { type: 'person', label: [v.given, v.surname].filter(Boolean).join(' ') }); if (ids[0]) render(); }, 'Add to the tree', { sex: isChild, more: h('button', { type: 'button', class: 'btn quiet', onclick: () => { ui.add = null; render(); } }, 'Cancel') }),
    !isChild && h('button', { class: 'btn', onclick: () => { ui.add = null; change([], { type: 'request', label: `Find ${name(c)}’s ${slot}`, data: { person: child, text: `Find this person's ${slot}` } }); render(); } }, 'I don’t know. Find them for me'));
}
const listPane = () => h('div', { class: 'pane' }, h('button', { class: 'btn quiet', style: { 'justify-self': 'start', 'margin-left': '-8px' }, onclick: () => { ui.spot = null; render(); } }, 'Back'), h('h2', null, `${ui.spot.length} ${ui.spot.length === 1 ? 'person' : 'people'}`), ui.spot.filter(person).map((id) => { const p = person(id); return h('button', { class: 'chip', style: { display: 'block', 'max-width': 'none', padding: '11px 14px' }, onclick: () => open(id) }, h('b', null, name(p)), h('span', { class: 'muted small', style: { display: 'block' } }, [relation(id), life(p), p.birth?.place].filter(Boolean).join(', '))); }));
function keyPane() {
  return h('div', { class: 'pane' }, h('h2', null, 'Connect Context.dev'), h('p', { class: 'muted' }, 'Your agent reads the web through Context.dev. It works without a key, up to a daily limit. A free key gives you more.'), h('form', { class: 'form', onsubmit: async (e) => { e.preventDefault(); await api('/api/key', { key: e.target.k.value.trim() }); ui.key = false; toast('Key saved on this computer'); render(); } }, h('label', null, 'Context.dev key', h('input', { name: 'k', type: 'password', autocomplete: 'off' })), h('p', { class: 'small muted' }, 'It is saved on this computer, outside your tree.'), h('div', { class: 'row' }, h('button', { class: 'btn main' }, 'Save key'), h('a', { class: 'btn', href: 'https://www.context.dev/dashboard/api-keys', target: '_blank', rel: 'noreferrer' }, 'Get a free key'), h('button', { type: 'button', class: 'btn quiet', onclick: () => { ui.key = false; render(); } }, 'Cancel'))));
}

// ---------- the first questions ----------
const REG = [['uk', 'UK and Ireland'], ['us', 'United States'], ['poland', 'Poland'], ['galicia', 'Galicia'], ['jewish', 'Jewish'], ['russia', 'Russia and Ukraine']];
const ASK = [['', 'Who is this tree about?', 'Start with yourself, or anyone you like.'], ['f', 'And their father?', 'Skip anyone you don’t know.'], ['m', 'And their mother?', 'Use her surname at birth if you know it.'], ['ff', 'The father’s father?', ''], ['fm', 'The father’s mother?', ''], ['mf', 'The mother’s father?', ''], ['mm', 'The mother’s mother?', '']];
const atPath = (k) => [...k].reduce((id, c) => person(id)?.[c === 'f' ? 'father' : 'mother'], T.root);
function questions() {
  const n = ui.step, next = (to) => { ui.step = to ?? n + 1; while (ui.step < ASK.length && ASK[ui.step][0].length > 1 && !atPath(ASK[ui.step][0][0])) ui.step++; render(); setTimeout(() => $('.q input')?.focus(), 30); };
  const bar = h('div', { class: 'prog' }, h('i', { style: { width: `${n / (ASK.length + 2) * 100}%` } }));
  if (n < ASK.length) {
    const [k, title, hint] = ASK[n], child = k ? atPath(k.slice(0, -1)) : null, father = k.endsWith('f'), had = k ? atPath(k) : T.root;
    const q = k && person(child) ? `Who ${father ? 'was' : 'was'} ${person(child).given || name(person(child))}’s ${father ? 'father' : 'mother'}?` : title;
    return h('div', { class: 'q' }, bar, h('div', null, h('h1', null, q), h('p', { class: 'muted', style: { 'margin-top': '10px' } }, hint || 'A name is enough.')),
      personForm(had ? person(had) : father ? { surname: person(child)?.surname } : null, async (v) => { await change(had ? { op: 'person', id: had, ...v } : k ? { op: 'person', ...v, parentOf: child, as: father ? 'father' : 'mother', certainty: 'told' } : { op: 'person', ...v, certainty: 'told' }, { type: 'person', label: [v.given, v.surname].filter(Boolean).join(' ') }); next(); }, n ? 'Next' : 'Start', { noNote: true, noDeath: k.length < 2, more: k ? h('button', { type: 'button', class: 'btn quiet', onclick: () => next() }, 'I don’t know') : null }),
      !n && h('div', { class: 'item' }, h('p', { class: 'muted small' }, 'Already have a tree? Bring the GEDCOM file from Ancestry, MyHeritage, Findmypast or another program.'), dropBox('Drop a .ged file here, or choose one'), h('button', { class: 'btn', onclick: () => api('/api/sample', { on: true }) }, 'Look around an example family')));
  }
  if (n === ASK.length) return h('div', { class: 'q' }, bar, h('div', null, h('h1', null, 'Where did the family live?'), h('p', { class: 'muted', style: { 'margin-top': '10px' } }, 'Choose all that fit. It tells your agent which archives to try.')), h('div', { class: 'picks' }, REG.map(([k, t]) => h('button', { 'aria-pressed': String(T.regions.includes(k)), onclick: () => change({ op: 'tree', regions: T.regions.includes(k) ? T.regions.filter((r) => r !== k) : [...T.regions, k] }) }, t))), h('button', { class: 'btn main', style: { 'justify-self': 'start' }, onclick: () => next() }, 'Next'));
  const finish = async (t) => { ui.started = true; if (t) await change({ op: 'story', title: t.split(/[.!?\n]/)[0].slice(0, 70), text: t, certainty: 'told' }, { type: 'story', label: t.slice(0, 60), data: { text: t } }); await change([], { type: 'start', label: 'Start the research', data: { regions: T.regions } }); await sendNow(); render(); };
  return h('div', { class: 'q' }, bar, h('div', null, h('h1', null, 'What story does your family always tell?'), h('p', { class: 'muted', style: { 'margin-top': '10px' } }, 'A rumour counts. Your agent looks for the truth in it.')), h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); finish(e.target.t.value.trim()); } }, h('label', null, 'The story', h('textarea', { name: 't', style: { 'min-height': '150px' } })), h('div', { class: 'row' }, h('button', { class: 'btn main' }, 'Send to your agent'), h('button', { type: 'button', class: 'btn quiet', onclick: () => finish('') }, 'Skip'))));
}
const pickPane = () => h('div', { class: 'pane' }, h('h2', null, 'Who should the tree start from?'), h('p', { class: 'muted' }, 'Usually that is you. Their ancestors fill the rings.'), h('div', { class: 'form' }, h('input', { placeholder: 'Type a name', 'aria-label': 'Find a person', oninput: (e) => { const q = plain(e.target.value); for (const b of document.querySelectorAll('.pick')) b.hidden = !plain(b.textContent).includes(q); } })), Object.values(T.people).sort((a, b) => (year(b.birth) || 0) - (year(a.birth) || 0)).map((p) => h('button', { class: 'chip pick', style: { 'max-width': 'none', padding: '10px 14px' }, onclick: async () => { ui.pick = false; ui.box = {}; await change({ op: 'tree', root: p.id }); holdOn(); render(); } }, h('b', null, name(p)), h('span', { class: 'muted' }, life(p)))));

// ---------- page ----------
const VIEWS = [['rings', 'Rings', ringStage], ['tree', 'Tree', classicStage], ['places', 'Places', placeStage], ['origins', 'Origins', originPage], ['stories', 'Stories', storyPage], ['famous', 'Famous', famousPage]];
const go = (v) => { ui.view = v; ui.spot = null; ui.replay = null; clearInterval(replayTimer); clearInterval(playing); playing = null; render(); };
async function picture(mask) {
  const was = ui.person; ui.person = null; const { G, edge } = rings({ mask }); ui.person = was; for (const e of G.querySelectorAll('.arrive')) e.classList.remove('arrive');
  let css = await (await fetch('font.css')).text(); for (const m of [...css.matchAll(/url\((.*?)\)/g)]) { const b = await (await fetch(m[1])).blob(); css = css.replace(m[0], `url(${await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); })})`); }
  const svg = s('svg', { xmlns: NS, viewBox: `${-edge} ${-edge} ${edge * 2} ${edge * 2}`, width: 3000, height: 3000 }, s('style', null, `${css} text{font-family:Geologica,sans-serif}`), s('rect', { x: -edge, y: -edge, width: edge * 2, height: edge * 2, fill: '#eef2ef' }), hatch(), G);
  const img = new Image(); img.src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })); await img.decode(); await new Promise((r) => setTimeout(r, 300));
  const c = h('canvas', { width: 3000, height: 3000 }); c.getContext('2d').drawImage(img, 0, 0, 3000, 3000); c.toBlob((b) => down(b, 'family-rings.png'));
}
function header() {
  const a = T.agent || {}, work = a.state === 'working' && !T.listening && Date.now() - new Date(a.seen || 0) < 15 * 6e4, on = T.listening, item = (t, sub, fn) => h('button', { onclick: () => { ui.menu = false; render(); fn(); } }, t, sub && h('small', null, sub));
  const text = T.sample ? 'Example family' : work ? a.text || 'Working' : T.sending ? 'Waiting for your agent' : on ? 'Your agent is listening' : 'Your agent is away';
  return h('header', { class: 'bar' }, h('div', { class: 'brand' }, s('svg', { viewBox: '0 0 32 32', 'aria-hidden': 'true' }, s('circle', { cx: 16, cy: 16, r: 14, fill: 'none', stroke: DYE.woad, 'stroke-width': 3 }), s('circle', { cx: 16, cy: 16, r: 8.5, fill: 'none', stroke: DYE.leaf, 'stroke-width': 3 }), s('circle', { cx: 16, cy: 16, r: 3.6, fill: DYE.madder })), h('b', null, 'Heartwood')),
    h('nav', { class: 'views', 'aria-label': 'Views' }, T.root && VIEWS.map(([k, t]) => h('button', { 'aria-current': ui.view === k && 'page', onclick: () => go(k) }, t))),
    !readonly && h('div', { class: `agent ${work ? 'work' : on ? 'on' : ''}`, title: text, role: 'status' }, h('i'), h('span', null, text)),
    !readonly && h('div', { class: 'menu' }, h('button', { class: 'btn', 'aria-expanded': String(ui.menu), onclick: (e) => { e.stopPropagation(); ui.menu = !ui.menu; render(); } }, 'Save and share'), ui.menu && h('div', null, item('Picture of the rings', 'PNG, everyone included', () => picture(false)), item('Picture, living people hidden', 'PNG, safe to post', () => picture(true)), item('Family page', 'One file to send. Living people hidden', () => save('/api/share.html', 'our-family.html')), item('GEDCOM file', 'For other family tree programs. Living people hidden', () => save('/api/export.ged', 'family-tree.ged')), item('GEDCOM with everyone', 'For your own backup', () => save('/api/export.ged?living=1', 'family-tree-full.ged')), !T.sample && item('Add a GEDCOM file', '', () => { const i = h('input', { type: 'file', accept: '.ged', onchange: () => upload([...i.files]) }); i.click(); }), item(T.key ? 'Change the Context.dev key' : 'Connect Context.dev', '', () => { ui.key = true; render(); }))));
}
function dock() {
  if (readonly || T.sample || !T.root || !ui.started) return null; const held = T.held || [];
  return h('div', { class: 'dock' }, held.length > 0 && h('div', { class: 'hold' }, held.map((x) => h('span', { class: 'chip' }, h('b', null, x.label), h('button', { 'aria-label': `Don’t send ${x.label}`, onclick: () => api('/api/unhold', { id: x.id }) }, '×'))), h('button', { class: 'btn main sendnow', style: { '--wait': `${sendTimer ? WAIT : 0}ms` }, onclick: sendNow }, 'Send now')),
    h('form', { onsubmit: (e) => { e.preventDefault(); const t = e.target.t.value.trim(); if (!t) return; ui.draft = ''; e.target.t.value = ''; change([], { type: 'note', label: t, data: { text: t } }); } }, h('input', { name: 't', value: ui.draft, oninput: (e) => { ui.draft = e.target.value; }, 'aria-label': 'Tell your agent something', placeholder: 'Tell your agent anything about your family', autocomplete: 'off' }), h('button', { class: 'btn main' }, 'Add')));
}
const openTasks = () => Object.values(T.tasks).filter((k) => k.state === 'open').length;
function side() {
  const onboard = !readonly && !ui.started && !T.sample; if (onboard) return questions(); if (ui.key) return keyPane(); if (ui.pick) return pickPane(); if (ui.add && person(ui.add.child)) return addPane(); if (ui.person && person(ui.person)) return personPane(); if (ui.spot) return listPane();
  const tabs = readonly ? [['records', 'Records']] : [['plan', 'Plan'], ['tasks', 'Your turn', openTasks()], ['records', 'Records', Object.values(T.sources).filter((r) => r.review).length && !T.sample ? Object.values(T.sources).filter((r) => r.review).length : 0]]; if (readonly) ui.tab = 'records';
  return [h('div', { class: 'tabs', role: 'tablist' }, tabs.map(([k, t, n]) => h('button', { role: 'tab', 'aria-selected': String(ui.tab === k), onclick: () => { ui.tab = k; ui.record = null; render(); } }, t, n ? h('span', { class: 'count' }, n) : null))), { plan: planPane, tasks: taskPane, records: recordPane }[ui.tab]()];
}
const emptyRings = () => { const { svg } = stageSvg('blank', { x: -400, y: -400, w: 800, h: 800 }, 'An empty tree'); [70, 148, 224, 298, 372].forEach((r, i) => svg.append(s('circle', { r, fill: i ? 'none' : '#fff', stroke: '#9eb0a5', 'stroke-width': 1.3, 'stroke-dasharray': '3 6', class: 'arrive', style: { '--i': i } }))); svg.append(s('text', { 'text-anchor': 'middle', y: 6, 'font-size': 17, fill: '#53635b' }, 'You')); return svg; };
function render() {
  if (!T) return; const app = $('#app'), keep = $('.side')?.scrollTop, pageTop = $('.page')?.scrollTop, act = document.activeElement, lab = act?.getAttribute?.('aria-label'), typing = act?.matches?.('.side input,.side textarea,.page textarea') ? null : act?.name;
  const on = !readonly && !ui.started && !T.sample; document.body.classList.toggle('onboard', on);
  const stage = h('main', { class: 'stage' }); const old = $('.stage'); if (old) { stage.style.height = ''; }
  app.replaceChildren(header(), stage, h('aside', { class: 'side' }, side()));
  put(stage, [T.root ? VIEWS.find((v) => v[0] === (on ? 'rings' : ui.view))[2]() : emptyRings(), on && T.root ? null : dock(), T.sample && !readonly && h('div', { class: 'sample' }, h('p', null, 'Everyone in this family is invented.'), h('button', { class: 'btn main', onclick: async () => { await api('/api/sample', { on: false }); ui.started = false; ui.step = 0; ui.view = 'rings'; ui.box = {}; ui.person = null; render(); } }, 'Start my own'))]);
  if (keep) $('.side').scrollTop = keep; if (pageTop && $('.page')) $('.page').scrollTop = pageTop;
  if (typing === 't' && $('.dock input')) { const i = $('.dock input'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); } else if (lab) [...document.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label') === lab)?.focus({ preventScroll: true });
}
// While someone is filling in a form, new finds fade into the picture and the form stays as it is.
let freshTimer;
function update(next) {
  const ids = new Set(['people', 'stories', 'famous', 'sources', 'tasks'].flatMap((b) => Object.keys(next[b]))), first = !T, deep = T && T.root === next.root;
  fresh = seen && deep ? new Set([...ids].filter((i) => !seen.has(i))) : fresh; seen = ids; const was = T; T = next;
  if (first) { ui.started = readonly || (!!T.root && (T.plan.length > 0 || T.agent.seen || T.activity.length > 0)); if (!ui.started && T.root) ui.step = 1; }
  if (was && Object.keys(was.people).length !== Object.keys(T.people).length) delete ui.box.rings;
  const form = $('.side form, .page form'), busy = form && form.contains(document.activeElement) && [...form.elements].some((e) => e.value && e.defaultValue !== undefined && e.value !== e.defaultValue && e.type !== 'submit');
  if (busy) { const panel = $('.side'), page = $('.page'); render.lazy = true; if (!page) { const stage = h('main', { class: 'stage' }); $('.stage').replaceWith(stage); put(stage, [VIEWS.find((v) => v[0] === ui.view)[2](), dock()]); $('.bar').replaceWith(header()); } void panel; } else render();
  clearTimeout(freshTimer); if (fresh.size) { if (was) { const p = [...fresh].filter((i) => T.people[i] && T.people[i].by === 'agent'); if (p.length) toast(p.length === 1 ? `${name(T.people[p[0]])} joined the tree` : `${p.length} people joined the tree`); } freshTimer = setTimeout(() => { fresh = new Set(); }, 1400 + fresh.size * 110); }
}

document.addEventListener('click', (e) => { if (ui.menu && !e.target.closest('.menu')) { ui.menu = false; render(); } });
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (ui.menu) ui.menu = false; else if (ui.add) ui.add = null; else if (ui.person) ui.person = null; else if (ui.spot) ui.spot = null; else return; render(); });
if (!readonly) {
  const files = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  addEventListener('dragover', (e) => { if (files(e)) { e.preventDefault(); if (!T?.sample) document.body.classList.add('dragging'); } }); addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
  addEventListener('drop', (e) => { if (!files(e)) return; e.preventDefault(); document.body.classList.remove('dragging'); if (!T?.sample) upload([...e.dataTransfer.files]); });
}
if (shared) update(shared.tree);
else if (!KEY) $('#app').replaceChildren(h('p', { class: 'boot' }, 'Ask your agent to open Heartwood again.'));
else { const es = new EventSource(`/api/events?k=${KEY}`); es.onmessage = (e) => update(JSON.parse(e.data)); es.onerror = () => { if (!T) $('#app').replaceChildren(h('p', { class: 'boot' }, 'Ask your agent to open Heartwood again.')); else { T.listening = false; T.agent = { state: 'off' }; } }; }
loadMap();
