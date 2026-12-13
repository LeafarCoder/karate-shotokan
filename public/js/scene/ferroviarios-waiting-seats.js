import { hallPrimitives } from './ferroviarios-primitives.js';
export const FERROVIARIOS_SEATS = Object.freeze({ count: 10, firstX: 2.55, pitch: 0.54, z: 14.48 });
// Curved upholstered shells and their shared support rail, as in the December photos.
export function createFerroviariosWaitingSeats({ THREE, parent, std, ctex }) {
  const row = new THREE.Group();
  row.name = 'ferroviarios-waiting-seats';
  parent.add(row);
  const { box, instances, cube } = hallPrimitives(THREE, row);
  const fabric = ctex(256, 768, (c, w, h) => {
    c.fillStyle = '#8c8b87';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 18000; i++) {
      c.fillStyle = i % 2 ? 'rgba(255,255,255,.09)' : 'rgba(34,35,38,.10)';
      c.fillRect((i * 73.37) % w, (i * 43.13) % h, 1, 2);
    }
    for (const [j, color] of ['#509cbd', '#377eaa', '#304f85'].entries()) {
      c.fillStyle = color;
      c.beginPath();
      const x = w * 0.39 + j * 20;
      for (let y = -20; y < h + 40; y += 44) {
        c.moveTo(x, y);
        c.lineTo(x + 16, y + 22);
        c.lineTo(x + 5, y + 44);
        c.lineTo(x - 3, y + 44);
        c.lineTo(x + 7, y + 22);
        c.lineTo(x - 9, y);
      }
      c.fill();
    }
  });
  const upholstery = std({ map: fabric, roughness: 1, side: THREE.DoubleSide });
  const shell = std({ color: 0xd9d8cd, roughness: 0.78, side: THREE.DoubleSide });
  const steel = std({ color: 0x303532, metalness: 0.3, roughness: 0.72 });
  const profile = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.465, -0.28),
    new THREE.Vector3(0, 0.44, -0.16),
    new THREE.Vector3(0, 0.45, 0.06),
    new THREE.Vector3(0, 0.51, 0.19),
    new THREE.Vector3(0, 0.69, 0.235),
    new THREE.Vector3(0, 1.12, 0.255),
  ]);
  function surface(width, offset = 0) {
    const p = [],
      uv = [],
      idx = [],
      nx = 12,
      ny = 36;
    for (let j = 0; j <= ny; j++) {
      const v = profile.getPoint(j / ny);
      for (let i = 0; i <= nx; i++) {
        const u = i / nx,
          cup = 0.014 * (1 - (u * 2 - 1) ** 2);
        p.push((u - 0.5) * width, v.y - cup + offset, v.z - offset * 0.4);
        uv.push(u, j / ny);
      }
    }
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i,
          b = a + nx + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  const seats = [],
    backs = [],
    supports = [];
  for (let i = 0; i < FERROVIARIOS_SEATS.count; i++) {
    const x = FERROVIARIOS_SEATS.firstX - i * FERROVIARIOS_SEATS.pitch;
    seats.push({ p: [x, 0, FERROVIARIOS_SEATS.z] });
    backs.push({ p: [x, 0, FERROVIARIOS_SEATS.z] });
    for (const side of [-1, 1])
      supports.push({ p: [x + side * 0.16, 0.28, 14.61], s: [0.045, 0.32, 0.24] });
  }
  instances('ferroviarios-waiting-chair-shells', surface(0.506, -0.014), shell, backs);
  instances('ferroviarios-waiting-chair-seats', surface(0.478), upholstery, seats);
  instances('ferroviarios-waiting-chair-wall-brackets', cube, steel, supports);
  box('ferroviarios-waiting-chair-rail', steel, [0.12, 0.32, 14.69], [5.35, 0.08, 0.09]);
  box(
    'ferroviarios-waiting-seat-plinth',
    std({ color: 0x99978c, roughness: 1 }),
    [0.12, 0.025, 14.56],
    [5.6, 0.05, 0.64],
  );
}
