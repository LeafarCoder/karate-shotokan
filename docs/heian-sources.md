# Heian kata references

This application uses separate counted sequences for the five Heian kata:
Shodan 21, Nidan 26, Sandan 20, Yondan 27 and Godan 23. Preparatory phases
and compound actions remain inside the associated count. Opening rei/yōi and
closing yame are separate unnumbered entries.

- [France JKA: counts and kiai locations](https://www.francejka.com/les-kata.html)
- [Japan Karate-Do Kenseikan Canada: Heian teaching notes and diagrams](https://kenseikancanada.org/uploads/8/2/8/3/82833080/heian_katas.pdf)
- [André Bertel: Heian Yondan](https://andrebertel.blogspot.com/2025/06/heian-yondan.html)
- [André Bertel: Heian Godan](https://andrebertel.blogspot.com/2022/02/heian-godan.html)
- [Nidan sequence reference](https://www.shotokan-kata.org/kata/heian-nidan/steps)
- [Sandan sequence reference](https://www.shotokan-kata.org/kata/heian-sandan/steps)
- [Yondan sequence reference](https://www.shotokan-kata.org/kata/heian-yondan/steps)
- [Godan sequence reference](https://www.shotokan-kata.org/kata/heian-godan/steps)

Nidan count 7 combines the preparatory chamber, lateral kick and backfist.
Sandan counts 12/14/16 combine the raised knee, stamping action and elbow
block; count 18 includes the open-hand preparation and advancing punch.
Godan count 19 is the turning jump and crossed low-block landing.
Kiai counts are 9/17, 11/26, 10/20, 13/25, and 12/19 respectively.

The site authors its own Portuguese descriptions and procedural 3D keyframes;
it does not reproduce the reference illustrations or videos. The 3D figures
are simplified demonstrations, not captured instructor motion. Stance proportions,
transitions and floor-path spacing are schematic; timing and execution vary
between Shotokan associations. Consult an instructor for technical corrections.

## Motion constraints

Kata arm transitions interpolate shoulder swing, elbow hinge/flexion and forearm
roll, with fixed upper-arm/forearm lengths. Both held poses and transitions use
a torso/head envelope that includes the sleeve, palm and fingertips. Foot
orientation uses quaternion interpolation; neck rotation is bounded to 80°.
Kicks retract before the subsequent step or turn.

`tools/check-kata-motion.mjs` samples each transition at 96 intervals and checks
body/head clearance, fixed arm lengths, rigid foot bases and angular speeds.
`tools/time-kata-motion.mjs` regenerates the transition timing corrections from
the unretimed kata definitions after a choreography change.

## Curated video and image library

See [references/README.md](../references/README.md) and
[references/catalog.json](../references/catalog.json) for the reusable, attributed
five-kata collection: 953 screenshots, 26 video sources, all 117 counted
movements, and mappings to the app technique keys. Each of Shodan, Sandan,
Yondan and Godan has four source videos per count. The offline entry point is
[references/index.html](../references/index.html);
[research notes](../references/research-notes.md) retain source differences,
review status and findings relevant to future animation corrections.

## Colorado Karate Club additions

The five Heian videos discovered through karate.dev were visually reviewed and
mapped to the application's 117 counts. Source `KD` adds 148 snapshots, including
kick recoil, stamping and jump phases. See
[the source review](karate-dev-heian-review.md) for precise intervals, count
conventions, source-specific differences and review limits. These additions do
not change animation choreography or claim calibrated synchronization.
