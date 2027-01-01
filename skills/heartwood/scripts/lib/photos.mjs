// Free historical pictures from Wikimedia Commons, with the credit each one needs.
const API = 'https://commons.wikimedia.org/w/api.php';
const UA = { 'user-agent': 'heartwood-skill/0.2 (family history tool)' };
const strip = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
export const free = (l) => /^(public domain|pd\b|cc0|cc by(-sa)? |cc-by(-sa)?-|no restrictions)/i.test(l || '');

export async function findPhotos(words, { limit = 8, width = 1280, fetchImpl = fetch, tries = 4, pause = 2500 } = {}) {
  const q = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', generator: 'search', gsrsearch: `${words} filetype:bitmap`, gsrnamespace: '6', gsrlimit: String(limit * 2), prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: String(width) });
  let json;
  // "Too busy" arrives as a normal answer. It must never be read as "nothing found".
  for (let n = 1; ; n++) {
    const r = await fetchImpl(`${API}?${q}`, { headers: UA, signal: AbortSignal.timeout(20_000) });
    json = r.ok ? await r.json() : { error: { info: `Wikimedia Commons answered ${r.status}` } };
    if (!json.error) break;
    if (n >= tries) throw new Error(json.error.info || 'Wikimedia Commons is busy. Try again in a minute');
    await new Promise((ok) => setTimeout(ok, pause * n));
  }
  const pages = json.query?.pages || [];
  return pages.sort((a, b) => a.index - b.index).map((p) => { const i = p.imageinfo?.[0], m = i?.extmetadata || {}; return i && { title: p.title.replace(/^File:|\.\w+$/g, ''), about: strip(m.ImageDescription?.value).slice(0, 260), date: strip(m.DateTimeOriginal?.value).replace(/\s*date QS:.*$/, '').slice(0, 60), by: strip(m.Artist?.value).replace(/^(.+?) \1$/, '$1').slice(0, 90), licence: strip(m.LicenseShortName?.value), page: i.descriptionurl, image: i.thumburl || i.url, width: i.width, height: i.height, mime: i.mime }; })
    .filter((x) => x && free(x.licence) && x.width >= 600 && /jpeg|png|webp/.test(x.mime)).slice(0, limit);
}
export async function getPhoto(url, fetchImpl = fetch) {
  const u = new URL(url); if (u.protocol !== 'https:' || !['upload.wikimedia.org', 'thumb.wikimedia.org', 'commons.wikimedia.org'].includes(u.hostname)) throw new Error('Only pictures from Wikimedia Commons can be downloaded this way');
  const r = await fetchImpl(u, { headers: UA, signal: AbortSignal.timeout(30_000) }); const type = r.headers.get('content-type') || '';
  if (!r.ok || !/^image\/(jpeg|png|webp)/.test(type)) throw new Error(`Could not get the picture (${r.status})`);
  const data = Buffer.from(await r.arrayBuffer()); if (data.length > 15e6) throw new Error('That picture is too big'); return { data, ext: type.includes('png') ? '.png' : type.includes('webp') ? '.webp' : '.jpg' };
}
