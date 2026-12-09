# Heian video research and curation

Research date: 9 December 2026. Scope: the four remaining kata in the app,
Heian Shodan (21 counts), Sandan (20), Yondan (27), and Godan (23).
Each has four distinct video IDs and a screenshot reference for every count
from every selected video. Nidan's existing five-source collection is retained.

## Source selection

Two independent dojo reading lists were useful for discovery:
[Hampton Shotokan](https://www.hamptonshotokan.co.uk/kata) links the
Enoeda/Ohta recordings, while
[Tokugawa Karate Aarhus](https://www.tokugawa-karate.dk/traeningen/pensum--kyu-grader/kataer--kyugrader)
links Kanazawa/SKIF demonstrations. Titles, channels, duration, resolution and
availability were then checked against the actual public videos. The videos
were visually inspected; directory descriptions alone did not establish count
coverage. Additional JKA material was identified through
[Yale Shotokan](https://karate.sites.yale.edu/kata-videos) as an alternate source
set, but it is not counted among the four extracted videos per kata.

| Kata   | A: Enoeda/Ohta recording                                   | B: Kanazawa comparison                                     | C: Ultimate Karate                                         | D: Global Karate Academy                                   |
| ------ | ---------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------- |
| Shodan | [bpUAkkrwNVs](https://www.youtube.com/watch?v=bpUAkkrwNVs) | [9D2yOzDsW8k](https://www.youtube.com/watch?v=9D2yOzDsW8k) | [q1Rg8rUpjjw](https://www.youtube.com/watch?v=q1Rg8rUpjjw) | [she8aP-54aA](https://www.youtube.com/watch?v=she8aP-54aA) |
| Sandan | [l_q0uYdcbk0](https://www.youtube.com/watch?v=l_q0uYdcbk0) | [28T1JbwbjuE](https://www.youtube.com/watch?v=28T1JbwbjuE) | [1MrRmimBJoA](https://www.youtube.com/watch?v=1MrRmimBJoA) | [x4kdJap9HQ8](https://www.youtube.com/watch?v=x4kdJap9HQ8) |
| Yondan | [xRcRatDcsV0](https://www.youtube.com/watch?v=xRcRatDcsV0) | [qxw4Guoogu0](https://www.youtube.com/watch?v=qxw4Guoogu0) | [k72E1u962Qg](https://www.youtube.com/watch?v=k72E1u962Qg) | [kdmMFNIjYAI](https://www.youtube.com/watch?v=kdmMFNIjYAI) |
| Godan  | [NaeQ8nJvR84](https://www.youtube.com/watch?v=NaeQ8nJvR84) | [dBFe54glhTs](https://www.youtube.com/watch?v=dBFe54glhTs) | [JA0Ym97vjLg](https://www.youtube.com/watch?v=JA0Ym97vjLg) | [7QfgTInSGfk](https://www.youtube.com/watch?v=7QfgTInSGfk) |

A supplies edited profile/front/rear views. B supplies an oblique studio view
and comparison execution. C supplies a modern performance with camera changes
and later detailed teaching. D supplies held instructional views with technique
labels and another performance. These are separate videos and demonstrations,
not synchronized multi-camera motion capture of one performance. Historical
uploads can be low resolution or blurry. Background mirror images in the
teaching videos are not additional performers or independent camera sources.

## Sampling and review

The full candidate videos were surveyed in overview sheets. The mapped
performance/teaching intervals were then decoded at native frame rate. A
95th-percentile pixel-difference score identifies motion bursts. Active spans
retain native-rate candidates with 150 ms padding on both sides; quieter
regions retain two candidates per second. Exact analysis intervals, scores,
frame numbers and retained candidate indices live in each collection's
`analysis/` directory. Frame indices refer to the full original video.

Main count assignments were refined using 0.1–0.2 second sheets. Selected
Yondan kicks and Godan jumps were additionally inspected at native frame rate.
Manually located phase samples are distinguished from automatically selected
transition candidates in the manifest and captions. The latter are three
motion-energy quantiles between successive main references from source C;
they help locate motion but are not claimed named subphases or finished poses.
Cuts can attract the motion detector, so these candidates require inspection
before being used as animation keyframes. This distinction is preserved in the
app-facing catalog rather than hidden behind one generic review status.

## Findings relevant to future animation work

- **Shodan:** retain the hand opening and preparation before the first rising
  block, the fist lift/hammerfist sequence, the large turns and the final
  diagonal knife-hand steps. Foreshortened stances can look feet-together from
  one direction; compare other views before changing stance depth.
- **Sandan:** counts 2/3 and 5/6 are two successive reversed high/low arm
  configurations. Some teaching clips label both actions together and freeze
  only the second. Counts 12/14/16 combine knee lift, stamp and elbow action;
  the following backfist needs its own delivery frame. The final paired rear
  elbow/hook-punch actions shift the body and must not reuse one frozen frame.
- **Yondan:** the app's 27-count convention separates the preparations at
  counts 5 and 8 from the side kicks at 6 and 9. Other teaching counts may
  combine them. Separate kick preparation, extension, return, elbow landing,
  and the following direction change. Rear views of front kicks at 15/19
  obscure extension; the held oblique tutorial frames supply another view.
- **Godan:** separate the low crossed block, high open crossed block, wrist
  rotation/press and forward hand action. Source D labels count 11
  **tate-shuto-uke**, while the app currently calls it a punch. Hand shape and
  technique naming need a dedicated comparison before a correction. For count
  19, keep takeoff, airborne rotation, leg tuck and low crossed-block landing;
  phase sequences from all four videos are included. Keep the final sweeping
  action distinct from its manji finish and from the turn to the opposite side.

These are reference observations and authoring leads. This research task does
not change the app choreography or certify any animation as matching the videos.
Source-specific timing, stance and execution differences remain visible instead
of being averaged into an invented consensus pose.

## Reproduction

`tools/references/heian-selections.json` stores the manually reviewed count
mapping and supplemental phase times. With local working copies named
`<YouTube ID>.mp4` and their matching `.info.json`, run:

```sh
python tools/references/build-library.py /path/to/source-videos
```

Requires OpenCV, NumPy and Pillow. It rebuilds manifests, original selected
screenshots, previews, motion analysis, CSV indexes, comparison sheets, the four
galleries and the unified catalog. Full video working copies are temporary and
are not shipped with the library or app. Source branding and attribution are
retained in original frames.
