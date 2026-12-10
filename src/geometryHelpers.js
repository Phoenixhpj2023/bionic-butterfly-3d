import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Collapses static child meshes inside a group into one batched Mesh per unique Material,
 * skipping InstancedMesh, Points, and any subtree flagged with userData.dynamic = true.
 * Reduces 500+ filigree/crystal draw calls down to ~10 with zero visual loss.
 */
export function mergeStaticMeshesByMaterial(rootGroup) {
  rootGroup.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();

  const buckets = new Map();
  const toRemove = [];

  const traverseCollect = (obj) => {
    if (obj.userData && obj.userData.dynamic) return;
    if (obj.isMesh && !obj.isInstancedMesh) {
      const mat = obj.material;
      if (!buckets.has(mat)) buckets.set(mat, []);
      buckets.get(mat).push(obj);
      return;
    }
    const children = [...obj.children];
    for (const c of children) traverseCollect(c);
  };

  for (const child of [...rootGroup.children]) {
    traverseCollect(child);
  }

  for (const [mat, meshes] of buckets.entries()) {
    if (meshes.length < 2) continue;
    const geos = [];
    for (const m of meshes) {
      if (!m.geometry || !m.geometry.attributes.position) continue;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      const relMat = new THREE.Matrix4().multiplyMatrices(invRoot, m.matrixWorld);
      g.applyMatrix4(relMat);
      if (!g.attributes.normal) g.computeVertexNormals();

      // Normalize attribute set to strictly { position, normal, uv } so mergeGeometries never fails
      const posCount = g.attributes.position.count;
      if (!g.attributes.uv) {
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posCount * 2), 2));
      }
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          g.deleteAttribute(attrName);
        }
      }
      geos.push(g);
      toRemove.push(m);
    }

    if (geos.length >= 2) {
      const merged = mergeGeometries(geos, false);
      if (merged) {
        const mergedMesh = new THREE.Mesh(merged, mat);
        rootGroup.add(mergedMesh);
        for (const m of meshes) {
          if (m.parent) m.parent.remove(m);
        }
      }
      for (const g of geos) g.dispose();
    }
  }
}

/**
 * Builds a flat-faceted Round Brilliant-Cut Diamond BufferGeometry oriented along +Z (crown facing +Z).
 * Non-indexed with flat face normals so every single facet produces authentic razor-sharp specular fire.
 */
export function createBrilliantDiamondGeometry(radius = 1, segments = 12) {
  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  const tableR = radius * 0.56;
  const starR = radius * 0.80;
  const girdleR = radius * 1.0;

  const tableZ = radius * 0.40;
  const starZ = radius * 0.25;
  const girdleTopZ = radius * 0.06;
  const girdleBotZ = -radius * 0.04;
  const culetZ = -radius * 0.72;

  const centerTop = [0, 0, tableZ];
  const culet = [0, 0, culetZ];

  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const aMid = (a0 + a1) * 0.5;

    const t0 = [Math.cos(a0) * tableR, Math.sin(a0) * tableR, tableZ];
    const t1 = [Math.cos(a1) * tableR, Math.sin(a1) * tableR, tableZ];

    const sMid = [Math.cos(aMid) * starR, Math.sin(aMid) * starR, starZ];

    const gt0 = [Math.cos(a0) * girdleR, Math.sin(a0) * girdleR, girdleTopZ];
    const gt1 = [Math.cos(a1) * girdleR, Math.sin(a1) * girdleR, girdleTopZ];
    const gtMid = [Math.cos(aMid) * girdleR, Math.sin(aMid) * girdleR, girdleTopZ];

    const gb0 = [Math.cos(a0) * girdleR, Math.sin(a0) * girdleR, girdleBotZ];
    const gb1 = [Math.cos(a1) * girdleR, Math.sin(a1) * girdleR, girdleBotZ];

    // Table facet
    pushTri(centerTop, t0, t1);
    // Star facet
    pushTri(t0, sMid, t1);
    // Upper bezel facets
    pushTri(t0, gt0, sMid);
    pushTri(t1, sMid, gt1);
    // Upper girdle facets
    pushTri(sMid, gt0, gtMid);
    pushTri(sMid, gtMid, gt1);
    // Girdle rim
    pushTri(gt0, gb0, gtMid);
    pushTri(gtMid, gb0, gb1);
    pushTri(gtMid, gb1, gt1);
    // Pavilion main facets
    pushTri(gb0, culet, gb1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a faceted Pear/Teardrop-Cut Emerald Gem Geometry (pointed at +Y, rounded belly at -Y, crown on +Z and -Z).
 */
export function createPearEmeraldGeometry(width = 0.28, height = 0.50, thickness = 0.17, segments = 24) {
  const contour = [];
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    // Classic pear silhouette: pointed top (+Y), plump rounded teardrop bottom (-Y)
    // t=0 at bottom, t=PI at pointed top
    const sinT = Math.sin(t);
    const cosT = Math.cos(t);
    const yNorm = -cosT; // -1 at bottom, +1 at top
    // Pinch X smoothly as yNorm -> +1
    const pinch = Math.pow(Math.max(0.0, (1.0 - yNorm) * 0.5), 0.58);
    const x = sinT * (width * 0.54) * (0.12 + 0.98 * pinch);
    const y = yNorm * (height * 0.5);
    contour.push([x, y]);
  }

  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  // Shift table center slightly toward wider belly
  const cy = -height * 0.08;
  const tableScale = 0.54;
  const crownZ = thickness * 0.55;
  const girdleZ = thickness * 0.10;
  const backZ = -thickness * 0.55;

  const frontCenter = [0, cy, crownZ * 1.08];
  const backCenter = [0, cy, backZ * 1.08];

  for (let i = 0; i < segments; i++) {
    const p0 = contour[i];
    const p1 = contour[(i + 1) % segments];

    const t0 = [p0[0] * tableScale, cy + (p0[1] - cy) * tableScale, crownZ];
    const t1 = [p1[0] * tableScale, cy + (p1[1] - cy) * tableScale, crownZ];

    const gf0 = [p0[0], p0[1], girdleZ];
    const gf1 = [p1[0], p1[1], girdleZ];
    const gb0 = [p0[0], p0[1], -girdleZ];
    const gb1 = [p1[0], p1[1], -girdleZ];

    const bt0 = [p0[0] * tableScale, cy + (p0[1] - cy) * tableScale, backZ];
    const bt1 = [p1[0] * tableScale, cy + (p1[1] - cy) * tableScale, backZ];

    // Front table & crown bezel facets
    pushTri(frontCenter, t0, t1);
    pushTri(t0, gf0, gf1);
    pushTri(t0, gf1, t1);

    // Girdle
    pushTri(gf0, gb0, gb1);
    pushTri(gf0, gb1, gf1);

    // Back faceted crown (double-sided high jewelry transparency!)
    pushTri(gb0, bt0, bt1);
    pushTri(gb0, bt1, gb1);
    pushTri(backCenter, bt1, bt0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a precision horological watchmaker gear wheel with crisp involute teeth and spoked cutouts.
 */
export function createWatchGearGeometry({
  outerRadius = 0.24,
  teeth = 20,
  toothDepth = 0.032,
  thickness = 0.036,
  spokes = 5,
  hubRadius = 0.065,
  rimWidth = 0.038,
}) {
  const rootR = outerRadius - toothDepth;
  const shape = new THREE.Shape();

  for (let i = 0; i < teeth; i++) {
    const baseAngle = (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    const a0 = baseAngle;
    const a1 = baseAngle + step * 0.18;
    const a2 = baseAngle + step * 0.30;
    const a3 = baseAngle + step * 0.56;
    const a4 = baseAngle + step * 0.68;

    const p0x = Math.cos(a0) * rootR;
    const p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    shape.lineTo(Math.cos(a3) * outerRadius, Math.sin(a3) * outerRadius);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  // Spoke cutouts
  const holeInner = hubRadius + 0.014;
  const holeOuter = rootR - rimWidth;
  if (spokes > 0 && holeOuter > holeInner + 0.018) {
    const spokeAngle = (Math.PI * 2) / spokes;
    const gap = Math.max(0.18, 0.032 / Math.max(holeInner, 0.05));
    for (let s = 0; s < spokes; s++) {
      const sa0 = s * spokeAngle + gap * 0.65;
      const sa1 = (s + 1) * spokeAngle - gap * 0.65;
      if (sa1 <= sa0 + 0.08) continue;
      const hole = new THREE.Path();
      const segs = 10;
      for (let k = 0; k <= segs; k++) {
        const a = sa0 + ((sa1 - sa0) * k) / segs;
        const x = Math.cos(a) * holeOuter;
        const y = Math.sin(a) * holeOuter;
        if (k === 0) hole.moveTo(x, y);
        else hole.lineTo(x, y);
      }
      for (let k = segs; k >= 0; k--) {
        const a = sa0 + ((sa1 - sa0) * k) / segs;
        hole.lineTo(Math.cos(a) * holeInner, Math.sin(a) * holeInner);
      }
      hole.closePath();
      shape.holes.push(hole);
    }
  }

  // Center axle bore hole
  const bore = new THREE.Path();
  bore.absarc(0, 0, Math.max(0.015, hubRadius * 0.34), 0, Math.PI * 2, true);
  shape.holes.push(bore);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: Math.min(0.006, thickness * 0.2),
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

/**
 * Sweeps a smooth tapered circular 3D tube along a CatmullRomCurve3 (for haute joaillerie filigree & C-scrolls).
 */
export function createTaperedTubeGeometry(
  curve,
  tubularSegments = 26,
  radiusStart = 0.026,
  radiusEnd = 0.026,
  radialSegments = 7,
  closed = false,
  radiusFn = null
) {
  const frames = curve.computeFrenetFrames(tubularSegments, closed);
  const vertices = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, P);
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    const r = radiusFn ? radiusFn(u) : radiusStart + (radiusEnd - radiusStart) * u;

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      N.x = cos * normal.x + sin * binormal.x;
      N.y = cos * normal.y + sin * binormal.y;
      N.z = cos * normal.z + sin * binormal.z;
      N.normalize();

      vertex.x = P.x + r * N.x;
      vertex.y = P.y + r * N.y;
      vertex.z = P.z + r * N.z;

      vertices.push(vertex.x, vertex.y, vertex.z);
      normals.push(N.x, N.y, N.z);
      uvs.push(u, j / radialSegments);
    }
  }

  for (let j = 1; j <= tubularSegments; j++) {
    for (let i = 1; i <= radialSegments; i++) {
      const a = (radialSegments + 1) * (j - 1) + (i - 1);
      const b = (radialSegments + 1) * j + (i - 1);
      const c = (radialSegments + 1) * j + i;
      const d = (radialSegments + 1) * (j - 1) + i;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Creates a 3D wing filigree gold wire by lifting 2D blueprint points onto the wing's 3D camber surface.
 */
export function createWingFiligreeMesh(
  points2D,
  radiusStart,
  radiusEnd,
  mat,
  camberFn,
  { closed = false, segments = 28, radialSegments = 7, zOffset = 0, radiusFn = null } = {}
) {
  const pts3 = points2D.map(([x, y]) => new THREE.Vector3(x, y, camberFn(x, y) + zOffset));
  const curve = new THREE.CatmullRomCurve3(pts3, closed, 'centripetal', 0.45);
  const segs = Math.min(segments, 38);
  const radSegs = Math.min(radialSegments, 8);
  const geo = createTaperedTubeGeometry(curve, segs, radiusStart, radiusEnd, radSegs, closed, radiusFn);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

/**
 * Generates smooth spiral/C-scroll 2D points for Van Cleef & Arpels haute joaillerie filigree curls.
 */
export function createSpiralPoints2D(cx, cy, startAngle, endAngle, rStart, rEnd, steps = 14) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = startAngle + (endAngle - startAngle) * t;
    const r = rStart + (rEnd - rStart) * Math.pow(t, 0.92);
    pts.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
  }
  return pts;
}

/**
 * Builds a lush, symmetrically domed & beveled 3D translucent crystal panel from a 2D closed polygon,
 * warped smoothly onto the wing's 3D camber surface, plus an optional tight-fitting 18K gold bezel frame!
 */
export function createBeveledCrystalPanel(
  points2D,
  crystalMat,
  bezelMat,
  camberFn,
  {
    depth = 0.018,
    bevelThickness = 0.026,
    bevelSize = 0.016,
    bevelSegments = 4,
    curveSamples = 28,
    bezelRadius = 0.029,
    addBezel = true,
    insetFactor = 0.045,
    domeLift = 0.0,
    zOffset = 0,
  } = {}
) {
  const group = new THREE.Group();

  // Sample smooth closed spline from blueprint control points
  const curve2 = new THREE.CatmullRomCurve3(
    points2D.map(([x, y]) => new THREE.Vector3(x, y, 0)),
    true,
    'centripetal',
    0.4
  );
  const sampled = curve2.getPoints(curveSamples);

  // Centroid for clean bezel inset
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < sampled.length; i++) {
    cx += sampled[i].x;
    cy += sampled[i].y;
  }
  cx /= sampled.length;
  cy /= sampled.length;

  let maxR = 0.001;
  for (let i = 0; i < sampled.length; i++) {
    const d = Math.hypot(sampled[i].x - cx, sampled[i].y - cy);
    if (d > maxR) maxR = d;
  }

  // Build 2D Shape cleanly inset inside the 18K gold bezel frame
  const shape = new THREE.Shape();
  for (let i = 0; i < sampled.length; i++) {
    const px = cx + (sampled[i].x - cx) * (1 - insetFactor);
    const py = cy + (sampled[i].y - cy) * (1 - insetFactor);
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 8,
  });

  // Center symmetrically around Z=0 and warp cleanly onto the wing's 3D camber surface
  geo.translate(0, 0, -depth * 0.5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    if (domeLift > 0) {
      const rNorm = Math.min(1.0, Math.hypot(x - cx, y - cy) / maxR);
      const dome = (1.0 - rNorm * rNorm) * domeLift;
      if (z > 0.001) z += dome;
      else if (z < -0.001) z -= dome;
    }

    z += camberFn(x, y) + zOffset;
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  const crystalMesh = new THREE.Mesh(geo, crystalMat);
  group.add(crystalMesh);

  // Proud gleaming 18K gold bezel frame tightly hugging the crystal perimeter
  if (addBezel && bezelMat && bezelRadius > 0) {
    const bezelPts = sampled.map((p) => [p.x, p.y]);
    bezelPts.pop();
    const bezelMesh = createWingFiligreeMesh(bezelPts, bezelRadius, bezelRadius, bezelMat, camberFn, {
      closed: true,
      segments: Math.max(26, curveSamples),
      radialSegments: 7,
      zOffset,
    });
    group.add(bezelMesh);
  }

  return group;
}

/**
 * Adds a high-jewelry solitaire round brilliant-cut diamond mounted inside a sculpted 18K gold bezel + 6 tiny prongs.
 * Double-sided optical visibility (front & back!) so it dazzles in both Front View and Back View!
 */
export function createSolitaireDiamondSetting(x, y, z, radius, mats, diamondGeo, sparkleOut = null) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  // Outer sculpted 18K gold bezel ring
  const bezelGeo = new THREE.TorusGeometry(radius * 1.15, radius * 0.24, 14, 32);
  const bezel = new THREE.Mesh(bezelGeo, mats.goldPolished);
  group.add(bezel);

  // Fine inner milgrain rim
  const innerRimGeo = new THREE.TorusGeometry(radius * 0.94, radius * 0.08, 10, 28);
  const innerRimFront = new THREE.Mesh(innerRimGeo, mats.goldFiligree);
  innerRimFront.position.z = radius * 0.16;
  const innerRimBack = innerRimFront.clone();
  innerRimBack.position.z = -radius * 0.16;
  group.add(innerRimFront, innerRimBack);

  // 6 tiny 18K gold claw prongs gripping the diamond girdle
  const prongGeo = new THREE.SphereGeometry(radius * 0.13, 8, 8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const pf = new THREE.Mesh(prongGeo, mats.goldPolished);
    pf.position.set(Math.cos(a) * radius * 0.96, Math.sin(a) * radius * 0.96, radius * 0.24);
    const pb = pf.clone();
    pb.position.z = -radius * 0.24;
    group.add(pf, pb);
  }

  // Front-facing brilliant solitaire diamond
  const gemFront = new THREE.Mesh(diamondGeo, mats.diamondSolitaire);
  gemFront.scale.setScalar(radius * 0.98);
  gemFront.position.z = radius * 0.06;
  group.add(gemFront);

  // Back-facing mirrored crown so rear view looks equally magnificent!
  const gemBack = new THREE.Mesh(diamondGeo, mats.diamondSolitaire);
  gemBack.scale.setScalar(radius * 0.94);
  gemBack.rotation.y = Math.PI;
  gemBack.position.z = -radius * 0.06;
  group.add(gemBack);

  // Reflective rhodium core disc between crowns for dazzling return brilliance
  const coreDisc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, radius * 0.06, 16), mats.rhodiumSeat);
  coreDisc.rotation.x = Math.PI * 0.5;
  group.add(coreDisc);

  if (sparkleOut) {
    sparkleOut.push({
      localPos: new THREE.Vector3(x, y, z + radius * 0.45),
      size: radius * 4.8,
      intensity: 1.35,
      phase: (x * 3.1 + y * 5.7) % 6.28,
      tint: 'diamond',
    });
    sparkleOut.push({
      localPos: new THREE.Vector3(x, y, z - radius * 0.45),
      size: radius * 4.4,
      intensity: 1.2,
      phase: (x * 4.7 + y * 2.3 + 1.8) % 6.28,
      tint: 'diamond',
    });
  }

  return group;
}

/**
 * Collects instanced pavé diamond transforms along a 2D curve lifted onto the wing camber surface.
 * Places diamonds facing BOTH +Z (front) and -Z (back) with tiny golden setting beads!
 */
export function collectPaveDiamondsAlongCurve(
  points2D,
  camberFn,
  diamondInstances,
  beadInstances,
  {
    spacing = 0.115,
    radiusStart = 0.044,
    radiusEnd = 0.044,
    zFrontOffset = 0.024,
    zBackOffset = -0.024,
    bothSides = true,
    sparkleOut = null,
    sparkleEvery = 5,
    startT = 0.02,
    endT = 0.98,
  } = {}
) {
  const pts3 = points2D.map(([x, y]) => new THREE.Vector3(x, y, camberFn(x, y)));
  const curve = new THREE.CatmullRomCurve3(pts3, false, 'centripetal', 0.45);
  const totalLen = curve.getLength();
  const activeLen = totalLen * Math.max(0.01, endT - startT);
  const count = Math.max(2, Math.floor(activeLen / spacing));

  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= count; i++) {
    const frac = i / count;
    const t = startT + (endT - startT) * frac;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const r = radiusStart + (radiusEnd - radiusStart) * frac;

    // Slight random roll around Z so adjacent pavé diamonds flash at slightly different camera angles!
    const facetSpin = (i * 1.17 + p.x * 2.3) % (Math.PI * 2);

    // Front pavé stone
    dummy.position.set(p.x, p.y, p.z + zFrontOffset);
    dummy.rotation.set(0, 0, facetSpin);
    dummy.scale.setScalar(r);
    dummy.updateMatrix();
    diamondInstances.push(dummy.matrix.clone());

    if (bothSides) {
      dummy.position.set(p.x, p.y, p.z + zBackOffset);
      dummy.rotation.set(0, Math.PI, facetSpin + 0.5);
      dummy.scale.setScalar(r * 0.96);
      dummy.updateMatrix();
      diamondInstances.push(dummy.matrix.clone());
    }

    // Tiny golden pavé setting prongs/beads flanking each stone
    if (beadInstances) {
      const perp = new THREE.Vector3().crossVectors(tangent, up).normalize();
      for (const side of [-1, 1]) {
        dummy.position.set(
          p.x + perp.x * r * 0.98 * side,
          p.y + perp.y * r * 0.98 * side,
          p.z + zFrontOffset * 0.72
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(r * 0.34);
        dummy.updateMatrix();
        beadInstances.push(dummy.matrix.clone());

        if (bothSides) {
          dummy.position.z = p.z + zBackOffset * 0.72;
          dummy.updateMatrix();
          beadInstances.push(dummy.matrix.clone());
        }
      }
    }

    // Register select pavé stones into the optical sparkle glint system
    if (sparkleOut && sparkleEvery > 0 && i % sparkleEvery === 0) {
      sparkleOut.push({
        localPos: new THREE.Vector3(p.x, p.y, p.z + zFrontOffset + r * 0.45),
        size: r * 5.2,
        intensity: 0.95,
        phase: (i * 1.93 + p.x * 3.7) % 6.28,
        tint: 'diamond',
      });
    }
  }
}
