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
export function createJewelryStudioEnv(renderer, mood = 'midnight', edition = 'emerald') {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  const isSky = mood === 'sky';
  const isVendome = mood === 'vendome';
  const isBacklit = mood === 'backlit';
  const isAmber = edition === 'amber';

  // Deep high-contrast studio enclosure (negative fill gives gold & diamonds sculpted dark-vs-light contrast!)
  const shellGeo = new THREE.SphereGeometry(32, 28, 20);
  const shellColor = isSky
    ? isAmber ? '#2a1c28' : '#13263d'
    : isVendome
      ? isAmber ? '#18100c' : '#14100b'
      : isBacklit
        ? isAmber ? '#140803' : '#020d08'
        : isAmber ? '#110905' : '#040c09';
  const shellMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(shellColor),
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

  // Primary overhead softbox / open sky zenith light
  addPanel(
    isSky ? (isAmber ? '#ffe9df' : '#edf6ff') : (isAmber ? '#fff5f4' : '#fff6e4'),
    isSky ? 8.6 : isVendome ? 7.2 : 9.6,
    [0, 18, 6],
    [0, 0, 0],
    15,
    7.0
  );

  // Crisp left-front key strip light
  addPanel(isAmber ? '#fff8f8' : '#fffcf5', isSky ? 9.4 : isVendome ? 7.8 : 10.6, [-14, 12, 13], [0, 0, 0], 4.6, 17);

  // Right-front champagne / delicate blush-rose fill strip
  addPanel(isAmber ? '#ffe4e0' : '#ffe6b8', isSky ? 7.6 : isVendome ? 6.2 : 8.0, [15, 9, 12], [0, 0, 0], 4.4, 15);

  // Sculpted dark negative-fill velvet flags on BOTH front (+Z) and back (-Z):
  // Essential Cartier/VCA lightbox technique — gives 18K gold / rose-gold liquid sculptural contrast and
  // keeps dorsal watchmaker gears tack-sharp with zero blown-out reflection fog!
  addPanel('#0a0706', 1.0, [-7, -2, 16], [0, 0, 0], 5.0, 15);
  addPanel('#0a0706', 1.0, [8, 1, 15], [0, 0, 0], 5.0, 15);
  addPanel('#0a0706', 1.0, [-6, -1, -16], [0, 0, 0], 5.2, 15);
  addPanel('#0a0706', 1.0, [6.5, 1.5, -16], [0, 0, 0], 5.2, 15);

  // Rear crisp flanking rim softboxes (radiant sunlit backlighting in sky flight!)
  addPanel(isAmber ? '#fff1e4' : '#fff7e6', isSky ? 13.0 : isBacklit ? 14.5 : 8.4, [-15, 8, -14], [0, 0, 0], 5.4, 16);
  addPanel(isAmber ? '#ffe6dc' : '#f2f9ff', isSky ? 9.5 : isBacklit ? 12.0 : 7.8, [15, 4, -14], [0, 0, 0], 4.8, 16);

  // Balanced rear soft studio panel (keeps dorsal horology bright & crisp without flat glare!)
  addPanel(isAmber ? '#fff6f4' : '#f5fffa', isSky ? 4.2 : isBacklit ? 7.5 : 2.1, [0, -1, -21], [0, 0, 0], 17, 15);

  // Lateral (+X / -X) champagne studio softboxes so lateral thorax watchmaker gears gleam brightly in Side View!
  addPanel(isAmber ? '#fff1ee' : '#fff3d6', isVendome ? 5.8 : 7.2, [20, 2.5, 2.0], [0, 0, 0], 12, 13);
  addPanel(isAmber ? '#fff1ee' : '#fff3d6', isVendome ? 5.8 : 7.2, [-20, 2.5, 2.0], [0, 0, 0], 12, 13);

  // Warm antique-gold / sunlit cloud-sea bounce panel underneath
  addPanel(
    isSky ? (isAmber ? '#f2baa8' : '#d8eaf8') : (isAmber ? '#e0a5a0' : '#d4a654'),
    isSky ? 4.2 : isVendome ? 3.2 : 2.8,
    [0, -17, 5],
    [0, 0, 0],
    18,
    14
  );

  // Radiant sun disc kicker aligned with the sky sun direction when flying through clouds!
  if (isSky) {
    addKickerDisc(isAmber ? '#ffdca8' : '#fff6dc', 26, [-9.5, 8.5, -21.5], 3.2);
  }

  // High-HDR pinpoint diamond fire kickers (razor-sharp reflections on flat diamond facets!)
  const kickers = [
    ['#ffffff', 32, [-9, 13, 14], 0.9],
    ['#fff7e2', 28, [10, 14, 12], 0.85],
    ['#e6f7ff', 30, [2, 16, 15], 0.8],
    ['#ffffff', 26, [-16, 2, 8], 0.85],
    ['#fff0c8', 28, [17, 8, 4], 0.85],
    ['#e8fff5', 24, [-7, -8, 16], 0.75],
    ['#ffffff', 26, [8, -7, 15], 0.75],
    ['#ffffff', 24, [0, 12, -16], 0.85],
    ['#fff6e4', 22, [-12, 11, -11], 0.8],
    ['#fff4d8', 22, [13, 10, -11], 0.8],
    ['#ffffff', 26, [-3, 5, 17], 0.65],
    ['#fff8e6', 26, [5, -2, 17], 0.65],
  ];
  for (const [col, inten, pos, rad] of kickers) {
    addKickerDisc(col, inten, pos, rad);
  }

  const rt = pmrem.fromScene(envScene, 0.010);
  pmrem.dispose();
  return rt.texture;
}

/**
 * Enhances flat-faceted brilliant-cut diamonds with crisp GIA VVS1 internal total-internal-reflection
 * facet contrast ("hearts & arrows" deep icy charcoal vs blinding-white facets) and spectral rainbow fire!
 */
function enhanceDiamondBrilliance(mat, fireStrength = 0.45) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <tonemapping_fragment>',
      /* glsl */ `
      {
        vec3 nView = normalize(normal);
        vec3 vDir = normalize(vViewPosition);
        // Discrete per-facet orientation hash produces razor-sharp alternating platinum-charcoal / mirror-white diamond facets!
        float ndv = clamp(dot(nView, vDir), 0.0, 1.0);
        float facetAngle = atan(nView.y, nView.x);
        float crownWave = sin(facetAngle * 8.0 + floor(ndv * 6.0) * 1.9 + ndv * 9.0);
        float pavilionWave = cos(facetAngle * 12.0 - ndv * 15.0);
        float facetVal = 0.5 + 0.35 * crownWave + 0.15 * pavilionWave;
        // True colorless GIA D-color VVS1 contrast: crisp dark silver-charcoal facets (0.28) vs blazing white (1.68)
        float crispCut = mix(0.28, 1.68, smoothstep(0.26, 0.74, facetVal));

        // Delicate balanced RGB prismatic dispersion fire on steep crown & star facets (zero blue wash!)
        vec3 rDir = reflect(-vDir, nView);
        float dispR = pow(max(0.0, sin(rDir.x * 14.0 + rDir.y * 10.0 + 0.0)), 10.0);
        float dispG = pow(max(0.0, sin(rDir.x * 14.5 + rDir.y * 10.3 + 0.95)), 10.0);
        float dispB = pow(max(0.0, sin(rDir.x * 15.1 + rDir.y * 10.7 + 1.95)), 10.0);
        vec3 rainbowFire = vec3(dispR * 1.08, dispG * 1.02, dispB * 1.06) * ${fireStrength.toFixed(2)} * (0.28 + 0.72 * (1.0 - ndv));

        // Crisp neutral-white star scintillation on bright table/bezel facets
        float glint = pow(max(0.0, abs(sin(dot(nView, vec3(0.45, 0.72, 0.52)) * 10.5))), 12.0) * 1.05 * smoothstep(0.42, 0.78, facetVal);

        // Pure colorless D-color diamond luminance (keeps pavé rails dazzling sparkling white from every distance!)
        vec3 baseVal = mix(vec3(0.95, 0.97, 1.0), vec3(1.0), smoothstep(0.2, 0.7, facetVal));
        gl_FragColor.rgb = gl_FragColor.rgb * crispCut * baseVal + rainbowFire + vec3(glint);
      }
      #include <tonemapping_fragment>
      `
    );
  };
  mat.customProgramCacheKey = () => `diamond_brilliance_v3_${fireStrength}`;
}

/**
 * Creates the calibrated High-Jewelry PBR Material Library with sculpted 3D domed emerald cabochons,
 * root-to-tip botanical celadon crystal gradients, pure 18K Parisian gold, and high-fire cut diamonds.
 */
export function createJewelryMaterials() {
  const crystalNormal = createCrystalNormalTexture(128, false);
  const frostedNormal = createCrystalNormalTexture(128, true);
  const brushedRough = createBrushedRoughnessTexture(128);

  // 1. 18K Haute Joaillerie Mirror-Polished Champagne-Yellow Gold (rich Vendôme luster!)
  const goldPolished = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dfae50'),
    metalness: 0.98,
    roughness: 0.14,
    clearcoat: 0.35,
    clearcoatRoughness: 0.09,
    reflectivity: 1.0,
    envMapIntensity: 1.45,
  });

  // 2. 18K Warm Filigree Gold (scrollwork, bezels, fine botanical ribs)
  const goldFiligree = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d49e42'),
    metalness: 0.97,
    roughness: 0.17,
    clearcoat: 0.25,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.4,
  });

  // 3. Satin-Brushed Horological Gold (watchmaker gears & bridges)
  const goldHorology = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dfa94c'),
    metalness: 0.90,
    roughness: 0.27,
    roughnessMap: brushedRough,
    clearcoat: 0.24,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.58,
  });

  // 4. Deep Antique Bronze-Obsidian Recessed Thorax Chamber Lining
  const goldDarkRecess = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#160e05'),
    metalness: 0.78,
    roughness: 0.54,
    envMapIntensity: 0.35,
  });

  // 5. Deep Royal Colombian Muzo Translucent Emerald Cabochon Crystal (pure vibrant emerald, zero olive cast!)
  const emeraldDeep = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#00c462'),
    attenuationColor: new THREE.Color('#004020'),
    attenuationDistance: 0.24,
    transmission: 0.86,
    ior: 1.58,
    thickness: 1.0,
    roughness: 0.028,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.022,
    specularIntensity: 1.48,
    specularColor: new THREE.Color('#dcfff0'),
    normalMap: crystalNormal,
    normalScale: new THREE.Vector2(0.028, 0.028),
    emissive: new THREE.Color('#00381b'),
    emissiveIntensity: 0.20,
    envMapIntensity: 1.78,
    side: THREE.DoubleSide,
  });

  // Dedicated vertex-colored clone for sculpted 3D wing cabochon emeralds (subtle rich dark jewel bezel rim shading!)
  const emeraldWingDeep = emeraldDeep.clone();
  emeraldWingDeep.vertexColors = true;
  emeraldWingDeep.roughness = 0.042;
  emeraldWingDeep.clearcoatRoughness = 0.036;
  emeraldWingDeep.normalScale = new THREE.Vector2(0.022, 0.022);

  // 6. Inner Botanical Translucent Emerald-to-Celadon Crystal (driven by per-vertex root-to-tip optical color grading!)
  const emeraldPale = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    vertexColors: true,
    attenuationColor: new THREE.Color('#007a3e'),
    attenuationDistance: 0.56,
    transmission: 0.85,
    ior: 1.56,
    thickness: 0.62,
    roughness: 0.046,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.038,
    iridescence: 0.16,
    iridescenceIOR: 1.38,
    specularIntensity: 1.28,
    specularColor: new THREE.Color('#ecfff6'),
    normalMap: crystalNormal,
    normalScale: new THREE.Vector2(0.030, 0.030),
    emissive: new THREE.Color('#003018'),
    emissiveIntensity: 0.15,
    envMapIntensity: 1.65,
    side: THREE.DoubleSide,
  });

  // 7. Frosted Sparkling Mint-Quartz Crystal (crystalline arches crowning the hindwing emerald border)
  const emeraldFrosted = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c6fce0'),
    attenuationColor: new THREE.Color('#139e59'),
    attenuationDistance: 0.58,
    transmission: 0.72,
    ior: 1.55,
    thickness: 0.45,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 0.35,
    iridescenceIOR: 1.5,
    specularIntensity: 1.45,
    specularColor: new THREE.Color('#ffffff'),
    normalMap: frostedNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    emissive: new THREE.Color('#063620'),
    emissiveIntensity: 0.12,
    envMapIntensity: 1.9,
    side: THREE.DoubleSide,
  });

  // 8. Pear-Cut Faceted Swallowtail Emerald (razor-sharp planar emerald facets & chromatic fire!)
  const emeraldFaceted = emeraldDeep.clone();
  emeraldFaceted.flatShading = true;
  emeraldFaceted.roughness = 0.016;
  emeraldFaceted.dispersion = 0.18;
  emeraldFaceted.thickness = 1.1;
  emeraldFaceted.attenuationDistance = 0.28;
  emeraldFaceted.envMapIntensity = 2.2;
  emeraldFaceted.emissive = new THREE.Color('#004020');
  emeraldFaceted.emissiveIntensity = 0.26;

  // 9. Pavé Brilliant-Cut Diamonds (pure colorless GIA D-color sparkle + delicate micro-dispersion!)
  const diamondPave = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f7f9fc'),
    metalness: 0.28,
    roughness: 0.008,
    ior: 2.417,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.005,
    iridescence: 0.42,
    iridescenceIOR: 2.15,
    iridescenceThicknessMinimum: 180,
    iridescenceThicknessMaximum: 480,
    specularIntensity: 2.0,
    specularColor: new THREE.Color('#ffffff'),
    emissive: new THREE.Color('#14171c'),
    emissiveIntensity: 0.08,
    envMapIntensity: 2.6,
    flatShading: true,
  });
  enhanceDiamondBrilliance(diamondPave, 0.36);

  // 10. Hero Solitaire VVS1 Brilliant-Cut Diamonds (colorless hearts-and-arrows contrast + prismatic fire!)
  const diamondSolitaire = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0.32,
    roughness: 0.005,
    ior: 2.417,
    reflectivity: 1.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.004,
    iridescence: 0.58,
    iridescenceIOR: 2.25,
    iridescenceThicknessMinimum: 190,
    iridescenceThicknessMaximum: 540,
    specularIntensity: 2.1,
    specularColor: new THREE.Color('#ffffff'),
    emissive: new THREE.Color('#161920'),
    emissiveIntensity: 0.07,
    envMapIntensity: 2.8,
    flatShading: true,
  });
  enhanceDiamondBrilliance(diamondSolitaire, 0.62);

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

  // 12. Mirror-Polished White-Gold / Rhodium Seat
  const rhodiumSeat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d0dae6'),
    metalness: 1.0,
    roughness: 0.06,
    envMapIntensity: 2.0,
  });

  // 13. Delicate Dark-Emerald Botanical Internal Cell Vein Material
  const emeraldVeinDark = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1a6b3d'),
    metalness: 0.45,
    roughness: 0.28,
    clearcoat: 0.8,
    envMapIntensity: 1.2,
  });

  return {
    goldPolished,
    goldFiligree,
    goldHorology,
    goldDarkRecess,
    emeraldDeep,
    emeraldWingDeep,
    emeraldPale,
    emeraldFrosted,
    emeraldFaceted,
    diamondPave,
    diamondSolitaire,
    rubyPivot,
    rhodiumSeat,
    emeraldVeinDark,
  };
}

/**
 * Switches the entire high-jewelry PBR material library in-place between editions:
 * - 'emerald': 18K Vendôme Yellow Gold + Royal Colombian Muzo Emerald + Celadon + Frosted Mint Quartz
 * - 'amber':   18K 5N Parisian Rose Gold + Imperial Mandarin Golden-Orange Amber + Honey Citrine + Frosted Champagne Quartz
 */
export function applyMaterialEdition(mats, edition = 'emerald') {
  const isAmber = edition === 'amber';

  // 18K Yellow Gold <-> 18K Parisian Blush Rose Gold (rich unmistakable rose-pink gold that contrasts starkly against golden-orange gems!)
  mats.goldPolished.color.set(isAmber ? '#e8a8a0' : '#e6b85c');
  mats.goldFiligree.color.set(isAmber ? '#dd9890' : '#dba74c');
  mats.goldHorology.color.set(isAmber ? '#d48b82' : '#d6a046');
  mats.goldDarkRecess.color.set(isAmber ? '#291213' : '#1b1308');

  // Deep translucent cabochon gemstones (eyes, abdomen drums, outer wing lunettes, hindwing arches)
  // Ultra-glassy, high-saturation vivid golden-tangerine amber with crisp jewel depth (zero milky wash!)
  const applyDeep = (m) => {
    m.color.set(isAmber ? '#ff8a00' : '#00c462');
    m.attenuationColor.set(isAmber ? '#e65500' : '#004020');
    m.attenuationDistance = isAmber ? 0.36 : 0.26;
    m.transmission = isAmber ? 0.80 : 0.86;
    m.specularColor.set(isAmber ? '#fff6de' : '#dcfff0');
    m.emissive.set(isAmber ? '#c84b00' : '#00381b');
  };
  applyDeep(mats.emeraldDeep);
  applyDeep(mats.emeraldWingDeep);

  // Pear-cut faceted swallowtail gemstone
  mats.emeraldFaceted.color.set(isAmber ? '#ff9000' : '#00c462');
  mats.emeraldFaceted.attenuationColor.set(isAmber ? '#de4d00' : '#004020');
  mats.emeraldFaceted.attenuationDistance = isAmber ? 0.38 : 0.30;
  mats.emeraldFaceted.transmission = isAmber ? 0.82 : 0.86;
  mats.emeraldFaceted.specularColor.set(isAmber ? '#fff8e4' : '#dcfff0');
  mats.emeraldFaceted.emissive.set(isAmber ? '#d15000' : '#004020');

  // Inner botanical translucent golden-honey citrine gradient petals (vivid yellow-orange separation from rose-pink gold!)
  mats.emeraldPale.attenuationColor.set(isAmber ? '#ff9c00' : '#007a3e');
  mats.emeraldPale.attenuationDistance = isAmber ? 0.72 : 0.58;
  mats.emeraldPale.transmission = isAmber ? 0.80 : 0.85;
  mats.emeraldPale.specularColor.set(isAmber ? '#fff9e6' : '#ecfff6');
  mats.emeraldPale.emissive.set(isAmber ? '#bf6900' : '#003018');

  // Frosted sparkling pale champagne-ivory quartz arches (bright icy cream contrast above vivid orange bays!)
  mats.emeraldFrosted.color.set(isAmber ? '#fff4dc' : '#c6fce0');
  mats.emeraldFrosted.attenuationColor.set(isAmber ? '#e8a832' : '#139e59');
  mats.emeraldFrosted.attenuationDistance = isAmber ? 0.70 : 0.58;
  mats.emeraldFrosted.emissive.set(isAmber ? '#6b4514' : '#063620');
}
