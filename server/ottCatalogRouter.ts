import express from 'express';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import {
  addOttEpisode,
  createContentReport,
  createOttTitle,
  getOttTitleBySlug,
  listOttCategories,
  listOttTitles,
  listWatchHistory,
  upsertWatchHistory,
} from './ottCatalogStore.ts';

export interface OttViewerIdentity {
  userId: string;
  isAdmin: boolean;
}

export type ReadOttIdentity = (authorizationHeader?: string) => Promise<OttViewerIdentity | null>;

const ALLOWED_UPLOAD_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'application/vnd.apple.mpegurl',
  'application/x-mpegurl',
  'video/mp2t',
  'text/vtt',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

async function createPresignedUploadUrl(key: string, contentType: string): Promise<string | null> {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
  if (R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_BUCKET && /^[a-f0-9]{32}$/i.test(R2_ACCOUNT_ID)) {
    const client = new S3Client({
      region: 'auto',
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
      forcePathStyle: true,
    });
    return getSignedUrl(client, new PutObjectCommand({ Bucket: R2_BUCKET, Key: key, ContentType: contentType }), {
      expiresIn: 600,
    });
  }
  const { STUDIO_S3_ENDPOINT, STUDIO_S3_BUCKET, STUDIO_S3_ACCESS_KEY, STUDIO_S3_SECRET_KEY, STUDIO_S3_REGION } =
    process.env;
  if (STUDIO_S3_BUCKET && STUDIO_S3_ACCESS_KEY && STUDIO_S3_SECRET_KEY) {
    const client = new S3Client({
      region: STUDIO_S3_REGION || 'us-east-1',
      endpoint: STUDIO_S3_ENDPOINT || undefined,
      credentials: { accessKeyId: STUDIO_S3_ACCESS_KEY, secretAccessKey: STUDIO_S3_SECRET_KEY },
      forcePathStyle: Boolean(STUDIO_S3_ENDPOINT),
    });
    return getSignedUrl(client, new PutObjectCommand({ Bucket: STUDIO_S3_BUCKET, Key: key, ContentType: contentType }), {
      expiresIn: 600,
    });
  }
  return null;
}

export function createOttCatalogRouter(readIdentity: ReadOttIdentity) {
  const router = express.Router();

  router.get('/categories', async (_req, res, next) => {
    try {
      res.json({ success: true, categories: await listOttCategories() });
    } catch (err) {
      next(err);
    }
  });

  router.get('/titles', async (req, res, next) => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : undefined;
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : undefined;
      const language = typeof req.query.language === 'string' ? req.query.language.trim() : undefined;
      const kidsOnly = req.query.kidsOnly === 'true' || req.query.kidsOnly === '1';
      const titles = await listOttTitles({ category, q, language, kidsOnly });
      res.json({ success: true, titles });
    } catch (err) {
      next(err);
    }
  });

  router.get('/titles/:slug', async (req, res, next) => {
    try {
      const slug = req.params.slug.trim();
      const title = await getOttTitleBySlug(slug);
      if (!title) return res.status(404).json({ success: false, error: 'Title not found.' });
      res.json({ success: true, title });
    } catch (err) {
      next(err);
    }
  });

  router.get('/watch-history', async (req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    try {
      const viewer = await readIdentity(req.get('authorization'));
      if (!viewer) return res.status(401).json({ success: false, error: 'Sign in to view watch history.' });
      const history = await listWatchHistory(viewer.userId);
      res.json({ success: true, history });
    } catch (err) {
      next(err);
    }
  });

  router.post('/watch-history', async (req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    try {
      const viewer = await readIdentity(req.get('authorization'));
      if (!viewer) return res.status(401).json({ success: false, error: 'Sign in to save watch history.' });
      const episodeId = typeof req.body?.episodeId === 'string' ? req.body.episodeId.trim() : '';
      const progressSec = Number(req.body?.progressSec);
      if (!episodeId || !Number.isFinite(progressSec) || progressSec < 0) {
        return res.status(400).json({ success: false, error: 'Valid episodeId and non-negative progressSec are required.' });
      }
      const record = await upsertWatchHistory(viewer.userId, episodeId, progressSec);
      res.status(200).json({ success: true, record });
    } catch (err) {
      next(err);
    }
  });

  router.post('/report', async (req, res, next) => {
    try {
      const viewer = await readIdentity(req.get('authorization')).catch(() => null);
      const reason = req.body?.reason;
      if (!['playback_error', 'inappropriate', 'copyright', 'other'].includes(reason)) {
        return res.status(400).json({ success: false, error: 'Choose a valid report reason.' });
      }
      const details = typeof req.body?.details === 'string' ? req.body.details.trim() : '';
      const report = await createContentReport({
        titleId: typeof req.body?.titleId === 'string' ? req.body.titleId.trim() : undefined,
        episodeId: typeof req.body?.episodeId === 'string' ? req.body.episodeId.trim() : undefined,
        userId: viewer?.userId,
        reason,
        details,
      });
      res.status(201).json({ success: true, reportId: report.id });
    } catch (err) {
      next(err);
    }
  });

  async function requireAdminViewer(req: express.Request, res: express.Response): Promise<OttViewerIdentity | null> {
    res.setHeader('Cache-Control', 'private, no-store');
    const viewer = await readIdentity(req.get('authorization'));
    if (!viewer) {
      res.status(401).json({ success: false, error: 'Sign in with an administrator account.' });
      return null;
    }
    if (!viewer.isAdmin) {
      res.status(403).json({ success: false, error: 'Administrator access is required.' });
      return null;
    }
    return viewer;
  }

  router.post('/admin/titles', async (req, res, next) => {
    try {
      if (!(await requireAdminViewer(req, res))) return;
      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const rawSlug = typeof req.body?.slug === 'string' ? req.body.slug.trim().toLowerCase() : '';
      const slug = rawSlug.replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
      const type = req.body?.type === 'series' ? 'series' : 'film';
      const categorySlug = typeof req.body?.categorySlug === 'string' ? req.body.categorySlug.trim() : 'kannada-cartoons';
      const language = typeof req.body?.language === 'string' ? req.body.language.trim() : 'Kannada';
      const isKids = Boolean(req.body?.isKids);
      const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
      const posterUrl = typeof req.body?.posterUrl === 'string' ? req.body.posterUrl.trim() : undefined;
      if (!title || !slug) {
        return res.status(400).json({ success: false, error: 'Title and URL slug are required.' });
      }
      const created = await createOttTitle({ title, slug, type, categorySlug, language, isKids, description, posterUrl });
      res.status(201).json({ success: true, title: created });
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/titles/:titleId/episodes', async (req, res, next) => {
    try {
      if (!(await requireAdminViewer(req, res))) return;
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const seasonNo = Math.max(1, Number(req.body?.seasonNo || 1));
      const epNo = Math.max(1, Number(req.body?.epNo || 1));
      if (!name) return res.status(400).json({ success: false, error: 'Episode name is required.' });
      const episode = await addOttEpisode(req.params.titleId, {
        seasonNo,
        epNo,
        name,
        hlsUrl: typeof req.body?.hlsUrl === 'string' ? req.body.hlsUrl.trim() : '',
        fallbackMp4Url: typeof req.body?.fallbackMp4Url === 'string' ? req.body.fallbackMp4Url.trim() : '',
        subtitleUrl: typeof req.body?.subtitleUrl === 'string' ? req.body.subtitleUrl.trim() : '',
        durationSec: Number(req.body?.durationSec || 0),
      });
      if (!episode) return res.status(404).json({ success: false, error: 'Title not found.' });
      res.status(201).json({ success: true, episode });
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/upload-url', async (req, res, next) => {
    try {
      if (!(await requireAdminViewer(req, res))) return;
      const filename = typeof req.body?.filename === 'string' ? req.body.filename.trim() : '';
      const contentType = typeof req.body?.contentType === 'string' ? req.body.contentType.trim().toLowerCase() : '';
      if (!filename || !ALLOWED_UPLOAD_TYPES.has(contentType)) {
        return res.status(400).json({ success: false, error: 'Provide a valid filename and allowed media contentType.' });
      }
      const safeName = filename.replace(/[^a-zA-Z0-9._-]+/g, '-').slice(0, 80);
      const key = `ott-uploads/${randomUUID()}-${safeName}`;
      const uploadUrl = await createPresignedUploadUrl(key, contentType);
      if (!uploadUrl) {
        return res.status(503).json({ success: false, error: 'Object storage (R2 or S3) credentials are not configured.' });
      }
      res.json({ success: true, key, uploadUrl, expiresInSeconds: 600 });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
