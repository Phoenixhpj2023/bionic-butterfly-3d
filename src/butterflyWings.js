import * as THREE from 'three';
import {
  collectPaveDiamondsAlongCurve,
  createBeveledCrystalPanel,
  createPearEmeraldGeometry,
  createSolitaireDiamondSetting,
  createSpiralPoints2D,
  createWingFiligreeMesh,
  mergeStaticMeshesByMaterial,
} from './geometryHelpers.js';

/**
 * Helper to transform blueprint right-wing world coordinates [wx, wy] into local wing coordinates
 * relative to the hinge pivot, cleanly mirroring X for the left side while preserving polygon winding.
 */
function mapPoints(pts, pivotX, pivotY, side, isClosedLoop = false) {
  const mapped = pts.map(([wx, wy]) => [(wx - pivotX) * side, wy - pivotY]);
  // Reversing closed loop order on the mirrored side keeps CCW winding so normals face cleanly outward!
  if (side < 0 && isClosedLoop) {
    mapped.reverse();
  }
  return mapped;
}

/**
 * Builds one Forewing (side = +1 right, side = -1 left) pivoted cleanly at the upper mechanical hinge turret.
 */
function buildForewing(side, mats, diamondGeo, solitaireGeo = diamondGeo) {
  const pivotX = 0.45;
  const pivotY = 0.18;
  const pivotZ = -0.24;

  const wingGroup = new THREE.Group();
  wingGroup.position.set(pivotX * side, pivotY, pivotZ);

  const diamondMatrices = [];
  const beadMatrices = [];
  const sparklePoints = [];

  // Gentle organic 3D haute-joaillerie camber (wings arch subtly & gracefully in Z)
  const camberFn = (lx, ly) => {
    const ux = Math.abs(lx) / 4.1;
    const uy = (ly + 0.2) / 3.0;
    return 0.08 * Math.sin(ux * Math.PI * 0.85) - 0.18 * ux * ux + 0.05 * Math.sin(uy * Math.PI);
  };

  const toLocal = (pts, closed = false) => mapPoints(pts, pivotX, pivotY, side, closed);

  const addWire = (pts, rStart, rEnd, mat = mats.goldFiligree, opts = {}) => {
    const mesh = createWingFiligreeMesh(toLocal(pts, false), rStart, rEnd, mat, camberFn, opts);
    wingGroup.add(mesh);
  };

  const addCrystal = (pts, crystalMat, opts = {}) => {
    const panel = createBeveledCrystalPanel(toLocal(pts, true), crystalMat, mats.goldFiligree, camberFn, opts);
    wingGroup.add(panel);
  };

  const addPave = (pts, opts = {}) => {
    collectPaveDiamondsAlongCurve(toLocal(pts, false), camberFn, diamondMatrices, beadMatrices, {
      sparkleOut: sparklePoints,
      ...opts,
    });
  };

  // =========================================================================
  // 1. OUTER SILHOUETTE DOUBLE-RAIL 18K GOLD FRAME & PAVÉ DIAMOND BORDERS
  // =========================================================================
  // Leading edge (Costa) outer spar — anchored cleanly into the upper mechanical hinge turret!
  const costaOuter = [
    [0.44, 0.22], [1.08, 1.12], [1.78, 1.88], [2.62, 2.50],
    [3.46, 2.92], [4.10, 3.06], [4.46, 2.86], [4.48, 2.50],
  ];
  addWire(costaOuter, 0.048, 0.044, mats.goldPolished, { segments: 48 });

  // Leading edge (Costa) inner parallel spar
  const costaInner = [
    [0.45, 0.17], [1.20, 0.98], [1.90, 1.72], [2.72, 2.34],
    [3.44, 2.74], [3.96, 2.91],
  ];
  addWire(costaInner, 0.036, 0.030, mats.goldPolished, { segments: 42 });

  // Costa pavé diamond strip (lower-to-mid leading edge, exact match to Front & Back views!)
  const costaPaveCenter = [
    [0.60, 0.34], [0.95, 0.80], [1.36, 1.28], [1.78, 1.74], [2.18, 2.10],
  ];
  addPave(costaPaveCenter, { spacing: 0.11, radiusStart: 0.044, radiusEnd: 0.038, sparkleEvery: 3 });

  // Outer margin (Termen) outer scalloped gold rail
  const termenOuter = [
    [4.48, 2.50], [4.32, 2.15], [4.08, 1.72], [3.94, 1.24],
    [3.76, 0.72], [3.50, 0.36], [3.14, 0.14],
  ];
  addWire(termenOuter, 0.046, 0.040, mats.goldPolished, { segments: 42 });

  // Outer margin (Termen) inner companion gold rail
  const termenInner = [
    [4.24, 2.48], [4.08, 2.14], [3.86, 1.72], [3.70, 1.24],
    [3.52, 0.74], [3.30, 0.42], [3.00, 0.24],
  ];
  addWire(termenInner, 0.034, 0.030, mats.goldPolished, { segments: 38 });

  // Full-length dazzling graduated pavé diamonds along the entire outer termen border!
  const termenPaveCenter = [
    [4.42, 2.68], [4.35, 2.46], [4.20, 2.14], [3.97, 1.72],
    [3.82, 1.24], [3.64, 0.73], [3.40, 0.39], [3.12, 0.20],
  ];
  addPave(termenPaveCenter, { spacing: 0.115, radiusStart: 0.056, radiusEnd: 0.042, sparkleEvery: 3 });

  // Lower margin (Inner margin) double rail anchored into hinge
  const lowerOuter = [
    [3.14, 0.14], [2.46, 0.24], [1.58, 0.28], [0.46, 0.16],
  ];
  const lowerInner = [
    [3.00, 0.24], [2.36, 0.34], [1.56, 0.36], [0.48, 0.21],
  ];
  addWire(lowerOuter, 0.042, 0.046, mats.goldPolished, { segments: 36 });
  addWire(lowerInner, 0.028, 0.030, mats.goldFiligree, { segments: 34 });

  // =========================================================================
  // 2. HERO SOLITAIRE DIAMONDS (APEX + MID-WING ACCENT)
  // =========================================================================
  const addSolitaire = (wx, wy, rad) => {
    const lx = (wx - pivotX) * side;
    const ly = wy - pivotY;
    const lz = camberFn(lx, ly);
    wingGroup.add(createSolitaireDiamondSetting(lx, ly, lz, rad, mats, solitaireGeo, sparklePoints));
  };

  addSolitaire(4.16, 2.77, 0.175); // Large apex brilliant solitaire!
  addSolitaire(2.86, 1.88, 0.125); // Mid-wing brilliant accent solitaire!

  // =========================================================================
  // 3. INNER TRANSLUCENT PALE-MINT / CELADON CRYSTAL PETALS (WING BASE)
  // =========================================================================
  const innerPetal1 = [
    [0.64, 0.44], [1.08, 0.94], [1.52, 1.38], [1.76, 1.35],
    [1.64, 1.10], [1.26, 0.78], [0.72, 0.38],
  ];
  const innerPetal2 = [
    [0.68, 0.36], [1.24, 0.75], [1.62, 1.03], [1.74, 0.92],
    [1.52, 0.70], [1.14, 0.50], [0.72, 0.31],
  ];
  const innerPetal3 = [
    [0.70, 0.29], [1.16, 0.48], [1.56, 0.70], [1.68, 0.60],
    [1.46, 0.44], [1.08, 0.34], [0.72, 0.26],
  ];
  const innerBaseSliver = [
    [0.74, 0.24], [1.34, 0.31], [2.14, 0.30], [2.26, 0.24],
    [1.56, 0.21], [0.78, 0.19],
  ];

  addCrystal(innerPetal1, mats.emeraldPale, { depth: 0.018, bevelThickness: 0.024, bevelSize: 0.015, insetFactor: 0.055, bezelRadius: 0.032 });
  addCrystal(innerPetal2, mats.emeraldPale, { depth: 0.018, bevelThickness: 0.024, bevelSize: 0.015, insetFactor: 0.055, bezelRadius: 0.032 });
  addCrystal(innerPetal3, mats.emeraldPale, { depth: 0.018, bevelThickness: 0.022, bevelSize: 0.014, insetFactor: 0.055, bezelRadius: 0.030 });
  addCrystal(innerBaseSliver, mats.emeraldDeep, { depth: 0.016, bevelThickness: 0.020, bevelSize: 0.012, insetFactor: 0.06, bezelRadius: 0.026 });

  // Delicate internal botanical facet ribs crossing the pale-mint petals (proudly visible on both sides!)
  addWire([[1.10, 0.96], [1.34, 0.92], [1.48, 0.80]], 0.015, 0.014, mats.goldPolished, { segments: 12, zOffset: 0.030 });
  addWire([[1.10, 0.96], [1.34, 0.92], [1.48, 0.80]], 0.015, 0.014, mats.goldPolished, { segments: 12, zOffset: -0.030 });
  addWire([[1.34, 1.22], [1.58, 1.18]], 0.014, 0.013, mats.goldPolished, { segments: 10, zOffset: 0.030 });
  addWire([[1.34, 1.22], [1.58, 1.18]], 0.014, 0.013, mats.goldPolished, { segments: 10, zOffset: -0.030 });
  addWire([[1.22, 0.56], [1.48, 0.54]], 0.014, 0.013, mats.goldPolished, { segments: 10, zOffset: 0.028 });
  addWire([[1.22, 0.56], [1.48, 0.54]], 0.014, 0.013, mats.goldPolished, { segments: 10, zOffset: -0.028 });

  // =========================================================================
  // 4. MID-WING OPENWORK RADIAL GOLD VEINS, EMERALD CRESCENT & C-SCROLLS
  // =========================================================================
  const radialVeins = [
    [[2.12, 1.98], [2.76, 2.38], [3.38, 2.54], [4.08, 2.54]],
    [[1.64, 1.28], [2.28, 1.84], [2.88, 2.12], [3.54, 2.20], [4.04, 2.16]],
    [[1.70, 1.00], [2.42, 1.48], [3.12, 1.72], [3.84, 1.72]],
    [[1.66, 0.82], [2.48, 1.20], [3.22, 1.24], [3.68, 1.24]],
    [[1.56, 0.62], [2.42, 0.82], [3.10, 0.78], [3.50, 0.74]],
    [[2.44, 1.92], [2.56, 1.56], [2.32, 1.22], [1.72, 0.94]],
    [[2.46, 1.20], [2.84, 1.56], [3.26, 1.70]],
    [[2.42, 0.82], [2.72, 0.56], [2.98, 0.26]],
  ];
  for (const v of radialVeins) {
    addWire(v, 0.028, 0.024, mats.goldFiligree, { segments: 28 });
  }

  // Prominent Mid-Wing Deep Emerald Crescent nestled in the upper-mid scroll!
  const midEmeraldCrescent = [
    [2.02, 1.92], [2.28, 1.98], [2.48, 1.90], [2.52, 1.68],
    [2.36, 1.48], [2.30, 1.66], [2.22, 1.82],
  ];
  addCrystal(midEmeraldCrescent, mats.emeraldDeep, {
    depth: 0.018,
    bevelThickness: 0.026,
    bevelSize: 0.015,
    insetFactor: 0.05,
    bezelRadius: 0.030,
  });

  // Van Cleef & Arpels Filigree C-Scrolls & Spirals (with tiny golden terminal beads!)
  const scrolls = [
    { cx: 2.02, cy: 1.56, a0: 1.4, a1: 6.1, r0: 0.27, r1: 0.055, w0: 0.026, w1: 0.015 },
    { cx: 2.18, cy: 1.28, a0: -0.4, a1: 4.5, r0: 0.22, r1: 0.048, w0: 0.024, w1: 0.014 },
    { cx: 2.94, cy: 2.50, a0: 2.2, a1: 6.4, r0: 0.16, r1: 0.042, w0: 0.022, w1: 0.014 },
    { cx: 2.78, cy: 1.44, a0: 0.3, a1: 4.8, r0: 0.17, r1: 0.042, w0: 0.022, w1: 0.014 },
    { cx: 2.46, cy: 1.05, a0: 2.8, a1: 7.2, r0: 0.16, r1: 0.040, w0: 0.021, w1: 0.013 },
    { cx: 2.82, cy: 0.92, a0: 0.5, a1: 5.0, r0: 0.16, r1: 0.040, w0: 0.021, w1: 0.013 },
    { cx: 2.24, cy: 0.52, a0: -1.1, a1: 3.6, r0: 0.19, r1: 0.044, w0: 0.022, w1: 0.014 },
    { cx: 2.74, cy: 0.50, a0: 2.4, a1: 7.0, r0: 0.17, r1: 0.042, w0: 0.022, w1: 0.014 },
  ];

  const beadGeo = new THREE.SphereGeometry(1, 8, 6);
  for (const s of scrolls) {
    const pts = createSpiralPoints2D(s.cx, s.cy, s.a0, s.a1, s.r0, s.r1, 18);
    addWire(pts, s.w0, s.w1, mats.goldPolished, { segments: 22, radialSegments: 7 });
    const endPt = pts[pts.length - 1];
    const lx = (endPt[0] - pivotX) * side;
    const ly = endPt[1] - pivotY;
    const granule = new THREE.Mesh(beadGeo, mats.goldPolished);
    granule.position.set(lx, ly, camberFn(lx, ly));
    granule.scale.setScalar(s.w1 * 1.45);
    wingGroup.add(granule);
  }

  // =========================================================================
  // 5. OUTER MARGIN DEEP EMERALD LUNETTES (6 RICH CRYSTAL CRESCENTS + SUB-APEX TWO-TONE)
  // =========================================================================
  const foreLunettes = [
    {
      pts: [[3.16, 2.73], [3.56, 2.88], [3.90, 2.85], [3.92, 2.66], [3.66, 2.61], [3.34, 2.66]],
      mat: mats.emeraldDeep,
      sparkle: [3.65, 2.76],
    },
    {
      pts: [[3.34, 2.48], [3.64, 2.50], [3.76, 2.38], [3.64, 2.24], [3.40, 2.26], [3.52, 2.38]],
      mat: mats.emeraldPale,
    },
    {
      pts: [[3.66, 2.50], [3.96, 2.48], [4.06, 2.34], [3.90, 2.20], [3.66, 2.22], [3.80, 2.36]],
      mat: mats.emeraldDeep,
      sparkle: [3.88, 2.36],
    },
    {
      pts: [[3.34, 2.10], [3.66, 2.10], [3.82, 1.94], [3.68, 1.76], [3.38, 1.74], [3.54, 1.92]],
      mat: mats.emeraldDeep,
      sparkle: [3.64, 1.92],
    },
    {
      pts: [[3.18, 1.62], [3.50, 1.62], [3.64, 1.44], [3.50, 1.26], [3.20, 1.26], [3.36, 1.44]],
      mat: mats.emeraldDeep,
      sparkle: [3.48, 1.44],
    },
    {
      pts: [[3.02, 1.14], [3.34, 1.14], [3.48, 0.96], [3.34, 0.78], [3.04, 0.78], [3.20, 0.96]],
      mat: mats.emeraldDeep,
      sparkle: [3.32, 0.96],
    },
    {
      pts: [[2.84, 0.64], [3.14, 0.62], [3.28, 0.44], [3.12, 0.26], [2.84, 0.28], [3.02, 0.46]],
      mat: mats.emeraldDeep,
    },
  ];

  for (const lun of foreLunettes) {
    addCrystal(lun.pts, lun.mat, {
      depth: 0.018,
      bevelThickness: 0.026,
      bevelSize: 0.015,
      insetFactor: 0.05,
      bezelRadius: 0.030,
    });
    if (lun.sparkle) {
      const lx = (lun.sparkle[0] - pivotX) * side;
      const ly = lun.sparkle[1] - pivotY;
      sparklePoints.push({
        localPos: new THREE.Vector3(lx, ly, camberFn(lx, ly) + 0.08),
        size: 0.44,
        intensity: 0.85,
        phase: (lun.sparkle[0] * 2.1 + lun.sparkle[1] * 4.3) % 6.28,
        tint: 'emerald',
      });
    }
  }

  // =========================================================================
  // 6. INSTANCED PAVÉ DIAMONDS + GOLD PRONG BEADS FOR FOREWING
  // =========================================================================
  const dInst = new THREE.InstancedMesh(diamondGeo, mats.diamondPave, diamondMatrices.length);
  for (let i = 0; i < diamondMatrices.length; i++) dInst.setMatrixAt(i, diamondMatrices[i]);
  dInst.instanceMatrix.needsUpdate = true;
  wingGroup.add(dInst);

  if (beadMatrices.length > 0) {
    const bInst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), mats.goldPolished, beadMatrices.length);
    for (let i = 0; i < beadMatrices.length; i++) bInst.setMatrixAt(i, beadMatrices[i]);
    bInst.instanceMatrix.needsUpdate = true;
    wingGroup.add(bInst);
  }

  return { wingGroup, sparklePoints };
}

/**
 * Builds one Swallowtail Hindwing (side = +1 right, side = -1 left) pivoted cleanly at the lower hinge turret.
 */
function buildHindwing(side, mats, diamondGeo, pearEmeraldGeo, solitaireGeo = diamondGeo) {
  const pivotX = 0.43;
  const pivotY = -0.24;
  const pivotZ = -0.30; // Slight natural rear offset so forewing overlaps cleanly above hindwing

  const wingGroup = new THREE.Group();
  wingGroup.position.set(pivotX * side, pivotY, pivotZ);

  const diamondMatrices = [];
  const beadMatrices = [];
  const sparklePoints = [];

  // Subtle flowing 3D camber descending gracefully into the swallowtail
  const camberFn = (lx, ly) => {
    const ux = Math.abs(lx) / 3.4;
    const uy = Math.abs(ly) / 4.6;
    return -0.04 + 0.06 * Math.sin(ux * Math.PI * 0.8) - 0.14 * ux * ux - 0.10 * uy * uy;
  };

  const toLocal = (pts, closed = false) => mapPoints(pts, pivotX, pivotY, side, closed);

  const addWire = (pts, rStart, rEnd, mat = mats.goldFiligree, opts = {}) => {
    const mesh = createWingFiligreeMesh(toLocal(pts, false), rStart, rEnd, mat, camberFn, opts);
    wingGroup.add(mesh);
  };

  const addCrystal = (pts, crystalMat, opts = {}) => {
    const panel = createBeveledCrystalPanel(toLocal(pts, true), crystalMat, mats.goldFiligree, camberFn, opts);
    wingGroup.add(panel);
  };

  const addPave = (pts, opts = {}) => {
    collectPaveDiamondsAlongCurve(toLocal(pts, false), camberFn, diamondMatrices, beadMatrices, {
      sparkleOut: sparklePoints,
      ...opts,
    });
  };

  // =========================================================================
  // 1. STRUCTURAL DOUBLE-RAIL FRAME, SCALLOPED OUTER MARGIN & SWALLOWTAIL STALK
  // =========================================================================
  // Upper leading edge (Costal Diamond-Paved Spar) — anchored cleanly into lower mechanical hinge turret!
  const costaOuter = [
    [0.42, -0.18], [1.18, 0.08], [1.88, 0.09], [2.56, -0.05], [3.08, -0.35], [3.34, -0.72],
  ];
  const costaInner = [
    [0.44, -0.25], [1.24, -0.06], [1.92, -0.05], [2.50, -0.17], [2.98, -0.45],
  ];
  addWire(costaOuter, 0.046, 0.042, mats.goldPolished, { segments: 42 });
  addWire(costaInner, 0.036, 0.032, mats.goldPolished, { segments: 38 });

  // Continuous dazzling pavé diamonds along the hindwing costal bar!
  const costaPave = [
    [0.64, -0.11], [1.18, 0.01], [1.82, 0.02], [2.44, -0.09],
  ];
  addPave(costaPave, { spacing: 0.11, radiusStart: 0.048, radiusEnd: 0.042, sparkleEvery: 3 });

  // Scalloped outer border (4 crisp Van Cleef lobes flowing into swallowtail!)
  const scallopLobe1 = [[3.08, -0.35], [3.34, -0.72], [3.52, -1.04]];
  const scallopLobe2 = [[3.52, -1.04], [3.32, -1.32], [3.50, -1.62]];
  const scallopLobe3 = [[3.50, -1.62], [3.20, -1.88], [3.30, -2.22]];
  const scallopLobe4 = [[3.30, -2.22], [2.98, -2.56], [3.04, -2.92]];

  for (const lobe of [scallopLobe1, scallopLobe2, scallopLobe3, scallopLobe4]) {
    addWire(lobe, 0.044, 0.042, mats.goldPolished, { segments: 22 });
  }
  const outerInnerBorder = [
    [2.98, -0.45], [3.20, -0.78], [3.32, -1.04], [3.16, -1.32],
    [3.30, -1.60], [3.04, -1.86], [3.10, -2.18], [2.84, -2.56],
  ];
  addWire(outerInnerBorder, 0.030, 0.030, mats.goldFiligree, { segments: 44 });

  // Outer scalloped pavé diamonds!
  addPave([[3.12, -0.44], [3.30, -0.76], [3.42, -1.04]], { spacing: 0.115, radiusStart: 0.044, radiusEnd: 0.046, sparkleEvery: 3 });
  addPave([[3.42, -1.08], [3.24, -1.32], [3.38, -1.60]], { spacing: 0.115, radiusStart: 0.044, radiusEnd: 0.046, sparkleEvery: 3 });
  addPave([[3.38, -1.64], [3.12, -1.88], [3.20, -2.20]], { spacing: 0.115, radiusStart: 0.044, radiusEnd: 0.046, sparkleEvery: 3 });
  addPave([[3.16, -2.24], [2.94, -2.54], [2.94, -2.84]], { spacing: 0.115, radiusStart: 0.046, radiusEnd: 0.044, sparkleEvery: 3 });

  // Iconic Graceful Swallowtail Stalk & Teardrop Bezel Cradle
  const tailOuter = [
    [3.04, -2.92], [3.26, -3.34], [3.50, -3.82], [3.68, -4.20], [3.74, -4.52], [3.54, -4.76],
  ];
  const tailInner = [
    [2.80, -2.92], [3.08, -3.38], [3.30, -3.88], [3.34, -4.28], [3.34, -4.52], [3.54, -4.76],
  ];
  addWire(tailOuter, 0.042, 0.042, mats.goldPolished, { segments: 38 });
  addWire(tailInner, 0.042, 0.042, mats.goldPolished, { segments: 38 });

  // Continuous pavé diamonds cascading all the way down the swallowtail stalk!
  const tailPaveCenter = [
    [2.94, -2.94], [3.18, -3.38], [3.38, -3.80], [3.48, -4.08],
  ];
  addPave(tailPaveCenter, { spacing: 0.105, radiusStart: 0.040, radiusEnd: 0.052, sparkleEvery: 3 });

  for (const [wx, wy, rad] of [[3.44, -4.10, 0.044], [3.59, -4.12, 0.044]]) {
    addPave([[wx, wy], [wx + 0.001, wy - 0.001]], { spacing: 0.5, radiusStart: rad, radiusEnd: rad, sparkleEvery: 1 });
  }

  // ICONIC SWALLOWTAIL PEAR-CUT FACETED DEEP EMERALD GEM!
  const pearWorldX = 3.54;
  const pearWorldY = -4.44;
  const pearLX = (pearWorldX - pivotX) * side;
  const pearLY = pearWorldY - pivotY;
  const pearLZ = camberFn(pearLX, pearLY);

  const pearGroup = new THREE.Group();
  pearGroup.position.set(pearLX, pearLY, pearLZ);
  pearGroup.rotation.z = side * 0.06;
  wingGroup.add(pearGroup);

  const pearMesh = new THREE.Mesh(pearEmeraldGeo, mats.emeraldFaceted);
  pearGroup.add(pearMesh);

  const prongGeo = new THREE.SphereGeometry(0.028, 8, 6);
  const pearProngs = [
    [0, 0.25], [-0.14, 0.04], [0.14, 0.04], [-0.13, -0.17], [0.13, -0.17], [0, -0.26],
  ];
  for (const [px, py] of pearProngs) {
    for (const pz of [0.065, -0.065]) {
      const pr = new THREE.Mesh(prongGeo, mats.goldPolished);
      pr.position.set(px, py, pz);
      pearGroup.add(pr);
    }
  }

  // Signature optical sparkle on the teardrop emerald!
  sparklePoints.push({
    localPos: new THREE.Vector3(pearLX, pearLY + 0.02, pearLZ + 0.14),
    size: 0.85,
    intensity: 1.5,
    phase: side > 0 ? 0.9 : 3.8,
    tint: 'emerald',
  });
  sparklePoints.push({
    localPos: new THREE.Vector3(pearLX, pearLY + 0.02, pearLZ - 0.14),
    size: 0.78,
    intensity: 1.35,
    phase: side > 0 ? 2.1 : 5.0,
    tint: 'emerald',
  });

  // Lower Scalloped Hem (2 sparkling diamond-paved bottom arches inward of tail)
  const lowerArch1Outer = [[2.80, -2.92], [2.62, -2.84], [2.44, -3.14]];
  const lowerArch1Inner = [[2.74, -2.74], [2.56, -2.70], [2.38, -2.96]];
  const lowerArch2Outer = [[2.44, -3.14], [2.16, -2.94], [1.92, -3.18]];
  const lowerArch2Inner = [[2.38, -2.96], [2.14, -2.78], [1.90, -2.96]];

  for (const c of [lowerArch1Outer, lowerArch2Outer]) addWire(c, 0.044, 0.042, mats.goldPolished, { segments: 20 });
  for (const c of [lowerArch1Inner, lowerArch2Inner]) addWire(c, 0.028, 0.028, mats.goldFiligree, { segments: 18 });

  addPave([[2.78, -2.84], [2.60, -2.78], [2.44, -3.02]], { spacing: 0.115, radiusStart: 0.046, radiusEnd: 0.052, sparkleEvery: 3 });
  addPave([[2.36, -3.00], [2.15, -2.86], [1.94, -3.04]], { spacing: 0.115, radiusStart: 0.050, radiusEnd: 0.044, sparkleEvery: 3 });

  // Inner hem & long gracefully curving inner margin anchored cleanly into lower hinge turret!
  const innerMarginOuter = [
    [1.92, -3.18], [1.66, -2.74], [1.34, -2.54], [1.22, -1.86], [0.98, -1.12], [0.46, -0.28],
  ];
  const innerMarginInner = [
    [1.86, -2.92], [1.64, -2.62], [1.44, -2.42], [1.30, -1.78], [1.06, -1.08], [0.50, -0.32],
  ];
  addWire(innerMarginOuter, 0.044, 0.042, mats.goldPolished, { segments: 44 });
  addWire(innerMarginInner, 0.028, 0.028, mats.goldFiligree, { segments: 40 });

  addPave([[1.80, -2.84], [1.62, -2.66], [1.42, -2.50]], { spacing: 0.11, radiusStart: 0.046, radiusEnd: 0.040, sparkleEvery: 3 });
  addPave([[0.64, -0.44], [0.88, -0.92], [1.08, -1.36], [1.20, -1.82]], { spacing: 0.11, radiusStart: 0.040, radiusEnd: 0.032, sparkleEvery: 4 });

  // =========================================================================
  // 2. HINDWING ACCENT SOLITAIRE DIAMOND
  // =========================================================================
  const solLX = (1.98 - pivotX) * side;
  const solLY = -1.08 - pivotY;
  wingGroup.add(createSolitaireDiamondSetting(solLX, solLY, camberFn(solLX, solLY), 0.145, mats, solitaireGeo, sparklePoints));

  // =========================================================================
  // 3. INNER TRANSLUCENT PALE-MINT / CELADON CRYSTAL PETALS (4 BOTANICAL LOBES)
  // =========================================================================
  const hindPetal1 = [
    [0.72, -0.14], [1.46, -0.08], [2.04, -0.10], [1.68, -0.34], [1.16, -0.28], [0.74, -0.19],
  ];
  const hindPetal2 = [
    [0.72, -0.22], [1.24, -0.32], [1.72, -0.46], [1.64, -0.66], [1.18, -0.52], [0.72, -0.28],
  ];
  const hindPetal3 = [
    [0.74, -0.32], [1.30, -0.54], [1.80, -0.78], [1.86, -1.04], [1.62, -1.10], [1.24, -0.88], [0.74, -0.40],
  ];
  const hindPetal4 = [
    [0.72, -0.42], [1.14, -0.82], [1.32, -1.18], [1.22, -1.38], [1.02, -1.02], [0.70, -0.48],
  ];

  for (const petal of [hindPetal1, hindPetal2, hindPetal3, hindPetal4]) {
    addCrystal(petal, mats.emeraldPale, {
      depth: 0.018,
      bevelThickness: 0.024,
      bevelSize: 0.014,
      insetFactor: 0.055,
      bezelRadius: 0.032,
    });
  }

  // Proud botanical vein ribs across the central hindwing pale-mint petal
  addWire([[1.12, -0.62], [1.42, -0.64], [1.56, -0.84]], 0.014, 0.013, mats.goldPolished, { segments: 12, zOffset: 0.030 });
  addWire([[1.12, -0.62], [1.42, -0.64], [1.56, -0.84]], 0.014, 0.013, mats.goldPolished, { segments: 12, zOffset: -0.030 });

  // =========================================================================
  // 4. MID-WING OPENWORK RADIAL GOLD VEINS & DELICATE C-SCROLLS
  // =========================================================================
  const hindVeins = [
    [[1.66, -0.34], [2.24, -0.46], [2.78, -0.66], [3.22, -0.88]],
    [[1.72, -0.46], [2.24, -0.82], [2.74, -1.12], [3.16, -1.38]],
    [[2.10, -1.14], [2.48, -1.46], [2.82, -1.78], [3.08, -2.06]],
    [[1.96, -1.24], [2.22, -1.74], [2.46, -2.20], [2.68, -2.68]],
    [[1.66, -1.10], [1.94, -1.70], [2.14, -2.24], [2.32, -2.78]],
    [[1.36, -0.98], [1.62, -1.66], [1.78, -2.22], [1.86, -2.74]],
    [[1.22, -1.38], [1.44, -1.86], [1.52, -2.24]],
  ];
  for (const v of hindVeins) {
    addWire(v, 0.028, 0.024, mats.goldFiligree, { segments: 26 });
  }

  const hindScrolls = [
    { cx: 2.16, cy: -0.26, a0: 0.6, a1: 5.2, r0: 0.16, r1: 0.042, w0: 0.022, w1: 0.014 },
    { cx: 1.40, cy: -1.66, a0: 2.0, a1: 6.5, r0: 0.15, r1: 0.040, w0: 0.021, w1: 0.013 },
  ];
  const beadGeo = new THREE.SphereGeometry(1, 8, 6);
  for (const s of hindScrolls) {
    const pts = createSpiralPoints2D(s.cx, s.cy, s.a0, s.a1, s.r0, s.r1, 16);
    addWire(pts, s.w0, s.w1, mats.goldPolished, { segments: 20, radialSegments: 7 });
    const endPt = pts[pts.length - 1];
    const lx = (endPt[0] - pivotX) * side;
    const ly = endPt[1] - pivotY;
    const granule = new THREE.Mesh(beadGeo, mats.goldPolished);
    granule.position.set(lx, ly, camberFn(lx, ly));
    granule.scale.setScalar(s.w1 * 1.45);
    wingGroup.add(granule);
  }

  // =========================================================================
  // 5. DOUBLE-TIERED OUTER CRYSTAL ARCH BAND (FROSTED MINT CRESCENTS + DEEP EMERALD ARCHES!)
  // =========================================================================
  const outerArches = [
    {
      pts: [[2.56, -0.22], [2.88, -0.36], [2.86, -0.62], [2.56, -0.50], [2.64, -0.36]],
      mat: mats.emeraldDeep,
    },
    {
      pts: [[2.68, -0.76], [3.02, -0.88], [3.08, -1.16], [2.76, -1.10], [2.66, -0.94]],
      mat: mats.emeraldPale,
    },
    {
      pts: [[2.76, -1.28], [3.08, -1.38], [3.12, -1.66], [2.82, -1.62], [2.74, -1.46]],
      mat: mats.emeraldDeep,
      sparkle: [2.94, -1.50],
    },
    {
      pts: [[2.56, -1.78], [2.88, -1.86], [2.94, -2.14], [2.62, -2.14], [2.52, -1.96]],
      mat: mats.emeraldDeep,
      sparkle: [2.74, -1.98],
    },
    {
      pts: [[2.24, -2.14], [2.54, -2.18], [2.70, -2.62], [2.36, -2.72], [2.22, -2.40]],
      mat: mats.emeraldDeep,
      sparkle: [2.46, -2.44],
    },
    {
      pts: [[1.84, -2.20], [2.16, -2.24], [2.26, -2.74], [1.90, -2.80], [1.80, -2.46]],
      mat: mats.emeraldDeep,
      sparkle: [2.04, -2.50],
    },
    {
      pts: [[1.44, -2.28], [1.74, -2.30], [1.78, -2.64], [1.46, -2.56], [1.40, -2.42]],
      mat: mats.emeraldDeep,
    },
  ];

  for (const arch of outerArches) {
    addCrystal(arch.pts, arch.mat, {
      depth: 0.018,
      bevelThickness: 0.026,
      bevelSize: 0.015,
      insetFactor: 0.045,
      bezelRadius: 0.030,
    });
    if (arch.sparkle) {
      const lx = (arch.sparkle[0] - pivotX) * side;
      const ly = arch.sparkle[1] - pivotY;
      sparklePoints.push({
        localPos: new THREE.Vector3(lx, ly, camberFn(lx, ly) + 0.08),
        size: 0.44,
        intensity: 0.82,
        phase: (arch.sparkle[0] * 3.1 - arch.sparkle[1] * 2.7) % 6.28,
        tint: 'emerald',
      });
    }
  }

  // Inner Frosted Sparkling Mint-Quartz Crescent Tier (hugging directly atop arches 3–7!)
  const frostedCrescents = [
    [[2.50, -1.12], [2.78, -1.08], [2.90, -1.28], [2.74, -1.44], [2.52, -1.30]],
    [[2.36, -1.54], [2.64, -1.50], [2.76, -1.72], [2.56, -1.86], [2.36, -1.72]],
    [[2.14, -1.90], [2.40, -1.86], [2.54, -2.12], [2.26, -2.18], [2.12, -2.06]],
    [[1.78, -2.00], [2.06, -1.96], [2.18, -2.20], [1.88, -2.24], [1.76, -2.14]],
    [[1.40, -2.10], [1.68, -2.06], [1.78, -2.28], [1.46, -2.32], [1.38, -2.22]],
  ];

  for (const fc of frostedCrescents) {
    addCrystal(fc, mats.emeraldFrosted, {
      depth: 0.016,
      bevelThickness: 0.022,
      bevelSize: 0.013,
      insetFactor: 0.05,
      bezelRadius: 0.026,
    });
  }

  // =========================================================================
  // 6. INSTANCED PAVÉ DIAMONDS + GOLD PRONG BEADS FOR HINDWING
  // =========================================================================
  const dInst = new THREE.InstancedMesh(diamondGeo, mats.diamondPave, diamondMatrices.length);
  for (let i = 0; i < diamondMatrices.length; i++) dInst.setMatrixAt(i, diamondMatrices[i]);
  dInst.instanceMatrix.needsUpdate = true;
  wingGroup.add(dInst);

  if (beadMatrices.length > 0) {
    const bInst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), mats.goldPolished, beadMatrices.length);
    for (let i = 0; i < beadMatrices.length; i++) bInst.setMatrixAt(i, beadMatrices[i]);
    bInst.instanceMatrix.needsUpdate = true;
    wingGroup.add(bInst);
  }

  return { wingGroup, sparklePoints };
}

/**
 * Assembles all 4 independently articulated wings (Left/Right Forewings & Left/Right Hindwings)
 * with exact blueprint proportions and mechanical hinge pivots.
 */
export function buildButterflyWings(mats, diamondGeo, solitaireGeo = diamondGeo) {
  const pearEmeraldGeo = createPearEmeraldGeometry(0.30, 0.50, 0.18, 24);

  const foreR = buildForewing(1, mats, diamondGeo, solitaireGeo);
  const foreL = buildForewing(-1, mats, diamondGeo, solitaireGeo);
  const hindR = buildHindwing(1, mats, diamondGeo, pearEmeraldGeo, solitaireGeo);
  const hindL = buildHindwing(-1, mats, diamondGeo, pearEmeraldGeo, solitaireGeo);

  // Collapse static filigree, bezels & crystal plates per wing into ~8 batched draw calls!
  mergeStaticMeshesByMaterial(foreR.wingGroup);
  mergeStaticMeshesByMaterial(foreL.wingGroup);
  mergeStaticMeshesByMaterial(hindR.wingGroup);
  mergeStaticMeshesByMaterial(hindL.wingGroup);

  return {
    forewingR: foreR.wingGroup,
    forewingL: foreL.wingGroup,
    hindwingR: hindR.wingGroup,
    hindwingL: hindL.wingGroup,
    sparkleBindings: [
      { parent: foreR.wingGroup, points: foreR.sparklePoints },
      { parent: foreL.wingGroup, points: foreL.sparklePoints },
      { parent: hindR.wingGroup, points: hindR.sparklePoints },
      { parent: hindL.wingGroup, points: hindL.sparklePoints },
    ],
  };
}
