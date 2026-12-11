# Karate reference library

The durable, versioned reference library for future kata and technique reference
features. Start with `catalog.json`; collections live under `kata/<kata-id>/`.
This directory is intentionally outside `public/`: it preserves the research
originals. The app publishes the selected preview images and source metadata in
`public/references/`; original frames and research videos remain here.

## In-app movement references

Each counted kata movement has an expandable reference gallery in its explanation.
The video selector there (and in the optional floating scene window) remembers a
single source per kata. Missing source coverage is shown explicitly; playback
never substitutes another video. Enable the window with **Referência na cena** in
Settings. Its images follow movement progress using their relative source times;
this is an illustrative sequence, not calibrated synchronization or motion capture.

`karateka-boxes.json` stores performer bounding boxes and preview checksums.
`tools/references/detect-karateka.swift` uses macOS Vision person and pose detection;
four failed detections have manually reviewed boxes. The app uses padded SVG
viewports centred on these boxes, preserving the original pixels and orientation.
Already cropped source limbs cannot be recovered. Regenerate the public selection
with `python3 tools/references/build-app-references.py` (requires libjpeg-turbo’s `jpegtran` and `djpeg` for packaging and pixel verification), then run
`npm run test:references`. Images load on demand and are excluded from the shell
precache to keep installation small.

## Browse all five kata

Open [the library index](index.html) for the five galleries and a cross-kata
technique lookup. The collection contains 953 screenshots from 26 source videos
covering all 117 counted movements. All five kata now include an additional Colorado Karate Club source (`KD`)
covering every count. Shodan, Sandan, Yondan and Godan each have five videos;
Nidan has six (five cover every count). See the [new-source review](../docs/karate-dev-heian-review.md).

| Kata         | Counts | Videos | Screenshots |
| ------------ | -----: | -----: | ----------: |
| Heian Shodan |     21 |      5 |         163 |
| Heian Nidan  |     26 |      6 |         183 |
| Heian Sandan |     20 |      5 |         155 |
| Heian Yondan |     27 |      5 |         234 |
| Heian Godan  |     23 |      5 |         218 |

See [research notes](research-notes.md) for all 16 new source links, source
selection, sampling, count-mapping caveats and findings relevant to animation.
The four new galleries retain native motion analysis under `analysis/` and
include `phase-sequences.jpg`. Their manifests distinguish visually mapped
main references, manually located phases and automatically selected transition
candidates. Do not silently promote the latter to reviewed pose targets.

## Nidan 7 body and head audit

[Pose/reference comparison](nidan7-review/index.html) checks torso, hips, legs,
feet, striking arm, hikite and face against four independent source views.
[Neck/head close-ups](head-review/index.html) isolate the human-renderer fix.
Source C's old 12.279 s “extension” was chambered; native-frame review corrected
its peak to 12.479 s. Earlier images remain with corrected phase labels.

## Shared technique and kata postures

[Technique/kata comparison](posture-review/index.html) shows Gyaku-zuki, Oi-zuki,
Gedan-barai, Age-uke and front stance after unifying their posture definitions.
See [implementation and consistency checks](../docs/shared-postures.md).

## Front stance correction

[Latest stance comparison](stance-review/index.html): the lower front stance,
knee-line gedan-barai and rib-level hikite, before and after from two angles.

## Timing and delivery review

Open [the timing gallery](timing/index.html) for six actual-speed app/source
comparisons covering all five kata and a 117-count table of action, pause,
delivery and timing drift. [Implementation and primary research](../docs/kata-timing.md)
explain the motion curves and limits. Activity estimates remain labelled as
unreviewed; they are not motion capture or energy measurements.

The `timing/` collection includes short attributed source excerpts for research
comparison, alongside generated app previews. Its exact source intervals and
original video links are retained in `timing/clips.json`. These files stay outside
the deployed app. The main video-reference catalog continues to link to originals.

## Heian Nidan

Open [the numbered gallery](kata/heian-nidan/index.html) in a browser.
151 selected screenshots cover the 26-count sequence from the five user-supplied
videos. Counts 1–15 have five sources; counts 16–26 have four. Source D is an
edited 15-second excerpt. The gallery filters by movement, source and technique,
and opens each full uncropped screenshot with its exact frame and timestamp.

- `catalog.json`: schema-versioned collection index, stable image IDs, kata count
  and app technique keys. Image paths are relative to the collection's `path`.
- `manifest.json`: original curation metadata, sources, phases and limitations.
- `frames/`: original selected frames, including source branding.
- `previews/`: derived crops; originals remain available for inspection.
- `timestamps.csv`: flat count/source/phase/frame/time mapping.
- `repertoire-26.jpg`, `counts-*.jpg`: printable indexes and angle comparisons.
- `count-07-phases.jpg`: chamber, extension and retraction across four videos.

Source metadata includes creator/channel, original YouTube URL, source ID,
frame rate, dimensions and count coverage. Keep these attribution fields when
adding app reference cards. Video references are links, not copied video files.
For a watch link, use the canonical source URL and add `&t=<whole seconds>s`;
retain the exact fractional timestamp and frame in the image caption.

## Curation conventions

Left/right means the performer's side. Preserve source orientation; do not mirror
frames silently. A count can contain several actions. Distinguish chamber,
extension, retraction, transition and landing rather than labelling every frame
as a finished pose. Flags identify cropped, blurred, foreshortened or occluded
limbs; those images must not be used to infer hidden joint angles.

The original collection analyzed 12,272 source frames at native 24–30 fps. Motion detection retained
native-rate candidates around rapid actions with 150 ms padding and sparse
samples during quieter holds; selected phases were visually reviewed. The
references do not provide calibrated 3D motion capture or clinical joint angles.

For new collections, preserve the same source/count/phase structure and add a
collection to `catalog.json`. Technique keys allow the same reference to appear
under both a kata count and the relevant technique. Keep raw research separate
from any future published reference-media selection.

## Nidan count 7 pose revision

Primary phase references: A at 10.400 / 10.600 / 10.800 s and D at
5.200 / 5.500 / 5.700 s. B and C provide additional directions of view.
The authored pose turns the support toes away from the kick, raises the kicking
hip with a tilted pelvis, extends the leg with horizontal toes and leans the
torso sideways away from the kick. The body presents the heel-led, partly
rear-facing appearance visible in the oblique frames. It retains the kata's
side snap kick/backfist combination rather than changing the technique name.
The numeric animation values are authored approximations from multiple views.

## Pose and animation review

[Compare the original and revised app poses](pose-review/index.html), with two
rendered angles per count, linked reference images, hand close-ups and phase
sequences. [The implementation notes](../docs/kata-pose-corrections.md) explain
technique decisions and limitations. Four mistimed main frames were reclassified
as preparations and replaced at native video frame timestamps.

## Scene detail comparison

[Fixed-camera scene review](scene-review/index.html) compares the forest greenery and restrained details in all five environments. [Implementation notes](../docs/scene-details.md) cover clear-space and geometry budgets.

## Fuller woodland and longer river

[Latest forest review](forest-review/index.html) compares the denser canopy, varied low plants and 200 m river from four fixed views, including both river directions.

## karate.dev Heian sources

The five additional Colorado Karate Club videos are mapped under source `KD`.
[Review details](../docs/karate-dev-heian-review.md) distinguish end-to-end
sampling, exact per-count anchors, extra phases, source-specific differences and
occlusions. Each kata gallery links `karate-dev-counts.jpg` and
`karate-dev-phases.jpg` contact sheets. The importer and source selections are
retained in `tools/references/add-karate-dev-heian.py` and
`tools/references/karate-dev-selections.json`. Full downloaded video copies remain
in ignored `artifacts/karate-dev/`, outside deployment.
