import * as THREE from 'three';

/**
 * Parisian Haute Joaillerie Fantasy Sky Environment (v2 — High-Contrast Cinema Edition):
 * 1. Opaque Atmospheric Sky Dome with deep sapphire-azure (Emerald) / twilight rose-gold sunset (Amber)
 *    gradients, radiant golden-ratio sun corona, and painterly drifting cirrus silk clouds.
 * 2. Single-draw-call Instanced 3D Volumetric Cumulus Cloud Sea + Horizon & Flanking Parallax Clouds
 *    with crisp luminous sunlit crowns, rich shaded undersides, golden silver-lining scattering & infinite drift.
 * 3. Diagonal volumetric golden sunbeam shafts slanting down from the sun behind the soaring butterfly.
 * 4. Shimmering 4-point Golden & Gemstone Wingtip Stardust Wake Trail emitted live from all 4 flapping wingtips!
 */
export function createSkyEnvironment(renderer) {
  const group = new THREE.Group();
  group.visible = false;

  // Positioned in the open upper-center-right sky between the header and right control rail,
  // leaving deep sapphire/twilight sky behind the top-left brand title while backlighting the crystals!
  const SUN_DIR = new THREE.Vector3(-0.24, 0.11, -0.96).normalize();

  // =========================================================================
  // 1. OPAQUE ATMOSPHERIC SKY DOME (REFRACTED PHYSICALLY BY EVERY CRYSTAL!)
  // =========================================================================
  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: SUN_DIR.clone() },
      uZenithColor: { value: new THREE.Color('#071d4d') },
      uMidSkyColor: { value: new THREE.Color('#1958a8') },
      uHorizonColor: { value: new THREE.Color('#64ade8') },
      uNadirColor: { value: new THREE.Color('#1d4b82') },
      uSunColor: { value: new THREE.Color('#fff4d0') },
      uSunHaloColor: { value: new THREE.Color('#ffcf78') },
      uCirrusColor: { value: new THREE.Color('#eef7ff') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uMidSkyColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uNadirColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunHaloColor;
      uniform vec3 uCirrusColor;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += amp * noise2D(p);
          p = rot * p * 2.08 + vec2(3.1, 1.7);
          amp *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        // Shift apparent aerial horizon gently down to -0.18 so looking from an elevated 3/4 drone camera
        // fills the upper 2/3 of the viewport with rich deep sky & sunlit horizon!
        float h = dir.y + 0.18;

        vec3 sky;
        if (h >= 0.0) {
          float tMid = smoothstep(0.0, 0.22, h);
          float tZen = smoothstep(0.12, 0.54, h);
          sky = mix(uHorizonColor, uMidSkyColor, tMid);
          sky = mix(sky, uZenithColor, tZen);
        } else {
          float lowT = smoothstep(0.0, 0.34, -h);
          sky = mix(uHorizonColor, uNadirColor, lowT);
        }

        // Painterly high-altitude drifting cirrus silk wisps across the upper sky
        if (h > 0.04) {
          vec2 skyUv = dir.xz / (h + 0.28) * 1.55;
          skyUv.y += uTime * 0.04;
          skyUv.x += uTime * 0.01;
          float n1 = fbm(skyUv * vec2(1.35, 0.62));
          float n2 = fbm(skyUv * vec2(2.6, 1.2) + vec2(4.2, -1.8));
          float wisps = smoothstep(0.48, 0.84, n1 * 0.66 + n2 * 0.34);
          float wFade = smoothstep(0.04, 0.20, h) * smoothstep(0.95, 0.32, h);
          sky = mix(sky, uCirrusColor, wisps * wFade * 0.38);
        }

        // Refined golden sun disc & dreamy atmospheric Mie corona (realistic scale, never an oversized orb!)
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float wideGlow = pow(sunDot, 3.8) * 0.28;
        float midHalo = pow(sunDot, 28.0) * 0.60;
        float tightCorona = pow(sunDot, 160.0) * 0.85;
        float sunDisc = smoothstep(0.99905, 0.99982, sunDot) * 2.1;

        sky += uSunHaloColor * wideGlow;
        sky += mix(uSunHaloColor, uSunColor, 0.55) * midHalo;
        sky += uSunColor * (tightCorona + sunDisc);

        // Luminous warm horizon atmospheric mist ribbon
        float horizonRibbon = exp(-abs(h) * 11.5);
        sky = mix(sky, mix(uHorizonColor, uSunHaloColor, 0.30 + 0.45 * pow(sunDot, 2.4)), horizonRibbon * 0.42);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(128, 48, 32), skyDomeMat);
  skyDome.renderOrder = -10;
  group.add(skyDome);

  // =========================================================================
  // 2. INSTANCED 3D SCULPTED VOLUMETRIC CUMULUS CLOUDS (HIGH-CONTRAST LUXURY!)
  // =========================================================================
  let seed = 9173;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const cloudBanks = [];
  const addBank = (cx, cy, cz, radiusX, radiusY, radiusZ, puffCount, baseScale, opacity, layerSpeed) => {
    const puffs = [];
    for (let i = 0; i < puffCount; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.pow(rand(), 0.65);
      const ox = Math.cos(a) * radiusX * r;
      const oz = Math.sin(a) * radiusZ * r;
      // Sculpted cumulus cauliflower dome: puffy towering crowns in center, crisp flat cloud base
      const dome = Math.max(0, 1.0 - r * r * 0.82);
      const oy = (rand() * 0.78 + 0.22) * radiusY * dome - radiusY * 0.25;
      const sx = baseScale * (0.76 + rand() * 0.64) * (0.68 + 0.46 * dome);
      const sy = sx * (0.58 + rand() * 0.24);
      puffs.push({
        ox,
        oy,
        oz,
        sx,
        sy,
        rot: (rand() - 0.5) * 0.36,
        seedVal: rand() * 100.0,
        shadeBias: dome * 0.62 + (oy / Math.max(radiusY, 1.0)) * 0.38,
        opacity: opacity * (0.76 + 0.28 * dome),
      });
    }
    cloudBanks.push({ cx, cy, cz, layerSpeed, puffs });
  };

  // Layer A: Scenic Horizon Cumulus Towers framing the butterfly against the deep azure / sunset sky!
  const horizonSpecs = [
    [-34, -2.5, -44, 11.0, 5.2, 8.0, 12, 11.2, 0.92, 0.58],
    [-12, -4.8, -48, 12.5, 5.4, 8.5, 13, 12.0, 0.90, 0.54],
    [14, -3.6, -46, 12.0, 5.2, 8.5, 12, 11.6, 0.90, 0.56],
    [36, -1.8, -40, 11.0, 4.8, 8.0, 11, 10.8, 0.88, 0.62],
    [-26, 4.5, -52, 10.5, 3.8, 7.5, 9, 9.8, 0.74, 0.48],
    [6, 6.2, -54, 11.5, 3.6, 7.5, 9, 10.2, 0.70, 0.46],
    [28, 5.0, -48, 10.0, 3.4, 7.0, 8, 9.4, 0.72, 0.50],
  ];
  for (const s of horizonSpecs) addBank(...s);

  // Layer B: Majestic Rolling Lower Cloud Sea underneath the soaring butterfly (rich 3D altitude feel!)
  const seaSpecs = [
    [-26, -11.5, -28, 11.0, 4.4, 8.5, 11, 11.0, 0.88, 0.82],
    [-2, -12.2, -26, 12.0, 4.6, 9.0, 12, 11.8, 0.88, 0.84],
    [22, -11.2, -22, 11.0, 4.4, 8.5, 11, 11.0, 0.86, 0.82],
    [-20, -10.8, -2, 10.5, 4.0, 8.0, 10, 10.5, 0.84, 0.96],
    [8, -11.6, 2, 11.5, 4.2, 8.5, 11, 11.2, 0.84, 0.94],
    [30, -10.6, 8, 10.0, 4.0, 8.0, 10, 10.4, 0.82, 0.92],
    [-16, -11.8, 26, 11.5, 4.4, 8.5, 10, 11.2, 0.82, 0.90],
    [18, -11.4, 30, 11.5, 4.4, 8.5, 10, 11.2, 0.82, 0.88],
  ];
  for (const s of seaSpecs) addBank(...s);

  // Layer C: Mid-Altitude Flanking Parallax Clouds streaming smoothly past left & right!
  const flankSpecs = [
    [-24, -1.8, -18, 7.5, 3.2, 6.0, 8, 8.4, 0.80, 1.28],
    [26, 0.6, -20, 7.8, 3.4, 6.2, 8, 8.6, 0.78, 1.24],
    [-28, 2.2, 8, 7.2, 3.0, 5.8, 7, 7.8, 0.74, 1.34],
    [27, -2.4, 14, 7.5, 3.2, 6.0, 8, 8.2, 0.74, 1.30],
  ];
  for (const s of flankSpecs) addBank(...s);

  const totalPuffs = cloudBanks.reduce((sum, b) => sum + b.puffs.length, 0);
  const quadBase = new THREE.PlaneGeometry(1, 1);
  const cloudGeo = new THREE.InstancedBufferGeometry();
  cloudGeo.index = quadBase.index;
  cloudGeo.attributes.position = quadBase.attributes.position;
  cloudGeo.attributes.uv = quadBase.attributes.uv;

  const instCenters = new Float32Array(totalPuffs * 3);
  const instScales = new Float32Array(totalPuffs * 2);
  const instParams = new Float32Array(totalPuffs * 4);

  let pIdx = 0;
  for (const bank of cloudBanks) {
    for (const puff of bank.puffs) {
      instCenters[pIdx * 3] = bank.cx + puff.ox;
      instCenters[pIdx * 3 + 1] = bank.cy + puff.oy;
      instCenters[pIdx * 3 + 2] = bank.cz + puff.oz;
      instScales[pIdx * 2] = puff.sx;
      instScales[pIdx * 2 + 1] = puff.sy;
      instParams[pIdx * 4] = puff.rot;
      instParams[pIdx * 4 + 1] = puff.seedVal;
      instParams[pIdx * 4 + 2] = puff.shadeBias;
      instParams[pIdx * 4 + 3] = puff.opacity;
      pIdx++;
    }
  }

  const centerAttr = new THREE.InstancedBufferAttribute(instCenters, 3);
  centerAttr.setUsage(THREE.DynamicDrawUsage);
  cloudGeo.setAttribute('aCenter', centerAttr);
  cloudGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(instScales, 2));
  cloudGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(instParams, 4));
  cloudGeo.instanceCount = totalPuffs;

  const cloudMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: SUN_DIR.clone() },
      uLitColor: { value: new THREE.Color('#ffffff') },
      uShadowColor: { value: new THREE.Color('#4a7ab8') },
      uRimColor: { value: new THREE.Color('#ffe0a0') },
      uHorizonFog: { value: new THREE.Color('#6baae0') },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCenter;
      attribute vec2 aScale;
      attribute vec4 aParams;

      uniform vec3 uSunDir;

      varying vec2 vUv;
      varying float vSeed;
      varying float vShadeBias;
      varying float vOpacity;
      varying float vSunForward;
      varying float vFogFactor;
      varying float vNearFade;

      void main() {
        vUv = uv;
        vSeed = aParams.y;
        vShadeBias = aParams.z;
        vOpacity = aParams.w;

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

        float c = cos(aParams.x);
        float s = sin(aParams.x);
        vec2 rPos = vec2(position.x * c - position.y * s, position.x * s + position.y * c);

        vec3 worldPos = aCenter + camRight * (rPos.x * aScale.x) + camUp * (rPos.y * aScale.y);
        vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float dist = length(mvPos.xyz);
        vNearFade = smoothstep(5.5, 13.0, dist) * smoothstep(76.0, 52.0, abs(aCenter.z));
        vFogFactor = smoothstep(38.0, 82.0, dist);

        vec3 viewToCloud = normalize(aCenter - cameraPosition);
        vSunForward = pow(max(dot(viewToCloud, normalize(uSunDir)), 0.0), 3.6);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uLitColor;
      uniform vec3 uShadowColor;
      uniform vec3 uRimColor;
      uniform vec3 uHorizonFog;

      varying vec2 vUv;
      varying float vSeed;
      varying float vShadeBias;
      varying float vOpacity;
      varying float vSunForward;
      varying float vFogFactor;
      varying float vNearFade;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.54;
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p = p * 2.08 + vec2(1.7, 2.9);
          amp *= 0.48;
        }
        return v;
      }

      void main() {
        vec2 q = vUv * 2.0 - 1.0;
        float qLen = length(q);
        if (qLen > 0.99) discard;
        float r = length(q * vec2(0.92, 1.08));

        float n = fbm(vUv * 3.4 + vec2(vSeed, vSeed * 0.43) + vec2(uTime * 0.015, 0.0));
        // Crisp billowy cumulus lobes with guaranteed zero quad-edge clipping!
        float edgeEnvelope = smoothstep(0.98, 0.66, qLen);
        float shape = smoothstep(0.95, 0.34, r + (n - 0.50) * 0.48) * edgeEnvelope;
        float baseFlat = smoothstep(-0.92, -0.18, q.y + (n - 0.5) * 0.24);
        float alpha = shape * (0.42 + 0.58 * baseFlat) * vOpacity * vNearFade;
        if (alpha < 0.01) discard;

        // Strong painterly volumetric sunlit crown vs rich sky-shadowed underside
        float topLit = smoothstep(-0.55, 0.52, q.y * 0.92 + vShadeBias * 0.55 + (n - 0.45) * 0.42);
        vec3 col = mix(uShadowColor, uLitColor, topLit);

        // Warm golden silver-lining scatter along sunlit cloud rims
        float rim = smoothstep(0.24, 0.78, r) * (0.35 + 0.65 * max(0.0, q.y + 0.35));
        col = mix(col, uRimColor, rim * (0.28 + 0.62 * vSunForward));

        // Subtle distant aerial perspective blend (keeps mid-horizon clouds crisp white & sculptural!)
        col = mix(col, uHorizonFog, vFogFactor * 0.28);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
  cloudMesh.frustumCulled = false;
  cloudMesh.renderOrder = -4;
  group.add(cloudMesh);

  // =========================================================================
  // 3. VOLUMETRIC GOLDEN SUNBEAM SHAFTS SLANTING THROUGH THE CLOUDS
  // =========================================================================
  const sunbeamGroup = new THREE.Group();
  const sunbeamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uBeamColor: { value: new THREE.Color('#ffefc4') },
      uOpacity: { value: 0.14 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBeamColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float across = sin(vUv.x * 3.14159265);
        across = pow(max(0.0, across), 2.2);
        float along = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float shimmer = 0.80 + 0.20 * sin(uTime * 0.45 + vUv.x * 8.0);
        float a = across * along * shimmer * uOpacity;
        gl_FragColor = vec4(uBeamColor * a, a);
      }
    `,
  });

  const beamConfigs = [
    { pos: [-26, 6, -34], rotZ: -0.52, w: 8.5, h: 46 },
    { pos: [-14, 9, -38], rotZ: -0.50, w: 11.5, h: 52 },
    { pos: [-2, 8, -36], rotZ: -0.48, w: 8.0, h: 48 },
    { pos: [-34, 4, -26], rotZ: -0.54, w: 7.0, h: 42 },
    { pos: [10, 6, -32], rotZ: -0.46, w: 8.5, h: 44 },
  ];
  for (const bc of beamConfigs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(bc.w, bc.h), sunbeamMat);
    m.position.set(...bc.pos);
    m.rotation.z = bc.rotZ;
    m.rotation.y = 0.24;
    m.renderOrder = -3;
    sunbeamGroup.add(m);
  }
  group.add(sunbeamGroup);

  // =========================================================================
  // 4. SHIMMERING WINGTIP STARDUST WAKE TRAIL (EMITTED LIVE FROM WINGTIPS!)
  // =========================================================================
  const TRAIL_COUNT = 220;
  const trailPos = new Float32Array(TRAIL_COUNT * 3);
  const trailVel = new Float32Array(TRAIL_COUNT * 3);
  const trailAge = new Float32Array(TRAIL_COUNT);
  const trailLife = new Float32Array(TRAIL_COUNT);
  const trailSize = new Float32Array(TRAIL_COUNT);
  const trailPhase = new Float32Array(TRAIL_COUNT);
  const trailTint = new Float32Array(TRAIL_COUNT);

  for (let i = 0; i < TRAIL_COUNT; i++) {
    trailPos[i * 3 + 1] = -999;
    trailAge[i] = 99;
    trailLife[i] = 2.0;
    trailSize[i] = 0.48;
    trailPhase[i] = (i * 1.618) % 6.2831;
    trailTint[i] = i % 3 === 0 ? 1.0 : 0.0;
  }

  const trailGeo = new THREE.BufferGeometry();
  const trailPosAttr = new THREE.BufferAttribute(trailPos, 3);
  trailPosAttr.setUsage(THREE.DynamicDrawUsage);
  const trailAgeAttr = new THREE.BufferAttribute(trailAge, 1);
  trailAgeAttr.setUsage(THREE.DynamicDrawUsage);
  const trailLifeAttr = new THREE.BufferAttribute(trailLife, 1);
  const trailSizeAttr = new THREE.BufferAttribute(trailSize, 1);
  trailSizeAttr.setUsage(THREE.DynamicDrawUsage);

  trailGeo.setAttribute('position', trailPosAttr);
  trailGeo.setAttribute('aAge', trailAgeAttr);
  trailGeo.setAttribute('aLife', trailLifeAttr);
  trailGeo.setAttribute('aSize', trailSizeAttr);
  trailGeo.setAttribute('aPhase', new THREE.BufferAttribute(trailPhase, 1));
  trailGeo.setAttribute('aTint', new THREE.BufferAttribute(trailTint, 1));

  const trailMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uGoldColor: { value: new THREE.Color('#fff1bd') },
      uGemColor: { value: new THREE.Color('#5efca8') },
    },
    vertexShader: /* glsl */ `
      attribute float aAge;
      attribute float aLife;
      attribute float aSize;
      attribute float aPhase;
      attribute float aTint;

      uniform float uTime;
      uniform float uPixelRatio;

      varying float vAlpha;
      varying float vPhase;
      varying float vTint;

      void main() {
        float u = clamp(aAge / max(aLife, 0.01), 0.0, 1.0);
        float fade = smoothstep(0.0, 0.10, u) * pow(1.0 - u, 1.35);
        float twinkle = 0.62 + 0.38 * sin(uTime * 5.2 + aPhase * 6.0);
        vAlpha = fade * twinkle * (aAge < aLife ? 1.0 : 0.0);
        vPhase = aPhase;
        vTint = aTint;

        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
        float dist = max(2.2, -mvPos.z);
        gl_PointSize = clamp((aSize * (1.25 - 0.50 * u) * 480.0 * uPixelRatio) / dist, 3.0, 62.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uGoldColor;
      uniform vec3 uGemColor;

      varying float vAlpha;
      varying float vPhase;
      varying float vTint;

      void main() {
        if (vAlpha < 0.01) discard;
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r = length(uv);
        if (r > 1.0) discard;

        // Crisp 4-point Parisian fairy diamond stardust + radiant golden glow
        float core = exp(-r * r * 12.0) * 1.35;
        float halo = exp(-r * r * 3.8) * 0.36;
        float star = (exp(-abs(uv.y) * 20.0) * exp(-abs(uv.x) * 3.2) +
                      exp(-abs(uv.x) * 20.0) * exp(-abs(uv.y) * 3.2)) * 0.95;
        float lum = (core + halo + star) * smoothstep(1.0, 0.12, r) * vAlpha;
        vec3 col = mix(uGoldColor, uGemColor, vTint);
        gl_FragColor = vec4(col * lum * 1.45, clamp(lum, 0.0, 1.0));
      }
    `,
  });

  const trailPoints = new THREE.Points(trailGeo, trailMat);
  trailPoints.frustumCulled = false;
  trailPoints.renderOrder = 12;
  group.add(trailPoints);

  let trailCursor = 0;
  let emitAccum = 0;

  function emitParticle(worldPos, driftSpeed, jitterSeed) {
    const i = trailCursor;
    trailCursor = (trailCursor + 1) % TRAIL_COUNT;
    const jx = Math.sin(jitterSeed * 19.3) * 0.12;
    const jy = Math.cos(jitterSeed * 27.1) * 0.12;
    const jz = Math.sin(jitterSeed * 11.7) * 0.10;

    trailPos[i * 3] = worldPos.x + jx;
    trailPos[i * 3 + 1] = worldPos.y + jy;
    trailPos[i * 3 + 2] = worldPos.z + jz;

    trailVel[i * 3] = Math.sign(worldPos.x || 1) * 0.42 + jx * 2.2;
    trailVel[i * 3 + 1] = -0.28 + jy * 1.6;
    trailVel[i * 3 + 2] = -driftSpeed * 0.88;

    trailAge[i] = 0;
    trailLife[i] = 1.65 + Math.abs(Math.sin(jitterSeed * 7.3)) * 1.0;
    trailSize[i] = 0.34 + Math.abs(Math.cos(jitterSeed * 13.1)) * 0.46;
  }

  function resetTrail() {
    for (let i = 0; i < TRAIL_COUNT; i++) {
      trailPos[i * 3 + 1] = -999;
      trailAge[i] = 99;
    }
    trailPosAttr.needsUpdate = true;
    trailAgeAttr.needsUpdate = true;
  }

  function setEdition(edition) {
    const isAmber = edition === 'amber';
    if (isAmber) {
      // Dramatic Parisian Golden-Hour Sunset Sky (deep royal twilight-indigo zenith -> mauve-rose -> glowing sunset gold!)
      skyDomeMat.uniforms.uZenithColor.value.set('#141442');
      skyDomeMat.uniforms.uMidSkyColor.value.set('#623b7a');
      skyDomeMat.uniforms.uHorizonColor.value.set('#eb8c6e');
      skyDomeMat.uniforms.uNadirColor.value.set('#4c2a52');
      skyDomeMat.uniforms.uSunColor.value.set('#fff0bf');
      skyDomeMat.uniforms.uSunHaloColor.value.set('#ff9952');
      skyDomeMat.uniforms.uCirrusColor.value.set('#ffd2b8');

      cloudMat.uniforms.uLitColor.value.set('#ffeadc');
      cloudMat.uniforms.uShadowColor.value.set('#58376c');
      cloudMat.uniforms.uRimColor.value.set('#ffad60');
      cloudMat.uniforms.uHorizonFog.value.set('#b06678');

      sunbeamMat.uniforms.uBeamColor.value.set('#ffd29e');
      sunbeamMat.uniforms.uOpacity.value = 0.15;

      trailMat.uniforms.uGoldColor.value.set('#ffe4c4');
      trailMat.uniforms.uGemColor.value.set('#ff9824');
    } else {
      // Rich Parisian Royal Sapphire-Azure & Sunlit Champagne Sky (high-contrast luxury cinema sky!)
      skyDomeMat.uniforms.uZenithColor.value.set('#071d4d');
      skyDomeMat.uniforms.uMidSkyColor.value.set('#1958a8');
      skyDomeMat.uniforms.uHorizonColor.value.set('#64ade8');
      skyDomeMat.uniforms.uNadirColor.value.set('#1d4b82');
      skyDomeMat.uniforms.uSunColor.value.set('#fff4d0');
      skyDomeMat.uniforms.uSunHaloColor.value.set('#ffcf78');
      skyDomeMat.uniforms.uCirrusColor.value.set('#eef7ff');

      cloudMat.uniforms.uLitColor.value.set('#ffffff');
      cloudMat.uniforms.uShadowColor.value.set('#3d6eb0');
      cloudMat.uniforms.uRimColor.value.set('#ffdfa0');
      cloudMat.uniforms.uHorizonFog.value.set('#4e8fd2');

      sunbeamMat.uniforms.uBeamColor.value.set('#ffefc4');
      sunbeamMat.uniforms.uOpacity.value = 0.14;

      trailMat.uniforms.uGoldColor.value.set('#fff1bd');
      trailMat.uniforms.uGemColor.value.set('#5efca8');
    }
  }

  function update(dt, time, wingTipsWorld, emitWake = true, flightSpeed = 4.8) {
    if (!group.visible) return;

    skyDomeMat.uniforms.uTime.value = time;
    cloudMat.uniforms.uTime.value = time;
    sunbeamMat.uniforms.uTime.value = time;
    trailMat.uniforms.uTime.value = time;
    trailMat.uniforms.uPixelRatio.value = Math.min(renderer.getPixelRatio(), 2);

    // 1. Stream 3D volumetric cumulus cloud banks smoothly backward for exhilarating forward sky flight!
    let idx = 0;
    const zMin = -62;
    const zMax = 44;
    const zSpan = zMax - zMin;
    for (let b = 0; b < cloudBanks.length; b++) {
      const bank = cloudBanks[b];
      bank.cz -= flightSpeed * bank.layerSpeed * dt;
      if (bank.cz < zMin) bank.cz += zSpan;
      const swayX = Math.sin(time * 0.14 + b * 1.3) * 0.55;
      const swayY = Math.cos(time * 0.18 + b * 0.9) * 0.25;
      const puffs = bank.puffs;
      for (let p = 0; p < puffs.length; p++) {
        const pf = puffs[p];
        instCenters[idx * 3] = bank.cx + pf.ox + swayX;
        instCenters[idx * 3 + 1] = bank.cy + pf.oy + swayY;
        instCenters[idx * 3 + 2] = bank.cz + pf.oz;
        idx++;
      }
    }
    centerAttr.needsUpdate = true;

    // 2. Emit & advance shimmering stardust particles streaming from all 4 flapping wingtips!
    if (emitWake && wingTipsWorld && wingTipsWorld.length > 0) {
      emitAccum += dt;
      const emitInterval = 0.028;
      while (emitAccum >= emitInterval) {
        emitAccum -= emitInterval;
        for (let k = 0; k < wingTipsWorld.length; k++) {
          emitParticle(wingTipsWorld[k], flightSpeed, time * 11.3 + k * 3.7 + trailCursor);
        }
      }
    }

    for (let i = 0; i < TRAIL_COUNT; i++) {
      if (trailAge[i] < trailLife[i]) {
        trailAge[i] += dt;
        trailPos[i * 3] += trailVel[i * 3] * dt;
        trailPos[i * 3 + 1] += trailVel[i * 3 + 1] * dt;
        trailPos[i * 3 + 2] += trailVel[i * 3 + 2] * dt;
        trailVel[i * 3] *= Math.max(0.0, 1.0 - dt * 0.72);
        trailVel[i * 3 + 1] += Math.sin(time * 2.6 + trailPhase[i]) * 0.22 * dt;
      }
    }
    trailPosAttr.needsUpdate = true;
    trailAgeAttr.needsUpdate = true;
    trailSizeAttr.needsUpdate = true;
  }

  // Pre-seed graceful curling stardust ribbons behind the wingtips so even frame 1 shimmers!
  function seedInitialWake(wingTipsWorld, flightSpeed = 4.8) {
    if (!wingTipsWorld || wingTipsWorld.length === 0) return;
    resetTrail();
    for (let step = 1; step <= 32; step++) {
      const age = step * 0.052;
      for (let k = 0; k < wingTipsWorld.length; k++) {
        const tip = wingTipsWorld[k];
        const i = trailCursor;
        trailCursor = (trailCursor + 1) % TRAIL_COUNT;
        const s = step * 1.9 + k * 4.3;
        trailPos[i * 3] = tip.x + Math.sign(tip.x || 1) * age * 0.36 + Math.sin(s * 0.65) * 0.22;
        trailPos[i * 3 + 1] = tip.y - age * 0.22 + Math.cos(s * 0.85) * 0.28;
        trailPos[i * 3 + 2] = tip.z - age * flightSpeed * 0.82;
        trailVel[i * 3] = Math.sign(tip.x || 1) * 0.26;
        trailVel[i * 3 + 1] = -0.22;
        trailVel[i * 3 + 2] = -flightSpeed * 0.88;
        trailAge[i] = age;
        trailLife[i] = 2.05;
        trailSize[i] = 0.36 + Math.abs(Math.sin(s * 2.1)) * 0.44;
      }
    }
    trailPosAttr.needsUpdate = true;
    trailAgeAttr.needsUpdate = true;
    trailSizeAttr.needsUpdate = true;
  }

  return {
    group,
    sunDir: SUN_DIR,
    setEdition,
    setVisible(visible) {
      group.visible = visible;
    },
    resetTrail,
    seedInitialWake,
    update,
  };
}
