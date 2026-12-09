# Joint constraints

This is a deterministic animation profile for the app's landmark skeleton, not
a clinical assessment of a person or a physiological simulation. Normal ROM
varies with age, measurement method, training, and the position of other joints.
Published normal ranges are reference values, not universal injury thresholds.

## Runtime policy

Both renderers receive the same ROM projection in `scene/character.js`.
The human renderer additionally intersects its clothed-torso clearance with ROM
using `fitConstrainedMpfbArms`; mesh clearance cannot silently undo joint limits.
Segment lengths remain fixed. A limited IK swivel first tries to retain the
original wrist/ankle target. If that target cannot be reached within the profile,
the angular limits take precedence and the target moves. Source poses are never
mutated. The projection does not rewrite cached keyframes; kata authoring and
transition timing are described in [the pose review](kata-pose-corrections.md).

The original motion solver remains available for authoring diagnostics. Calling
`solve()` alone does **not** produce the final constrained rendered pose.
Strike markers use the constrained finish pose.

## Profile, in degrees from anatomical neutral

| Joint/region       | Model                                                         | Bounds                                                                                                                                                                                                               |
| ------------------ | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shoulder complex   | 3 rotational DOF                                              | Forward elevation 180; backward 50; outward elevation 180; cross-body component 50; external rotation 90; internal 80                                                                                                |
| Elbow              | 1 hinge DOF                                                   | Flexion 0–150; no hyperextension or independent side bend                                                                                                                                                            |
| Radioulnar/forearm | 1 axial DOF, separate from elbow                              | Supination 85; pronation 80                                                                                                                                                                                          |
| Wrist              | 2 anatomical DOF; both locked neutral in the current renderer | The hand follows the forearm; no independent wrist flexion/deviation. Reference bounds reserved for future articulation: extension 70, flexion 80, radial deviation 20, ulnar 30                                     |
| Hip                | 3 rotational DOF                                              | Flexion 120; extension 30; abduction 45; adduction 30; internal/external rotation 45 each                                                                                                                            |
| Knee               | Modified hinge: flexion plus limited axial rotation           | Flexion 0–150; no independent valgus/varus or hyperextension. Tibial external/internal rotation limits interpolate from 23/10 at ≤5° flexion to 45/25 at ≥30° flexion                                                |
| Ankle/foot complex | 2 DOF                                                         | Dorsiflexion 20 airborne, blending to 40 when planted; plantarflexion 50; inversion 35; eversion 20. Foot heading relative to the knee is assigned to the limited tibial-rotation DOF, not an unrestricted ankle yaw |
| Toe group          | 1 hinge DOF                                                   | Extension/lift 70; plantar flexion 45                                                                                                                                                                                |
| Trunk aggregate    | 3 rotational DOF                                              | Flexion 90; extension 30; lateral lean 30 each side; chest-to-pelvis twist 30 each side                                                                                                                              |
| Neck               | 1 exposed DOF                                                 | Yaw 80 each side relative to chest. Independent neck flexion and lateral bending are not exposed; the head follows trunk tilt                                                                                        |
| Finger MCP         | 2 DOF                                                         | Flexion 0–90; spread 20 each way is reserved; current open/fist hand forms keep the fingers together                                                                                                                 |
| Finger PIP/DIP     | 1 hinge DOF each                                              | Flexion 0–110 / 0–80. All links share a finger curl plane; spread is applied at MCP only                                                                                                                             |
| Thumb              | Preset opposition/closure                                     | Existing open/fist poses, not a separately validated anatomical CMC/MCP/IP joint model                                                                                                                               |

The shoulder bound includes shoulder-girdle motion; 180° is not a claim that the
glenohumeral joint alone rotates that far. The skeleton has no separately
controlled scapula. The pelvis has independently authored tilt as well as yaw
and translation, used for the rebuilt high and side kicks. Small knee translations and passive ligament
laxity are omitted. The toe bounds apply to the model's grouped toe bone, not
each individual toe joint. Fixed presets and locked DOFs must not be described
as a complete anatomical model of every imported bone.

## Coordinate conventions and limitations

The hip uses ordered joint coordinates: flexion about the pelvic lateral axis,
ab/adduction about the floating axis, then axial rotation about the femur,
following the [ISB hip convention](https://isbweb.org/standards/hip.pdf) with
the app's +X-left / +Y-up / +Z-forward axis mapping. A flexed and rotated hip is
not classified as pure abduction. Shoulder swing still uses the logarithm of
the shortest rotation from the downward neutral limb: its forward and outward
components are an animation approximation for diagonal poses, not clinical
goniometer measurements. Shoulder twist is measured relative to a
parallel-transported neutral hinge; hip twist uses the ordered neutral hinge.
Forearm
rotation is measured about the forearm, relative to the elbow bend plane.
Left/right signs are normalized so the same profile applies to both sides.
Ankle pitch/roll are measured relative to the shin and knee bend plane, never
against world horizontal alone.

Independent bounds do not capture all position-dependent capsular restrictions,
scapulohumeral rhythm, muscular limits, balance, ground reaction forces, or
joint loading. A pose passing this profile is not proof of correct karate form
or safe human execution. The profile does not impose angular velocity limits.

The ankle contact-dependent cap uses foot height as a continuous authoring
proxy, not ground-force detection. The weight-bearing measurement evidence and
20°/40° policy are described in [the pose review](kata-pose-corrections.md).

## Evidence

- [CDC normal ROM study](https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index_1704899060.html): population and age/sex variation; normal reference values are not universal maxima.
- [Government of India, 2018 assessment guidelines, Appendix III](https://upload.indiacode.nic.in/showfile?actid=AC_DL_64_796_00001_201649_1547618167086&filename=notification_04.01.18_viewfileuploaded.pdf&type=notification): upper-limb reference ranges. Profile values are conventional rounded ROM, not fitted to the app's existing animations.
- [US VA, 38 CFR Part 4, Plates I–V](https://www.govinfo.gov/content/pkg/CFR-2018-title38-vol1/pdf/CFR-2018-title38-vol1-part4-subpartB-subjectgroup-id642.pdf): joint measurement conventions, neck and aggregate trunk ranges.
- [Rotational motion of the knee, 1983 experiment](https://pubmed.ncbi.nlm.nih.gov/6869656/): rotation depends on flexion. Interpolation between published reference positions is our engineering policy.
- [Clinical Methods: the musculoskeletal examination](https://www.ncbi.nlm.nih.gov/books/NBK272/): finger and wrist reference motion; the PIP profile of 110° is below this reference's 120°.
- [Review for the generalist: evaluation of pediatric foot and ankle pain](https://pmc.ncbi.nlm.nih.gov/articles/PMC2323000/): ankle/subtalar and first-MTP reference ranges. The adult profile uses conventional rounded bounds rather than copying pediatric population values.

## Audit

Run `node tools/check-joint-limits.mjs --report` to regenerate
`docs/joint-audit.json`. It covers every offered technique/height combination,
all five prepared kata, bows, holds, transitions, loop boundaries, and left/right
versions. Sampling is 120 Hz, with exact transition endpoints and ±1 microsecond
boundary samples. Kata mirrors reflect solved landmarks because the app's
kihon-only pose mirror does not preserve kata preparation metadata.

Each sequence records original violations, the time/side/kata step of the worst
case, final violations, and maximum wrist/ankle displacement introduced by the
constraints. Both the shared skeleton and the actual human fitting pipeline are
remeasured after projection. Tests also check finite angles, source immutability,
segment lengths, and orthogonal hand frames. This is sampled validation, not a
continuous-time proof. Human skin/rig checks remain in `check-character.mjs`.

Large corrections are authoring findings, not tiny numerical repairs. Some
remaining side/back high kicks still lose reach under this profile and need
coordinated retargeting rather than larger arbitrary limits.
Ankle orientation can change in deep stances; planted-sole contact and balance
are not solved by this ROM projection.

## Nidan count 7 correction

The earlier audit's 140.7° "hip abduction" was a rotation-vector component, not
an anatomical abduction measurement; that diagnosis and its illustrative
screenshots are superseded by the ordered hip coordinates above.

The Nidan-specific pose has now been rebuilt from the curated video phases
in `references/kata/heian-nidan/`. The previous level-pelvis approximation is
superseded. Yondan keeps its separate existing side-kick choreography.

The shared landmark model supports an optional tilted pelvic frame independent
of spine bend. Hip anchors and hip ROM coordinates use that frame, and both
renderers show it. Missing tilt preserves the existing level-pelvis behavior.
The pose interpolates pelvis tilt through chamber, extension, retraction and
landing. The human's head stays upright as the trunk leans sideways.

At the Nidan strike, the support toes now turn 105° from the travel direction,
rather than the earlier 155°. The support hip sits nearly above its ankle.
The torso keeps about 27° counterlean and adds about 3° forward inclination
in its own facing direction. The pelvis tilts about 49° and kicking toes remain
horizontal. The waist turns 25° toward the attack, while the face retains a
15° sideways offset within the existing neck cap. The kicking hip is approximately
-13.2° flexion (extension), 44.3° abduction and -3.2° axial rotation. Knee
flexion is about 17.1° on the kicking side and 19.0° on the support side. The foot targets and orientations
survive ROM enforcement, including on the fitted human rig. These are authored
model values informed by the images, not measured instructor joint angles.

Authored knee planes and kicking-foot orientation are independent; the older
automatic swing-foot alignment is disabled for this pose. The support ankle
stays planted while its toes pivot, and the kick retracts before landing.
Transition endpoints capture solved bend planes to avoid entry/exit snaps;
timing is regenerated for bounded speeds. `tools/check-side-kick.mjs` verifies
both sides, toe direction, torso counterbalance, hip lift, extension, strike
reach, support position, joint ranges and transition continuity.

The later [Nidan 7 pose audit](nidan7-pose-audit.md) supersedes the earlier
39°-lean, lower-kick reconstruction and corrects a mistimed source-C image.
The human renderer now preserves neck attachment and head shape in the
counterlean; its regression check measures real skinned head vertices.
