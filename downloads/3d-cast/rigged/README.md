# ZKMAP Studio · Rigged GLB

[Hero 01](./hero-rig.glb) · [Heroine 01](./heroine-rig.glb)

These two sample files contain a procedural clothed body, 29 joints, four facial morph targets and a three-second walk with example mouth cues. The facial texture comes from the cast portraits. The body is an approximation. The original portrait ZIPs remain unchanged.

## Export any of the 100 roles

1. Select a portrait in Realistic 3D. Open **3D · 360° → Motion**.
2. Pick a motion and optionally add a recording. For an existing scene use **Step 8 or 11 → 3D · Lip Sync / Face Check** and choose the speaker.
3. Press play to check the result. Audio analysis estimates mouth opening, width and rounding. For precise timing, load a cue file aligned with the recording.
4. Choose **Rigged GLB**. Play the animation in a glTF viewer. Keep the original recording separately. Export does not replace the scene MP4.

## Cue file

Use seconds from the start of the audio. Cues must be ordered and non-overlapping. Gaps are silent.

```json
{"mouthCues":[
  {"start":0,"end":0.4,"value":"D"},
  {"start":0.4,"end":0.6,"value":"A"},
  {"start":0.6,"end":1,"value":"F"},
  {"start":1,"end":1.5,"value":"C"}
]}
```

A and X close the mouth. B, C and D increase the opening. E and F round the lips. G and H are approximate consonant poses. Animation is sampled at 30 fps.

## Check continuity

Use the five timeline buttons next to the reference portrait to review the generated MP4. This is a visual review. The local model retains the same texture and rest geometry. External generated footage can still change a face.
