// Code-native artwork, rasterized with supersampling for home-screen icons.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
const dir = new URL('../public/icons/', import.meta.url);
mkdirSync(dir, { recursive: true });
function crc(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value ^= byte;
    for (let i = 0; i < 8; i++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  }
  return (value ^ 0xffffffff) >>> 0;
}
function chunk(name, data) {
  const body = Buffer.concat([Buffer.from(name), data]);
  const size = Buffer.alloc(4),
    sum = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc(body));
  return Buffer.concat([size, body, sum]);
}
function segment(x, y, ax, ay, bx, by, r) {
  const t = Math.max(
    0,
    Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)),
  );
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) < r;
}
function color(x, y) {
  if (Math.hypot(x - 685, y - 370) < 34) return [223, 54, 85];
  const limbs = [
    [480, 400, 510, 540, 27],
    [480, 415, 395, 465, 22],
    [395, 465, 345, 405, 22],
    [480, 415, 590, 395, 22],
    [590, 395, 670, 370, 22],
    [510, 540, 420, 650, 26],
    [420, 650, 335, 705, 23],
    [510, 540, 610, 645, 26],
    [610, 645, 680, 705, 23],
  ];
  if (Math.hypot(x - 493, y - 305) < 56 || limbs.some((a) => segment(x, y, ...a)))
    return [239, 236, 226];
  if (Math.abs(Math.hypot(x - 512, y - 512) - 320) < 3) return [68, 76, 108];
  return [25, 30, 53];
}
for (const size of [180, 192, 512]) {
  const rows = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const rgb = [0, 0, 0];
      for (let sy = 0; sy < 4; sy++)
        for (let sx = 0; sx < 4; sx++) {
          const sample = color(
            ((x + (sx + 0.5) / 4) * 1024) / size,
            ((y + (sy + 0.5) / 4) * 1024) / size,
          );
          sample.forEach((v, i) => (rgb[i] += v / 16));
        }
      rgb.forEach((v, i) => (rows[y * (size * 3 + 1) + 1 + x * 3 + i] = Math.round(v)));
    }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 2;
  writeFileSync(
    new URL(`app-${size}.png`, dir),
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(rows)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}
