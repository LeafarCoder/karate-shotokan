# Heian Nidan 7: pose/reference audit and head fix

[Open the illustrated comparison](../references/nidan7-review/index.html). It includes three fixed camera angles before/after, four independent video references, measurements of the app pose, and a seven-part review of torso, hips, legs, feet, striking arm, hikite and face. [Head close-ups](../references/head-review/index.html) separately isolate the human renderer defect at the original pose.

## What the comparison showed

The previous pose was not fully correct. It used a large counterlean with a relatively low kick, its striking wrist was below the shoulder centre, and the neck rotation limit left the face turned 20° away from the kata direction. The supporting-foot pivot and horizontal kicking-toe direction were already correct in 3D. A foreshortened foot silhouette alone cannot establish whether the toes point vertically.

The revised Nidan-specific reconstruction uses the moderate-height source D example as its principal height/posture target. Source A is a visibly higher kick, so matching both performers exactly would be inappropriate. Sources B and C provide additional rear/oblique evidence; their projections do not reveal every limb equally well.

| Part          | Previous app                                            | Revised app and interpretation                                                                                                                                                                                                                   |
| ------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Torso         | About 39° counterlean                                   | About 28°, closer to the lower-kick D posture. Lean remains sideways away from the kick rather than bending forward.                                                                                                                             |
| Hips          | 100° heading from attack, no relative waist turn        | Pelvis 105°, waist turned 25° toward the attack. The kicking hip remains lifted. The leg uses extension, abduction and axial rotation together; the pelvic inclination itself is an authored approximation, not a measured angle through the gi. |
| Legs          | Kick 7 cm above pelvis; knees about 19–20° bent         | Kick 18.5 cm above pelvis; kicking knee about 17°, support knee about 17°. This retains soft extension and the immediate recoil rather than locking either knee.                                                                                 |
| Feet          | Correct support pivot and horizontal kicking-toe axis   | Preserved. The support sole is flat and its ankle remains planted. The foot blade/heel is presented toward the kick. Toe direction is checked in 3D.                                                                                             |
| Striking arm  | Wrist about 4 cm below shoulder centre                  | Wrist about 18 cm above shoulder centre, near chin level on the rendered model. The elbow keeps about 19° flexion after retargeting/clearance. The higher endpoint is not proof of a correct backfist trajectory by itself.                      |
| Hikite        | Improved in the preceding stance correction             | Kept beside the lower ribs, with the elbow drawn behind the torso. Rear and front-oblique images help check what the shirt/gi hides.                                                                                                             |
| Face and neck | Face yaw stopped 20° away; human skin visibly stretched | The waist shares the gaze turn so the face looks along the kata direction within the existing neck cap. The human neck/head mapping is corrected as described below.                                                                             |

These are app measurements, not clinical or motion-capture measurements of the performers. The sources cannot precisely establish hidden hip rotation, whole-body centre of mass or impact force. The revised pose is closer to the selected example and stays within the configured constraints; exact pelvic orientation remains unverified through the clothing and camera projection.

## Reference timing correction

Source C (`DOqnxsHSvVY`) had been incorrectly labelled: frame 368 at 12.279 s still shows a chambered knee. Native-rate inspection places peak extension at frame 374, 12.479 s, with recoil at frame 379, 12.646 s. The old preparation/chamber/extension-approach images are retained with corrected phase labels. The new frames come from the cached native-rate 360 × 640 stream, while some older references used a higher-resolution stream; this difference is explicit in their metadata.

The current extension references are:

- [A — Nakamachi Miki, 10.600 s](https://www.youtube.com/watch?v=Hm0r5imC7gI&t=10s): high-kick rear/oblique view.
- [B — Yushin Geiko, 13.313 s](https://www.youtube.com/watch?v=wLpKAf5GC_s&t=13s): rear/oblique support and hip view.
- [C — 12.479 s](https://www.youtube.com/watch?v=DOqnxsHSvVY&t=12s): corrected native-frame peak; the kicking foot is near the image edge.
- [D — 5.500 s](https://www.youtube.com/watch?v=31dROHuZP8Q&t=5s): lower-kick front/oblique example; the foot reaches the source edge.

The [JKA technical manual](https://www.jka.or.jp/wp/wp-content/uploads/2017/04/tech_manual_instructor.pdf), side-snap-kick section, supports a tucked chamber, springing extension, return to chamber, grounded supporting heel and gaze toward the kick. Its cautions against excessive backward lean inform the torso correction. These basic principles do not specify the exact angles of this combined kata action. Other schools also differ in height, hand target and timing; they are not silently averaged.

## Why the neck/head deformed

The renderer extrapolated the torso's leaning offsets above the shoulders while applying an upright rotation to the neck and head. Their translations therefore followed a different frame from their rotations. Skin weighted between those bones was sheared, producing the long narrow neck, misshapen head and exposed geometry in the screenshots.

The neck root now stays at its original anatomical offset above the **solved shoulder line**, rotated with the upper torso. The head remains connected to the neck at its original local attachment offset. Neck and head share one rigid orientation change, preserving the face/scalp shape while allowing their rotation relative to the leaning torso. This accommodates the torso retargeter's height mapping without extrapolating it through the cervical segment.

The added regression check uses the real GLB, skeleton, bind matrices and skin weights. It checks all five kata and standalone kihon, both mirrored sides, held poses and intermediate samples. It verifies shoulder-to-neck attachment clearance, fixed neck-to-head length, and 753 sampled face/scalp vertices in head-local space. The original implementation failed the attachment check; the corrected renderer preserves head shape within numerical precision. Existing neutral bind-curvature and general character tests remain active.
