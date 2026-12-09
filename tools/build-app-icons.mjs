// Build every installed-app icon from the approved Embusen karateka artwork.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
const source = new URL('../assets/branding/embusen-karateka.png', import.meta.url);
const dir = new URL('../public/icons/', import.meta.url);
await mkdir(dir, { recursive: true });
for (const size of [32, 180, 192, 512]) {
  await sharp(source.pathname)
    .resize(size, size, { fit: 'contain' })
    .png({ palette: true, colours: 128, dither: 0 })
    .toFile(new URL(`app-${size}.png`, dir).pathname);
}
// Keep the full stance and motion strokes inside the maskable circular safe zone.
const size = 512,
  inset = 64;
await sharp(source.pathname)
  .resize(size - 2 * inset, size - 2 * inset)
  .extend({ top: inset, bottom: inset, left: inset, right: inset, background: '#efece2' })
  .png({ palette: true, colours: 128, dither: 0 })
  .toFile(new URL('app-maskable-512.png', dir).pathname);
console.log('Built Embusen favicon, Apple touch and maskable app icons.');
