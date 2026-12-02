import 'dotenv/config';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { backupStudioMedia, restoreStudioMedia, signStudioMedia, studioStorage } from '../server/studioObjectStorage.ts';

const storage = studioStorage();
if (!storage) throw new Error('Configure a private test bucket first.');
const folder = await mkdtemp(join(tmpdir(), 'studio-s3-check-'));
const source = join(folder, 'source.bin');
const output = join(folder, 'restored.bin');
const bytes = randomBytes(9 * 1024 * 1024);
let key: string | undefined;
try {
  await writeFile(source, bytes);
  const scope = 'compatibility-test:' + randomUUID();
  const saved = await backupStudioMedia(source, scope, 'application/octet-stream');
  key = saved.key;
  const duplicate = await backupStudioMedia(source, scope, 'application/octet-stream');
  if (!duplicate.duplicate || duplicate.key !== key) throw new Error('Deduplication failed.');
  const signed = new URL(await signStudioMedia(storage, key));
  const unsigned = new URL(signed);
  unsigned.search = '';
  const anonymous = await fetch(unsigned, { signal: AbortSignal.timeout(15_000), redirect: 'error' });
  await anonymous.body?.cancel();
  if (![401, 403, 404].includes(anonymous.status)) throw new Error('Unsigned download was not rejected.');
  const range = await fetch(signed, { headers: { Range: 'bytes=0-63' }, signal: AbortSignal.timeout(15_000), redirect: 'error' });
  if (range.status !== 206) {
    await range.body?.cancel();
    throw new Error('Signed byte-range download failed.');
  }
  if (!Buffer.from(await range.arrayBuffer()).equals(bytes.subarray(0, 64))) throw new Error('Signed range checksum mismatch.');
  await restoreStudioMedia(storage, key, output);
  if (!(await readFile(output)).equals(bytes)) throw new Error('Restored bytes mismatch.');
  console.log('Multipart upload, duplicate detection, privacy, signed ranges and restore verified.');
} finally {
  try {
    if (key) await storage.client.send(new DeleteObjectCommand({ Bucket: storage.Bucket, Key: key }), {
      abortSignal: AbortSignal.timeout(15_000),
    });
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
