import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { KATA_CATALOG } from '../public/js/data/kata-catalog.js';
import {
  movementReferences,
  galleryReferences,
  referenceAtProgress,
  referencePhase,
} from '../public/js/kata-references.js';
const root = new URL('../', import.meta.url);
const boxes = JSON.parse(readFileSync(new URL('references/karateka-boxes.json', root))).images;
function decodedHash(file) {
  const pixels = execFileSync('djpeg', ['-rgb', fileURLToPath(file)], {
    maxBuffer: 8 * 1024 * 1024,
  });
  return createHash('sha256').update(pixels).digest('hex');
}
let sourceBytes = 0,
  publishedBytes = 0;
let images = 0,
  movements = 0;
let expectedImages = 0;
for (const kata of KATA_CATALOG) {
  const research = JSON.parse(
    readFileSync(new URL(`references/kata/${kata.id}/manifest.json`, root)),
  );
  expectedImages += research.shots.length;
  const data = JSON.parse(readFileSync(new URL(`public/references/${kata.id}/index.json`, root)));
  assert.equal(data.frames.length, research.shots.length, 'all curated snapshots are packaged');
  assert.ok(data.sources.KD, 'new Colorado Karate Club source is selectable');
  assert.equal(data.sources.KD.id, research.sources.KD.id);
  assert.equal(
    data.count,
    kata.info.length - 2,
    'source numbering matches the actual kata movements',
  );
  for (let movement = 1; movement <= data.count; movement++) {
    assert.ok(
      data.frames.some(
        (frame) =>
          frame.source === 'KD' && frame.movement === movement && frame.phase === 'reference',
      ),
      'Colorado source covers every application count',
    );
    const gallery = galleryReferences(data, movement);
    assert.ok(gallery.length > 0);
    const videos = gallery.map((frame) => data.sources[frame.source].id);
    assert.equal(
      new Set(videos).size,
      gallery.length,
      'only one gallery image per YouTube video and movement',
    );
    for (const source of Object.keys(data.sources)) {
      const selected = galleryReferences(data, movement, source);
      assert.ok(selected.length <= 1, 'source filtering also stays deduplicated');
      const main = data.frames.find(
        (frame) =>
          frame.movement === movement &&
          frame.source === source &&
          frame.phase === 'reference' &&
          !frame.automatic,
      );
      if (main)
        assert.equal(
          selected[0],
          main,
          'prefer the curated main reference over preparation/transition frames',
        );
    }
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
    const original = new URL(`references/kata/${kata.id}/previews/${frame.image}`, root);
    const originalBytes = readFileSync(original);
    const encodedBytes = readFileSync(file).length;
    assert.ok(encodedBytes <= originalBytes.length, frame.image + ' grew');
    sourceBytes += originalBytes.length;
    publishedBytes += encodedBytes;
    assert.equal(decodedHash(file), decodedHash(original), frame.image + ' changed pixels');
    assert.equal(
      createHash('sha256').update(originalBytes).digest('hex'),
      recorded.sha256,
      'source matches the reviewed preview',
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
assert.equal(images, expectedImages);
assert.ok(images >= 805 + 117, 'retain the original selection and add a reference for every count');
assert.equal(
  referenceAtProgress([], 1),
  null,
  'missing video coverage stays empty instead of mixing sources',
);
console.log(
  `Kata references passed: ${images} pixel-identical images (${sourceBytes} → ${publishedBytes} bytes), ${movements} movements, centred padded crops and source-consistent playback.`,
);
