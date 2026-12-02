import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { stat, rename, rm, mkdtemp } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export function studioStorage() {
  const { STUDIO_S3_BUCKET: Bucket, STUDIO_S3_ACCESS_KEY: accessKeyId, STUDIO_S3_SECRET_KEY: secretAccessKey } = process.env;
  if (!Bucket || !accessKeyId || !secretAccessKey) return;
  const endpoint = new URL(process.env.STUDIO_S3_ENDPOINT || 'https://s3.bucketcheap.com');
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password ||
      endpoint.pathname !== '/' || endpoint.search || endpoint.hash) {
    throw new Error('STUDIO_S3_ENDPOINT must be an HTTPS S3 service URL without a path or credentials.');
  }
  const client = new S3Client({
    endpoint: endpoint.origin,
    region: process.env.STUDIO_S3_REGION || 'us-east-1',
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    maxAttempts: 2,
  });
  return { Bucket, client };
}

async function sha256(file: string) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

type Storage = NonNullable<ReturnType<typeof studioStorage>>;
export const storagePrefix = 'zkmap/v1/';

export async function storageUsage(storage: Storage, signal?: AbortSignal) {
  let bytes = 0;
  let objects = 0;
  let token: string | undefined;
  do {
    const page = await storage.client.send(new ListObjectsV2Command({
      Bucket: storage.Bucket, Prefix: storagePrefix, ContinuationToken: token,
    }), { abortSignal: signal });
    for (const object of page.Contents ?? []) {
      bytes += object.Size ?? 0;
      objects++;
    }
    token = page.NextContinuationToken;
  } while (token);
  const quotaBytes = 1_000_000_000_000;
  return { bytes, objects, quotaBytes, warning: bytes >= quotaBytes * 0.8 };
}

export async function backupStudioMedia(file: string, ownerScope: string, contentType: string) {
  const storage = studioStorage();
  if (!storage) throw new Error('Object storage is not configured.');
  const size = (await stat(file)).size;
  if (size < 1 || size > 5_000_000_000) throw new Error('File must be between 1 byte and 5 GB.');
  const digest = await sha256(file);
  const scope = createHash('sha256').update(ownerScope).digest('hex');
  const Key = storagePrefix + scope + '/' + digest;
  const signal = AbortSignal.timeout(60_000);
  try {
    const saved = await storage.client.send(new HeadObjectCommand({ Bucket: storage.Bucket, Key }), { abortSignal: signal });
    if (saved.ContentLength !== size || saved.Metadata?.sha256 !== digest) throw new Error('Stored object metadata does not match.');
    return { key: Key, digest, duplicate: true };
  } catch (error) {
    if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 404) throw error;
  }

  const usage = await storageUsage(storage, signal);
  if (usage.bytes + size > usage.quotaBytes) throw new Error('Storage quota exceeded.');
  const upload = new Upload({
    client: storage.client,
    params: { Bucket: storage.Bucket, Key, Body: createReadStream(file), ContentLength: size,
      ContentType: contentType, Metadata: { sha256: digest } },
    partSize: 8 * 1024 * 1024, queueSize: 2, leavePartsOnError: false,
  });
  const timer = setTimeout(() => { void upload.abort().catch(() => {}); }, 10 * 60_000);
  try {
    await upload.done();
    return { key: Key, digest, duplicate: false };
  } finally {
    clearTimeout(timer);
  }
}

function mediaKey(key: string) {
  if (!/^zkmap\/v1\/[a-f0-9]{64}\/[a-f0-9]{64}$/.test(key)) throw new Error('Invalid Studio object key.');
  return key;
}

export function signStudioMedia(storage: Storage, key: string) {
  return getSignedUrl(storage.client, new GetObjectCommand({
    Bucket: storage.Bucket, Key: mediaKey(key),
  }), { expiresIn: 300 });
}

export async function restoreStudioMedia(storage: Storage, key: string, destination: string) {
  const Key = mediaKey(key);
  const directory = await mkdtemp(join(dirname(destination), '.studio-restore-'));
  const temporary = join(directory, 'media');
  try {
    const result = await storage.client.send(new GetObjectCommand({ Bucket: storage.Bucket, Key }), {
      abortSignal: AbortSignal.timeout(10 * 60_000),
    });
    if (!result.Body) throw new Error('Object is empty.');
    await pipeline(result.Body as NodeJS.ReadableStream, createWriteStream(temporary, { flags: 'wx' }));
    if (await sha256(temporary) !== Key.split('/').at(-1)) throw new Error('Restore checksum mismatch.');
    await rename(temporary, destination);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
