// GEDCOM 5.5.1, the file every genealogy program can open. Reads the common parts, writes a clean copy.
import { fullName } from './tree.mjs';
const clean = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').replace(/@/g, '@@');

export function readGedcom(raw) {
  const people = {}, fams = {};
  let cur = null, sub = null, head = null;
  for (const line of raw.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/)) {
    const m = /^\s*(\d+)\s+(?:(@[^@]+@)\s+)?(\w+)(?: (.*))?$/.exec(line);
    if (!m) continue;
    const level = +m[1], tag = m[3].toUpperCase(), v = (m[4] || '').trim();
    if (level === 0) {
      cur = null; sub = null; head = tag;
      if (tag === 'INDI' && m[2]) cur = people[m[2]] = { ref: m[2] };
      if (tag === 'FAM' && m[2]) cur = fams[m[2]] = { kids: [] };
      continue;
    }
    if (!cur) continue;
    if (level === 1) {
      sub = tag;
      if (head === 'INDI') {
        if (tag === 'NAME' && !cur.named) { cur.named = true; const n = /^([^/]*)(?:\/([^/]*)\/)?/.exec(v); cur.given = n[1].trim(); cur.surname = (n[2] || '').trim(); }
        if (tag === 'SEX') cur.sex = v === 'F' ? 'female' : v === 'M' ? 'male' : undefined;
        if (tag === 'BIRT' && !cur.birth) cur.birth = {};
        if (tag === 'DEAT') { cur.death ??= {}; cur.living = false; }
        if (tag === 'OCCU') cur.occupation = v;
      } else { if (tag === 'HUSB') cur.husb = v; if (tag === 'WIFE') cur.wife = v; if (tag === 'CHIL') cur.kids.push(v); }
    } else if (level === 2 && head === 'INDI') {
      const box = sub === 'BIRT' ? cur.birth : sub === 'DEAT' ? cur.death : null;
      if (box && tag === 'DATE') box.date ??= v;
      if (box && tag === 'PLAC') box.place ??= v.replace(/,\s*(?=,|$)/g, '');
      if (sub === 'NAME' && tag === 'GIVN' && !cur.given) cur.given = v;
      if (sub === 'NAME' && tag === 'SURN' && !cur.surname) cur.surname = v;
    }
  }
  for (const [ref, f] of Object.entries(fams)) {
    // Brothers and sisters with no parents named: an unnamed parent keeps them together.
    if (!people[f.husb] && !people[f.wife] && f.kids.filter((k) => people[k]).length > 1) { f.husb = `unnamed ${ref}`; people[f.husb] = { ref: f.husb, sex: 'male', unnamed: true, note: 'The file you added does not name this parent.' }; }
    for (const k of f.kids) if (people[k]) { if (people[f.husb]) people[k].father ??= f.husb; if (people[f.wife]) people[k].mother ??= f.wife; }
    if (people[f.husb] && people[f.wife]) (people[f.husb].spouses ??= []).push(f.wife);
  }
  return Object.values(people);
}

export function writeGedcom(tree) {
  const ids = Object.keys(tree.people), no = Object.fromEntries(ids.map((id, i) => [id, `@I${i + 1}@`]));
  const fams = new Map();
  const fam = (f, m) => { const k = `${f || ''}|${m || ''}`; if (!fams.has(k)) fams.set(k, { f, m, kids: [] }); return fams.get(k); };
  for (const p of Object.values(tree.people)) {
    if (p.father || p.mother) fam(p.father, p.mother).kids.push(p.id);
    for (const s of p.spouses || []) { const o = tree.people[s]; if (!o) continue; const wife = p.sex === 'female' || o.sex === 'male'; fam(wife ? s : p.id, wife ? p.id : s); }
  }
  const list = [...fams.values()], src = Object.values(tree.sources), sn = Object.fromEntries(src.map((s, i) => [s.id, `@S${i + 1}@`]));
  const L = ['0 HEAD', '1 SOUR HEARTWOOD', '1 GEDC', '2 VERS 5.5.1', '2 FORM LINEAGE-LINKED', '1 CHAR UTF-8', '1 SUBM @U1@', '0 @U1@ SUBM', '1 NAME Heartwood'];
  for (const p of Object.values(tree.people)) {
    L.push(`0 ${no[p.id]} INDI`, `1 NAME ${clean(p.given)} /${clean(p.surname)}/`);
    if (p.sex) L.push(`1 SEX ${p.sex === 'female' ? 'F' : 'M'}`);
    for (const [k, tag] of [['birth', 'BIRT'], ['death', 'DEAT']]) if (p[k]) { L.push(`1 ${tag}`); if (p[k].date) L.push(`2 DATE ${clean(p[k].date)}`); if (p[k].place) L.push(`2 PLAC ${clean(p[k].place)}`); }
    if (p.occupation) L.push(`1 OCCU ${clean(p.occupation)}`);
    if (!p.hidden) L.push(`1 NOTE Certainty: ${p.certainty}`);
    for (const s of p.sources || []) if (sn[s]) L.push(`1 SOUR ${sn[s]}`);
    list.forEach((f, i) => { if (f.kids.includes(p.id)) L.push(`1 FAMC @F${i + 1}@`); if (f.f === p.id || f.m === p.id) L.push(`1 FAMS @F${i + 1}@`); });
  }
  list.forEach((f, i) => { L.push(`0 @F${i + 1}@ FAM`); if (no[f.f]) L.push(`1 HUSB ${no[f.f]}`); if (no[f.m]) L.push(`1 WIFE ${no[f.m]}`); for (const k of f.kids) L.push(`1 CHIL ${no[k]}`); });
  for (const s of src) { L.push(`0 ${sn[s.id]} SOUR`, `1 TITL ${clean(s.title)}`); if (s.archive) L.push(`1 AUTH ${clean(s.archive)}`); if (s.url || s.reference) L.push(`1 PUBL ${clean([s.reference, s.url].filter(Boolean).join(', '))}`); }
  return L.concat('0 TRLR', '').join('\r\n');
}
export { fullName };
