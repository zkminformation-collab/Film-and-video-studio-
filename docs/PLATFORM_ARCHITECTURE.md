# ZKMAP Film & Cartoon Platform — Architecture & Roadmap

## 1. System Architecture
```text
Web / Mobile (React + HLS)
   │
   ▼
API Gateway (Express / Auth & Routing)
   │
   ▼
Database & Queue (PostgreSQL + Redis / Job Queue)
   │
   ▼
Media Worker (FFmpeg + AI GPU Worker)
   │
   ▼
Cloud Storage (S3 / Cloudflare R2)
   │
   ▼
CDN Delivery (Global Streaming)
```

## 2. Feature Scope
- **Viewer Portal (OTT):** Trending banner, Categories (`Kannada Cartoons`, `Kids`, `Anime`, `Short Films`), Kids Mode (COPPA age filter), Adaptive Bitrate HLS (`.m3u8`) player with 480p/720p/1080p quality switching, dual `.vtt` subtitles (Kannada & English), Watchlist, Continue Watching, and Content Reporting.
- **Admin & CMS:** Title/series management, episode uploads via presigned URLs, thumbnail management, SEO metadata, and monetization controls.
- **AI Studio:** Gemini screenplay/story generation, character sheets, 6-panel storyboards, GPU motion generation (Modal Wan / Replicate), Kannada/English TTS (Google TTS / ElevenLabs), and FFmpeg rendering.

## 3. Target OTT Database Schema (PostgreSQL)
| Table | Key Columns | Purpose |
| --- | --- | --- |
| `users` | `id`, `name`, `email`, `role`, `avatar_url`, `created_at` | User & Admin accounts |
| `titles` | `id`, `title`, `slug`, `type`, `language`, `is_kids`, `poster_url` | Film or cartoon series metadata |
| `episodes` | `id`, `title_id`, `season_no`, `ep_no`, `hls_url`, `subtitle_url`, `duration` | Episode playback & subtitle URLs |
| `categories` | `id`, `name`, `slug` | Genres (`Kids`, `Anime`, `Short Films`, `Kannada Cartoons`) |
| `render_jobs` | `id`, `user_id`, `status`, `prompt_data`, `output_url`, `error` | Transcoding & AI render tracking |
| `watch_history` | `user_id`, `episode_id`, `progress_sec`, `updated_at` | Continue Watching progress |

## 4. Core API Routes
- `POST /api/auth/login` & `GET /api/auth/me`
- `GET /api/ott/titles` & `GET /api/ott/titles/:slug`
- `POST /api/ott/watch-history` & `POST /api/ott/report`
- `POST /api/admin/upload-url` (Cloudflare R2 / S3 presigned upload URL)
- `POST /api/studio/generate` & `GET /api/jobs/:id`

## 5. 8-Week Execution Roadmap
1. **Week 1:** Planning, Figma UI/UX (`Noto Sans Kannada`), DB schema, GitHub/Docker setup.
2. **Week 2:** Backend API, PostgreSQL integration, Google/JWT auth & role-based access.
3. **Week 3:** Cloudflare R2/S3 storage, Presigned uploads, FFmpeg HLS multi-resolution transcoding.
4. **Week 4:** OTT Frontend (Home, Categories, Search/Filter, HLS Player + `.vtt` subtitles).
5. **Week 5:** Admin CMS, video management, AI & TTS background job queue.
6. **Week 6:** Monetization (Razorpay/Stripe), Watchlist, Watch History.
7. **Week 7:** Testing, Security (CORS, Rate Limiting, Input Validation), Legal/COPPA pages.
8. **Week 8:** Launch (Vercel/Cloudflare Pages + Render/VPS Docker), CDN verification, Sentry & Analytics.

## 6. Additional Production Requirements

The asset counts and AI-agent list describe product features, but do not by themselves make the Studio safe or production-ready. Add these platform requirements to the implementation plan:

### Identity, privacy, and rights
- Enforce account ownership and role-based authorization on every project, job, upload, download, and publishing action; never trust a client-supplied owner ID.
- Validate upload content, size, and type on the server. Use private storage and short-lived access links for private media, and protect secrets from client bundles and logs.
- Provide clear consent records for voice cloning and uploaded face/voice references, with a way to revoke consent and remove derived assets. Apply child-safety and age-appropriate privacy controls where children are involved.
- Support user data export and deletion, retention notices, and tested backup restoration. Record asset provenance, license, attribution, permitted use, and model/provider source; an automated copyright check is advisory, not proof of rights.

### Project data, history, and continuity
- Persist a versioned project manifest connecting story, script, character bible, scenes, generated assets, audio, subtitles, timelines, and renders.
- Record provider/model and version, prompt, reference IDs, character/style locks, aspect ratio, resolution, frame rate, and generation settings for each output so a scene can be reproduced or audited.
- Provide autosave, revision history, undo/restore, and conflict handling for concurrent edits. Regenerating one scene must not silently overwrite approved scenes or their media.
- Keep identity, costume, voice, visual style, locations, and screen direction consistent across scenes; expose the selected style (including photorealistic/live-action) and do not silently convert it to another style.

### Job orchestration and failure recovery
- Run long AI and render work as durable asynchronous jobs with unique idempotency keys, explicit queued/running/succeeded/failed/cancelled states, progress, timestamps, and actionable error details.
- Support bounded retries with backoff, cancellation, pause/resume where supported, per-scene regeneration, and restart from the last verified checkpoint. Clean up temporary files after success, cancellation, and failure.
- Enforce provider rate limits, per-user concurrency, storage quotas, and daily/monthly spending limits on the server. Require explicit approval before any paid provider call; do not treat advertised free quotas as guaranteed.
- Preserve completed scenes when another scene or provider fails, and make the recovery action visible to the user rather than presenting a partial result as complete.

### Media correctness and delivery
- Define and validate supported input/output codecs, containers, maximum durations, dimensions, and upload sizes. Confirm the selected render profile is supported by available CPU/GPU capacity before accepting the job.
- Verify the final file's duration, dimensions, frame rate, audio streams, subtitle streams, and checksum. Test that the opening/closing frames and scene order match the approved preview, and that uploaded-video posters show the actual source frame at the project's aspect ratio.
- Keep subtitle timecodes, dialogue, music, and effects synchronized after trimming, speed changes, or scene regeneration. Provide an accessible preview and a verified download path.
- Treat 4K/8K, HLS, large libraries, and storage targets as capacity-dependent features; publish tested limits rather than implying they are available on every deployment.

### Accessibility and localization
- Make every core workflow usable by keyboard and screen readers; provide visible focus, meaningful labels, status announcements, and sufficient contrast.
- Localize navigation, forms, validation, errors, consent, billing, and help content—not just generated dialogue. Support Kannada text entry and rendering in previews, captions, and exports.
- Offer caption controls for language, timing, style, and speaker labels, and ensure captioned playback works on the supported browsers and mobile devices.

### Operations, observability, and cost
- Separate development, staging, and production configuration; document deployment, migrations, rollback, health/readiness checks, and recovery procedures.
- Emit privacy-safe structured logs and metrics for job queue age, stage duration, provider failures, render failures, storage, and actual provider spend. Add alerts for failed jobs, budget thresholds, and storage exhaustion.
- Test backup restoration and disaster recovery, not just backup creation. Keep an auditable record of administrative, billing, consent, publishing, and deletion actions.
- Show an estimated cost and resource/time range before generation, then report actual usage afterward. State that estimates and free quotas can vary by provider and are not guarantees.

### Quality gates and acceptance tests
- Maintain unit, API/integration, browser end-to-end, security, accessibility, and render tests. Include provider-failure, retry, cancellation, permission, and recovery cases.
- Keep representative media fixtures and automatically verify visual-style consistency, reference-frame matching, scene order, audio/subtitle synchronization, codec playback, and output metadata.
- Require human review before final approval and publishing; retain the approval identity and timestamp. Never publish automatically when quality checks fail or required rights/consent are missing.
- Make release readiness measurable with tested limits, known provider dependencies, deployment health, and a rollback path—not catalog-size targets alone.

## 7. Cross-Studio Workflow Benchmark Gaps

The original inventory lists features such as a timeline, color grading, 3D assets, and AI generation, but omits important workflow depth found in professional editing, 3D content-creation, and AI-video products. Add these as explicit requirements and acceptance criteria:

| Workflow area | Requirements to add | Acceptance check |
| --- | --- | --- |
| Editing handoff | Proxy/optimized media, relinking originals, frame-accurate trims and keyframes, and timeline interchange (OpenTimelineIO, EDL, or another documented format). | Round-trip a multi-track project and confirm clips, timing, media references, and audio remain aligned. |
| Team review | Invite-based project roles, timecode/frame comments, version comparison, review decisions, notifications, and conflict-safe concurrent edits. | Two reviewers can comment on the same frame, approve/reject a version, and retain an auditable history without overwriting each other's work. |
| 3D production | The 3D model target needs creation/editing workflows too: materials, rigging/skinning, animation retargeting, lighting/cameras, simulations, scene assembly, and render-queue management; define supported interchange formats. | Import a permitted model, rig or retarget it, animate it, render a shot, and reopen the project with its assets and settings intact. |
| AI-video direction | Per-shot image/video references, first/last-frame guidance, masks or region edits, motion/camera direction, controlled variations, and clip extend/trim/regenerate while retaining style and character locks. | Generate several shots from one character/style reference and verify the selected opening frame, motion direction, and style do not change unexpectedly. |
| Color and sound finishing | Document color space/transform handling, LUT support, scopes, SDR/HDR export limits, loudness/true-peak targets, and dialogue/music/effects stem delivery. | Run a known color/audio test package and validate measured output values and playback on supported devices. |
| Delivery package | Project archive/restore, render manifest, captions and language variants, technical metadata, and configurable platform delivery profiles with explicit limitations. | A recipient can restore the archive and independently verify the approved video, captions, audio stems, and manifest. |

These are workflow categories, not claims that a particular vendor currently offers every capability. Recheck official product documentation, supported plans, and licenses before selecting integrations or making roadmap commitments.

## 8. Requested Studio Capabilities

| Capability | Required behavior | Acceptance check |
| --- | --- | --- |
| Character Performance Capture | Define supported webcam, recorded-video, or motion-capture inputs; calibrate and track performance, retarget it to a selected rig, preserve timecode, preview the result, and record performer consent. | Retarget a consented test performance to a supported character and verify motion, timing, and facial performance in the scene timeline. |
| Kannada Text-Based Video Editing | Transcribe Kannada speech with word/segment timecodes and speaker labels; let editors select or remove transcript ranges to make timeline cuts; expose low-confidence text for correction and keep captions/audio synchronized. | Edit a labeled Kannada sample through its transcript, then verify the resulting clip boundaries, dialogue, and subtitles against the source. |
| 3D Asset Auto Sync | Sync models, textures, materials, rigs, and animation dependencies across the project library and storage; track versions/checksums and resolve conflicts instead of silently overwriting assets. | Sync an edited asset to another session and reopen it with all dependencies, version history, and scene references intact. |
| Character Face Consistency | With authorized references, preserve identity across views, expressions, scenes, and generated motion; provide a consistency check and flag failures for review rather than silently accepting them. | Compare generated views and scene frames with the approved character reference and record pass/fail results for human review. |
| AI Provider Auto Switching | Select a compatible provider based on capability, availability, rate limits, privacy policy, and budget; keep job state resumable and record the provider/model used. Never switch to a paid provider without explicit approval or silently repeat billable work. | Simulate provider timeout and quota exhaustion; confirm approved fallback, no duplicate charge, clear status, and successful resume. |
| Multiple CPU/GPU Worker Management | Schedule CPU and GPU jobs by capability and available capacity; track queue, worker health, leases, cancellation, retries, and resource usage; prevent jobs from exceeding configured concurrency and budget limits. | Run simultaneous CPU/GPU test jobs and verify capacity limits, progress, failure recovery, and clean worker shutdown. |
| Storage with 80-Day Auto-Delete | Offer the requested 80-day retention policy with advance notices, a permanent-save option, visible expiry dates, and a documented recovery window. Decide and disclose whether the timer starts at creation or last activity; exclude active jobs and legal holds from deletion. | Verify notices and permanent-save behavior, prove items are not deleted early, then test expiry, recovery, and idempotent deletion on test data. |
| Story-to-Final-MP4 End-to-End Test | Exercise story input through script, scenes, assets, audio, subtitles, preview, approval, render, and download; cover provider failures, retries, scene regeneration, and permissions. | Render a deterministic fixture and verify scene order, opening/ending frames, duration, resolution, codecs, audio/subtitle sync, and download integrity. |
