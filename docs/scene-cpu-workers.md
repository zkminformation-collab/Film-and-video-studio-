# Scene pipeline: split CPU workers

This opt-in split reuses the existing scene queue, leases and private object
storage. It does not enable deployments or change existing defaults.
Workers must use the same Studio database and private scene storage.

| Process | SCENE_WORKER_ROLE | Work |
| --- | --- | --- |
| CPU 1 | visual | Validate scene, store its supplied image, coordinate the configured motion provider, mux and verify MP4 |
| CPU 2 | audio | Kannada speech, save the WAV (set `SCENE_AUDIO_PROVIDER=local` for offline eSpeak) |
| Optional third process | image + video as separate processes | Split the visual role into reference preparation and video work |

Start each worker from the same checkout with `npm run worker:scene` and
its own `SCENE_WORKER_ROLE` environment variable. An unset role retains the
single-worker behavior. Stop the old `all` worker once in-flight stages finish
before verifying strict separation. The image role is **reference preparation**,
not prompt-to-image AI. Motion still calls the configured provider; this change
does not make Azure speech, motion, or storage free, and does not activate any
provider. Local speech requires the repository dependencies and uses a synthetic
Kannada voice, not the Azure neural voice. Render/preview stages require FFmpeg and FFprobe. Do not expose database
credentials, storage keys, or provider tokens in GitHub or browser code.

For a no-new-cloud-fee rehearsal, use existing machines, an isolated queue and
synthetic media. Validate that image work advances only on the visual worker,
audio remains pending while the audio worker is offline, and resuming the audio
worker advances the same job ID. Confirm the final private MP4 has both streams
and the subtitle file downloads. Do not start billable voice or motion jobs as
part of the synthetic rehearsal.

## Zero-paid-provider option (off by default)

- In Production Sheet, set `STUDIO_STORYBOARD_FREE_ONLY=1` for OpenRouter's
  fixed `openrouter/free` model, then Groq, then Gemini. Groq and Gemini are
  only eligible with their separate `*_FREE_API_KEY` and explicit
  `*_FREE_MODEL`. Use credentials for accounts with no paid billing enabled.
  General paid-tier credentials, model overrides on OpenRouter, and Claude
  are ignored in this mode. Quota errors skip to the next eligible provider;
  the server honors Retry-After before reusing that provider.
- Set `SCENE_FREE_ONLY=1` on the scene worker and app. Use a separate
  `AZURE_SPEECH_FREE_KEY` and `AZURE_SPEECH_FREE_REGION` only from a verified F0
  resource; on quota exhaustion or if no free credential is configured,
  the same Kannada dialogue is synthesized offline with eSpeak.
- All consumers of the same queue must use the same policy. Stop old consumers
  before enabling the free-only mode. No verified free motion adapter is
  configured by this change, so the motion stage stays queued and does not
  submit Replicate jobs. The saved image and WAV stay attached to the same
  job. The scene-pipeline status API exposes this block. Free-only switches
  do not change separate Studio generators outside these two workflows, or
  remove storage and compute provider charges.
