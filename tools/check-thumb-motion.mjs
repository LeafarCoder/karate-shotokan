import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadTestModel } from './load-test-model.mjs';
import { collisionTest } from './mesh-intersections.mjs';
import { createMpfbCharacter } from '../public/js/scene/character-mpfb.js';
import { constrainJoints } from '../public/js/core/joint-limits.js';
import { solve } from '../public/js/core/kinematics.js';
import { HAND_FORMS } from '../public/js/core/hand-gestures.js';
import { getSeq } from '../public/js/core/techniques.js';

const V = THREE.Vector3;
// Detect intersections on the rendered skin, including the web at the base
// of the thumb. Merge duplicate UV seam vertices before testing adjacency.
function handSurface(skin, side) {
  const { position, skinIndex, skinWeight } = skin.geometry.attributes;
  const digits = new Map();
  const vertices = new Map(),
    seams = new Map(),
    thumb = new Set(),
    tip = new Set();
  for (let i = 0; i < position.count; i++) {
    let k = i * 4;
    for (let j = k + 1; j < i * 4 + 4; j++) if (skinWeight.array[j] > skinWeight.array[k]) k = j;
    const name = skin.skeleton.bones[skinIndex.array[k]].name;
    if (!name.endsWith('_' + side) || !/^(hand|thumb|index|middle|ring|pinky)_/.test(name))
      continue;
    const key = new V()
      .fromBufferAttribute(position, i)
      .toArray()
      .map((x) => Math.round(x * 1e5))
      .join(',');
    if (!seams.has(key)) seams.set(key, new V());
    const point = seams.get(key);
    vertices.set(i, point);
    if (name.startsWith('thumb_')) thumb.add(point);
    else if (!name.startsWith('hand_')) digits.set(point, name.split('_')[0]);
    if (name.startsWith('thumb_03_')) tip.add(point);
  }
  const fingers = { index: [], middle: [], ring: [], pinky: [] };
  const pad = [],
    palm = [];
  const indices = skin.geometry.index;
  for (let i = 0; i < indices.count; i += 3) {
    const tri = [0, 1, 2].map((n) => vertices.get(indices.getX(i + n)));
    if (!tri.every(Boolean)) continue;
    (tri.some((v) => thumb.has(v)) ? pad : palm).push(tri);
    // Exclude the connecting webs when comparing adjacent fingers.
    const digit = digits.get(tri[0]);
    if (digit && tri.every((v) => digits.get(v) === digit)) fingers[digit].push(tri);
  }
  assert.ok(pad.length && palm.length);
  const distal = pad.filter((tri) => tri.some((v) => tip.has(v)));
  assert.ok(distal.length);
  return (label, checkBase, open) => {
    for (const [i, v] of vertices) skin.boneTransform(i, v);
    const names = Object.keys(fingers);
    for (let i = 1; i < names.length; i++) {
      const left = fingers[names[i - 1]],
        right = fingers[names[i]];
      assert.ok(
        left.length && right.length && !collisionTest(left)(right),
        label + ' ' + names[i - 1] + ' / ' + names[i] + ' crossing',
      );
    }
    const hits = collisionTest(pad, checkBase);
    // Kento has intersecting faces around the first two thumb bones
    // even at rest. Check its distal segment against the whole thumb.
    const folded = checkBase ? hits.crossed : hits(distal, null, true);
    assert.ok(!folded, label + ' thumb folds through itself');
    assert.ok(!hits(palm, null, true), label + ' thumb crosses palm or fingers');
    if (open) {
      // The tip must visibly tuck in. A correct bend alone can still
      // leave a centimetre of daylight between the thumb and index.
      const face = new THREE.Triangle();
      const nearest = new V();
      let gap = Infinity;
      for (const [a, b, c] of palm) {
        face.set(a, b, c);
        for (const v of tip)
          gap = Math.min(gap, face.closestPointToPoint(v, nearest).distanceTo(v));
      }
      maxGap = Math.max(maxGap, gap);
      assert.ok(gap < 0.0015, label + ' thumb pad too far from palm or index');
    }
  };
}

let samples = 0,
  maxGap = 0;
for (const name of ['sensei', 'karate-prototype', 'mpfb-human', 'kento']) {
  const [gltf, metadata] = await loadTestModel(name);
  const model = createMpfbCharacter({
    THREE,
    root: gltf.scene,
    metadata,
    scene: new THREE.Scene(),
  });
  const skin = model.group.getObjectByName(name === 'kento' ? 'Object_231' : 'MPFB_Human');
  const hands = ['l', 'r'].map((side) => {
    const bone = (part) => model.bones.get(part + '_' + side);
    const point = (part) => bone(part).getWorldPosition(new V());
    const tip = bone('thumb_03').worldToLocal(new V(...metadata.bones['thumb_03_' + side].tail));
    const surface = handSurface(skin, side);
    return (step) => {
      const label = name + ' ' + side + ' ' + pose.hL.gesture + ' ' + step;
      // Signed curvature in the palm plane catches a reverse bend even
      // when the thumb tip itself ends up in the expected position.
      const forward = point('middle_01').sub(point('hand'));
      const lateral = point('index_01').sub(point('pinky_01'));
      const normal = forward.cross(lateral).normalize();
      const p = [
        point('thumb_01'),
        point('thumb_02'),
        point('thumb_03'),
        bone('thumb_03').localToWorld(tip.clone()),
      ];
      const links = p.slice(1).map((v, i) => v.clone().sub(p[i]).normalize());
      for (let i = 1; i < links.length; i++)
        assert.ok(
          links[i - 1].clone().cross(links[i]).dot(normal) < 0,
          label + ' reverse thumb bend',
        );
      surface(label, name !== 'kento', step === 40);
      samples++;
    };
  });
  const pose = constrainJoints(solve(getSeq('shuto_uke', 'uke', 'chudan')[0].p));
  // The spear hand closes its middle fingertip slightly. Sample the
  // whole path because adjacent fingers can cross between valid keys.
  for (const gesture of ['shuto', 'nukite']) {
    // Include the first part of the release, when the thumb is closest
    // to the folded fingers, at finer intervals than the rest of the sweep.
    for (let i = 0; i <= 40; i += i < 2 ? 0.25 : 1) {
      pose.hL.open = pose.hR.open = false;
      pose.hL.gesture = pose.hR.gesture = undefined;
      model.draw(pose, 1);
      pose.hL.open = pose.hR.open = true;
      pose.hL.gesture = pose.hR.gesture = gesture;
      model.draw(pose, i / (40 * 18));
      skin.skeleton.update();
      for (const check of hands) check(i);
    }
  }
  for (const key of Object.keys(HAND_FORMS)) {
    pose.hL.gesture = pose.hR.gesture = key;
    model.draw(pose, 1);
    skin.skeleton.update();
    for (const check of hands) check(key);
  }
}
console.log(
  'Thumb motion passed for ' +
    samples +
    ' hand poses across four models. Largest pad gap ' +
    (maxGap * 1000).toFixed(2) +
    ' mm.',
);
