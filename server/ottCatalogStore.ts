import pg from 'pg';
import { randomUUID } from 'node:crypto';

export interface OttCategory {
  id: string;
  name: string;
  slug: string;
}

export interface OttSubtitleTrack {
  lang: 'kn' | 'en';
  label: string;
  url: string;
}

export interface OttEpisode {
  id: string;
  titleId: string;
  seasonNo: number;
  epNo: number;
  name: string;
  hlsUrl: string;
  fallbackMp4Url: string;
  subtitleUrl: string;
  subtitles: OttSubtitleTrack[];
  durationSec: number;
}

export interface OttTitle {
  id: string;
  title: string;
  slug: string;
  type: 'series' | 'film';
  categorySlug: string;
  language: string;
  isKids: boolean;
  description: string;
  posterUrl: string;
  createdAt: string;
  episodes: OttEpisode[];
}

export interface OttWatchProgress {
  userId: string;
  episodeId: string;
  progressSec: number;
  updatedAt: string;
}

export interface OttContentReport {
  id: string;
  titleId?: string;
  episodeId?: string;
  userId?: string;
  reason: 'playback_error' | 'inappropriate' | 'copyright' | 'other';
  details: string;
  createdAt: string;
}

const DEFAULT_CATEGORIES: OttCategory[] = [
  { id: 'cat-kannada', name: 'Kannada Cartoons', slug: 'kannada-cartoons' },
  { id: 'cat-kids', name: 'Kids', slug: 'kids' },
  { id: 'cat-anime', name: 'Anime', slug: 'anime' },
  { id: 'cat-short', name: 'Short Films', slug: 'short-films' },
];

const SEED_TITLES: OttTitle[] = [
  {
    id: 'title-forest-fireflies',
    title: 'ಕಾಡಿನ ಮಿಂಚುಹುಳುಗಳು (Forest Fireflies)',
    slug: 'forest-fireflies',
    type: 'series',
    categorySlug: 'kannada-cartoons',
    language: 'Kannada',
    isKids: true,
    description: 'A gentle Kannada animated fable set in the Western Ghats about curiosity and friendship.',
    posterUrl: '/assets/images/cartoon_forest_bg_1794980040735.jpg',
    createdAt: '2026-01-01T00:00:00.000Z',
    episodes: [
      {
        id: 'ep-fireflies-1',
        titleId: 'title-forest-fireflies',
        seasonNo: 1,
        epNo: 1,
        name: 'Episode 1: The Glowing Grove',
        hlsUrl: '',
        fallbackMp4Url: '/assets/cartoon-samples/forest-fireflies.mp4',
        subtitleUrl: '',
        subtitles: [],
        durationSec: 12,
      },
      {
        id: 'ep-fireflies-2',
        titleId: 'title-forest-fireflies',
        seasonNo: 1,
        epNo: 2,
        name: 'Episode 2: River Lanterns',
        hlsUrl: '',
        fallbackMp4Url: '/assets/cartoon-samples/river-lantern.mp4',
        subtitleUrl: '',
        subtitles: [],
        durationSec: 12,
      },
    ],
  },
  {
    id: 'title-cloud-balloon',
    title: 'ಮೋಡದ ಬಲೂನ್ (Cloud Balloon)',
    slug: 'cloud-balloon',
    type: 'film',
    categorySlug: 'kids',
    language: 'Kannada',
    isKids: true,
    description: 'Kids adventure across floating islands aboard a hand-painted hot air balloon.',
    posterUrl: '/assets/images/cartoon_adventure_thumb_1794924309261.jpg',
    createdAt: '2026-01-02T00:00:00.000Z',
    episodes: [
      {
        id: 'ep-cloud-1',
        titleId: 'title-cloud-balloon',
        seasonNo: 1,
        epNo: 1,
        name: 'Full Short Film',
        hlsUrl: '',
        fallbackMp4Url: '/assets/cartoon-samples/cloud-balloon.mp4',
        subtitleUrl: '',
        subtitles: [],
        durationSec: 15,
      },
    ],
  },
  {
    id: 'title-neon-orbit',
    title: 'Neon Orbit',
    slug: 'neon-orbit',
    type: 'series',
    categorySlug: 'anime',
    language: 'English',
    isKids: false,
    description: 'Stylized sci-fi anime shorts exploring orbital stations and deep-space couriers.',
    posterUrl: '/assets/images/cinema_cyberpunk_alley_1794406568416.jpg',
    createdAt: '2026-01-03T00:00:00.000Z',
    episodes: [
      {
        id: 'ep-neon-1',
        titleId: 'title-neon-orbit',
        seasonNo: 1,
        epNo: 1,
        name: 'Episode 1: Orbital Drift',
        hlsUrl: '',
        fallbackMp4Url: '/assets/cartoon-samples/neon-orbit.mp4',
        subtitleUrl: '',
        subtitles: [],
        durationSec: 12,
      },
    ],
  },
  {
    id: 'title-sunrise-valley',
    title: 'ಸೂರ್ಯೋದಯದ ಕಣಿವೆ (Sunrise Valley)',
    slug: 'sunrise-valley',
    type: 'film',
    categorySlug: 'short-films',
    language: 'Kannada',
    isKids: false,
    description: 'An indie animated short film celebrating dawn over rural Karnataka hills.',
    posterUrl: '/assets/images/cartoon_short_city_1794924309971.jpg',
    createdAt: '2026-01-04T00:00:00.000Z',
    episodes: [
      {
        id: 'ep-sunrise-1',
        titleId: 'title-sunrise-valley',
        seasonNo: 1,
        epNo: 1,
        name: 'Short Film Master',
        hlsUrl: '',
        fallbackMp4Url: '/assets/cartoon-samples/sunrise-valley.mp4',
        subtitleUrl: '',
        subtitles: [],
        durationSec: 14,
      },
    ],
  },
];

const memoryCategories: OttCategory[] = [...DEFAULT_CATEGORIES];
const memoryTitles: OttTitle[] = SEED_TITLES.map((t) => ({
  ...t,
  episodes: t.episodes.map((e) => ({ ...e, subtitles: [...e.subtitles] })),
}));
const memoryWatchHistory = new Map<string, OttWatchProgress>();
const memoryReports: OttContentReport[] = [];

let ottPool: pg.Pool | undefined;
let ottSetup: Promise<void> | undefined;

function getOttPool(): pg.Pool | null {
  if (!process.env.DATABASE_URL) return null;
  return (ottPool ??= new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 4,
    connectionTimeoutMillis: 5000,
    query_timeout: 10000,
  }));
}

export async function initOttDb(): Promise<pg.Pool | null> {
  const db = getOttPool();
  if (!db) return null;
  await (ottSetup ??= (async () => {
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query(`
        CREATE SCHEMA IF NOT EXISTS ott;
        CREATE TABLE IF NOT EXISTS ott.categories (
          id text PRIMARY KEY,
          name text NOT NULL,
          slug text NOT NULL UNIQUE
        );
        CREATE TABLE IF NOT EXISTS ott.titles (
          id text PRIMARY KEY,
          title text NOT NULL,
          slug text NOT NULL UNIQUE,
          type text NOT NULL,
          category_slug text NOT NULL,
          language text NOT NULL,
          is_kids boolean NOT NULL DEFAULT false,
          description text NOT NULL DEFAULT '',
          poster_url text NOT NULL DEFAULT '',
          created_at timestamptz NOT NULL DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS ott.episodes (
          id text PRIMARY KEY,
          title_id text NOT NULL REFERENCES ott.titles(id) ON DELETE CASCADE,
          season_no integer NOT NULL DEFAULT 1,
          ep_no integer NOT NULL DEFAULT 1,
          name text NOT NULL,
          hls_url text NOT NULL DEFAULT '',
          fallback_mp4_url text NOT NULL DEFAULT '',
          subtitle_url text NOT NULL DEFAULT '',
          subtitles jsonb NOT NULL DEFAULT '[]',
          duration_sec integer NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS ott.watch_history (
          user_id text NOT NULL,
          episode_id text NOT NULL REFERENCES ott.episodes(id) ON DELETE CASCADE,
          progress_sec integer NOT NULL DEFAULT 0,
          updated_at timestamptz NOT NULL DEFAULT now(),
          PRIMARY KEY (user_id, episode_id)
        );
        CREATE TABLE IF NOT EXISTS ott.content_reports (
          id text PRIMARY KEY,
          title_id text,
          episode_id text,
          user_id text,
          reason text NOT NULL,
          details text NOT NULL DEFAULT '',
          created_at timestamptz NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS ott_titles_category_idx ON ott.titles(category_slug, is_kids);
      `);
      for (const cat of DEFAULT_CATEGORIES) {
        await client.query(
          'INSERT INTO ott.categories (id, name, slug) VALUES ($1, $2, $3) ON CONFLICT (slug) DO NOTHING',
          [cat.id, cat.name, cat.slug],
        );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  })().catch((err) => {
    ottSetup = undefined;
    throw err;
  }));
  return db;
}

export async function listOttCategories(): Promise<OttCategory[]> {
  const db = await initOttDb();
  if (!db) return memoryCategories;
  const { rows } = await db.query('SELECT id, name, slug FROM ott.categories ORDER BY name ASC');
  return rows;
}

export async function listOttTitles(filter: {
  category?: string;
  q?: string;
  language?: string;
  kidsOnly?: boolean;
} = {}): Promise<OttTitle[]> {
  const q = (filter.q || '').trim().toLowerCase();
  const db = await initOttDb();
  if (!db) {
    return memoryTitles.filter((item) => {
      if (filter.kidsOnly && !item.isKids) return false;
      if (filter.category && item.categorySlug !== filter.category) return false;
      if (filter.language && item.language.toLowerCase() !== filter.language.toLowerCase()) return false;
      if (q && !item.title.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }
  const { rows: titleRows } = await db.query(
    `SELECT id, title, slug, type, category_slug AS "categorySlug", language, is_kids AS "isKids",
            description, poster_url AS "posterUrl", created_at AS "createdAt"
     FROM ott.titles ORDER BY created_at DESC`,
  );
  const { rows: epRows } = await db.query(
    `SELECT id, title_id AS "titleId", season_no AS "seasonNo", ep_no AS "epNo", name,
            hls_url AS "hlsUrl", fallback_mp4_url AS "fallbackMp4Url", subtitle_url AS "subtitleUrl",
            subtitles, duration_sec AS "durationSec"
     FROM ott.episodes ORDER BY season_no ASC, ep_no ASC`,
  );
  const epByTitle = new Map<string, OttEpisode[]>();
  for (const ep of epRows) {
    const list = epByTitle.get(ep.titleId) || [];
    list.push(ep);
    epByTitle.set(ep.titleId, list);
  }
  const combined: OttTitle[] = titleRows.map((row) => ({
    ...row,
    createdAt: new Date(row.createdAt).toISOString(),
    episodes: epByTitle.get(row.id) || [],
  }));
  const source = combined.length > 0 ? combined : memoryTitles;
  return source.filter((item) => {
    if (filter.kidsOnly && !item.isKids) return false;
    if (filter.category && item.categorySlug !== filter.category) return false;
    if (filter.language && item.language.toLowerCase() !== filter.language.toLowerCase()) return false;
    if (q && !item.title.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) return false;
    return true;
  });
}

export async function getOttTitleBySlug(slug: string): Promise<OttTitle | null> {
  const all = await listOttTitles();
  return all.find((item) => item.slug === slug) || null;
}

export async function createOttTitle(input: {
  title: string;
  slug: string;
  type: 'series' | 'film';
  categorySlug: string;
  language: string;
  isKids: boolean;
  description: string;
  posterUrl?: string;
}): Promise<OttTitle> {
  const created: OttTitle = {
    id: randomUUID(),
    title: input.title,
    slug: input.slug,
    type: input.type,
    categorySlug: input.categorySlug,
    language: input.language,
    isKids: input.isKids,
    description: input.description,
    posterUrl: input.posterUrl || '/assets/images/cartoon_character_hero_1794924310265.jpg',
    createdAt: new Date().toISOString(),
    episodes: [],
  };
  const db = await initOttDb();
  if (!db) {
    memoryTitles.unshift(created);
    return created;
  }
  await db.query(
    `INSERT INTO ott.titles (id, title, slug, type, category_slug, language, is_kids, description, poster_url, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      created.id,
      created.title,
      created.slug,
      created.type,
      created.categorySlug,
      created.language,
      created.isKids,
      created.description,
      created.posterUrl,
      created.createdAt,
    ],
  );
  return created;
}

export async function addOttEpisode(
  titleId: string,
  input: {
    seasonNo: number;
    epNo: number;
    name: string;
    hlsUrl?: string;
    fallbackMp4Url?: string;
    subtitleUrl?: string;
    subtitles?: OttSubtitleTrack[];
    durationSec?: number;
  },
): Promise<OttEpisode | null> {
  const episode: OttEpisode = {
    id: randomUUID(),
    titleId,
    seasonNo: input.seasonNo,
    epNo: input.epNo,
    name: input.name,
    hlsUrl: input.hlsUrl || '',
    fallbackMp4Url: input.fallbackMp4Url || '',
    subtitleUrl: input.subtitleUrl || '',
    subtitles: input.subtitles || [],
    durationSec: input.durationSec || 0,
  };
  const db = await initOttDb();
  if (!db) {
    const parent = memoryTitles.find((t) => t.id === titleId);
    if (!parent) return null;
    parent.episodes.push(episode);
    return episode;
  }
  const exists = await db.query('SELECT 1 FROM ott.titles WHERE id = $1', [titleId]);
  if (!exists.rowCount) return null;
  await db.query(
    `INSERT INTO ott.episodes (id, title_id, season_no, ep_no, name, hls_url, fallback_mp4_url, subtitle_url, subtitles, duration_sec)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      episode.id,
      episode.titleId,
      episode.seasonNo,
      episode.epNo,
      episode.name,
      episode.hlsUrl,
      episode.fallbackMp4Url,
      episode.subtitleUrl,
      JSON.stringify(episode.subtitles),
      episode.durationSec,
    ],
  );
  return episode;
}

export async function upsertWatchHistory(
  userId: string,
  episodeId: string,
  progressSec: number,
): Promise<OttWatchProgress> {
  const record: OttWatchProgress = {
    userId,
    episodeId,
    progressSec: Math.max(0, Math.floor(progressSec)),
    updatedAt: new Date().toISOString(),
  };
  const db = await initOttDb();
  if (!db) {
    memoryWatchHistory.set(`${userId}:${episodeId}`, record);
    return record;
  }
  await db.query(
    `INSERT INTO ott.watch_history (user_id, episode_id, progress_sec, updated_at)
     VALUES ($1,$2,$3,$4)
     ON CONFLICT (user_id, episode_id)
     DO UPDATE SET progress_sec = EXCLUDED.progress_sec, updated_at = EXCLUDED.updated_at`,
    [record.userId, record.episodeId, record.progressSec, record.updatedAt],
  );
  return record;
}

export async function listWatchHistory(userId: string): Promise<OttWatchProgress[]> {
  const db = await initOttDb();
  if (!db) {
    return Array.from(memoryWatchHistory.values())
      .filter((entry) => entry.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  const { rows } = await db.query(
    `SELECT user_id AS "userId", episode_id AS "episodeId", progress_sec AS "progressSec", updated_at AS "updatedAt"
     FROM ott.watch_history WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 50`,
    [userId],
  );
  return rows.map((row) => ({ ...row, updatedAt: new Date(row.updatedAt).toISOString() }));
}

export async function createContentReport(input: {
  titleId?: string;
  episodeId?: string;
  userId?: string;
  reason: OttContentReport['reason'];
  details: string;
}): Promise<OttContentReport> {
  const report: OttContentReport = {
    id: randomUUID(),
    titleId: input.titleId,
    episodeId: input.episodeId,
    userId: input.userId,
    reason: input.reason,
    details: input.details.slice(0, 500),
    createdAt: new Date().toISOString(),
  };
  const db = await initOttDb();
  if (!db) {
    memoryReports.push(report);
    return report;
  }
  await db.query(
    `INSERT INTO ott.content_reports (id, title_id, episode_id, user_id, reason, details, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [report.id, report.titleId || null, report.episodeId || null, report.userId || null, report.reason, report.details, report.createdAt],
  );
  return report;
}
