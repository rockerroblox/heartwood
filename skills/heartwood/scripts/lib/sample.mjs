// An invented family, so people can look around before they add their own. Nobody here is real.
import { empty, fillLinks } from './tree.mjs';
const P = { manchester: ['Manchester, England', 53.48, -2.24, 'England'], oldham: ['Oldham, England', 53.54, -2.12, 'England'], halifax: ['Halifax, England', 53.72, -1.86, 'England'], whitby: ['Whitby, England', 54.49, -0.61, 'England'], krakow: ['Kraków, Galicia', 50.06, 19.94, 'Galicia'], tarnow: ['Tarnów, Galicia', 50.01, 20.99, 'Galicia'], lublin: ['Lublin, Poland', 51.25, 22.57, 'Poland'], kielce: ['Kielce, Poland', 50.87, 20.63, 'Poland'], newyork: ['New York, USA', 40.71, -73.99, 'United States'], brody: ['Brody, Galicia', 50.08, 25.15, 'Galicia'], lwow: ['Lwów, Galicia', 49.84, 24.03, 'Galicia'], odessa: ['Odessa, Russian Empire', 46.48, 30.72, 'Russian Empire'], petersburg: ['St Petersburg, Russian Empire', 59.94, 30.31, 'Russian Empire'], tver: ['Tver, Russian Empire', 56.86, 35.9, 'Russian Empire'], kazan: ['Kazan, Russian Empire', 55.79, 49.11, 'Russian Empire'], boston: ['Boston, USA', 42.36, -71.06, 'United States'], cork: ['Cork, Ireland', 51.9, -8.47, 'Ireland'], vilna: ['Vilna, Russian Empire', 54.69, 25.28, 'Russian Empire'] };
const ev = (date, p) => { const [place, lat, lng, region] = P[p] || []; return { date: String(date), ...(place ? { place, lat, lng, region } : {}) }; };
// path: f father, m mother. "fm" is the father's mother.
const seeds = [
  ['', 'Nina', 'Ashworth', 1994, 'manchester'],
  ['f', 'Daniel', 'Ashworth', 1962, 'manchester'], ['m', 'Rachel', 'Halpern', 1965, 'newyork'],
  ['ff', 'Peter', 'Ashworth', 1931, 'oldham', 2004, 'Mill engineer'], ['fm', 'Halina', 'Wrona', 1934, 'krakow', 2011, 'Seamstress'],
  ['mf', 'Leon', 'Halpern', 1933, 'newyork', 2009, 'Piano tuner'], ['mm', 'Vera', 'Sokolova', 1937, 'boston', 2018, 'Translator'],
  ['fff', 'Arthur', 'Ashworth', 1902, 'oldham', 1971, 'Cotton spinner'], ['ffm', 'Edith', 'Crabtree', 1905, 'halifax', 1988],
  ['fmf', 'Stanisław', 'Wrona', 1903, 'tarnow', 1944, 'Railway clerk'], ['fmm', 'Zofia', 'Malec', 1909, 'krakow', 1979],
  ['mff', 'Mojżesz', 'Halpern', 1898, 'brody', 1967, 'Bookbinder'], ['mfm', 'Rywka', 'Adler', 1904, 'lwow', 1983],
  ['mmf', 'Andrei', 'Sokolov', 1899, 'petersburg', 1962, 'Violinist'], ['mmm', 'Nora', 'Dunne', 1908, 'boston', 1990, 'Schoolteacher'],
  ['ffff', 'William', 'Ashworth', 1874, 'oldham', 1931], ['fffm', 'Sarah', 'Booth', 1878, 'manchester', 1950],
  ['ffmf', 'Joseph', 'Crabtree', 1871, 'halifax', 1940, 'Clogger'], ['ffmm', 'Hannah', 'Storr', 1877, 'whitby', 1949],
  ['fmff', 'Jan', 'Wrona', 1870, 'tarnow', 1922, 'Farmer'], ['fmfm', 'Agnieszka', 'Dudek', 1876, 'tarnow', 1938],
  ['fmmf', 'Tomasz', 'Malec', 1879, 'kielce', 1941], ['fmmm', 'Maria', 'Lis', 1884, 'lublin', 1961],
  ['mfff', 'Abraham', 'Halpern', 1868, 'brody', 1929, 'Paper merchant'], ['mffm', 'Chaja', 'Roth', 1873, 'brody'],
  ['mfmf', 'Izak', 'Adler', 1875, 'lwow', 1942], ['mfmm', 'Gitla', 'Landau', 1880, 'vilna', 1942],
  ['mmff', 'Pyotr', 'Sokolov', 1866, 'tver', 1919, 'Organ builder'], ['mmfm', 'Yelena', 'Orlova', 1874, 'kazan', 1936],
  ['mmmf', 'Michael', 'Dunne', 1872, 'cork', 1945, 'Dock worker'],
  ['fffff', 'James', 'Ashworth', 1846, 'oldham', 1899], ['ffffm', 'Alice', 'Holt', 1850, 'oldham', 1921], ['ffmmf', 'Robert', 'Storr', 1845, 'whitby', 1890, 'Ship’s carpenter'], ['ffmmm', 'Jane', 'Verrill', 1849, 'whitby', 1917],
  ['fmfff', 'Wojciech', 'Wrona', 1838, 'tarnow', 1901], ['fmffm', 'Katarzyna', 'Zając', 1844, 'tarnow', 1910], ['fmmff', 'Józef', 'Malec', 1851, 'kielce', 1912],
  ['mffff', 'Salomon', 'Halpern', 1839, 'brody', 1904], ['mfffm', 'Ester', 'Blum', 1845, 'brody', 1911], ['mfmff', 'Dawid', 'Adler', 1847, 'lwow', 1915],
  ['mmfff', 'Ivan', 'Sokolov', 1835, 'tver', 1892], ['mmfmf', 'Dmitri', 'Orlov', 1848, 'kazan', 1909], ['mmfmm', 'Anna', 'Belova', 1852, 'odessa', 1920],
  ['ffmmff', 'Thomas', 'Storr', 1812, 'whitby', 1870, 'Whaler'], ['fmffff', 'Maciej', 'Wrona', 1806, 'tarnow', 1865], ['mfffff', 'Hersz', 'Halpern', 1808, 'brody', 1871],
];
// The lines go on past the people above, so the example shows what a well-researched tree looks like.
const POOL = {
  ff: { depth: 10, go: .97, towns: ['oldham', 'manchester', 'halifax', 'whitby'], m: 'William John Thomas James Robert George Henry Samuel Edward Joseph Richard Matthew'.split(' '), f: 'Mary Elizabeth Ann Sarah Jane Hannah Alice Margaret Ellen Martha Grace Agnes'.split(' '), s: 'Hartley Schofield Buckley Whitehead Kershaw Ogden Lees Butterworth Mellor Greenwood Sutcliffe Barker Harland Dobson Pickering Chadwick Taylor Wrigley Garside Hopwood'.split(' ') },
  fm: { depth: 10, go: .95, towns: ['tarnow', 'krakow', 'kielce', 'lublin'], m: 'Jan Józef Wojciech Maciej Franciszek Andrzej Stanisław Kazimierz Michał Szymon Walenty Błażej'.split(' '), f: 'Maria Anna Katarzyna Agnieszka Zofia Marianna Regina Jadwiga Franciszka Barbara Tekla Rozalia'.split(' '), s: 'Kozioł Pawlik Mazur Wójcik Gawron Sroka Kania Stachura Nowak Bielak Cygan Jarosz Kulig Mróz Sikora Zięba Baran Gołąb'.split(' ') },
  mf: { depth: 8, go: .93, towns: ['brody', 'lwow'], m: 'Abraham Izak Jakub Mojżesz Samuel Leib Hersz Dawid Chaim Salomon Mendel Josef'.split(' '), f: 'Sara Rywka Chaja Ester Gitla Feiga Malka Rachel Lea Mindel Hinde Perl'.split(' '), s: 'Kessler Landau Sperber Margulies Rappaport Horowitz Byk Nathansohn Kahane Ginsberg Rosenfeld Weiss'.split(' ') },
  mm: { depth: 9, go: .93, towns: ['tver', 'petersburg', 'kazan', 'odessa'], m: 'Ivan Pyotr Nikolai Dmitri Aleksei Fyodor Grigori Mikhail Vasili Stepan Yakov Andrei'.split(' '), f: 'Anna Maria Yelena Praskovya Natalya Tatyana Avdotya Darya Irina Marfa Ksenia Olga'.split(' '), s: 'Orlov Belov Kuznetsov Morozov Volkov Smirnov Zaitsev Lebedev Novikov Golubev Vinogradov Ryabov'.split(' ') },
};
function deepen(rows) {
  let seed = 41; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, any = (l) => l[Math.floor(rnd() * l.length)];
  const all = [...rows], has = new Set(rows.map((r) => r[0]));
  for (let n = 0; n < all.length; n++) {
    const [k, , surname, born, place] = all[n], o = POOL[k.slice(0, 2)];
    if (k.length < 3 || !o || k.length >= o.depth || k.startsWith('mmm')) continue;
    for (const x of ['f', 'm']) {
      if (has.has(k + x) || rnd() > o.go - Math.max(0, k.length - 5) * .05) continue;
      const fam = x === 'f' ? surname : any(o.s), ru = k.startsWith('mm'), last = ru ? (x === 'f' ? fam.replace(/([oe]v)a$/, '$1') : fam.replace(/a$/, '') + 'a') : fam;
      const y = born - 23 - Math.floor(rnd() * 13); has.add(k + x); all.push([k + x, any(o[x === 'f' ? 'm' : 'f']), last, y, rnd() < .68 ? place : any(o.towns), y + 34 + Math.floor(rnd() * 46)]);
    }
  }
  return all;
}
const C = 'https://commons.wikimedia.org/wiki/File:';
const PICS = {
  boat: ['boat.jpg', 'Beaching the Gratitude, 1890s', 'Frank Meadow Sutcliffe, public domain', C + 'Frank_Meadow_Sutcliffe_-_Beaching_the_Gratitude_-_Google_Art_Project.jpg'],
  brody: ['brody.jpg', 'The market square in Brody, 1914', 'Unknown photographer, public domain', C + 'Market_square_of_Brody_(western_Ukraine),_1914.jpg'],
  newyork: ['newyork.jpg', 'Mulberry Street, New York, around 1900', 'Detroit Publishing Co., public domain', C + 'Mulberry_Street_NYC_c1900_LOC_3g04637u_edit.jpg'],
  ellis: ['ellis.jpg', 'Arrivals at Ellis Island, 1902', 'Unknown photographer, public domain', C + 'Ellis_island_1902.jpg'],
  tarnow: ['tarnow.jpg', 'Tarnów on a postcard from around 1900', 'Unknown publisher, public domain', C + 'Tarn%C3%B3w_-_Og%C3%B3lny_widok_-_Totalansicht.jpg'],
  petersburg: ['petersburg.jpg', 'Nevsky Prospekt, St Petersburg, 1890s', 'Unknown photographer, public domain', C + 'SPB_Nevsky_Prospekt_and_Admiralty_1890-1900.jpg'],
};
const photo = (file, caption, credit, source) => ({ file: `sample:${file}`, caption, credit, source });
export function sampleTree() {
  const rows = deepen(seeds);
  const t = { ...empty('The Ashworth example'), sample: true, root: 'p', regions: ['uk', 'us', 'poland', 'galicia', 'jewish', 'russia'] };
  const has = new Set(rows.map((r) => r[0]));
  rows.forEach(([k, given, surname, born, place, died, occupation], i) => {
    const g = k.length, certainty = g < 2 ? 'told' : ['mffm', 'fmmff', 'mfmff', 'mmfmm', 'fmffff', 'mfffff'].includes(k) ? 'possible' : g > 5 && (i * 7) % 11 < g - 5 ? 'possible' : g > 3 && i % 3 === 0 ? 'likely' : 'proven';
    t.people[`p${k}`] = { id: `p${k}`, given, surname, sex: !k || k.endsWith('m') ? 'female' : 'male', birth: ev(born, place), ...(died ? { death: { date: String(died) } } : {}), ...(g > 2 ? { living: false } : {}), occupation, certainty, spouses: [], sources: [], father: has.has(`${k}f`) ? `p${k}f` : null, mother: has.has(`${k}m`) ? `p${k}m` : null, by: 'agent' };
  });
  for (const k of has) if (k.endsWith('f') && has.has(`${k.slice(0, -1)}m`)) { const a = `p${k}`, b = `p${k.slice(0, -1)}m`; t.people[a].spouses = [b]; t.people[b].spouses = [a]; }
  const extra = (id, given, surname, sex, born, place, father, mother, died) => { t.people[id] = { id, given, surname, sex, birth: ev(born, place), ...(died ? { death: { date: String(died) } } : {}), certainty: 'proven', spouses: [], sources: [], father, mother, by: 'agent' }; };
  extra('ignacy', 'Ignacy', 'Wrona', 'male', 1872, 'tarnow', 'pfmfff', 'pfmffm', 1937); extra('ruth', 'Ruth', 'Halpern', 'female', 1929, 'newyork', 'pmff', 'pmfm', 2001); extra('fred', 'Fred', 'Ashworth', 'male', 1928, 'oldham', 'pfff', 'pffm', 1944);
  const rec = (id, title, archive, reference, date, language, original, translation, people, review) => { t.sources[id] = { id, title, archive, reference, date, language, original, translation, people, review, url: '', by: 'agent' }; for (const p of people) t.people[p].sources.push(id); };
  rec('wrona-baptism', 'Baptism of Stanisław Wrona', 'Example parish register, Tarnów', 'Example only, entry 41', '1903', 'Latin', 'Stanislaus, filius legitimus Joannis Wrona, agricolae, et Agnetis Dudek.', 'Stanisław, legitimate son of Jan Wrona, farmer, and Agnieszka Dudek.', ['pfmf', 'pfmff', 'pfmfm']);
  rec('halpern-manifest', 'Ship arrival of Mojżesz Halpern', 'Example passenger list, New York', 'Example only, line 12', '1921', 'English', 'Halpern, Mojzesz, 23, bookbinder, last residence Brody, going to uncle S. Blum, Rivington St.', '', ['pmff'], true);
  rec('ashworth-census', 'Ashworth household', 'Example census page, Oldham', 'Example only, schedule 88', '1911', 'English', 'William Ashworth, head, 37, cotton mill overlooker. Sarah, wife, 33. Arthur, son, 8, at school.', '', ['pffff', 'pfffm', 'pfff']);
  const story = (id, title, year, place, text, people, sources, certainty, review) => { t.stories[id] = { id, title, year, place, text, people, sources, certainty, review, by: 'agent' }; };
  story('bookbinder', 'The bookbinder who crossed with two presses', '1921', 'Brody to New York', 'Mojżesz Halpern was 23 when he left Brody. The passenger list gives his trade as bookbinder and an uncle on Rivington Street as his contact.\n\nThe family says he brought two small presses with him. No record mentions them, so that part is still a family memory.', ['pmff', 'pmffff'], ['halpern-manifest'], 'likely', true);
  story('violin', 'A violin for a winter coat', '1919', 'St Petersburg', 'Vera used to say that her father Andrei sold his violin for a coat on the way out of Russia, and played borrowed instruments for the next eleven years.\n\nNobody has found a record of it yet. Ask the Boston side whether a photograph of the second violin survives.', ['pmmf', 'pmm'], [], 'told');
  story('storr', 'Three generations of Whitby ships', '1845', 'Whitby', 'Thomas Storr went to sea on whalers. His son Robert stayed on land and repaired them. His granddaughter Hannah moved inland to Halifax and married a man who made clogs.', ['pffmmff', 'pffmmf', 'pffmm'], [], 'likely');
  const p = (k) => photo(...PICS[k]);
  story('wrona', 'The same field for three hundred years', '1838', 'Tarnów', 'Every Wrona in this tree was born within a day’s walk of Tarnów until 1934. The registers give the same house number for five generations in a row.\n\nThen Halina was born in Kraków, and by 1962 her son was a Manchester boy.', ['pfmfff', 'pfmf', 'pfm'], ['wrona-baptism'], 'likely');
  t.stories.bookbinder.images = [p('ellis'), p('brody'), p('newyork')]; t.stories.violin.images = [p('petersburg')]; t.stories.storr.images = [p('boat')]; t.stories.wrona.images = [p('tarnow')];
  t.places = { 'Brody, Galicia': { text: 'A border town of merchants, where the Halperns sold paper.', photo: p('brody') }, 'New York, USA': { text: 'Mojżesz landed in 1921 and found work binding books.', photo: p('newyork') }, 'Tarnów, Galicia': { text: 'Three hundred years of Wronas in one parish.', photo: p('tarnow') }, 'Whitby, England': { text: 'The Storrs went to sea, then mended the boats.', photo: p('boat') }, 'St Petersburg, Russian Empire': { text: 'Andrei played the violin here until 1919.', photo: p('petersburg') } };
  t.famous.ignacy = { id: 'ignacy', name: 'Ignacy Wrona', known: 'Mapmaker in this example family', years: '1872 to 1937', relation: 'Great-great-granduncle', certainty: 'likely', sources: [], people: [], path: [{ id: 'p', name: 'Nina Ashworth', certainty: 'told' }, { id: 'pf', name: 'Daniel Ashworth', certainty: 'proven' }, { id: 'pfm', name: 'Halina Wrona', certainty: 'proven' }, { id: 'pfmf', name: 'Stanisław Wrona', certainty: 'proven' }, { id: 'pfmff', name: 'Jan Wrona', certainty: 'proven' }, { id: 'pfmfff', name: 'Wojciech Wrona', certainty: 'likely', note: 'Shared ancestor' }, { id: 'ignacy', name: 'Ignacy Wrona', certainty: 'likely' }] };
  t.plan = [
    { id: 'a', title: 'Trace the Wrona family in Tarnów', why: 'Baptisms name both parents', state: 'done', result: 'Found three generations', region: 'galicia' },
    { id: 'b', title: 'Find who Chaja Roth’s parents were', why: 'The Halpern line stops here', state: 'doing', region: 'jewish' },
    { id: 'c', title: 'Find Michael Dunne’s arrival from Cork', why: 'It may name his home parish', state: 'next', region: 'us' },
    { id: 'd', title: 'Check the two Maciej Wronas', why: 'Two men of that name lived in the same parish', state: 'next', region: 'galicia' }];
  const go = (site, url, cost = 'free', ready = false) => ({ site, url, cost, ready, rules: '' });
  const want = (id, x) => { t.tasks[id] = { id, kind: 'record', state: 'open', files: [], by: 'agent', ...x }; };
  t.tasks = {};
  want('roth', { title: 'Marriage of Chaja Roth', record: 'marriage', person: 'pmffm', why: 'It should name her parents', look: 'A marriage in Brody with Abraham Halpern. Look for the column with the parents of the bride.', places: [go('Gesher Galicia', 'https://search.geshergalicia.org/'), go('JewishGen', 'https://www.jewishgen.org/databases/all/', 'free account')], fields: [['Surname', 'Roth'], ['First name', 'Chaja'], ['Place', 'Brody'], ['Years', '1890 to 1900']] });
  want('dunne', { title: 'Ship arrival of Michael Dunne', record: 'ship', person: 'pmmmf', why: 'It may name his home parish in Cork', look: 'A man of about 20, arriving in Boston from Queenstown.', places: [go('FamilySearch', 'https://www.familysearch.org/en/search/', 'free account'), go('Ancestry', 'https://www.ancestry.com/search/', 'paid')], fields: [['Surname', 'Dunne'], ['First name', 'Michael'], ['Years', '1888 to 1896']] });
  want('violin', { kind: 'relative', title: 'A question for the Boston side', person: 'pmmf', why: 'The violin story has no record behind it', question: 'Do you remember Vera talking about her father’s violin? Did anyone keep a photo of him playing?' });
  want('storr', { title: 'Baptism of Thomas Storr', record: 'birth', person: 'pffmmff', state: 'reading', why: '' });
  want('wrona', { title: 'Baptism of Stanisław Wrona', record: 'birth', person: 'pfmf', state: 'done', result: 'Names both parents, and the house number', found: ['wrona-baptism'] });
  want('ashworth', { title: 'Census page for the Ashworths', record: 'census', person: 'pfff', state: 'done', result: 'Puts Arthur in Oldham in 1911', found: ['ashworth-census'] });
  const sketch = (id, role, note, clue, x = {}) => { t.people[id] = { id, role, note, clue, certainty: 'told', spouses: [], sources: [], father: null, mother: null, by: 'user', ...x }; };
  sketch('canada', 'Halina’s sister who went to Canada', 'A baker, maybe called Rose.', 'A Róża Wrona, 24, sailed from Gdynia to Halifax in 1930. Her town matches. Her age is two years out.', { seeking: true });
  sketch('pmmmm', 'Nora’s mother', 'She sang in church.', 'Nora’s baptism should name her. Your agent is working out which Boston parish.', { sex: 'female', seeking: true }); t.people.pmmm.mother = 'pmmmm';
  return fillLinks(t);
}
