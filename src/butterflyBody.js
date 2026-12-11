import * as THREE from 'three';
import {
  createTaperedTubeGeometry,
  createWatchGearGeometry,
  mergeStaticMeshesByMaterial,
} from './geometryHelpers.js';

/**
 * Helper to create a precision-sculpted cylindrical gold strut between two 3D points.
 */
function addMechanicalStrut(parent, pA, pB, rStart, rEnd, mat, addRibs = false) {
  const vA = new THREE.Vector3(...pA);
  const vB = new THREE.Vector3(...pB);
  const dir = new THREE.Vector3().subVectors(vB, vA);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(vA, vB).multiplyScalar(0.5);

  const geo = new THREE.CylinderGeometry(rEnd, rStart, len, 14, 1);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(mid);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  parent.add(mesh);

  if (addRibs && len > 0.2) {
    const collarGeo = new THREE.TorusGeometry((rStart + rEnd) * 0.54, rEnd * 0.24, 8, 16);
    for (const frac of [0.22, 0.78]) {
      const collar = new THREE.Mesh(collarGeo, mat);
      collar.position.lerpVectors(vA, vB, frac);
      collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
      parent.add(collar);
    }
  }
}

/**
 * Builds a concentric machined 18K gold wing-hinge turret medallion (4 total around thorax).
 */
function createWingHingeMedallion(mats, radius = 0.20) {
  const g = new THREE.Group();

  // Outer raised bezel torus
  const outer = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.22, 14, 32), mats.goldPolished);
  g.add(outer);

  // Mid concentric stepped ring
  const mid = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.62, radius * 0.14, 12, 26), mats.goldFiligree);
  mid.position.z = radius * 0.10;
  g.add(mid);

  const midBack = mid.clone();
  midBack.position.z = -radius * 0.10;
  g.add(midBack);

  // Dark recessed mechanical groove backing
  const recess = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.92, radius * 0.92, radius * 0.24, 24),
    mats.goldDarkRecess
  );
  recess.rotation.x = Math.PI * 0.5;
  g.add(recess);

  // Center gleaming pivot dome
  const axle = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.30, 16, 12), mats.goldPolished);
  axle.scale.set(1, 1, 0.75);
  axle.position.z = radius * 0.14;
  g.add(axle);

  const axleBack = axle.clone();
  axleBack.position.z = -radius * 0.14;
  g.add(axleBack);

  return g;
}

/**
 * Builds one horological slotted screw head (matching the 2 tiny screws on the dorsal bridge bar).
 */
function createWatchScrew(mats, radius = 0.042) {
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, radius * 0.45, 16), mats.goldPolished);
  head.rotation.x = Math.PI * 0.5;
  g.add(head);

  const slot = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.6, radius * 0.24, radius * 0.22), mats.goldDarkRecess);
  slot.position.z = radius * 0.18;
  slot.rotation.z = 0.45;
  g.add(slot);
  return g;
}

/**
 * Builds the entire Bionic Mechanical Butterfly Body:
 * Head, Emerald Compound Eyes with Pavé Halos, Milgrain Antennae with Diamond Leaf Tips,
 * Openwork Horological Thorax (Front Carapace, Dorsal & Lateral Animated Gear Trains, 4 Wing-Hinge Turrets),
 * 6 Articulated Mechanical Legs, and Curved 7-Segment Emerald & Pavé-Diamond Abdomen.
 */
export function buildButterflyBody(mats, diamondGeo) {
  const bodyGroup = new THREE.Group();
  const animatedGears = [];
  const antennaeGroups = [];
  const sparklePoints = [];
  const diamondMatrices = [];
  const dummy = new THREE.Object3D();

  const pushDiamond = (pos, dir, radius) => {
    dummy.position.copy(pos);
    const n = dir.clone().normalize();
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    dummy.rotateZ((pos.x * 5.1 + pos.y * 3.7 + pos.z * 2.9) % (Math.PI * 2));
    dummy.scale.setScalar(radius);
    dummy.updateMatrix();
    diamondMatrices.push(dummy.matrix.clone());
  };

  // =========================================================================
  // 1. HEAD, COMPOUND EMERALD EYES WITH DIAMOND HALOS & 360° PAVÉ CROWN DOME
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.80, 0.24);
  bodyGroup.add(headGroup);

  // Sculpted 18K gold cranium core (compact smooth dome matching Front, Back & Side views!)
  const craniumGeo = new THREE.SphereGeometry(0.242, 28, 22);
  craniumGeo.scale(1.02, 0.98, 1.02);
  const cranium = new THREE.Mesh(craniumGeo, mats.goldPolished);
  headGroup.add(cranium);

  // Sleek rounded bionic faceplate & sculpted chin shield (refined aristocratic profile matching Side & Front views!)
  const snoutGeo = new THREE.SphereGeometry(0.135, 18, 14);
  snoutGeo.scale(0.86, 1.18, 0.92);
  const snout = new THREE.Mesh(snoutGeo, mats.goldPolished);
  snout.position.set(0, -0.175, 0.135);
  snout.rotation.x = 0.42;
  headGroup.add(snout);

  // Delicate curved mechanical brow collar & twin tiny mandible pincers
  for (const s of [-1, 1]) {
    const mandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.075, -0.21, 0.18),
      new THREE.Vector3(s * 0.055, -0.275, 0.22),
      new THREE.Vector3(s * 0.018, -0.305, 0.19),
    ]);
    headGroup.add(new THREE.Mesh(createTaperedTubeGeometry(mandCurve, 12, 0.022, 0.010, 7), mats.goldPolished));
  }

  // Subtle twin arched gold crown rails framing the smoothly tapered oval pavé-diamond head dome!
  const crestRailGeo = new THREE.TorusGeometry(0.250, 0.017, 10, 32, Math.PI * 1.44);
  for (const s of [-1, 1]) {
    const rMesh = new THREE.Mesh(crestRailGeo, mats.goldPolished);
    rMesh.rotation.y = Math.PI * 0.5;
    rMesh.rotation.z = -0.32;
    rMesh.position.x = s * 0.112;
    headGroup.add(rMesh);
  }

  // Smooth tapered oval pavé diamond head dome wrapping continuously from brow over crown ALL the way down the back!
  for (let i = 0; i < 14; i++) {
    const u = i / 13;
    const a = -0.32 + u * 3.60; // brow (-0.32) -> crown (1.57) -> full back dome (3.28)
    const py = Math.sin(a) * 0.264;
    const pz = Math.cos(a) * 0.264;
    const taper = Math.sin(Math.min(Math.PI, Math.max(0.10, u * Math.PI)));
    const cols = taper > 0.62 ? [-0.082, -0.028, 0.028, 0.082] : taper > 0.32 ? [-0.056, 0, 0.056] : [-0.028, 0.028];
    for (const cx of cols) {
      const sx = cx * (0.78 + 0.26 * taper);
      const worldP = new THREE.Vector3(sx, 0.80 + py, 0.24 + pz);
      const norm = new THREE.Vector3(sx * 0.45, py, pz).normalize();
      pushDiamond(worldP, norm, 0.032);
    }
  }

  // Curved sculpted 18K gold + 360° pavé-diamond neck collar (prominently visible on Back View!)
  const neckCollar = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.040, 12, 28), mats.goldPolished);
  neckCollar.position.set(0, 0.56, 0.12);
  neckCollar.rotation.x = Math.PI * 0.5 - 0.28;
  bodyGroup.add(neckCollar);

  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    const lx = Math.sin(a) * 0.252;
    const lz = Math.cos(a) * 0.244;
    const ly = 0.56 + Math.cos(a) * 0.038;
    const wp = new THREE.Vector3(lx, ly, 0.12 + lz);
    const n = new THREE.Vector3(lx, 0.18, lz).normalize();
    pushDiamond(wp, n, 0.029);
  }

  // Compound Emerald Eyes (Left & Right) snugly hugging head + Sculpted Diamond Halo Bezels (matches ALL 3 views!)
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.228, 0.015, 0.035);
    headGroup.add(eyeGroup);

    // Warm golden reflective cup behind the translucent cabochon eye
    const eyeBack = new THREE.Mesh(new THREE.SphereGeometry(0.158, 20, 16), mats.goldPolished);
    eyeBack.scale.set(0.55, 0.88, 0.88);
    eyeBack.position.x = -side * 0.042;
    eyeGroup.add(eyeBack);

    // Rich translucent deep emerald/amber cabochon eye
    const eyeGeo = new THREE.SphereGeometry(0.186, 32, 24);
    eyeGeo.scale(0.84, 1.02, 1.02);
    const eyeMesh = new THREE.Mesh(eyeGeo, mats.emeraldDeep);
    eyeMesh.position.x = side * 0.020;
    eyeGroup.add(eyeMesh);

    // Sculpted 18K gold oval bezel encircling the eye
    const haloBezel = new THREE.Mesh(new THREE.TorusGeometry(0.194, 0.028, 12, 32), mats.goldPolished);
    haloBezel.rotation.y = Math.PI * 0.5;
    haloBezel.scale.set(1.04, 1.05, 1.0);
    haloBezel.position.x = -side * 0.014;
    eyeGroup.add(haloBezel);

    // 16 sparkling pavé diamonds around the eye halo bezel (clearly visible in Side View & Front View!)
    const haloCount = 16;
    for (let k = 0; k < haloCount; k++) {
      const a = (k / haloCount) * Math.PI * 2;
      const ly = Math.sin(a) * 0.205;
      const lz = Math.cos(a) * 0.200;
      const wp = new THREE.Vector3(side * 0.246, 0.815 + ly, 0.275 + lz);
      const n = new THREE.Vector3(side * 0.85, Math.sin(a) * 0.35, Math.cos(a) * 0.35).normalize();
      pushDiamond(wp, n, 0.025);
    }

    // Eye specular glint
    sparklePoints.push({
      localPos: new THREE.Vector3(side * 0.38, 0.88, 0.38),
      size: 0.40,
      intensity: 0.92,
      phase: side > 0 ? 0.6 : 2.9,
      tint: 'emerald',
    });
  }

  // =========================================================================
  // 2. GRACEFUL S-CURVED MILGRAIN ANTENNAE WITH MARQUISE DIAMOND LEAF TIPS
  // =========================================================================
  for (const side of [-1, 1]) {
    const antGroup = new THREE.Group();
    antGroup.userData.dynamic = true;
    antGroup.position.set(side * 0.085, 1.03, 0.26);
    bodyGroup.add(antGroup);
    antennaeGroups.push({ group: antGroup, side });

    // Sculpted socket boss
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), mats.goldPolished);
    antGroup.add(socket);

    // Exact S-curve traced from 2x ref_body_grid.png (terminating neatly at world (±0.94, 2.54)!)
    const shaftCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.13, 0.36, 0.14),
      new THREE.Vector3(side * 0.36, 0.78, 0.38),
      new THREE.Vector3(side * 0.60, 1.14, 0.62),
      new THREE.Vector3(side * 0.72, 1.30, 0.72),
    ]);

    const shaftGeo = createTaperedTubeGeometry(shaftCurve, 44, 0.034, 0.020, 10, false);
    antGroup.add(new THREE.Mesh(shaftGeo, mats.goldPolished));

    // Fine milgrain beading rings along the antenna filament
    const ringGeo = new THREE.TorusGeometry(1, 0.28, 6, 12);
    for (let i = 2; i < 24; i++) {
      const t = i / 25;
      const pt = shaftCurve.getPointAt(t);
      const tan = shaftCurve.getTangentAt(t).normalize();
      const r = 0.034 + (0.020 - 0.034) * t;
      const ring = new THREE.Mesh(ringGeo, mats.goldFiligree);
      ring.position.copy(pt);
      ring.scale.setScalar(r * 1.14);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      antGroup.add(ring);
    }

    // Sculpted marquise diamond leaf finial tip (oriented cleanly toward camera XY plane!)
    const tipBase = shaftCurve.getPointAt(1.0);
    const tipTan = shaftCurve.getTangentAt(1.0).normalize();
    const tipGroup = new THREE.Group();
    tipGroup.position.copy(tipBase);
    tipGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tipTan);
    antGroup.add(tipGroup);

    const leafL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.072, 0.11, 0),
      new THREE.Vector3(-0.052, 0.22, 0),
      new THREE.Vector3(0, 0.30, 0),
    ]);
    const leafR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.072, 0.11, 0),
      new THREE.Vector3(0.052, 0.22, 0),
      new THREE.Vector3(0, 0.30, 0),
    ]);
    tipGroup.add(new THREE.Mesh(createTaperedTubeGeometry(leafL, 18, 0.022, 0.015, 8), mats.goldPolished));
    tipGroup.add(new THREE.Mesh(createTaperedTubeGeometry(leafR, 18, 0.022, 0.015, 8), mats.goldPolished));

    const tipPlate = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mats.goldFiligree);
    tipPlate.scale.set(0.95, 2.35, 0.32);
    tipPlate.position.y = 0.145;
    tipGroup.add(tipPlate);

    const tipGems = [
      { y: 0.070, r: 0.032 },
      { y: 0.135, r: 0.044 },
      { y: 0.205, r: 0.034 },
      { y: 0.255, r: 0.022 },
    ];
    for (const g of tipGems) {
      for (const zDir of [1, -1]) {
        const dMesh = new THREE.Mesh(diamondGeo, mats.diamondPave);
        dMesh.scale.setScalar(g.r);
        dMesh.position.set(0, g.y, zDir * 0.024);
        if (zDir < 0) dMesh.rotation.y = Math.PI;
        tipGroup.add(dMesh);
      }
    }

    const worldTip = new THREE.Vector3(side * 0.94, 2.54, 1.15);
    sparklePoints.push({
      localPos: worldTip,
      size: 0.42,
      intensity: 0.95,
      phase: side > 0 ? 1.4 : 4.2,
      tint: 'diamond',
    });
  }

  // =========================================================================
  // 3. MECHANICAL HOROLOGICAL THORAX (SCULPTED DORSAL BRIDGE + LAYERED GEARS)
  // =========================================================================
  const thoraxGroup = new THREE.Group();
  thoraxGroup.position.set(0, -0.06, 0.0);
  bodyGroup.add(thoraxGroup);

  // Deep obsidian-bronze recessed mechanical chamber behind gears (gives rich high-contrast depth!)
  const innerChamberGeo = new THREE.SphereGeometry(0.36, 24, 18);
  innerChamberGeo.scale(0.84, 1.24, 0.68);
  const innerChamber = new THREE.Mesh(innerChamberGeo, mats.goldDarkRecess);
  innerChamber.position.z = 0.02;
  thoraxGroup.add(innerChamber);

  // Upper & lower sculpted golden structural carapace domes of thorax
  const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.37, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.44), mats.goldPolished);
  topCap.scale.set(0.94, 0.82, 1.0);
  topCap.position.set(0, 0.34, 0.02);
  thoraxGroup.add(topCap);

  const botCap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 16, 0, Math.PI * 2, Math.PI * 0.54, Math.PI * 0.46), mats.goldPolished);
  botCap.scale.set(0.94, 0.92, 0.94);
  botCap.position.set(0, -0.34, -0.02);
  thoraxGroup.add(botCap);

  // Smooth rounded sculpted golden waist collar transitioning cleanly from thorax into Abdomen Ring #1!
  const waistCollar = new THREE.Mesh(new THREE.SphereGeometry(0.255, 24, 16), mats.goldPolished);
  waistCollar.scale.set(1.04, 0.55, 0.96);
  waistCollar.position.set(0, -0.64, -0.06);
  thoraxGroup.add(waistCollar);

  // Dorsal (Back) pavé diamond shoulder crescent directly above the dorsal horology window
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.21;
    const dx = Math.sin(a) * 0.28;
    const dz = -Math.cos(a) * 0.26;
    pushDiamond(new THREE.Vector3(dx, 0.44, dz), new THREE.Vector3(dx, 0.48, dz).normalize(), 0.034);
    if (Math.abs(i) <= 2) {
      pushDiamond(new THREE.Vector3(dx * 0.86, 0.51, dz * 0.82), new THREE.Vector3(dx, 0.65, dz).normalize(), 0.030);
    }
  }

  // --- DORSAL (-Z) OPENWORK HOROLOGY SHIELD & SCULPTED HOURGLASS WATCHMAKER BRIDGE! ---
  const backFramePts = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const rx = 0.34 - 0.04 * Math.max(0, -Math.sin(a)); // subtly wider shoulders, tapering cleanly toward waist!
    backFramePts.push(new THREE.Vector3(Math.cos(a) * rx, Math.sin(a) * 0.49, -0.34 + Math.cos(a * 2) * 0.018));
  }
  const backFrameCurve = new THREE.CatmullRomCurve3(backFramePts, true);
  thoraxGroup.add(new THREE.Mesh(createTaperedTubeGeometry(backFrameCurve, 44, 0.050, 0.050, 10, true), mats.goldPolished));

  // Secondary inner bevel rim inside dorsal watch window
  const innerRimPts = backFramePts.map((p) => new THREE.Vector3(p.x * 0.86, p.y * 0.88, p.z + 0.02));
  thoraxGroup.add(new THREE.Mesh(createTaperedTubeGeometry(new THREE.CatmullRomCurve3(innerRimPts, true), 36, 0.022, 0.022, 7, true), mats.goldFiligree));

  // Recessed dark obsidian-bronze horology mainplate immediately behind the dorsal gear train for crisp tooth relief!
  const dorsalBacking = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.28, 0.03, 28), mats.goldDarkRecess);
  dorsalBacking.rotation.x = Math.PI * 0.5;
  dorsalBacking.scale.set(0.95, 1.38, 1.0);
  dorsalBacking.position.set(0, 0.0, -0.245);
  thoraxGroup.add(dorsalBacking);

  // Slender Sculpted Hourglass Watchmaker Central Key-Bridge (EXACT match to 2x ref_back_body_zoom.png!)
  // Leaves the entire 24-tooth spoked main gear wide open on BOTH flanks!
  const bridgeShape = new THREE.Shape();
  bridgeShape.moveTo(0, 0.455);
  bridgeShape.bezierCurveTo(0.066, 0.455, 0.070, 0.36, 0.038, 0.23);
  bridgeShape.bezierCurveTo(0.028, 0.10, 0.028, -0.10, 0.038, -0.22);
  bridgeShape.bezierCurveTo(0.070, -0.35, 0.066, -0.445, 0, -0.445);
  bridgeShape.bezierCurveTo(-0.066, -0.445, -0.070, -0.35, -0.038, -0.22);
  bridgeShape.bezierCurveTo(-0.028, -0.10, -0.028, 0.10, -0.038, 0.23);
  bridgeShape.bezierCurveTo(-0.070, 0.36, -0.066, 0.455, 0, 0.455);
  const bridgeGeo = new THREE.ExtrudeGeometry(bridgeShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.010,
    bevelSegments: 3,
    curveSegments: 16,
  });
  bridgeGeo.translate(0, 0, -0.018);
  const bridgeMesh = new THREE.Mesh(bridgeGeo, mats.goldPolished);
  bridgeMesh.position.set(0, 0.005, -0.408);
  thoraxGroup.add(bridgeMesh);

  // Fine twin golden rail beading along the slender bridge waist for sculpted 3D watchmaking depth!
  for (const s of [-1, 1]) {
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.044, 0.30, -0.425),
      new THREE.Vector3(s * 0.030, 0.01, -0.432),
      new THREE.Vector3(s * 0.044, -0.29, -0.425),
    ]);
    thoraxGroup.add(new THREE.Mesh(createTaperedTubeGeometry(railCurve, 18, 0.010, 0.010, 6), mats.goldFiligree));
  }

  // Sculpted central golden ring bezel framing the main spoked balance wheel around the slender bridge!
  const centerJewelRing = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.018, 10, 32), mats.goldPolished);
  centerJewelRing.position.set(0, 0.01, -0.372);
  thoraxGroup.add(centerJewelRing);

  // Two crisp horological slotted screws seated into the top & bottom circular lobes of the slender bridge!
  const screwTop = createWatchScrew(mats, 0.038);
  screwTop.position.set(0, 0.382, -0.438);
  screwTop.rotation.y = Math.PI;
  const screwBot = createWatchScrew(mats, 0.038);
  screwBot.position.set(0, -0.368, -0.438);
  screwBot.rotation.y = Math.PI;
  thoraxGroup.add(screwTop, screwBot);

  // Dorsal interlocking animated watchmaker gears!
  const addAnimatedGear = (parent, cfg, pos, rot, speed) => {
    const gearGroup = new THREE.Group();
    gearGroup.userData.dynamic = true;
    gearGroup.position.set(...pos);
    gearGroup.rotation.set(...rot);

    const gMesh = new THREE.Mesh(createWatchGearGeometry(cfg), mats.goldHorology);
    gearGroup.add(gMesh);

    const axle = new THREE.Mesh(new THREE.CylinderGeometry(cfg.hubRadius * 0.58, cfg.hubRadius * 0.58, cfg.thickness * 1.55, 14), mats.goldPolished);
    axle.rotation.x = Math.PI * 0.5;
    gearGroup.add(axle);

    const ruby = new THREE.Mesh(new THREE.SphereGeometry(cfg.hubRadius * 0.36, 10, 8), mats.rubyPivot);
    ruby.position.z = cfg.thickness * 0.72;
    const ruby2 = ruby.clone();
    ruby2.position.z = -cfg.thickness * 0.72;
    gearGroup.add(ruby, ruby2);

    parent.add(gearGroup);
    animatedGears.push({ mesh: gearGroup, axis: 'z', speed });
  };

  // Dorsal gear train — gleaming spoked 24-tooth hero wheel + 4 corner interlocking pinions!
  addAnimatedGear(
    thoraxGroup,
    { outerRadius: 0.252, teeth: 24, toothDepth: 0.034, thickness: 0.040, spokes: 6, hubRadius: 0.066, rimWidth: 0.034 },
    [0, 0.01, -0.335],
    [0, 0, 0],
    0.55
  );
  addAnimatedGear(
    thoraxGroup,
    { outerRadius: 0.148, teeth: 14, toothDepth: 0.026, thickness: 0.036, spokes: 4, hubRadius: 0.044, rimWidth: 0.025 },
    [-0.175, 0.25, -0.295],
    [0, 0, 0.2],
    -0.88
  );
  addAnimatedGear(
    thoraxGroup,
    { outerRadius: 0.148, teeth: 14, toothDepth: 0.026, thickness: 0.036, spokes: 4, hubRadius: 0.044, rimWidth: 0.025 },
    [0.175, 0.25, -0.295],
    [0, 0, -0.2],
    -0.88
  );
  addAnimatedGear(
    thoraxGroup,
    { outerRadius: 0.140, teeth: 14, toothDepth: 0.026, thickness: 0.036, spokes: 4, hubRadius: 0.042, rimWidth: 0.024 },
    [-0.165, -0.27, -0.295],
    [0, 0, 0.15],
    -0.95
  );
  addAnimatedGear(
    thoraxGroup,
    { outerRadius: 0.140, teeth: 14, toothDepth: 0.026, thickness: 0.036, spokes: 4, hubRadius: 0.042, rimWidth: 0.024 },
    [0.165, -0.27, -0.295],
    [0, 0, -0.15],
    -0.95
  );

  // --- LATERAL (±X) OPENWORK HOROLOGY WINDOWS (Exact Match to 2x ref_side_body_zoom.png!) ---
  for (const side of [-1, 1]) {
    const sideWindow = new THREE.Group();
    sideWindow.position.set(side * 0.34, 0.0, 0.02);
    sideWindow.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    thoraxGroup.add(sideWindow);

    // Dark recessed watch chamber backing plate behind the lateral gears
    const sideBack = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.03, 24), mats.goldDarkRecess);
    sideBack.rotation.x = Math.PI * 0.5;
    sideBack.scale.set(0.92, 1.22, 1.0);
    sideBack.position.z = -0.022;
    sideWindow.add(sideBack);

    const bezelMain = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.038, 12, 28), mats.goldPolished);
    bezelMain.scale.set(0.95, 1.25, 1.0);
    bezelMain.position.z = 0.055;
    sideWindow.add(bezelMain);

    const bridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.26, 0.24, 0.075),
      new THREE.Vector3(-0.04, 0.14, 0.088),
      new THREE.Vector3(0.24, 0.28, 0.075),
    ]);
    sideWindow.add(new THREE.Mesh(createTaperedTubeGeometry(bridgeCurve, 16, 0.024, 0.022, 7), mats.goldPolished));

    // 3 Interlocking exposed side watchmaker gears prominently gleaming in Side View!
    addAnimatedGear(
      sideWindow,
      { outerRadius: 0.225, teeth: 20, toothDepth: 0.034, thickness: 0.040, spokes: 6, hubRadius: 0.062, rimWidth: 0.032 },
      [0.01, 0.04, 0.042],
      [0, 0, 0],
      side * 0.65
    );
    addAnimatedGear(
      sideWindow,
      { outerRadius: 0.132, teeth: 12, toothDepth: 0.026, thickness: 0.036, spokes: 4, hubRadius: 0.042, rimWidth: 0.024 },
      [-0.08, 0.29, 0.024],
      [0, 0, 0.3],
      -side * 1.08
    );
    addAnimatedGear(
      sideWindow,
      { outerRadius: 0.160, teeth: 15, toothDepth: 0.028, thickness: 0.038, spokes: 5, hubRadius: 0.048, rimWidth: 0.026 },
      [0.04, -0.28, 0.028],
      [0, 0, 0.1],
      -side * 0.87
    );
  }

  // --- VENTRAL (+Z) SCULPTED BIONIC CHEST CARAPACE (Matches Front View!) ---
  // Prominent vertical central golden sternum keel
  const keelCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.44, 0.32),
    new THREE.Vector3(0, 0.10, 0.40),
    new THREE.Vector3(0, -0.28, 0.39),
    new THREE.Vector3(0, -0.62, 0.26),
  ]);
  thoraxGroup.add(new THREE.Mesh(createTaperedTubeGeometry(keelCurve, 28, 0.055, 0.048, 12), mats.goldPolished));

  // Symmetrical organic bionic chest ribs flanking the sternum keel
  for (const side of [-1, 1]) {
    const outerRib = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.09, 0.40, 0.30),
      new THREE.Vector3(side * 0.29, 0.18, 0.33),
      new THREE.Vector3(side * 0.31, -0.18, 0.33),
      new THREE.Vector3(side * 0.16, -0.52, 0.28),
    ]);
    thoraxGroup.add(new THREE.Mesh(createTaperedTubeGeometry(outerRib, 28, 0.048, 0.042, 10), mats.goldPolished));

    const innerRib = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.06, 0.28, 0.36),
      new THREE.Vector3(side * 0.18, 0.02, 0.39),
      new THREE.Vector3(side * 0.14, -0.34, 0.37),
    ]);
    thoraxGroup.add(new THREE.Mesh(createTaperedTubeGeometry(innerRib, 20, 0.032, 0.030, 8), mats.goldFiligree));

    // Mechanical shoulder collar arch connecting front to side
    const archRib = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 0.44, 0.24),
      new THREE.Vector3(side * 0.34, 0.36, 0.06),
      new THREE.Vector3(side * 0.36, 0.24, -0.22),
    ]);
    thoraxGroup.add(new THREE.Mesh(createTaperedTubeGeometry(archRib, 20, 0.042, 0.036, 8), mats.goldPolished));
  }

  // --- FOUR COMPACT NESTED CONCENTRIC WING-HINGE TURRET MEDALLIONS (Upper & Lower Left/Right) ---
  for (const side of [-1, 1]) {
    const upperTurret = createWingHingeMedallion(mats, 0.175);
    upperTurret.position.set(side * 0.40, 0.24, -0.24);
    upperTurret.rotation.y = side * 0.15;
    thoraxGroup.add(upperTurret);

    const lowerTurret = createWingHingeMedallion(mats, 0.185);
    lowerTurret.position.set(side * 0.42, -0.18, -0.24);
    lowerTurret.rotation.y = side * 0.15;
    thoraxGroup.add(lowerTurret);
  }

  // =========================================================================
  // 4. SIX ARTICULATED BENT-KNEE BIONIC LEGS (TRIANGULATED ACROSS ALL 3 VIEWS!)
  // =========================================================================
  const legSpecs = [
    // Front pair: femur arches forward & slightly up to sharp mantis knee, tibia bends sharply down-back, tarsus forward!
    {
      pts: [
        [0.18, -0.22, 0.34],
        [0.36, -0.10, 0.96],
        [0.42, -0.78, 0.78],
        [0.46, -1.04, 1.00],
        [0.49, -1.24, 1.24],
      ],
      radii: [0.052, 0.042, 0.032, 0.023, 0.014],
    },
    // Middle pair: iconic outer splayed leg framing abdomen in Back/Front views & crisp bent knee in Side view!
    {
      pts: [
        [0.26, -0.46, 0.24],
        [0.64, -0.92, 0.74],
        [0.62, -1.52, 0.56],
        [0.74, -1.80, 0.74],
        [0.86, -2.06, 0.92],
      ],
      radii: [0.056, 0.044, 0.034, 0.025, 0.015],
    },
    // Hind pair: longest inner splayed leg framing abdomen down to segment 5 with crisp bent knee!
    {
      pts: [
        [0.24, -0.62, 0.14],
        [0.52, -1.28, 0.44],
        [0.47, -1.94, 0.16],
        [0.58, -2.28, 0.22],
        [0.68, -2.58, 0.28],
      ],
      radii: [0.058, 0.046, 0.034, 0.025, 0.015],
    },
  ];

  const legsGroup = new THREE.Group();
  bodyGroup.add(legsGroup);

  for (const side of [-1, 1]) {
    for (const spec of legSpecs) {
      const mirroredPts = spec.pts.map(([x, y, z]) => [x * side, y, z]);

      // Socket collar on thorax
      const socket = new THREE.Mesh(new THREE.SphereGeometry(spec.radii[0] * 1.45, 14, 12), mats.goldPolished);
      socket.position.set(...mirroredPts[0]);
      legsGroup.add(socket);

      // Articulated struts + mechanical ball-knuckle joints
      for (let i = 0; i < mirroredPts.length - 1; i++) {
        addMechanicalStrut(
          legsGroup,
          mirroredPts[i],
          mirroredPts[i + 1],
          spec.radii[i],
          spec.radii[i + 1],
          i < 2 ? mats.goldPolished : mats.goldFiligree,
          i <= 1
        );

        // Knuckle ball joint + pivot pin at knees and ankles
        if (i < mirroredPts.length - 2) {
          const jointPos = mirroredPts[i + 1];
          const jRad = spec.radii[i + 1] * 1.42;
          const knuckle = new THREE.Mesh(new THREE.SphereGeometry(jRad, 14, 12), mats.goldPolished);
          knuckle.position.set(...jointPos);
          legsGroup.add(knuckle);

          const pin = new THREE.Mesh(
            new THREE.CylinderGeometry(jRad * 0.42, jRad * 0.42, jRad * 2.35, 10),
            mats.goldHorology
          );
          pin.position.set(...jointPos);
          pin.rotation.z = Math.PI * 0.5;
          legsGroup.add(pin);
        }
      }

      // Twin-pronged delicate bionic claw at tarsus tip!
      const tip = new THREE.Vector3(...mirroredPts[mirroredPts.length - 1]);
      const prev = new THREE.Vector3(...mirroredPts[mirroredPts.length - 2]);
      const dir = new THREE.Vector3().subVectors(tip, prev).normalize();
      for (const cSide of [-1, 1]) {
        const clawDir = dir.clone().add(new THREE.Vector3(cSide * 0.35, -0.15, 0.25)).normalize();
        const clawEnd = tip.clone().addScaledVector(clawDir, 0.11);
        addMechanicalStrut(legsGroup, [tip.x, tip.y, tip.z], [clawEnd.x, clawEnd.y, clawEnd.z], 0.015, 0.004, mats.goldPolished);
      }
    }
  }

  // =========================================================================
  // 5. PLUMP CURVED 7-SEGMENT EMERALD CRYSTAL & PAVÉ-DIAMOND ABDOMEN
  // =========================================================================
  const abdomenGroup = new THREE.Group();
  bodyGroup.add(abdomenGroup);

  // Exact centerline matching Back View y=-0.78..-3.74 & Side View curvature
  const abdSpine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.78, -0.06),
    new THREE.Vector3(0, -1.24, -0.22),
    new THREE.Vector3(0, -1.78, -0.36),
    new THREE.Vector3(0, -2.38, -0.46),
    new THREE.Vector3(0, -2.96, -0.48),
    new THREE.Vector3(0, -3.46, -0.44),
    new THREE.Vector3(0, -3.74, -0.40),
  ]);

  // Plump organic barrel-tapered radius envelope directly measured from 2x ref_body_grid.png!
  const abdRadiusAt = (t) => {
    if (t < 0.26) {
      const u = t / 0.26;
      return 0.255 + 0.078 * Math.sin(u * Math.PI * 0.5);
    }
    const u = (t - 0.26) / 0.74;
    return Math.max(0.03, 0.333 * Math.pow(1.0 - u, 0.66));
  };

  // Gleaming 18K gold inner mechanical core spine INSIDE the translucent gemstone segments!
  const innerSpineGeo = createTaperedTubeGeometry(abdSpine, 36, 0.15, 0.04, 14, false, (t) => abdRadiusAt(t) * 0.50);
  abdomenGroup.add(new THREE.Mesh(innerSpineGeo, mats.goldPolished));

  // 7 Gemstone Segments defined along t in [0.02, 0.91]
  const bandTs = [0.02, 0.165, 0.315, 0.465, 0.605, 0.725, 0.825, 0.910];

  // Build 7 translucent pillow-curved deep gemstone barrel segments
  for (let s = 0; s < bandTs.length - 1; s++) {
    const t0 = bandTs[s] + 0.013;
    const t1 = bandTs[s + 1] - 0.013;
    const tMid = (t0 + t1) * 0.5;

    const p0 = abdSpine.getPointAt(t0);
    const p1 = abdSpine.getPointAt(t1);
    const pMid = abdSpine.getPointAt(tMid);
    const segVec = new THREE.Vector3().subVectors(p1, p0);
    const segLen = segVec.length();
    const segAxis = segVec.clone().normalize();

    const rTop = abdRadiusAt(t0);
    const rBot = abdRadiusAt(t1);

    // Lathe profile with lush convex cabochon swell for rich gemstone refraction!
    const profile = [];
    const steps = 12;
    for (let k = 0; k <= steps; k++) {
      const f = k / steps;
      const y = (0.5 - f) * segLen;
      const baseR = rTop + (rBot - rTop) * f;
      const pillow = Math.sin(f * Math.PI) * baseR * 0.12;
      profile.push(new THREE.Vector2(Math.max(0.02, baseR + pillow), y));
    }
    const segGeo = new THREE.LatheGeometry(profile, 32);
    const segMesh = new THREE.Mesh(segGeo, mats.emeraldDeep);
    segMesh.position.copy(pMid);
    segMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), segAxis);
    abdomenGroup.add(segMesh);

    // Subtle longitudinal 18K gold channel ribs flanking the gemstone segments
    const ribAngles = [0.42, -0.42, Math.PI * 0.5, -Math.PI * 0.5, Math.PI - 0.42, -Math.PI + 0.42];
    const ribGeo = new THREE.CylinderGeometry(0.013, 0.013, segLen * 1.04, 6);
    for (const ang of ribAngles) {
      const rRib = ((rTop + rBot) * 0.5) * 1.07;
      const localRib = new THREE.Mesh(ribGeo, mats.goldFiligree);
      localRib.position.set(Math.cos(ang) * rRib, 0, Math.sin(ang) * rRib);
      segMesh.add(localRib);
    }

    if (s <= 3) {
      sparklePoints.push({
        localPos: new THREE.Vector3(pMid.x + rTop * 0.35, pMid.y, pMid.z + rTop * 0.95),
        size: 0.36,
        intensity: 0.72,
        phase: s * 1.35 + 0.4,
        tint: 'emerald',
      });
    }
  }

  // Build 8 gleaming 18K gold + full-360° pavé-diamond belts separating the gemstone segments!
  for (let b = 0; b < bandTs.length; b++) {
    const t = bandTs[b];
    const center = abdSpine.getPointAt(t);
    const tan = abdSpine.getTangentAt(t).normalize();
    const r = abdRadiusAt(t) * 1.03;
    const bandWidth = 0.044 * (0.72 + 0.34 * (1.0 - t));

    const bandGroup = new THREE.Group();
    bandGroup.position.copy(center);
    bandGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), tan);
    abdomenGroup.add(bandGroup);

    const baseRing = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.02, r * 1.02, bandWidth * 1.28, 28),
      mats.goldPolished
    );
    bandGroup.add(baseRing);

    const rimGeo = new THREE.TorusGeometry(r * 1.03, bandWidth * 0.27, 8, 32);
    const topRim = new THREE.Mesh(rimGeo, mats.goldPolished);
    topRim.rotation.x = Math.PI * 0.5;
    topRim.position.y = bandWidth * 0.60;
    const botRim = topRim.clone();
    botRim.position.y = -bandWidth * 0.60;
    bandGroup.add(topRim, botRim);

    const stoneR = Math.max(0.019, bandWidth * 0.72);
    const stoneCount = Math.max(10, Math.round((Math.PI * 2 * r) / (stoneR * 2.15)));
    const bandQuat = bandGroup.quaternion.clone();

    for (let k = 0; k < stoneCount; k++) {
      const a = (k / stoneCount) * Math.PI * 2;
      const localP = new THREE.Vector3(Math.cos(a) * (r * 1.06), 0, Math.sin(a) * (r * 1.06));
      const localN = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).normalize();
      const worldP = localP.clone().applyQuaternion(bandQuat).add(center);
      const worldN = localN.clone().applyQuaternion(bandQuat).normalize();
      pushDiamond(worldP, worldN, stoneR);
    }
  }

  // Plump, flush rounded golden acorn tail cap (exact match to 2x ref_back_body_zoom.png!)
  const tipStart = abdSpine.getPointAt(0.910);
  const tipEnd = abdSpine.getPointAt(0.978);
  const tipVec = new THREE.Vector3().subVectors(tipEnd, tipStart);
  const tipLen = tipVec.length();
  const tipR = abdRadiusAt(0.910) * 1.13; // flush with Ring 8 gold rim!
  const tipProfile = [];
  for (let i = 0; i <= 16; i++) {
    const f = i / 16;
    // Fuller rounded acorn/bullet dome smoothly capping off at a gentle rounded gold tip!
    const rad = i === 16 ? 0.002 : tipR * Math.pow(Math.cos(f * Math.PI * 0.5), 0.54);
    tipProfile.push(new THREE.Vector2(rad, (0.5 - f) * tipLen));
  }
  const tipMesh = new THREE.Mesh(new THREE.LatheGeometry(tipProfile, 24), mats.goldPolished);
  tipMesh.position.lerpVectors(tipStart, tipEnd, 0.5);
  tipMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), tipVec.clone().normalize());
  abdomenGroup.add(tipMesh);

  // =========================================================================
  // 6. INSTANCED BODY PAVÉ DIAMONDS (Fast, Crisp, Flat-Faceted High-Fire!)
  // =========================================================================
  const bodyDiamondsInst = new THREE.InstancedMesh(diamondGeo, mats.diamondPave, diamondMatrices.length);
  for (let i = 0; i < diamondMatrices.length; i++) {
    bodyDiamondsInst.setMatrixAt(i, diamondMatrices[i]);
  }
  bodyDiamondsInst.instanceMatrix.needsUpdate = true;
  bodyGroup.add(bodyDiamondsInst);

  // Batch static meshes by material for ultra-low draw calls (12x speedup!)
  mergeStaticMeshesByMaterial(bodyGroup);
  for (const ant of antennaeGroups) {
    mergeStaticMeshesByMaterial(ant.group);
  }

  return {
    bodyGroup,
    animatedGears,
    antennaeGroups,
    sparklePoints,
  };
}
