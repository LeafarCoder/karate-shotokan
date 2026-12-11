import { DOJO_KUN } from '../data/dojo-philosophy.js';

// Match the canvas and paper proportions so vertical lettering is never stretched.
export function createDojoScrolls({ THREE, addM, std, ctex }) {
  function scroll({ text, width, height, x, id, label, prefix = false }) {
    const textureWidth = 384;
    const textureHeight = Math.round((textureWidth * height) / width);
    const texture = ctex(textureWidth, textureHeight, (ctx, w, h) => {
      ctx.fillStyle = '#efe4c8';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#7a5a3a';
      const rail = Math.round(w * 0.045);
      ctx.fillRect(0, 0, w, rail);
      ctx.fillRect(0, h - rail, w, rail);
      const glyphs = [...(prefix ? '一' + text : text)];
      const size = Math.min(w * 0.49, (h * 0.8) / glyphs.length);
      const step = size * 1.08;
      const top = (h - (glyphs.length - 1) * step) / 2;
      ctx.fillStyle = '#1b1712';
      ctx.font = `800 ${size}px "Shippori Mincho B1","Yu Mincho","Hiragino Mincho ProN",serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      glyphs.forEach((glyph, i) => ctx.fillText(glyph, w / 2, top + i * step));
    });
    const mesh = addM(
      new THREE.PlaneGeometry(width, height),
      std({ map: texture, roughness: 0.95 }),
      x,
      2.15,
      -8.68,
      { cast: false },
    );
    mesh.name = `dojo-scroll-${id}`;
    mesh.userData.dojoTopic = id;
    mesh.userData.label = label;
    mesh.userData.japanese = text;
  }

  scroll({
    text: '空手道',
    width: 0.62,
    height: 1.36,
    x: -2.15,
    id: 'karate-do',
    label: 'Karate-dō',
  });
  DOJO_KUN.forEach((principle, index) => {
    scroll({
      text: principle.japanese,
      width: 0.58,
      height: 1.8,
      x: 5.55 - index * 1.1,
      id: principle.id,
      label: principle.title,
      prefix: true,
    });
  });
}
