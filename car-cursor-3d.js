/**
 * HUNTERZ — 3D Moving Supercar Cursor (Three.js + GLTFLoader)
 * Loads assets/models/hunterz-car.glb on desktop fine-pointer devices only.
 * Drives toward the pointer with acceleration/deceleration, wheel spin, front steering,
 * turn tilt, subtle sharp-turn drift, orange underglow, and rear brake lights.
 */

import * as THREE from "./assets/vendor/three/three.module.min.js";
import { GLTFLoader } from "./assets/vendor/three/GLTFLoader.js";

(function initHunterz3dCarCursor() {
  "use strict";

  const fineHoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  const coarsePointerQuery = window.matchMedia("(pointer: coarse)");
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const canUse3dCursor = () =>
    fineHoverQuery.matches &&
    !coarsePointerQuery.matches &&
    !reducedMotionQuery.matches &&
    window.innerWidth >= 768 &&
    !(navigator.maxTouchPoints > 0 && !fineHoverQuery.matches);

  if (!canUse3dCursor()) return;

  const canvas = document.getElementById("car-cursor-canvas");
  if (!canvas) return;

  const CANVAS_SIZE = 220;
  const HALF_CANVAS = CANVAS_SIZE * 0.5;
  const NOSE_LEAD_PX = 14;
  const MODEL_URL = "assets/models/hunterz-car.glb";

  // Pre-build renderer with transparent background for smooth page overlay
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      premultipliedAlpha: true
    });
  } catch {
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(CANVAS_SIZE, CANVAS_SIZE, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;

  const scene = new THREE.Scene();

  // Elevated chase-overhead perspective so 3D form, wheels, lights & steering stay legible
  const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 100);
  camera.position.set(0, 23.2, 8.2);
  camera.lookAt(0, 0.35, 0);

  // Studio automotive lighting + procedural softbox reflections so gloss-black pops over #000000
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b0b0e);

  const softboxTop = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 14),
    new THREE.MeshBasicMaterial({ color: 0xfff6ee, side: THREE.DoubleSide })
  );
  softboxTop.position.set(0, 12, 0);
  softboxTop.rotation.x = Math.PI / 2;
  envScene.add(softboxTop);

  const softboxSideOrange = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 6),
    new THREE.MeshBasicMaterial({ color: 0xff7a26, side: THREE.DoubleSide })
  );
  softboxSideOrange.position.set(-12, 4, 0);
  softboxSideOrange.rotation.y = Math.PI / 2;
  envScene.add(softboxSideOrange);

  const softboxRimWhite = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 6),
    new THREE.MeshBasicMaterial({ color: 0xdce6f5, side: THREE.DoubleSide })
  );
  softboxRimWhite.position.set(12, 5, 2);
  softboxRimWhite.rotation.y = -Math.PI / 2;
  envScene.add(softboxRimWhite);

  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const hemiLight = new THREE.HemisphereLight(0xfff5ec, 0x261005, 1.35);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
  keyLight.position.set(5, 16, 7);
  scene.add(keyLight);

  const rimOrangeLight = new THREE.DirectionalLight(0xff6b1a, 2.5);
  rimOrangeLight.position.set(-8, 7, -6);
  scene.add(rimOrangeLight);

  // Procedural radial glow textures for underglow shadow & red rear braking bloom
  function makeRadialTexture(stops) {
    const texCanvas = document.createElement("canvas");
    texCanvas.width = 256;
    texCanvas.height = 256;
    const ctx = texCanvas.getContext("2d");
    const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 124);
    stops.forEach(([offset, color]) => grad.addColorStop(offset, color));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(texCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const carRoot = new THREE.Group();
  carRoot.rotation.order = "YXZ";
  scene.add(carRoot);

  // Soft black drop shadow + burnt-orange ambient underglow under chassis
  const shadowMat = new THREE.MeshBasicMaterial({
    map: makeRadialTexture([
      [0.0, "rgba(0, 0, 0, 0.84)"],
      [0.45, "rgba(0, 0, 0, 0.56)"],
      [0.72, "rgba(204, 85, 0, 0.30)"],
      [0.9, "rgba(204, 85, 0, 0.08)"],
      [1.0, "rgba(0, 0, 0, 0)"]
    ]),
    transparent: true,
    depthWrite: false
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6.8), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.015, 0);
  carRoot.add(shadowPlane);

  const underglowLight = new THREE.PointLight(0xff5500, 2.2, 6.2, 1.5);
  underglowLight.position.set(0, 0.32, 0.1);
  carRoot.add(underglowLight);

  // Rear red brake floor bloom + point light driven dynamically on deceleration
  const brakeBloomMat = new THREE.MeshBasicMaterial({
    map: makeRadialTexture([
      [0.0, "rgba(255, 42, 18, 0.95)"],
      [0.35, "rgba(255, 18, 8, 0.52)"],
      [0.72, "rgba(180, 0, 0, 0.14)"],
      [1.0, "rgba(0, 0, 0, 0)"]
    ]),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.12
  });
  const brakeBloomPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.0), brakeBloomMat);
  brakeBloomPlane.rotation.x = -Math.PI / 2;
  brakeBloomPlane.position.set(0, 0.025, -2.95);
  carRoot.add(brakeBloomPlane);

  const brakeLight = new THREE.PointLight(0xff1408, 0.25, 6.0, 1.4);
  brakeLight.position.set(0, 0.9, -2.85);
  carRoot.add(brakeLight);

  // Body tilt group (suspension lean during turns + brake pitch)
  const bodyTiltGroup = new THREE.Group();
  bodyTiltGroup.position.set(0, 0.35, 0);
  carRoot.add(bodyTiltGroup);

  const wheelRig = {
    frontLeft: null,
    frontRight: null,
    rearLeft: null,
    rearRight: null
  };
  const brakeMaterials = [];
  let modelReady = false;
  let rafId = null;

  // Load real 3D GLB model asynchronously without blocking page startup
  const loader = new GLTFLoader();
  loader.load(
    MODEL_URL,
    (gltf) => {
      if (!fineHoverQuery.matches || reducedMotionQuery.matches) return;

      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const center = box.getCenter(new THREE.Vector3());

      // Center car at origin with tyres resting cleanly on y = 0 (+Z = forward nose)
      const modelContainer = new THREE.Group();
      root.position.set(-center.x, -box.min.y, -center.z);
      modelContainer.add(root);
      modelContainer.position.set(0, -0.35, 0);
      modelContainer.updateMatrixWorld(true);

      // Enhance materials while preserving authentic glossy black & orange look
      root.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mat) => {
          const name = mat.name || "";
          if (name === "TEX.035") {
            mat.envMapIntensity = 2.35;
            if ("clearcoat" in mat) mat.clearcoat = Math.max(mat.clearcoat || 0, 0.95);
            if ("clearcoatRoughness" in mat) mat.clearcoatRoughness = 0.07;
          } else if (name === "TEX.013") {
            // Signature amber-orange BMW headlights / angel eyes
            mat.emissiveIntensity = 2.3;
          } else if (name === "TEX.010") {
            // Real rear taillight bar emissive
            brakeMaterials.push({ mat, base: 1.0, peak: 5.4, tintRed: false });
          } else if (name === "TEX.016") {
            // Rear brake lens housings & lower bumper reflectors
            mat.emissive = new THREE.Color(0xff1408);
            brakeMaterials.push({ mat, base: 0.15, peak: 2.2, tintRed: true });
          } else if (name.startsWith("esr_cs1") || name.startsWith("JANTE")) {
            mat.envMapIntensity = 1.7;
          } else if ("envMapIntensity" in mat) {
            mat.envMapIntensity = Math.max(mat.envMapIntensity || 1, 1.35);
          }
          mat.needsUpdate = true;
        });
      });

      // Attach chassis to bodyTiltGroup first
      bodyTiltGroup.add(modelContainer);
      bodyTiltGroup.updateMatrixWorld(true);

      // Build normalized lookup so GLTFLoader name sanitization (dots/spaces) never misses wheel nodes
      const normName = (s) => String(s || "").replace(/[^a-z0-9]/gi, "").toLowerCase();
      const nodesByNorm = new Map();
      root.traverse((obj) => {
        const key = normName(obj.name);
        if (key && !nodesByNorm.has(key)) nodesByNorm.set(key, obj);
      });

      // Extract & re-pivot the 4 individual wheels for realistic steering & forward rotation
      const attachWheel = (tireName, rimName, isFront) => {
        const tireNode = nodesByNorm.get(normName(tireName)) || null;
        const rimNode = nodesByNorm.get(normName(rimName)) || null;
        if (!tireNode && !rimNode) return null;

        const measureTarget = tireNode || rimNode;
        measureTarget.updateMatrixWorld(true);
        const wBox = new THREE.Box3().setFromObject(measureTarget);
        const wCenter = wBox.getCenter(new THREE.Vector3());
        const wRadius = Math.max(0.25, (wBox.max.y - wBox.min.y) * 0.5);

        const steerPivot = new THREE.Group();
        steerPivot.position.copy(wCenter);
        carRoot.add(steerPivot);
        steerPivot.updateMatrixWorld(true);

        const spinPivot = new THREE.Group();
        steerPivot.add(spinPivot);
        spinPivot.updateMatrixWorld(true);

        if (tireNode) spinPivot.attach(tireNode);
        if (rimNode) spinPivot.attach(rimNode);

        return { steerPivot, spinPivot, radius: wRadius, isFront };
      };

      wheelRig.frontLeft = attachWheel("Tire_108", "esr cs1 gloss black_109", true);
      wheelRig.frontRight = attachWheel("Tire.004_114", "esr cs1 gloss black.004_115", true);
      wheelRig.rearLeft = attachWheel("Tire.002_110", "esr cs1 gloss black.002_111", false);
      wheelRig.rearRight = attachWheel("Tire.003_112", "esr cs1 gloss black.003_113", false);

      modelReady = true;
      document.body.classList.add("has-3d-car-cursor");
      renderFrame();
      startLoop();
    },
    undefined,
    () => {
      // Fail gracefully back to native cursor if WebGL/model load fails
      canvas.style.display = "none";
      document.body.classList.remove("has-3d-car-cursor");
    }
  );

  // Smooth physics state (screen px)
  let mouseX = window.innerWidth * 0.5;
  let mouseY = window.innerHeight * 0.5;
  let hasMouseMoved = false;
  let hasRenderedOnce = false;
  let isOverTextInput = false;
  let isWindowInside = true;

  let carX = mouseX;
  let carY = mouseY;
  let vx = 0;
  let vy = 0;
  let prevSpeed = 0;
  let travelYaw = Math.PI * 0.25; // sleek parked 3/4 diagonal angle initially
  let visualYaw = travelYaw;
  let driftSlip = 0;
  let steerAngle = 0;
  let rollAngle = 0;
  let pitchAngle = 0;
  let wheelSpin = 0;
  let brakeIntensity = 0;
  let brakeHoldTimer = 0;

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function isTextControl(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    if (tag === "TEXTAREA" || tag === "SELECT") return true;
    if (tag === "INPUT") {
      const t = (el.getAttribute("type") || "text").toLowerCase();
      return ["text", "email", "tel", "password", "number", "search", "url"].includes(t);
    }
    return Boolean(el.closest("[contenteditable='true']"));
  }

  function updateVisibility() {
    if (!modelReady) return;
    const active = hasMouseMoved && isWindowInside && canUse3dCursor();
    canvas.classList.toggle("is-visible", active);
    canvas.classList.toggle("is-text-dimmed", active && isOverTextInput);
    if (active) hasRenderedOnce = false;
  }

  window.addEventListener(
    "pointermove",
    (ev) => {
      if (ev.pointerType && ev.pointerType !== "mouse" && ev.pointerType !== "pen") return;
      mouseX = ev.clientX;
      mouseY = ev.clientY;
      isWindowInside = true;
      isOverTextInput = isTextControl(ev.target);
      if (!hasMouseMoved) {
        hasMouseMoved = true;
        carX = mouseX;
        carY = mouseY;
      }
      updateVisibility();
    },
    { passive: true }
  );

  document.addEventListener(
    "mouseleave",
    () => {
      isWindowInside = false;
      updateVisibility();
    },
    { passive: true }
  );

  window.addEventListener(
    "blur",
    () => {
      isWindowInside = false;
      updateVisibility();
    },
    { passive: true }
  );

  const handleCapabilityChange = () => {
    const allowed = canUse3dCursor();
    document.body.classList.toggle("has-3d-car-cursor", allowed && modelReady);
    if (!allowed) {
      canvas.classList.remove("is-visible");
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else if (modelReady && rafId === null) {
      hasRenderedOnce = false;
      updateVisibility();
      startLoop();
    }
  };
  fineHoverQuery.addEventListener("change", handleCapabilityChange);
  coarsePointerQuery.addEventListener("change", handleCapabilityChange);
  reducedMotionQuery.addEventListener("change", handleCapabilityChange);
  window.addEventListener("resize", handleCapabilityChange, { passive: true });

  let lastTime = performance.now();

  function renderFrame() {
    renderer.render(scene, camera);
  }

  function stepPhysics(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (modelReady && hasMouseMoved && isWindowInside) {
      // Target point sits slightly behind nose tip along current heading so front bumper meets cursor tip
      const headX = Math.sin(travelYaw);
      const headY = Math.cos(travelYaw);
      const targetX = mouseX - headX * NOSE_LEAD_PX;
      const targetY = mouseY - headY * NOSE_LEAD_PX;

      const dx = targetX - carX;
      const dy = targetY - carY;
      const dist = Math.hypot(dx, dy);

      // Desired velocity capped smoothly for gradual acceleration & braking deceleration
      const maxSpeed = 2400;
      const desiredSpeed = Math.min(maxSpeed, dist * 13.5);
      const dirX = dist > 0.001 ? dx / dist : 0;
      const dirY = dist > 0.001 ? dy / dist : 0;
      const desiredVx = dirX * desiredSpeed;
      const desiredVy = dirY * desiredSpeed;

      const speedNow = Math.hypot(vx, vy);
      const accelRate = desiredSpeed > speedNow ? 10.5 : 13.5;
      const vBlend = 1 - Math.exp(-accelRate * dt);
      vx += (desiredVx - vx) * vBlend;
      vy += (desiredVy - vy) * vBlend;

      if (dist < 0.35 && speedNow < 6) {
        vx = 0;
        vy = 0;
        carX = targetX;
        carY = targetY;
      } else {
        carX += vx * dt;
        carY += vy * dt;
      }

      const speed = Math.hypot(vx, vy);
      const longAccel = (speed - prevSpeed) / dt;
      prevSpeed = speed;

      // Steering direction aligned smoothly to travel velocity
      let yawDelta = 0;
      if (speed > 22) {
        const targetYaw = Math.atan2(vx, vy);
        yawDelta = wrapAngle(targetYaw - travelYaw);
        const turnBlend = 1 - Math.exp(-12.5 * dt);
        travelYaw = wrapAngle(travelYaw + yawDelta * turnBlend);
      }

      const speedNorm = Math.min(1, speed / 900);

      // Front wheel steering angle & subtle sharp-turn tail drift
      const targetSteer = Math.max(-0.46, Math.min(0.46, yawDelta * 0.72));
      steerAngle += (targetSteer - steerAngle) * (1 - Math.exp(-15 * dt));

      const sharpTurn = Math.abs(yawDelta) > 0.18 ? yawDelta : yawDelta * 0.35;
      const targetDrift = Math.max(-0.20, Math.min(0.20, sharpTurn * speedNorm * 0.32));
      driftSlip += (targetDrift - driftSlip) * (1 - Math.exp(-9 * dt));

      visualYaw = travelYaw + driftSlip;

      // Subtle body suspension lean toward outside of turn + acceleration squat / brake nose-dive
      const targetRoll = Math.max(-0.11, Math.min(0.11, yawDelta * speedNorm * 0.22));
      rollAngle += (targetRoll - rollAngle) * (1 - Math.exp(-11 * dt));

      const targetPitch = Math.max(-0.055, Math.min(0.065, (-longAccel / 4500) * 0.14));
      pitchAngle += (targetPitch - pitchAngle) * (1 - Math.exp(-10 * dt));

      // Wheel spin speed proportional to actual displacement (car ~88px long, wheel radius ~6px in screen px)
      const pxPerWheelMeter = 17.5;
      const worldMove = (speed * dt) / pxPerWheelMeter;
      wheelSpin += worldMove / 0.354;

      // Realistic braking lights: flare up on deceleration and hold briefly right as car comes to stop
      const isDecelerating = longAccel < -220 || (dist < 42 && speed > 40);
      if (isDecelerating) {
        brakeHoldTimer = 0.34;
      } else if (brakeHoldTimer > 0) {
        brakeHoldTimer = Math.max(0, brakeHoldTimer - dt);
      }

      const targetBrake =
        isDecelerating || brakeHoldTimer > 0
          ? Math.min(1, 0.55 + Math.max(0, -longAccel / 3200) * 0.45)
          : speed < 14
            ? 0.24
            : 0.04;
      brakeIntensity += (targetBrake - brakeIntensity) * (1 - Math.exp(-14 * dt));

      // Apply transforms cleanly to 3D rig
      carRoot.rotation.y = visualYaw;
      bodyTiltGroup.rotation.z = rollAngle;
      bodyTiltGroup.rotation.x = pitchAngle;

      [wheelRig.frontLeft, wheelRig.frontRight, wheelRig.rearLeft, wheelRig.rearRight].forEach((w) => {
        if (!w) return;
        if (w.isFront) w.steerPivot.rotation.y = steerAngle;
        w.spinPivot.rotation.x = wheelSpin;
      });

      brakeMaterials.forEach((b) => {
        b.mat.emissiveIntensity = b.base + (b.peak - b.base) * brakeIntensity;
      });
      brakeLight.intensity = 0.25 + brakeIntensity * 4.2;
      brakeBloomMat.opacity = 0.08 + brakeIntensity * 0.85;

      // Update screen translation via GPU-composited transform
      canvas.style.transform = `translate3d(${(carX - HALF_CANVAS).toFixed(2)}px, ${(carY - HALF_CANVAS).toFixed(2)}px, 0)`;

      const needsRender =
        !hasRenderedOnce ||
        dist > 0.35 ||
        speed > 0.25 ||
        brakeHoldTimer > 0 ||
        Math.abs(steerAngle) > 0.002 ||
        Math.abs(rollAngle) > 0.002 ||
        Math.abs(pitchAngle) > 0.002 ||
        Math.abs(driftSlip) > 0.002 ||
        Math.abs(brakeIntensity - targetBrake) > 0.004;

      if (needsRender) {
        renderFrame();
        hasRenderedOnce = true;
      }
    }

    rafId = requestAnimationFrame(stepPhysics);
  }

  function startLoop() {
    if (rafId !== null) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(stepPhysics);
  }

  // Expose light inspection hook purely for automated QA verification
  window.__HUNTERZ_3D_CURSOR__ = () => ({
    modelReady,
    carX: Math.round(carX * 10) / 10,
    carY: Math.round(carY * 10) / 10,
    visualYaw: Math.round(visualYaw * 1000) / 1000,
    steerAngle: Math.round(steerAngle * 1000) / 1000,
    wheelSpin: Math.round(wheelSpin * 1000) / 1000,
    rollAngle: Math.round(rollAngle * 1000) / 1000,
    pitchAngle: Math.round(pitchAngle * 1000) / 1000,
    driftSlip: Math.round(driftSlip * 1000) / 1000,
    brakeIntensity: Math.round(brakeIntensity * 1000) / 1000,
    hasWheels: Boolean(wheelRig.frontLeft && wheelRig.frontRight && wheelRig.rearLeft && wheelRig.rearRight),
    brakeMaterialsCount: brakeMaterials.length
  });
})();
