import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { AeroAudio } from './audio';
import { animateHumanoidWalk } from './builders';
import {
  ActiveDialogueState,
  HudSnapshot,
  SKY_MOODS,
  SkyMoodId,
  ZONES,
  ZoneId,
} from './types';
import {
  NpcInstance,
  VistaInstance,
  WorldRefs,
  buildAeroWorld,
  detectZone,
  islandNormalizedRadius,
  resolveObstacles,
  sampleWalkSurface,
} from './world';

const EYE_HEIGHT = 1.72;
const GRAVITY = 24.5;
const WALK_SPEED = 11.8;
const SPRINT_SPEED = 26.5;
const JUMP_VELOCITY = 9.8;

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const name = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(name)) return true;
    }
    const baseName = String(gl.getParameter(gl.RENDERER) || '');
    return /SwiftShader|llvmpipe|softpipe|Software/i.test(baseName);
  } catch {
    return false;
  }
}

export class AeroGameEngine {
  private container: HTMLElement;
  private onHudChange: (hud: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private fxaaPass: ShaderPass | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private world: WorldRefs;
  private audio = new AeroAudio();
  private isSoftwareGl: boolean;
  private disposed = false;

  // Player state
  private playerPos = new THREE.Vector3(-4, 0.4 + EYE_HEIGHT, 128);
  private velocity = new THREE.Vector3();
  private yaw = 0.04;
  private pitch = 0.08;
  private grounded = true;
  private stepAccum = 0;
  private bobTime = 0;

  // Controls & input state
  private keys = new Set<string>();
  private started = false;
  private pointerLocked = false;
  private draggingLook = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  // Gameplay / UI state
  private currentZone: ZoneId = 'boardwalk';
  private zoneBannerTimer = 0;
  private skyMood: SkyMoodId = 'noon';
  private hudHidden = false;
  private bubblesEnabled = true;
  private flying = false;
  private metNpcIds = new Set<string>();
  private nearbyNpc: NpcInstance | null = null;
  private nearbyVista: VistaInstance | null = null;
  private activeDialogueNpc: NpcInstance | null = null;
  private activeDialogueNodeId: string | null = null;
  private vistasCaptured = 0;
  private pearlsCollected = 0;
  private vistaToast: string | null = null;
  private vistaToastTimer = 0;

  // Cinematic Vista camera sweep
  private vistaSweep: {
    vista: VistaInstance;
    timer: number;
    duration: number;
    startPos: THREE.Vector3;
    startQuat: THREE.Quaternion;
  } | null = null;

  // Loop
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private raycaster = new THREE.Raycaster();
  private centerNdc = new THREE.Vector2(0, 0);

  constructor(container: HTMLElement, onHudChange: (hud: HudSnapshot) => void) {
    this.container = container;
    this.onHudChange = onHudChange;

    const probeCanvas = document.createElement('canvas');
    const probeGl =
      probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl') ||
      (probeCanvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    this.isSoftwareGl = probeGl ? detectSoftwareWebGL(probeGl) : false;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = SKY_MOODS.noon.exposure;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(SKY_MOODS.noon.midSky);
    this.scene.fog = new THREE.FogExp2(SKY_MOODS.noon.fogColor, SKY_MOODS.noon.fogDensity);

    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.5, 7800);
    this.camera.rotation.order = 'YXZ';

    // Crisp PS3/PS4-grade three-point coastal daylight setup
    this.hemiLight = new THREE.HemisphereLight(
      SKY_MOODS.noon.hemiSky,
      SKY_MOODS.noon.hemiGround,
      SKY_MOODS.noon.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(SKY_MOODS.noon.sunColor, SKY_MOODS.noon.sunIntensity);
    const sd = new THREE.Vector3(...SKY_MOODS.noon.sunDir).normalize();
    this.sunLight.position.copy(sd.clone().multiplyScalar(240));
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowRes = !this.isSoftwareGl && this.renderer.capabilities.maxTextureSize >= 4096 ? 4096 : 2048;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 620;
    const sc = 165;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight, this.sunLight.target);

    // Subtle cool sky fill light opposite sun so glass & shadowed facades have rich tonal depth
    const fillLight = new THREE.DirectionalLight(0x88ccff, 0.34);
    fillLight.position.set(-140, 80, 140);
    this.scene.add(fillLight);

    // Build PS3-quality 360° island city
    this.world = buildAeroWorld(this.renderer, this.isSoftwareGl);
    this.scene.add(this.world.root);

    // Build authentic reflection environment map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    if (!this.isSoftwareGl) {
      // High-res 512px live CubeCamera baking skyline, ocean, beaches & clouds!
      const cubeRT = new THREE.WebGLCubeRenderTarget(512, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      });
      const cubeCam = new THREE.CubeCamera(1, 6800, cubeRT);
      cubeCam.position.set(0, 18, 22);
      this.world.bubblesGroup.visible = false;
      cubeCam.update(this.renderer, this.scene);
      this.world.bubblesGroup.visible = this.bubblesEnabled;
      this.envRT = pmrem.fromCubemap(cubeRT.texture);
      cubeRT.dispose();
    } else {
      this.envRT = pmrem.fromEquirectangular(this.world.skyEnvMap);
    }
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Subtle calibrated post-processing bloom + FXAA anti-aliasing on hardware WebGL
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        SKY_MOODS.noon.bloomStrength,
        0.48,
        SKY_MOODS.noon.bloomThreshold
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.fxaaPass = new ShaderPass(FXAAShader);
      const pr = this.renderer.getPixelRatio();
      this.fxaaPass.material.uniforms['resolution'].value.set(1 / (width * pr), 1 / (height * pr));
      this.composer.addPass(this.fxaaPass);
    }

    this.world.applyMood('noon', this.sunLight, this.hemiLight, this.scene);
    this.updateCameraTransform(0);
    this.bindEvents();
    this.pushHud();

    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.rafId = window.requestAnimationFrame(() => {
        if (!this.disposed) this.tick(performance.now());
      });
    } else {
      this.rafId = window.requestAnimationFrame((t) => this.tick(t));
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    const el = this.renderer.domElement;
    el.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
  }

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.setSize(w, h);
    if (this.fxaaPass) {
      const pr = this.renderer.getPixelRatio();
      this.fxaaPass.material.uniforms['resolution'].value.set(1 / (w * pr), 1 / (h * pr));
    }
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHud();
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (!this.started || this.activeDialogueNpc || this.vistaSweep) return;
    this.audio.unlock();
    if (e.button === 0) {
      // Check bubble pop if bubbles visible
      if (this.bubblesEnabled && this.tryPopCenterBubble()) return;
      if (!this.pointerLocked && !this.isSoftwareGl) {
        this.renderer.domElement.requestPointerLock?.();
      }
      this.draggingLook = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.started || this.activeDialogueNpc || this.vistaSweep) return;
    let dx = 0;
    let dy = 0;
    if (this.pointerLocked) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
    } else if (this.draggingLook) {
      dx = e.clientX - this.lastMouseX;
      dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    } else {
      return;
    }
    const sens = 0.0024;
    this.yaw -= dx * sens;
    this.pitch = Math.max(-1.15, Math.min(1.18, this.pitch - dy * sens));
  };

  private handleMouseUp = (): void => {
    this.draggingLook = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);
    if (!this.started) return;

    if (code === 'KeyE') {
      if (this.activeDialogueNpc) {
        this.closeDialogue();
      } else if (this.nearbyNpc) {
        this.openNearbyDialogue();
      } else if (this.nearbyVista) {
        this.captureNearbyVista();
      }
    } else if (code === 'Escape' && this.activeDialogueNpc) {
      this.closeDialogue();
    } else if (code === 'KeyB') {
      this.toggleBubbles();
    } else if (code === 'KeyF') {
      this.toggleFly();
    } else if (code === 'KeyH') {
      this.hudHidden = !this.hudHidden;
      this.pushHud();
    } else if (code === 'KeyM') {
      this.audio.toggleMute();
      this.pushHud();
    } else if (code === 'Space' && !this.flying && this.grounded && !this.activeDialogueNpc && !this.vistaSweep) {
      this.velocity.y = JUMP_VELOCITY;
      this.grounded = false;
      this.audio.playJump();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private tryPopCenterBubble(): boolean {
    if (!this.bubblesEnabled) return false;
    this.raycaster.setFromCamera(this.centerNdc, this.camera);
    const activeMeshes = this.world.bubbles.filter((b) => !b.isGiant && b.poppedTimer <= 0).map((b) => b.mesh);
    if (activeMeshes.length === 0) return false;
    const hits = this.raycaster.intersectObjects(activeMeshes, false);
    if (hits.length > 0 && hits[0].distance < 28) {
      const hitMesh = hits[0].object;
      const bubble = this.world.bubbles.find((b) => b.mesh === hitMesh);
      if (bubble) {
        bubble.poppedTimer = 6.5;
        bubble.mesh.visible = false;
        this.audio.playBubblePop();
        return true;
      }
    }
    return false;
  }

  public startExploration(): void {
    this.audio.unlock();
    this.started = true;
    this.zoneBannerTimer = 3.2;
    this.pushHud();
    if (!this.isSoftwareGl) {
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Fallback drag-look works silently
      }
    }
  }

  public setSkyMood(mood: SkyMoodId): void {
    this.skyMood = mood;
    this.world.applyMood(mood, this.sunLight, this.hemiLight, this.scene);
    if (this.bloomPass) {
      this.bloomPass.strength = SKY_MOODS[mood].bloomStrength;
      this.bloomPass.threshold = SKY_MOODS[mood].bloomThreshold;
    }
    this.audio.playZoneChime();
    this.pushHud();
  }

  public toggleBubbles(): void {
    this.bubblesEnabled = !this.bubblesEnabled;
    this.world.setBubblesVisible(this.bubblesEnabled);
    this.pushHud();
  }

  public toggleFly(): void {
    this.flying = !this.flying;
    this.velocity.set(0, 0, 0);
    if (this.flying) {
      this.grounded = false;
      this.vistaToast = 'Flight mode ON — Space/Q up, C down, Shift turbo';
    } else {
      this.vistaToast = 'Flight mode OFF';
    }
    this.vistaToastTimer = 3.0;
    this.pushHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.pushHud();
  }

  public requestPointerLock(): void {
    if (!this.isSoftwareGl) {
      try {
        this.renderer.domElement.requestPointerLock?.();
      } catch {
        // Drag-look fallback remains active
      }
    }
  }

  public toggleHudHidden(): void {
    this.hudHidden = !this.hudHidden;
    this.pushHud();
  }

  public teleportToZone(zoneId: ZoneId): void {
    const z = ZONES.find((item) => item.id === zoneId);
    if (!z) return;
    this.vistaSweep = null;
    this.closeDialogue();
    this.flying = false;
    this.playerPos.set(z.spawnPos[0], z.spawnPos[1] + EYE_HEIGHT, z.spawnPos[2]);
    this.yaw = z.spawnYaw;
    this.pitch = 0.06;
    this.velocity.set(0, 0, 0);
    this.currentZone = zoneId;
    this.zoneBannerTimer = 3.0;
    this.audio.playZoneChime();
    this.pushHud();
  }

  public openNearbyDialogue(): void {
    if (!this.nearbyNpc) return;
    this.activeDialogueNpc = this.nearbyNpc;
    this.activeDialogueNodeId = this.nearbyNpc.def.greetingNodeId;
    this.metNpcIds.add(this.nearbyNpc.def.id);
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.audio.playTalkChime();
    this.pushHud();
  }

  public selectDialogueChoice(nextId: string): void {
    if (!this.activeDialogueNpc) return;
    if (!this.activeDialogueNpc.def.nodes[nextId]) {
      this.closeDialogue();
      return;
    }
    this.activeDialogueNodeId = nextId;
    this.audio.playTalkChime();
    this.pushHud();
  }

  public closeDialogue(): void {
    if (!this.activeDialogueNpc) return;
    this.activeDialogueNpc = null;
    this.activeDialogueNodeId = null;
    this.pushHud();
  }

  public captureNearbyVista(): void {
    if (!this.nearbyVista || this.vistaSweep) return;
    const v = this.nearbyVista;
    if (!v.captured) {
      v.captured = true;
      this.vistasCaptured += 1;
      v.marker.visible = false;
    }
    this.audio.playVistaCapture();
    this.vistaToast = `Vista captured: ${v.name}`;
    this.vistaToastTimer = 3.6;
    this.vistaSweep = {
      vista: v,
      timer: 0,
      duration: 2.9,
      startPos: this.camera.position.clone(),
      startQuat: this.camera.quaternion.clone(),
    };
    this.pushHud();
  }

  private updatePlayer(dt: number): void {
    if (!this.started || this.activeDialogueNpc || this.vistaSweep) return;

    const ground = sampleWalkSurface(this.playerPos.x, this.playerPos.z);

    if (this.flying) {
      const cosPitch = Math.cos(this.pitch);
      const fwd3 = new THREE.Vector3(-Math.sin(this.yaw) * cosPitch, Math.sin(this.pitch), -Math.cos(this.yaw) * cosPitch);
      const right3 = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const flyMove = new THREE.Vector3();
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) flyMove.add(fwd3);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) flyMove.sub(fwd3);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) flyMove.add(right3);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) flyMove.sub(right3);
      if (this.keys.has('Space') || this.keys.has('KeyQ')) flyMove.y += 1;
      if (this.keys.has('KeyC') || this.keys.has('ControlLeft')) flyMove.y -= 1;

      const flySpeed = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 95 : 38;
      if (flyMove.lengthSq() > 0.001) {
        flyMove.normalize().multiplyScalar(flySpeed);
        this.playerPos.addScaledVector(flyMove, dt);
      }

      // Soft outer radius clamp so players can soar over the coastal ocean without drifting to infinity
      const normR = islandNormalizedRadius(this.playerPos.x, this.playerPos.z);
      if (normR > 1.25) {
        const pull = 1.25 / normR;
        this.playerPos.x *= pull;
        this.playerPos.z *= pull;
      }

      const flyGround = sampleWalkSurface(this.playerPos.x, this.playerPos.z);
      this.playerPos.y = Math.max(flyGround.y + EYE_HEIGHT, Math.min(420, this.playerPos.y));
      this.velocity.set(0, 0, 0);
      this.grounded = false;
      this.bobTime = 0;
    } else {
      const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const move = new THREE.Vector3();
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move.add(fwd);
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move.sub(fwd);
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move.add(right);
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move.sub(right);

      const speed = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? SPRINT_SPEED : WALK_SPEED;
      if (move.lengthSq() > 0.001) {
        move.normalize().multiplyScalar(speed);
        this.playerPos.x += move.x * dt;
        this.playerPos.z += move.z * dt;
        this.bobTime += dt * (speed > WALK_SPEED ? 12.2 : 8.5);
        this.stepAccum += move.length() * dt;
      } else {
        this.bobTime *= 0.9;
      }

      resolveObstacles(this.playerPos, this.world.obstacles, 0.72);
      const nextGround = sampleWalkSurface(this.playerPos.x, this.playerPos.z);

      this.velocity.y -= GRAVITY * dt;
      this.playerPos.y += this.velocity.y * dt;

      const targetY = nextGround.y + EYE_HEIGHT;
      if (this.playerPos.y <= targetY) {
        this.playerPos.y = targetY;
        this.velocity.y = 0;
        this.grounded = true;
      }

      if (this.grounded && this.stepAccum > 2.65) {
        this.stepAccum = 0;
        this.audio.playFootstep(ground.surface);
      }
    }

    // Track zone changes
    const newZone = detectZone(this.playerPos);
    if (newZone !== this.currentZone) {
      this.currentZone = newZone;
      this.zoneBannerTimer = 2.8;
      this.audio.playZoneChime();
    }

    // --- Interactive Activities ---
    // 1. Musical Chime Stepping Tiles
    for (const tile of this.world.chimeTiles) {
      if (tile.cooldown > 0) tile.cooldown -= dt;
      if (tile.glow > 0) {
        tile.glow = Math.max(0, tile.glow - dt * 1.6);
        tile.glowMat.emissiveIntensity = 0.28 + tile.glow * 1.15;
      }
      const d = Math.hypot(this.playerPos.x - tile.pos.x, this.playerPos.z - tile.pos.z);
      if (d < 1.38 && Math.abs(this.playerPos.y - EYE_HEIGHT - tile.pos.y) < 1.4 && tile.cooldown <= 0) {
        tile.cooldown = 0.55;
        tile.glow = 1.0;
        this.audio.playPianoNote(tile.noteIdx);
      }
    }

    // 2. Collectible Aqua Pearls
    for (const p of this.world.pearls) {
      if (p.collected) continue;
      if (this.playerPos.distanceTo(p.pos) < 2.65) {
        p.collected = true;
        p.mesh.visible = false;
        this.pearlsCollected += 1;
        this.audio.playPearlCollect();
        this.vistaToast = `Aqua Pearl collected (${this.pearlsCollected}/${this.world.pearls.length})`;
        this.vistaToastTimer = 2.4;
        this.pushHud();
      }
    }

    // 3. Hydro-Geyser Jump Pads
    for (const g of this.world.geysers) {
      if (g.cooldown > 0) g.cooldown -= dt;
      const d = Math.hypot(this.playerPos.x - g.pos.x, this.playerPos.z - g.pos.z);
      if (d < 1.9 && Math.abs(this.playerPos.y - EYE_HEIGHT - g.pos.y) < 2.0 && g.cooldown <= 0) {
        g.cooldown = 1.4;
        this.velocity.y = 22.5;
        this.grounded = false;
        this.audio.playGeyserLift();
      }
    }

    // Nearby NPC or Vista prompt check
    let closestNpc: NpcInstance | null = null;
    let closestNpcDist = 4.6;
    for (const n of this.world.npcs) {
      const dist = Math.hypot(this.playerPos.x - n.group.position.x, this.playerPos.z - n.group.position.z);
      if (dist < closestNpcDist) {
        closestNpcDist = dist;
        closestNpc = n;
      }
    }
    this.nearbyNpc = closestNpc;

    let closestVista: VistaInstance | null = null;
    if (!closestNpc) {
      let vd = 6.2;
      for (const v of this.world.vistas) {
        if (v.captured) continue;
        const dist = Math.hypot(this.playerPos.x - v.pos.x, this.playerPos.z - v.pos.z);
        if (dist < vd) {
          vd = dist;
          closestVista = v;
        }
      }
    }
    this.nearbyVista = closestVista;
  }

  private updateCameraTransform(dt: number): void {
    if (!this.started) {
      // Sweeping scenic establishing orbit showcasing the grand 3.7 km coastal city & 360° ocean
      const t = this.elapsed * 0.055;
      this.camera.position.set(Math.sin(t) * 420, 95 + Math.sin(t * 1.4) * 14, 340 + Math.cos(t) * 90);
      this.camera.lookAt(0, 26, -120);
      return;
    }

    if (this.vistaSweep) {
      const sw = this.vistaSweep;
      sw.timer += dt;
      const u = Math.min(1, sw.timer / sw.duration);
      const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const holdPos = sw.vista.camPos;
      if (u < 0.35) {
        const t = ease / 0.35;
        this.camera.position.lerpVectors(sw.startPos, holdPos, Math.min(1, t));
      } else if (u > 0.72) {
        const t = (u - 0.72) / 0.28;
        this.camera.position.lerpVectors(holdPos, this.playerPos, t * t);
      } else {
        this.camera.position.copy(holdPos);
        this.camera.position.x += Math.sin((u - 0.35) * 6) * 1.4;
      }
      this.camera.lookAt(sw.vista.lookAt);
      if (u >= 1) this.vistaSweep = null;
      return;
    }

    const bobY = this.grounded ? Math.sin(this.bobTime) * 0.052 : 0;
    this.camera.position.set(this.playerPos.x, this.playerPos.y + bobY, this.playerPos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  private updateWorld(dt: number, t: number): void {
    const w = this.world;
    w.skyMat.uniforms.uTime.value = t;
    w.bubbleMat.uniforms.uTime.value = t;
    w.waterMats.forEach((m) => (m.uniforms.uTime.value = t));

    // Keep shadow frustum tightly centered on the player so shadows stay crisp PS3-quality everywhere!
    const sd = new THREE.Vector3(...SKY_MOODS[this.skyMood].sunDir).normalize();
    this.sunLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.sunLight.position.set(
      this.playerPos.x + sd.x * 180,
      Math.max(24, sd.y * 180),
      this.playerPos.z + sd.z * 180
    );

    // Gentle sky clouds
    for (const c of w.clouds) {
      const a = c.baseAngle + t * c.speed;
      c.sprite.position.set(Math.cos(a) * c.radius, c.y, Math.sin(a) * c.radius);
    }

    // Elevated monorail bullet train
    w.monorailT = (w.monorailT + dt * 0.022) % 1;
    const mp = w.monorailCurve.getPointAt(w.monorailT);
    const mt = w.monorailCurve.getTangentAt(w.monorailT);
    w.monorailTrain.position.set(mp.x, mp.y + 1.45, mp.z);
    w.monorailTrain.lookAt(mp.x + mt.x, mp.y + 1.45, mp.z + mt.z);
    w.monorailTrain.rotateY(Math.PI / 2);

    // High-poly sculpted cars cruising Palm Boulevard, East-West Expressways & the 360° Coastal Highway
    for (const car of w.cars) {
      if (car.mode === 'avenue') {
        car.mesh.position.z += car.speed * car.dir * dt;
        if (car.mesh.position.z > car.maxBound) car.mesh.position.z = car.minBound;
        if (car.mesh.position.z < car.minBound) car.mesh.position.z = car.maxBound;
      } else if (car.mode === 'ew') {
        car.mesh.position.x += car.speed * car.dir * dt;
        if (car.mesh.position.x > car.maxBound) car.mesh.position.x = car.minBound;
        if (car.mesh.position.x < car.minBound) car.mesh.position.x = car.maxBound;
      } else {
        car.angle += car.speed * car.dir * dt;
        const rx = car.ringRx + car.laneCoord;
        const rz = car.ringRz + car.laneCoord;
        const x = Math.cos(car.angle) * rx;
        const z = Math.sin(car.angle) * rz;
        car.mesh.position.set(x, car.yHeight, z);
        const tx = -Math.sin(car.angle) * rx * car.dir;
        const tz = Math.cos(car.angle) * rz * car.dir;
        car.mesh.rotation.y = Math.atan2(tx, tz);
      }
    }

    // Coastal wind turbine rotors spinning cleanly in the sea breeze
    for (const rotor of w.turbineRotors) {
      rotor.rotation.z -= dt * 0.55;
    }

    // Rotating Marina Ferris Wheel with upright gondolas
    w.ferrisRotor.rotation.z += dt * 0.14;
    for (const pod of w.ferrisGondolas) {
      pod.rotation.z = -w.ferrisRotor.rotation.z;
    }

    // Yachts bobbing & cruising the 360° ocean
    for (const b of w.boats) {
      b.mesh.position.y = -0.25 + Math.sin(t * 1.4 + b.bobPhase) * 0.18;
      b.mesh.rotation.z = Math.sin(t * 1.1 + b.bobPhase) * 0.025;
      if (!b.isDocked) {
        const a = b.baseAngle + t * b.speed;
        const nx = Math.cos(a) * b.radius;
        const nz = Math.sin(a) * b.radius;
        b.mesh.position.x = nx;
        b.mesh.position.z = nz;
        b.mesh.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
      }
    }

    // Holo-fish swimming through downtown cyan arch
    for (const f of w.holoFish) {
      const a = f.angle + t * f.speed;
      f.mesh.position.set(Math.cos(a) * f.radius, f.y + Math.sin(t * 2 + f.angle) * 0.35, -154 + f.offsetZ + Math.sin(a) * 1.5);
      f.mesh.rotation.y = -a + Math.PI * 0.5;
    }

    // Swaying tropical palm crowns
    for (const p of w.palmCrowns) {
      p.crown.rotation.z = Math.sin(t * 1.35 + p.phase) * p.amp;
      p.crown.rotation.x = Math.cos(t * 1.05 + p.phase) * p.amp * 0.6;
    }

    // Fluttering park butterflies & soaring harbor seagulls
    for (const bf of w.butterflies) {
      const a = t * 1.6 + bf.phase;
      bf.group.position.set(
        bf.center.x + Math.cos(a) * bf.radius,
        bf.center.y + Math.sin(a * 2.2) * 0.45,
        bf.center.z + Math.sin(a) * bf.radius
      );
      bf.group.rotation.y = -a;
      const flap = Math.sin(t * 16 + bf.phase) * 0.72;
      bf.wingL.rotation.y = flap;
      bf.wingR.rotation.y = -flap;
    }
    for (const sg of w.seagulls) {
      const a = sg.angle + t * sg.speed;
      sg.group.position.set(Math.cos(a) * sg.radius, sg.y + Math.sin(t * 0.9 + sg.angle) * 1.8, Math.sin(a) * sg.radius);
      sg.group.rotation.y = -a;
      const flap = Math.sin(t * 6.5 + sg.angle * 3) * 0.45;
      sg.wingL.rotation.z = flap;
      sg.wingR.rotation.z = -flap;
    }

    // Sky-pods gliding high between towers
    for (const sp of w.skyPods) {
      const a = sp.angle + t * sp.speed;
      sp.mesh.position.set(Math.cos(a) * sp.radiusX, sp.y + Math.sin(t * 0.8 + sp.angle) * 1.6, Math.sin(a) * sp.radiusZ);
      sp.mesh.rotation.y = Math.atan2(-Math.sin(a) * sp.radiusX, Math.cos(a) * sp.radiusZ) + Math.PI * 0.5;
    }

    // Articulated strolling citizens with ground-locked stride phase (no sliding!)
    for (const st of w.strollers) {
      const target = st.waypoints[st.targetIdx];
      const pos = st.rig.root.position;
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.2) {
        st.targetIdx = (st.targetIdx + 1) % st.waypoints.length;
      } else {
        const step = st.speed * dt;
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
        pos.y = sampleWalkSurface(pos.x, pos.z).y;
        const desiredYaw = Math.atan2(dx, dz);
        st.rig.root.rotation.y = desiredYaw;
        // Stride cycle locked precisely to distance traveled
        st.walkPhase += step * 2.15;
        animateHumanoidWalk(st.rig, st.walkPhase, 1.0);
      }
    }

    // Friendly NPC idle breathing + subtle face-player turn when near
    for (const n of w.npcs) {
      n.rig.torso.rotation.x = Math.sin(t * 1.6 + n.baseY) * 0.025;
      n.indicator.position.y = 2.22 + Math.sin(t * 2.6 + n.def.position[0]) * 0.1;
      n.indicator.rotation.y += dt * 1.5;
      if (n === this.nearbyNpc) {
        const targetYaw = Math.atan2(this.playerPos.x - n.group.position.x, this.playerPos.z - n.group.position.z);
        n.group.rotation.y = targetYaw;
        n.rig.leftShoulder.rotation.x = -0.25 + Math.sin(t * 4.5) * 0.25;
      } else {
        n.rig.leftShoulder.rotation.x = 0;
      }
    }

    // Drifting serene bubbles (if enabled)
    if (this.bubblesEnabled) {
      for (const b of w.bubbles) {
        if (b.poppedTimer > 0) {
          b.poppedTimer -= dt;
          if (b.poppedTimer <= 0) b.mesh.visible = true;
          continue;
        }
        b.mesh.position.set(
          b.basePos.x + Math.sin(t * b.speed + b.phase) * b.driftX,
          b.basePos.y + Math.sin(t * b.speed * 0.7 + b.phase) * (b.isGiant ? 2.8 : 1.4),
          b.basePos.z + Math.cos(t * b.speed * 0.8 + b.phase) * b.driftZ
        );
      }
    }

    // Floating Aqua Pearls & Vista beacons & Hydro-geyser rings
    for (const p of w.pearls) {
      if (p.collected) continue;
      p.mesh.position.y = p.baseY + Math.sin(t * 2.2 + p.pos.x) * 0.24;
      p.mesh.rotation.y += dt * 1.4;
    }
    for (const v of w.vistas) {
      if (v.captured) continue;
      v.marker.rotation.y += dt * 0.85;
    }
    for (const g of w.geysers) {
      const cycle = (t * 1.15 + g.pos.x * 0.1) % 1;
      g.ring.position.y = 0.4 + cycle * 2.8;
      g.ring.scale.setScalar(0.85 + cycle * 0.7);
    }
  }

  private pushHud(): void {
    const zoneDef = ZONES.find((z) => z.id === this.currentZone) || ZONES[0];
    let activeDialogue: ActiveDialogueState | null = null;
    if (this.activeDialogueNpc && this.activeDialogueNodeId) {
      const node = this.activeDialogueNpc.def.nodes[this.activeDialogueNodeId];
      if (node) {
        activeDialogue = {
          npcId: this.activeDialogueNpc.def.id,
          npcName: this.activeDialogueNpc.def.name,
          npcRole: this.activeDialogueNpc.def.role,
          accentHex: '#' + this.activeDialogueNpc.def.accentColor.toString(16).padStart(6, '0'),
          text: node.text,
          choices: node.choices || [],
        };
      }
    }

    this.onHudChange({
      started: this.started,
      pointerLocked: this.pointerLocked,
      currentZone: this.currentZone,
      zoneName: zoneDef.name,
      zoneSubtitle: zoneDef.subtitle,
      zoneBannerVisible: this.zoneBannerTimer > 0,
      nearbyNpc: this.nearbyNpc
        ? { id: this.nearbyNpc.def.id, name: this.nearbyNpc.def.name, role: this.nearbyNpc.def.role }
        : null,
      nearbyInteractLabel: this.nearbyNpc
        ? `Talk to ${this.nearbyNpc.def.name}`
        : this.nearbyVista
          ? `Capture Vista: ${this.nearbyVista.name}`
          : null,
      activeDialogue,
      metNpcIds: Array.from(this.metNpcIds),
      totalNpcs: this.world.npcs.length,
      vistasCaptured: this.vistasCaptured,
      totalVistas: this.world.vistas.length,
      pearlsCollected: this.pearlsCollected,
      totalPearls: this.world.pearls.length,
      bubblesEnabled: this.bubblesEnabled,
      skyMood: this.skyMood,
      muted: this.audio.isMuted(),
      hudHidden: this.hudHidden,
      isSoftwareGl: this.isSoftwareGl,
      flying: this.flying,
      vistaToast: this.vistaToast,
    });
  }

  private tick(now: number): void {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) * 0.001));
    this.lastTime = now;
    this.elapsed += dt;

    if (this.zoneBannerTimer > 0) this.zoneBannerTimer -= dt;
    if (this.vistaToastTimer > 0) {
      this.vistaToastTimer -= dt;
      if (this.vistaToastTimer <= 0) {
        this.vistaToast = null;
        this.pushHud();
      }
    }

    this.updatePlayer(dt);
    this.updateWorld(dt, this.elapsed);
    this.updateCameraTransform(dt);

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.hudTimer += dt;
    if (this.hudTimer > 0.16) {
      this.hudTimer = 0;
      this.pushHud();
    }

    this.scheduleNextTick();
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    const el = this.renderer.domElement;
    el.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    if (this.envRT) this.envRT.dispose();
    this.world.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    if (el.parentElement) el.parentElement.removeChild(el);
  }
}
