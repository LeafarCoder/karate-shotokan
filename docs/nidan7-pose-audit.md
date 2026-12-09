# Heian Nidan 7: pose/reference audit and head fix

[Open the illustrated comparison](../references/nidan7-review/index.html). It includes three fixed camera angles before/after, four independent video references, measurements of the app pose, and a seven-part review of torso, hips, legs, feet, striking arm, hikite and face. [Head close-ups](../references/head-review/index.html) separately isolate the human renderer defect at the original pose.

## Latest balance correction

The preceding reconstruction still turned the supporting toes too far back and placed the support hip behind its ankle. Its face was forced exactly onto the attack line, and the torso had a slight backward component in its own facing direction. The latest comparison uses that reconstruction as “before” and follows the user's more specific balance and orientation corrections.

| Part             | Previous app                                                                  | Current app                                                                                                                 |
| ---------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Supporting foot  | 155° from the attack direction                                                | 105°, just beyond perpendicular; heel and sole remain grounded                                                              |
| Supporting leg   | Hip 18.3 cm behind the ankle and 12.6 cm sideways from it                     | Hip 0.7 cm toward the attack and 2.6 cm sideways from the ankle; nearly vertical support line                               |
| Torso            | About 28° sideways counterlean; about 5° backward in its own facing direction | About 27° counterlean with about 3° forward inclination in its own facing direction                                         |
| Face             | Exactly along the attack                                                      | Intentional 15° sideways offset, with the waist sharing the neck turn                                                       |
| Kicking leg      | About 17° knee flexion; ankle 18.5 cm above the pelvis                        | Same relative reach, height and knee extension; the target moves with the repositioned hip                                  |
| Hips             | 105° heading and lifted kicking hip                                           | Preserved; combined hip extension, abduction and axial rotation remain within the configured ranges                         |
| Elbows and fists | Upper-level uraken and rib-level hikite                                       | Preserved; the striking thumb frame is adjusted to keep forearm rotation within its configured range after the torso change |

These are authored model angles and measurements, not measurements extracted from the performers. The moderate-height D example remains the main height reference, with A/B/C supplying complementary views. Different people and camera projections do not uniquely establish exact hidden joint angles or whole-body centre of mass.

Regression checks cover both models and mirrored sides, the foot pivot range, near-vertical support line, small forward torso component, sideways face offset, horizontal kicking-toe direction and unchanged strike reach. They also check planted support ankles, transition continuity, body clearance and anatomical limits. The separately authored Yondan side kicks retain their existing settings.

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
