import 'dotenv/config';
import { lstat } from 'node:fs/promises';
import { backupStudioMedia, restoreStudioMedia, signStudioMedia, storageUsage, studioStorage } from '../server/studioObjectStorage.ts';

const [action, first, second, third] = process.argv.slice(2);
const storage = studioStorage();
if (!storage) throw new Error('Configure the private BucketCheap bucket and backend S3 credentials first.');

if (action === 'usage') {
  console.log(await storageUsage(storage, AbortSignal.timeout(60_000)));
} else if (action === 'backup' && first && second) {
  console.log(await backupStudioMedia(first, second, third || 'application/octet-stream'));
} else if (action === 'sign' && first) {
  console.log(await signStudioMedia(storage, first));
} else if (action === 'restore' && first && second) {
  const exists = await lstat(second).then(() => true, (error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error;
    return false;
  });
  if (exists) throw new Error('Restore destination already exists.');
  await restoreStudioMedia(storage, first, second);
} else {
  throw new Error('Commands: usage | backup <file> <owner-scope> [mime] | restore <key> <new-file> | sign <key>');
}
