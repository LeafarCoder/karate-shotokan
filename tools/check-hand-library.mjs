import assert from 'node:assert/strict';
import * as THREE from 'three';
import { evalSeq, seqDuration } from '../public/js/core/animation.js';
import { handForm } from '../public/js/core/hand-gestures.js';
import { JOINT_LIMITS } from '../public/js/core/joint-limits.js';
import { applyOpeningBow, openingBowAngle } from '../public/js/core/kata-opening.js';
import { solve } from '../public/js/core/kinematics.js';
import { mirror, palmFrame } from '../public/js/core/poses.js';
import { getSeq } from '../public/js/core/techniques.js';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
import { TECHS } from '../public/js/data/techniques.js';
import { createMpfbHands } from '../public/js/scene/mpfb-hands.js';
import { loadTestModel } from './load-test-model.mjs';

const fps = 60;
const { Vector3, Quaternion, MathUtils } = THREE;
const fingers = ['index', 'middle', 'ring', 'pinky'];
const sides = ['L', 'R'];
const names = ['sensei', 'karate-prototype', 'mpfb-human', 'kento'];

// Replay the real digit solver without updating clothes and lighting. The
// arm solver can turn the palm as a unit, which preserves all these angles.
// check-thumb-motion separately exercises the skinned mesh and collisions.
async function buildAudit(name) {
  const [gltf, metadata] = await loadTestModel(name);
  gltf.scene.updateMatrixWorld(true);
  const rest = new Map();
  gltf.scene.traverse((bone) => {
    if (!bone.isBone || !/^(hand|thumb|index|middle|ring|pinky)_/.test(bone.name)) return;
    const position = bone.getWorldPosition(new Vector3());
    const direction = new Vector3(...metadata.bones[bone.name].tail).sub(position);
    const worldQuaternion = bone.getWorldQuaternion(new Quaternion());
    rest.set(bone.name, {
      position,
      direction,
      worldQuaternion,
      length: direction.length(),
      local: direction.clone().applyQuaternion(worldQuaternion.clone().invert()),
    });
  });
  const links = new Map();
  function record(id, start, delta, rotation) {
    const length = rest.get(id).length;
    assert.ok(Math.abs(delta.length() - length) < 1e-7, id + ' changed length');
    links.set(id, {
      start: start.clone(),
      end: start.clone().add(delta),
      dir: delta.normalize(),
      rotation,
    });
  }
  const poseHand = createMpfbHands({
    THREE,
    rest,
    isSensei: metadata.appearance === 'sensei',
    isKento: metadata.rig === 'kento-mixamo',
    aim(id, start, end) {
      record(id, start, end.clone().sub(start));
    },
    place(id, start, rotation) {
      if (id.startsWith('thumb_'))
        record(id, start, rest.get(id).local.clone().applyQuaternion(rotation), rotation);
    },
  });
  const axes = new Map();
  return (key, hand, dt) => {
    const side = key.toLowerCase();
    const label = name + ' ' + key + ' ';
    const forward = new Vector3(...hand.f),
      lateral = new Vector3(...hand.t);
    const normal = forward.clone().cross(lateral).normalize();
    const palmar = normal.clone().multiplyScalar(key === 'L' ? 1 : -1);
    links.clear();
    poseHand(side, hand, dt);
    const chain = (digit) => [1, 2, 3].map((i) => links.get(digit + '_0' + i + '_' + side));
    function checkAngle(angle, range, joint) {
      const degrees = MathUtils.radToDeg(angle);
      assert.ok(
        degrees >= range[0] - 1e-4 && degrees <= range[1] + 1e-4,
        label + joint + ' ' + degrees,
      );
    }
    function checkHinge(a, b, axis, limits, joint) {
      assert.ok(a.end.distanceTo(b.start) < 1e-7, label + joint + ' dislocated');
      assert.ok(Math.abs(axis.dot(b.dir)) < 1e-6, label + joint + ' sideways bend');
      checkAngle(Math.atan2(axis.dot(a.dir.clone().cross(b.dir)), a.dir.dot(b.dir)), limits, joint);
    }
    for (const digit of fingers) {
      const [a, b, c] = chain(digit);
      const axis = a.dir.clone().cross(palmar).normalize();
      const limits = JOINT_LIMITS.finger;
      const mcp = Math.atan2(a.dir.dot(palmar), Math.hypot(a.dir.dot(lateral), a.dir.dot(forward)));
      checkAngle(mcp, limits.mcp, digit + ' MCP');
      checkAngle(
        Math.atan2(a.dir.dot(lateral), a.dir.dot(forward)),
        limits.spread.map((bound) => bound * Math.cos(mcp)),
        digit + ' spread',
      );
      checkHinge(a, b, axis, limits.pip, digit + ' PIP');
      checkHinge(b, c, axis, limits.dip, digit + ' DIP');
    }
    const [base, proximal, distal] = chain('thumb');
    const axis = base.dir.clone().cross(proximal.dir).normalize();
    assert.ok(axis.dot(normal) < 0, label + 'thumb bent backwards');
    checkHinge(base, proximal, axis, JOINT_LIMITS.thumb.mcp, 'thumb MCP');
    checkHinge(proximal, distal, axis, JOINT_LIMITS.thumb.ip, 'thumb IP');
    // A plausible tip position can mask a rolling nail. The transverse
    // axis must stay fixed in each link's local frame as the thumb closes.
    for (const [index, link] of [base, proximal, distal].entries()) {
      const local = axis.clone().applyQuaternion(link.rotation.clone().invert());
      const id = side + index;
      if (!axes.has(id)) axes.set(id, local);
      assert.ok(local.distanceTo(axes.get(id)) < 1e-6, label + 'thumb roll at link ' + index);
    }
  };
}

const audits = await Promise.all(names.map(buildAudit));
const sequences = TECHS.flatMap(({ id, cat, levels }) =>
  (levels.length ? levels : ['chudan']).map((level) => ({
    id: id + ' ' + level,
    frames: getSeq(id, cat, level),
  })),
);
for (const { id, model } of KATA_CATALOG)
  sequences.push({ id, frames: model.frames, opening: model.opening });
let samples = 0,
  transitions = 0;
for (const { id, frames, opening } of sequences)
  for (const flipped of [false, true]) {
    // Kihon mirrors its keys before interpolation. Reflect kata only after
    // evaluating its authored paths, which include world-space pivots.
    const keys =
      flipped && !opening ? frames.map((frame) => ({ ...frame, p: mirror(frame.p) })) : frames;
    const duration = seqDuration(keys);
    let previous;
    for (let n = 0; n < Math.ceil(duration * fps); n++) {
      const t = n / fps;
      const sample = evalSeq(keys, t);
      const pose = flipped && opening ? mirror(sample.pose) : sample.pose;
      const joints = applyOpeningBow(solve(pose), opening ? openingBowAngle(opening, t) : 0);
      const state = JSON.stringify(
        sides.map((key) => [joints['h' + key].open, joints['h' + key].gesture]),
      );
      if (previous && previous !== state) transitions++;
      previous = state;
      for (const key of sides) {
        const hand = palmFrame(joints['h' + key], key);
        if (hand.gesture) assert.ok(handForm(hand.gesture), id + ' unknown gesture');
        for (const audit of audits) {
          try {
            audit(key, hand, n ? 1 / fps : 1);
          } catch (error) {
            error.message += ' in ' + id + (flipped ? ' mirrored' : '') + ' at ' + t + ' s';
            throw error;
          }
          samples++;
        }
      }
    }
  }
console.log(
  `Hand library passed for ${sequences.length} sequences in both orientations, ` +
    `${transitions} form changes and ${samples} hand samples across ${names.length} models at ${fps} Hz.`,
);
