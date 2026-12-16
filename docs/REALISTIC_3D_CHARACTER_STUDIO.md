# ZKMAP Studio – Realistic 3D Character Creator (<50 GB Architecture)

## 1. Storage Architecture: 50 TB ➔ < 50 GB for 1,00,000 Characters
Storing full 500 MB `.blend`/`.glb`/8K textures per character would require **50 TB** for 1,00,000 characters. ZKMAP Studio replaces full-mesh duplication with **Parametric Character DNA + Shared Base Assets**:

| Layer | Storage Strategy | Size per Unit | 1,00,000 Total |
| --- | --- | --- | --- |
| **Per-Character DNA (`.json`)** | Morph weights, 52 blendshape defaults, asset IDs, shader overrides, voice profile, Consistency Lock | ~3.9 KB raw (~1.1 KB gzip) | **~382 MB** (~110 MB gzip) |
| **Shared Base Meshes (Draco `.glb`)** | 4 base rigs (`male`, `female`, `child`, `elderly`) with 52 ARKit/FACS blendshapes | ~15 MB each | **~60 MB** |
| **Shared `.ktx2` Skin & PBR Maps** | Basis Universal compressed Albedo, Normal, Roughness, Displacement, AO, SSS, Specular, Micro-Detail, Opacity, Wrinkle (`1K`–`8K`) | Shared pool | **~8.5 GB** |
| **Shared Modular Hair, Costumes & Props** | 12 categories (1,00,000 target variants via shared base garments + shader swaps) | Shared pool | **~16.5 GB** |
| **Shared `.bvh` Motions & Kannada TTS** | 18 retargetable motion categories + Kannada/English neural voice models | Shared pool | **~11.2 GB** |
| **Total Platform Storage** | **Parametric DNA + Shared Asset Pool** | — | **~36.64 GB (< 50 GB)** |

- **GitHub Sharding:** Character JSON files shard cleanly into folders of 1,000 (`characters/000/ZKM000001.json` … `characters/099/ZKM100000.json`) or JSONL shards.
- **Validation:** Every character JSON validates against `schemas/character.schema.json`.

## 2. Supported Systems
- **Basic Details (15 fields):** Auto ID (`ZKM001`–`ZKM100000`), Name, Gender, Age (`0–100`), Height, Weight, Body Type (`Slim`, `Normal`, `Athletic`, `Heavy`), Skin Colour, Nationality, Profession, Personality, Role (`Hero`, `Heroine`, `Supporting`), Language (`Kannada`, `English`, etc.), Reference Image, Style (`Photorealistic` / `Cinematic`).
- **Face & Body:** 20 editable face regions + 19 anatomical body regions + 52 ARKit/FACS facial blendshapes + 25 bilingual Kannada/English expressions.
- **Hair, Skin & Costume:** Hair physics, grey/wet hair, 10 PBR `.ktx2` maps (`1K`/`2K`/`4K`/`8K`), 12 costume categories with cloth physics, auto-fitting, wet/dust effects.
- **Rigging, Motion, Voice & Physics:** 15 rig systems (IK/FK, Weight Painting, Facial/Eye/Jaw/Lip/Hand/Finger), 18 motion categories, Kannada TTS + Voice Lock + Lip Sync, 15 physics simulations.
- **Character Consistency Lock:** `faceLock`, `bodyLock`, `skinLock`, `heightLock`, `hairLock`, `eyeLock`, `costumeLock`, `voiceLock`, `characterIdLock`, `personalityLock`, `ageLock`, `sceneContinuity`, `masterSeed`.
- **Rendering & Formats:** HDRI, GI, Ray Tracing, Soft Shadows, DoF, Motion Blur, `720p`–`8K` at `24/25/30/60 FPS`; formats `.blend`, `.glb`, `.gltf`, `.fbx`, `.obj`, `.vrm`, `.bvh`, `.usd`, `.png`, `.webp`, `.ktx2`, `.wav`, `.json`, `.mp4`.

## 3. Automatic Character Creation Workflow
```mermaid
flowchart TD
A[Create Character] --> B{Input Selection}
B --> C[Text Prompt]
B --> D[Photo Upload]
B --> E[Existing 3D Model]
C --> F[3D Model Creation]
D --> F
E --> G[Model Validation]
F --> G
G --> H[Face and Body Editing]
H --> I[Skin and Hair]
I --> J[Costume Selection]
J --> K[Auto Rigging]
K --> L[Facial Expressions]
L --> M[Voice and Lip Sync]
M --> N[Motion Test]
N --> O[360 Preview]
O --> P{Quality Check}
P -->|Revise| H
P -->|Approved| Q[Character Lock]
Q --> R[Save to Library]
R --> S[Story and Animation]
S --> T[Final Video Render]
```

## 4. Phase-1 Starter Characters (`ZKM001`–`ZKM020`)
20 seeded Kannada film & village/urban archetypes (`ZKM001 ಆರ್ಯ – ನಾಯಕ` through `ZKM020 ಗ್ರಾಮೀಣ ಮಹಿಳೆ`).
