# 5-Stage Human-in-the-Loop AI Cartoon Studio Pipeline

Every stage requires explicit human review and approval before unlocking the next stage:

1. **Stage 1 — Story & Script (`story_script`)**: Gemini Kannada story + 6–12 shot JSON breakdown (`dialogue`, `emotion`, `background`) with inline editing before approval.
2. **Stage 2 — Image & Scene Assets (`image_assets`)**: Character consistency sheet + scene lighting/camera framing + single-scene Regenerate without resetting the project.
3. **Stage 3 — Audio & Voice (`audio_voice`)**: `kn-IN` voice profiles (child, elder, hero, narrator), mood BGM, timestamped SFX, and `>= 0.4s` dialogue pause enforcement.
4. **Stage 4 — Scene Elements & VFX (`elements_vfx`)**: Scene Props Checklist verification (AI Vision / manual check), transparent VFX layers, and GPU motion clips (4–5s).
5. **Stage 5 — QA, Preview, Approval & Export (`qa_export`)**: Automated Pre-Render QA Gate (story-image match, AV sync & `0.4s` pause, Kannada subtitles, royalty-free license safety), 480p proxy preview, explicit `"Approve & Render Final"`, and 1-click export metadata for YouTube Full (`1920x1080`), YouTube Shorts (`1080x1920`), and OTT Website (HLS `.m3u8` + `.vtt`).
