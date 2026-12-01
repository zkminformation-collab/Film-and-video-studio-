type CatalogRecord = {
  mal_id?: number;
  title?: string;
  chapters?: number | null;
  explicit_genres?: { name?: string }[];
};

async function lookupKitsu(filter: 'text' | 'slug', query: string) {
  const params = new URLSearchParams({ ['filter[' + filter + ']']: query, 'page[limit]': '6' });
  const response = await fetch('https://kitsu.io/api/edge/manga?' + params, {
    signal: AbortSignal.timeout(8000), redirect: 'error',
  }).catch(() => null);
  if (!response?.ok) return null;
  const result = await response.json() as { data?: { id: string; attributes?: {
    canonicalTitle?: string; slug?: string; chapterCount?: number | null; ageRating?: string; nsfw?: boolean;
  }}[] };
  return (result.data ?? []).flatMap(({ id, attributes }) => {
    if (!/^\d+$/.test(id) || !attributes?.canonicalTitle || !/^[a-z0-9-]+$/i.test(attributes.slug || '')) return [];
    const chapters = attributes.chapterCount;
    return [{
      id: Number(id), title: attributes.canonicalTitle,
      chapterCount: typeof chapters === 'number' && Number.isInteger(chapters) && chapters > 0 ? chapters : null,
      adult: attributes.nsfw === true || attributes.ageRating === 'R18',
      url: 'https://kitsu.app/manga/' + attributes.slug, source: 'Kitsu',
    }];
  });
}

export async function lookupManhwa(source: unknown) {
  const query = typeof source === 'string' ? source.trim() : '';
  if (!query || query.length > 200) throw new Error('Enter a series name, Kitsu link, or MyAnimeList manga link.');
  const origin = 'https://api.jikan.moe/v4/manga';
  let endpoint = origin;
  if (/^https?:\/\//i.test(query)) {
    const url = new URL(query);
    if (['kitsu.io', 'kitsu.app', 'www.kitsu.app'].includes(url.hostname)) {
      const slug = /^\/manga\/([a-z0-9-]+)(?:\/|$)/i.exec(url.pathname)?.[1];
      const matches = slug ? await lookupKitsu('slug', slug) : null;
      if (matches) return matches;
      throw new Error('The Kitsu catalog is unavailable. Try searching by series name.');
    }
    const id = /^\/manga\/([1-9]\d{0,9})(?:\/|$)/.exec(url.pathname)?.[1];
    if (!id || !['myanimelist.net', 'www.myanimelist.net'].includes(url.hostname)) {
      throw new Error('For this source, look up the series by name. The chapter link can still be used in Import Chapter.');
    }
    endpoint += '/' + id;
  } else {
    const matches = await lookupKitsu('text', query);
    if (matches?.length) return matches;
    endpoint += '?' + new URLSearchParams({ q: query, type: 'manhwa', limit: '6' });
  }

  const response = await fetch(endpoint, { signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (!response.ok) throw new Error('The chapter catalog is unavailable. Try again later.');
  const result = await response.json() as { data?: CatalogRecord | CatalogRecord[] };
  const matches = Array.isArray(result.data) ? result.data : result.data ? [result.data] : [];
  return matches.filter(item => Number.isInteger(item.mal_id) && typeof item.title === 'string').slice(0, 6).map(item => ({
    id: item.mal_id!,
    title: item.title!,
    chapterCount: typeof item.chapters === 'number' && Number.isInteger(item.chapters) && item.chapters > 0 ? item.chapters : null,
    adult: Boolean(item.explicit_genres?.some(genre => /hentai|erotica/i.test(genre.name || ''))),
    url: 'https://myanimelist.net/manga/' + item.mal_id,
    source: 'MyAnimeList via Jikan',
  }));
}
