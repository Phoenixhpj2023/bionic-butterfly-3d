import * as THREE from 'three';

const sparkleVertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aIntensity;
  attribute float aTint; // 0.0 = prismatic diamond, 1.0 = emerald-gold

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uGlobalGain;
  uniform vec3 uCameraWorldPos;

  varying float vTwinkle;
  varying float vPhase;
  varying float vTint;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vec4 mvPos = viewMatrix * worldPos;

    // Pull glint gently toward the viewer so a gemstone's own bevel crown never self-occludes its lens flare
    mvPos.z += 0.42;
    gl_Position = projectionMatrix * mvPos;

    // Real view-dependent facet reflection flash as camera orbits or wings flutter!
    vec3 viewDir = normalize(uCameraWorldPos - worldPos.xyz);
    vec3 facetAxis = normalize(vec3(
      sin(aPhase * 3.71 + 0.4),
      cos(aPhase * 2.39 - 0.7),
      sin(aPhase * 5.13 + 1.2)
    ));
    float angleFlash = pow(max(0.0, abs(sin(dot(viewDir, facetAxis) * 4.6 + aPhase * 2.0))), 3.0);

    // Staggered organic luxury twinkle wave so ~35% of stones blaze brightly at every moment!
    float waveA = 0.5 + 0.5 * sin(uTime * 2.1 + aPhase * 6.2831);
    float waveB = 0.5 + 0.5 * sin(uTime * 3.4 + aPhase * 11.7 + 0.9);
    float peak = pow(waveA * 0.62 + waveB * 0.38, 1.85);

    float twinkle = (0.22 + 0.85 * max(peak, angleFlash * 0.90)) * aIntensity * uGlobalGain;
    vTwinkle = twinkle;
    vPhase = aPhase;
    vTint = aTint;

    float dist = max(2.2, -mvPos.z);
    float pointSize = (aSize * (0.62 + 0.72 * twinkle) * 760.0 * uPixelRatio) / dist;
    gl_PointSize = clamp(pointSize, 6.0, 155.0);
  }
`;

const sparkleFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uGemTintColor;
  varying float vTwinkle;
  varying float vPhase;
  varying float vTint;

  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float r = length(uv);
    if (r > 1.0) discard;

    // Gentle optical cross shimmer rotation
    float rot = vPhase * 0.42 + sin(uTime * 0.65 + vPhase) * 0.10;
    float cs = cos(rot);
    float sn = sin(rot);
    vec2 p = vec2(cs * uv.x - sn * uv.y, sn * uv.x + cs * uv.y);

    // Razor-sharp 4-point primary optical starburst rays (Cartier / Van Cleef editorial star filter!)
    float rayH = exp(-abs(p.y) * 46.0) * exp(-abs(p.x) * 3.1);
    float rayV = exp(-abs(p.x) * 46.0) * exp(-abs(p.y) * 3.1);
    float mainCross = (rayH + rayV) * 1.25;

    // Delicate 45-degree secondary diamond star rays
    vec2 p45 = vec2(p.x + p.y, p.y - p.x) * 0.70710678;
    float diagH = exp(-abs(p45.y) * 52.0) * exp(-abs(p45.x) * 5.6);
    float diagV = exp(-abs(p45.x) * 52.0) * exp(-abs(p45.y) * 5.6);
    float subCross = (diagH + diagV) * 0.52;

    // Pinpoint diamond flash core + whisper-tight halo (zero milky haze!)
    float core = exp(-r * r * 72.0) * 1.45;
    float halo = exp(-r * r * 14.0) * 0.14;

    float edgeFade = smoothstep(1.0, 0.15, r);
    float lum = (core + mainCross + subCross + halo) * edgeFade * vTwinkle;

    // Prismatic rainbow diamond dispersion subtly coloring outer star rays!
    vec3 pureCore = vec3(1.0, 0.995, 0.98);
    vec3 prismRay = vec3(
      1.0 + 0.20 * sin(p.x * 7.5 + vPhase),
      0.95 + 0.14 * sin(p.y * 7.5 + vPhase + 2.09),
      1.0 + 0.24 * sin((p.x - p.y) * 6.5 + vPhase + 4.18)
    );
    vec3 diamondCol = mix(pureCore, prismRay, smoothstep(0.08, 0.55, r));

    // Luminous edition-matched gemstone highlight glint (emerald-champagne or fiery amber-gold!)
    vec3 gemCol = mix(vec3(0.98, 0.99, 0.96), uGemTintColor, smoothstep(0.06, 0.48, r));
    vec3 col = mix(diamondCol, gemCol, vTint);

    gl_FragColor = vec4(col * lum, clamp(lum, 0.0, 1.0));
  }
`;

/**
 * Attaches view-dependent optical anamorphic diamond & gemstone starburst glints inside each
 * butterfly sub-assembly so sparkles stay locked to every gem during graceful wing motion!
 */
export function createDiamondSparkleSystem(bindings, renderer) {
  const materials = [];
  const meshes = [];

  for (const binding of bindings) {
    const { parent, points } = binding;
    if (!points || points.length === 0) continue;

    const count = points.length;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const intensities = new Float32Array(count);
    const tints = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const sp = points[i];
      positions[i * 3] = sp.localPos.x;
      positions[i * 3 + 1] = sp.localPos.y;
      positions[i * 3 + 2] = sp.localPos.z;
      sizes[i] = sp.size || 0.42;
      phases[i] = sp.phase || i * 0.73;
      intensities[i] = sp.intensity || 1.0;
      tints[i] = sp.tint === 'emerald' ? 1.0 : 0.0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aIntensity', new THREE.BufferAttribute(intensities, 1));
    geo.setAttribute('aTint', new THREE.BufferAttribute(tints, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: sparkleVertexShader,
      fragmentShader: sparkleFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uGlobalGain: { value: 1.0 },
        uCameraWorldPos: { value: new THREE.Vector3(0, 0, 15) },
        uGemTintColor: { value: new THREE.Color(0.28, 0.98, 0.62) },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
    });

    const ptsMesh = new THREE.Points(geo, mat);
    ptsMesh.frustumCulled = false;
    ptsMesh.renderOrder = 15;
    parent.add(ptsMesh);
    materials.push(mat);
    meshes.push(ptsMesh);
  }

  return {
    update(time, camera, gain = 1.0) {
      const pr = Math.min(renderer.getPixelRatio(), 2);
      for (let i = 0; i < materials.length; i++) {
        const u = materials[i].uniforms;
        u.uTime.value = time;
        u.uPixelRatio.value = pr;
        u.uGlobalGain.value = gain;
        u.uCameraWorldPos.value.copy(camera.position);
      }
    },
    setVisible(visible) {
      for (const m of meshes) m.visible = visible;
    },
    setEdition(edition) {
      const isAmber = edition === 'amber';
      for (let i = 0; i < materials.length; i++) {
        materials[i].uniforms.uGemTintColor.value.setRGB(
          isAmber ? 1.0 : 0.28,
          isAmber ? 0.66 : 0.98,
          isAmber ? 0.20 : 0.62
        );
      }
    },
  };
}

/**
 * Creates creamy cinematic champagne-gold & gemstone lens bokeh motes floating softly in the dark velvet void.
 */
export function createLuxuryBokehDust(count = 120, renderer) {
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);
  const emeraldColors = new Float32Array(count * 3);
  const amberColors = new Float32Array(count * 3);

  const emeraldPalette = [
    new THREE.Color('#ffe8b5'),
    new THREE.Color('#f2cb74'),
    new THREE.Color('#fff9eb'),
    new THREE.Color('#47f09a'),
  ];
  const amberPalette = [
    new THREE.Color('#ffd8c0'),
    new THREE.Color('#f5a25b'),
    new THREE.Color('#fff5e6'),
    new THREE.Color('#ff8a1f'),
  ];

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < count; i++) {
    const radius = 3.8 + rand() * 9.5;
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi) * 0.78 - 0.65;
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta) - 1.6;

    scales[i] = 0.35 + rand() * 1.15;
    phases[i] = rand() * Math.PI * 2;

    const palIdx = Math.floor(rand() * emeraldPalette.length);
    const ce = emeraldPalette[palIdx];
    const ca = amberPalette[palIdx];
    emeraldColors[i * 3] = ce.r;
    emeraldColors[i * 3 + 1] = ce.g;
    emeraldColors[i * 3 + 2] = ce.b;
    amberColors[i * 3] = ca.r;
    amberColors[i * 3 + 1] = ca.g;
    amberColors[i * 3 + 2] = ca.b;
  }

  const activeColors = new Float32Array(emeraldColors);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(activeColors, 3));

  const mat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float aScale;
      attribute float aPhase;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        pos.y += sin(uTime * 0.35 + aPhase) * 0.35;
        pos.x += cos(uTime * 0.24 + aPhase * 1.3) * 0.26;
        pos.z += sin(uTime * 0.28 + aPhase * 0.8) * 0.24;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float dist = max(2.8, -mvPos.z);
        float pulse = 0.42 + 0.58 * sin(uTime * 1.15 + aPhase * 3.0);
        vAlpha = pulse * uOpacity;
        vColor = aColor;
        gl_PointSize = clamp((aScale * 185.0 * uPixelRatio) / dist, 3.0, 68.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r = length(uv);
        if (r > 1.0) discard;
        // Creamy cinematic lens bokeh disc with delicate optical ring highlight
        float soft = exp(-r * r * 3.8);
        float ring = smoothstep(1.0, 0.78, r) * smoothstep(0.55, 0.82, r) * 0.32;
        float a = (soft * 0.78 + ring) * vAlpha;
        gl_FragColor = vec4(vColor * a, a);
      }
    `,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uOpacity: { value: 0.52 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Points(geo, mat);
  mesh.frustumCulled = false;

  return {
    mesh,
    update(time, opacity = 0.52) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uPixelRatio.value = Math.min(renderer.getPixelRatio(), 2);
      mat.uniforms.uOpacity.value = opacity;
    },
    setEdition(edition) {
      const attr = geo.attributes.aColor;
      attr.array.set(edition === 'amber' ? amberColors : emeraldColors);
      attr.needsUpdate = true;
    },
  };
}
