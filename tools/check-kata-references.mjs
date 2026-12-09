import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
import {
  movementReferences,
  referenceAtProgress,
  referencePhase,
} from '../public/js/kata-references.js';
const root = new URL('../', import.meta.url);
const boxes = JSON.parse(readFileSync(new URL('references/karateka-boxes.json', root))).images;
let images = 0,
  movements = 0;
for (const kata of KATA_CATALOG) {
  const data = JSON.parse(readFileSync(new URL(`public/references/${kata.id}/index.json`, root)));
  assert.equal(
    data.count,
    kata.info.length - 2,
    'source numbering matches the actual kata movements',
  );
  for (let movement = 1; movement <= data.count; movement++) {
    assert.ok(
      data.frames.some((frame) => frame.movement === movement),
      'every counted movement has references',
    );
    movements++;
  }
  for (const frame of data.frames) {
    const file = new URL(`public/references/${kata.id}/${frame.image}`, root);
    assert.ok(existsSync(file));
    const recorded = boxes[`${kata.id}/previews/${frame.image}`];
    assert.equal(
      createHash('sha256').update(readFileSync(file)).digest('hex'),
      recorded.sha256,
      'published pixels match the source, without fabricated image content',
    );
    const [x, y, w, h] = frame.box,
      [cx, cy, cw, ch] = frame.crop;
    assert.ok([...frame.box, ...frame.crop].every(Number.isFinite));
    assert.ok(w > 0 && h > 0 && cw > w && ch > h, 'whole subject box has breathing room');
    assert.ok(Math.abs(x + w / 2 - (cx + cw / 2)) < 0.02, 'subject is horizontally centred');
    assert.ok(Math.abs(y + h / 2 - (cy + ch / 2)) < 0.02, 'subject is vertically centred');
    assert.ok(data.sources[frame.source]?.url.startsWith('https://www.youtube.com/'));
    assert.ok(referencePhase(frame.phase));
    images++;
  }
  for (const source of Object.keys(data.sources)) {
    for (let movement = 1; movement <= data.count; movement++) {
      const sequence = movementReferences(data, movement, source);
      for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
        const selected = referenceAtProgress(sequence, progress);
        if (selected) {
          assert.equal(
            selected.source,
            source,
            'floating reference never switches video implicitly',
          );
          assert.equal(selected.movement, movement);
        }
      }
      if (sequence.length) {
        assert.equal(referenceAtProgress(sequence, 0), sequence[0]);
        assert.equal(referenceAtProgress(sequence, 1), sequence.at(-1));
      }
    }
  }
}
assert.equal(movements, 117);
assert.equal(images, 805);
assert.equal(
  referenceAtProgress([], 1),
  null,
  'missing video coverage stays empty instead of mixing sources',
);
console.log(
  `Kata references passed: ${images} unchanged images, ${movements} movements, centred padded crops and source-consistent playback.`,
);
