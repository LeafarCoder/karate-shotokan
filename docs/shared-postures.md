# Shared front stance and hikite

The earlier stance correction reached the five Heian kata, but standalone techniques still had their own older front-stance definitions. Hikite already used a shared hand target; differences in stance and elbow resolution meant its final appearance could still differ between playback paths.

`data/posture.js` now owns the front-stance and hikite dimensions. `core/front-stance.js` supplies both kata and standalone techniques with the same foot placement, pelvis height, hip/chest rotation split and knee hinge axes. The pelvis follows the turning rear hip so its ankle remains reachable.

- Pelvis height: 0.745 m, with 0.14 rad anterior pelvic inclination and an upright torso.
- Ankle spacing: 1.02 m longitudinally and 0.26 m laterally; rear foot turns out 30°.
- A 45° hanmi turn divides into 25° at the hips and 20° at the chest. Shomen uses the same lower stance and foot spacing.
- Hikite target: 0.22 m above the pelvis, 0.225 m from its centre and 0.025 m forward in the torso frame. The elbow guide draws backward and stays close to the flank.
- Gedan-barai retains the shared knee-line hand target. Punches retain their appropriate target height and arm extension.

Standalone front-stance keyframes resolve their arm targets with the same clearance and anatomical-limit policy as kata, before animation. Mirroring retains the kata arm targets rather than solving a different elbow plane. Explicit Gyaku-zuki forearm roll also follows the elbow when human-mesh clearance adjusts the arm, preventing a palm jump on the low-punch return.

The shared rules cover the front stances in techniques and all five Heian, including Gyaku-zuki, Oi-zuki, Gedan-barai and Age-uke. Kizami-zuki's free guard, back/horse stances and kick chambers keep their distinct geometry.

`tools/check-posture-consistency.mjs` compares five corresponding technique/kata postures in both renderers and both mirror directions. After removing world translation and kata heading, hips, knees, feet, shoulders, elbows and wrists agree within 0.01 mm; fist directions agree within 0.0001 vector distance. It also checks every Gyaku-zuki target height for the longer stance, extended rear knee, close rib-level hikite and rearward elbow. Motion, body-clearance and ROM checks remain active.

[Before/after gallery](../references/posture-review/index.html) includes Gyaku-zuki's guard and punch, the other corrected techniques, and matching kata examples. The earlier [stance gallery](../references/stance-review/index.html) remains a record of the preceding kata-only stance change.
