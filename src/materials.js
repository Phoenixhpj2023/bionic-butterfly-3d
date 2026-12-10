import * as THREE from 'three';

/**
 * Generates an O(9) tiled procedural crystalline facet + emerald silk ("jardin") normal map
 * so translucent green crystals refract light organically like real hand-cut Colombian emerald.
 */
function createCrystalNormalTexture(size = 128, crystalGrain = false) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  const hash = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };

  const cellCount = crystalGrain ? 20 : 8;
  const grid = new Array(cellCount * cellCount);
  for (let cy = 0; cy < cellCount; cy++) {
    for (let cx = 0; cx < cellCount; cx++) {
      grid[cy * cellCount + cx] = {
        fx: 0.15 + 0.7 * hash(cx + 1.3, cy + 7.1),
        fy: 0.15 + 0.7 * hash(cx + 9.7, cy + 2.9),
        nx: (hash(cx * 3.1, cy * 5.7) - 0.5) * 2.0,
        ny: (hash(cx * 7.3, cy * 2.3) - 0.5) * 2.0,
      };
    }
  }

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const gy = v * cellCount;
    const iy = Math.floor(gy);
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const gx = u * cellCount;
      const ix = Math.floor(gx);

      let minDist = 999;
      let best = grid[0];
      for (let dy = -1; dy <= 1; dy++) {
        const nyCell = (iy + dy + cellCount) % cellCount;
        for (let dx = -1; dx <= 1; dx++) {
          const nxCell = (ix + dx + cellCount) % cellCount;
          const pt = grid[nyCell * cellCount + nxCell];
          const px = ix + dx + pt.fx;
          const py = iy + dy + pt.fy;
          const ddx = gx - px;
          const ddy = gy - py;
          const d = ddx * ddx + ddy * ddy;
          if (d < minDist) {
            minDist = d;
            best = pt;
          }
        }
      }

      const silk = Math.sin((u * 14 + v * 6) * Math.PI) * 0.16 + Math.cos((u * 8 - v * 16) * Math.PI) * 0.11;
      const strength = crystalGrain ? 0.62 : 0.20;
      const nx = best.nx * strength + silk * (crystalGrain ? 0.10 : 0.18);
      const ny = best.ny * strength - silk * (crystalGrain ? 0.10 : 0.15);
      const nz = Math.sqrt(Math.max(0.01, 1.0 - nx * nx - ny * ny));

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(crystalGrain ? 3.5 : 1.6, crystalGrain ? 3.5 : 1.6);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a fine satin brushed gold roughness map for horological watchmaker bridges & gears.
 */
function createBrushedRoughnessTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#424242';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const n = Math.sin(y * 1.9) * 14 + Math.cos(y * 4.7) * 10;
    const v = Math.max(22, Math.min(90, Math.round(52 + n)));
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a high-contrast Parisian Haute Joaillerie light-box studio environment map
 * with crisp dark negative-fill reflectors (critical for liquid 18K gold & diamond facet contrast!)
 * paired with intense champagne softboxes and pinpoint HDR diamond sparkle kickers.
 */
export function createJewelryStudioEnv(renderer, mood = 'midnight') {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  const isVendome = mood === 'vendome';
  const isBacklit = mood === 'backlit';

  // Deep high-contrast studio enclosure (negative fill gives gold & diamonds sculpted dark-vs-light contrast!)
  const shellGeo = new THREE.SphereGeometry(32, 28, 20);
  const shellMat = new THREE.MeshBasicMaterial({
    color: isVendome ? new THREE.Color('#2d251b') : isBacklit ? new THREE.Color('#020d08') : new THREE.Color('#040c09'),
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(shellGeo, shellMat));

  const addPanel = (color, intensity, pos, lookAt, w, h) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
  };

  const addKickerDisc = (color, intensity, pos, radius) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 14), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  };

  // Primary overhead warm champagne softbox
  addPanel('#fff5de', isVendome ? 7.5 : 9.5, [0, 18, 6], [0, 0, 0], 16, 7);

  // Crisp left-front key strip light elevated slightly so crystal bevels blaze while flat centers stay rich emerald!
  addPanel('#fffaf0', isVendome ? 8.2 : 10.5, [-14, 12, 13], [0, 0, 0], 4.4, 18);

  // Right-front champagne fill strip
  addPanel('#ffe2ad', isVendome ? 6.5 : 7.8, [15, 9, 12], [0, 0, 0], 4.2, 16);

  // Sculpted dark negative-fill cards (gives diamonds "hearts & arrows" contrast and 18K gold warm depth!)
  addPanel('#0a0806', 1.0, [-7, -2, 16], [0, 0, 0], 4.5, 14);
  addPanel('#0a0806', 1.0, [8, 1, 15], [0, 0, 0], 4.5, 14);

  // Rear crisp rim softboxes (ignites crystal bevel edges & dorsal watchmaker gears!)
  addPanel('#eafff5', isBacklit ? 16.0 : 9.5, [-14, 6, -15], [0, 0, 0], 5.5, 18);
  addPanel('#fff1d0', isBacklit ? 13.0 : 8.5, [14, -2, -15], [0, 0, 0], 5.5, 18);

  // Luminous backlit emerald-mint radiance panel behind butterfly so translucent crystals GLOW from within!
  addPanel('#36f296', isBacklit ? 11.5 : 4.2, [0, -1, -19], [0, 0, 0], 22, 20);

  // Warm gold floor bounce panel
  addPanel('#d4aa60', isVendome ? 4.2 : 2.6, [0, -17, 5], [0, 0, 0], 22, 16);

  // High-HDR pinpoint diamond fire kickers (razor-sharp reflections on flat diamond facets!)
  const kickers = [
    ['#ffffff', 34, [-9, 13, 14], 0.95],
    ['#fff7e2', 30, [10, 14, 12], 0.9],
    ['#e6f7ff', 32, [2, 16, 15], 0.85],
    ['#ffffff', 28, [-16, 2, 8], 0.9],
    ['#fff0c8', 30, [17, 8, 4], 0.9],
    ['#dcffe8', 26, [-7, -8, 16], 0.8],
    ['#ffffff', 28, [8, -7, 15], 0.8],
    ['#ffffff', 32, [0, 11, -16], 1.0],
    ['#e4fff0', 26, [-12, 11, -11], 0.85],
    ['#fff4d8', 26, [13, 10, -11], 0.85],
    ['#ffffff', 28, [-3, 5, 17], 0.7],
    ['#fff8e6', 28, [5, -2, 17], 0.7],
  ];
  for (const [col, inten, pos, rad] of kickers) {
    addKickerDisc(col, inten, pos, rad);
  }

  const rt = pmrem.fromScene(envScene, 0.010);
  pmrem.dispose();
  return rt.texture;
}

/**
 * Creates the calibrated High-Jewelry PBR Material Library with true Beer-Lambert translucent
 * green crystal refraction (zero chalky emissive wash!) and VVS1 high-contrast diamond brilliance.
 */
export function createJewelryMaterials() {
  const crystalNormal = createCrystalNormalTexture(128, false);
  const frostedNormal = createCrystalNormalTexture(128, true);
  const brushedRough = createBrushedRoughnessTexture(128);

  // 1. 18K Haute Joaillerie Mirror-Polished Champagne-Yellow Gold
  const goldPolished = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e6bc65'),
    metalness: 0.98,
    roughness: 0.14,
    clearcoat: 0.35,
    clearcoatRoughness: 0.09,
    reflectivity: 1.0,
    envMapIntensity: 1.45,
  });

  // 2. 18K Warm Filigree Gold (scrollwork, bezels, fine botanical ribs)
  const goldFiligree = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ddb056'),
    metalness: 0.97,
    roughness: 0.17,
    clearcoat: 0.25,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.4,
  });

  // 3. Satin-Brushed Horological Gold (watchmaker gears & bridges)
  const goldHorology = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d8a84e'),
    metalness: 0.96,
    roughness: 0.22,
    roughnessMap: brushedRough,
    clearcoat: 0.2,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.45,
  });

  // 4. Deep Antique Bronze-Obsidian Recessed Thorax Chamber Lining
  const goldDarkRecess = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1c1409'),
    metalness: 0.88,
    roughness: 0.45,
    envMapIntensity: 0.65,
  });

  // 5. Deep Royal Colombian Translucent Emerald Crystal
  // Vivid emerald crystal refracting the luminous studio backdrop with rich Beer-Lambert volume depth!
  const emeraldDeep = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1fd472'),
    attenuationColor: new THREE.Color('#004d24'),
    attenuationDistance: 0.36,
    transmission: 0.89,
    ior: 1.58,
    thickness: 0.92,
    roughness: 0.035,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    specularIntensity: 1.25,
    specularColor: new THREE.Color('#d6ffe6'),
    normalMap: crystalNormal,
    normalScale: new THREE.Vector2(0.055, 0.055),
    emissive: new THREE.Color('#022e16'),
    emissiveIntensity: 0.18,
    envMapIntensity: 1.75,
    side: THREE.DoubleSide,
  });

  // 6. Luminous Translucent Pale Celadon / Mint Crystal (inner botanical wing petals)
  // Translucent water-clear seafoam-emerald glass with delicate pearlescent iridescence!
  const emeraldPale = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#8ff2bc'),
    attenuationColor: new THREE.Color('#11944c'),
    attenuationDistance: 0.62,
    transmission: 0.90,
    ior: 1.56,
    thickness: 0.56,
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    iridescence: 0.24,
    iridescenceIOR: 1.38,
    specularIntensity: 1.15,
    specularColor: new THREE.Color('#ebfff3'),
    normalMap: crystalNormal,
    normalScale: new THREE.Vector2(0.07, 0.07),
    emissive: new THREE.Color('#083d22'),
    emissiveIntensity: 0.12,
    envMapIntensity: 1.65,
    side: THREE.DoubleSide,
  });

  // 7. Frosted Sparkling Mint-Quartz Crystal (crystalline arches crowning the hindwing emerald border)
  const emeraldFrosted = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c8f7dc'),
    attenuationColor: new THREE.Color('#2fb86f'),
    attenuationDistance: 0.72,
    transmission: 0.76,
    ior: 1.55,
    thickness: 0.42,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    iridescence: 0.36,
    iridescenceIOR: 1.5,
    specularIntensity: 1.3,
    specularColor: new THREE.Color('#ffffff'),
    normalMap: frostedNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    emissive: new THREE.Color('#0d3b24'),
    emissiveIntensity: 0.10,
    envMapIntensity: 1.85,
    side: THREE.DoubleSide,
  });

  // 8. Pear-Cut Faceted Swallowtail Emerald (razor-sharp planar emerald facets & chromatic fire!)
  const emeraldFaceted = emeraldDeep.clone();
  emeraldFaceted.flatShading = true;
  emeraldFaceted.roughness = 0.02;
  emeraldFaceted.dispersion = 0.14;
  emeraldFaceted.thickness = 1.05;
  emeraldFaceted.attenuationDistance = 0.34;
  emeraldFaceted.envMapIntensity = 2.2;
  emeraldFaceted.emissive = new THREE.Color('#034221');
  emeraldFaceted.emissiveIntensity = 0.25;

  // 9. Pavé Brilliant-Cut Diamonds (high-contrast crisp flat facets + prismatic rainbow fire!)
  const diamondPave = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eef6ff'),
    metalness: 0.28,
    roughness: 0.012,
    ior: 2.417,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.008,
    iridescence: 0.95,
    iridescenceIOR: 2.2,
    iridescenceThicknessMinimum: 160,
    iridescenceThicknessMaximum: 560,
    specularIntensity: 1.8,
    specularColor: new THREE.Color('#ffffff'),
    emissive: new THREE.Color('#0a1018'),
    emissiveIntensity: 0.12,
    envMapIntensity: 2.8,
    flatShading: true,
  });

  // 10. Hero Solitaire VVS1 Brilliant-Cut Diamonds (crisp hearts-and-arrows facet brilliance + rainbow fire!)
  const diamondSolitaire = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f4faff'),
    metalness: 0.24,
    roughness: 0.008,
    ior: 2.417,
    transmission: 0.35,
    thickness: 0.65,
    dispersion: 0.68,
    attenuationColor: new THREE.Color('#eef7ff'),
    attenuationDistance: 1.6,
    clearcoat: 1.0,
    clearcoatRoughness: 0.005,
    iridescence: 1.0,
    iridescenceIOR: 2.3,
    iridescenceThicknessMinimum: 180,
    iridescenceThicknessMaximum: 620,
    specularIntensity: 2.0,
    specularColor: new THREE.Color('#ffffff'),
    emissive: new THREE.Color('#0c1420'),
    emissiveIntensity: 0.10,
    envMapIntensity: 3.1,
    flatShading: true,
  });

  // 11. Horological Ruby Pivot Jewels
  const rubyPivot = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f5195e'),
    attenuationColor: new THREE.Color('#7a0024'),
    attenuationDistance: 0.22,
    transmission: 0.70,
    ior: 1.77,
    thickness: 0.25,
    roughness: 0.03,
    clearcoat: 1.0,
    emissive: new THREE.Color('#3a0014'),
    emissiveIntensity: 0.32,
    envMapIntensity: 1.8,
  });

  // 12. Mirror-Polished White-Gold / Rhodium Seat behind solitaire diamonds
  const rhodiumSeat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d0dae6'),
    metalness: 1.0,
    roughness: 0.06,
    envMapIntensity: 2.0,
  });

  return {
    goldPolished,
    goldFiligree,
    goldHorology,
    goldDarkRecess,
    emeraldDeep,
    emeraldPale,
    emeraldFrosted,
    emeraldFaceted,
    diamondPave,
    diamondSolitaire,
    rubyPivot,
    rhodiumSeat,
  };
}
