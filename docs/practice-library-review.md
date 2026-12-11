# Practice library review

Reviewed on 11 December 2026. The library now contains 24 unique videos: the
original 16 from [karate.dev](https://karate.dev/practice), plus eight short
demonstrations linked by the [Kashun technique portal](https://mitglieder.kashun.de/technik-portal/).
All 24 YouTube titles, uploaders and durations were checked directly using
YouTube metadata. The original 16 all identify Colorado Karate Club as uploader;
the eight additions all identify Kashun Kampfsport. The demonstrator's personal
name was not established, so it is not guessed in the app.

## Added resources

| Topic                       | Duration | Direct reference                                     | App relationship                                                                           |
| --------------------------- | -------: | ---------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Mae-geri                    |     23 s | [Video](https://www.youtube.com/watch?v=YfWO4SJrWM4) | Additional link beside the existing animated technique                                     |
| Mawashi-geri, front leg     |     50 s | [Video](https://www.youtube.com/watch?v=IFSsD8IGlgw) | Additional link beside mawashi-geri; the app does not claim a separate front-leg animation |
| Mawashi-geri, rear leg      |     40 s | [Video](https://www.youtube.com/watch?v=_B_8_SYDAdY) | Additional link beside mawashi-geri                                                        |
| Ura-mawashi-geri, front leg |     46 s | [Video](https://www.youtube.com/watch?v=wFeDT4jr5CQ) | Reference and vocabulary only                                                              |
| Ura-mawashi-geri, rear leg  |     30 s | [Video](https://www.youtube.com/watch?v=R39HOXrSsxg) | Reference and vocabulary only                                                              |
| Ushiro-ura-mawashi-geri     |     38 s | [Video](https://www.youtube.com/watch?v=QBWsGvAm7rA) | Reference and vocabulary only; not mapped to the straight ushiro-geri animation            |
| Nagashi-uke                 |     24 s | [Video](https://www.youtube.com/watch?v=kldYQFuhp9o) | Reference and vocabulary only                                                              |
| Kosa-dachi                  |     14 s | [Video](https://www.youtube.com/watch?v=ZBoy5RUehLY) | Reference to the crossed stance already explained in the glossary                          |

The publisher's abbreviated front/rear-leg labels were expanded into natural
European Portuguese. Twenty-four evenly distributed images from each of these
eight clips were visually inspected. These samples confirm repeated front kicks,
round kicks with the indicated lead/rear leg, hook-kick variants, a turning hook
kick, a flowing hand defence and the crossed stance respectively. This is a
sampled content review, not a frame-by-frame biomechanical assessment or a review
of spoken instruction. None of the additions is presented as a JKA-standard pose
target or as a new animation.

The portal's front/rear-leg variants remain distinct. The turning hook kick
is also distinct from ushiro-geri: its curved hooking action must not become
an alternative reference for our straight backward kick.

## Existing videos

The 16 existing links remained available for metadata inspection. Their verified
durations, in current library order, are 548, 73, 140, 105, 233, 21, 21, 382,
543, 404, 419, 215, 50, 55, 327 and 76 seconds. Their full contents have not been
visually reviewed in this pass. Existing broad practice titles and technique
associations are explicitly marked as title-based in the review metadata. No
chapter marks, repetitions or full training routines were inferred.

The original mawashi-geri video's metadata misspells the upper level as
“Yodan”; the app uses the established jōdan term and the European Portuguese
label “nível alto”. The kizami-zuki/gyaku-zuki drill also retains our canonical
romanisation rather than copying the spelling of its YouTube title.

Levels are retained only when explicitly stated by the original publisher's
title. The new isolated demonstrations are not assigned a belt level. The
kumite category does not itself establish that a given video requires a partner;
the app should not invent partner instructions from that category alone.

## Data and review boundaries

`public/js/data/practice-videos.js` retains the previous exports and the five
Heian reference IDs. Each practice entry has a positive `durationSeconds`,
canonical romaji `terms`, discovery `source`, uploader attribution and a
`review` object. `review.metadata` records successful title/channel/duration
inspection; `review.visual` distinguishes `sampled` from `not-reviewed`.
`techniques` contains only actual IDs in the animated technique catalogue.
The new hook kicks, flowing defence and crossed-stance resources therefore
carry an empty animation mapping and remain useful study references.

The eight temporary source videos, metadata files and contact sheets are under
`/private/tmp/karate-practice-review/`. They are not deployed or copied into the
runtime library. The app links to originals. The sampled publisher videos expose
no explicit redistribution licence in their YouTube metadata, so this review
does not establish permission to publish clips or stills.

## Validation

The dedicated `node tools/check-practice-library.mjs` check validates uniqueness,
video IDs, categories, canonical term links, durations, source attribution,
review statuses and animation mappings. It also checks that a spinning hook
kick cannot be accidentally attached to the straight backward-kick animation.
The root integration updates totals and library rendering separately.
