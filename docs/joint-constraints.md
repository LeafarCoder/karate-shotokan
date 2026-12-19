# Joint constraints

This is a deterministic animation profile for the app's landmark skeleton, not
a clinical assessment of a person or a physiological simulation. Normal ROM
varies with age, measurement method, training, and the position of other joints.
Published normal ranges are reference values, not universal injury thresholds.

## Runtime policy

Both renderers receive the same ROM projection in `scene/character.js`.
The human renderer additionally intersects its clothed-torso clearance with ROM
using `fitConstrainedMpfbArms`; mesh clearance cannot silently undo joint limits.
Segment lengths remain fixed. When the hip and knee flexion are in range,
a limited swivel tries to keep the ankle planted. The solver projects other
out-of-range angles directly to avoid sudden changes of elbow or knee direction.
It works on copies of the solved landmarks.

Shutō-uke interpolates the upper arm, elbow hinge and forearm roll together.
Crossed guards use separate arcs or stagger the hands to clear the opposite
sleeve. For the roundhouse, side and back kicks and Godan's crescent kick,
the free leg follows hip, knee and ankle angles in the moving pelvis frame.
The support leg still aims for its ground target. In a turning step both legs
can pivot around the support ankle, or around the pelvis during a jump.

The original motion solver remains available for authoring diagnostics. Calling
`solve()` alone does **not** produce the final constrained rendered pose.
Strike markers use the constrained finish pose.

## Profile, in degrees from anatomical neutral

| Joint/region       | Model                                               | Bounds                                                                                                                                                                                                               |
| ------------------ | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shoulder complex   | 3 rotational DOF                                    | Forward elevation 180; backward 50; outward elevation 180; cross-body component 50; external rotation 90; internal 80                                                                                                |
| Elbow              | 1 hinge DOF                                         | Flexion 0–150; no hyperextension or independent side bend                                                                                                                                                            |
| Radioulnar/forearm | 1 axial DOF, separate from elbow                    | Supination 85; pronation 80                                                                                                                                                                                          |
| Wrist              | 2 DOF                                               | Extension 70, flexion 80, radial deviation 20, ulnar deviation 30. Defaults to neutral.                                                                                                                              |
| Hip                | 3 rotational DOF                                    | Flexion 120; extension 30; abduction 45; adduction 30; internal/external rotation 45 each                                                                                                                            |
| Knee               | Modified hinge: flexion plus limited axial rotation | Flexion 0–150; no independent valgus/varus or hyperextension. Tibial external/internal rotation limits interpolate from 23/10 at ≤5° flexion to 45/25 at ≥30° flexion                                                |
| Ankle/foot complex | 2 DOF                                               | Dorsiflexion 20 airborne, blending to 40 when planted; plantarflexion 50; inversion 35; eversion 20. Foot heading relative to the knee is assigned to the limited tibial-rotation DOF, not an unrestricted ankle yaw |
| Toe group          | 1 hinge DOF                                         | Extension/lift 70; plantar flexion 45                                                                                                                                                                                |
| Trunk aggregate    | 3 rotational DOF                                    | Flexion 90; extension 30; lateral lean 30 each side; chest-to-pelvis twist 30 each side                                                                                                                              |
| Neck               | 1 exposed DOF                                       | Yaw 80 each way relative to the chest. The neck carries 40% of the turn and the skull base carries the rest.                                                                                                         |
| Finger MCP         | 2 DOF                                               | Flexion 0–90. Spread is limited to ±20° times the cosine of MCP flexion.                                                                                                                                             |
| Finger PIP/DIP     | 1 hinge DOF each                                    | Flexion 0–110 / 0–80. All links share a finger curl plane; spread is applied at MCP only                                                                                                                             |
| Thumb              | 3 base rotations and 2 hinges                       | Spread, opposition and roll at the base. MCP flexion 0–75 and IP flexion 0–80 share a hinge plane.                                                                                                                   |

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
segment lengths, orthogonal hand frames and the direction of knee flexion
relative to the sole. The report gives the largest change between successive
samples in wrist, elbow, knee or ankle position and in hand, foot or hinge
directions. The continuity check includes kihon loops and excludes the manual
restart after a kata ends. The standalone kick tests also check support ankle
position and high kick reach.

The open hand follows the [Japan Karate Association instructor manual, printed page 18](https://www.jka.or.jp/wp/wp-content/uploads/2017/04/tech_manual_instructor.pdf#page=21).
The four fingers stay together. The thumb bends inward at the last joint,
with the pad at the outer edge of the palm just below the index finger.
See the [palm view](https://www.skkifwatford.co.uk/Techniques%20%28500%29/Tate-shuto%20hand.JPG)
and [nukite photograph](https://www.skkifwatford.co.uk/Techniques%20%28500%29/Nukite%20hand.JPG).
For rendering, we allow less than 1.5 mm of clearance at the thumb pad to
avoid intersection. Sensei, Kento and the two other MPFB meshes have separate fits for the
same hinge model because their webbing, proportions and skin weights differ.

### Hand model

The joint layout follows the [MyoHand model](https://github.com/MyoHub/myo_sim/blob/main/myo_sim/models/arm/README_hand.md)
and [hand and wrist modelling in OpenSim](https://doi.org/10.1080/10255842.2018.1490952).
We use their distinction between flexion at the finger hinges and spread
at the knuckles. The cosine taper is a rig approximation of [reduced finger
spread in flexion](https://fadavispt.mhmedical.com/Content.aspx?bookId=1964&sectionId=147190874).
These curves and joint limits are animation choices. We do not simulate tendons or forces.

The [thumb IP joint is a hinge](https://nervesurgery.wustl.edu/evaluation-and-management/by-region/hand-2/).
[In-vivo measurements](https://pubmed.ncbi.nlm.nih.gov/20193859/) show some rotation
coupled to flexion. We omit this small component. Both thumb bends use the same
transverse axis and the nail stays aligned with it. Fixed bind rotations account
for the different bone frames in the meshes. The three base channels rotate the
entire thumb together. The MCP and IP caps reflect the spread in [observed thumb
flexion](https://www.actaorthopaedica.be/assets/877/8116366.pdf).

### Authoring a hand key

Set `LH.gesture` or `RH.gesture` on a pose before solving it. On solved joints the corresponding keys are `hL.gesture` and `hR.gesture`. The human rigs accept a name from [HAND_FORMS](../public/js/core/hand-gestures.js) or an object. The simplified renderer keeps the open or closed silhouette. Select a saved object as the gesture value.

```js
const receivingHand = {
  open: true,
  wrist: { flexion: 8, deviation: -3 },
  index: { mcp: 4, pip: 6, dip: 3, spread: 0 },
  thumb: { spread: 0, opposition: 0, mcp: 0, ip: 0, roll: 0 },
};
```

All channels use degrees. Flexion is toward the palm. Positive wrist deviation points toward the little finger. Positive finger spread points toward the thumb on either hand. Each of `index`, `middle`, `ring` and `pinky` accepts its own angles. Thumb controls are offsets from the fitted tuck. Unspecified joints retain their default motion. Angle limits alone cannot prevent collisions in arbitrary custom grips.

The open forms share a thumb tuck. Nukite flexes the middle finger slightly on the striking hand only. The [Shotokan hand illustrations](https://katastepbystep.com/wp-content/uploads/2025/03/ksbs-beginner-shotokan-kata-v1_1.pdf#page=21) and [hand skeleton](https://healthjade.net/wp-content/uploads/2020/07/Carpal-bones-wrist.jpg) informed the poses. These are animation presets.

The head turn split approximates [measured cervical rotation](https://pubmed.ncbi.nlm.nih.gov/30990826/). The six twist helpers distribute [forearm rotation](https://openstax.org/books/anatomy-and-physiology/pages/9-5-types-of-body-movements) along the mesh. The toes flex as a group around a raised pivot near the [ball of the foot](https://pmc.ncbi.nlm.nih.gov/articles/PMC7944704/).

Run `node tools/check-hand-library.mjs` to replay the technique and kata
library at 60 Hz with both sides and all four bind skeletons. It checks
link lengths, the bend plane, local thumb axes and joint limits. Skin
checks are separate. At deep curls, the surfaces at the finger creases
and the fingertip pads inside the fist can still overlap.

Run `node tools/check-open-hands.mjs` to compare each open hand with its
wrist-relative shutō-uke pose across the technique catalogue, mirrored
kihon and the five Heian kata, including the opening bows.

Run `node tools/check-thumb-motion.mjs` to sample 47 positions from fist
to both shutō and nukite on each side of all four models. It checks the direction of
both thumb bends, tests the deformed thumb against the palm and fingers, and checks adjacent finger surfaces at all 47 samples and each named form.
It also checks the thumb for self-intersection. Kento has intersecting faces
around the first two thumb bones in the original mesh, so its internal check
covers only the distal segment against the rest of the thumb.

Run `npm run test:sensei-cloth` for triangle intersections on the deformed
Sensei model. It checks every key and transition midpoint, both sides of
selected blocks, punches, elbow strikes and high kicks at 60 Hz, the Sandan
wrist escape, the crossed wrists in Godan counts 9 and 10, and every
shutō-uke and elevated kick in the five kata.
Coverage includes the trouser panels, jacket against trousers, forearms
against the upper jacket, cuffs against visible arms and hands, and belt
clearance. The wraps and knot attach to the jacket by design.

These checks sample motion. They cannot rule out every collision between
samples. The ankle height check uses a landmark above the floor. The solver
does not model sole pressure, balance or friction.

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
