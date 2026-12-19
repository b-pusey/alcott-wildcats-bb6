// ============================================================================
// ALCOTT WILDCATS — REAL 3D WEBGL PLAYER & ARENA PEDESTAL ENGINE (Three.js)
// Smooth 360° drag-to-rotate turntable, dynamic front/back jersey textures,
// live gear customization (jersey, shorts, kicks, socks, sleeves, tights,
// headgear, basketball prop, skin tone, hair style), and camera presets.
// ============================================================================

import * as THREE from "./vendor/three.module.min.js";
import { resolveKitColors } from "./player-gear.js";

const CAMERA_PRESETS = {
  front: { pos: new THREE.Vector3(0, 1.06, 4.18), target: new THREE.Vector3(0, 0.95, 0), rotY: 0 },
  back:  { pos: new THREE.Vector3(0, 1.08, 4.18), target: new THREE.Vector3(0, 0.95, 0), rotY: Math.PI },
  kicks: { pos: new THREE.Vector3(0.42, 0.42, 1.78), target: new THREE.Vector3(0, 0.24, 0.04), rotY: -0.35 }
};

export class Player3DStage {
  constructor(container, options = {}) {
    this.container = container;
    this.siteRoot = options.siteRoot || "";
    this.onInteract = options.onInteract || null;
    this.onSpinToggle = options.onSpinToggle || null;

    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.autoSpin = !this.reducedMotion;
    this.autoSpinSpeed = 0.34; // rad/s — smooth showroom speed
    this.dragging = false;
    this.pointerId = null;
    this.lastX = 0;
    this.lastY = 0;
    this.spinVel = 0;
    this.rotY = -0.22; // slight 3/4 hero stance initially
    this.targetRotY = null;
    this.camElevationOffset = 0;
    this.camPreset = "front";
    this.camPosGoal = CAMERA_PRESETS.front.pos.clone();
    this.camTargetGoal = CAMERA_PRESETS.front.target.clone();
    this.camTargetCurrent = CAMERA_PRESETS.front.target.clone();

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.destroyed = false;
    this.mascotImg = null;
    this.playerMeta = { number: 1, backName: "WILDCATS" };
    this.fit = null;
    this.disposables = [];
    this.upperBodyGroup = null;
    this.spinningBall = null;
    this.tieTails = [];

    this._initRenderer();
    this._initScene();
    this._initLights();
    this._initPedestal();
    this._initArenaParticles();
    this._bindEvents();
    this._loadMascotForPedestal();
    this._startLoop();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.renderer.domElement.className = "player3d-canvas";
    this.renderer.domElement.setAttribute("aria-label", "Interactive 3D basketball player — drag left or right to rotate 360 degrees");
    this.container.innerHTML = "";
    this.container.appendChild(this.renderer.domElement);

    const rect = this.container.getBoundingClientRect();
    const w = Math.max(240, rect.width || 560);
    const h = Math.max(240, rect.height || 640);
    this.renderer.setSize(w, h, false);

    this.camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
    this.camera.position.copy(this.camPosGoal);
    this.camera.lookAt(this.camTargetCurrent);
  }

  _initScene() {
    this.scene = new THREE.Scene();

    // Turntable group rotates smoothly as one unit (pedestal + player)
    this.turntable = new THREE.Group();
    this.turntable.rotation.y = this.rotY;
    this.scene.add(this.turntable);

    // Player root (sits on top of pedestal at y = 0)
    this.playerRoot = new THREE.Group();
    this.turntable.add(this.playerRoot);
  }

  _initLights() {
    // Soft studio ambient hemisphere
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0b1736, 0.95);
    this.scene.add(hemi);

    // Overhead Arena Key Spotlight (casts soft shadow onto pedestal)
    const key = new THREE.SpotLight(0xfff8eb, 34, 18, Math.PI / 4.2, 0.55, 1.35);
    key.position.set(1.6, 5.4, 3.2);
    key.target.position.set(0, 0.85, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    key.shadow.radius = 4;
    this.scene.add(key);
    this.scene.add(key.target);

    // Electric Cyan Rim Light (left-back — signature NBA 2K edge highlight)
    const rimCyan = new THREE.DirectionalLight(0x38bdf8, 2.35);
    rimCyan.position.set(-3.2, 2.6, -2.4);
    this.scene.add(rimCyan);

    // Wildcat Gold Rim/Fill Light (right-back)
    const rimGold = new THREE.DirectionalLight(0xfbbf24, 1.55);
    rimGold.position.set(3.1, 2.1, -1.9);
    this.scene.add(rimGold);

    // Front soft bounce so jersey numbers & face always read cleanly
    const frontFill = new THREE.DirectionalLight(0xe0f2fe, 1.15);
    frontFill.position.set(-0.6, 1.5, 4.0);
    this.scene.add(frontFill);

    // Upward glow bounce from the glowing pedestal ring onto the sneakers
    const underBounce = new THREE.PointLight(0x38bdf8, 1.25, 3.2, 1.8);
    underBounce.position.set(0, 0.14, 0.45);
    this.scene.add(underBounce);
  }

  _initPedestal() {
    this.pedestalGroup = new THREE.Group();
    this.turntable.add(this.pedestalGroup);

    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x0d1b38,
      metalness: 0.72,
      roughness: 0.28
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x050b18,
      metalness: 0.55,
      roughness: 0.45
    });
    const cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.5,
      roughness: 0.2
    });
    const goldGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.9,
      roughness: 0.25
    });

    // Lower heavy flared base
    const baseLower = new THREE.Mesh(new THREE.CylinderGeometry(0.90, 0.98, 0.10, 64), metalMat);
    baseLower.position.y = -0.15;
    baseLower.receiveShadow = true;
    this.pedestalGroup.add(baseLower);

    // Mid recessed dark collar
    const baseMid = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.87, 0.06, 64), darkTrimMat);
    baseMid.position.y = -0.07;
    this.pedestalGroup.add(baseMid);

    // Top turntable deck (top face sits cleanly at y = 0)
    this.pedestalDeckMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.26,
      metalness: 0.22
    });
    this.pedestalDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.83, 0.85, 0.04, 64),
      [metalMat, this.pedestalDeckMat, darkTrimMat]
    );
    this.pedestalDeck.position.y = -0.02;
    this.pedestalDeck.receiveShadow = true;
    this.pedestalGroup.add(this.pedestalDeck);

    // Outer cyan LED halo ring
    const haloCyan = new THREE.Mesh(new THREE.TorusGeometry(0.855, 0.015, 16, 80), cyanGlowMat);
    haloCyan.rotation.x = Math.PI / 2;
    haloCyan.position.y = -0.032;
    this.pedestalGroup.add(haloCyan);

    // Lower gold accent ring
    const haloGold = new THREE.Mesh(new THREE.TorusGeometry(0.925, 0.008, 12, 80), goldGlowMat);
    haloGold.rotation.x = Math.PI / 2;
    haloGold.position.y = -0.105;
    this.pedestalGroup.add(haloGold);

    // Radial neon tick markers around the pedestal bevel (16 pro turntable ticks)
    const tickGeo = new THREE.BoxGeometry(0.022, 0.012, 0.065);
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const tick = new THREE.Mesh(tickGeo, i % 4 === 0 ? goldGlowMat : cyanGlowMat);
      tick.position.set(Math.sin(angle) * 0.885, -0.095, Math.cos(angle) * 0.885);
      tick.rotation.y = angle;
      this.pedestalGroup.add(tick);
    }

    // Subtle stationary overhead spotlight cone (gives arena-floor atmosphere)
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.18, 3.6, 40, 1, true), coneMat);
    cone.position.y = 1.82;
    this.scene.add(cone);

    this._redrawPedestalDeck();
  }

  _loadMascotForPedestal() {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      this.mascotImg = img;
      this._redrawPedestalDeck();
    };
    img.src = `${this.siteRoot}assets/wildcat-mascot.png`;
  }

  _redrawPedestalDeck() {
    const size = 1024;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    const cx = size / 2;
    const cy = size / 2;

    // Dark radial metallic court base
    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 512);
    bg.addColorStop(0, "#112a5c");
    bg.addColorStop(0.55, "#081736");
    bg.addColorStop(1, "#030918");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Subtle hardwood plank grain arcs / lines
    ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
    ctx.lineWidth = 2;
    for (let r = 120; r < 500; r += 55) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center court lines
    ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 455, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 385, 0, Math.PI * 2);
    ctx.stroke();

    // Inner bright emblem disc
    if (this.mascotImg) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.arc(cx, cy, 290, 0, Math.PI * 2);
      ctx.clip();
      const s = 480;
      ctx.drawImage(this.mascotImg, cx - s / 2, cy - s / 2, s, s);
      ctx.restore();
    }

    // Crisp circular rim text ("ALCOTT WILDCATS · 2026-27")
    ctx.save();
    ctx.font = "800 34px Oswald, sans-serif";
    ctx.fillStyle = "rgba(224, 242, 254, 0.72)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const text = "★  ALCOTT WILDCATS  ★  6TH GRADE HOOPS  ";
    const rText = 420;
    for (let i = 0; i < text.length; i++) {
      const a = (i / text.length) * Math.PI * 2 - Math.PI / 2;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * rText, cy + Math.sin(a) * rText);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(text[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();

    if (this.pedestalDeckMat.map) this.pedestalDeckMat.map.dispose();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.pedestalDeckMat.map = tex;
    this.pedestalDeckMat.needsUpdate = true;
  }

  _initArenaParticles() {
    const count = 42;
    const positions = new Float32Array(count * 3);
    this.particleSeeds = [];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.55 + Math.random() * 0.72;
      const y = Math.random() * 2.2;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
      this.particleSeeds.push({ angle, radius, speed: 0.12 + Math.random() * 0.22, drift: (Math.random() - 0.5) * 0.25 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x7dd3fc,
      size: 0.032,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.particles = new THREE.Points(geo, mat);
    this.scene.add(this.particles);
  }

  // --------------------------------------------------------------------------
  // PUBLIC API
  // --------------------------------------------------------------------------
  setPlayer(meta, fit, options = {}) {
    this.playerMeta = {
      number: meta.number ?? 1,
      backName: (meta.backName || "WILDCATS").toUpperCase()
    };
    this.fit = { ...fit };
    this._rebuildPlayer();

    if (options.swoosh && !this.reducedMotion) {
      this.spinVel = 4.6;
      this.targetRotY = null;
    }
  }

  updateFit(fit) {
    this.fit = { ...fit };
    this._rebuildPlayer();
  }

  setCameraPreset(preset) {
    const cfg = CAMERA_PRESETS[preset] || CAMERA_PRESETS.front;
    this.camPreset = preset;
    this.camPosGoal.copy(cfg.pos);
    this.camTargetGoal.copy(cfg.target);
    this.camElevationOffset = 0;

    if (preset === "front" || preset === "back" || preset === "kicks") {
      // Normalize current rotation to take shortest path to target angle
      const cur = ((this.rotY % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      this.rotY = cur;
      const goal = ((cfg.rotY % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      let diff = goal - cur;
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      this.targetRotY = cur + diff;
      this.spinVel = 0;
    }
  }

  nudgeRotation(deltaRad) {
    this.targetRotY = null;
    this.spinVel += deltaRad * 3.2;
  }

  setAutoSpin(enabled) {
    this.autoSpin = Boolean(enabled);
    if (this.autoSpin) this.targetRotY = null;
    if (this.onSpinToggle) this.onSpinToggle(this.autoSpin);
  }

  toggleAutoSpin() {
    this.setAutoSpin(!this.autoSpin);
    return this.autoSpin;
  }

  // --------------------------------------------------------------------------
  // BUILD 3D BASKETBALL PLAYER
  // --------------------------------------------------------------------------
  _clearPlayer() {
    while (this.playerRoot.children.length) {
      this.playerRoot.remove(this.playerRoot.children[0]);
    }
    this.disposables.forEach((d) => {
      if (d && typeof d.dispose === "function") d.dispose();
    });
    this.disposables = [];
    this.upperBodyGroup = null;
    this.spinningBall = null;
    this.tieTails = [];
  }

  _track(obj) {
    this.disposables.push(obj);
    return obj;
  }

  _rebuildPlayer() {
    if (!this.fit) return;
    this._clearPlayer();

    const colors = resolveKitColors(this.fit);

    // Shared materials
    const skinMat = this._track(new THREE.MeshStandardMaterial({
      color: colors.skin,
      roughness: 0.52,
      metalness: 0.04
    }));
    const hairMat = this._track(new THREE.MeshStandardMaterial({
      color: colors.hairColor,
      roughness: 0.72,
      metalness: 0.06
    }));
    const shortsMat = this._track(new THREE.MeshStandardMaterial({
      color: colors.shorts.base,
      roughness: 0.58,
      metalness: 0.05
    }));
    const shortsStripeMat = this._track(new THREE.MeshStandardMaterial({
      color: colors.shorts.stripe,
      roughness: 0.45
    }));
    const shortsTrimMat = this._track(new THREE.MeshStandardMaterial({
      color: colors.shorts.trim,
      roughness: 0.38
    }));
    const sockMat = this._track(new THREE.MeshStandardMaterial({
      color: colors.socks.base,
      roughness: 0.78
    }));
    const sockStripeMat = this._track(new THREE.MeshStandardMaterial({
      color: colors.socks.stripe,
      roughness: 0.7
    }));
    const gearAccentMat = this._track(new THREE.MeshStandardMaterial({
      color: colors.accent,
      roughness: 0.42,
      metalness: 0.08
    }));
    const tightMat = this._track(new THREE.MeshStandardMaterial({
      color: colors.accent === "#f8fafc" ? 0xe2e8f0 : colors.accent,
      roughness: 0.36,
      metalness: 0.14
    }));

    // ---------- LOWER BODY: STANCE, SNEAKERS, LEGS, SOCKS, SHORTS ----------
    const stance = [
      { side: -1, x: -0.158, z: 0.045, yaw: -0.10 },
      { side:  1, x:  0.158, z: -0.025, yaw:  0.22 }
    ];

    stance.forEach(({ side, x, z, yaw }) => {
      const legGroup = new THREE.Group();
      legGroup.position.set(x, 0, z);
      legGroup.rotation.y = yaw;
      this.playerRoot.add(legGroup);

      // 1. Multi-part 3D High-Top Sneaker
      const shoe = this._buildSneaker(side, colors.kicks);
      legGroup.add(shoe);

      // 2. Calf (or full compression tight)
      const hasTight = this.fit.legGear === "tights" || (this.fit.legGear === "one-leg" && side === -1);
      const calfMat = hasTight ? tightMat : skinMat;
      const calf = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.066, 0.048, 0.36, 20)), calfMat);
      calf.position.y = 0.31;
      calf.castShadow = true;
      legGroup.add(calf);

      // 3. Crew Sock over lower calf + 2 varsity stripes
      const sock = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.062, 0.052, 0.21, 20)), sockMat);
      sock.position.y = 0.225;
      sock.castShadow = true;
      legGroup.add(sock);

      [0.30, 0.318].forEach((sy) => {
        const ring = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.063, 0.062, 0.011, 20)), sockStripeMat);
        ring.position.y = sy;
        legGroup.add(ring);
      });

      // 4. Knee joint + optional knee pad / tight
      const kneeMat = hasTight ? tightMat : skinMat;
      const knee = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.067, 18, 16)), kneeMat);
      knee.position.y = 0.495;
      knee.castShadow = true;
      legGroup.add(knee);

      const showKneePad = this.fit.legGear === "kneepads" || (this.fit.legGear === "one-leg" && side === 1);
      if (showKneePad) {
        const padSleeve = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.074, 0.071, 0.14, 20)), tightMat);
        padSleeve.position.y = 0.495;
        padSleeve.castShadow = true;
        legGroup.add(padSleeve);

        // Front hex-cushion knee pad bulge
        const padFront = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.052, 16, 12)), gearAccentMat);
        padFront.scale.set(1.05, 1.15, 0.48);
        padFront.position.set(0, 0.495, 0.056);
        legGroup.add(padFront);
      }

      // 5. Thigh
      const thigh = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.088, 0.068, 0.34, 20)), hasTight ? tightMat : skinMat);
      thigh.position.y = 0.67;
      thigh.castShadow = true;
      legGroup.add(thigh);

      // 6. Basketball Shorts Leg (smooth athletic drape tucked into pelvis)
      const shortLeg = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.114, 0.128, 0.34, 24)), shortsMat);
      shortLeg.position.set(0, 0.74, 0);
      shortLeg.castShadow = true;
      legGroup.add(shortLeg);

      // Hem trim ring
      const hem = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.128, 0.130, 0.020, 24)), shortsTrimMat);
      hem.position.y = 0.576;
      legGroup.add(hem);

      // Outer athletic side stripe panel
      const stripe = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.022, 0.32, 0.052)), shortsStripeMat);
      stripe.position.set(side * 0.118, 0.74, 0);
      stripe.rotation.z = side * 0.04;
      legGroup.add(stripe);
    });

    // Pelvis / shorts seat + Waistband (seamless hip-to-leg silhouette)
    const pelvis = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.190, 0.238, 0.20, 28)), shortsMat);
    pelvis.scale.set(1.16, 1, 0.80);
    pelvis.position.y = 0.895;
    pelvis.castShadow = true;
    this.playerRoot.add(pelvis);

    const waistband = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.186, 0.192, 0.068, 28)), shortsTrimMat);
    waistband.scale.set(1.16, 1, 0.80);
    waistband.position.y = 0.995;
    waistband.castShadow = true;
    this.playerRoot.add(waistband);

    // Waistband drawstring accent
    const laceGeo = this._track(new THREE.CylinderGeometry(0.006, 0.006, 0.075, 8));
    const laceMat = this._track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }));
    [-0.02, 0.02].forEach((dx) => {
      const cord = new THREE.Mesh(laceGeo, laceMat);
      cord.position.set(dx, 0.96, 0.155);
      cord.rotation.z = dx * 3.5;
      this.playerRoot.add(cord);
    });

    // ---------- UPPER BODY GROUP (subtle breathing idle animation!) ----------
    this.upperBodyGroup = new THREE.Group();
    this.upperBodyGroup.position.y = 0.99;
    this.playerRoot.add(this.upperBodyGroup);

    // 7. Sculpted Athletic Jersey Torso (LatheGeometry with front & back canvas texture!)
    const jerseyTex = this._createJerseyTexture(colors.jersey, this.playerMeta.number, this.playerMeta.backName);
    const jerseyMat = this._track(new THREE.MeshStandardMaterial({
      map: jerseyTex,
      roughness: 0.56,
      metalness: 0.04
    }));

    const torsoPts = [
      new THREE.Vector2(0.188, 0.00),
      new THREE.Vector2(0.175, 0.10),
      new THREE.Vector2(0.184, 0.22),
      new THREE.Vector2(0.212, 0.35),
      new THREE.Vector2(0.205, 0.43),
      new THREE.Vector2(0.162, 0.475),
      new THREE.Vector2(0.088, 0.482)
    ];
    // phiStart = Math.PI / 2 puts seams on the sides, back at u=0.25, front at u=0.75 (both upright L->R!)
    const torsoGeo = this._track(new THREE.LatheGeometry(torsoPts, 40, Math.PI / 2, Math.PI * 2));
    const torso = new THREE.Mesh(torsoGeo, jerseyMat);
    torso.scale.set(1.18, 1.0, 0.78);
    torso.castShadow = true;
    torso.receiveShadow = true;
    this.upperBodyGroup.add(torso);

    // Jersey V-neck collar trim ring
    const collarMat = this._track(new THREE.MeshStandardMaterial({ color: colors.jersey.trim, roughness: 0.45 }));
    const collar = new THREE.Mesh(this._track(new THREE.TorusGeometry(0.102, 0.014, 12, 28)), collarMat);
    collar.rotation.x = Math.PI / 2 + 0.18;
    collar.scale.set(1.12, 0.85, 1);
    collar.position.set(0, 0.468, 0.02);
    this.upperBodyGroup.add(collar);

    // Armhole shoulder trim rings (tucked snugly on torso shoulders)
    [-1, 1].forEach((side) => {
      const armTrim = new THREE.Mesh(this._track(new THREE.TorusGeometry(0.076, 0.011, 10, 24)), collarMat);
      armTrim.rotation.y = Math.PI / 2;
      armTrim.rotation.x = side * 0.16;
      armTrim.position.set(side * 0.215, 0.382, 0);
      this.upperBodyGroup.add(armTrim);
    });

    // Sculpted upper trapezius / collarbone bridge + Neck
    const traps = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.13, 20, 14)), skinMat);
    traps.scale.set(1.45, 0.42, 0.72);
    traps.position.set(0, 0.468, 0);
    this.upperBodyGroup.add(traps);

    const neck = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.058, 0.072, 0.13, 20)), skinMat);
    neck.position.y = 0.525;
    neck.castShadow = true;
    this.upperBodyGroup.add(neck);

    // 8. Arms, Shooting Sleeves, Wristbands & 3D Basketball Prop
    this._buildArmsAndBall(skinMat, tightMat, gearAccentMat);

    // 9. Head, Stylized Face, Hair Style & Headgear
    this._buildHead(skinMat, hairMat, gearAccentMat, colors);
  }

  _buildSneaker(side, kicks) {
    const g = new THREE.Group();

    const upperMat = this._track(new THREE.MeshStandardMaterial({ color: kicks.upper, roughness: 0.42, metalness: 0.12 }));
    const accentMat = this._track(new THREE.MeshStandardMaterial({ color: kicks.accent, roughness: 0.32, metalness: 0.25 }));
    const midsoleMat = this._track(new THREE.MeshStandardMaterial({ color: kicks.midsole, roughness: 0.55 }));
    const soleMat = this._track(new THREE.MeshStandardMaterial({ color: kicks.sole, roughness: 0.38, metalness: 0.1 }));
    const laceMat = this._track(new THREE.MeshStandardMaterial({ color: kicks.laces, roughness: 0.5 }));

    // Outsole grip slab (bottom sits exactly at y = 0.0)
    const sole = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.118, 0.022, 0.285)), soleMat);
    sole.position.set(0, 0.011, 0.045);
    sole.castShadow = true;
    sole.receiveShadow = true;
    g.add(sole);

    // Sculpted foam midsole
    const midsole = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.114, 0.036, 0.275)), midsoleMat);
    midsole.position.set(0, 0.038, 0.042);
    midsole.castShadow = true;
    g.add(midsole);

    // Air-unit accent window in heel
    const airUnit = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.118, 0.015, 0.068)), accentMat);
    airUnit.position.set(0, 0.036, -0.042);
    g.add(airUnit);

    // Main shoe upper body
    const upper = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.104, 0.072, 0.21)), upperMat);
    upper.position.set(0, 0.088, 0.015);
    upper.castShadow = true;
    g.add(upper);

    // Rounded toe box (sleek basketball court silhouette)
    const toe = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.054, 18, 14)), upperMat);
    toe.scale.set(0.98, 0.62, 1.38);
    toe.position.set(0, 0.072, 0.118);
    toe.castShadow = true;
    g.add(toe);

    // Subtle flush toe mudguard accent
    const toeCap = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.054, 0.056, 0.018, 18)), accentMat);
    toeCap.scale.set(0.96, 1, 1.25);
    toeCap.position.set(0, 0.058, 0.122);
    g.add(toeCap);

    // High-top ankle collar
    const collar = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.056, 0.060, 0.082, 18)), upperMat);
    collar.position.set(0, 0.135, -0.015);
    collar.castShadow = true;
    g.add(collar);

    // Padded collar rim accent
    const collarRim = new THREE.Mesh(this._track(new THREE.TorusGeometry(0.055, 0.011, 10, 20)), accentMat);
    collarRim.rotation.x = Math.PI / 2;
    collarRim.position.set(0, 0.168, -0.015);
    g.add(collarRim);

    // Sneaker tongue sticking slightly forward
    const tongue = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.062, 0.072, 0.022)), accentMat);
    tongue.position.set(0, 0.152, 0.044);
    tongue.rotation.x = 0.28;
    g.add(tongue);

    // Crisp laces (4 bars across vamp)
    const laceGeo = this._track(new THREE.BoxGeometry(0.062, 0.008, 0.012));
    for (let i = 0; i < 4; i++) {
      const lace = new THREE.Mesh(laceGeo, laceMat);
      lace.position.set(0, 0.104 + i * 0.014, 0.108 - i * 0.018);
      lace.rotation.x = -0.5;
      g.add(lace);
    }

    // Side speed chevron stripe (both sides, bolder on outer side)
    [-1, 1].forEach((wall) => {
      const stripe = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.012, 0.026, 0.125)), accentMat);
      stripe.position.set(wall * 0.053, 0.086, 0.022);
      stripe.rotation.x = -0.18;
      g.add(stripe);
    });

    // Heel pull tab
    const tab = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.026, 0.032, 0.016)), accentMat);
    tab.position.set(0, 0.162, -0.075);
    tab.rotation.x = -0.35;
    g.add(tab);

    return g;
  }

  _buildArmsAndBall(skinMat, tightMat, gearAccentMat) {
    const ballMode = this.fit.ball || "hip";
    const sleeve = this.fit.sleeve || "none";
    const hasLeftSleeve = sleeve === "left" || sleeve === "both";
    const hasRightSleeve = sleeve === "right" || sleeve === "both";

    // Helper to build an articulated arm (shoulder -> upper -> elbow -> forearm -> hand)
    const makeArm = (side, hasSleeve, pose) => {
      const shoulderGroup = new THREE.Group();
      shoulderGroup.position.set(side * 0.232, 0.382, 0);
      shoulderGroup.rotation.set(pose.shX, pose.shY, pose.shZ);
      this.upperBodyGroup.add(shoulderGroup);

      // Deltoid cap
      const deltoid = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.066, 18, 16)), skinMat);
      deltoid.castShadow = true;
      shoulderGroup.add(deltoid);

      // Upper arm
      const upper = new THREE.Mesh(
        this._track(new THREE.CylinderGeometry(0.055, 0.047, 0.265, 18)),
        hasSleeve ? tightMat : skinMat
      );
      upper.position.y = -0.135;
      upper.castShadow = true;
      shoulderGroup.add(upper);

      // Sleeve top band
      if (hasSleeve) {
        const band = new THREE.Mesh(this._track(new THREE.TorusGeometry(0.056, 0.008, 10, 20)), gearAccentMat);
        band.rotation.x = Math.PI / 2;
        band.position.y = -0.035;
        shoulderGroup.add(band);
      }

      // Elbow pivot
      const elbowGroup = new THREE.Group();
      elbowGroup.position.set(0, -0.268, 0);
      elbowGroup.rotation.set(pose.elX, pose.elY, pose.elZ);
      shoulderGroup.add(elbowGroup);

      const elbow = new THREE.Mesh(
        this._track(new THREE.SphereGeometry(0.047, 16, 14)),
        hasSleeve ? tightMat : skinMat
      );
      elbowGroup.add(elbow);

      // Forearm
      const forearm = new THREE.Mesh(
        this._track(new THREE.CylinderGeometry(0.046, 0.035, 0.245, 18)),
        hasSleeve ? tightMat : skinMat
      );
      forearm.position.y = -0.125;
      forearm.castShadow = true;
      elbowGroup.add(forearm);

      // Wristband
      if (this.fit.wristbands) {
        const wb = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.044, 0.042, 0.045, 18)), gearAccentMat);
        wb.position.y = -0.22;
        wb.castShadow = true;
        elbowGroup.add(wb);
      }

      // Sculpted Hand
      const handGroup = new THREE.Group();
      handGroup.position.set(0, -0.265, 0);
      elbowGroup.add(handGroup);

      const palm = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.040, 14, 12)), skinMat);
      palm.scale.set(0.85, 1.12, 0.72);
      palm.castShadow = true;
      handGroup.add(palm);

      const thumb = new THREE.Mesh(this._track(new THREE.CapsuleGeometry(0.011, 0.026, 6, 8)), skinMat);
      thumb.position.set(-side * 0.032, -0.005, 0.020);
      thumb.rotation.z = side * 0.55;
      handGroup.add(thumb);

      if (pose.pointFinger) {
        // Extended index finger for fingertip basketball spin!
        const indexFinger = new THREE.Mesh(this._track(new THREE.CapsuleGeometry(0.009, 0.046, 6, 8)), skinMat);
        indexFinger.position.set(0, -0.048, 0.01);
        handGroup.add(indexFinger);
      }

      return { shoulderGroup, elbowGroup, handGroup };
    };

    // Pose presets based on Basketball accessory
    let leftPose, rightPose;
    if (ballMode === "hip") {
      leftPose = { shX: 0.14, shY: 0, shZ: -0.34, elX: -0.62, elY: 0.15, elZ: 0.44 };
      rightPose = { shX: 0.06, shY: 0, shZ: 0.16, elX: -0.28, elY: 0, elZ: -0.06 };
    } else if (ballMode === "spin") {
      leftPose = { shX: 0.08, shY: 0, shZ: -0.24, elX: -0.45, elY: 0, elZ: 0.36 };
      rightPose = { shX: -0.65, shY: 0.15, shZ: 0.62, elX: -1.78, elY: -0.18, elZ: 0.18, pointFinger: true };
    } else {
      leftPose = { shX: 0.08, shY: 0, shZ: -0.18, elX: -0.28, elY: 0, elZ: 0.08 };
      rightPose = { shX: 0.08, shY: 0, shZ: 0.18, elX: -0.28, elY: 0, elZ: -0.08 };
    }

    makeArm(-1, hasLeftSleeve, leftPose);
    const rightArm = makeArm(1, hasRightSleeve, rightPose);

    // 3D Basketball prop
    if (ballMode !== "none") {
      const ball = this._buildBasketball(ballMode === "spin" ? 0.128 : 0.136);
      if (ballMode === "hip") {
        ball.position.set(-0.325, 0.01, 0.095);
        this.upperBodyGroup.add(ball);
        this.spinningBall = { mesh: ball, mode: "hip" };
      } else if (ballMode === "spin") {
        // Mount cleanly right on the raised right fingertip!
        ball.position.set(0, -0.195, 0.01);
        rightArm.handGroup.add(ball);
        this.spinningBall = { mesh: ball, mode: "spin" };
      }
    }
  }

  _buildBasketball(radius) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext("2d");

    // Rich pebbled basketball leather base
    ctx.fillStyle = "#d95b16";
    ctx.fillRect(0, 0, 512, 256);

    // Subtle leather pebble dots
    ctx.fillStyle = "rgba(120, 38, 4, 0.28)";
    for (let y = 2; y < 256; y += 6) {
      for (let x = (y % 12 === 0 ? 0 : 3); x < 512; x += 6) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    // Classic black recessed basketball seams
    ctx.strokeStyle = "#16110e";
    ctx.lineWidth = 7;

    // Equator seam
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(512, 128);
    ctx.stroke();

    // Vertical ribs
    [128, 384].forEach((x) => {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    });

    // Side curved channels
    ctx.beginPath();
    ctx.arc(0, 128, 76, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 128, 76, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(512, 128, 76, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.stroke();

    // Subtle "WILDCATS" stamp on the ball
    ctx.fillStyle = "#16110e";
    ctx.font = "800 18px Oswald, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("WILDCATS", 256, 114);

    const tex = this._track(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = this._track(new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.62,
      metalness: 0.05
    }));
    const mesh = new THREE.Mesh(this._track(new THREE.SphereGeometry(radius, 28, 24)), mat);
    mesh.castShadow = true;
    return mesh;
  }

  _buildHead(skinMat, hairMat, gearAccentMat, colors) {
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.675, 0.01);
    this.upperBodyGroup.add(headGroup);

    // Stylized athletic cranium
    const cranium = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.132, 28, 24)), skinMat);
    cranium.scale.set(0.95, 1.08, 0.98);
    cranium.castShadow = true;
    headGroup.add(cranium);

    // Ears
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.026, 12, 10)), skinMat);
      ear.scale.set(0.55, 1.15, 0.8);
      ear.position.set(side * 0.125, -0.005, -0.005);
      headGroup.add(ear);
    });

    // Sculpted nose
    const nose = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.019, 12, 10)), skinMat);
    nose.scale.set(0.82, 1.08, 1.05);
    nose.position.set(0, -0.012, 0.131);
    headGroup.add(nose);

    // Expressive stylized eyes (white sclera + dark iris + bright catchlight)
    const scleraMat = this._track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 }));
    const pupilMat = this._track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 }));
    const shineMat = this._track(new THREE.MeshBasicMaterial({ color: 0xffffff }));

    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.020, 14, 12)), scleraMat);
      eye.scale.set(1.1, 0.95, 0.55);
      eye.position.set(side * 0.044, 0.018, 0.116);
      headGroup.add(eye);

      const pupil = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.012, 12, 10)), pupilMat);
      pupil.scale.set(1, 1, 0.6);
      pupil.position.set(side * 0.044, 0.018, 0.124);
      headGroup.add(pupil);

      const shine = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.004, 8, 8)), shineMat);
      shine.position.set(side * 0.040, 0.023, 0.131);
      headGroup.add(shine);

      // Confident athletic eyebrow
      const brow = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.040, 0.009, 0.012)), hairMat);
      brow.position.set(side * 0.044, 0.044, 0.118);
      brow.rotation.z = side * -0.08;
      brow.rotation.y = side * 0.18;
      headGroup.add(brow);
    });

    // Confident smile arc
    const smile = new THREE.Mesh(
      this._track(new THREE.TorusGeometry(0.028, 0.005, 8, 18, Math.PI * 0.72)),
      this._track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 }))
    );
    smile.rotation.z = Math.PI * 1.14;
    smile.position.set(0, -0.040, 0.116);
    headGroup.add(smile);

    // Hair Styles
    this._buildHair(headGroup, hairMat, this.fit.hair || "fade");

    // Headgear Accessories
    this._buildHeadgear(headGroup, gearAccentMat, colors);
  }

  _buildHair(headGroup, hairMat, style) {
    // Clean sculpted hairline cap tilted back so forehead & eyebrows show cleanly!
    const scalpCap = new THREE.Mesh(
      this._track(new THREE.SphereGeometry(0.135, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.43)),
      hairMat
    );
    scalpCap.scale.set(0.97, 1.07, 1.0);
    scalpCap.rotation.x = -0.34;
    scalpCap.position.set(0, 0.022, -0.008);
    scalpCap.castShadow = true;
    headGroup.add(scalpCap);

    if (style === "buzz") return;

    if (style === "fade") {
      // Sleek modern athletic high-top fade (natural height, crisp silhouette)
      const top = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.096, 0.106, 0.052, 22)), hairMat);
      top.scale.set(1.02, 1, 1.12);
      top.position.set(0, 0.132, -0.008);
      top.castShadow = true;
      headGroup.add(top);

      const crown = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.098, 18, 12)), hairMat);
      crown.scale.set(1.02, 0.32, 1.12);
      crown.position.set(0, 0.156, -0.008);
      headGroup.add(crown);
    } else if (style === "curly") {
      // Clustered athletic curls on top
      const curlGeo = this._track(new THREE.SphereGeometry(0.036, 12, 10));
      const pts = [
        [0, 0.158, 0.02], [-0.05, 0.148, 0.035], [0.05, 0.148, 0.035],
        [-0.08, 0.128, 0.0], [0.08, 0.128, 0.0], [0, 0.165, -0.03],
        [-0.05, 0.150, -0.04], [0.05, 0.150, -0.04], [-0.025, 0.145, 0.065],
        [0.025, 0.145, 0.065], [0, 0.132, -0.08], [-0.06, 0.118, -0.065], [0.06, 0.118, -0.065]
      ];
      pts.forEach(([x, y, z]) => {
        const puff = new THREE.Mesh(curlGeo, hairMat);
        puff.position.set(x, y, z);
        puff.castShadow = true;
        headGroup.add(puff);
      });
    } else if (style === "spiky") {
      // Swept-up arcade hoops spikes
      const spikeGeo = this._track(new THREE.ConeGeometry(0.034, 0.105, 10));
      const spikes = [
        [0, 0.172, 0.045, 0.32, 0],
        [-0.045, 0.164, 0.035, 0.28, 0.25],
        [0.045, 0.164, 0.035, 0.28, -0.25],
        [0, 0.178, -0.015, -0.05, 0],
        [-0.055, 0.155, -0.025, -0.1, 0.38],
        [0.055, 0.155, -0.025, -0.1, -0.38],
        [0, 0.155, -0.068, -0.38, 0]
      ];
      spikes.forEach(([x, y, z, rx, rz]) => {
        const s = new THREE.Mesh(spikeGeo, hairMat);
        s.position.set(x, y, z);
        s.rotation.set(rx, 0, rz);
        s.castShadow = true;
        headGroup.add(s);
      });
    } else if (style === "flow") {
      // Wavy swept-back hoops flow
      const waveGeo = this._track(new THREE.CapsuleGeometry(0.038, 0.11, 8, 12));
      for (let i = -2; i <= 2; i++) {
        const w = new THREE.Mesh(waveGeo, hairMat);
        w.position.set(i * 0.034, 0.132 - Math.abs(i) * 0.014, -0.015 - Math.abs(i) * 0.008);
        w.rotation.set(1.22, 0, i * -0.14);
        w.castShadow = true;
        headGroup.add(w);
      }
      // Side sweep tuft
      const front = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.062, 14, 12)), hairMat);
      front.scale.set(1.35, 0.55, 0.95);
      front.position.set(0.012, 0.138, 0.058);
      front.rotation.z = -0.18;
      headGroup.add(front);
    } else if (style === "locs") {
      // Layered braided locs draping from the crown
      const locGeo = this._track(new THREE.CapsuleGeometry(0.015, 0.135, 6, 10));
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const isFront = Math.cos(a) > 0.45;
        const loc = new THREE.Mesh(locGeo, hairMat);
        loc.position.set(
          Math.sin(a) * 0.115,
          isFront ? 0.118 : 0.088,
          Math.cos(a) * 0.108
        );
        loc.rotation.z = -Math.sin(a) * 0.35;
        loc.rotation.x = Math.cos(a) * (isFront ? 0.45 : 0.25);
        loc.castShadow = true;
        headGroup.add(loc);
      }
    }
  }

  _buildHeadgear(headGroup, gearAccentMat, colors) {
    const hg = this.fit.headgear || "none";
    if (hg === "none") return;

    if (hg === "headband" || hg === "tieband") {
      const band = new THREE.Mesh(this._track(new THREE.TorusGeometry(0.128, 0.016, 12, 36)), gearAccentMat);
      band.rotation.x = Math.PI / 2 - 0.10;
      band.scale.set(0.98, 1.02, 1.0);
      band.position.set(0, 0.068, 0.0);
      band.castShadow = true;
      headGroup.add(band);

      // Front mini team badge accent on headband
      const badgeMat = this._track(new THREE.MeshStandardMaterial({
        color: colors.accent === "#fbbf24" ? 0x061026 : 0xfbbf24,
        roughness: 0.3,
        metalness: 0.3
      }));
      const badge = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.032, 0.018, 0.012)), badgeMat);
      badge.position.set(0, 0.080, 0.136);
      headGroup.add(badge);

      // Flowing Ninja Tie-Band tails off the back!
      if (hg === "tieband") {
        const knot = new THREE.Mesh(this._track(new THREE.SphereGeometry(0.022, 10, 10)), gearAccentMat);
        knot.position.set(0, 0.056, -0.135);
        headGroup.add(knot);

        [-1, 1].forEach((side) => {
          const tailPivot = new THREE.Group();
          tailPivot.position.set(side * 0.014, 0.054, -0.138);
          const tail = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.022, 0.17, 0.008)), gearAccentMat);
          tail.position.set(side * 0.022, -0.075, -0.035);
          tail.rotation.set(0.42, side * 0.18, side * 0.24);
          tail.castShadow = true;
          tailPivot.add(tail);
          headGroup.add(tailPivot);
          this.tieTails.push({ pivot: tailPivot, side });
        });
      }
    } else if (hg === "goggles") {
      // Sporty Rec-Specs athletic goggles!
      const strap = new THREE.Mesh(this._track(new THREE.TorusGeometry(0.129, 0.010, 10, 32)), gearAccentMat);
      strap.rotation.x = Math.PI / 2;
      strap.position.set(0, 0.020, -0.002);
      headGroup.add(strap);

      const lensMat = this._track(new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        roughness: 0.1,
        metalness: 0.55,
        transparent: true,
        opacity: 0.62
      }));

      [-1, 1].forEach((side) => {
        const rim = new THREE.Mesh(this._track(new THREE.TorusGeometry(0.029, 0.006, 10, 20)), gearAccentMat);
        rim.position.set(side * 0.044, 0.018, 0.126);
        rim.rotation.y = side * 0.18;
        headGroup.add(rim);

        const lens = new THREE.Mesh(this._track(new THREE.CircleGeometry(0.027, 20)), lensMat);
        lens.position.set(side * 0.044, 0.018, 0.128);
        lens.rotation.y = side * 0.18;
        headGroup.add(lens);
      });

      // Nose bridge bar
      const bridge = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.034, 0.010, 0.010)), gearAccentMat);
      bridge.position.set(0, 0.022, 0.134);
      headGroup.add(bridge);
    }
  }

  _createJerseyTexture(jersey, number, backName) {
    const w = 1024;
    const h = 512;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");

    // 1. Base fabric color
    ctx.fillStyle = jersey.base;
    ctx.fillRect(0, 0, w, h);

    // Subtle athletic mesh micro-perforation
    ctx.fillStyle = "rgba(0, 0, 0, 0.08)";
    for (let y = 0; y < h; y += 8) {
      for (let x = (y % 16 === 0 ? 0 : 4); x < w; x += 8) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    // 2. Bold side stripes at u = 0.0 (left edge), u = 0.5 (mid), u = 1.0 (right edge)
    const drawSideStripe = (cx) => {
      ctx.fillStyle = jersey.stripe;
      ctx.fillRect(cx - 32, 0, 64, h);
      ctx.fillStyle = jersey.trim;
      ctx.fillRect(cx - 38, 0, 7, h);
      ctx.fillRect(cx + 31, 0, 7, h);
    };
    drawSideStripe(0);
    drawSideStripe(w / 2);
    drawSideStripe(w);

    // Top shoulder & bottom hem accent trim
    ctx.fillStyle = jersey.trim;
    ctx.fillRect(0, h - 18, w, 12);

    const numStr = String(number);

    // 3. FRONT CHEST (centered at u = 0.75 -> x = 768)
    // Remember CanvasTexture flips Y by default, so y = 0 is top of jersey (shoulders), y = 512 is waist
    const frontX = w * 0.75;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // "WILDCATS" chest wordmark (clean clearance below collar trim)
    ctx.font = "700 44px Oswald, Impact, sans-serif";
    ctx.lineWidth = 7;
    ctx.strokeStyle = jersey.textOutline;
    ctx.fillStyle = jersey.text;
    ctx.strokeText("WILDCATS", frontX, 182);
    ctx.fillText("WILDCATS", frontX, 182);

    // Gold/accent underline bar
    ctx.fillStyle = jersey.trim;
    ctx.fillRect(frontX - 72, 212, 144, 6);

    // Big Varsity Front Number
    ctx.font = "700 162px Oswald, Impact, sans-serif";
    ctx.lineWidth = 10;
    ctx.strokeStyle = jersey.trim;
    ctx.strokeText(numStr, frontX, 322);
    ctx.fillStyle = jersey.text;
    ctx.fillText(numStr, frontX, 322);

    // 4. BACK OF JERSEY (centered at u = 0.25 -> x = 256)
    const backX = w * 0.25;

    // Player Nameplate (clean clearance below collar)
    const cleanName = backName.slice(0, 14);
    ctx.font = "700 40px Oswald, Impact, sans-serif";
    ctx.lineWidth = 6;
    ctx.strokeStyle = jersey.textOutline;
    ctx.fillStyle = jersey.text;
    ctx.strokeText(cleanName, backX, 174);
    ctx.fillText(cleanName, backX, 174);

    // Big Varsity Back Number
    ctx.font = "700 180px Oswald, Impact, sans-serif";
    ctx.lineWidth = 11;
    ctx.strokeStyle = jersey.trim;
    ctx.strokeText(numStr, backX, 324);
    ctx.fillStyle = jersey.text;
    ctx.fillText(numStr, backX, 324);

    const tex = this._track(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // --------------------------------------------------------------------------
  // SMOOTH POINTER DRAG + RESIZE + ANIMATION LOOP
  // --------------------------------------------------------------------------
  _bindEvents() {
    const el = this.renderer.domElement;

    this._onPointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      this.dragging = true;
      this.pointerId = e.pointerId;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.spinVel = 0;
      this.targetRotY = null;
      el.setPointerCapture(e.pointerId);
      el.classList.add("is-dragging");
      if (this.onInteract) this.onInteract();
    };

    this._onPointerMove = (e) => {
      if (!this.dragging || e.pointerId !== this.pointerId) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;

      const rotDelta = dx * 0.0085;
      this.rotY += rotDelta;
      // Blend instantaneous velocity for silky flick inertia
      this.spinVel = THREE.MathUtils.lerp(this.spinVel, rotDelta * 55, 0.45);

      // Gentle vertical tilt clamped smoothly
      this.camElevationOffset = THREE.MathUtils.clamp(
        this.camElevationOffset + dy * 0.0032,
        -0.38,
        0.48
      );
    };

    this._onPointerUp = (e) => {
      if (!this.dragging || e.pointerId !== this.pointerId) return;
      this.dragging = false;
      this.pointerId = null;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      el.classList.remove("is-dragging");
    };

    this._onDblClick = () => {
      this.setCameraPreset("front");
    };

    el.addEventListener("pointerdown", this._onPointerDown);
    el.addEventListener("pointermove", this._onPointerMove);
    el.addEventListener("pointerup", this._onPointerUp);
    el.addEventListener("pointercancel", this._onPointerUp);
    el.addEventListener("dblclick", this._onDblClick);

    this.resizeObserver = new ResizeObserver(() => {
      if (this.destroyed) return;
      const rect = this.container.getBoundingClientRect();
      const w = Math.max(200, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    });
    this.resizeObserver.observe(this.container);
  }

  _startLoop() {
    const tick = () => {
      if (this.destroyed) return;
      this.rafId = requestAnimationFrame(tick);
      if (document.hidden) return;

      const dt = Math.min(0.05, this.clock.getDelta());
      this.elapsed += dt;

      // 1. Turntable smooth rotation + inertia + camera-preset tween
      if (!this.dragging) {
        if (this.targetRotY !== null) {
          const diff = this.targetRotY - this.rotY;
          this.rotY += diff * Math.min(1, dt * 8.5);
          if (Math.abs(diff) < 0.004) {
            this.rotY = this.targetRotY;
            this.targetRotY = null;
          }
        } else {
          if (Math.abs(this.spinVel) > 0.003) {
            this.rotY += this.spinVel * dt;
            // Smooth exponential damping
            this.spinVel *= Math.pow(0.035, dt);
          } else {
            this.spinVel = 0;
          }
          if (this.autoSpin) {
            this.rotY += this.autoSpinSpeed * dt;
          }
        }
      }
      this.turntable.rotation.y = this.rotY;

      // 2. Smooth camera position & target interpolation
      const desiredPos = this.camPosGoal.clone();
      desiredPos.y += this.camElevationOffset;
      this.camera.position.lerp(desiredPos, Math.min(1, dt * 7.0));
      this.camTargetCurrent.lerp(this.camTargetGoal, Math.min(1, dt * 7.0));
      this.camera.lookAt(this.camTargetCurrent);

      // 3. Subtle alive idle animations (breathing, spinning basketball, tie-band sway, floating motes)
      if (!this.reducedMotion) {
        if (this.upperBodyGroup) {
          this.upperBodyGroup.position.y = 0.99 + Math.sin(this.elapsed * 2.1) * 0.007;
        }
        if (this.spinningBall) {
          if (this.spinningBall.mode === "spin") {
            this.spinningBall.mesh.rotation.y += dt * 7.5;
            this.spinningBall.mesh.rotation.x = Math.sin(this.elapsed * 3.0) * 0.06;
          } else {
            this.spinningBall.mesh.rotation.y += dt * 0.35;
          }
        }
        if (this.tieTails.length) {
          this.tieTails.forEach(({ pivot, side }) => {
            pivot.rotation.x = Math.sin(this.elapsed * 3.2 + side) * 0.09;
            pivot.rotation.z = Math.cos(this.elapsed * 2.4 + side) * 0.06;
          });
        }
        if (this.particles) {
          const posAttr = this.particles.geometry.attributes.position;
          for (let i = 0; i < this.particleSeeds.length; i++) {
            const s = this.particleSeeds[i];
            let y = posAttr.getY(i) + s.speed * dt;
            if (y > 2.25) y = 0.05;
            s.angle += s.drift * dt;
            posAttr.setXYZ(i, Math.cos(s.angle) * s.radius, y, Math.sin(s.angle) * s.radius);
          }
          posAttr.needsUpdate = true;
        }
      }

      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  destroy() {
    this.destroyed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    this._clearPlayer();
    this.renderer.dispose();
  }
}
