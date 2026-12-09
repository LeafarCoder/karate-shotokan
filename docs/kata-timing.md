# Kata timing and rotational delivery

The five Heian now use count-specific action and pause targets, not a repeated default hold. All 117 targets are in `references/timing/targets.json`; `references/timing/audit.csv` records the resulting app durations. Open [the review gallery](../references/timing/index.html) for six pairs of actual-speed app/source excerpts and the complete timing table.

## Evidence and interpretation

Timing uses continuous passages from the existing reference library: Shodan `q1Rg8rUpjjw`, Nidan `wLpKAf5GC_s`, Sandan `1MrRmimBJoA`, Yondan `k72E1u962Qg`, and Godan `JA0Ym97vjLg`. The other angles remain useful for checking positions, but edited demonstrations are not pooled into one timing average. Source timestamps identify the original videos and counts; no normalized pose-preview clip is used as a clock.

`analyze-timing.py` samples native 24/29.97 fps frames, computes high-activity regions, closes isolated gaps, and excludes detected camera cuts. Clothing and camera motion contaminate this signal. Its onset/settle outputs are **unreviewed screen-activity estimates**, not measured joint motion or contact. `build-tempo.mjs` therefore uses curated reference intervals, bounds suggested pauses to leave time for the next action, and records visually refined timestamps separately. These refinements cover Yondan's two opening actions, Shodan's closing knife-hand group, and Godan's high cross-block/palm-press/punch group. Remaining held-pose anchors can be later than the actual finish. Frame quantization is about 0.07–0.08 seconds; annotation uncertainty can be larger.

Primary written sources:

- [JKA technical instructor manual](https://www.jka-slovenija.si/Dokumenti/tech_manual_instructor.pdf), PDF pp. 7–8, 14, 24, 29–30: contrast acceleration and relaxation; coordinate the hips, delivery and pulling hand; keep the forearm close and turn it toward the target. Technique endpoints differ: vertical and uppercut punches must retain their own palm orientations. These principles inform the curves, rather than a universal numerical angle or force rule.
- [André Bertel, September 2020](https://andrebertel.blogspot.com/2020/09/): keep the outgoing palm up longer and distinguish the pulling arm's rotation. Applied as a later outgoing turn and an earlier return turn, around the forearm rather than an independent wrist spin. The exact timing fractions below are animation choices, not quoted instructions.
- [VencesBrito et al., 2011](https://pubmed.ncbi.nlm.nih.gov/22005009/): choku-zuki motion and activation patterns were studied in 18 experienced karatekas and 19 inexperienced participants; the action occurred within 400 ms. This supports a brief delivery distinct from the whole step or preparation, not a universal kata duration.
- [Hofmann, Witte and Emmermacher, 2008](https://ojs.ub.uni-konstanz.de/cpa/article/view/1937): three athletes delivered the basic gyaku-zuki in under 400 ms with peak fist speeds around 8 m/s. The old 3.5 m/s relative-hand animation cap was overly restrictive for an attack. It is now 7 m/s, a generous animation bound rather than a claim about every technique.
- [Goethel et al., 2023](https://www.mdpi.com/2673-7078/3/3/34): in 14 athletes, elite wrist peak speed was 7.20 ± 1.70 m/s and braking time about 0.08 s. The modeled action accelerates then settles briefly before the held endpoint. Kumite study values are context, not direct measurements of the kata videos.

## Runtime changes

- Preparation, delivery and idle hold have independent durations. Default final delivery targets are 0.32 s for punches, 0.34 s for blocks and 0.28 s for kicks, limited by each count's available interval and by the geometry audit. These are authored starting points; actual delivery durations are reported individually.
- A smooth velocity pulse peaks at 84% of delivery time, then brakes during the final 16%. Velocity is zero at both endpoints. This replaces an accelerating power curve that stopped discontinuously at the hold. It expresses visible decisiveness; it does not simulate impact energy, mass, muscular effort, or force.
- Deliberate slow movements use quintic easing. Sandan 18 has a slow open-hand preparation followed by a sharp punch instead of one slow blend across the whole count.
- Outgoing punch roll uses a smooth turn over the last 80% of its local action time; returning hikite turns from 4% to 70% of segment time. Position and orientation are separately evaluated, with their authored finish preserved. In single-frame punches the arm delay is bounded to 20% so an entire limb does not remain frozen through most of a step. Exact fractions are authored approximations.
- The shoulder, elbow and forearm still follow their articulated paths. Turning the palm does not create an extra wrist degree of freedom. Existing neutral, vertical, palm-down and palm-up endpoints are retained. The change applies to the prepared kata playback shared by both characters; standalone kihon sequences keep their existing timing.
- Snap-kick extension has zero idle hold; the explicitly authored recoil follows immediately. There are no inserted idle holds between preparatory landmarks.
- The crescent in Godan 15 now transports its knee bend plane independently and keeps the airborne foot aligned to it while preserving ankle pitch. This avoids an IK pole singularity as the foot crosses the hip line. The final pose and shared ROM projection remain in place.

## Limits and remaining differences

The speed governor still bounds torso rotation, knee/foot rotation, upper-arm swing and palm orientation change. The latter is a combined hand-orientation measure, **not** an isolated pronation measurement or a clinical speed maximum. Angular caps remain 12 rad/s for upper arm, knee and foot, 18 rad/s for palm orientation, 12 rad/s for whole-body pelvis heading, and 6 rad/s for waist rotation relative to the pelvis, with a 15% retiming margin. These last two channels are distinct: a rapid full-body pivot is not a rapid spinal twist. The previous combined 6 rad/s torso-heading cap unnecessarily slowed source turns. The new whole-body bound permits the roughly half-second 180° pivots visible in the reference rhythm; it is an animation choice, not a medical maximum. The linear hand cap is 7 m/s. Anatomical joint-angle limits have not been relaxed.

A governor extension consumes available idle hold before adding timing drift. It never adds a kick-extension pause. Some authored paths, especially turning or crossing transitions, still take longer than the source. The gallery highlights action extensions above 0.4 seconds and reports cumulative drift from the first counted finish. This implementation does **not** claim all 117 actions reproduce source timing exactly. Further shortening those transitions requires refining the pose paths, rather than removing the limits or silently scaling the whole kata.

## Reproduction and checks

1. `python tools/references/analyze-timing.py /folder/with/video-id.mp4` (OpenCV and NumPy).
2. `node tools/references/build-tempo.mjs`.
3. `node tools/time-kata-motion.mjs`.
4. `node tools/references/render-poses.mjs --timing` (local Chromium renderer).
5. `node tools/references/build-timing-review.mjs`.
6. `python tools/references/encode-timing.py /folder/with/video-id.mp4` (Pillow and ffmpeg).

The rhythm check verifies 117 sourced counts, zero-speed endpoints, role-specific rotation reaching the actual articulated target, variable holds, slow actions and immediate kick recoil. The existing dense motion check covers collision clearance, fixed bone lengths and continuity. The full suite also checks both models and mirrors against the joint constraints.
