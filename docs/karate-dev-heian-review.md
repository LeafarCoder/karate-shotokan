# Five new Heian video sources: visual review and snapshots

Reviewed on 11 December 2026. Scope: the five Colorado Karate Club videos linked
from [karate.dev's kata page](https://karate.dev/kata), covering Heian Shodan,
Nidan, Sandan, Yondan and Godan only. Other kata are outside this visual review.

## What was inspected

All five direct YouTube videos were accessible and their uploader metadata
confirmed **Colorado Karate Club**. Full local copies were used to create
end-to-end five-second overview sheets, then one-second and finer sampling sheets
for the selected complete demonstrations. All 117 counted actions were mapped
visually; rapid kicks, recoil, stamping actions and the jump received finer
inspection. This is a visual frame review, not an audio transcript, coaching
certification, calibrated joint-angle measurement or motion-capture extraction.

Full videos and exploratory sampling sheets stay in ignored
`artifacts/karate-dev/`. Selected full source frames, previews, exact native frame
indices, timestamps and limitations are retained in the versioned research
collections. The selected previews and attribution appear in the existing
in-app movement galleries under the new **Colorado Karate Club** source.

| Kata   | Direct source                                              | Duration | Mapped counts | Added snapshots | Selected complete-view interval |
| ------ | ---------------------------------------------------------- | -------: | ------------: | --------------: | ------------------------------- |
| Shodan | [oqhVPnPTHUQ](https://www.youtube.com/watch?v=oqhVPnPTHUQ) |    233 s |            21 |              22 | 12–86 s                         |
| Nidan  | [c8rva21Qda0](https://www.youtube.com/watch?v=c8rva21Qda0) |    363 s |            26 |              32 | 11–77.5 s                       |
| Sandan | [6f3gfs206zI](https://www.youtube.com/watch?v=6f3gfs206zI) |    321 s |            20 |              24 | 10.5–60.5 s                     |
| Yondan | [qosspLJ8fW4](https://www.youtube.com/watch?v=qosspLJ8fW4) |    412 s |            27 |              39 | 194–240.2 s                     |
| Godan  | [BPMrhvUStwA](https://www.youtube.com/watch?v=BPMrhvUStwA) |    234 s |            23 |              31 | 10.3–52.3 s                     |

**148 added snapshots:** 117 main count references and 31 phase samples. The
combined collection now has 953 selected snapshots from 26 videos. Existing
sources, original frames, animation poses and timing curves were preserved.

The source durations above are YouTube's rounded metadata values. Each snapshot
uses its actual decoded native frame index and `ffprobe`
`best_effort_timestamp_time`, rather than treating an approximate requested
sampling time or average frame rate as exact. Gallery captions retain the
fractional time; outgoing YouTube links use whole seconds.

## Findings relevant to our techniques

- **Shodan:** the first complete view separates the short fourth-count
  preparation/hammer-fist action from the following punch. Later sections show a
  reverse angle and a faster repetition. The final diagonal knife-hand movements
  were checked beyond the initial sampling grid to avoid selecting a raised-foot
  transition as the main reference.
- **Nidan 7:** the chamber, simultaneous lateral kick/backfist and recoil are
  distinct. At about 26.1 s the performer presents a rear/oblique view, the support
  foot turns away from the kick, and the torso leans away. The next frame series
  shows the kicking leg return before landing. These frames support phase
  comparison; a single oblique image does not measure the hidden knee or hip.
  Front kicks at app counts 17 and20 also have chamber/recoil samples. Native
  sampling corrected count 20's main anchor from an early recoil to its brief
  extended action.
- **Sandan:** the first complete half-speed view maps all20 counts; later
  instructional sections and further camera directions clarify the compound
  actions. Counts12/14/16 combine raised-leg movement, stamping descent and elbow
  defence in our convention. The tutorial demonstrates a snapping leg action at
  the top, so these should not be read as isolated stationary knee lifts.
  Rear-facing backfists remain partly hidden and need comparison with our other
  source angles. The low-resolution letterboxed source is not an anatomy target.
- **Yondan:** the first complete demonstration after the detailed teaching
  section was used consistently. Our 27-count convention assigns separate
  preparations before the two lateral kick/backfist combinations; the mapping
  follows actions rather than assuming a video's count numbers are identical.
  Added phases cover lateral kicks, the high front kick, both middle front kicks
  and the knee strike. Rear-facing punches and kicks are flagged as partly
  occluded or foreshortened. The two final knife-hand defences follow the knee
  strike without being confused with the closing preparation.
- **Godan:** the first complete view supplies the full23-count set. The forward
  hand at app count 11 appears as a fist in this source; other references label or
  show an open-hand tate-shuto action. That difference is retained explicitly.
  Count19 includes separate take-off, tucked flight, descent and low crossed-block
  landing snapshots. The main count reference is the settled landing. The later
  sweeping actions and held manji guards should be read together, since the
  camera partly hides the upper arm in the first guard.

These observations add evidence for future corrections. They do **not** silently
change the 3D choreography or average source-specific school conventions into one
pose. Some intermediate views remain blurred, rear-facing or small; the flags
travel with the research records.

## Reviewable outputs

Each research gallery has two additional linked sheets:

- `references/kata/<kata-id>/karate-dev-counts.jpg`: one reviewed reference per
  application count, with exact time and source credit.
- `references/kata/<kata-id>/karate-dev-phases.jpg`: the selected extra phases.

The five `manifest.json` files use source key `KD`. Their original `A`–`E`
records are retained. The source selector and optional floating movement window
can therefore use these additions with the same source-consistent selection
rules as previous videos. The images are illustrative references, not calibrated
synchronisation with the 3D player.

`references/karate-dev/heian-review.json` records coverage and snapshot counts.
`references/karate-dev/catalog.json` distinguishes these five reviewed sources
from the 21 other source-page links, which were not visually reviewed here.

## Regeneration and checks

Use the existing research virtual environment or install OpenCV and Pillow in a
separate authoring environment. Full YouTube copies are authoring inputs and are
not deployed.

```sh
python tools/references/add-karate-dev-heian.py artifacts/karate-dev/source-videos
# The script writes artifacts/karate-dev/new-preview-files.json.
# Run detect-karateka.swift (or the existing compiled helper) on that list.
# Merge its output into references/karateka-boxes.json, preserving older entries.
python tools/references/build-app-references.py
npm run test:references
```

The durable selection configuration is
`tools/references/karate-dev-selections.json`. Source input files are named
`<video-id>.mp4` and `<video-id>.info.json`. The importer replaces only its own
`KD` source records on rerun; it does not rebuild or relabel older curation.

The reference checks compare the number of published images with research
manifests, require new-source coverage for every count, decode public/original
previews to verify identical pixels, check source hashes and padded subject
boxes, and verify that gallery/floating selection does not switch videos. All 148
new subject boxes were inspected in overlay sheets; Nidan count 20 required a
manual wider box to include the extended foot. That override is retained in
`build-app-references.py`.

## Media provenance

Selected snapshots remain the work of the video creator. Source, title, uploader,
URL, native frame, time and discovery page are preserved. Retrieved metadata did
not state an explicit open licence. Full videos remain ignored local research
files, not deployed media. This user-requested snapshot comparison does not imply
that the creator's material has become app-authored or openly licensed.
