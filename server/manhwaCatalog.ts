type CatalogRecord = {
  mal_id?: number;
  title?: string;
  chapters?: number | null;
  explicit_genres?: { name?: string }[];
};

export async function lookupManhwa(source: unknown) {
  const query = typeof source === 'string' ? source.trim() : '';
  if (!query || query.length > 200) throw new Error('Enter a series name or a MyAnimeList manga link.');
  const origin = 'https://api.jikan.moe/v4/manga';
  let endpoint = origin;
  if (/^https?:\/\//i.test(query)) {
    const url = new URL(query);
    const id = /^\/manga\/([1-9]\d{0,9})(?:\/|$)/.exec(url.pathname)?.[1];
    if (!id || !['myanimelist.net', 'www.myanimelist.net'].includes(url.hostname)) {
      throw new Error('For this source, look up the series by name. The chapter link can still be used in Import Chapter.');
    }
    endpoint += '/' + id;
  } else {
    endpoint += '?' + new URLSearchParams({ q: query, type: 'manhwa', limit: '6' });
  }

  const response = await fetch(endpoint, { signal: AbortSignal.timeout(12_000), redirect: 'error' }).catch(() => null);
  if (!response?.ok) throw new Error('The chapter catalog is unavailable. Try again later.');
  const result = await response.json() as { data?: CatalogRecord | CatalogRecord[] };
  const matches = Array.isArray(result.data) ? result.data : result.data ? [result.data] : [];
  return matches.filter(item => Number.isInteger(item.mal_id) && typeof item.title === 'string').slice(0, 6).map(item => ({
    id: item.mal_id!,
    title: item.title!,
    chapterCount: typeof item.chapters === 'number' && Number.isInteger(item.chapters) && item.chapters > 0 ? item.chapters : null,
    adult: Boolean(item.explicit_genres?.some(genre => /hentai|erotica/i.test(genre.name || ''))),
    url: 'https://myanimelist.net/manga/' + item.mal_id,
  }));
}
