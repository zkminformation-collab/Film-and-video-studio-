# ZKMAP Studio

ZKMAP Studio is a film and video production application with a React interface and an Express server.

## Google AI Studio

[Open Google AI Studio Build](https://aistudio.google.com/apps) to prototype with Gemini. For a project already open in AI Studio, use its GitHub sync to connect it to this repository. Review the changes before pushing so project-specific server routes and production workflows are preserved.

- [Google AI Studio repository template](https://github.com/google-gemini/aistudio-repository-template)
- [AI Studio Build documentation](https://ai.google.dev/gemini-api/docs/aistudio-build-mode)

Keep `GEMINI_API_KEY` in the server environment. Use AI Studio Secrets for AI Studio or the hosting service's environment settings for an external deployment. See `.env.example` for supported configuration.

## Run locally

Install Node.js 24 and Bun 1.4.5 to match CI. Install FFmpeg for video rendering.

```sh
bun install --frozen-lockfile
bun run dev
```

The default local port is 3000. A hosting service can supply `PORT`.

## Production preview and export

In Cartoon Creator, generate the film preview in Step 12. Add the scenes to the editing timeline in Step 13 and complete the quality checks in Step 14. Watch the final preview and explicitly approve it in Step 15. Render in Step 16, then download the verified MP4 in Step 17.

For a production build, run `bun run build` and start the server with `NODE_ENV=production bun run start`. The server serves the built frontend and provides the rendering API.

See [Platform Architecture & Roadmap](docs/PLATFORM_ARCHITECTURE.md) for the architecture, additional production requirements, and a cross-studio workflow gap checklist covering security, consent, licensing, review collaboration, editing handoff, 3D production, AI controls, accessibility, and delivery.

## Wan GPU worker for Step 7

The optional [Modal](https://modal.com/docs) worker runs the official [Wan 2.2 TI2V‑5B](https://github.com/Wan-Video/Wan2.2#run-text-image-to-video-generation) image-to-video model. The code and checkpoint revisions are pinned in `workers/wan_motion.py`. Modal builds an image containing the weights and runs the worker on a 24 GB L4. It scales to zero when idle.

1. With a Modal account, install its CLI using `python -m pip install "modal>=1.0,<2"`, then run `modal setup` and `modal deploy workers/wan_motion.py` from the repository root. Allow time for the first image build to install FlashAttention and download the weights.
2. Create a [Modal proxy token](https://modal.com/docs/guide/webhook-proxy-auth). Set `WAN_MOTION_URL` to the deployed HTTPS `modal.run` base URL, and set `WAN_MOTION_MODAL_KEY` and `WAN_MOTION_MODAL_SECRET` to the proxy token ID and secret in the Studio server environment.
3. Sign in as a Studio administrator. In Cartoon Creator, open a planned scene with a ready image and select **Generate Wan GPU Clip (5s)** in Step 7. Try one scene and confirm that its MP4 plays before starting the next.

The worker generates 121 frames at 24 FPS. Studio normalizes the output to the project aspect ratio and holds the last frame if the scene is longer. A successful run reports worker runtime, measured inside the GPU function. Use Modal's billing dashboard to measure billed compute, including startup and other resources. A Studio restart interrupts local job tracking, so check the scene and the Modal job before retrying.

## GPU cost controls

The Wan GPU worker already uses `min_containers=0`, `max_containers=1`, `scaledown_window=10`, and a 720-second execution timeout. Keep these settings to avoid reserving idle GPU capacity. The ten-second scale-down window is not an immediate shutdown guarantee. GPU startup, shutdown, CPU API, image builds and storage may incur separate charges.

Target monthly GPU spending: INR 1,200, including a safety margin for taxes and exchange rates. This is an operational budget target, not an enforced billing cap. Before deploying or starting GPU jobs, configure provider-side spending controls where available and review actual usage in the Modal billing dashboard. Stop submitting jobs if the budget cannot cover additional runs. Do not enable always-on GPU workers or purchase additional capacity automatically. Studio's reported worker runtime is not a billing meter.

## Video-to-cartoon sample dataset

[Browse the 21 upstream sample clips](https://github.com/zkminformation-collab/video-to-cartoon/tree/8df4a15a87c52c083141a5a36ffeb028f5fe1a4d/dataset). This reference points to the version linked by the Studio's `engines/video-to-cartoon` submodule.

The upstream repository does not document a license for these clips. Confirm the applicable usage rights before importing, redistributing, or using them in the Studio.
