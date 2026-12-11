// The painted front gable sits above the proscenium, in the same facade plane.
export function createFerroviariosStageCrest({ THREE, parent, plaster, red, crestTexture }) {
  const facadeZ = -13.27;
  const paintZ = -13.257;
  const crestZ = -13.25;
  const facade = new THREE.Shape();
  facade.moveTo(-6.4, 5.64);
  facade.lineTo(6.4, 5.64);
  facade.lineTo(6.4, 6.1);
  facade.lineTo(0, 7.95);
  facade.lineTo(-6.4, 6.1);
  facade.closePath();
  const wall = new THREE.Mesh(new THREE.ShapeGeometry(facade), plaster);
  wall.name = 'ferroviarios-stage-front-gable';
  wall.position.z = facadeZ;
  parent.add(wall);

  // Flat narrow ribbons read as wall paint, not projecting structural bars.
  function stroke(name, points, width = 0.025) {
    const vertices = [];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const dx = b.x - a.x,
        dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      if (!length) continue;
      const nx = ((-dy / length) * width) / 2,
        ny = ((dx / length) * width) / 2;
      vertices.push(
        a.x + nx,
        a.y + ny,
        paintZ,
        a.x - nx,
        a.y - ny,
        paintZ,
        b.x + nx,
        b.y + ny,
        paintZ,
        b.x + nx,
        b.y + ny,
        paintZ,
        a.x - nx,
        a.y - ny,
        paintZ,
        b.x - nx,
        b.y - ny,
        paintZ,
      );
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    const line = new THREE.Mesh(geometry, red);
    line.name = name;
    parent.add(line);
  }
  const point = (x, y) => new THREE.Vector2(x, y);
  stroke('ferroviarios-painted-gable-baseline', [point(-6.25, 5.95), point(6.25, 5.95)]);
  stroke('ferroviarios-painted-gable-left-slope', [point(-6.25, 5.95), point(-1.05, 7.45)]);
  stroke('ferroviarios-painted-gable-right-slope', [point(1.05, 7.45), point(6.25, 5.95)]);
  const shield = new THREE.Path();
  shield.moveTo(-1.05, 7.45);
  shield.lineTo(-1.02, 6.8);
  shield.bezierCurveTo(-1.0, 6.4, -0.65, 6.13, 0, 5.95);
  shield.bezierCurveTo(0.65, 6.13, 1.0, 6.4, 1.02, 6.8);
  shield.lineTo(1.05, 7.45);
  stroke('ferroviarios-painted-crest-outline', shield.getPoints(48));

  const crest = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshStandardMaterial({
      map: crestTexture,
      roughness: 0.85,
      transparent: true,
      alphaTest: 0.02,
    }),
  );
  crest.name = 'ferroviarios-club-crest';
  crest.position.set(0, 6.69, crestZ);
  parent.add(crest);
}
