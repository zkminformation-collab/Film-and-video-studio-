import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('completed renders require explicit approval and use the saved YouTube visibility', () => {
  const source = read('src/components/export/ExportStudio.tsx');
  assert.match(source, /Approve & Upload to YouTube/);
  assert.match(source, /platformSettings\?\.youtube\?\.defaultPrivacy/);
  assert.match(source, /'X-YouTube-Privacy': privacy/);
  assert.match(source, /\[\.\.\.`\$\{activeFilm\.title\} — Official Film`\]\.slice\(0, 100\)/);
  assert.match(source, /generation !== renderGenerationRef\.current/);
  assert.doesNotMatch(source, /void uploadApprovedVideoToYouTube\(blob/);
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
  assert.match(store, /status = 'NeedsManualUpload'[\s\S]*?job has no video data attached[\s\S]*?return;/);
  assert.match(store, /manualUploadRequiredCount: db\.social_upload_jobs\.filter/);
  assert.match(server, /manualSocialUploadsRequired: socialReprocessSummary\.manualUploadRequiredCount/);
  assert.match(store, /uploadKind: 'live'/);
  assert.match(store, /job\.uploadKind === 'live' \|\| job\.uploadKind === 'manual'/);
  assert.match(server, /status\(409\)\.json/);
});

test('YouTube OAuth requires an authenticated owner and a same-browser single-use state', () => {
  const server = read('server.ts');
  const store = read('server/socialMediaStore.ts');
  assert.match(server, /api\/social\/oauth\/:platform\/url[\s\S]*?readBillingIdentity/);
  assert.match(server, /identity\.isAdmin[\s\S]*?buildOAuthAuthorizeUrl\(platform, identity\.userId\)/);
  assert.match(server, /social_oauth_state_\$\{platform\}/);
  assert.match(server, /cookieValue !== state/);
  assert.match(server, /consumeOAuthState\(platform, state\)/);
  assert.match(store, /crypto\.randomBytes\(32\)\.toString\('base64url'\)/);
  assert.match(store, /delete db\.pending_oauth_states\[state\]/);
});

test('YouTube state exposes upload history only to the authenticated studio owner', () => {
  const server = read('server.ts');
  const social = read('src/components/social/SocialMediaStudio.tsx');
  assert.match(server, /async function sendSocialState[\s\S]*?identity\?\.isAdmin[\s\S]*?getSanitizedSocialState\(\)/);
  assert.match(server, /accounts = getSanitizedSocialState\(\)\.accounts[\s\S]*?channelUrl: account\.channelUrl/);
  assert.match(server, /app\.get\('\/api\/social\/state', async \(req, res\) => sendSocialState\(req, res\)\)/);
  assert.match(server, /await sendSocialState\(req, res/);
  assert.match(social, /headers\.set\('Authorization'/);
  assert.match(social, /auth\.currentUser\.getIdToken\(\)/);
});

test('YouTube refresh and upload response failures cannot race or hang', () => {
  const store = read('server/socialMediaStore.ts');
  assert.match(store, /currentTokenRecord !== tokenRecord \|\| currentAccount !== accountAtStart/);
  assert.match(store, /response\.on\('aborted'/);
  assert.match(store, /response\.on\('close'/);
  assert.match(store, /remote upload outcome is unknown/);
});

test('the verified YouTube channel link is shown on the app home and social pages', () => {
  const store = read('server/socialMediaStore.ts');
  const dashboard = read('src/components/dashboard/StudioDashboard.tsx');
  const social = read('src/components/social/SocialMediaStudio.tsx');
  assert.match(store, /https:\/\/www\.youtube\.com\/channel\/\$\{channelId\}/);
  assert.match(dashboard, /youtubeChannelUrl/);
  assert.match(dashboard, /event\.origin !== window\.location\.origin/);
  assert.match(dashboard, /OAUTH_AUTH_SUCCESS.*?loadYouTubeChannel/);
  assert.match(social, /acc\.channelUrl/);
});
