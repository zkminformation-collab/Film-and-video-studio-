import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { studioStorage } from '../studioObjectStorage.ts';

function cloudflareStorage() {
  const {R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET} = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) {
    throw new Error('R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET are required.');
  }
  if (!/^[a-f0-9]{32}$/i.test(R2_ACCOUNT_ID)) throw new Error('R2_ACCOUNT_ID is invalid.');
  const client = new S3Client({
    region: 'auto', endpoint: 'https://' + R2_ACCOUNT_ID + '.r2.cloudflarestorage.com',
    credentials: {accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY},
    forcePathStyle: true, requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
  });
  return { Bucket: R2_BUCKET, client };
}

export function sceneR2() {
  // Preserve explicit choices and existing R2 deployments, even during key rotation.
  const env = process.env;
  const hasR2 = [env.R2_ACCOUNT_ID, env.R2_BUCKET, env.R2_ACCESS_KEY_ID, env.R2_SECRET_ACCESS_KEY].some(Boolean);
  const hasStudio = [env.STUDIO_S3_BUCKET, env.STUDIO_S3_ACCESS_KEY, env.STUDIO_S3_SECRET_KEY]
    .every(value => Boolean(value?.trim()));
  const provider = env.SCENE_STORAGE_PROVIDER || (!hasR2 && hasStudio ? 'studio-s3' : 'r2');
  if (provider !== 'r2' && provider !== 'studio-s3') throw new Error('Unknown SCENE_STORAGE_PROVIDER.');
  // studioStorage validates the service URL and supplies the same default as backups.
  if (provider === 'studio-s3' && !hasStudio) {
    throw new Error('Scene storage requires STUDIO_S3_BUCKET, STUDIO_S3_ACCESS_KEY and STUDIO_S3_SECRET_KEY.');
  }
  const storage = provider === 'r2' ? cloudflareStorage() : studioStorage();
  if (!storage) throw new Error('Configure the private Studio S3 bucket and credentials.');
  const { Bucket, client } = storage;
  return {
    put: (Key: string, Body: Buffer, ContentType: string) => client.send(
      new PutObjectCommand({Bucket, Key, Body, ContentType}), {abortSignal: AbortSignal.timeout(45000)}),
    async get(Key: string) {
      const {Body} = await client.send(new GetObjectCommand({Bucket, Key}), {abortSignal: AbortSignal.timeout(45000)});
      if (!Body) throw new Error('Scene storage object could not be read.');
      return Buffer.from(await Body.transformToByteArray());
    },
    sign: (Key: string, filename?: string) => getSignedUrl(client, new GetObjectCommand({
      Bucket, Key, ResponseContentDisposition: filename && 'attachment; filename="' + filename + '"',
    }), {expiresIn: 600}),
  };
}
