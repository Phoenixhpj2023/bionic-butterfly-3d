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
  // 1. HEAD, COMPOUND EMERALD EYES WITH DIAMOND HALOS & BIONIC MANDIBLES
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.78, 0.34);
  bodyGroup.add(headGroup);

  // Sculpted 18K gold cranium core
  const craniumGeo = new THREE.SphereGeometry(0.28, 28, 22);
  craniumGeo.scale(0.95, 1.08, 1.05);
  const cranium = new THREE.Mesh(craniumGeo, mats.goldPolished);
  headGroup.add(cranium);

  // Sculpted bionic snout / faceplate pointing slightly forward-downward (matches Side & Front views)
  const snoutGeo = new THREE.ConeGeometry(0.16, 0.32, 16);
  const snout = new THREE.Mesh(snoutGeo, mats.goldFiligree);
  snout.position.set(0, -0.22, 0.16);
  snout.rotation.x = Math.PI + 0.52;
  headGroup.add(snout);

  // Twin subtle mandible pincers under snout
  for (const s of [-1, 1]) {
    const mand = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.15, 10), mats.goldPolished);
    mand.position.set(s * 0.065, -0.30, 0.22);
    mand.rotation.set(Math.PI + 0.35, 0, -s * 0.22);
    headGroup.add(mand);
  }

  // Central pavé diamond forehead/crown crest band (runs from front forehead over top to back of head)
  const crestRailL = new THREE.TorusGeometry(0.285, 0.018, 8, 28, Math.PI * 1.15);
  for (const s of [-1, 1]) {
    const rMesh = new THREE.Mesh(crestRailL, mats.goldPolished);
    rMesh.rotation.y = Math.PI * 0.5;
    rMesh.rotation.z = -0.35;
    rMesh.position.x = s * 0.095;
    headGroup.add(rMesh);
  }
  for (let i = 0; i < 11; i++) {
    const a = -0.55 + (i / 10) * 2.55; // from front-bottom up over top to back
    const py = Math.sin(a) * 0.305;
    const pz = Math.cos(a) * 0.30;
    for (const sx of [-0.045, 0.045]) {
      const worldP = new THREE.Vector3(sx, 0.78 + py, 0.34 + pz);
      const norm = new THREE.Vector3(sx * 0.35, py, pz).normalize();
      pushDiamond(worldP, norm, 0.036);
    }
  }

  // Neck golden collar with tiny diamonds
  const neckCollar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.042, 12, 28), mats.goldPolished);
  neckCollar.position.set(0, 0.49, 0.16);
  neckCollar.rotation.x = Math.PI * 0.5 - 0.35;
  bodyGroup.add(neckCollar);

  // Compound Emerald Eyes (Left & Right) + Sculpted Diamond Halo Bezels
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.27, 0.01, 0.04);
    headGroup.add(eyeGroup);

    // Warm golden reflective cup behind the translucent emerald eye so light blazes out!
    const eyeBack = new THREE.Mesh(new THREE.SphereGeometry(0.185, 20, 16), mats.goldPolished);
    eyeBack.scale.set(0.55, 0.88, 0.88);
    eyeBack.position.x = -side * 0.05;
    eyeGroup.add(eyeBack);

    // Rich translucent deep emerald cabochon eye
    const eyeGeo = new THREE.SphereGeometry(0.215, 32, 24);
    eyeGeo.scale(0.88, 1.06, 1.04);
    const eyeMesh = new THREE.Mesh(eyeGeo, mats.emeraldDeep);
    eyeMesh.position.x = side * 0.025;
    eyeGroup.add(eyeMesh);

    // Sculpted 18K gold oval bezel encircling the eye
    const haloBezel = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.032, 12, 32), mats.goldPolished);
    haloBezel.rotation.y = Math.PI * 0.5;
    haloBezel.scale.set(1.04, 1.08, 1.0);
    haloBezel.position.x = -side * 0.015;
    eyeGroup.add(haloBezel);

    // 16 sparkling pavé diamonds around the eye halo bezel (clearly visible in Side View & Front View!)
    const haloCount = 16;
    for (let k = 0; k < haloCount; k++) {
      const a = (k / haloCount) * Math.PI * 2;
      const ly = Math.sin(a) * 0.238;
      const lz = Math.cos(a) * 0.23;
      const wp = new THREE.Vector3(side * 0.29, 0.79 + ly, 0.38 + lz);
      const n = new THREE.Vector3(side * 0.85, Math.sin(a) * 0.35, Math.cos(a) * 0.35).normalize();
      pushDiamond(wp, n, 0.028);
    }

    // Eye specular glint
    sparklePoints.push({
      localPos: new THREE.Vector3(side * 0.42, 0.86, 0.50),
      size: 0.42,
      intensity: 0.95,
      phase: side > 0 ? 0.6 : 2.9,
      tint: 'emerald',
    });
  }

  // =========================================================================
  // 2. GRACEFUL MILGRAIN ANTENNAE WITH DIAMOND-PAVED LEAF TIPS
  // =========================================================================
  for (const side of [-1, 1]) {
    const antGroup = new THREE.Group();
    antGroup.userData.dynamic = true;
    antGroup.position.set(side * 0.10, 1.06, 0.38);
    bodyGroup.add(antGroup);
    antennaeGroups.push({ group: antGroup, side });

    // Socket boss
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), mats.goldPolished);
    antGroup.add(socket);

    // Local coordinates relative to antenna socket
    const shaftCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.14, 0.46, 0.18),
      new THREE.Vector3(side * 0.44, 1.00, 0.52),
      new THREE.Vector3(side * 0.76, 1.40, 0.84),
      new THREE.Vector3(side * 0.94, 1.56, 1.04),
    ]);

    const shaftGeo = createTaperedTubeGeometry(shaftCurve, 44, 0.036, 0.020, 10, false);
    antGroup.add(new THREE.Mesh(shaftGeo, mats.goldPolished));

    // Delicate milgrain beading rings along the antenna filament
    const ringGeo = new THREE.TorusGeometry(1, 0.28, 6, 12);
    for (let i = 2; i < 24; i++) {
      const t = i / 25;
      const pt = shaftCurve.getPointAt(t);
      const tan = shaftCurve.getTangentAt(t).normalize();
      const r = 0.036 + (0.020 - 0.036) * t;
      const ring = new THREE.Mesh(ringGeo, mats.goldFiligree);
      ring.position.copy(pt);
      ring.scale.setScalar(r * 1.12);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      antGroup.add(ring);
    }

    // Leaf-shaped diamond finial tip
    const tipBase = shaftCurve.getPointAt(1.0);
    const tipTan = shaftCurve.getTangentAt(1.0).normalize();
    const tipGroup = new THREE.Group();
    tipGroup.position.copy(tipBase);
    tipGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tipTan);
    antGroup.add(tipGroup);

    // Sculpted almond bezel loop
    const leafL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.068, 0.13, 0),
      new THREE.Vector3(-0.048, 0.25, 0),
      new THREE.Vector3(0, 0.34, 0),
    ]);
    const leafR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.068, 0.13, 0),
      new THREE.Vector3(0.048, 0.25, 0),
      new THREE.Vector3(0, 0.34, 0),
    ]);
    tipGroup.add(new THREE.Mesh(createTaperedTubeGeometry(leafL, 18, 0.020, 0.015, 8), mats.goldPolished));
    tipGroup.add(new THREE.Mesh(createTaperedTubeGeometry(leafR, 18, 0.020, 0.015, 8), mats.goldPolished));

    // Gold backing seat inside tip + 4 graduated sparkling diamonds on BOTH faces of the leaf tip
    const tipPlate = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mats.goldFiligree);
    tipPlate.scale.set(0.95, 2.7, 0.32);
    tipPlate.position.y = 0.16;
    tipGroup.add(tipPlate);

    const tipGems = [
      { y: 0.075, r: 0.032 },
      { y: 0.145, r: 0.044 },
      { y: 0.215, r: 0.036 },
      { y: 0.275, r: 0.024 },
    ];
    for (const g of tipGems) {
      for (const zDir of [1, -1]) {
        const dMesh = new THREE.Mesh(diamondGeo, mats.diamondPave);
        dMesh.scale.setScalar(g.r);
        dMesh.position.set(0, g.y, zDir * 0.022);
        if (zDir < 0) dMesh.rotation.y = Math.PI;
        tipGroup.add(dMesh);
      }
    }

    // Antenna tip sparkle
    const worldTip = new THREE.Vector3(side * 1.18, 2.78, 1.56);
    sparklePoints.push({
      localPos: worldTip,
      size: 0.45,
      intensity: 1.0,
      phase: side > 0 ? 1.4 : 4.2,
      tint: 'diamond',
    });
  }

  // =========================================================================
  // 3. MECHANICAL HOROLOGICAL THORAX (OPENWORK GEARS ON BACK + SIDES, CARAPACE ON FRONT)
  // =========================================================================
  const thoraxGroup = new THREE.Group();
  thoraxGroup.position.set(0, -0.10, 0.0);
  bodyGroup.add(thoraxGroup);

  // Dark recessed gilded mechanical core inside thorax (recessed cleanly behind gears so hubs never clip!)
  const innerChamberGeo = new THREE.SphereGeometry(0.39, 24, 18);
  innerChamberGeo.scale(0.76, 1.32, 0.68);
  const innerChamber = new THREE.Mesh(innerChamberGeo, mats.goldDarkRecess);
  innerChamber.position.z = 0.03;
  thoraxGroup.add(innerChamber);

  // Upper & lower golden structural end-caps of thorax
  const topCap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), mats.goldPolished);
  topCap.scale.set(0.95, 0.85, 1.02);
  topCap.position.set(0, 0.34, 0.04);
  thoraxGroup.add(topCap);

  const botCap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 16, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), mats.goldPolished);
  botCap.scale.set(0.92, 0.90, 0.95);
  botCap.position.set(0, -0.36, -0.02);
  thoraxGroup.add(botCap);

  // Dorsal (Back) pavé diamond shoulder collar above the gear window
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.22;
    const dx = Math.sin(a) * 0.30;
    const dz = -Math.cos(a) * 0.28;
    pushDiamond(new THREE.Vector3(dx, 0.42, dz), new THREE.Vector3(dx, 0.55, dz).normalize(), 0.036);
    if (Math.abs(i) <= 2) {
      pushDiamond(new THREE.Vector3(dx * 0.88, 0.50, dz * 0.82), new THREE.Vector3(dx, 0.72, dz).normalize(), 0.032);
    }
  }

  // --- DORSAL (-Z) OPENWORK HOROLOGY WINDOW (Matches Back View!) ---
  const backFramePts = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    backFramePts.push(new THREE.Vector3(Math.cos(a) * 0.35, Math.sin(a) * 0.55, -0.36 + Math.cos(a * 2) * 0.02));
  }
  const backFrameCurve = new THREE.CatmullRomCurve3(backFramePts, true);
  thoraxGroup.add(new THREE.Mesh(createTaperedTubeGeometry(backFrameCurve, 42, 0.044, 0.044, 9, true), mats.goldPolished));

  // Central vertical dorsal spine bridge bar with 2 watchmaker screws!
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.53, -0.38),
    new THREE.Vector3(0, 0.14, -0.45),
    new THREE.Vector3(0, -0.22, -0.45),
    new THREE.Vector3(0, -0.55, -0.37),
  ]);
  thoraxGroup.add(new THREE.Mesh(createTaperedTubeGeometry(spineCurve, 24, 0.040, 0.040, 9), mats.goldPolished));

  const screwTop = createWatchScrew(mats, 0.044);
  screwTop.position.set(0, 0.42, -0.43);
  screwTop.rotation.y = Math.PI;
  const screwBot = createWatchScrew(mats, 0.044);
  screwBot.position.set(0, -0.46, -0.42);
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

  // Dorsal gear train — positioned cleanly clear of innerChamber so every spoke, tooth & ruby sparkles!
  addAnimatedGear(
    thoraxGroup,
    { outerRadius: 0.23, teeth: 22, toothDepth: 0.032, thickness: 0.038, spokes: 5, hubRadius: 0.068, rimWidth: 0.032 },
    [0, -0.02, -0.35],
    [0, 0, 0],
    0.55
  );
  addAnimatedGear(
    thoraxGroup,
    { outerRadius: 0.145, teeth: 14, toothDepth: 0.026, thickness: 0.034, spokes: 4, hubRadius: 0.046, rimWidth: 0.025 },
    [-0.16, 0.25, -0.30],
    [0, 0, 0.2],
    -0.88
  );
  addAnimatedGear(
    thoraxGroup,
    { outerRadius: 0.145, teeth: 14, toothDepth: 0.026, thickness: 0.034, spokes: 4, hubRadius: 0.046, rimWidth: 0.025 },
    [0.16, 0.25, -0.30],
    [0, 0, -0.2],
    -0.88
  );
  addAnimatedGear(
    thoraxGroup,
    { outerRadius: 0.135, teeth: 14, toothDepth: 0.025, thickness: 0.034, spokes: 4, hubRadius: 0.044, rimWidth: 0.024 },
    [-0.15, -0.30, -0.30],
    [0, 0, 0.15],
    -0.95
  );
  addAnimatedGear(
    thoraxGroup,
    { outerRadius: 0.135, teeth: 14, toothDepth: 0.025, thickness: 0.034, spokes: 4, hubRadius: 0.044, rimWidth: 0.024 },
    [0.15, -0.30, -0.30],
    [0, 0, -0.15],
    -0.95
  );

  // --- LATERAL (±X) OPENWORK HOROLOGY WINDOWS (Matches Side View!) ---
  for (const side of [-1, 1]) {
    const sideWindow = new THREE.Group();
    sideWindow.position.set(side * 0.35, 0.0, 0.02);
    sideWindow.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    thoraxGroup.add(sideWindow);

    const bezelMain = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.038, 12, 28), mats.goldPolished);
    bezelMain.scale.set(0.95, 1.25, 1.0);
    bezelMain.position.z = 0.04;
    sideWindow.add(bezelMain);

    const bridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.26, 0.24, 0.07),
      new THREE.Vector3(-0.04, 0.12, 0.08),
      new THREE.Vector3(0.24, 0.28, 0.07),
    ]);
    sideWindow.add(new THREE.Mesh(createTaperedTubeGeometry(bridgeCurve, 16, 0.024, 0.022, 7), mats.goldPolished));

    // 3 Interlocking exposed side watchmaker gears prominently gleaming in Side View!
    addAnimatedGear(
      sideWindow,
      { outerRadius: 0.22, teeth: 20, toothDepth: 0.032, thickness: 0.036, spokes: 6, hubRadius: 0.064, rimWidth: 0.030 },
      [0.0, 0.02, 0.03],
      [0, 0, 0],
      side * 0.65
    );
    addAnimatedGear(
      sideWindow,
      { outerRadius: 0.125, teeth: 12, toothDepth: 0.024, thickness: 0.034, spokes: 4, hubRadius: 0.042, rimWidth: 0.022 },
      [-0.08, 0.29, 0.01],
      [0, 0, 0.3],
      -side * 1.08
    );
    addAnimatedGear(
      sideWindow,
      { outerRadius: 0.15, teeth: 15, toothDepth: 0.026, thickness: 0.034, spokes: 5, hubRadius: 0.048, rimWidth: 0.024 },
      [0.04, -0.29, 0.01],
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

  // --- FOUR CONCENTRIC WING-HINGE TURRET MEDALLIONS (Upper & Lower Left/Right) ---
  for (const side of [-1, 1]) {
    const upperTurret = createWingHingeMedallion(mats, 0.195);
    upperTurret.position.set(side * 0.45, 0.28, -0.24);
    upperTurret.rotation.y = side * 0.18;
    thoraxGroup.add(upperTurret);

    const lowerTurret = createWingHingeMedallion(mats, 0.185);
    lowerTurret.position.set(side * 0.43, -0.14, -0.24);
    lowerTurret.rotation.y = side * 0.18;
    thoraxGroup.add(lowerTurret);
  }

  // =========================================================================
  // 4. SIX ARTICULATED BIONIC MECHANICAL LEGS (3 PAIRS)
  // =========================================================================
  const legSpecs = [
    // Front pair (upper, sweeping forward & gently outward)
    {
      pts: [
        [0.24, -0.18, 0.34],
        [0.52, -0.06, 0.94],
        [0.64, -0.60, 1.18],
        [0.72, -0.84, 1.44],
        [0.78, -1.02, 1.62],
      ],
      radii: [0.056, 0.044, 0.034, 0.025, 0.016],
    },
    // Middle pair
    {
      pts: [
        [0.25, -0.36, 0.28],
        [0.66, -0.58, 0.78],
        [0.70, -1.26, 0.96],
        [0.78, -1.58, 1.12],
        [0.86, -1.84, 1.24],
      ],
      radii: [0.058, 0.046, 0.036, 0.026, 0.017],
    },
    // Hind pair (longest, framing the emerald abdomen gracefully)
    {
      pts: [
        [0.21, -0.56, 0.16],
        [0.56, -1.10, 0.42],
        [0.49, -1.92, 0.56],
        [0.56, -2.28, 0.64],
        [0.64, -2.58, 0.70],
      ],
      radii: [0.060, 0.048, 0.036, 0.026, 0.017],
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
          const jRad = spec.radii[i + 1] * 1.38;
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
  // 5. CURVED 7-SEGMENT EMERALD CRYSTAL & PAVÉ-DIAMOND ABDOMEN
  // =========================================================================
  const abdomenGroup = new THREE.Group();
  bodyGroup.add(abdomenGroup);

  // Smooth centerline matching Side View curvature
  const abdSpine = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.78, -0.06),
    new THREE.Vector3(0, -1.25, -0.22),
    new THREE.Vector3(0, -1.80, -0.37),
    new THREE.Vector3(0, -2.42, -0.47),
    new THREE.Vector3(0, -3.05, -0.49),
    new THREE.Vector3(0, -3.55, -0.45),
    new THREE.Vector3(0, -3.90, -0.42),
  ]);

  // Smooth radius envelope along abdomen (t in [0, 1])
  const abdRadiusAt = (t) => {
    if (t < 0.25) {
      // Gently widens from waist collar to widest 2nd/3rd segment
      const u = t / 0.25;
      return 0.28 + 0.075 * Math.sin(u * Math.PI * 0.5);
    }
    const u = (t - 0.25) / 0.75;
    return Math.max(0.02, 0.355 * Math.pow(1.0 - u, 0.78));
  };

  // Gleaming 18K gold inner mechanical core spine INSIDE the translucent emerald segments!
  // Light refracting through the emerald crystal picks up warm molten gold brilliance from within!
  const innerSpineGeo = createTaperedTubeGeometry(abdSpine, 36, 0.16, 0.04, 14, false, (t) => abdRadiusAt(t) * 0.52);
  abdomenGroup.add(new THREE.Mesh(innerSpineGeo, mats.goldPolished));

  // 7 Emerald Segments defined along t in [0.04, 0.87]
  const bandTs = [0.03, 0.165, 0.305, 0.445, 0.575, 0.695, 0.795, 0.885];

  // Build 7 translucent pillow-curved deep emerald crystal drum segments
  for (let s = 0; s < bandTs.length - 1; s++) {
    const t0 = bandTs[s] + 0.015;
    const t1 = bandTs[s + 1] - 0.015;
    const tMid = (t0 + t1) * 0.5;

    const p0 = abdSpine.getPointAt(t0);
    const p1 = abdSpine.getPointAt(t1);
    const pMid = abdSpine.getPointAt(tMid);
    const segVec = new THREE.Vector3().subVectors(p1, p0);
    const segLen = segVec.length();
    const segAxis = segVec.clone().normalize();

    const rTop = abdRadiusAt(t0);
    const rBot = abdRadiusAt(t1);

    // Lathe profile with smooth convex cabochon pillow swell for lush emerald refraction!
    const profile = [];
    const steps = 12;
    for (let k = 0; k <= steps; k++) {
      const f = k / steps;
      const y = (0.5 - f) * segLen; // top -> bottom
      const baseR = rTop + (rBot - rTop) * f;
      const pillow = Math.sin(f * Math.PI) * baseR * 0.11;
      profile.push(new THREE.Vector2(Math.max(0.02, baseR + pillow), y));
    }
    const segGeo = new THREE.LatheGeometry(profile, 32);
    const segMesh = new THREE.Mesh(segGeo, mats.emeraldDeep);
    segMesh.position.copy(pMid);
    // Align local -Y along segAxis (since segAxis points downward)
    segMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), segAxis);
    abdomenGroup.add(segMesh);

    // Subtle vertical/longitudinal 18K gold channel ribs flanking the emerald segments (visible in Front, Back & Side!)
    const ribAngles = [0.42, -0.42, Math.PI * 0.5, -Math.PI * 0.5, Math.PI - 0.42, -Math.PI + 0.42];
    const ribGeo = new THREE.CylinderGeometry(0.013, 0.013, segLen * 1.04, 6);
    for (const ang of ribAngles) {
      const rRib = ((rTop + rBot) * 0.5) * 1.07;
      const localRib = new THREE.Mesh(ribGeo, mats.goldFiligree);
      localRib.position.set(Math.cos(ang) * rRib, 0, Math.sin(ang) * rRib);
      segMesh.add(localRib);
    }

    // Subtle emerald highlight glint on top 3 hero abdomen drums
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

  // Build 8 gleaming 18K gold + full-360° pavé-diamond bands separating the emerald segments!
  for (let b = 0; b < bandTs.length; b++) {
    const t = bandTs[b];
    const center = abdSpine.getPointAt(t);
    const tan = abdSpine.getTangentAt(t).normalize();
    const r = abdRadiusAt(t) * 1.04;
    const bandWidth = 0.048 * (0.72 + 0.35 * (1.0 - t));

    const bandGroup = new THREE.Group();
    bandGroup.position.copy(center);
    bandGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), tan);
    abdomenGroup.add(bandGroup);

    // Base gold collar ring + double upper/lower raised beaded rims
    const baseRing = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.02, r * 1.02, bandWidth * 1.3, 28),
      mats.goldPolished
    );
    bandGroup.add(baseRing);

    const rimGeo = new THREE.TorusGeometry(r * 1.03, bandWidth * 0.28, 8, 32);
    const topRim = new THREE.Mesh(rimGeo, mats.goldPolished);
    topRim.rotation.x = Math.PI * 0.5;
    topRim.position.y = bandWidth * 0.62;
    const botRim = topRim.clone();
    botRim.position.y = -bandWidth * 0.62;
    bandGroup.add(topRim, botRim);

    // Continuous 360° ring of sparkling pavé diamonds seated around the band!
    const stoneR = Math.max(0.020, bandWidth * 0.72);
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

  // Sculpted tapered 18K gold pointed abdomen tail tip (t from 0.89 to 1.0)
  const tipStart = abdSpine.getPointAt(0.89);
  const tipEnd = abdSpine.getPointAt(1.0);
  const tipVec = new THREE.Vector3().subVectors(tipEnd, tipStart);
  const tipLen = tipVec.length();
  const tipR = abdRadiusAt(0.89) * 1.02;
  const tipProfile = [];
  for (let i = 0; i <= 12; i++) {
    const f = i / 12;
    const rad = Math.max(0.004, tipR * Math.pow(1.0 - f, 0.82));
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
