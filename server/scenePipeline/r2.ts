import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export function sceneR2() {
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
  return {
    put: (Key: string, Body: Buffer, ContentType: string) => client.send(
      new PutObjectCommand({Bucket: R2_BUCKET, Key, Body, ContentType}), {abortSignal: AbortSignal.timeout(45000)}),
    async get(Key: string) {
      const {Body} = await client.send(new GetObjectCommand({Bucket: R2_BUCKET, Key}), {abortSignal: AbortSignal.timeout(45000)});
      if (!Body) throw new Error('R2 object could not be read.');
      return Buffer.from(await Body.transformToByteArray());
    },
    sign: (Key: string, filename?: string) => getSignedUrl(client, new GetObjectCommand({
      Bucket: R2_BUCKET, Key, ResponseContentDisposition: filename && 'attachment; filename="' + filename + '"',
    }), {expiresIn: 600}),
  };
}
