import { createDojoFloor } from './dojo-floor.js';

// Generated once per visit. Fine material detail stays subtle at training distance.
export function dojoRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function createDojoSurfaces({ THREE, std, ctex }) {
  function texture(base, seed, draw, repeat = [1, 1], size = 512) {
    return ctex(
      size,
      size,
      (ctx, w, h) => {
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);
        draw(ctx, w, h, dojoRandom(seed));
      },
      repeat,
    );
  }
  function flecks(ctx, w, h, random, count, light, dark) {
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = i % 3 ? light : dark;
      ctx.fillRect(random() * w, random() * h, 0.4 + random() * 1.4, 0.5 + random() * 2);
    }
  }
  function woodgrain(ctx, w, h, random, strength = 0.1) {
    for (let i = 0; i < 360; i++) {
      const x = random() * w;
      ctx.strokeStyle = `rgba(37,23,12,${strength * (0.25 + random())})`;
      ctx.lineWidth = 0.35 + random() * 1.4;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 4, h * 0.3, x - 5, h * 0.7, x + 1, h);
      ctx.stroke();
    }
    flecks(ctx, w, h, random, 1300, 'rgba(255,235,195,.06)', 'rgba(25,18,10,.08)');
  }
  const woodMap = texture('#725134', 401, (ctx, w, h, random) =>
    woodgrain(ctx, w, h, random, 0.22),
  );
  const woodRelief = texture('#888888', 402, (ctx, w, h, random) =>
    woodgrain(ctx, w, h, random, 0.25),
  );
  const wood = std({ map: woodMap, bumpMap: woodRelief, bumpScale: 0.004, roughness: 0.8 });
  const darkWood = std({
    map: woodMap,
    color: 0x806950,
    bumpMap: woodRelief,
    bumpScale: 0.004,
    roughness: 0.87,
  });
  const floor = createDojoFloor({ std, ctex, rng: dojoRandom });
  const paper = texture(
    '#eee4cf',
    88,
    (ctx, w, h, random) => {
      flecks(ctx, w, h, random, 6500, 'rgba(255,251,230,.16)', 'rgba(88,70,44,.075)');
      for (let i = 0; i < 1200; i++) {
        ctx.strokeStyle = 'rgba(117,105,73,.045)';
        const x = random() * w,
          y = random() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + random() * 3, y + random() * 7);
        ctx.stroke();
      }
      const lower = h * 0.72;
      // Slightly darken the edge of each translucent paper square around the rails.
      for (let c = 0; c < 4; c++)
        for (let r = 0; r < 6; r++) {
          const cellWidth = w / 4,
            cellHeight = lower / 6;
          const x = c * cellWidth,
            y = r * cellHeight;
          ctx.fillStyle = 'rgba(84,58,36,' + random() * 0.05 + ')';
          ctx.fillRect(x, y, cellWidth, cellHeight);
          for (let offset = 2; offset < 15; offset += 2) {
            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgba(79,48,20,' + 0.075 * (1 - offset / 16) + ')';
            ctx.strokeRect(x + offset, y + offset, cellWidth - 2 * offset, cellHeight - 2 * offset);
          }
        }
      ctx.fillStyle = '#513823';
      ctx.fillRect(0, lower, w, h - lower);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, lower, w, h - lower);
      ctx.clip();
      woodgrain(ctx, w, h, random, 0.35);
      ctx.restore();
      ctx.fillStyle = '#38281c';
      ctx.fillRect(0, lower, w, 7);
      for (let i = 0; i <= 4; i++) ctx.fillRect((i * w) / 4 - 2, 0, 5, lower);
      for (let i = 0; i <= 6; i++) ctx.fillRect(0, (i * lower) / 6 - 2, w, 5);
      ctx.fillRect(0, 0, w, 8);
    },
    [6, 1],
  );
  const shoji = std({ map: paper, roughness: 0.94 });
  shoji.userData.shoji = true;
  function mineral(base, seed, scale = 0.008) {
    const map = texture(base, seed, (ctx, w, h, random) => {
      flecks(ctx, w, h, random, 14000, 'rgba(245,239,215,.15)', 'rgba(34,39,27,.16)');
      for (let i = 0; i < 65; i++) {
        const x = random() * w,
          y = random() * h,
          radius = 8 + random() * 45;
        const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
        g.addColorStop(0, 'rgba(38,45,29,.045)');
        g.addColorStop(1, 'rgba(38,45,29,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      }
    });
    return std({ map, bumpMap: map, bumpScale: scale, roughness: 1 });
  }
  const ropeMap = texture('#b4a07b', 93, (ctx, w, h, random) => {
    flecks(ctx, w, h, random, 6000, 'rgba(250,234,190,.2)', 'rgba(51,39,19,.14)');
    ctx.strokeStyle = 'rgba(69,49,22,.24)';
    ctx.lineWidth = 2;
    for (let y = -w; y < h + w; y += 14) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y + w * 0.5);
      ctx.stroke();
    }
  });
  const clothMap = texture('#c9c4af', 94, (ctx, w, h, random) => {
    flecks(ctx, w, h, random, 3500, 'rgba(255,252,238,.18)', 'rgba(40,38,28,.1)');
    for (let i = 0; i < w; i += 4) {
      ctx.fillStyle = 'rgba(40,36,26,.06)';
      ctx.fillRect(i, 0, 1, h);
      ctx.fillRect(0, i, w, 1);
    }
  });
  return {
    wood,
    darkWood,
    floor,
    shoji,
    stone: mineral('#85877a', 65, 0.018),
    darkStone: mineral('#596052', 66, 0.015),
    plaster: mineral('#bbb7a0', 67, 0.006),
    ceiling: mineral('#938575', 68, 0.002),
    moss: mineral('#62724a', 69, 0.008),
    rope: std({ map: ropeMap, bumpMap: ropeMap, bumpScale: 0.006, roughness: 1 }),
    cloth: std({ map: clothMap, bumpMap: clothMap, bumpScale: 0.002, roughness: 1 }),
  };
}
