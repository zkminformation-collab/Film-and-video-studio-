import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('completed renders send their video bytes to YouTube as Public', () => {
  const source = read('src/components/export/ExportStudio.tsx');
  assert.match(source, /autoUploadToYouTube\(blob\)/);
  assert.match(source, /'X-YouTube-Privacy': 'public'/);
  assert.match(source, /body: blob/);
  assert.match(source, /data\.job\?\.publishedUrl/);
});

test('YouTube upload endpoint authenticates the studio owner and streams video', () => {
  const server = read('server.ts');
  const store = read('server/socialMediaStore.ts');
  assert.match(server, /app\.post\('\/api\/social\/youtube\/upload'/);
  assert.match(server, /if \(!identity\.isAdmin\)/);
  assert.match(server, /videoStream: req/);
  assert.match(store, /Connect a live YouTube account with OAuth before uploading/);
  assert.match(store, /videoStream\.pipe\(request\)/);
  assert.match(store, /YouTube finished the upload without returning a video ID/);
  assert.match(store, /publishing job has no video data attached[\s\S]*?return;/);
});

test('the verified YouTube channel link is shown on the app home and social pages', () => {
  const store = read('server/socialMediaStore.ts');
  const dashboard = read('src/components/dashboard/StudioDashboard.tsx');
  const social = read('src/components/social/SocialMediaStudio.tsx');
  assert.match(store, /https:\/\/www\.youtube\.com\/channel\/\$\{channelId\}/);
  assert.match(dashboard, /youtubeChannelUrl/);
  assert.match(social, /acc\.channelUrl/);
});
