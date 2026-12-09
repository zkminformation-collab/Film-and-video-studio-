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
