import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { applyMaterialEdition, createJewelryMaterials, createJewelryStudioEnv } from './materials.js';
import { applyEditionVertexColors, createBrilliantDiamondGeometry } from './geometryHelpers.js';
import { buildButterflyBody } from './butterflyBody.js';
import { buildButterflyWings } from './butterflyWings.js';
import { createDiamondSparkleSystem, createLuxuryBokehDust } from './sparkleSystem.js';

const stage = document.getElementById('canvas-stage');

function getStageSize() {
  const w = Math.max(stage.clientWidth || window.innerWidth || 960, 200);
  const h = Math.max(stage.clientHeight || window.innerHeight || 640, 200);
  return { w, h };
}

// =========================================================================
// 1. RENDERER, SCENE, CAMERA & CONTROLS
// =========================================================================
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
});

// Detect software WebGL (e.g. SwiftShader/llvmpipe) to keep UI & compositor responsive without degrading hardware GPUs
const gl = renderer.getContext();
const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
const gpuStr = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '') : '';
const isSoftwareRenderer = /swiftshader|llvmpipe|software|mesa offscreen/i.test(gpuStr);
const hasHalfFloatRT = Boolean(
  renderer.capabilities.isWebGL2
    ? gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')
    : gl.getExtension('OES_texture_half_float')
);

const initSize = getStageSize();
renderer.setPixelRatio(isSoftwareRenderer ? 1 : Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(initSize.w, initSize.h);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.14;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.transmissionResolutionScale = isSoftwareRenderer ? 0.4 : 0.65;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(32, initSize.w / initSize.h, 0.1, 160);
camera.position.set(5.2, 1.45, 16.4);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.minDistance = 2.0;
controls.maxDistance = 30.0;
controls.target.set(0, -0.78, -0.2);
controls.autoRotate = true;
controls.autoRotateSpeed = 0.52;
controls.update();

// =========================================================================
// 2. BESPOKE STUDIO HDRI ENVIRONMENT MAPS (LAZY-BAKED) & LUXURY LIGHTING RIG
// =========================================================================
const studioEnvs = {};
function getStudioEnv(mood, edition = 'emerald') {
  const key = `${edition}_${mood}`;
  if (!studioEnvs[key]) {
    studioEnvs[key] = createJewelryStudioEnv(renderer, mood, edition);
  }
  return studioEnvs[key];
}
const VALID_MOODS = new Set(['midnight', 'vendome', 'backlit']);
const VALID_EDITIONS = new Set(['emerald', 'amber']);
scene.environment = getStudioEnv('midnight', 'emerald');

// Real 3D Velvet-Gradient Studio Enclosure Dome (Opaque BackSide!)
// CRITICAL: Three.js MeshPhysicalMaterial transmission samples the WebGL opaque scene behind the crystals!
// Rendering a lush studio backdrop sphere inside WebGL means EVERY translucent crystal physically
// refracts the glowing velvet / sunlit ivory / backlit studio light behind it!
const studioBackdropMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uCenterColor: { value: new THREE.Color('#184a36') },
    uMidColor: { value: new THREE.Color('#081b14') },
    uEdgeColor: { value: new THREE.Color('#030907') },
    uCamDir: { value: new THREE.Vector3(0, 0, -1) },
  },
  vertexShader: /* glsl */ `
    varying vec3 vWorldDir;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldDir = normalize(wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uCenterColor;
    uniform vec3 uMidColor;
    uniform vec3 uEdgeColor;
    uniform vec3 uCamDir;
    varying vec3 vWorldDir;
    void main() {
      // Soft radial studio spotlight directly behind the butterfly relative to the camera view!
      float align = clamp(dot(normalize(vWorldDir), normalize(uCamDir)), 0.0, 1.0);
      float spot = pow(align, 4.5);
      float mid = pow(align, 1.4);
      vec3 col = mix(uEdgeColor, uMidColor, mid);
      col = mix(col, uCenterColor, spot);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const studioBackdrop = new THREE.Mesh(new THREE.SphereGeometry(62, 32, 24), studioBackdropMat);
scene.add(studioBackdrop);

// Ambient subtle luxury fill
const ambientLight = new THREE.AmbientLight('#dfeee6', 0.36);
scene.add(ambientLight);

// Primary Champagne-Ivory Key Light (front-top-left, defines sculpted 18K gold)
const keyLight = new THREE.DirectionalLight('#fff6e4', 2.35);
keyLight.position.set(-6.5, 9.5, 10.5);
scene.add(keyLight);

// Crisp Cool-White Rim Light (rear-right, ignites filigree edges & crystal bevels)
const rimLight = new THREE.DirectionalLight('#e8fff4', 1.55);
rimLight.position.set(8.5, 6.0, -9.0);
scene.add(rimLight);

// Warm Gold Side-Horology & Lower Fill Light (illuminates lateral watchmaker gears & underside cleanly!)
const fillLight = new THREE.DirectionalLight('#ffe4ad', 1.35);
fillLight.position.set(12.5, 1.5, 4.5);
scene.add(fillLight);

// Balanced Translucency Backlight placed far behind dorsal thorax so horology macro stays bright & crisp!
const emeraldBacklight = new THREE.PointLight('#eefaf3', 4.2, 36, 1.55);
emeraldBacklight.position.set(0, -0.8, -10.8);
scene.add(emeraldBacklight);

// Soft Warm Back-Left Key Light (sculpts dorsal watchmaker gears & back wing filigree with rich luminous contrast!)
const backKeyLight = new THREE.DirectionalLight('#fff3dc', 1.35);
backKeyLight.position.set(-7.5, 7.5, -10.5);
scene.add(backKeyLight);

// Soft Warm Front-Left Jewelry Accent Spot
const frontSparkleLight = new THREE.PointLight('#fff8eb', 7.2, 26, 1.55);
frontSparkleLight.position.set(-4.5, 3.8, 7.6);
scene.add(frontSparkleLight);

// Slowly drifting specular sweep kicker light (makes diamond pavé shimmer continuously!)
const sweepKickerLight = new THREE.PointLight('#ffffff', 7.2, 26, 1.55);
sweepKickerLight.position.set(4.5, 4.2, 7.2);
scene.add(sweepKickerLight);

// Keep backdropHalo as an ultra-subtle volumetric emerald glow card right behind wings in backlit mode
const haloPlaneGeo = new THREE.PlaneGeometry(18, 18);
const haloPlaneMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    uColor: { value: new THREE.Color('#196644') },
    uOpacity: { value: 0.22 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor;
    uniform float uOpacity;
    varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float glow = exp(-d * d * 5.2) * uOpacity;
      gl_FragColor = vec4(uColor, glow);
    }
  `,
});
const backdropHalo = new THREE.Mesh(haloPlaneGeo, haloPlaneMat);
backdropHalo.position.set(0, -0.75, -5.8);
scene.add(backdropHalo);

// =========================================================================
// 3. ASSEMBLE THE BIONIC MECHANICAL BUTTERFLY MASTERPIECE
// =========================================================================
const mats = createJewelryMaterials();
const diamondPaveGeo = createBrilliantDiamondGeometry(1.0, 8);
const diamondSolitaireGeo = createBrilliantDiamondGeometry(1.0, 14);

const butterflyRoot = new THREE.Group();
scene.add(butterflyRoot);

const body = buildButterflyBody(mats, diamondPaveGeo);
butterflyRoot.add(body.bodyGroup);

const wings = buildButterflyWings(mats, diamondPaveGeo, diamondSolitaireGeo);
butterflyRoot.add(wings.forewingR, wings.forewingL, wings.hindwingR, wings.hindwingL);

// Optical Anamorphic Starburst Sparkle Glints ("Bulingbuling"!)
const allSparkleBindings = [
  { parent: body.bodyGroup, points: body.sparklePoints },
  ...wings.sparkleBindings,
];
const sparkleSystem = createDiamondSparkleSystem(allSparkleBindings, renderer);

// Atmospheric Luxury Champagne & Emerald Bokeh Motes
const bokehDust = createLuxuryBokehDust(120, renderer);
scene.add(bokehDust.mesh);

// =========================================================================
// 4. POST-PROCESSING PIPELINE (HDR RENDER TARGET + SELECTIVE CINEMA BLOOM)
// =========================================================================
const rt = new THREE.WebGLRenderTarget(initSize.w, initSize.h, {
  type: hasHalfFloatRT ? THREE.HalfFloatType : THREE.UnsignedByteType,
  samples: isSoftwareRenderer ? 0 : 4,
});
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));

// High HDR selective bloom threshold (3.15) keeps horology gears & filigree tack-sharp even in macro close-up,
// while letting blinding diamond sparks & optical starbursts glow with creamy Parisian cinema halation!
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(
    Math.floor(initSize.w * (isSoftwareRenderer ? 0.35 : 0.5)),
    Math.floor(initSize.h * (isSoftwareRenderer ? 0.35 : 0.5))
  ),
  0.15, // strength
  0.34, // radius
  hasHalfFloatRT ? 3.15 : 0.94
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// =========================================================================
// 5. STATE, CAMERA PRESETS & MOOD SWITCHING
// =========================================================================
const state = {
  edition: 'emerald',
  mood: 'midnight',
  view: 'hero',
  flutterEnabled: true,
  orbitEnabled: true,
  sparkleEnabled: true,
  wingPoseOverride: null,
};

const CAMERA_VIEWS = {
  hero: {
    pos: new THREE.Vector3(5.2, 1.45, 16.4),
    target: new THREE.Vector3(0, -0.78, -0.2),
    orbit: true,
    wingPose: null,
  },
  front: {
    pos: new THREE.Vector3(0, -0.82, 17.8),
    target: new THREE.Vector3(0, -0.82, 0),
    orbit: false,
    wingPose: 0.05,
  },
  back: {
    pos: new THREE.Vector3(0, -0.82, -17.8),
    target: new THREE.Vector3(0, -0.82, 0),
    orbit: false,
    wingPose: 0.05,
  },
  side: {
    pos: new THREE.Vector3(18.0, -0.95, -1.75), // Full-frame Side View showing antenna tips down to pear emerald tips!
    target: new THREE.Vector3(0, -0.95, -1.75),
    orbit: false,
    wingPose: 1.24,
  },
  horology: {
    pos: new THREE.Vector3(-2.45, 0.32, -2.75),
    target: new THREE.Vector3(0, -0.10, -0.15),
    orbit: false,
    wingPose: 0.36,
  },
  crystal: {
    pos: new THREE.Vector3(3.45, -1.85, 4.75),
    target: new THREE.Vector3(2.25, -1.95, -0.35),
    orbit: false,
    wingPose: 0.14,
  },
};

// Smooth camera transition tween
let camTween = null;

function setCameraView(viewKey, instant = false) {
  const preset = CAMERA_VIEWS[viewKey];
  if (!preset) return;
  state.view = viewKey;
  state.wingPoseOverride = preset.wingPose;

  state.orbitEnabled = preset.orbit;
  controls.autoRotate = state.orbitEnabled;
  syncToggleUI();

  document.querySelectorAll('.cam-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.view === viewKey);
  });

  if (instant) {
    camera.position.copy(preset.pos);
    controls.target.copy(preset.target);
    if (preset.wingPose !== null) {
      currentForeSweep = preset.wingPose;
      currentHindSweep = preset.wingPose * 0.94;
    }
    controls.update();
    camTween = null;
    return;
  }

  camTween = {
    startPos: camera.position.clone(),
    endPos: preset.pos.clone(),
    startTarget: controls.target.clone(),
    endTarget: preset.target.clone(),
    elapsed: 0,
    duration: 1.15,
  };
}

function setMood(moodKey) {
  if (!VALID_MOODS.has(moodKey)) return;
  state.mood = moodKey;
  const isAmber = state.edition === 'amber';
  scene.environment = getStudioEnv(moodKey, state.edition);

  document.body.classList.remove('mood-midnight', 'mood-vendome', 'mood-backlit');
  document.body.classList.add(`mood-${moodKey}`);

  document.querySelectorAll('.rail-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.mood === moodKey);
  });

  if (moodKey === 'midnight') {
    renderer.toneMappingExposure = isAmber ? 1.12 : 1.10;
    ambientLight.intensity = 0.34;
    keyLight.intensity = 2.25;
    rimLight.intensity = 1.45;
    backKeyLight.intensity = 1.25;
    emeraldBacklight.intensity = 3.8;
    emeraldBacklight.color.set(isAmber ? '#fff2ef' : '#eefaf3');
    bloomPass.strength = 0.14;
    bloomPass.threshold = hasHalfFloatRT ? 3.65 : 0.95;
    studioBackdropMat.uniforms.uCenterColor.value.set(isAmber ? '#4a211d' : '#184a36');
    studioBackdropMat.uniforms.uMidColor.value.set(isAmber ? '#1c0c0b' : '#081b14');
    studioBackdropMat.uniforms.uEdgeColor.value.set(isAmber ? '#080303' : '#030907');
    haloPlaneMat.uniforms.uColor.value.set(isAmber ? '#8c3b1e' : '#19754e');
    haloPlaneMat.uniforms.uOpacity.value = 0.22;
    mats.emeraldDeep.emissiveIntensity = isAmber ? 0.25 : 0.24;
    mats.emeraldWingDeep.emissiveIntensity = isAmber ? 0.25 : 0.24;
    mats.emeraldPale.emissiveIntensity = isAmber ? 0.18 : 0.18;
    mats.emeraldFaceted.emissiveIntensity = isAmber ? 0.30 : 0.30;
  } else if (moodKey === 'vendome') {
    renderer.toneMappingExposure = 1.03;
    ambientLight.intensity = 0.44;
    keyLight.intensity = 1.95;
    rimLight.intensity = 1.15;
    backKeyLight.intensity = 0.95;
    emeraldBacklight.intensity = 2.2;
    emeraldBacklight.color.set(isAmber ? '#fff6f4' : '#f5fcf8');
    bloomPass.strength = 0.08;
    bloomPass.threshold = hasHalfFloatRT ? 3.8 : 0.96;
    studioBackdropMat.uniforms.uCenterColor.value.set('#fbf8f2');
    studioBackdropMat.uniforms.uMidColor.value.set('#f2ece0');
    studioBackdropMat.uniforms.uEdgeColor.value.set('#e5dccb');
    haloPlaneMat.uniforms.uColor.value.set('#f5ead6');
    haloPlaneMat.uniforms.uOpacity.value = 0.02;
    mats.emeraldDeep.emissiveIntensity = isAmber ? 0.14 : 0.14;
    mats.emeraldWingDeep.emissiveIntensity = isAmber ? 0.14 : 0.14;
    mats.emeraldPale.emissiveIntensity = isAmber ? 0.11 : 0.10;
    mats.emeraldFaceted.emissiveIntensity = isAmber ? 0.20 : 0.20;
  } else if (moodKey === 'backlit') {
    renderer.toneMappingExposure = 1.16;
    ambientLight.intensity = 0.22;
    keyLight.intensity = 1.48;
    rimLight.intensity = 2.15;
    backKeyLight.intensity = 1.2;
    emeraldBacklight.intensity = 11.0;
    emeraldBacklight.color.set(isAmber ? '#ffe4b5' : '#c4ffe0');
    bloomPass.strength = 0.20;
    bloomPass.threshold = hasHalfFloatRT ? 3.1 : 0.92;
    studioBackdropMat.uniforms.uCenterColor.value.set(isAmber ? '#8c3c12' : '#1b8a58');
    studioBackdropMat.uniforms.uMidColor.value.set(isAmber ? '#290f08' : '#072c1e');
    studioBackdropMat.uniforms.uEdgeColor.value.set(isAmber ? '#080302' : '#020906');
    haloPlaneMat.uniforms.uColor.value.set(isAmber ? '#c96214' : '#16a364');
    haloPlaneMat.uniforms.uOpacity.value = 0.36;
    mats.emeraldDeep.emissiveIntensity = isAmber ? 0.38 : 0.34;
    mats.emeraldWingDeep.emissiveIntensity = isAmber ? 0.38 : 0.34;
    mats.emeraldPale.emissiveIntensity = isAmber ? 0.28 : 0.26;
    mats.emeraldFaceted.emissiveIntensity = isAmber ? 0.46 : 0.46;
  }
}

function setEdition(editionKey) {
  if (!VALID_EDITIONS.has(editionKey)) return;
  state.edition = editionKey;
  const isAmber = editionKey === 'amber';

  applyMaterialEdition(mats, editionKey);
  applyEditionVertexColors(butterflyRoot, editionKey);
  sparkleSystem.setEdition(editionKey);
  bokehDust.setEdition(editionKey);

  document.body.classList.toggle('edition-amber', isAmber);
  document.querySelectorAll('.edition-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.edition === editionKey);
  });

  // Update Parisian editorial title, material specification strip & macro label
  const titleFr = document.getElementById('edition-title-fr');
  const specMetal = document.getElementById('spec-metal');
  const specGem = document.getElementById('spec-gem');
  const camCrystal = document.getElementById('cam-crystal');
  if (titleFr) titleFr.textContent = isAmber ? 'L’Ambre Mécanique' : 'L’Émeraude Mécanique';
  if (specMetal) specMetal.textContent = isAmber ? '18K 玫瑰金花丝' : '18K 黄金花丝';
  if (specGem) specGem.textContent = isAmber ? '半透明金橙色宝石' : '半透明祖母绿水晶';
  if (camCrystal) camCrystal.textContent = isAmber ? '金晶微距' : '绿晶微距';

  // Harmonize studio lights & refracted backdrop dome with the active edition (pearlescent rose-white for rose gold!)
  rimLight.color.set(isAmber ? '#fff3f2' : '#e8fff4');
  fillLight.color.set(isAmber ? '#ffe2de' : '#ffe4ad');
  ambientLight.color.set(isAmber ? '#f5e6e4' : '#dfeee6');
  setMood(state.mood);
}

// =========================================================================
// 6. UI WIRING
// =========================================================================
const btnFlutter = document.getElementById('toggle-flutter');
const btnOrbit = document.getElementById('toggle-orbit');
const btnSparkle = document.getElementById('toggle-sparkle');
const btnHud = document.getElementById('toggle-hud');

function syncToggleUI() {
  btnFlutter.classList.toggle('is-active', state.flutterEnabled);
  btnFlutter.setAttribute('aria-pressed', String(state.flutterEnabled));
  btnOrbit.classList.toggle('is-active', state.orbitEnabled);
  btnOrbit.setAttribute('aria-pressed', String(state.orbitEnabled));
  btnSparkle.classList.toggle('is-active', state.sparkleEnabled);
  btnSparkle.setAttribute('aria-pressed', String(state.sparkleEnabled));
}

document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => setCameraView(btn.dataset.view));
});

document.querySelectorAll('.rail-btn').forEach((btn) => {
  btn.addEventListener('click', () => setMood(btn.dataset.mood));
});

document.querySelectorAll('.edition-btn').forEach((btn) => {
  btn.addEventListener('click', () => setEdition(btn.dataset.edition));
});

btnFlutter.addEventListener('click', () => {
  state.flutterEnabled = !state.flutterEnabled;
  if (state.flutterEnabled && (state.view === 'front' || state.view === 'back')) {
    state.wingPoseOverride = null;
  }
  syncToggleUI();
});

btnOrbit.addEventListener('click', () => {
  state.orbitEnabled = !state.orbitEnabled;
  controls.autoRotate = state.orbitEnabled;
  syncToggleUI();
});

btnSparkle.addEventListener('click', () => {
  state.sparkleEnabled = !state.sparkleEnabled;
  sparkleSystem.setVisible(state.sparkleEnabled);
  syncToggleUI();
});

btnHud.addEventListener('click', () => {
  const hidden = document.body.classList.toggle('hud-hidden');
  btnHud.textContent = hidden ? '显示界面' : '纯净赏鉴';
});

// Stop camera tween if user manually interacts with canvas
controls.addEventListener('start', () => {
  camTween = null;
});

// Double-click resets smoothly to Cinema Hero view
renderer.domElement.addEventListener('dblclick', () => {
  setCameraView('hero');
});

// Expose clean control API for instant framing & testing
let renderOnceFn = null;
window.__butterflyApp = {
  setCameraView,
  setMood,
  setEdition,
  state,
  renderNow: () => renderOnceFn && renderOnceFn(),
};

// =========================================================================
// 7. ANIMATION LOOP (LIVING HOROLOGY, POETIC WING BREATHING, SPARKLE FIRE)
// =========================================================================
let elapsedTime = 0;
let lastTimestamp = performance.now();
let currentForeSweep = 0.24;
let currentHindSweep = 0.20;

// Optional URL query params (?edition=amber&view=front&mood=vendome) for instant editorial framing
try {
  const urlParams = new URLSearchParams(window.location.search);
  const initEdition = urlParams.get('edition');
  const initMood = urlParams.get('mood');
  const initView = urlParams.get('view');
  if (initEdition && VALID_EDITIONS.has(initEdition)) setEdition(initEdition);
  if (initMood && VALID_MOODS.has(initMood)) setMood(initMood);
  if (initView && CAMERA_VIEWS[initView]) {
    setCameraView(initView, true);
  }
} catch (_) {
  // Safe fallback inside sandboxed srcdoc/data iframes
}

function scheduleNextFrame(frameDurationMs) {
  if (isSoftwareRenderer || frameDurationMs > 90) {
    const waitMs = Math.min(280, Math.max(100, Math.round(frameDurationMs * 1.1)));
    setTimeout(() => requestAnimationFrame(animate), waitMs);
  } else {
    requestAnimationFrame(animate);
  }
}

function updateAndRender(dt) {
  elapsedTime += dt;
  const t = elapsedTime;

  // 1. Smooth Camera Preset Glide
  if (camTween) {
    camTween.elapsed += dt;
    const u = Math.min(1, camTween.elapsed / camTween.duration);
    const ease = u < 0.5 ? 16 * u * u * u * u * u : 1 - Math.pow(-2 * u + 2, 5) / 2;
    camera.position.lerpVectors(camTween.startPos, camTween.endPos, ease);
    controls.target.lerpVectors(camTween.startTarget, camTween.endTarget, ease);
    if (u >= 1) camTween = null;
  }

  // 2. Living Mechanical Watchmaker Gears inside Dorsal & Lateral Thorax!
  for (let i = 0; i < body.animatedGears.length; i++) {
    const g = body.animatedGears[i];
    g.mesh.rotation[g.axis] += g.speed * dt;
  }

  // 3. Poetic Butterfly Breathing, Wing Flutter & Subtle Hovering Float
  let targetForeSweep;
  let targetHindSweep;
  if (state.wingPoseOverride !== null) {
    targetForeSweep = state.wingPoseOverride;
    targetHindSweep = state.wingPoseOverride * 0.94;
  } else if (state.flutterEnabled) {
    const beat = 0.5 + 0.5 * Math.sin(t * 1.45);
    const beatLag = 0.5 + 0.5 * Math.sin(t * 1.45 - 0.34);
    targetForeSweep = 0.14 + beat * 0.34;
    targetHindSweep = 0.12 + beatLag * 0.30;
  } else {
    targetForeSweep = 0.18;
    targetHindSweep = 0.16;
  }

  const smoothLerp = 1 - Math.exp(-Math.max(dt, 0.016) * 5.0);
  currentForeSweep += (targetForeSweep - currentForeSweep) * smoothLerp;
  currentHindSweep += (targetHindSweep - currentHindSweep) * smoothLerp;

  wings.forewingR.rotation.y = currentForeSweep;
  wings.forewingL.rotation.y = -currentForeSweep;
  wings.hindwingR.rotation.y = currentHindSweep;
  wings.hindwingL.rotation.y = -currentHindSweep;

  const isStrictBlueprint = state.view === 'front' || state.view === 'back' || state.view === 'side';
  const targetFloatY = state.flutterEnabled && !isStrictBlueprint ? Math.sin(t * 1.15) * 0.14 : 0;
  const targetPitchX = state.flutterEnabled && !isStrictBlueprint ? Math.sin(t * 0.85) * 0.032 : 0;
  butterflyRoot.position.y += (targetFloatY - butterflyRoot.position.y) * smoothLerp;
  butterflyRoot.rotation.x += (targetPitchX - butterflyRoot.rotation.x) * smoothLerp;

  for (const ant of body.antennaeGroups) {
    const sway = state.flutterEnabled ? Math.sin(t * 1.8 + ant.side) * 0.028 : 0;
    ant.group.rotation.z = sway;
    ant.group.rotation.x = Math.cos(t * 1.3 + ant.side * 0.5) * 0.018 * (state.flutterEnabled ? 1 : 0);
  }

  // 4. Gently Orbiting Specular Shimmer Light
  sweepKickerLight.position.set(
    Math.cos(t * 0.52) * 6.5,
    3.6 + Math.sin(t * 0.78) * 2.2,
    6.4 + Math.sin(t * 0.44) * 2.5
  );

  // 5. Update Optical Starburst Sparkles & Atmospheric Bokeh Dust
  const sparkleGain = state.sparkleEnabled ? (state.mood === 'vendome' ? 0.62 : 1.18) : 0.0;
  sparkleSystem.update(t, camera, sparkleGain);

  const dustOpacity = state.mood === 'vendome' ? 0.12 : state.mood === 'backlit' ? 0.62 : 0.48;
  bokehDust.update(t, dustOpacity);

  // Align the 3D studio radial spotlight cleanly behind the butterfly from every 360° orbit angle
  camera.getWorldDirection(studioBackdropMat.uniforms.uCamDir.value);
  backdropHalo.lookAt(camera.position);

  controls.update();
  composer.render();
}

renderOnceFn = () => {
  if (state.wingPoseOverride !== null) {
    currentForeSweep = state.wingPoseOverride;
    currentHindSweep = state.wingPoseOverride * 0.94;
  }
  updateAndRender(0.016);
};

function animate(now = performance.now()) {
  const frameStart = performance.now();
  const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
  lastTimestamp = now;
  updateAndRender(dt);
  const frameDurationMs = performance.now() - frameStart;
  scheduleNextFrame(frameDurationMs);
}

// =========================================================================
// 8. RESIZE HANDLER & SMOOTH ENTRANCE
// =========================================================================
function handleResize() {
  const { w, h } = getStageSize();
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(
    Math.floor(w * (isSoftwareRenderer ? 0.35 : 0.5)),
    Math.floor(h * (isSoftwareRenderer ? 0.35 : 0.5))
  );
}

window.addEventListener('resize', handleResize);
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(handleResize).observe(stage);
}

// Hide loading veil smoothly after initial frame compiles
requestAnimationFrame(() => {
  handleResize();
  animate();
  setTimeout(() => {
    const veil = document.getElementById('loading-veil');
    if (veil) veil.classList.add('is-hidden');
  }, 300);
});
