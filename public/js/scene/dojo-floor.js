// One atlas covers the entire 18 m floor. Grain and staggered joints belong to
// individual boards; no repeating square tiles can cut across several boards.
export function createDojoFloor({ std, ctex, rng }) {
  const metres = 18,
    columns = 60;
  const random = rng(511);
  const boards = [];
  for (let column = 0; column < columns; column++) {
    let start = -random() * 3;
    while (start < metres) {
      const end = start + 1.8 + random() * 1.8;
      boards.push({
        column,
        start,
        end,
        tone: (random() - 0.5) * 22,
        seed: Math.floor(random() * 1e6),
      });
      start = end;
    }
  }
  function draw(ctx, width, height, relief) {
    const scale = width / metres,
      plankWidth = width / columns;
    ctx.fillStyle = relief ? '#b2b2b2' : '#b19061';
    ctx.fillRect(0, 0, width, height);
    for (const board of boards) {
      const x = board.column * plankWidth,
        y = board.start * scale,
        length = (board.end - board.start) * scale;
      const grain = rng(board.seed);
      if (!relief) {
        ctx.fillStyle = `rgb(${177 + board.tone},${144 + board.tone * 0.8},${97 + board.tone * 0.6})`;
        ctx.fillRect(x, y, plankWidth, length);
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, plankWidth, length);
      ctx.clip();
      for (let i = 0; i < 28; i++) {
        const gx = x + grain() * plankWidth;
        const bend = (grain() - 0.5) * plankWidth * 0.22;
        ctx.lineWidth = scale * (0.003 + grain() * 0.006);
        ctx.strokeStyle = relief
          ? 'rgba(55,55,55,.24)'
          : `rgba(68,42,18,${0.075 + grain() * 0.12})`;
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.bezierCurveTo(
          gx + bend,
          y + length * 0.3,
          gx - bend,
          y + length * 0.7,
          gx + bend * 0.2,
          y + length,
        );
        ctx.stroke();
      }
      // Short pores and occasional elongated knots belong to this board only.
      for (let i = 0; i < 20; i++) {
        const px = x + grain() * plankWidth,
          py = y + grain() * length;
        ctx.strokeStyle = relief ? 'rgba(60,60,60,.2)' : 'rgba(65,40,18,.15)';
        ctx.lineWidth = scale * 0.003;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + scale * 0.006, py + scale * (0.025 + grain() * 0.11));
        ctx.stroke();
      }
      if (grain() < 0.28) {
        const kx = x + plankWidth * (0.3 + grain() * 0.4),
          ky = y + length * (0.2 + grain() * 0.6);
        for (let ring = 1; ring <= 4; ring++) {
          ctx.strokeStyle = relief ? 'rgba(60,60,60,.18)' : 'rgba(74,44,19,.13)';
          ctx.lineWidth = scale * 0.004;
          ctx.beginPath();
          ctx.ellipse(kx, ky, ring * scale * 0.009, ring * scale * 0.045, -0.06, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
      // Narrow longitudinal gaps and butt joints share the same board layout
      // in the colour and relief maps, at both texture resolutions.
      ctx.fillStyle = relief ? '#686868' : 'rgba(64,43,23,.58)';
      ctx.fillRect(x, y, Math.max(0.65, scale * 0.007), length);
      ctx.fillRect(x, y, plankWidth, Math.max(0.65, scale * 0.007));
    }
  }
  const map = ctex(2048, 2048, (ctx, width, height) => draw(ctx, width, height, false));
  const bump = ctex(2048, 2048, (ctx, width, height) => draw(ctx, width, height, true));
  return std({ map, bumpMap: bump, bumpScale: 0.0045, roughnessMap: bump, roughness: 0.98 });
}
