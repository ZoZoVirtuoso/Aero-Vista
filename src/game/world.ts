import * as THREE from 'three';
import {
  HumanoidRig,
  MaterialBank,
  buildAeroBench,
  buildAeroCar,
  buildAeroKiosk,
  buildAeroLamp,
  buildAmbientCitizen,
  buildAquaPearl,
  buildBeachCabana,
  buildBeachUmbrella,
  buildBillboard,
  buildBoardwalkArch,
  buildChimeTile,
  buildCoastalBoulder,
  buildConservatoryDome,
  buildCrosswalk,
  buildCurvedGlassPavilion,
  buildCurvedGlassRailing,
  buildFerrisWheel,
  buildGlassCondo,
  buildGlassSkyscraper,
  buildHarborLighthouse,
  buildHydroGeyser,
  buildLifeguardTower,
  buildMonorailTrain,
  buildNpcCharacter,
  buildPalmTree,
  buildRoadSegment,
  buildShadeTree,
  buildSkyPod,
  buildTransitShelter,
  buildVistaMarker,
  buildVolleyballCourt,
  buildWaterSlide,
  buildWindTurbine,
  buildYacht,
  createMaterialBank,
} from './builders';
import { NPCS } from './dialogues';
import { createAeroSkyMaterial, createAeroWaterMaterial, createBubbleMaterial } from './shaders';
import { createAeroSkyPanorama, createBillboardTexture, createSignTexture } from './textures';
import { NpcDefinition, SKY_MOODS, SkyMoodId, ZoneId } from './types';

export interface NpcInstance {
  def: NpcDefinition;
  group: THREE.Group;
  rig: HumanoidRig;
  indicator: THREE.Mesh;
  baseY: number;
}

export interface BubbleInstance {
  mesh: THREE.Mesh;
  radius: number;
  basePos: THREE.Vector3;
  speed: number;
  phase: number;
  driftX: number;
  driftZ: number;
  poppedTimer: number;
  isGiant: boolean;
}

export interface CarInstance {
  mesh: THREE.Group;
  mode: 'avenue' | 'ew' | 'ring';
  laneCoord: number;
  minBound: number;
  maxBound: number;
  speed: number;
  dir: 1 | -1;
  angle: number;
  ringRx: number;
  ringRz: number;
  yHeight: number;
}

export interface StrollerInstance {
  rig: HumanoidRig;
  waypoints: THREE.Vector3[];
  targetIdx: number;
  speed: number;
  walkPhase: number;
}

export interface ChimeTileInstance {
  mesh: THREE.Group;
  glowMat: THREE.MeshStandardMaterial;
  pos: THREE.Vector3;
  noteIdx: number;
  cooldown: number;
  glow: number;
}

export interface PearlInstance {
  mesh: THREE.Group;
  baseY: number;
  pos: THREE.Vector3;
  collected: boolean;
}

export interface VistaInstance {
  id: string;
  name: string;
  pos: THREE.Vector3;
  camPos: THREE.Vector3;
  lookAt: THREE.Vector3;
  marker: THREE.Group;
  captured: boolean;
}

export interface GeyserInstance {
  group: THREE.Group;
  ring: THREE.Mesh;
  pos: THREE.Vector3;
  cooldown: number;
}

export interface AeroObstacle {
  x: number;
  z: number;
  rx: number;
  rz: number;
}

export interface WorldRefs {
  root: THREE.Group;
  mats: MaterialBank;
  skyDome: THREE.Mesh;
  skyMat: THREE.ShaderMaterial;
  waterMats: THREE.ShaderMaterial[];
  bubbleMat: THREE.ShaderMaterial;
  bubblesGroup: THREE.Group;
  bubbles: BubbleInstance[];
  clouds: { sprite: THREE.Sprite; baseAngle: number; radius: number; y: number; speed: number }[];
  skyPods: { mesh: THREE.Group; angle: number; radiusX: number; radiusZ: number; y: number; speed: number }[];
  monorailTrain: THREE.Group;
  monorailCurve: THREE.CatmullRomCurve3;
  monorailT: number;
  cars: CarInstance[];
  ferrisRotor: THREE.Group;
  ferrisGondolas: THREE.Group[];
  turbineRotors: THREE.Group[];
  boats: { mesh: THREE.Group; baseAngle: number; radius: number; speed: number; bobPhase: number; isDocked: boolean }[];
  holoFish: { mesh: THREE.Group; angle: number; radius: number; y: number; speed: number; offsetZ: number }[];
  palmCrowns: { crown: THREE.Group; phase: number; amp: number }[];
  butterflies: { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; center: THREE.Vector3; phase: number; radius: number }[];
  seagulls: { group: THREE.Group; wingL: THREE.Mesh; wingR: THREE.Mesh; radius: number; angle: number; y: number; speed: number }[];
  strollers: StrollerInstance[];
  npcs: NpcInstance[];
  chimeTiles: ChimeTileInstance[];
  pearls: PearlInstance[];
  vistas: VistaInstance[];
  geysers: GeyserInstance[];
  obstacles: AeroObstacle[];
  sunGlowSprite: THREE.Sprite;
  skyEnvMap: THREE.CanvasTexture;
  applyMood: (moodId: SkyMoodId, sunLight: THREE.DirectionalLight, hemiLight: THREE.HemisphereLight, scene: THREE.Scene) => void;
  setBubblesVisible: (visible: boolean) => void;
  dispose: () => void;
}

// Exactly 2x larger in ALL directions (~3.7 km x 3.6 km!)
const ISLAND_RX = 1840;
const ISLAND_RZ = 1800;
const RING_RX = 1280;
const RING_RZ = 1240;

function coastNoise(theta: number): number {
  return (
    1.0 +
    0.055 * Math.sin(theta * 3 + 0.4) +
    0.032 * Math.cos(theta * 5 - 1.1) +
    0.02 * Math.sin(theta * 7 + 2.0)
  );
}

export function islandNormalizedRadius(x: number, z: number): number {
  const theta = Math.atan2(z, x);
  const scale = coastNoise(theta);
  return Math.hypot(x / (ISLAND_RX * scale), z / (ISLAND_RZ * scale));
}

export function sampleTerrainHeight(x: number, z: number): number {
  const r = islandNormalizedRadius(x, z);
  if (r > 1.04) return -4.6;

  const distFromCenter = Math.hypot(x, z);
  const duneFactor = Math.max(0, Math.min(1, (r - 0.78) / 0.12));

  // Keep inner street grid & ring highway corridor flat so ZERO z-fighting or buried roads!
  const roadRingDist = Math.abs(Math.hypot(x / RING_RX, z / RING_RZ) - 1.0);
  const ringFlat = Math.min(1, Math.max(0, (roadRingDist - 0.045) / 0.06));

  let hill = 0;
  if (distFromCenter > 680 && r < 0.79) {
    const mask = Math.min(1, (distFromCenter - 680) / 220) * Math.min(1, (0.79 - r) / 0.07);
    const wave =
      Math.sin(x * 0.0045 + 0.5) * Math.cos(z * 0.0044) * 9.5 +
      Math.sin((x + z) * 0.008) * 4.2 +
      4.5;
    hill = Math.max(0, wave) * mask * ringFlat;
  }

  if (r > 0.79) {
    const t = Math.max(0, Math.min(1, (r - 0.79) / 0.25));
    const dune = Math.sin(x * 0.02 + z * 0.016) * 1.45 * Math.sin(t * Math.PI) * duneFactor;
    const beachSlope = 0.06 - Math.pow(t, 1.15) * 4.8;
    return beachSlope + dune * 0.55;
  }

  return hill;
}

export function sampleWalkSurface(x: number, z: number): { y: number; surface: 'tile' | 'grass' | 'glass' | 'water' | 'sand' } {
  const crestR = Math.hypot(x / 62, (z + 266) / 38);
  if (crestR < 1.0 && z < -228) return { y: 12.0, surface: 'tile' };
  if (Math.abs(x) < 12 && z <= -186 && z >= -232) {
    return { y: Math.max(0, Math.min(1, (-186 - z) / 46)) * 12.0, surface: 'tile' };
  }
  if (Math.abs(x) <= 13 && z >= 88 && z <= 200) return { y: 0.46, surface: 'glass' };
  if (x >= 106 && x <= 210 && z >= 26 && z <= 96) return { y: 0.36, surface: 'tile' };

  const r = islandNormalizedRadius(x, z);
  if (r > 0.79) {
    const h = sampleTerrainHeight(x, z);
    return { y: Math.max(-0.55, h), surface: h < -0.15 ? 'water' : 'sand' };
  }
  const ringDist = Math.abs(Math.hypot(x / RING_RX, z / RING_RZ) - 1.0);
  if (ringDist < 0.025) return { y: 0.42, surface: 'tile' };

  const h = sampleTerrainHeight(x, z);
  if (Math.abs(x) < 42 && z >= -260 && z <= 92) return { y: Math.max(0.18, h + 0.14), surface: 'tile' };
  return { y: h, surface: r > 0.74 ? 'sand' : 'grass' };
}

export function resolveObstacles(pos: THREE.Vector3, obstacles: AeroObstacle[], playerRadius = 0.72): void {
  for (const o of obstacles) {
    const dx = pos.x - o.x;
    const dz = pos.z - o.z;
    const ex = o.rx + playerRadius;
    const ez = o.rz + playerRadius;
    if (Math.abs(dx) < ex && Math.abs(dz) < ez) {
      const penX = ex - Math.abs(dx);
      const penZ = ez - Math.abs(dz);
      if (penX < penZ) pos.x += dx >= 0 ? penX : -penX;
      else pos.z += dz >= 0 ? penZ : -penZ;
    }
  }
  const r = islandNormalizedRadius(pos.x, pos.z);
  const onPier = (Math.abs(pos.x) <= 12 && pos.z >= 88 && pos.z <= 198) || (pos.x >= 108 && pos.x <= 208 && pos.z >= 28 && pos.z <= 94);
  if (r > 0.96 && !onPier) {
    const theta = Math.atan2(pos.z, pos.x);
    const scale = coastNoise(theta);
    pos.x = Math.cos(theta) * ISLAND_RX * scale * 0.96;
    pos.z = Math.sin(theta) * ISLAND_RZ * scale * 0.96;
  }
}

export function detectZone(pos: THREE.Vector3): ZoneId {
  if (pos.y > 7.5 && pos.z < -220) return 'crest';
  if (islandNormalizedRadius(pos.x, pos.z) > 0.78 && pos.z > -220) return 'beach';
  if (pos.z > 84 && Math.abs(pos.x) < 92) return 'boardwalk';
  if (pos.x > 86 && pos.z > -18 && pos.z < 180) return 'marina';
  if (pos.x > 80 && pos.z <= -56) return 'hydro';
  if (pos.x < -82 && pos.z > -180 && pos.z < 160) return 'park';
  if (pos.z < -56 && Math.abs(pos.x) <= 95) return 'downtown';
  return 'boulevard';
}

export function buildAeroWorld(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean): WorldRefs {
  const root = new THREE.Group();
  const anisotropy = Math.min(isSoftwareGl ? 2 : 16, renderer.capabilities.getMaxAnisotropy());
  const mats = createMaterialBank(anisotropy, isSoftwareGl);
  const obstacles: AeroObstacle[] = [];
  const waterMats: THREE.ShaderMaterial[] = [];
  const palmCrowns: { crown: THREE.Group; phase: number; amp: number }[] = [];
  const skyPods: WorldRefs['skyPods'] = [];
  const clouds: WorldRefs['clouds'] = [];
  const boats: WorldRefs['boats'] = [];
  const holoFish: WorldRefs['holoFish'] = [];
  const butterflies: WorldRefs['butterflies'] = [];
  const seagulls: WorldRefs['seagulls'] = [];
  const cars: CarInstance[] = [];
  const strollers: StrollerInstance[] = [];
  const chimeTiles: ChimeTileInstance[] = [];
  const pearls: PearlInstance[] = [];
  const vistas: VistaInstance[] = [];
  const geysers: GeyserInstance[] = [];
  const turbineRotors: THREE.Group[] = [];
  const extraGeos: THREE.BufferGeometry[] = [];

  const initialMood = SKY_MOODS.noon;
  const sunDir = new THREE.Vector3(...initialMood.sunDir).normalize();
  const skyEnvMap = createAeroSkyPanorama(initialMood.zenith, initialMood.midSky, initialMood.horizon, initialMood.cloudTint);
  mats.disposables.push(skyEnvMap);

  const skyMat = createAeroSkyMaterial(sunDir);
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(6200, 48, 32), skyMat);
  root.add(skyDome);

  const sunGlowMat = new THREE.SpriteMaterial({
    map: mats.sunFlare,
    color: 0xfff5d8,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  mats.disposables.push(sunGlowMat);
  const sunGlowSprite = new THREE.Sprite(sunGlowMat);
  sunGlowSprite.scale.set(620, 620, 1);
  sunGlowSprite.position.copy(sunDir.clone().multiplyScalar(3800));
  root.add(sunGlowSprite);

  // Expansive distant cumulus cloud bank
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2 + (i % 2) * 0.1;
    const radius = 2900 + (i % 3) * 480;
    const y = 380 + (i % 4) * 95;
    const sm = new THREE.SpriteMaterial({ map: mats.cloudSprite, transparent: true, opacity: 0.78, depthWrite: false });
    mats.disposables.push(sm);
    const sp = new THREE.Sprite(sm);
    const w = 520 + (i % 3) * 180;
    sp.scale.set(w, w * 0.56, 1);
    sp.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    root.add(sp);
    clouds.push({ sprite: sp, baseAngle: angle, radius, y, speed: 0.0025 + (i % 4) * 0.001 });
  }

  // --- Endless 360° Frutiger Aqua Ocean & Bright Turquoise Seabed ---
  const seabedMesh = new THREE.Mesh(new THREE.PlaneGeometry(11000, 11000), mats.seabed);
  seabedMesh.rotation.x = -Math.PI / 2;
  seabedMesh.position.y = -4.6;
  root.add(seabedMesh);

  const oceanMat = createAeroWaterMaterial(skyEnvMap, sunDir, false);
  waterMats.push(oceanMat);
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(11000, 11000, 96, 96), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.35;
  root.add(ocean);

  // --- High-Resolution Displaced 3.7km Biome Terrain (192x192 vertices, ZERO flat grass sheets!) ---
  const terrainSize = 4200;
  const segs = isSoftwareGl ? 96 : 192;
  const tGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  tGeo.rotateX(-Math.PI / 2);
  const tPos = tGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(tPos.count * 3);
  const cTmp = new THREE.Color();
  const cDeepSand = new THREE.Color('#3ab4c4');
  const cWetSand = new THREE.Color('#bca06c');
  const cDrySand = new THREE.Color('#e8d29c');
  const cDuneGrass = new THREE.Color('#9db362');
  const cLush = new THREE.Color('#3a882a');
  const cMeadow = new THREE.Color('#5ea334');
  const cMoss = new THREE.Color('#2d692c');
  const cRock = new THREE.Color('#8e948e');

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const h = sampleTerrainHeight(x, z);
    tPos.setY(i, h);
    const r = islandNormalizedRadius(x, z);
    const n1 = Math.sin(x * 0.009 + z * 0.008) * 0.5 + 0.5;
    const n2 = Math.cos(x * 0.02 - z * 0.017) * 0.5 + 0.5;

    if (h < -0.95) cTmp.copy(cDeepSand);
    else if (h < 0.05 && r > 0.79) cTmp.lerpColors(cDeepSand, cWetSand, Math.max(0, Math.min(1, (h + 0.95) / 1.0)));
    else if (r > 0.79) {
      cTmp.lerpColors(cDuneGrass, cDrySand, Math.min(1, ((r - 0.79) / 0.12) * 1.4));
      if (n2 > 0.72) cTmp.lerp(cRock, 0.22);
    } else {
      cTmp.lerpColors(cLush, cMeadow, n1);
      if (n2 > 0.66) cTmp.lerp(cMoss, (n2 - 0.66) * 1.9);
      if (h > 4.5) cTmp.lerp(cRock, Math.min(0.68, (h - 4.5) / 7.5));
      if (r > 0.73) cTmp.lerp(cDrySand, (r - 0.73) / 0.06);
    }
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  tGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(tGeo, mats.terrainBiome);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // Subtle glistening white surf band around the entire 3.7km coastline
  const surfGeo = new THREE.RingGeometry(0.96, 1.03, 144);
  surfGeo.rotateX(-Math.PI / 2);
  const sPos = surfGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const vx = sPos.getX(i);
    const vz = sPos.getZ(i);
    const theta = Math.atan2(vz, vx);
    const sc = coastNoise(theta) * Math.hypot(vx, vz);
    sPos.setXYZ(i, Math.cos(theta) * ISLAND_RX * sc, -0.26, Math.sin(theta) * ISLAND_RZ * sc);
  }
  const surfMat = new THREE.MeshBasicMaterial({ color: 0xbef7ff, transparent: true, opacity: 0.44, depthWrite: false });
  mats.disposables.push(surfMat);
  root.add(new THREE.Mesh(surfGeo, surfMat));

  // --- ZERO-FLICKER STREET GRID WITH STRICT SEPARATE Y LAYERS & ROAD VARIETY! ---
  // NS roads at surfaceTopY = 0.28 | EW roads at surfaceTopY = 0.31 | Intersections = 0.335 | Crosswalks = 0.365 | Ring Hwy = 0.42
  const placeNSRoad = (x: number, zStart: number, zEnd: number, width = 18, style: 'highway' | 'cobble' = 'highway') => {
    const seg = buildRoadSegment(mats, zEnd - zStart, width, style, 0.28);
    seg.position.set(x, 0, (zStart + zEnd) * 0.5);
    root.add(seg);
  };
  const placeEWRoad = (z: number, xStart: number, xEnd: number, width = 18, style: 'highway' | 'cobble' = 'highway') => {
    const seg = buildRoadSegment(mats, xEnd - xStart, width, style, 0.31);
    seg.rotation.y = Math.PI / 2;
    seg.position.set((xStart + xEnd) * 0.5, 0, z);
    root.add(seg);
  };

  // Grand Central Palm Boulevard (clean twin asphalt carriageways flanking canal)
  placeNSRoad(-18.5, -520, 420, 14, 'highway');
  placeNSRoad(18.5, -520, 420, 14, 'highway');

  // Expansive NS Avenues (mixing highway asphalt & charming coastal cobblestone promenades!)
  const nsCols: [number, number, 'highway' | 'cobble'][] = [
    [-165, 620, 'highway'],
    [165, 620, 'highway'],
    [-380, 600, 'cobble'],
    [380, 600, 'cobble'],
    [-640, 520, 'highway'],
    [640, 520, 'highway'],
    [-920, 380, 'cobble'],
    [920, 380, 'cobble'],
  ];
  nsCols.forEach(([x, span, style]) => placeNSRoad(x, -span, span, 18, style));

  // Expansive EW Expressways & Waterfront Cobble Promenades
  const ewRows: [number, number, 'highway' | 'cobble'][] = [
    [72, 980, 'cobble'],
    [-20, 1080, 'highway'],
    [-160, 1060, 'highway'],
    [-340, 940, 'cobble'],
    [-560, 720, 'highway'],
    [240, 960, 'highway'],
    [480, 780, 'cobble'],
  ];
  ewRows.forEach(([z, span, style]) => placeEWRoad(z, -span, span, 18, style));

  // Clean dark asphalt intersection pads & crisp white crosswalks (zero z-fighting!)
  const ixMat = new THREE.MeshStandardMaterial({ color: 0x26303a, roughness: 0.72, metalness: 0.06 });
  mats.disposables.push(ixMat);
  for (const ix of [-165, 165, -380, 380, -640, 640]) {
    for (const iz of [72, -20, -160, 240]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(20, 0.335, 20), ixMat);
      pad.position.set(ix, 0.1675, iz);
      pad.receiveShadow = true;
      root.add(pad);
      const cw1 = buildCrosswalk(mats, 16.5, 0.365);
      cw1.position.set(ix, 0, iz + 11.4);
      const cw2 = buildCrosswalk(mats, 16.5, 0.365);
      cw2.position.set(ix, 0, iz - 11.4);
      root.add(cw1, cw2);
    }
  }

  // Massive Elevated Oceanfront Coastal Ring Highway (r = 1280m, strictly raised at y = 0.42!)
  const ringRoadMat = mats.highway.clone();
  const ringRoadTex = mats.highway.map!.clone();
  ringRoadTex.repeat.set(1, 160);
  ringRoadTex.needsUpdate = true;
  ringRoadMat.map = ringRoadTex;
  mats.disposables.push(ringRoadMat, ringRoadTex);

  const ringPts = 144;
  const ringGeo = new THREE.RingGeometry(RING_RX - 12, RING_RX + 12, ringPts, 1);
  ringGeo.rotateX(-Math.PI / 2);
  const rUv = ringGeo.attributes.uv as THREE.BufferAttribute;
  const rPos = ringGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const vx = rPos.getX(i);
    const vz = rPos.getZ(i);
    const rad = Math.hypot(vx, vz);
    const ang = Math.atan2(vz, vx);
    rUv.setXY(i, (rad - (RING_RX - 12)) / 24, (ang / (Math.PI * 2)) * 160);
  }
  ringGeo.scale(1, 1, RING_RZ / RING_RX);
  const ringHighway = new THREE.Mesh(ringGeo, ringRoadMat);
  ringHighway.position.y = 0.42;
  ringHighway.receiveShadow = true;
  root.add(ringHighway);
  for (const offset of [-12.6, 12.6]) {
    const curbGeo = new THREE.TorusGeometry(RING_RX + offset, 0.48, 8, ringPts);
    curbGeo.rotateX(Math.PI / 2);
    curbGeo.scale(1, 1, RING_RZ / RING_RX);
    const curbMesh = new THREE.Mesh(curbGeo, mats.pearlTrim);
    curbMesh.position.y = 0.46;
    root.add(curbMesh);
  }

  // Elevated Scenic Harbor Skyway Viaduct Bridge arching gracefully over Marina entrance!
  const skywayDeck = new THREE.Mesh(new THREE.BoxGeometry(22, 1.4, 240), mats.highway);
  skywayDeck.position.set(220, 14.5, 110);
  skywayDeck.rotation.y = 0.35;
  skywayDeck.castShadow = true;
  const skywayGlow = new THREE.Mesh(new THREE.BoxGeometry(22.6, 0.32, 240), mats.accentCyan);
  skywayGlow.position.set(220, 13.8, 110);
  skywayGlow.rotation.y = 0.35;
  root.add(skywayDeck, skywayGlow);
  for (const oz of [-90, -30, 30, 90]) {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 14.5, 12), mats.seawall);
    pier.position.set(220 + Math.sin(0.35) * oz, 7.25, 110 + Math.cos(0.35) * oz);
    root.add(pier);
  }

  // --- Central Downtown Architectural Plaza & Turquoise Canal (strictly separated Y!) ---
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(108, 0.14, 340), mats.plazaTile);
  plaza.position.set(0, 0.07, -76);
  plaza.receiveShadow = true;
  root.add(plaza);

  const canalWaterMat = createAeroWaterMaterial(skyEnvMap, sunDir, false);
  waterMats.push(canalWaterMat);
  const canal = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 480), canalWaterMat);
  canal.rotation.x = -Math.PI / 2;
  canal.position.set(0, 0.24, -40);
  root.add(canal);
  for (const side of [-6.0, 6.0]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.44, 482), mats.whiteGloss);
    curb.position.set(side, 0.22, -40);
    root.add(curb);
  }
  for (const bz of [72, 16, -20, -86, -160]) {
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(16, 0.44, 8.6), mats.woodDeck);
    bridge.position.set(0, 0.48, bz);
    bridge.receiveShadow = true;
    root.add(bridge);
    for (const s of [-4.1, 4.1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(16, 0.95, 0.14), mats.clearGlass);
      rail.position.set(0, 1.12, bz + s);
      root.add(rail);
    }
  }

  // --- South Boardwalk Pier + Carnival Arches + Lifeguard Tower + Beach Volleyball ---
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(26, 0.65, 118), mats.woodDeck);
  pierDeck.position.set(0, 0.14, 144);
  pierDeck.receiveShadow = true;
  root.add(pierDeck);
  for (const px of [-12.6, 12.6]) {
    const gRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 116), mats.clearGlass);
    gRail.position.set(px, 0.98, 144);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 116), mats.chrome);
    topRail.position.set(px, 1.52, 144);
    root.add(gRail, topRail);
  }
  for (const az of [126, 160, 192]) {
    const arch = buildBoardwalkArch(mats, 24);
    arch.position.set(0, 0.46, az);
    root.add(arch);
  }
  const pavilion = buildCurvedGlassPavilion(mats);
  pavilion.position.set(0, 0.24, 92);
  root.add(pavilion);

  // 3 Musical Chime Stepping Tile Decks (21 playable glass keys!)
  const noteColors = [0x0ea5e9, 0x06b6d4, 0x14b8a6, 0x10b981, 0x38bdf8, 0x6366f1, 0x22d3ee];
  const addChimeRow = (cx: number, cy: number, cz: number, arc = false) => {
    for (let i = 0; i < 7; i++) {
      const tile = buildChimeTile(mats, noteColors[i]);
      if (arc) {
        const ang = -Math.PI * 0.42 + (i / 6) * Math.PI * 0.84;
        const tx = cx + Math.sin(ang) * 10.5;
        const tz = cz + Math.cos(ang) * 10.5;
        tile.group.position.set(tx, cy, tz);
        tile.group.rotation.y = ang;
        root.add(tile.group);
        chimeTiles.push({ mesh: tile.group, glowMat: tile.glowMat, pos: new THREE.Vector3(tx, cy, tz), noteIdx: i, cooldown: 0, glow: 0 });
      } else {
        const tx = cx - 8.4 + i * 2.8;
        tile.group.position.set(tx, cy, cz);
        root.add(tile.group);
        chimeTiles.push({ mesh: tile.group, glowMat: tile.glowMat, pos: new THREE.Vector3(tx, cy, cz), noteIdx: i, cooldown: 0, glow: 0 });
      }
    }
  };
  addChimeRow(0, 0.46, 114, false); // Boardwalk Pier
  addChimeRow(-116, 0.36, 16, true); // Park Amphitheater
  addChimeRow(-960, sampleTerrainHeight(-960, 1000) + 0.08, 1000, false); // West Beach Cove

  // --- Downtown Grand Fountain & Holo-Fish Arch ---
  const fountainRim = new THREE.Mesh(new THREE.TorusGeometry(11.5, 0.72, 12, 42), mats.whiteGloss);
  fountainRim.rotation.x = Math.PI / 2;
  fountainRim.position.set(0, 0.56, -108);
  const fountainWater = new THREE.Mesh(new THREE.CircleGeometry(11.2, 36), canalWaterMat);
  fountainWater.rotation.x = -Math.PI / 2;
  fountainWater.position.set(0, 0.52, -108);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.35, 8.2, 16), mats.chrome);
  spire.position.set(0, 4.1, -108);
  root.add(fountainRim, fountainWater, spire);
  obstacles.push({ x: 0, z: -108, rx: 11.5, rz: 11.5 });

  const fishArch = new THREE.Mesh(new THREE.TorusGeometry(11.2, 1.65, 12, 36, Math.PI), mats.aquaGlass);
  fishArch.position.set(0, 0.2, -154);
  root.add(fishArch);
  const fishMat = new THREE.MeshStandardMaterial({ color: 0x38e4ff, emissive: 0x0ec5e8, emissiveIntensity: 0.72, roughness: 0.18 });
  mats.disposables.push(fishMat);
  for (let i = 0; i < 28; i++) {
    const fg = new THREE.Group();
    const fBody = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.1, 8), fishMat);
    fBody.rotation.z = Math.PI / 2;
    const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 6), fishMat);
    fTail.rotation.z = -Math.PI / 2;
    fTail.position.x = -0.68;
    fg.add(fBody, fTail);
    root.add(fg);
    holoFish.push({ mesh: fg, angle: (i / 28) * Math.PI * 2, radius: 8.2 + (i % 4) * 1.1, y: 2.2 + (i % 5) * 1.15, speed: 0.45 + (i % 4) * 0.12, offsetZ: (i % 5 - 2) * 1.4 });
  }

  // --- MONUMENTAL SKYLINE: 155+ Glass Skyscrapers & Coastal Balcony Condos spanning the 3.7km Island! ---
  const archetypes: ('spire' | 'curved' | 'stepped' | 'twin' | 'wave' | 'atrium')[] = ['spire', 'curved', 'twin', 'stepped', 'wave', 'atrium'];
  const facades: ('cerulean' | 'aqua' | 'pearl' | 'cobalt')[] = ['cerulean', 'aqua', 'pearl', 'cobalt'];
  let tIdx = 0;
  const addTower = (x: number, z: number, w: number, d: number, h: number, isCondo = false) => {
    const gy = sampleTerrainHeight(x, z);
    const tower = isCondo
      ? buildGlassCondo(mats, w, d, h, facades[tIdx % 4])
      : buildGlassSkyscraper(mats, { w, d, h, facade: facades[tIdx % 4], archetype: archetypes[tIdx % 6], seed: tIdx });
    tower.position.set(x, gy, z);
    root.add(tower);
    obstacles.push({ x, z, rx: w * 0.56 + 1.4, rz: d * 0.56 + 1.4 });
    tIdx++;
  };

  // Hero Downtown Towers framing Palm Boulevard
  for (const [x, z, w, d, h] of [
    [-46, 22, 24, 20, 108], [46, 24, 24, 20, 118],
    [-48, -72, 26, 22, 152], [48, -72, 26, 22, 146],
    [-54, -182, 28, 24, 178], [54, -182, 28, 24, 168],
    [-54, -315, 26, 22, 138], [54, -315, 26, 22, 130],
    [-52, -450, 26, 24, 118], [52, -450, 26, 24, 112],
  ] as [number, number, number, number, number][]) {
    addTower(x, z, w, d, h, false);
  }

  // City Grid Towers across EVERY district quadrant out to +/- 860m!
  const gridX = [-95, 95, -265, 265, -510, 510, -780, 780];
  const gridZ = [160, 28, -90, -250, -450, 360];
  for (const bx of gridX) {
    for (const bz of gridZ) {
      if (bx > 100 && bx < 280 && bz > -15 && bz < 120) continue;
      if (bx < -100 && bx > -290 && bz > -100 && bz < 60) continue;
      if (bx > 100 && bx < 290 && bz > -200 && bz < -55) continue;
      if (islandNormalizedRadius(bx, bz) > 0.7) continue;
      const dist = Math.hypot(bx, bz + 80);
      const isCore = dist < 420;
      addTower(bx, bz, 22 + (tIdx % 4) * 5, 20 + ((tIdx + 1) % 3) * 4, isCore ? 78 + (tIdx % 5) * 26 : 36 + (tIdx % 5) * 18, !isCore && tIdx % 2 === 0);
      if (Math.abs(bx) > 220 && islandNormalizedRadius(bx + 48, bz + 40) < 0.7) {
        addTower(bx + (bx > 0 ? 48 : -48), bz + 38, 20, 18, 28 + (tIdx % 4) * 14, tIdx % 2 === 0);
      }
    }
  }

  // Sweeping Oceanfront Resort Glass Condos & Waterfront Skyline ringing the 3.7km Coastal Highway!
  for (let i = 0; i < 48; i++) {
    const theta = (i / 48) * Math.PI * 2;
    if (theta > Math.PI * 0.44 && theta < Math.PI * 0.56) continue;
    if (theta > 0.04 && theta < 0.28) continue;
    if (theta > -Math.PI * 0.55 && theta < -Math.PI * 0.45) continue;
    const rad = i % 2 === 0 ? 0.91 : 0.85;
    addTower(Math.cos(theta) * RING_RX * rad, Math.sin(theta) * RING_RZ * rad, 22 + (i % 3) * 5, 18, 24 + (i % 5) * 12, true);
  }

  // --- BUSTLING COASTAL OUTSKIRTS (North Wind Farm, West Beach Resort, East Yacht Club, South Boardwalk!) ---
  // 1. North Sea Cliffs Offshore/Coastal Wind Turbine Sky Park (8 spinning turbines!)
  for (let i = 0; i < 8; i++) {
    const wx = -640 + i * 185;
    const wz = -1420 + Math.abs(i - 3.5) * 45;
    const wt = buildWindTurbine(mats, 74 + (i % 3) * 12);
    wt.group.position.set(wx, Math.max(-0.4, sampleTerrainHeight(wx, wz)), wz);
    wt.group.rotation.y = 0.25;
    root.add(wt.group);
    turbineRotors.push(wt.rotor);
  }

  // 2. Lifeguard Lookout Towers & Beach Volleyball Courts circling ALL beaches!
  for (let i = 0; i < 12; i++) {
    const theta = (i / 12) * Math.PI * 2 + 0.18;
    const sc = coastNoise(theta) * 0.89;
    const bx = Math.cos(theta) * ISLAND_RX * sc;
    const bz = Math.sin(theta) * ISLAND_RZ * sc;
    const gy = sampleTerrainHeight(bx, bz);
    if (gy < 0.05) continue;
    const lg = buildLifeguardTower(mats);
    lg.position.set(bx, gy, bz);
    lg.rotation.y = -theta - Math.PI * 0.5;
    root.add(lg);
    if (i % 2 === 0) {
      const vc = buildVolleyballCourt(mats);
      const vx = Math.cos(theta + 0.06) * ISLAND_RX * (sc - 0.025);
      const vz = Math.sin(theta + 0.06) * ISLAND_RZ * (sc - 0.025);
      vc.position.set(vx, Math.max(0.05, sampleTerrainHeight(vx, vz)), vz);
      vc.rotation.y = -theta;
      root.add(vc);
    }
  }

  // 3. Resort Cabanas, Striped Umbrellas & Coastal Limestone Boulders
  for (let i = 0; i < 64; i++) {
    const theta = (i / 64) * Math.PI * 2;
    if (theta > Math.PI * 0.45 && theta < Math.PI * 0.55) continue;
    const sc = coastNoise(theta) * 0.86;
    const bx = Math.cos(theta) * ISLAND_RX * sc;
    const bz = Math.sin(theta) * ISLAND_RZ * sc;
    const gy = sampleTerrainHeight(bx, bz);
    if (gy < 0.05) continue;
    if (i % 3 === 0) {
      const cab = buildBeachCabana(mats, i % 4);
      cab.position.set(bx, gy, bz);
      cab.rotation.y = -theta + Math.PI * 0.5;
      root.add(cab);
    } else {
      const umb = buildBeachUmbrella(mats, i % 4);
      umb.position.set(bx, gy, bz);
      root.add(umb);
    }
  }
  for (let i = 0; i < 96; i++) {
    const theta = (i / 96) * Math.PI * 2 + 0.06;
    const sc = coastNoise(theta) * (0.92 + (i % 3) * 0.03);
    const rx = Math.cos(theta) * ISLAND_RX * sc;
    const rz = Math.sin(theta) * ISLAND_RZ * sc;
    const rock = buildCoastalBoulder(mats, 4.2 + (i % 4) * 2.5, i * 1.4);
    rock.position.set(rx, Math.max(-0.4, sampleTerrainHeight(rx, rz)), rz);
    rock.rotation.y = i * 0.9;
    root.add(rock);
  }

  // --- Street Furniture: Kiosks, Transit Shelters, Billboards, Lamps, Benches ---
  const signAqua = createSignTexture('AQUA CAFE', 'Iced Citrus & Smoothies', '#0ea5e9');
  const signTransit = createSignTexture('AERO BAY', 'Marina · Park · Crest', '#10b981');
  mats.disposables.push(signAqua, signTransit);
  const k1 = buildAeroKiosk(mats, signAqua);
  k1.position.set(-34, 0.25, 26);
  k1.rotation.y = Math.PI * 0.5;
  const k2 = buildAeroKiosk(mats, signTransit);
  k2.position.set(34, 0.25, -86);
  k2.rotation.y = -Math.PI * 0.5;
  root.add(k1, k2);
  obstacles.push({ x: -34, z: 26, rx: 2.2, rz: 3.0 }, { x: 34, z: -86, rx: 2.2, rz: 3.0 });

  for (const [sx, sz, ry] of [
    [-30, 128, Math.PI * 0.5], [30, -148, -Math.PI * 0.5],
    [-178, 44, Math.PI * 0.5], [178, -158, -Math.PI * 0.5],
    [-92, 86, 0], [92, -34, Math.PI],
    [-960, 1040, 0.6], [1080, 120, -1.2],
  ]) {
    const sh = buildTransitShelter(mats);
    sh.position.set(sx, Math.max(0.24, sampleTerrainHeight(sx, sz)), sz);
    sh.rotation.y = ry;
    root.add(sh);
  }

  const bbVariants: ('aqua' | 'music' | 'nature' | 'transit')[] = ['aqua', 'music', 'nature', 'transit'];
  for (const [x, z, ry] of [
    [-34, 52, 0.5], [34, -18, -0.5], [-34, -142, 0.4],
    [132, 92, -0.6], [-132, -138, 0.6], [360, -8, -0.4],
    [-580, 220, 0.7], [620, -340, -0.7],
  ]) {
    const tex = createBillboardTexture(bbVariants[Math.abs(Math.round(x)) % 4]);
    mats.disposables.push(tex);
    const bb = buildBillboard(mats, tex);
    bb.position.set(x, Math.max(0.2, sampleTerrainHeight(x, z)), z);
    bb.rotation.y = ry;
    root.add(bb);
  }

  for (let z = -340; z <= 340; z += 40) {
    for (const sx of [-9.5, 9.5]) {
      const lamp = buildAeroLamp(mats);
      lamp.position.set(sx, 0.22, z);
      lamp.rotation.y = sx < 0 ? 0 : Math.PI;
      root.add(lamp);
      if (z % 80 === 0) {
        const bench = buildAeroBench(mats);
        bench.position.set(sx + (sx < 0 ? -1.4 : 1.4), 0.22, z + 6);
        bench.rotation.y = sx < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        root.add(bench);
      }
    }
  }

  // --- Coral Marina (East): Twin Piers, 16 Yachts, 34m Ferris Wheel & Lighthouse ---
  const marinaPier = new THREE.Mesh(new THREE.BoxGeometry(104, 0.55, 72), mats.woodDeck);
  marinaPier.position.set(158, 0.16, 58);
  marinaPier.receiveShadow = true;
  root.add(marinaPier);
  const ferris = buildFerrisWheel(mats, 34);
  ferris.group.position.set(170, 0.25, 16);
  ferris.group.rotation.y = -0.35;
  root.add(ferris.group);
  obstacles.push({ x: 170, z: 16, rx: 14, rz: 14 });
  const lighthouse = buildHarborLighthouse(mats);
  lighthouse.position.set(240, -0.1, 78);
  root.add(lighthouse);

  for (let i = 0; i < 16; i++) {
    const y = buildYacht(mats, i < 6 ? 1.3 : 1.2);
    const docked = i < 6;
    const baseAngle = docked ? 0.1 + i * 0.15 : (i - 6) * (Math.PI / 5);
    const radius = docked ? 200 + i * 16 : 2040 + (i % 3) * 140;
    if (docked) {
      y.position.set(190 + (i % 2) * 34, -0.25, 96 + Math.floor(i / 2) * 30);
      y.rotation.y = 0.4;
    }
    root.add(y);
    boats.push({ mesh: y, baseAngle, radius, speed: 0.012 + (i % 3) * 0.005, bobPhase: i * 1.1, isDocked: docked });
  }

  // --- Solstice Palm Park (West), Hydro Oasis (NE), North Crest Bluff ---
  const dome = buildConservatoryDome(mats);
  dome.position.set(-182, 0.12, -32);
  root.add(dome);
  const amphiPad = new THREE.Mesh(new THREE.CylinderGeometry(18, 20, 0.35, 36), mats.plazaTile);
  amphiPad.position.set(-116, 0.18, 16);
  amphiPad.receiveShadow = true;
  root.add(amphiPad);

  const wingGeo = new THREE.CircleGeometry(0.24, 6);
  extraGeos.push(wingGeo);
  for (let i = 0; i < 18; i++) {
    const bg = new THREE.Group();
    const bm = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0xf472b6, side: THREE.DoubleSide });
    mats.disposables.push(bm);
    const wl = new THREE.Mesh(wingGeo, bm);
    wl.position.x = -0.18;
    const wr = new THREE.Mesh(wingGeo, bm);
    wr.position.x = 0.18;
    bg.add(wl, wr);
    const cx = -138 + (i % 6) * 14;
    const cz = 12 + Math.floor(i / 6) * 16;
    bg.position.set(cx, 1.8, cz);
    root.add(bg);
    butterflies.push({ group: bg, wingL: wl, wingR: wr, center: new THREE.Vector3(cx, 1.9, cz), phase: i * 1.4, radius: 4 + (i % 3) * 1.8 });
  }

  const lagoonDeck = new THREE.Mesh(new THREE.CylinderGeometry(42, 44, 0.35, 36), mats.plazaTile);
  lagoonDeck.position.set(176, 0.14, -124);
  const lagoonWater = new THREE.Mesh(new THREE.CircleGeometry(28, 36), canalWaterMat);
  lagoonWater.rotation.x = -Math.PI / 2;
  lagoonWater.position.set(176, 0.36, -124);
  root.add(lagoonDeck, lagoonWater);
  const slide1 = buildWaterSlide(mats, 0x06b6d4, 21, 1);
  slide1.position.set(164, 0.25, -148);
  const slide2 = buildWaterSlide(mats, 0x10b981, 17, -1);
  slide2.position.set(188, 0.25, -148);
  root.add(slide1, slide2);

  // 10 Hydro-Geyser Sky Launch Pads distributed city-wide & on outskirts!
  for (const [gx, gz] of [
    [146, -108], [206, -108], [176, -152], [118, 42], [-86, 46],
    [-920, 960], [1180, 120], [0, -1380], [-1180, -160], [540, 820],
  ] as [number, number][]) {
    const gy = buildHydroGeyser(mats);
    const groundY = Math.max(0.16, sampleTerrainHeight(gx, gz));
    gy.group.position.set(gx, groundY, gz);
    root.add(gy.group);
    geysers.push({ group: gy.group, ring: gy.ring, pos: new THREE.Vector3(gx, groundY, gz), cooldown: 0 });
  }

  // North Crest Bluff Overlook
  const bluffBase = new THREE.Mesh(new THREE.CylinderGeometry(58, 66, 12.0, 32), mats.rockCliff);
  bluffBase.scale.set(1.05, 1.0, 0.68);
  bluffBase.position.set(0, 6.0, -266);
  const bluffTop = new THREE.Mesh(new THREE.CylinderGeometry(56, 58, 0.4, 32), mats.plazaTile);
  bluffTop.scale.set(1.05, 1.0, 0.68);
  bluffTop.position.set(0, 11.95, -266);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(24, 0.8, 48), mats.plazaTile);
  ramp.position.set(0, 5.8, -209);
  ramp.rotation.x = Math.atan2(12, 46);
  const crestPool = new THREE.Mesh(new THREE.CircleGeometry(14, 36), canalWaterMat);
  crestPool.rotation.x = -Math.PI / 2;
  crestPool.position.set(0, 12.2, -266);
  const sunRing = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.68, 12, 48), mats.whiteGloss);
  sunRing.position.set(0, 19.5, -278);
  root.add(bluffBase, bluffTop, ramp, crestPool, sunRing, buildCurvedGlassRailing(mats, 54, 1.15, 0, Math.PI * 2, 24));
  root.children[root.children.length - 1].position.set(0, 12.15, -266);
  root.children[root.children.length - 1].scale.set(1.05, 1, 0.68);

  // --- REALISTIC CROSSED ALPHA-CUTOUT GRASS BLADE CLUMPS (Zero spiky cones!) ---
  const cardA = new THREE.PlaneGeometry(1.55, 0.92);
  cardA.translate(0, 0.42, 0);
  extraGeos.push(cardA);
  const grassCount = isSoftwareGl ? 1200 : 4800;
  const grassInst = new THREE.InstancedMesh(cardA, mats.grassTuft, grassCount * 2);
  const dummy = new THREE.Object3D();
  const gColor = new THREE.Color();
  let gi = 0;
  let sSeed = 2026;
  const rand = () => {
    sSeed = (sSeed * 16807) % 2147483647;
    return (sSeed - 1) / 2147483646;
  };
  for (let i = 0; i < grassCount * 2 && gi < grassCount * 2 - 1; i++) {
    const a = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 0.78;
    const sc = coastNoise(a);
    const gx = Math.cos(a) * ISLAND_RX * rad * sc;
    const gz = Math.sin(a) * ISLAND_RZ * rad * sc;
    if (Math.abs(gx) < 42 && Math.abs(gz) < 480) continue;
    if (Math.abs(Math.hypot(gx / RING_RX, gz / RING_RZ) - 1.0) < 0.03) continue;
    const gy = sampleTerrainHeight(gx, gz);
    if (gy < 0.0) continue;
    const yaw = rand() * Math.PI;
    const sx = 0.8 + rand() * 0.9;
    const sy = 0.65 + rand() * 0.85;
    gColor.setHSL(0.24 + rand() * 0.08, 0.46 + rand() * 0.22, 0.34 + rand() * 0.18);
    // Two crossed alpha-cutout feathered blade cards per clump
    for (const rotAdd of [0, Math.PI * 0.5]) {
      dummy.position.set(gx, gy - 0.04, gz);
      dummy.rotation.set(0, yaw + rotAdd, 0);
      dummy.scale.set(sx, sy, 1);
      dummy.updateMatrix();
      grassInst.setMatrixAt(gi, dummy.matrix);
      grassInst.setColorAt(gi, gColor);
      gi++;
    }
  }
  grassInst.count = gi;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  root.add(grassInst);

  // --- Elevated Aero Monorail Grand Loop ---
  const monorailPts: THREE.Vector3[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    monorailPts.push(new THREE.Vector3(Math.cos(a) * 560, 19.5, Math.sin(a) * 520 - 20));
  }
  const monorailCurve = new THREE.CatmullRomCurve3(monorailPts, true);
  root.add(new THREE.Mesh(new THREE.TubeGeometry(monorailCurve, 180, 0.95, 10, true), mats.pearlTrim));
  const trackGlow = new THREE.Mesh(new THREE.TubeGeometry(monorailCurve, 180, 0.28, 6, true), mats.accentCyan);
  trackGlow.position.y = -0.88;
  root.add(trackGlow);
  for (let i = 0; i < 24; i++) {
    const pt = monorailCurve.getPointAt(i / 24);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.0, pt.y, 12), mats.whiteGloss);
    p.position.set(pt.x, pt.y * 0.5, pt.z);
    root.add(p);
  }
  const monorailTrain = buildMonorailTrain(mats);
  root.add(monorailTrain);

  // --- 64 Detailed 4-Door Sports Sedans cruising ALL road types! ---
  const carPalette = [0x0ea5e9, 0x10b981, 0xf8fafc, 0x06b6d4, 0xf97316, 0x3b82f6, 0xe2e8f0, 0x14b8a6, 0xf43f5e, 0x6366f1];
  let ci = 0;
  for (let i = 0; i < 16; i++) {
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const laneX = dir === 1 ? -18.5 : 18.5;
    const car = buildAeroCar(mats, carPalette[ci++ % carPalette.length]);
    car.position.set(laneX, 0.28, -460 + i * 54);
    car.rotation.y = dir === 1 ? 0 : Math.PI;
    root.add(car);
    cars.push({ mesh: car, mode: 'avenue', laneCoord: laneX, minBound: -500, maxBound: 400, speed: 16 + (i % 3) * 3, dir, angle: 0, ringRx: 0, ringRz: 0, yHeight: 0.28 });
  }
  for (const ez of [72, -20, -160, 240]) {
    for (let k = 0; k < 5; k++) {
      const dir: 1 | -1 = k % 2 === 0 ? 1 : -1;
      const laneZ = ez + (dir === 1 ? 4.2 : -4.2);
      const car = buildAeroCar(mats, carPalette[ci++ % carPalette.length]);
      car.position.set(-760 + k * 340, 0.31, laneZ);
      car.rotation.y = dir === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      root.add(car);
      cars.push({ mesh: car, mode: 'ew', laneCoord: laneZ, minBound: -880, maxBound: 880, speed: 20 + (k % 3) * 4, dir, angle: 0, ringRx: 0, ringRz: 0, yHeight: 0.31 });
    }
  }
  for (let i = 0; i < 28; i++) {
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const car = buildAeroCar(mats, carPalette[ci++ % carPalette.length]);
    root.add(car);
    cars.push({
      mesh: car,
      mode: 'ring',
      laneCoord: dir === 1 ? -5.5 : 5.5,
      minBound: 0,
      maxBound: 0,
      speed: 0.022 + (i % 3) * 0.006,
      dir,
      angle: (i / 28) * Math.PI * 2,
      ringRx: RING_RX,
      ringRz: RING_RZ,
      yHeight: 0.42,
    });
  }

  // --- Abundant Feathered Palms & Broad-Leaf Shade Trees ---
  const placePalm = (x: number, z: number, h: number, lean: number, seed: number) => {
    const { group, crown } = buildPalmTree(mats, h, lean, seed);
    group.position.set(x, sampleTerrainHeight(x, z), z);
    root.add(group);
    palmCrowns.push({ crown, phase: seed * 1.13, amp: 0.032 + (seed % 3) * 0.008 });
  };
  let pSeed = 1;
  for (let z = -340; z <= 320; z += 28) {
    placePalm(-9.2, z, 13 + (pSeed % 3), 1.4, pSeed++);
    placePalm(9.2, z, 12.6 + (pSeed % 3), 1.6, pSeed++);
  }
  for (let i = 0; i < 160; i++) {
    const theta = (i / 160) * Math.PI * 2;
    if (theta > Math.PI * 0.45 && theta < Math.PI * 0.55) continue;
    const sc = coastNoise(theta) * (0.8 + (i % 4) * 0.03);
    const px = Math.cos(theta) * ISLAND_RX * sc;
    const pz = Math.sin(theta) * ISLAND_RZ * sc;
    if (sampleTerrainHeight(px, pz) < 0.05) continue;
    placePalm(px, pz, 13 + (i % 5) * 2.0, 2.3, pSeed++);
  }
  for (let i = 0; i < 110; i++) {
    const a = (i / 110) * Math.PI * 2;
    const rad = 0.25 + (i % 6) * 0.085;
    const tx = Math.cos(a) * ISLAND_RX * rad;
    const tz = Math.sin(a) * ISLAND_RZ * rad;
    if (Math.abs(tx) < 58 && Math.abs(tz) < 380) continue;
    if (Math.abs(Math.hypot(tx / RING_RX, tz / RING_RZ) - 1.0) < 0.04) continue;
    const tree = buildShadeTree(mats, 11 + (i % 4) * 2.5, i + 1);
    tree.position.set(tx, sampleTerrainHeight(tx, tz), tz);
    root.add(tree);
  }

  // --- Sky-Pods & Seagulls ---
  for (let i = 0; i < 10; i++) {
    const pod = buildSkyPod(mats);
    root.add(pod);
    skyPods.push({ mesh: pod, angle: (i / 10) * Math.PI * 2, radiusX: 340 + (i % 3) * 220, radiusZ: 310 + (i % 3) * 200, y: 74 + (i % 3) * 28, speed: 0.035 + (i % 3) * 0.01 });
  }
  const gullMat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff, side: THREE.DoubleSide });
  mats.disposables.push(gullMat);
  for (let i = 0; i < 18; i++) {
    const gg = new THREE.Group();
    const wl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.36), gullMat);
    wl.position.x = -0.7;
    wl.rotation.x = Math.PI / 2;
    const wr = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.36), gullMat);
    wr.position.x = 0.7;
    wr.rotation.x = Math.PI / 2;
    gg.add(wl, wr);
    root.add(gg);
    seagulls.push({ group: gg, wingL: wl, wingR: wr, radius: 280 + (i % 5) * 240, angle: (i / 18) * Math.PI * 2, y: 48 + (i % 3) * 18, speed: 0.075 + (i % 3) * 0.02 });
  }

  // --- 16 Interactive NPCs + 24 Articulated Strollers ---
  const npcs: NpcInstance[] = NPCS.map((def) => {
    const { group, rig, indicator } = buildNpcCharacter(mats, def);
    const ground = sampleWalkSurface(def.position[0], def.position[2]);
    group.position.set(def.position[0], ground.y, def.position[2]);
    group.rotation.y = def.yaw;
    root.add(group);
    return { def, group, rig, indicator, baseY: ground.y };
  });
  const loops: THREE.Vector3[][] = [
    [new THREE.Vector3(-10, 0, 72), new THREE.Vector3(-10, 0, -140), new THREE.Vector3(-28, 0, -140), new THREE.Vector3(-28, 0, 72)],
    [new THREE.Vector3(10, 0, -140), new THREE.Vector3(10, 0, 72), new THREE.Vector3(28, 0, 72), new THREE.Vector3(28, 0, -140)],
    [new THREE.Vector3(-118, 0, 26), new THREE.Vector3(-148, 0, 22), new THREE.Vector3(-142, 0, -8), new THREE.Vector3(-102, 0, 2)],
    [new THREE.Vector3(114, 0, 78), new THREE.Vector3(172, 0, 78), new THREE.Vector3(172, 0, 38), new THREE.Vector3(114, 0, 38)],
  ];
  for (let i = 0; i < 24; i++) {
    const loop = loops[i % loops.length];
    const startIdx = i % loop.length;
    const nextIdx = (startIdx + 1) % loop.length;
    const rig = buildAmbientCitizen(
      mats,
      [0x0ea5e9, 0xf97316, 0x10b981, 0xffffff, 0xec4899, 0x6366f1][i % 6],
      [0x1e293b, 0x334155, 0x0e7490, 0x1d4ed8][i % 4],
      [0x2a1f1b, 0x5c341d, 0x1c1917, 0x7c4a21][i % 4],
      [0xf0c2a4, 0xe0aa88, 0xc28562, 0x9b6a4b][i % 4]
    );
    const startPos = loop[startIdx].clone().lerp(loop[nextIdx], (i * 0.37) % 1);
    startPos.y = sampleWalkSurface(startPos.x, startPos.z).y;
    rig.root.position.copy(startPos);
    root.add(rig.root);
    strollers.push({ rig, waypoints: loop, targetIdx: nextIdx, speed: 1.55 + (i % 4) * 0.2, walkPhase: i * 1.3 });
  }

  // --- Lowered Serene Iridescent Bubble Count (14 Total, toggleable ON/OFF!) ---
  const bubbleMat = createBubbleMaterial(skyEnvMap, sunDir);
  const bubbleGeo = new THREE.SphereGeometry(1, 28, 22);
  extraGeos.push(bubbleGeo);
  const bubblesGroup = new THREE.Group();
  root.add(bubblesGroup);
  const bubbles: BubbleInstance[] = [];
  for (const [idx, [x, y, z, r, isGiant]] of ([
    [-220, 118, -240, 48, true], [240, 132, -210, 40, true],
    [-140, 168, -560, 44, true], [120, 88, 180, 30, true],
    [-12, 6, 112, 1.35, false], [14, 8, 92, 1.15, false],
    [-14, 9, 24, 1.2, false], [16, 7, -18, 1.05, false],
    [-6, 10, -108, 1.5, false], [148, 9, 54, 1.4, false],
    [-126, 8, 18, 1.3, false], [176, 10, -112, 1.5, false],
    [-10, 17, -252, 1.8, false], [-980, 7, 1010, 1.5, false],
  ] as [number, number, number, number, boolean][]).entries()) {
    const m = new THREE.Mesh(bubbleGeo, bubbleMat);
    m.scale.setScalar(r);
    m.position.set(x, y, z);
    bubblesGroup.add(m);
    bubbles.push({ mesh: m, radius: r, basePos: new THREE.Vector3(x, y, z), speed: 0.4 + (idx % 4) * 0.14, phase: idx * 1.1, driftX: isGiant ? 3.8 : 1.4, driftZ: isGiant ? 2.8 : 1.2, poppedTimer: 0, isGiant });
  }

  // --- 12 Scenic Vista Viewpoints all around the 3.7km Island! ---
  for (const vd of [
    { id: 'boardwalk', name: 'Bayfront Pavilion', pos: [0, 0.46, 152] as [number, number, number], cam: [-18, 10, 180] as [number, number, number], look: [0, 28, -90] as [number, number, number] },
    { id: 'downtown', name: 'Holo-Fish Plaza', pos: [0, 0.28, -130] as [number, number, number], cam: [-24, 14, -92] as [number, number, number], look: [0, 36, -185] as [number, number, number] },
    { id: 'marina', name: 'Coral Marina Wheel', pos: [122, 0.36, 58] as [number, number, number], cam: [110, 16, 98] as [number, number, number], look: [174, 30, 12] as [number, number, number] },
    { id: 'park', name: 'Conservatory Dome', pos: [-112, 0.2, -26] as [number, number, number], cam: [-96, 12, 12] as [number, number, number], look: [-186, 14, -34] as [number, number, number] },
    { id: 'hydro', name: 'Hydro Slide Lagoon', pos: [148, 0.2, -124] as [number, number, number], cam: [126, 18, -94] as [number, number, number], look: [176, 10, -134] as [number, number, number] },
    { id: 'crest', name: 'North Crest Horizon', pos: [0, 12.1, -242] as [number, number, number], cam: [0, 28, -304] as [number, number, number], look: [0, 18, 140] as [number, number, number] },
    { id: 'windfarm', name: 'Azure Wind Farm', pos: [-180, 0.4, -1320] as [number, number, number], cam: [-260, 48, -1240] as [number, number, number], look: [0, 62, -1420] as [number, number, number] },
    { id: 'viaduct', name: 'Harbor Skyway Viaduct', pos: [220, 15.6, 110] as [number, number, number], cam: [260, 32, 220] as [number, number, number], look: [180, 18, 40] as [number, number, number] },
    { id: 'westcove', name: 'Solstice Resort Cove', pos: [-960, 0.6, 1000] as [number, number, number], cam: [-1040, 24, 1100] as [number, number, number], look: [-880, 12, 900] as [number, number, number] },
    { id: 'eastcoast', name: 'Sunrise Coral Cliffs', pos: [1260, 0.8, 0] as [number, number, number], cam: [1380, 30, 80] as [number, number, number], look: [820, 32, 0] as [number, number, number] },
    { id: 'southsea', name: 'Sunset Carnival Pier', pos: [0, 0.5, 198] as [number, number, number], cam: [-28, 18, 250] as [number, number, number], look: [0, 12, 90] as [number, number, number] },
    { id: 'ringnorth', name: 'Coastal Ring Overlook', pos: [640, 0.6, -1060] as [number, number, number], cam: [760, 38, -1180] as [number, number, number], look: [0, 40, -160] as [number, number, number] },
  ]) {
    const marker = buildVistaMarker(mats);
    marker.position.set(...vd.pos);
    root.add(marker);
    vistas.push({ id: vd.id, name: vd.name, pos: new THREE.Vector3(...vd.pos), camPos: new THREE.Vector3(...vd.cam), lookAt: new THREE.Vector3(...vd.look), marker, captured: false });
  }

  // --- 24 Collectible Aqua Pearls across the entire 3.7km City & Coastlines! ---
  for (const [px, py, pz] of [
    [0, 1.6, 194], [-26, 1.6, 86], [22, 1.6, -42], [0, 1.6, -166],
    [172, 1.6, 82], [202, 1.6, 42], [-182, 1.6, -32], [-116, 1.6, 22],
    [176, 1.6, -118], [0, 13.6, -266], [-980, 1.8, 1020], [1280, 1.8, 0],
    [220, 16.5, 110], [0, 1.8, -1380], [-640, 1.8, -1380], [640, 1.8, -1380],
    [-1240, 1.8, 0], [0, 1.8, 1240], [880, 1.8, 880], [-880, 1.8, -880],
    [880, 1.8, -880], [-380, 1.8, 240], [380, 1.8, -160], [640, 1.8, 240],
  ] as [number, number, number][]) {
    const mesh = buildAquaPearl(mats);
    mesh.position.set(px, py, pz);
    root.add(mesh);
    pearls.push({ mesh, baseY: py, pos: new THREE.Vector3(px, py, pz), collected: false });
  }

  const applyMood = (moodId: SkyMoodId, sunLight: THREE.DirectionalLight, hemiLight: THREE.HemisphereLight, scene: THREE.Scene) => {
    const m = SKY_MOODS[moodId];
    const dir = new THREE.Vector3(...m.sunDir).normalize();
    skyMat.uniforms.uZenith.value.set(m.zenith);
    skyMat.uniforms.uMidSky.value.set(m.midSky);
    skyMat.uniforms.uHorizon.value.set(m.horizon);
    skyMat.uniforms.uSunColor.value.set(m.sunColor);
    skyMat.uniforms.uCloudTint.value.set(m.cloudTint);
    skyMat.uniforms.uSunDir.value.copy(dir);
    bubbleMat.uniforms.uSunDir.value.copy(dir);
    waterMats.forEach((wm) => wm.uniforms.uSunDir.value.copy(dir));
    sunGlowSprite.position.copy(dir.clone().multiplyScalar(3800));
    sunGlowSprite.material.color.set(m.sunColor);
    sunLight.color.set(m.sunColor);
    sunLight.intensity = m.sunIntensity;
    hemiLight.color.set(m.hemiSky);
    hemiLight.groundColor.set(m.hemiGround);
    hemiLight.intensity = m.hemiIntensity;
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.set(m.fogColor);
      scene.fog.density = m.fogDensity;
    }
    renderer.toneMappingExposure = m.exposure;
  };

  const setBubblesVisible = (visible: boolean) => {
    bubblesGroup.visible = visible;
  };

  const dispose = () => {
    mats.disposables.forEach((d) => d.dispose());
    extraGeos.forEach((g) => g.dispose());
    skyMat.dispose();
    bubbleMat.dispose();
    waterMats.forEach((wm) => wm.dispose());
  };

  return {
    root,
    mats,
    skyDome,
    skyMat,
    waterMats,
    bubbleMat,
    bubblesGroup,
    bubbles,
    clouds,
    skyPods,
    monorailTrain,
    monorailCurve,
    monorailT: 0,
    cars,
    ferrisRotor: ferris.rotor,
    ferrisGondolas: ferris.gondolas,
    turbineRotors,
    boats,
    holoFish,
    palmCrowns,
    butterflies,
    seagulls,
    strollers,
    npcs,
    chimeTiles,
    pearls,
    vistas,
    geysers,
    obstacles,
    sunGlowSprite,
    skyEnvMap,
    applyMood,
    setBubblesVisible,
    dispose,
  };
}
