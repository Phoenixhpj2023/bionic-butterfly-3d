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
import { createSkyEnvironment } from './skyEnvironment.js';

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

const camera = new THREE.PerspectiveCamera(34, initSize.w / initSize.h, 0.1, 260);
camera.position.set(8.8, 2.5, 16.8);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.minDistance = 2.0;
controls.maxDistance = 36.0;
controls.target.set(0, 0.55, -0.2);
controls.autoRotate = true;
controls.autoRotateSpeed = 0.36;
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
const VALID_MOODS = new Set(['sky', 'midnight', 'vendome', 'backlit']);
const VALID_EDITIONS = new Set(['emerald', 'amber']);
scene.environment = getStudioEnv('sky', 'emerald');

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
studioBackdrop.visible = false;
scene.add(studioBackdrop);

// Dreamy Parisian Haute Joaillerie 3D Sky Dome, Sunlit Cumulus Cloud Sea, Sunbeams & Wingtip Stardust Wake!
const skyEnv = createSkyEnvironment(renderer);
skyEnv.setEdition('emerald');
skyEnv.setVisible(true);
scene.add(skyEnv.group);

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
backdropHalo.visible = false;
scene.add(backdropHalo);

// =========================================================================
// 3. ASSEMBLE THE BIONIC MECHANICAL BUTTERFLY MASTERPIECE
// =========================================================================
const mats = createJewelryMaterials();
const diamondPaveGeo = createBrilliantDiamondGeometry(1.0, 8);
const diamondSolitaireGeo = createBrilliantDiamondGeometry(1.0, 14);

// flightRig drives world-space soaring trajectory, heading yaw & banking roll;
// butterflyRoot drives aerodynamic pitch & local body/wing motion cleanly with zero gimbal conflicts!
const flightRig = new THREE.Group();
scene.add(flightRig);

const butterflyRoot = new THREE.Group();
flightRig.add(butterflyRoot);

const body = buildButterflyBody(mats, diamondPaveGeo);
butterflyRoot.add(body.bodyGroup);

const wings = buildButterflyWings(mats, diamondPaveGeo, diamondSolitaireGeo);
butterflyRoot.add(wings.forewingR, wings.forewingL, wings.hindwingR, wings.hindwingL);

// Live local wingtip anchor points (forewing solitaire tips + swallowtail pear emerald tips) for stardust wake!
const wingTipAnchors = [
  { mesh: wings.forewingR, local: new THREE.Vector3(3.65, 2.58, -0.10) },
  { mesh: wings.forewingL, local: new THREE.Vector3(-3.65, 2.58, -0.10) },
  { mesh: wings.hindwingR, local: new THREE.Vector3(3.10, -4.18, -0.18) },
  { mesh: wings.hindwingL, local: new THREE.Vector3(-3.10, -4.18, -0.18) },
];
const wingTipsWorld = wingTipAnchors.map(() => new THREE.Vector3());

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
  mood: 'sky',
  view: 'flight',
  flutterEnabled: true,
  orbitEnabled: true,
  sparkleEnabled: true,
  wingPoseOverride: null,
};

const CAMERA_VIEWS = {
  flight: {
    pos: new THREE.Vector3(8.8, 2.5, 16.8),
    target: new THREE.Vector3(0, 0.55, -0.2),
    orbit: true,
    wingPose: null,
  },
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

function isAerodynamicFlightActive() {
  return state.mood === 'sky' && (state.view === 'flight' || state.view === 'hero');
}

function smoothstep01(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes realistic biomechanical butterfly wing-flapping kinematics:
 * - In Sky Flight: natural swallowtail flap-and-glide cadence (energetic asymmetric power downstroke
 *   down to -0.26 rad, silky sweeping dorsal upstroke up to +1.14 rad, hindwing elastic lag,
 *   aerodynamic wing feathering twist, coupled vertical lift surge & tourbillon gear acceleration,
 *   interwoven with buoyant sunlit soaring glides!).
 * - In Studio Showcase: lush full-amplitude poetic butterfly wingbeats (~60° graceful arc).
 */
function computeWingFlapKinematics(t, isSkyFlight) {
  if (isSkyFlight) {
    const cycleDur = 4.8;
    const c = (((t % cycleDur) + cycleDur) % cycleDur) / cycleDur;
    const glideWindow = smoothstep01(0.62, 0.72, c) * (1.0 - smoothstep01(0.90, 0.99, c));
    const flapAmp = 1.0 - glideWindow * 0.90;

    const phase = t * 13.8; // ~2.2 Hz regal swallowtail wingbeat frequency
    const rawWave = Math.sin(phase) + 0.24 * Math.sin(phase * 2.0 - 0.55);
    const normWave = (rawWave + 1.15) / 2.30;

    const lagPhase = phase - 0.30; // organic hindwing phase lag
    const rawLag = Math.sin(lagPhase) + 0.22 * Math.sin(lagPhase * 2.0 - 0.55);
    const normLag = (rawLag + 1.15) / 2.30;

    const glideFore = 0.05 + Math.sin(t * 1.4) * 0.04;
    const glideHind = 0.03 + Math.sin(t * 1.4 - 0.2) * 0.035;

    const activeFore = -0.26 + normWave * 1.40; // [-0.26 .. +1.14 rad] (~80° wing arc!)
    const activeHind = -0.22 + normLag * 1.28;

    const foreSweep = glideFore + (activeFore - glideFore) * flapAmp;
    const hindSweep = glideHind + (activeHind - glideHind) * flapAmp;

    const strokeVel = Math.cos(phase); // <0 = power downstroke, >0 = recovery upstroke
    const featherX = -strokeVel * 0.085 * flapAmp;
    const liftImpulse = (0.5 - normWave) * 0.38 * flapAmp;
    const gearBoost = 1.0 + Math.max(0, -strokeVel) * 1.75 * flapAmp;

    return { foreSweep, hindSweep, featherX, liftImpulse, gearBoost, glideWindow };
  }

  const phase = t * 10.2; // ~1.62 Hz poetic jewelry-showcase butterfly wingbeat
  const rawWave = Math.sin(phase) + 0.20 * Math.sin(phase * 2.0 - 0.5);
  const normWave = (rawWave + 1.12) / 2.24;
  const lagPhase = phase - 0.28;
  const rawLag = Math.sin(lagPhase) + 0.18 * Math.sin(lagPhase * 2.0 - 0.5);
  const normLag = (rawLag + 1.12) / 2.24;

  const foreSweep = -0.14 + normWave * 1.04; // [-0.14 .. +0.90 rad] (~60° graceful flap!)
  const hindSweep = -0.10 + normLag * 0.94;
  const strokeVel = Math.cos(phase);
  const featherX = -strokeVel * 0.055;
  const liftImpulse = (0.5 - normWave) * 0.22;
  const gearBoost = 1.0 + Math.max(0, -strokeVel) * 0.95;

  return { foreSweep, hindSweep, featherX, liftImpulse, gearBoost, glideWindow: 0 };
}

function updateWingTipsWorld() {
  flightRig.updateMatrixWorld(true);
  for (let i = 0; i < wingTipAnchors.length; i++) {
    wingTipsWorld[i].copy(wingTipAnchors[i].local).applyMatrix4(wingTipAnchors[i].mesh.matrixWorld);
  }
}

// Smooth camera transition tween
let camTween = null;

function setCameraView(viewKey, instant = false) {
  const preset = CAMERA_VIEWS[viewKey];
  if (!preset) return;
  state.view = viewKey;
  state.wingPoseOverride = preset.wingPose;

  // Clicking "天际跟拍" automatically launches full Sky Flight mode + flapping!
  if (viewKey === 'flight') {
    state.flutterEnabled = true;
    if (state.mood !== 'sky') {
      setMood('sky', true);
    }
  }

  state.orbitEnabled = preset.orbit;
  controls.autoRotate = state.orbitEnabled;
  controls.autoRotateSpeed = viewKey === 'flight' ? 0.36 : 0.52;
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
      currentFeatherX = 0;
    }
    if (!isAerodynamicFlightActive()) {
      flightRig.position.set(0, 0, 0);
      flightRig.rotation.set(0, 0, 0);
      butterflyRoot.position.set(0, 0, 0);
      butterflyRoot.rotation.set(0, 0, 0);
    } else {
      snapFlightPoseToTime(elapsedTime);
      updateWingTipsWorld();
      skyEnv.seedInitialWake(wingTipsWorld);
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

function setMood(moodKey, skipViewSync = false) {
  if (!VALID_MOODS.has(moodKey)) return;
  state.mood = moodKey;
  const isAmber = state.edition === 'amber';
  const isSky = moodKey === 'sky';
  scene.environment = getStudioEnv(moodKey, state.edition);

  document.body.classList.remove('mood-sky', 'mood-midnight', 'mood-vendome', 'mood-backlit');
  document.body.classList.add(`mood-${moodKey}`);

  document.querySelectorAll('.rail-btn').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.mood === moodKey);
  });

  // Toggle between 3D Sky World & Velvet/Vendôme Studio Enclosure
  skyEnv.setVisible(isSky);
  studioBackdrop.visible = !isSky;
  backdropHalo.visible = !isSky;

  if (isSky) {
    renderer.toneMappingExposure = isAmber ? 1.09 : 1.07;
    ambientLight.intensity = isAmber ? 0.50 : 0.46;
    ambientLight.color.set(isAmber ? '#ffe6dc' : '#dceeff');
    keyLight.intensity = 2.45;
    keyLight.color.set(isAmber ? '#fff0d8' : '#fff8e8');
    rimLight.intensity = 2.25;
    rimLight.color.set(isAmber ? '#ffd4a8' : '#fff2d0');
    backKeyLight.intensity = 1.65;
    emeraldBacklight.intensity = 6.2;
    emeraldBacklight.color.set(isAmber ? '#ffd8a8' : '#fff6dc');
    bloomPass.strength = 0.16;
    bloomPass.threshold = hasHalfFloatRT ? 3.25 : 0.94;
    mats.emeraldDeep.emissiveIntensity = isAmber ? 0.24 : 0.22;
    mats.emeraldWingDeep.emissiveIntensity = isAmber ? 0.24 : 0.22;
    mats.emeraldPale.emissiveIntensity = isAmber ? 0.18 : 0.17;
    mats.emeraldFaceted.emissiveIntensity = isAmber ? 0.30 : 0.28;
    skyEnv.setEdition(state.edition);
  } else if (moodKey === 'midnight') {
    renderer.toneMappingExposure = isAmber ? 1.12 : 1.10;
    ambientLight.intensity = 0.34;
    ambientLight.color.set(isAmber ? '#f5e6e4' : '#dfeee6');
    keyLight.intensity = 2.25;
    keyLight.color.set('#fff6e4');
    rimLight.intensity = 1.45;
    rimLight.color.set(isAmber ? '#fff3f2' : '#e8fff4');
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
    ambientLight.color.set(isAmber ? '#f5e6e4' : '#dfeee6');
    keyLight.intensity = 1.95;
    keyLight.color.set('#fff6e4');
    rimLight.intensity = 1.15;
    rimLight.color.set(isAmber ? '#fff3f2' : '#e8fff4');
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
    ambientLight.color.set(isAmber ? '#f5e6e4' : '#dfeee6');
    keyLight.intensity = 1.48;
    keyLight.color.set('#fff6e4');
    rimLight.intensity = 2.15;
    rimLight.color.set(isAmber ? '#fff3f2' : '#e8fff4');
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

  // When switching cleanly from Sky Flight into a Studio Mood, transition camera from flight tracking to Cinema Hero!
  if (!skipViewSync && !isSky && state.view === 'flight') {
    setCameraView('hero');
  } else if (!skipViewSync && isSky && state.view === 'hero') {
    setCameraView('flight');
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
  skyEnv.setEdition(editionKey);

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
  fillLight.color.set(isAmber ? '#ffe2de' : '#ffe4ad');
  setMood(state.mood, true);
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

// Double-click resets smoothly to Sky Flight or Cinema Hero view
renderer.domElement.addEventListener('dblclick', () => {
  setCameraView(state.mood === 'sky' ? 'flight' : 'hero');
});

// =========================================================================
// 7. ANIMATION LOOP (BIOMECHANICAL WING FLAPPING, SKY FLIGHT & HOROLOGY)
// =========================================================================
let elapsedTime = 0;
let lastTimestamp = performance.now();
let currentForeSweep = 0.08;
let currentHindSweep = 0.06;
let currentFeatherX = 0.0;

function snapFlightPoseToTime(t) {
  const isFlight = isAerodynamicFlightActive();
  const flap = computeWingFlapKinematics(t, isFlight);
  if (state.wingPoseOverride !== null) {
    currentForeSweep = state.wingPoseOverride;
    currentHindSweep = state.wingPoseOverride * 0.94;
    currentFeatherX = 0;
  } else if (state.flutterEnabled) {
    currentForeSweep = flap.foreSweep;
    currentHindSweep = flap.hindSweep;
    currentFeatherX = flap.featherX;
  } else {
    currentForeSweep = 0.14;
    currentHindSweep = 0.12;
    currentFeatherX = 0;
  }

  wings.forewingR.rotation.y = currentForeSweep;
  wings.forewingL.rotation.y = -currentForeSweep;
  wings.hindwingR.rotation.y = currentHindSweep;
  wings.hindwingL.rotation.y = -currentHindSweep;
  wings.forewingR.rotation.x = currentFeatherX;
  wings.forewingL.rotation.x = currentFeatherX;
  wings.hindwingR.rotation.x = currentFeatherX * 0.72;
  wings.hindwingL.rotation.x = currentFeatherX * 0.72;

  if (isFlight) {
    const glideX = Math.sin(t * 0.42) * 1.15;
    const glideY = 0.02 + Math.sin(t * 0.56) * 0.38 + (state.flutterEnabled ? flap.liftImpulse : 0);
    const glideZ = Math.cos(t * 0.35) * 0.48;
    const bankRoll = -Math.cos(t * 0.42) * 0.22;
    const headingYaw = Math.cos(t * 0.42) * 0.18;
    const pitchX = 0.94 + (state.flutterEnabled ? flap.liftImpulse * 0.26 : 0) + Math.sin(t * 0.56) * 0.05;
    flightRig.position.set(glideX, glideY, glideZ);
    flightRig.rotation.set(0, headingYaw, bankRoll);
    butterflyRoot.position.set(0, 0, 0);
    butterflyRoot.rotation.set(pitchX, 0, 0);
  }
}

// Expose clean control API for instant framing & visual QA testing
let renderOnceFn = null;
window.__butterflyApp = {
  setCameraView,
  setMood,
  setEdition,
  state,
  setTime(sec) {
    elapsedTime = sec;
    snapFlightPoseToTime(elapsedTime);
    updateWingTipsWorld();
    if (state.mood === 'sky') {
      skyEnv.seedInitialWake(wingTipsWorld);
    }
    if (renderOnceFn) renderOnceFn();
  },
  renderNow: () => renderOnceFn && renderOnceFn(),
};

// Initialize default Sky Flight mood cleanly (and respect optional URL query params like ?edition=amber&mood=midnight&view=front)
setMood('sky', true);
snapFlightPoseToTime(0.42);
updateWingTipsWorld();
skyEnv.seedInitialWake(wingTipsWorld);

try {
  const urlParams = new URLSearchParams(window.location.search);
  const initEdition = urlParams.get('edition');
  const initMood = urlParams.get('mood');
  const initView = urlParams.get('view');
  if (initEdition && VALID_EDITIONS.has(initEdition)) setEdition(initEdition);
  if (initMood && VALID_MOODS.has(initMood)) setMood(initMood, true);
  if (initView && CAMERA_VIEWS[initView]) {
    setCameraView(initView, true);
  } else if (initMood && initMood !== 'sky') {
    setCameraView('hero', true);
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

  const isSky = state.mood === 'sky';
  const isFlight = isAerodynamicFlightActive();
  const isStrictBlueprint = state.view === 'front' || state.view === 'back' || state.view === 'side';

  // 1. Smooth Camera Preset Glide
  if (camTween) {
    camTween.elapsed += dt;
    const u = Math.min(1, camTween.elapsed / camTween.duration);
    const ease = u < 0.5 ? 16 * u * u * u * u * u : 1 - Math.pow(-2 * u + 2, 5) / 2;
    camera.position.lerpVectors(camTween.startPos, camTween.endPos, ease);
    controls.target.lerpVectors(camTween.startTarget, camTween.endTarget, ease);
    if (u >= 1) camTween = null;
  }

  // 2. Biomechanical Butterfly Wing-Flapping & Aerodynamic Lift Kinematics
  const flap = computeWingFlapKinematics(t, isFlight);
  let targetForeSweep;
  let targetHindSweep;
  let targetFeatherX = 0;

  if (state.wingPoseOverride !== null) {
    targetForeSweep = state.wingPoseOverride;
    targetHindSweep = state.wingPoseOverride * 0.94;
  } else if (state.flutterEnabled) {
    targetForeSweep = flap.foreSweep;
    targetHindSweep = flap.hindSweep;
    targetFeatherX = flap.featherX;
  } else {
    targetForeSweep = isFlight ? 0.08 : 0.18;
    targetHindSweep = isFlight ? 0.06 : 0.16;
  }

  // Crisp wing response during lively flight flapping, silky transitions between presets
  const wingLerp = 1 - Math.exp(-Math.max(dt, 0.016) * (state.wingPoseOverride !== null ? 6.0 : 18.0));
  const poseLerp = 1 - Math.exp(-Math.max(dt, 0.016) * 4.2);

  currentForeSweep += (targetForeSweep - currentForeSweep) * wingLerp;
  currentHindSweep += (targetHindSweep - currentHindSweep) * wingLerp;
  currentFeatherX += (targetFeatherX - currentFeatherX) * wingLerp;

  wings.forewingR.rotation.y = currentForeSweep;
  wings.forewingL.rotation.y = -currentForeSweep;
  wings.hindwingR.rotation.y = currentHindSweep;
  wings.hindwingL.rotation.y = -currentHindSweep;
  wings.forewingR.rotation.x = currentFeatherX;
  wings.forewingL.rotation.x = currentFeatherX;
  wings.hindwingR.rotation.x = currentFeatherX * 0.72;
  wings.hindwingL.rotation.x = currentFeatherX * 0.72;

  // 3. Living Mechanical Watchmaker Gears (accelerate in sync with every wing power-stroke!)
  const gearBoost = state.flutterEnabled && state.wingPoseOverride === null ? flap.gearBoost : 1.0;
  for (let i = 0; i < body.animatedGears.length; i++) {
    const g = body.animatedGears[i];
    g.mesh.rotation[g.axis] += g.speed * gearBoost * dt;
  }

  // 4. Aerodynamic 3D Sky Flight Soaring Path vs. Upright Studio Hover
  let targetRigX = 0;
  let targetRigY = 0;
  let targetRigZ = 0;
  let targetRigYaw = 0;
  let targetRigRoll = 0;
  let targetBodyY = 0;
  let targetBodyPitchX = 0;

  if (isFlight) {
    const activeFly = state.flutterEnabled ? 1.0 : 0.35;
    targetRigX = Math.sin(t * 0.42) * 1.15 * activeFly;
    targetRigY = 0.02 + Math.sin(t * 0.56) * 0.38 * activeFly + (state.flutterEnabled ? flap.liftImpulse : 0);
    targetRigZ = Math.cos(t * 0.35) * 0.48 * activeFly;
    targetRigRoll = -Math.cos(t * 0.42) * 0.22 * activeFly;
    targetRigYaw = Math.cos(t * 0.42) * 0.18 * activeFly;
    // Pitch torso forward ~54° so head leads forward-up (+Z/+Y), dorsal gears face the sky, legs tuck underneath!
    targetBodyPitchX = 0.94 + (state.flutterEnabled ? flap.liftImpulse * 0.26 : 0) + Math.sin(t * 0.56) * 0.05 * activeFly;
  } else if (state.flutterEnabled && !isStrictBlueprint) {
    targetBodyY = flap.liftImpulse * 0.75 + Math.sin(t * 1.15) * 0.10;
    targetBodyPitchX = Math.sin(t * 0.85) * 0.036 + flap.liftImpulse * 0.10;
  }

  flightRig.position.x += (targetRigX - flightRig.position.x) * poseLerp;
  flightRig.position.y += (targetRigY - flightRig.position.y) * poseLerp;
  flightRig.position.z += (targetRigZ - flightRig.position.z) * poseLerp;
  flightRig.rotation.y += (targetRigYaw - flightRig.rotation.y) * poseLerp;
  flightRig.rotation.z += (targetRigRoll - flightRig.rotation.z) * poseLerp;

  butterflyRoot.position.y += (targetBodyY - butterflyRoot.position.y) * poseLerp;
  butterflyRoot.rotation.x += (targetBodyPitchX - butterflyRoot.rotation.x) * poseLerp;

  // Antennae aerodynamic slipstream vibration & sway
  for (const ant of body.antennaeGroups) {
    const freq = isFlight ? 4.2 : 1.9;
    const sway = state.flutterEnabled ? Math.sin(t * freq + ant.side) * (isFlight ? 0.042 : 0.028) : 0;
    ant.group.rotation.z = sway;
    ant.group.rotation.x =
      (isFlight ? -0.14 : 0) + Math.cos(t * (freq * 0.75) + ant.side * 0.5) * 0.024 * (state.flutterEnabled ? 1 : 0);
  }

  // 5. Update 3D Sky World, Streaming Cumulus Cloud Sea & Live Wingtip Stardust Wake!
  if (isSky) {
    updateWingTipsWorld();
    const cruiseSpeed = isFlight ? (state.flutterEnabled ? 5.2 + flap.glideWindow * 1.4 : 2.2) : 1.6;
    skyEnv.update(dt, t, wingTipsWorld, isFlight && state.flutterEnabled, cruiseSpeed);
  }

  // 6. Gently Orbiting Specular Shimmer Light
  sweepKickerLight.position.set(
    Math.cos(t * 0.52) * 6.5,
    3.6 + Math.sin(t * 0.78) * 2.2,
    6.4 + Math.sin(t * 0.44) * 2.5
  );

  // 7. Update Optical Starburst Sparkles & Atmospheric Bokeh Dust
  const sparkleGain = state.sparkleEnabled
    ? isSky ? 1.08 : state.mood === 'vendome' ? 0.62 : 1.18
    : 0.0;
  sparkleSystem.update(t, camera, sparkleGain);

  const dustOpacity = isSky ? 0.26 : state.mood === 'vendome' ? 0.12 : state.mood === 'backlit' ? 0.62 : 0.48;
  bokehDust.update(t, dustOpacity);

  // Align the 3D studio radial spotlight cleanly behind the butterfly from every 360° orbit angle
  if (!isSky) {
    camera.getWorldDirection(studioBackdropMat.uniforms.uCamDir.value);
    backdropHalo.lookAt(camera.position);
  }

  controls.update();
  composer.render();
}

renderOnceFn = () => {
  if (state.wingPoseOverride !== null) {
    currentForeSweep = state.wingPoseOverride;
    currentHindSweep = state.wingPoseOverride * 0.94;
    currentFeatherX = 0;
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
