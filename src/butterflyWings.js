import * as THREE from 'three';
import {
  collectPaveDiamondsAlongCurve,
  createPearEmeraldGeometry,
  createSculptedCabochonCrystal,
  createSolitaireDiamondSetting,
  createWingFiligreeMesh,
  mergeStaticMeshesByMaterial,
} from './geometryHelpers.js';
import { WING_BLUEPRINT } from './wingBlueprintData.js';

/**
 * Maps right-wing blueprint world coordinates [wx, wy] into local wing coordinates relative to the hinge pivot,
 * cleanly mirroring X for the left wing while preserving CCW winding on closed contours.
 */
function mapPoints(pts, pivotX, pivotY, side, isClosedLoop = false) {
  const mapped = pts.map(([wx, wy]) => [(wx - pivotX) * side, wy - pivotY]);
  if (side < 0 && isClosedLoop) {
    mapped.reverse();
  }
  return mapped;
}

/**
 * Smooth root-to-tip botanical crystal color gradient matching the reference artwork:
 * Deep translucent royal emerald near the thorax wing root -> luminous pale celadon-jade at outer petal tips!
 */
function makeInnerPetalColorFn(pivotX, side, xMin = 0.65, xMax = 1.72) {
  const rootEmerald = new THREE.Color('#04a854');
  const midMint = new THREE.Color('#4adb8a');
  const tipCeladon = new THREE.Color('#d2fae2');
  return (lx, _ly, rimT, outCol) => {
    const wx = Math.abs(lx) + pivotX;
    const u = Math.max(0, Math.min(1, (wx - xMin) / (xMax - xMin)));
    if (u < 0.44) {
      outCol.copy(rootEmerald).lerp(midMint, u / 0.44);
    } else {
      outCol.copy(midMint).lerp(tipCeladon, (u - 0.44) / 0.56);
    }
    // Subtle translucent emerald bevel rim deepening where crystal meets the 18K gold bezel
    const rimShade = 0.78 + 0.22 * Math.min(1, rimT * 1.45);
    outCol.multiplyScalar(rimShade);
  };
}

/**
 * Smooth root-to-tip golden-amber botanical crystal gradient for the 18K Rose Gold & Amber Edition:
 * Rich luminous honey-amber at thorax root -> warm sunlit apricot-citrine -> creamy champagne-ivory tips!
 */
function makeInnerPetalAmberColorFn(pivotX, side, xMin = 0.65, xMax = 1.72) {
  const rootAmber = new THREE.Color('#ff9200');
  const midCitrine = new THREE.Color('#ffd026');
  const tipChampagne = new THREE.Color('#fff2ab');
  return (lx, _ly, rimT, outCol) => {
    const wx = Math.abs(lx) + pivotX;
    const u = Math.max(0, Math.min(1, (wx - xMin) / (xMax - xMin)));
    if (u < 0.44) {
      outCol.copy(rootAmber).lerp(midCitrine, u / 0.44);
    } else {
      outCol.copy(midCitrine).lerp(tipChampagne, (u - 0.44) / 0.56);
    }
    const rimShade = 0.84 + 0.16 * Math.min(1, rimT * 1.45);
    outCol.multiplyScalar(rimShade);
  };
}

/**
 * Soft pale celadon gradient for two-tone sub-apex & outer-shoulder pale crystal cells (#1, #15).
 */
function paleCellColorFn(_lx, _ly, rimT, outCol) {
  const rimCol = new THREE.Color('#2ab56a');
  const coreCol = new THREE.Color('#c8fae0');
  outCol.copy(rimCol).lerp(coreCol, Math.pow(Math.min(1, rimT), 0.70));
}

/**
 * Soft sunlit golden-champagne gradient for cells #1 & #15 in the 18K Rose Gold & Amber Edition.
 */
function paleCellAmberColorFn(_lx, _ly, rimT, outCol) {
  const rimCol = new THREE.Color('#ff9c08');
  const coreCol = new THREE.Color('#fff1b8');
  outCol.copy(rimCol).lerp(coreCol, Math.pow(Math.min(1, rimT), 0.65));
}

/**
 * Builds one Forewing (side = +1 right, side = -1 left) from our 1:1 verified CAD blueprint.
 */
function buildForewing(side, mats, diamondGeo, solitaireGeo = diamondGeo) {
  const pivotX = 0.40;
  const pivotY = 0.16;
  const pivotZ = -0.24;

  const wingGroup = new THREE.Group();
  wingGroup.position.set(pivotX * side, pivotY, pivotZ);

  const diamondMatrices = [];
  const beadMatrices = [];
  const sparklePoints = [];

  // Gentle sculptural 3D high-jewelry camber
  const camberFn = (lx, ly) => {
    const ux = Math.abs(lx) / 4.0;
    const uy = (ly + 0.3) / 2.9;
    return 0.07 * Math.sin(ux * Math.PI * 0.85) - 0.16 * ux * ux + 0.04 * Math.sin(uy * Math.PI);
  };

  const toLocal = (pts, closed = false) => mapPoints(pts, pivotX, pivotY, side, closed);

  const addWire = (pts, rStart, rEnd, mat = mats.goldFiligree, opts = {}) => {
    wingGroup.add(createWingFiligreeMesh(toLocal(pts, false), rStart, rEnd, mat, camberFn, opts));
  };

  const addPave = (pts, opts = {}) => {
    collectPaveDiamondsAlongCurve(toLocal(pts, false), camberFn, diamondMatrices, beadMatrices, {
      sparkleOut: sparklePoints,
      ...opts,
    });
  };

  const bp = WING_BLUEPRINT.fore;

  // =========================================================================
  // 1. EXACT DOUBLE-RAIL 18K GOLD SILHOUETTE & EXTENDED PAVÉ DIAMOND BORDERS
  // =========================================================================
  addWire(bp.costaOuter, 0.050, 0.044, mats.goldPolished, { segments: 48 });
  addWire(bp.costaInner, 0.036, 0.030, mats.goldPolished, { segments: 42 });
  addPave(bp.costaPave, { spacing: 0.102, radiusStart: 0.044, radiusEnd: 0.026, sparkleEvery: 3 });

  addWire(bp.termenOuter, 0.050, 0.044, mats.goldPolished, { segments: 46 });
  addWire(bp.termenInner, 0.034, 0.030, mats.goldPolished, { segments: 40 });
  addPave(bp.termenPave, { spacing: 0.106, radiusStart: 0.054, radiusEnd: 0.036, sparkleEvery: 3 });

  addWire(bp.lowerOuter, 0.046, 0.046, mats.goldPolished, { segments: 36 });
  addWire(bp.lowerInner, 0.030, 0.032, mats.goldFiligree, { segments: 32 });

  // =========================================================================
  // 2. HERO SOLITAIRE DIAMONDS (EXACT 2x-VERIFIED BLUEPRINT CENTERS & SIZES)
  // =========================================================================
  for (const sol of bp.solitaires) {
    const lx = (sol.x - pivotX) * side;
    const ly = sol.y - pivotY;
    wingGroup.add(createSolitaireDiamondSetting(lx, ly, camberFn(lx, ly), sol.r, mats, solitaireGeo, sparklePoints));
  }

  // =========================================================================
  // 3. PIXEL-EXACT CONNECTED ART NOUVEAU CURVED RIBS & CALLIGRAPHIC SCROLLS
  // =========================================================================
  const beadGeo = new THREE.SphereGeometry(1, 8, 6);
  const addGranule = (wx, wy, rad = 0.024) => {
    const lx = (wx - pivotX) * side;
    const ly = wy - pivotY;
    const g = new THREE.Mesh(beadGeo, mats.goldPolished);
    g.position.set(lx, ly, camberFn(lx, ly));
    g.scale.setScalar(rad);
    wingGroup.add(g);
  };

  // Indices 0..4: Sweeping arched structural ribs; 5: Hero S-scroll vine; 6..11: Connected calligraphic scrolls; 12..13: Lower cradle bridges
  const foreScrollIndices = new Set([5, 6, 7, 8, 9, 10, 11]);
  for (let i = 0; i < bp.veins.length; i++) {
    const line = bp.veins[i];
    const isHeroVine = i === 5;
    const isScroll = foreScrollIndices.has(i);
    if (isHeroVine) {
      // Iconic grand forewing S-scroll trunk: swells boldly through the heart and tapers gracefully into the volute!
      addWire(line, 0.030, 0.017, mats.goldPolished, {
        segments: 38,
        radiusFn: (u) => 0.028 + 0.010 * Math.sin(u * Math.PI * 0.85) - 0.013 * Math.pow(u, 1.5),
      });
      const endPt = line[line.length - 1];
      addGranule(endPt[0], endPt[1], 0.026);
    } else if (isScroll) {
      // Connected Van Cleef & Arpels calligraphic scroll branching directly from parent rib -> tapered gold bead!
      addWire(line, 0.029, 0.016, mats.goldPolished, { segments: 26, radialSegments: 7 });
      const endPt = line[line.length - 1];
      addGranule(endPt[0], endPt[1], 0.023);
    } else {
      addWire(line, 0.031, 0.026, mats.goldFiligree, { segments: 30 });
    }
  }

  // Crisp plique-à-jour botanical cell grooves carved directly into sculpted forewing pale petals #6 & #8
  const foreBotanicalLocal = (bp.botanicalVeins || []).map((line) => toLocal(line, false));

  // =========================================================================
  // 4. ALL 11 PIXEL-EXACT SCULPTED 3D DOMED CABOCHON CRYSTALS ON FOREWING!
  // =========================================================================
  const innerPetalColorFn = makeInnerPetalColorFn(pivotX, side, 0.62, 1.66);
  const innerPetalAmberFn = makeInnerPetalAmberColorFn(pivotX, side, 0.62, 1.66);

  for (const c of WING_BLUEPRINT.foreCrystals) {
    const localPts = toLocal(c.pts, true);
    const isInnerPetal = c.id === 6 || c.id === 8 || c.id === 10;
    const isGroovedPetal = c.id === 6 || c.id === 8;

    if (c.type === 'deep') {
      wingGroup.add(
        createSculptedCabochonCrystal(localPts, mats.emeraldWingDeep, mats.goldFiligree, camberFn, {
          domeHeight: 0.076,
          curveSamples: 38,
          maxEdge: 0.115,
          bezelRadius: 0.030,
          edgeRimDarken: 0.56,
        })
      );
      const lx = (c.center[0] - pivotX) * side;
      const ly = c.center[1] - pivotY;
      sparklePoints.push({
        localPos: new THREE.Vector3(lx, ly, camberFn(lx, ly) + 0.08),
        size: 0.38,
        intensity: 0.78,
        phase: (c.id * 1.47 + side * 0.9) % 6.28,
        tint: 'emerald',
      });
    } else {
      wingGroup.add(
        createSculptedCabochonCrystal(localPts, mats.emeraldPale, mats.goldFiligree, camberFn, {
          domeHeight: isInnerPetal ? 0.060 : 0.056,
          curveSamples: isGroovedPetal ? 48 : 36,
          maxEdge: isGroovedPetal ? 0.082 : 0.11,
          bezelRadius: 0.029,
          colorFn: isInnerPetal ? innerPetalColorFn : paleCellColorFn,
          altColorFn: isInnerPetal ? innerPetalAmberFn : paleCellAmberColorFn,
          botanicalGrooves: isGroovedPetal ? foreBotanicalLocal : null,
        })
      );
    }
  }

  // =========================================================================
  // 5. INSTANCED PAVÉ DIAMONDS & MICRO SETTING PRONGS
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
 * Builds one Swallowtail Hindwing (side = +1 right, side = -1 left) from our 1:1 verified CAD blueprint.
 */
function buildHindwing(side, mats, diamondGeo, pearEmeraldGeo, solitaireGeo = diamondGeo) {
  const pivotX = 0.42;
  const pivotY = -0.26;
  const pivotZ = -0.30;

  const wingGroup = new THREE.Group();
  wingGroup.position.set(pivotX * side, pivotY, pivotZ);

  const diamondMatrices = [];
  const beadMatrices = [];
  const sparklePoints = [];

  const camberFn = (lx, ly) => {
    const ux = Math.abs(lx) / 3.4;
    const uy = Math.abs(ly) / 4.6;
    return -0.04 + 0.05 * Math.sin(ux * Math.PI * 0.8) - 0.13 * ux * ux - 0.09 * uy * uy;
  };

  const toLocal = (pts, closed = false) => mapPoints(pts, pivotX, pivotY, side, closed);

  const addWire = (pts, rStart, rEnd, mat = mats.goldFiligree, opts = {}) => {
    wingGroup.add(createWingFiligreeMesh(toLocal(pts, false), rStart, rEnd, mat, camberFn, opts));
  };

  const addPave = (pts, opts = {}) => {
    collectPaveDiamondsAlongCurve(toLocal(pts, false), camberFn, diamondMatrices, beadMatrices, {
      sparkleOut: sparklePoints,
      ...opts,
    });
  };

  const bp = WING_BLUEPRINT.hind;

  // =========================================================================
  // 1. EXACT DOUBLE-RAIL HINDWING FRAME, SCALLOPS & SLENDER SWALLOWTAIL STALK
  // =========================================================================
  addWire(bp.costaOuter, 0.048, 0.042, mats.goldPolished, { segments: 42 });
  addWire(bp.costaInner, 0.035, 0.030, mats.goldPolished, { segments: 38 });
  addPave(bp.costaPave, { spacing: 0.104, radiusStart: 0.046, radiusEnd: 0.036, sparkleEvery: 3 });

  for (const lobe of bp.scallopsOuter) {
    addWire(lobe, 0.046, 0.042, mats.goldPolished, { segments: 24 });
  }
  addWire(bp.scallopsInner, 0.031, 0.029, mats.goldFiligree, { segments: 44 });
  for (const sp of bp.scallopsPave) {
    addPave(sp, { spacing: 0.108, radiusStart: 0.046, radiusEnd: 0.044, sparkleEvery: 3 });
  }

  // Ultra-slender swooping swallowtail stalk & bold teardrop bezel cradle
  addWire(bp.tailOuter, 0.042, 0.042, mats.goldPolished, { segments: 38 });
  addWire(bp.tailInner, 0.042, 0.042, mats.goldPolished, { segments: 38 });
  addPave(bp.tailPave, { spacing: 0.098, radiusStart: 0.038, radiusEnd: 0.058, sparkleEvery: 3 });

  // Widening twin-diamond shoulder directly above the swallowtail pear emerald!
  for (const [wx, wy, rad] of [[3.45, -4.11, 0.048], [3.60, -4.13, 0.048]]) {
    addPave([[wx, wy], [wx + 0.001, wy - 0.001]], { spacing: 0.5, radiusStart: rad, radiusEnd: rad, sparkleEvery: 1 });
  }

  // ICONIC SWALLOWTAIL PEAR-CUT FACETED GEM!
  const [pearWX, pearWY] = WING_BLUEPRINT.tailPearCenter;
  const pearLX = (pearWX - pivotX) * side;
  const pearLY = pearWY - pivotY;
  const pearLZ = camberFn(pearLX, pearLY);

  const pearGroup = new THREE.Group();
  pearGroup.position.set(pearLX, pearLY, pearLZ);
  pearGroup.rotation.z = side * 0.05;
  wingGroup.add(pearGroup);

  pearGroup.add(new THREE.Mesh(pearEmeraldGeo, mats.emeraldFaceted));

  const prongGeo = new THREE.SphereGeometry(0.026, 8, 6);
  for (const [px, py] of [[0, 0.25], [-0.14, 0.04], [0.14, 0.04], [-0.13, -0.17], [0.13, -0.17], [0, -0.26]]) {
    for (const pz of [0.065, -0.065]) {
      const pr = new THREE.Mesh(prongGeo, mats.goldPolished);
      pr.position.set(px, py, pz);
      pearGroup.add(pr);
    }
  }

  sparklePoints.push({
    localPos: new THREE.Vector3(pearLX, pearLY + 0.02, pearLZ + 0.14),
    size: 0.85,
    intensity: 1.5,
    phase: side > 0 ? 0.9 : 3.8,
    tint: 'emerald',
  });
  sparklePoints.push({
    localPos: new THREE.Vector3(pearLX, pearLY + 0.02, pearLZ - 0.14),
    size: 0.82,
    intensity: 1.45,
    phase: side > 0 ? 2.1 : 5.0,
    tint: 'emerald',
  });

  // Lower scalloped hem (2 fuller rounded Gothic ogee diamond-paved arches inward of tail)
  addWire(bp.lowerArch1Outer, 0.046, 0.042, mats.goldPolished, { segments: 24 });
  addWire(bp.lowerArch1Inner, 0.030, 0.030, mats.goldFiligree, { segments: 22 });
  addWire(bp.lowerArch2Outer, 0.046, 0.042, mats.goldPolished, { segments: 24 });
  addWire(bp.lowerArch2Inner, 0.030, 0.030, mats.goldFiligree, { segments: 22 });
  addPave(bp.lowerPave1, { spacing: 0.106, radiusStart: 0.048, radiusEnd: 0.052, sparkleEvery: 3 });
  addPave(bp.lowerPave2, { spacing: 0.106, radiusStart: 0.050, radiusEnd: 0.046, sparkleEvery: 3 });

  // Inner margin bordering the gemstone abdomen
  addWire(bp.innerMarginOuter, 0.044, 0.044, mats.goldPolished, { segments: 44 });
  addWire(bp.innerMarginInner, 0.030, 0.030, mats.goldFiligree, { segments: 40 });
  addPave(bp.innerPaveBottom, { spacing: 0.104, radiusStart: 0.046, radiusEnd: 0.040, sparkleEvery: 3 });
  addPave(bp.innerPaveTop, { spacing: 0.100, radiusStart: 0.042, radiusEnd: 0.034, sparkleEvery: 4 });

  // =========================================================================
  // 2. HINDWING SOLITAIRE DIAMOND
  // =========================================================================
  for (const sol of bp.solitaires) {
    const lx = (sol.x - pivotX) * side;
    const ly = sol.y - pivotY;
    wingGroup.add(createSolitaireDiamondSetting(lx, ly, camberFn(lx, ly), sol.r, mats, solitaireGeo, sparklePoints));
  }

  // =========================================================================
  // 3. RADIAL MULLION GOLD VEINS, CONNECTED ART NOUVEAU SCROLLS & CRADLE LOOP
  // =========================================================================
  const beadGeo = new THREE.SphereGeometry(1, 8, 6);
  const addGranule = (wx, wy, rad = 0.024) => {
    const lx = (wx - pivotX) * side;
    const ly = wy - pivotY;
    const g = new THREE.Mesh(beadGeo, mats.goldPolished);
    g.position.set(lx, ly, camberFn(lx, ly));
    g.scale.setScalar(rad);
    wingGroup.add(g);
  };

  for (let i = 0; i < bp.veins.length; i++) {
    const line = bp.veins[i];
    if (i === 7 || i === 8) {
      // Grand upper-hindwing scroll (7) & graceful inner-gallery S-scroll (8) with terminal gold bead!
      addWire(line, 0.030, 0.017, mats.goldPolished, { segments: 26, radialSegments: 7 });
      const endPt = line[line.length - 1];
      addGranule(endPt[0], endPt[1], 0.025);
    } else if (i === 9) {
      // Sculpted Gothic arched cradle loop linking inner petal #13 and the hindwing solitaire!
      addWire(line, 0.030, 0.028, mats.goldPolished, { segments: 28 });
    } else {
      addWire(line, 0.032, 0.026, mats.goldFiligree, { segments: 26 });
    }
  }

  // Crisp plique-à-jour botanical stained-glass facet grooves carved directly into hindwing petals #11 & #13
  const hindBotanicalLocal = (bp.botanicalVeins || []).map((line) => toLocal(line, false));

  // =========================================================================
  // 4. ALL 15 PIXEL-EXACT SCULPTED 3D DOMED CABOCHON CRYSTALS ON HINDWING!
  // =========================================================================
  const hindInnerColorFn = makeInnerPetalColorFn(pivotX, side, 0.68, 1.82);
  const hindInnerAmberFn = makeInnerPetalAmberColorFn(pivotX, side, 0.68, 1.82);
  const dummy = new THREE.Object3D();

  for (const c of WING_BLUEPRINT.hindCrystals) {
    const localPts = toLocal(c.pts, true);
    const isInnerPetal = c.id === 11 || c.id === 13 || c.id === 14;
    const isGroovedPetal = c.id === 11 || c.id === 13;

    if (c.type === 'deep') {
      wingGroup.add(
        createSculptedCabochonCrystal(localPts, mats.emeraldWingDeep, mats.goldFiligree, camberFn, {
          domeHeight: 0.074,
          curveSamples: 38,
          maxEdge: 0.115,
          bezelRadius: 0.030,
          edgeRimDarken: 0.56,
        })
      );
      const lx = (c.center[0] - pivotX) * side;
      const ly = c.center[1] - pivotY;
      sparklePoints.push({
        localPos: new THREE.Vector3(lx, ly, camberFn(lx, ly) + 0.08),
        size: 0.38,
        intensity: 0.78,
        phase: (c.id * 1.31 + side * 1.4) % 6.28,
        tint: 'emerald',
      });
    } else if (c.type === 'frosted') {
      wingGroup.add(
        createSculptedCabochonCrystal(localPts, mats.emeraldFrosted, mats.goldFiligree, camberFn, {
          domeHeight: 0.050,
          curveSamples: 32,
          maxEdge: 0.105,
          bezelRadius: 0.025,
        })
      );
      const cxL = (c.center[0] - pivotX) * side;
      const cyL = c.center[1] - pivotY;
      const offsets = [
        [0, 0.01],
        [-0.065 * side, -0.02],
        [0.065 * side, -0.02],
      ];
      for (let k = 0; k < offsets.length; k++) {
        const px = cxL + offsets[k][0];
        const py = cyL + offsets[k][1];
        const pz = camberFn(px, py);
        for (const zDir of [1, -1]) {
          dummy.position.set(px, py, pz + zDir * 0.042);
          dummy.rotation.set(0, zDir > 0 ? 0 : Math.PI, k * 1.7 + c.id);
          dummy.scale.setScalar(0.022);
          dummy.updateMatrix();
          diamondMatrices.push(dummy.matrix.clone());
        }
      }
    } else {
      wingGroup.add(
        createSculptedCabochonCrystal(localPts, mats.emeraldPale, mats.goldFiligree, camberFn, {
          domeHeight: isInnerPetal ? 0.062 : 0.058,
          curveSamples: isGroovedPetal ? 48 : 36,
          maxEdge: isGroovedPetal ? 0.082 : 0.11,
          bezelRadius: 0.029,
          colorFn: isInnerPetal ? hindInnerColorFn : paleCellColorFn,
          altColorFn: isInnerPetal ? hindInnerAmberFn : paleCellAmberColorFn,
          botanicalGrooves: isGroovedPetal ? hindBotanicalLocal : null,
        })
      );
    }
  }

  // =========================================================================
  // 5. INSTANCED PAVÉ DIAMONDS & MICRO SETTING PRONGS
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
 * Assembles all 4 independently articulated 1:1 CAD-matched high-jewelry wings.
 */
export function buildButterflyWings(mats, diamondGeo, solitaireGeo = diamondGeo) {
  const pearEmeraldGeo = createPearEmeraldGeometry(0.30, 0.50, 0.18, 24);

  const foreR = buildForewing(1, mats, diamondGeo, solitaireGeo);
  const foreL = buildForewing(-1, mats, diamondGeo, solitaireGeo);
  const hindR = buildHindwing(1, mats, diamondGeo, pearEmeraldGeo, solitaireGeo);
  const hindL = buildHindwing(-1, mats, diamondGeo, pearEmeraldGeo, solitaireGeo);

  // Batch static filigree, bezels & sculpted 3D cabochon crystal meshes per wing for 60fps performance!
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
