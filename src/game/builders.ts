import * as THREE from 'three';
import {
  PBRTextureSet,
  createBrushedChromeTexture,
  createCloudSpriteTexture,
  createCobbleRoadTextureSet,
  createContactShadowTexture,
  createFacadeTextureSet,
  createGrassTextureSet,
  createGrassTuftTexture,
  createHighwayTextureSet,
  createLeafClusterTexture,
  createPalmBarkTextureSet,
  createPalmFrondTexture,
  createPlazaTileSet,
  createRoadTextureSet,
  createRockCliffTextureSet,
  createSandTextureSet,
  createSeabedTexture,
  createSeawallConcreteTextureSet,
  createSidewalkTextureSet,
  createStripedCanvasTexture,
  createSunFlareTexture,
  createTerrainDetailTextureSet,
  createWoodDeckTextureSet,
} from './textures';
import { NpcDefinition } from './types';

export interface MaterialBank {
  facades: Record<'cerulean' | 'aqua' | 'pearl' | 'cobalt', THREE.MeshPhysicalMaterial>;
  plazaTile: THREE.MeshStandardMaterial;
  road: THREE.MeshStandardMaterial;
  highway: THREE.MeshStandardMaterial;
  cobbleRoad: THREE.MeshStandardMaterial;
  sidewalk: THREE.MeshStandardMaterial;
  sand: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  grassTuft: THREE.MeshStandardMaterial;
  terrainBiome: THREE.MeshStandardMaterial;
  palmBark: THREE.MeshStandardMaterial;
  woodDeck: THREE.MeshStandardMaterial;
  seawall: THREE.MeshStandardMaterial;
  rockCliff: THREE.MeshStandardMaterial;
  seabed: THREE.MeshStandardMaterial;
  palmFrond: THREE.MeshStandardMaterial;
  leafCluster: THREE.MeshStandardMaterial;
  awningStripes: THREE.MeshStandardMaterial[];
  whiteGloss: THREE.MeshPhysicalMaterial;
  pearlTrim: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  darkTrim: THREE.MeshStandardMaterial;
  clearGlass: THREE.MeshPhysicalMaterial;
  aquaGlass: THREE.MeshPhysicalMaterial;
  tintedAutoGlass: THREE.MeshPhysicalMaterial;
  accentCyan: THREE.MeshStandardMaterial;
  accentMint: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  alloy: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  taillightMat: THREE.MeshStandardMaterial;
  cloudSprite: THREE.CanvasTexture;
  sunFlare: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  flowerWhite: THREE.MeshStandardMaterial;
  flowerPink: THREE.MeshStandardMaterial;
  flowerYellow: THREE.MeshStandardMaterial;
  rawSets: PBRTextureSet[];
  disposables: (THREE.Texture | THREE.Material)[];
}

export interface HumanoidRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightAnkle: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
}

export function createMaterialBank(anisotropy: number, isSoftwareGl: boolean): MaterialBank {
  const disposables: (THREE.Texture | THREE.Material)[] = [];
  const rawSets: PBRTextureSet[] = [];
  const trackSet = (set: PBRTextureSet) => {
    rawSets.push(set);
    disposables.push(set.map, set.normalMap, set.roughnessMap);
    return set;
  };

  const makeFacade = (style: 'cerulean' | 'aqua' | 'pearl' | 'cobalt') => {
    const s = trackSet(createFacadeTextureSet(style, anisotropy));
    const mat = new THREE.MeshPhysicalMaterial({
      map: s.map,
      normalMap: s.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: s.roughnessMap,
      roughness: 0.24,
      metalness: 0.34,
      reflectivity: 0.9,
      clearcoat: isSoftwareGl ? 0.45 : 0.82,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.88,
    });
    disposables.push(mat);
    return mat;
  };

  const plazaSet = trackSet(createPlazaTileSet(anisotropy, 16));
  const roadSet = trackSet(createRoadTextureSet(anisotropy, 18));
  const highwaySet = trackSet(createHighwayTextureSet(anisotropy, 1, 22));
  const cobbleSet = trackSet(createCobbleRoadTextureSet(anisotropy, 2, 18));
  const sidewalkSet = trackSet(createSidewalkTextureSet(anisotropy, 2, 22));
  const sandSet = trackSet(createSandTextureSet(anisotropy, 32));
  const grassSet = trackSet(createGrassTextureSet(anisotropy, 44));
  const terrainDetailSet = trackSet(createTerrainDetailTextureSet(anisotropy, 160));
  const palmBarkSet = trackSet(createPalmBarkTextureSet(anisotropy));
  const woodSet = trackSet(createWoodDeckTextureSet(anisotropy, 4, 12));
  const seawallSet = trackSet(createSeawallConcreteTextureSet(anisotropy, 14, 1));
  const rockSet = trackSet(createRockCliffTextureSet(anisotropy, 6, 2));
  const chromeTex = createBrushedChromeTexture(anisotropy);
  const frondTex = createPalmFrondTexture(anisotropy);
  const leafClusterTex = createLeafClusterTexture(anisotropy);
  const grassTuftTex = createGrassTuftTexture(anisotropy);
  const seabedTex = createSeabedTexture(anisotropy, 20);
  const cloudSprite = createCloudSpriteTexture();
  const sunFlare = createSunFlareTexture();
  const contactShadow = createContactShadowTexture();
  disposables.push(chromeTex, frondTex, leafClusterTex, grassTuftTex, seabedTex, cloudSprite, sunFlare, contactShadow);

  const awningPairs: [string, string][] = [
    ['#0ea5e9', '#f4fbff'],
    ['#10b981', '#f6fef9'],
    ['#f97316', '#fff8f0'],
    ['#06b6d4', '#eefbff'],
  ];
  const awningStripes = awningPairs.map(([a, b]) => {
    const tex = createStripedCanvasTexture(a, b, anisotropy);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    disposables.push(tex, mat);
    return mat;
  });

  const bank: MaterialBank = {
    facades: {
      cerulean: makeFacade('cerulean'),
      aqua: makeFacade('aqua'),
      pearl: makeFacade('pearl'),
      cobalt: makeFacade('cobalt'),
    },
    plazaTile: new THREE.MeshStandardMaterial({
      map: plazaSet.map,
      normalMap: plazaSet.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: plazaSet.roughnessMap,
      roughness: 0.42,
      metalness: 0.06,
      envMapIntensity: 0.52,
    }),
    road: new THREE.MeshStandardMaterial({
      map: roadSet.map,
      normalMap: roadSet.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: roadSet.roughnessMap,
      roughness: 0.68,
      metalness: 0.08,
      envMapIntensity: 0.42,
    }),
    highway: new THREE.MeshStandardMaterial({
      map: highwaySet.map,
      normalMap: highwaySet.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: highwaySet.roughnessMap,
      roughness: 0.7,
      metalness: 0.08,
      envMapIntensity: 0.45,
    }),
    cobbleRoad: new THREE.MeshStandardMaterial({
      map: cobbleSet.map,
      normalMap: cobbleSet.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: cobbleSet.roughnessMap,
      roughness: 0.76,
      metalness: 0.04,
      envMapIntensity: 0.35,
    }),
    sidewalk: new THREE.MeshStandardMaterial({
      map: sidewalkSet.map,
      normalMap: sidewalkSet.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: sidewalkSet.roughnessMap,
      roughness: 0.66,
      metalness: 0.04,
      envMapIntensity: 0.36,
    }),
    sand: new THREE.MeshStandardMaterial({
      map: sandSet.map,
      normalMap: sandSet.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: sandSet.roughnessMap,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.28,
    }),
    grass: new THREE.MeshStandardMaterial({
      map: grassSet.map,
      normalMap: grassSet.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: grassSet.roughnessMap,
      roughness: 0.88,
      metalness: 0.01,
      envMapIntensity: 0.24,
    }),
    grassTuft: new THREE.MeshStandardMaterial({
      map: grassTuftTex,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.0,
    }),
    terrainBiome: new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: terrainDetailSet.map,
      normalMap: terrainDetailSet.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: terrainDetailSet.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.28,
    }),
    palmBark: new THREE.MeshStandardMaterial({
      map: palmBarkSet.map,
      normalMap: palmBarkSet.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: palmBarkSet.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
    }),
    woodDeck: new THREE.MeshStandardMaterial({
      map: woodSet.map,
      normalMap: woodSet.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: woodSet.roughnessMap,
      roughness: 0.66,
      metalness: 0.04,
      envMapIntensity: 0.36,
    }),
    seawall: new THREE.MeshStandardMaterial({
      map: seawallSet.map,
      normalMap: seawallSet.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: seawallSet.roughnessMap,
      roughness: 0.78,
      metalness: 0.05,
    }),
    rockCliff: new THREE.MeshStandardMaterial({
      map: rockSet.map,
      normalMap: rockSet.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: rockSet.roughnessMap,
      roughness: 0.9,
      metalness: 0.02,
    }),
    seabed: new THREE.MeshStandardMaterial({
      map: seabedTex,
      roughness: 0.95,
      metalness: 0.0,
    }),
    palmFrond: new THREE.MeshStandardMaterial({
      map: frondTex,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.52,
      metalness: 0.02,
    }),
    leafCluster: new THREE.MeshStandardMaterial({
      map: leafClusterTex,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.58,
      metalness: 0.02,
    }),
    awningStripes,
    whiteGloss: new THREE.MeshPhysicalMaterial({
      color: 0xe6eff6,
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.68,
    }),
    pearlTrim: new THREE.MeshStandardMaterial({
      color: 0xcbdbe8,
      roughness: 0.38,
      metalness: 0.24,
      envMapIntensity: 0.55,
    }),
    chrome: new THREE.MeshStandardMaterial({
      map: chromeTex,
      color: 0xd8e8f2,
      roughness: 0.16,
      metalness: 0.88,
      envMapIntensity: 0.92,
    }),
    darkTrim: new THREE.MeshStandardMaterial({
      color: 0x1b2733,
      roughness: 0.58,
      metalness: 0.22,
    }),
    clearGlass: new THREE.MeshPhysicalMaterial({
      color: 0xaadfff,
      transparent: true,
      opacity: 0.44,
      roughness: 0.08,
      metalness: 0.14,
      reflectivity: 0.95,
      clearcoat: 0.85,
      clearcoatRoughness: 0.06,
      envMapIntensity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    aquaGlass: new THREE.MeshPhysicalMaterial({
      color: 0x22c8e8,
      transparent: true,
      opacity: 0.52,
      roughness: 0.1,
      metalness: 0.15,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      envMapIntensity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    tintedAutoGlass: new THREE.MeshPhysicalMaterial({
      color: 0x10283d,
      roughness: 0.06,
      metalness: 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.15,
      transparent: true,
      opacity: 0.88,
    }),
    accentCyan: new THREE.MeshStandardMaterial({
      color: 0x18c4ee,
      emissive: 0x0aa0d8,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.15,
    }),
    accentMint: new THREE.MeshStandardMaterial({
      color: 0x2ad18f,
      emissive: 0x0b9e67,
      emissiveIntensity: 0.42,
      roughness: 0.28,
      metalness: 0.1,
    }),
    rubber: new THREE.MeshStandardMaterial({
      color: 0x181c22,
      roughness: 0.86,
      metalness: 0.06,
    }),
    alloy: new THREE.MeshStandardMaterial({
      color: 0xd0dce6,
      roughness: 0.22,
      metalness: 0.86,
      envMapIntensity: 0.85,
    }),
    headlightMat: new THREE.MeshStandardMaterial({
      color: 0xf4fbff,
      emissive: 0xd8f4ff,
      emissiveIntensity: 1.05,
      roughness: 0.12,
    }),
    taillightMat: new THREE.MeshStandardMaterial({
      color: 0xff3b52,
      emissive: 0xe61c36,
      emissiveIntensity: 0.95,
      roughness: 0.18,
    }),
    cloudSprite,
    sunFlare,
    contactShadow,
    flowerWhite: new THREE.MeshStandardMaterial({ color: 0xf2f7fc, roughness: 0.72 }),
    flowerPink: new THREE.MeshStandardMaterial({ color: 0xf270b0, roughness: 0.68 }),
    flowerYellow: new THREE.MeshStandardMaterial({ color: 0xf5cf38, roughness: 0.65 }),
    rawSets,
    disposables,
  };

  disposables.push(
    bank.plazaTile,
    bank.road,
    bank.highway,
    bank.cobbleRoad,
    bank.sidewalk,
    bank.sand,
    bank.grass,
    bank.grassTuft,
    bank.terrainBiome,
    bank.palmBark,
    bank.woodDeck,
    bank.seawall,
    bank.rockCliff,
    bank.seabed,
    bank.palmFrond,
    bank.leafCluster,
    bank.whiteGloss,
    bank.pearlTrim,
    bank.chrome,
    bank.darkTrim,
    bank.clearGlass,
    bank.aquaGlass,
    bank.tintedAutoGlass,
    bank.accentCyan,
    bank.accentMint,
    bank.rubber,
    bank.alloy,
    bank.headlightMat,
    bank.taillightMat,
    bank.flowerWhite,
    bank.flowerPink,
    bank.flowerYellow
  );
  return bank;
}

export function createContactShadowQuad(mats: MaterialBank, radiusX: number, radiusZ = radiusX): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: mats.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.54,
  });
  mats.disposables.push(mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.04;
  return mesh;
}

/**
 * Aligns a TorusGeometry arc with CylinderGeometry(..., startAngle, arcLength) under default XYZ Euler order.
 */
export function buildCurvedGlassRailing(
  mats: MaterialBank,
  radius: number,
  height: number,
  startAngle: number,
  arcLength: number,
  postCount = 12
): THREE.Group {
  const g = new THREE.Group();
  const segs = Math.max(18, Math.round(arcLength * 14));
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, segs, 1, true, startAngle, arcLength),
    mats.clearGlass
  );
  glass.position.y = height * 0.5 + 0.06;
  g.add(glass);

  const topBar = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.065, 10, segs, arcLength), mats.chrome);
  topBar.rotation.x = Math.PI / 2;
  topBar.rotation.z = Math.PI / 2 - startAngle - arcLength;
  topBar.position.y = height + 0.08;
  g.add(topBar);

  const botBar = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.045, 8, segs, arcLength), mats.pearlTrim);
  botBar.rotation.x = Math.PI / 2;
  botBar.rotation.z = Math.PI / 2 - startAngle - arcLength;
  botBar.position.y = 0.08;
  g.add(botBar);

  for (let i = 0; i <= postCount; i++) {
    const a = startAngle + (arcLength * i) / postCount;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, height + 0.12, 10), mats.chrome);
    post.position.set(Math.sin(a) * radius, height * 0.5 + 0.06, Math.cos(a) * radius);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.06, 10), mats.pearlTrim);
    foot.position.set(post.position.x, 0.04, post.position.z);
    g.add(post, foot);
  }
  return g;
}

/**
 * High-Detail 4-Door Sports Sedan:
 * Clean layered automotive coachwork with distinct FRONT & REAR DOORS, dark recessed door gap seams,
 * 4 sculpted metallic door handles, black A/B/C window pillars, visible interior cabin (dashboard + seats),
 * projector LED headlights, continuous taillight bar, side mirrors, shark-fin antenna & multi-spoke alloy wheels!
 */
export function buildAeroCar(mats: MaterialBank, paintColor: number): THREE.Group {
  const car = new THREE.Group();
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    roughness: 0.16,
    metalness: 0.38,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.15,
  });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x0c1117, roughness: 0.72, metalness: 0.15 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.85, metalness: 0.04 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3, metalness: 0.4 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.75 });
  mats.disposables.push(paintMat, seamMat, interiorMat, caliperMat, amberMat);

  // Dark underbody floorpan & aero rocker skirts
  const floorpan = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.18, 4.46), mats.darkTrim);
  floorpan.position.set(0, 0.36, 0);
  car.add(floorpan);

  // Main lower body beltline tub (front bumper -> fenders -> door zone -> rear quarter -> rear bumper)
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.62, 4.52), paintMat);
  lowerBody.position.set(0, 0.72, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  car.add(lowerBody);

  // Sculpted front hood sloping slightly forward + crisp front splitter lip
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.14, 1.38), paintMat);
  hood.position.set(0, 1.0, 1.5);
  hood.rotation.x = 0.08;
  hood.castShadow = true;
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.34, 0.32), paintMat);
  frontBumper.position.set(0, 0.56, 2.22);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.07, 0.28), mats.darkTrim);
  splitter.position.set(0, 0.36, 2.28);
  car.add(hood, frontBumper, splitter);

  // Sculpted rear trunk deck + lip spoiler + diffuser
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.12, 1.04), paintMat);
  trunk.position.set(0, 1.02, -1.72);
  trunk.rotation.x = -0.05;
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.055, 0.22), paintMat);
  spoiler.position.set(0, 1.12, -2.18);
  spoiler.rotation.x = 0.16;
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.22, 0.18), mats.darkTrim);
  diffuser.position.set(0, 0.44, -2.26);
  car.add(trunk, spoiler, diffuser);

  // Visible dark interior cabin (dashboard + steering wheel + twin front bucket seats + rear bench)
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.28, 0.42), interiorMat);
  dash.position.set(0, 1.02, 0.68);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 16), mats.darkTrim);
  wheel.position.set(-0.38, 1.12, 0.46);
  wheel.rotation.x = 0.38;
  car.add(dash, wheel);
  for (const sx of [-0.38, 0.38]) {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.12), interiorMat);
    seatBack.position.set(sx, 1.1, 0.05);
    seatBack.rotation.x = -0.18;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.1), interiorMat);
    headrest.position.set(sx, 1.4, -0.02);
    car.add(seatBack, headrest);
  }
  const rearBench = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.44, 0.14), interiorMat);
  rearBench.position.set(0, 1.08, -0.78);
  rearBench.rotation.x = -0.22;
  car.add(rearBench);

  // Semi-transparent tinted windshield, rear glass & side door windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.04, 0.92), mats.tintedAutoGlass);
  windshield.position.set(0, 1.3, 0.8);
  windshield.rotation.x = 0.68;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.04, 0.98), mats.tintedAutoGlass);
  rearGlass.position.set(0, 1.3, -1.0);
  rearGlass.rotation.x = -0.58;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.09, 1.48), paintMat);
  roof.position.set(0, 1.56, -0.12);
  roof.castShadow = true;
  const sharkFin = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), paintMat);
  sharkFin.scale.set(0.65, 1, 1.6);
  sharkFin.position.set(0, 1.68, -0.68);
  car.add(windshield, rearGlass, roof, sharkFin);

  // Side Doors, Vertical Door Gap Seams, 4 Door Handles, Window Frames, A/B/C Pillars & Wing Mirrors
  for (const s of [-1, 1]) {
    const xOut = s * 0.945;

    // Distinct recessed door gap shut-lines (front fender, B-pillar split, rear quarter!)
    for (const seamZ of [0.84, -0.06, -0.96]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.59, 0.022), seamMat);
      seam.position.set(xOut, 0.72, seamZ);
      car.add(seam);
    }
    // Lower door horizontal chrome crease trim
    const sillTrim = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.045, 1.82), mats.chrome);
    sillTrim.position.set(xOut, 0.52, -0.06);
    car.add(sillTrim);

    // 4 sculpted metallic door handles (FRONT door & REAR door on both sides!)
    for (const hz of [0.16, -0.68]) {
      const handleRecess = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.065, 0.22), seamMat);
      handleRecess.position.set(xOut, 0.92, hz);
      const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.036, 0.2), mats.chrome);
      handleBar.position.set(xOut + s * 0.014, 0.92, hz);
      car.add(handleRecess, handleBar);
    }

    // Side tinted front & rear door window panes
    const winPane = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.46, 1.68), mats.tintedAutoGlass);
    winPane.position.set(s * 0.81, 1.29, -0.1);
    winPane.rotation.z = s * 0.24;
    car.add(winPane);

    // Crisp gloss-black A-pillar, B-pillar & C-pillar frames separating front & rear door glass!
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.62, 0.085), seamMat);
    aPillar.position.set(s * 0.82, 1.29, 0.78);
    aPillar.rotation.set(0.68, 0, s * 0.24);
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.5, 0.1), seamMat);
    bPillar.position.set(s * 0.81, 1.29, -0.06);
    bPillar.rotation.z = s * 0.24;
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.6, 0.12), seamMat);
    cPillar.position.set(s * 0.82, 1.29, -0.94);
    cPillar.rotation.set(-0.56, 0, s * 0.24);
    car.add(aPillar, bPillar, cPillar);

    // Wing side mirrors on angled stalks
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.07), seamMat);
    stalk.position.set(s * 0.94, 1.08, 0.62);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.13), paintMat);
    mirror.position.set(s * 1.05, 1.11, 0.6);
    car.add(stalk, mirror);

    // Front recessed projector LED headlight + amber corner marker + rear taillight lens
    const hBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.18), seamMat);
    hBox.position.set(s * 0.66, 0.78, 2.24);
    const hLens = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.085, 0.12), mats.headlightMat);
    hLens.position.set(s * 0.66, 0.78, 2.3);
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.16), amberMat);
    marker.position.set(s * 0.94, 0.66, 1.98);
    car.add(hBox, hLens, marker);
  }

  // Front sculpted intake grille + chrome blade + rear LED tail-bar + license plates + twin exhausts
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 0.14), seamMat);
  grille.position.set(0, 0.56, 2.32);
  const gBlade = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.04, 0.16), mats.chrome);
  gBlade.position.set(0, 0.62, 2.33);
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.11, 0.12), mats.taillightMat);
  tailBar.position.set(0, 0.84, -2.26);
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 });
  mats.disposables.push(plateMat);
  const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.04), plateMat);
  plateF.position.set(0, 0.46, 2.38);
  const plateR = plateF.clone();
  plateR.position.set(0, 0.6, -2.28);
  car.add(grille, gBlade, tailBar, plateF, plateR);

  for (const s of [-0.48, 0.48]) {
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 12), mats.chrome);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(s, 0.4, -2.36);
    car.add(tip);
  }

  // 4 detailed multi-spoke alloy wheels with brake discs & cyan calipers
  const wheelCoords: [number, number][] = [
    [-0.95, 1.38],
    [0.95, 1.38],
    [-0.95, -1.42],
    [0.95, -1.42],
  ];
  const tireGeo = new THREE.TorusGeometry(0.28, 0.11, 14, 24);
  tireGeo.rotateY(Math.PI / 2);
  const rimBarrelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.22, 20);
  rimBarrelGeo.rotateZ(Math.PI / 2);
  const discGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 16);
  discGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.04, 0.4, 0.045);

  for (const [wx, wz] of wheelCoords) {
    const w = new THREE.Group();
    w.position.set(wx, 0.38, wz);
    const tire = new THREE.Mesh(tireGeo, mats.rubber);
    tire.castShadow = true;
    const barrel = new THREE.Mesh(rimBarrelGeo, mats.darkTrim);
    const disc = new THREE.Mesh(discGeo, mats.pearlTrim);
    disc.position.x = wx < 0 ? -0.04 : 0.04;
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.1), caliperMat);
    cal.position.set(wx < 0 ? -0.06 : 0.06, 0.12, -0.08);
    w.add(tire, barrel, disc, cal);
    const outerX = wx < 0 ? -0.11 : 0.11;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12), mats.chrome);
    hub.rotation.z = Math.PI / 2;
    hub.position.x = outerX;
    w.add(tire, barrel, disc, hub);
    for (let k = 0; k < 5; k++) {
      const sp = new THREE.Mesh(spokeGeo, mats.alloy);
      sp.position.x = outerX;
      sp.rotation.x = (k * Math.PI) / 5;
      w.add(sp);
    }
    // Outer wheel well shadow backing
    car.add(w);
  }

  car.add(createContactShadowQuad(mats, 1.35, 2.55));
  return car;
}

/**
 * Articulated Humanoid Rig Builder used for both interactive NPCs and ambient strolling citizens.
 */
function buildArticulatedHumanoid(
  mats: MaterialBank,
  opts: {
    shirtColor: number;
    accentColor: number;
    pantsColor: number;
    hairColor: number;
    skinColor: number;
    hasVisor?: boolean;
    hasHat?: boolean;
    hasHeadphones?: boolean;
    accessory?: 'tablet' | 'camera' | 'clipboard' | 'cup' | 'easel' | 'none';
  }
): HumanoidRig {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: opts.skinColor, roughness: 0.62, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: opts.shirtColor, roughness: 0.56, metalness: 0.05 });
  const accentMat = new THREE.MeshStandardMaterial({ color: opts.accentColor, roughness: 0.34, metalness: 0.12 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: opts.pantsColor, roughness: 0.68, metalness: 0.04 });
  const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairColor, roughness: 0.54, metalness: 0.06 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xe6eff6, roughness: 0.44, metalness: 0.06 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.2 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x1e3852, roughness: 0.18 });
  mats.disposables.push(skinMat, shirtMat, accentMat, pantsMat, hairMat, shoeMat, eyeWhiteMat, irisMat);

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.94;
  root.add(pelvis);

  const hipsMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.16, 14), pantsMat);
  hipsMesh.scale.set(1.06, 1, 0.78);
  hipsMesh.castShadow = true;
  pelvis.add(hipsMesh);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.164, 0.164, 0.045, 14), mats.darkTrim);
  belt.scale.set(1.05, 1, 0.8);
  belt.position.y = 0.065;
  pelvis.add(belt);

  const torso = new THREE.Group();
  torso.position.y = 0.08;
  pelvis.add(torso);

  // Sculpted torso (tapered chest + shoulders + collar + stylish jacket strip)
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.152, 0.48, 16), shirtMat);
  chest.scale.set(1.08, 1, 0.72);
  chest.position.y = 0.25;
  chest.castShadow = true;
  torso.add(chest);

  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), shirtMat);
  shoulderCap.scale.set(1.08, 0.44, 0.74);
  shoulderCap.position.y = 0.46;
  torso.add(shoulderCap);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.022, 8, 16), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.51;
  torso.add(collar);

  const zipStripe = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.42, 0.27), accentMat);
  zipStripe.position.set(0, 0.25, 0.03);
  torso.add(zipStripe);

  // Neck & sculpted head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.12, 12), skinMat);
  neck.position.y = 0.56;
  torso.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.72;
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.142, 20, 16), skinMat);
  skull.scale.set(0.92, 1.04, 0.96);
  skull.castShadow = true;
  head.add(skull);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.052, 8), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.012, 0.142);
  head.add(nose);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), skinMat);
    ear.scale.set(0.55, 1.15, 0.8);
    ear.position.set(s * 0.132, 0.0, -0.01);
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), eyeWhiteMat);
    eyeW.position.set(s * 0.046, 0.022, 0.118);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), irisMat);
    iris.position.set(s * 0.046, 0.022, 0.135);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.008, 0.012), hairMat);
    brow.position.set(s * 0.046, 0.052, 0.128);
    head.add(ear, eyeW, iris, brow);
  }

  // Layered hair cap + back volume + side tufts
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
  hairCap.scale.set(0.95, 1.04, 1.0);
  hairCap.position.y = 0.022;
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), hairMat);
  hairBack.position.set(0, -0.01, -0.055);
  const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.05, 0.08), hairMat);
  fringe.position.set(0, 0.095, 0.1);
  fringe.rotation.x = 0.25;
  head.add(hairCap, hairBack, fringe);

  if (opts.hasVisor) {
    const visorBand = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 8, 18), accentMat);
    visorBand.rotation.x = Math.PI / 2;
    visorBand.position.y = 0.07;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.18, 0.018, 16, 1, false, -0.95, 1.9), accentMat);
    brim.position.set(0, 0.07, 0.08);
    brim.rotation.x = 0.2;
    head.add(visorBand, brim);
  }
  if (opts.hasHat) {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 20), accentMat);
    brim.position.y = 0.105;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.11, 18), shirtMat);
    crown.position.y = 0.16;
    head.add(brim, crown);
  }
  if (opts.hasHeadphones) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.016, 8, 20, Math.PI), mats.accentCyan);
    arc.position.y = 0.04;
    for (const s of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.036, 12), mats.whiteGloss);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(s * 0.16, 0.0, 0);
      head.add(cup);
    }
    head.add(arc);
  }

  // Helper to construct articulated leg with thigh, knee joint, shin, ankle & contoured shoe
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, -0.05, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.42, 12), pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), pantsMat);
    knee.add(kneeJoint);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.39, 12), pantsMat);
    shin.position.y = -0.2;
    shin.castShadow = true;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.y = -0.4;
    knee.add(ankle);

    const shoeBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.11, 6, 10), shoeMat);
    shoeBody.rotation.x = Math.PI / 2;
    shoeBody.scale.set(1.05, 1.0, 0.78);
    shoeBody.position.set(0, -0.025, 0.048);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.024, 0.21), mats.accentCyan);
    sole.position.set(0, -0.06, 0.048);
    ankle.add(shoeBody, sole);

    return { hip, knee, ankle };
  };

  // Helper to construct articulated arm with shoulder, upper arm, elbow joint, forearm & hand
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.235, 0.44, 0);
    torso.add(shoulder);

    const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), shirtMat);
    shoulder.add(shoulderBall);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.28, 10), shirtMat);
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    shoulder.add(elbow);

    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), skinMat);
    elbow.add(elbowBall);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.26, 10), skinMat);
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), skinMat);
    hand.scale.set(0.85, 1.15, 0.72);
    hand.position.y = -0.27;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const legL = buildLeg(-1);
  const legR = buildLeg(1);
  const armL = buildArm(-1);
  const armR = buildArm(1);

  if (opts.accessory === 'tablet') {
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.022), mats.whiteGloss);
    tab.position.set(0, -0.26, 0.09);
    tab.rotation.x = -0.75;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.21, 0.01), mats.accentCyan);
    screen.position.z = 0.012;
    tab.add(screen);
    armR.elbow.add(tab);
  } else if (opts.accessory === 'camera') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.08), mats.darkTrim);
    body.position.set(0, -0.24, 0.08);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.07, 12), mats.chrome);
    lens.rotation.x = Math.PI / 2;
    lens.position.z = 0.05;
    body.add(lens);
    armR.elbow.add(body);
  } else if (opts.accessory === 'clipboard') {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.26, 0.018), mats.pearlTrim);
    board.position.set(0, -0.26, 0.08);
    board.rotation.x = -0.8;
    armR.elbow.add(board);
  } else if (opts.accessory === 'cup') {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 0.12, 12), mats.clearGlass);
    cup.position.set(0, -0.24, 0.05);
    const drink = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.09, 10), mats.accentCyan);
    cup.add(drink);
    armR.elbow.add(cup);
  } else if (opts.accessory === 'easel') {
    const stand = new THREE.Group();
    stand.position.set(0.65, 0, 0.45);
    stand.rotation.y = -0.35;
    for (const [lx, lz, rx, rz] of [
      [-0.32, 0.2, 0.18, -0.14],
      [0.32, 0.2, 0.18, 0.14],
      [0, -0.45, -0.32, 0],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 1.55, 8), mats.whiteGloss);
      leg.position.set(lx * 0.5, 0.72, lz * 0.5);
      leg.rotation.set(rx, 0, rz);
      stand.add(leg);
    }
    const canvas = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.04), mats.aquaGlass);
    canvas.position.set(0, 1.28, 0.12);
    canvas.rotation.x = -0.12;
    stand.add(canvas);
    root.add(stand);
  }

  root.add(createContactShadowQuad(mats, 0.46, 0.46));

  return {
    root,
    pelvis,
    torso,
    head,
    leftHip: legL.hip,
    rightHip: legR.hip,
    leftKnee: legL.knee,
    rightKnee: legR.knee,
    leftAnkle: legL.ankle,
    rightAnkle: legR.ankle,
    leftShoulder: armL.shoulder,
    rightShoulder: armR.shoulder,
    leftElbow: armL.elbow,
    rightElbow: armR.elbow,
  };
}

/**
 * Biomechanically grounded human walking animation.
 * Drives realistic pelvic bob & twist, counter-rotating shoulders, bent elbows,
 * forward-swinging thighs, backswing knee flexion, and heel-toe ankle articulation.
 */
export function animateHumanoidWalk(rig: HumanoidRig, phase: number, amount = 1): void {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const s2 = Math.sin(phase * 2 - Math.PI * 0.5);

  // Subtle vertical pelvis bounce (2x per stride) + weight shift + hip yaw twist
  rig.pelvis.position.y = 0.94 + Math.abs(s2) * 0.045 * amount - 0.02 * amount;
  rig.pelvis.rotation.y = s * 0.14 * amount;
  rig.pelvis.rotation.z = Math.sin(phase) * 0.045 * amount;

  // Torso gently leans forward when walking and counter-twists naturally against hips
  rig.torso.rotation.x = 0.065 * amount;
  rig.torso.rotation.y = -s * 0.18 * amount;
  rig.head.rotation.y = s * 0.05 * amount;

  // Thigh swing (opposing)
  const strideAmp = 0.58 * amount;
  rig.leftHip.rotation.x = s * strideAmp;
  rig.rightHip.rotation.x = -s * strideAmp;

  // Realistic knee flexion: knees only bend BACK (+X rotation), strongest on leg swing/lift phase
  const bendL = Math.max(0, c * 0.85 + 0.18) * 0.92 * amount;
  const bendR = Math.max(0, -c * 0.85 + 0.18) * 0.92 * amount;
  rig.leftKnee.rotation.x = bendL;
  rig.rightKnee.rotation.x = bendR;

  // Gentle ankle counter-tilt for natural heel strike / toe push-off
  rig.leftAnkle.rotation.x = -s * 0.2 * amount - bendL * 0.22;
  rig.rightAnkle.rotation.x = s * 0.2 * amount - bendR * 0.22;

  // Arms swing opposite the legs with natural bent elbows (negative X swings forward on arms)
  rig.leftShoulder.rotation.x = -s * 0.48 * amount;
  rig.rightShoulder.rotation.x = s * 0.48 * amount;
  rig.leftElbow.rotation.x = -(0.28 + Math.max(0, -s) * 0.36) * amount;
  rig.rightElbow.rotation.x = -(0.28 + Math.max(0, s) * 0.36) * amount;
}

export function buildNpcCharacter(
  mats: MaterialBank,
  def: NpcDefinition
): { group: THREE.Group; rig: HumanoidRig; indicator: THREE.Mesh } {
  const rig = buildArticulatedHumanoid(mats, {
    shirtColor: def.shirtColor,
    accentColor: def.accentColor,
    pantsColor: def.pantsColor,
    hairColor: def.hairColor,
    skinColor: def.skinColor,
    hasVisor: def.hasVisor,
    hasHat: def.hasHat,
    hasHeadphones: def.hasHeadphones,
    accessory: def.accessory,
  });

  // Relaxed natural standing pose
  rig.leftElbow.rotation.x = -0.22;
  rig.rightElbow.rotation.x = def.accessory && def.accessory !== 'none' && def.accessory !== 'easel' ? -0.68 : -0.22;
  rig.rightShoulder.rotation.x = def.accessory && def.accessory !== 'none' && def.accessory !== 'easel' ? -0.28 : 0;

  const indicator = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 1),
    new THREE.MeshStandardMaterial({
      color: def.accentColor,
      emissive: def.accentColor,
      emissiveIntensity: 0.72,
      roughness: 0.16,
      transparent: true,
      opacity: 0.85,
    })
  );
  indicator.position.y = 2.18;
  rig.root.add(indicator);
  mats.disposables.push(indicator.material as THREE.Material);

  return { group: rig.root, rig, indicator };
}

export function buildAmbientCitizen(
  mats: MaterialBank,
  shirtColor: number,
  pantsColor: number,
  hairColor: number,
  skinColor: number
): HumanoidRig {
  return buildArticulatedHumanoid(mats, {
    shirtColor,
    accentColor: 0x38bdf8,
    pantsColor,
    hairColor,
    skinColor,
    accessory: 'none',
  });
}

/**
 * High-poly feathered palm tree with curved normal-mapped trunk (TubeGeometry), crownshaft, coconuts,
 * and 14 gracefully arching feathered alpha-cutout fronds!
 */
export function buildPalmTree(
  mats: MaterialBank,
  height = 12,
  lean = 1.6,
  seed = 1
): { group: THREE.Group; crown: THREE.Group } {
  const group = new THREE.Group();
  let s = Math.max(1, seed * 7919);
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const angle = rand() * Math.PI * 2;
  const dx = Math.cos(angle) * lean;
  const dz = Math.sin(angle) * lean;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(dx * 0.25, height * 0.28, dz * 0.25),
    new THREE.Vector3(dx * 0.62, height * 0.64, dz * 0.62),
    new THREE.Vector3(dx, height, dz),
  ]);

  const trunkGeo = new THREE.TubeGeometry(curve, 18, 0.28, 12, false);
  // Subtle natural organic trunk taper (wider root flare at base, narrower top)
  const posAttr = trunkGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const ringIdx = Math.floor(i / 13);
    const t = Math.min(1, ringIdx / 18);
    const center = curve.getPointAt(t);
    const scale = t < 0.14 ? 1.48 - t * 2.8 : 1.08 - t * 0.48;
    posAttr.setXYZ(
      i,
      center.x + (posAttr.getX(i) - center.x) * scale,
      center.y + (posAttr.getY(i) - center.y) * scale,
      center.z + (posAttr.getZ(i) - center.z) * scale
    );
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, mats.palmBark);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(dx, height - 0.1, dz);
  group.add(crown);

  // Smooth green crownshaft + coconuts cluster
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.72, 10), mats.palmFrond);
  crown.add(shaft);
  const cocoMat = new THREE.MeshStandardMaterial({ color: 0x5c4223, roughness: 0.85 });
  mats.disposables.push(cocoMat);
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * Math.PI * 2 + rand();
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), cocoMat);
    nut.position.set(Math.cos(a) * 0.26, -0.22, Math.sin(a) * 0.26);
    crown.add(nut);
  }

  // Curved arched feathered palm frond geometry (shared per palm call for low overhead)
  const frondLen = 3.9 + height * 0.18;
  const frondW = 1.48 + height * 0.04;
  const fGeo = new THREE.PlaneGeometry(frondW, frondLen, 4, 9);
  fGeo.translate(0, frondLen * 0.5, 0);
  const fp = fGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fp.count; i++) {
    const fx = fp.getX(i);
    const fy = fp.getY(i);
    const t = Math.max(0, Math.min(1, fy / frondLen));
    // Drooping graceful arch along length + V-fold along width
    const droop = -Math.pow(t, 1.85) * frondLen * 0.48;
    const vFold = -Math.abs(fx) * 0.28;
    fp.setZ(i, droop + vFold);
    fp.setY(i, Math.max(0, fy) * 0.94);
  }
  fGeo.computeVertexNormals();

  const frondCount = 13;
  for (let i = 0; i < frondCount; i++) {
    const layer = i < 5 ? 0 : 1; // inner upper layer & outer drooping skirt
    const yaw = (i / (layer === 0 ? 5 : 8)) * Math.PI * 2 + layer * 0.35 + (rand() - 0.5) * 0.2;
    const frond = new THREE.Mesh(fGeo, mats.palmFrond);
    frond.position.y = layer === 0 ? 0.28 : 0.08;
    frond.rotation.order = 'YXZ';
    frond.rotation.y = yaw;
    frond.rotation.x = layer === 0 ? 0.58 + rand() * 0.18 : 1.08 + rand() * 0.26;
    frond.castShadow = true;
    crown.add(frond);
  }

  return { group, crown };
}

/**
 * High-poly Glass Skyscraper across 6 sculpted Frutiger Aero architectural archetypes
 * with colonnade podiums, vertical structural fin ribs, mechanical crowns, solar pergolas & roof palms.
 */
export function buildGlassSkyscraper(
  mats: MaterialBank,
  opts: {
    w: number;
    d: number;
    h: number;
    facade: 'cerulean' | 'aqua' | 'pearl' | 'cobalt';
    archetype: 'spire' | 'curved' | 'stepped' | 'twin' | 'wave' | 'atrium';
    seed?: number;
  }
): THREE.Group {
  const g = new THREE.Group();
  const { w, d, h, facade, archetype } = opts;
  const fMat = mats.facades[facade];

  // Ground colonnade podium plinth with canopy & columns
  const podH = 4.6;
  const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 2.8, podH, d + 2.8), mats.pearlTrim);
  podium.position.y = podH * 0.5;
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(w + 5.2, 0.45, d + 5.2), mats.whiteGloss);
  canopy.position.y = podH + 0.15;
  canopy.castShadow = true;
  g.add(canopy);
  const canopyGlow = new THREE.Mesh(new THREE.BoxGeometry(w + 5.3, 0.14, d + 5.3), mats.accentCyan);
  canopyGlow.position.y = podH + 0.36;
  g.add(canopyGlow);

  // Entrance perimeter chrome colonnade pillars
  const pxMax = (w + 4.4) * 0.5;
  const pzMax = (d + 4.4) * 0.5;
  for (let s = -1; s <= 1; s += 2) {
    for (let k = -1; k <= 1; k++) {
      const colZ = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, podH, 10), mats.chrome);
      colZ.position.set(k * (w * 0.36), podH * 0.5, s * pzMax);
      const colX = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, podH, 10), mats.chrome);
      colX.position.set(s * pxMax, podH * 0.5, k * (d * 0.36));
      g.add(colZ, colX);
    }
  }

  const addVerticalFins = (tw: number, td: number, th: number, yBase: number) => {
    const finMat = mats.whiteGloss;
    const finThick = 0.34;
    for (const fx of [-tw * 0.49, 0, tw * 0.49]) {
      for (const fz of [-td * 0.51, td * 0.51]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(finThick, th, 0.85), finMat);
        fin.position.set(fx, yBase + th * 0.5, fz);
        fin.castShadow = true;
        g.add(fin);
      }
    }
  };

  if (archetype === 'spire') {
    const mainH = h * 0.72;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, mainH, d), fMat);
    body.position.y = podH + mainH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    addVerticalFins(w, d, mainH, podH);

    // Tapered sculptural collar + upper glass setback
    const collar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 1.3, d + 0.9), mats.whiteGloss);
    collar.position.y = podH + mainH;
    const topH = h * 0.24;
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.32, w * 0.5, topH, 12), fMat);
    upper.position.y = podH + mainH + topH * 0.5;
    upper.castShadow = true;
    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(w * 0.34, 0.35, 10, 24), mats.accentCyan);
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.y = podH + mainH + topH;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.48, h * 0.26, 12), mats.chrome);
    mast.position.y = podH + mainH + topH + h * 0.13;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), mats.accentCyan);
    beacon.position.y = podH + mainH + topH + h * 0.26;
    g.add(collar, upper, crownRing, mast, beacon);
  } else if (archetype === 'curved') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.48, w * 0.58, h, 24), fMat);
    body.scale.set(1.0, 1.0, d / w);
    body.position.y = podH + h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    for (let i = 1; i <= 5; i++) {
      const t = i / 5;
      const r = w * (0.58 - t * 0.1) + 0.25;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.32, 10, 28), i === 5 ? mats.accentCyan : mats.whiteGloss);
      ring.scale.set(1, d / w, 1);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = podH + h * t;
      g.add(ring);
    }
    // Swept glass rooftop halo sail
    const sail = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.46, w * 0.46, 5.5, 24, 1, true, 0, Math.PI * 1.15), mats.aquaGlass);
    sail.scale.set(1, 1, d / w);
    sail.position.y = podH + h + 2.75;
    g.add(sail);
  } else if (archetype === 'twin') {
    const tw = w * 0.44;
    for (const s of [-1, 1]) {
      const tMesh = new THREE.Mesh(new THREE.BoxGeometry(tw, h, d * 0.9), fMat);
      tMesh.position.set(s * w * 0.32, podH + h * 0.5, 0);
      tMesh.castShadow = true;
      tMesh.receiveShadow = true;
      g.add(tMesh);
      addVerticalFins(tw, d * 0.9, h, podH);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.8, 1.4, d * 0.95), mats.whiteGloss);
      cap.position.set(s * w * 0.32, podH + h + 0.6, 0);
      g.add(cap);
    }
    // Dual skybridges linking the twin towers
    for (const frac of [0.48, 0.78]) {
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 3.6, d * 0.45), mats.aquaGlass);
      bridge.position.y = podH + h * frac;
      const bTop = new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, 0.45, d * 0.5), mats.whiteGloss);
      bTop.position.y = podH + h * frac + 1.9;
      const bBot = new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, 0.45, d * 0.5), mats.whiteGloss);
      bBot.position.y = podH + h * frac - 1.9;
      g.add(bridge, bTop, bBot);
    }
  } else if (archetype === 'stepped') {
    let curY = podH;
    const tiers = [
      { f: 0.46, sx: 1.0, sz: 1.0 },
      { f: 0.34, sx: 0.78, sz: 0.8 },
      { f: 0.24, sx: 0.56, sz: 0.6 },
    ];
    for (let i = 0; i < tiers.length; i++) {
      const t = tiers[i];
      const th = h * t.f;
      const box = new THREE.Mesh(new THREE.BoxGeometry(w * t.sx, th, d * t.sz), fMat);
      box.position.y = curY + th * 0.5;
      box.castShadow = true;
      box.receiveShadow = true;
      g.add(box);
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(w * t.sx + 0.9, 0.95, d * t.sz + 0.9), mats.whiteGloss);
      cornice.position.y = curY + th;
      g.add(cornice);
      if (i < tiers.length - 1) {
        const glassRail = new THREE.Mesh(new THREE.BoxGeometry(w * t.sx + 0.7, 1.3, d * t.sz + 0.7), mats.clearGlass);
        glassRail.position.y = curY + th + 1.05;
        g.add(glassRail);
      }
      curY += th;
    }
    const penthouse = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.22, w * 0.28, 3.8, 12), mats.aquaGlass);
    penthouse.position.y = curY + 1.9;
    g.add(penthouse);
  } else if (archetype === 'wave') {
    const segs = 5;
    const sh = h / segs;
    for (let i = 0; i < segs; i++) {
      const shift = Math.sin(i * 0.9) * 1.4;
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.52, sh * 0.92, 20), fMat);
      slab.scale.set(1.0, 1.0, (d / w) * 0.9);
      slab.position.set(shift, podH + sh * (i + 0.5), 0);
      slab.castShadow = true;
      g.add(slab);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.53, w * 0.53, 0.55, 20), mats.whiteGloss);
      band.scale.set(1.0, 1.0, (d / w) * 0.92);
      band.position.set(shift, podH + sh * (i + 0.96), 0);
      g.add(band);
    }
  } else {
    // 'atrium' — wide open glassy commercial atrium with curved skylight roof & side ribs
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.82, d), fMat);
    body.position.y = podH + h * 0.41;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    addVerticalFins(w, d, h * 0.82, podH);
    const roofVault = new THREE.Mesh(
      new THREE.CylinderGeometry(d * 0.46, d * 0.46, w + 0.6, 20, 1, false, 0, Math.PI),
      mats.aquaGlass
    );
    roofVault.rotation.z = Math.PI / 2;
    roofVault.rotation.y = Math.PI / 2;
    roofVault.position.y = podH + h * 0.82;
    g.add(roofVault);
    for (const rx of [-w * 0.48, -w * 0.16, w * 0.16, w * 0.48]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(d * 0.47, 0.28, 8, 22, Math.PI), mats.whiteGloss);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(rx, podH + h * 0.82, 0);
      g.add(arch);
    }
  }

  return g;
}

export function buildCurvedGlassPavilion(mats: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const R = 10.5;
  const H = 6.2;

  // Stepped architectural travertine plinth
  const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 1.8, R + 2.4, 0.52, 42), mats.plazaTile);
  base.position.y = 0.26;
  base.receiveShadow = true;
  g.add(base);

  const floorRing = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.6, R + 0.6, 0.24, 42), mats.whiteGloss);
  floorRing.position.y = 0.55;
  g.add(floorRing);

  // Sweeping glass wall with vertical brushed-chrome mullions
  const glassWall = new THREE.Mesh(
    new THREE.CylinderGeometry(R - 0.15, R - 0.15, H, 36, 1, true, Math.PI * 0.28, Math.PI * 1.44),
    mats.clearGlass
  );
  glassWall.position.y = H * 0.5 + 0.6;
  g.add(glassWall);

  for (let i = 0; i <= 11; i++) {
    const a = Math.PI * 0.28 + (Math.PI * 1.44 * i) / 11;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, H + 0.25, 14), mats.chrome);
    col.position.set(Math.sin(a) * R, H * 0.5 + 0.6, Math.cos(a) * R);
    col.castShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.22, 0.28, 14), mats.whiteGloss);
    cap.position.set(col.position.x, H + 0.6, col.position.z);
    g.add(col, cap);
  }

  // Sweeping aerodynamic cantilevered roof halo + cyan glow cove
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(R + 2.8, R + 2.4, 0.72, 48), mats.whiteGloss);
  roof.position.y = H + 0.96;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  const soffit = new THREE.Mesh(new THREE.TorusGeometry(R + 0.8, 0.16, 10, 48), mats.accentCyan);
  soffit.rotation.x = Math.PI / 2;
  soffit.position.y = H + 0.6;
  g.add(soffit);

  const skylight = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.58, R * 0.66, 0.9, 32), mats.aquaGlass);
  skylight.position.y = H + 1.55;
  g.add(skylight);

  g.add(buildCurvedGlassRailing(mats, R + 2.3, 1.05, 0, Math.PI * 2, 20));
  return g;
}

export function buildFerrisWheel(mats: MaterialBank, radius = 26): { group: THREE.Group; rotor: THREE.Group; gondolas: THREE.Group[] } {
  const group = new THREE.Group();
  const basePad = new THREE.Mesh(new THREE.CylinderGeometry(18, 20, 1.2, 32), mats.plazaTile);
  basePad.position.y = 0.6;
  basePad.receiveShadow = true;
  group.add(basePad);

  const hubY = radius + 6.5;
  // Sculpted twin A-frame trusses on front and back
  for (const zOff of [-4.2, 4.2]) {
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, hubY + 4, 14), mats.whiteGloss);
      leg.position.set(side * 8.2, hubY * 0.48, zOff);
      leg.rotation.z = side * 0.25;
      leg.castShadow = true;
      group.add(leg);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.55, 0.55), mats.chrome);
    cross.position.set(0, hubY * 0.46, zOff);
    group.add(cross);
  }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 10.6, 20), mats.chrome);
  axle.rotation.x = Math.PI / 2;
  axle.position.y = hubY;
  group.add(axle);

  const rotor = new THREE.Group();
  rotor.position.y = hubY;
  group.add(rotor);

  for (const zOff of [-2.4, 2.4]) {
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.42, 12, 48), mats.whiteGloss);
    outerRim.position.z = zOff;
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.74, 0.24, 10, 40), mats.accentCyan);
    innerRim.position.z = zOff;
    rotor.add(outerRim, innerRim);
  }

  const gondolas: THREE.Group[] = [];
  const count = 14;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    for (const zOff of [-2.4, 2.4]) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, radius * 2, 8), mats.chrome);
      spoke.rotation.z = a;
      spoke.position.z = zOff;
      rotor.add(spoke);
    }
    const pod = new THREE.Group();
    pod.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.25, 2.05, 16), mats.aquaGlass);
    body.position.y = -1.6;
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.65, 0.65, 16), mats.whiteGloss);
    roof.position.y = -0.35;
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.1, 0.35, 16), mats.pearlTrim);
    floor.position.y = -2.65;
    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 8), mats.chrome);
    hanger.position.y = -0.4;
    pod.add(body, roof, floor, hanger);
    rotor.add(pod);
    gondolas.push(pod);
  }

  return { group, rotor, gondolas };
}

export function buildMonorailTrain(mats: MaterialBank): THREE.Group {
  const train = new THREE.Group();
  const buildCar = (noseDir: -1 | 0 | 1) => {
    const c = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(1.42, 7.6, 8, 18), mats.whiteGloss);
    body.rotation.z = Math.PI / 2;
    body.scale.set(0.88, 1.0, 0.92);
    body.castShadow = true;
    c.add(body);

    const skirt = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.65, 2.45), mats.pearlTrim);
    skirt.position.y = -0.82;
    c.add(skirt);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.22, 2.66), mats.accentCyan);
    strip.position.y = -0.25;
    c.add(strip);

    const winBand = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.72, 2.68), mats.tintedAutoGlass);
    winBand.position.y = 0.28;
    c.add(winBand);

    if (noseDir !== 0) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 1.5), mats.headlightMat);
      lamp.position.set(noseDir * 5.02, -0.1, 0);
      c.add(lamp);
    }
    return c;
  };

  const lead = buildCar(1);
  lead.position.x = 11.4;
  const mid = buildCar(0);
  const tail = buildCar(-1);
  tail.position.x = -11.4;
  for (const bx of [-5.7, 5.7]) {
    const bellow = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.6, 14), mats.darkTrim);
    bellow.rotation.z = Math.PI / 2;
    bellow.position.x = bx;
    train.add(bellow);
  }
  train.add(lead, mid, tail);
  return train;
}

export function buildYacht(mats: MaterialBank, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 6.2);
  hullShape.quadraticCurveTo(2.15, 3.8, 2.1, 0);
  hullShape.lineTo(1.9, -5.2);
  hullShape.lineTo(-1.9, -5.2);
  hullShape.lineTo(-2.1, 0);
  hullShape.quadraticCurveTo(-2.15, 3.8, 0, 6.2);

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.45,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.14,
    bevelSegments: 4,
  });
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, mats.whiteGloss);
  hull.position.y = 0.85;
  hull.castShadow = true;
  g.add(hull);

  // Teak plank top deck
  const deckGeo = new THREE.ShapeGeometry(hullShape);
  deckGeo.rotateX(Math.PI / 2);
  const deck = new THREE.Mesh(deckGeo, mats.woodDeck);
  deck.scale.set(0.92, 1, 0.94);
  deck.position.y = 1.08;
  g.add(deck);

  // Sculpted yacht cabin + flybridge + tinted wraparound windows
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.85, 1.45, 5.2), mats.whiteGloss);
  cabin.position.set(0, 1.8, -0.5);
  cabin.castShadow = true;
  const win = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.62, 3.8), mats.tintedAutoGlass);
  win.position.set(0, 1.92, -0.2);
  const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.68, 3.2), mats.whiteGloss);
  upperDeck.position.set(0, 2.86, -1.0);
  const radarArch = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.12, 8, 20, Math.PI), mats.whiteGloss);
  radarArch.position.set(0, 3.2, -1.2);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.36, 0.2, 7.6), mats.accentCyan);
  stripe.position.set(0, 0.55, -0.8);
  g.add(cabin, win, upperDeck, radarArch, stripe);

  g.scale.setScalar(scale);
  return g;
}

export function buildHarborLighthouse(mats: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.6, 2.2, 16), mats.rockCliff);
  base.position.y = 1.1;
  base.receiveShadow = true;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.8, 0.7, 20), mats.seawall);
  deck.position.y = 2.5;
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 3.4, 21.5, 24), mats.whiteGloss);
  tower.position.y = 13.5;
  tower.castShadow = true;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.75, 2.6, 24), mats.accentCyan);
  band.position.y = 15.8;
  const balcony = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.4, 0.9, 24), mats.pearlTrim);
  balcony.position.y = 24.4;
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 3.4, 20), mats.aquaGlass);
  glass.position.y = 26.5;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 14), mats.headlightMat);
  beacon.position.y = 26.5;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.5, 2.8, 20), mats.whiteGloss);
  cap.position.y = 29.6;
  g.add(base, deck, tower, band, balcony, glass, beacon, cap, buildCurvedGlassRailing(mats, 3.0, 1.0, 0, Math.PI * 2, 12));
  g.children[g.children.length - 1].position.y = 24.85;
  return g;
}

export function buildConservatoryDome(mats: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(19.2, 20.0, 2.2, 36), mats.seawall);
  base.position.y = 1.1;
  base.receiveShadow = true;
  g.add(base);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(18.5, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.aquaGlass);
  dome.position.y = 1.8;
  g.add(dome);

  // Crisp geodesic metal frame rings + meridian arches
  for (let i = 0; i < 6; i++) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(18.65, 0.28, 10, 40, Math.PI), mats.whiteGloss);
    arch.rotation.y = (i / 6) * Math.PI;
    arch.position.y = 1.8;
    g.add(arch);
  }
  for (const hFrac of [0.35, 0.68]) {
    const r = 18.65 * Math.cos(hFrac * Math.PI * 0.45);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.24, 10, 40), mats.chrome);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.8 + 18.65 * Math.sin(hFrac * Math.PI * 0.45);
    g.add(ring);
  }
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 0.35, 28), mats.accentCyan);
  pool.position.y = 0.25;
  g.add(pool);

  return g;
}

export function buildWaterSlide(mats: MaterialBank, colorHex: number, height = 16, flip = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });
  mats.disposables.push(mat);

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const x = Math.sin(t * Math.PI * 2.1) * 7.2 * flip;
    const z = t * 18.5;
    const y = Math.max(0.8, height * (1 - Math.pow(t, 0.92)));
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 52, 1.35, 16, false), mat);
  tube.castShadow = true;
  g.add(tube);

  for (const t of [0.1, 0.35, 0.6, 0.82]) {
    const p = curve.getPointAt(t);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, p.y, 12), mats.whiteGloss);
    col.position.set(p.x, p.y * 0.5, p.z);
    col.castShadow = true;
    g.add(col);
  }
  return g;
}

export function buildBeachUmbrella(mats: MaterialBank, stripeIdx: number): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.16, 14), mats.pearlTrim);
  base.position.y = 0.08;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 2.75, 10), mats.woodDeck);
  pole.position.y = 1.42;
  pole.rotation.z = 0.06;
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(2.1, 0.65, 12, 1, false),
    mats.awningStripes[stripeIdx % mats.awningStripes.length]
  );
  canopy.position.set(-0.08, 2.68, 0);
  canopy.rotation.z = 0.06;
  canopy.castShadow = true;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), mats.chrome);
  finial.position.set(-0.1, 3.04, 0);
  g.add(base, pole, canopy, finial);
  return g;
}

export function buildBeachCabana(mats: MaterialBank, stripeIdx = 0): THREE.Group {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.32, 4.4), mats.woodDeck);
  deck.position.y = 0.16;
  deck.receiveShadow = true;
  g.add(deck);

  for (const sx of [-2.4, 2.4]) {
    for (const sz of [-1.8, 1.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.15, 10), mats.whiteGloss);
      post.position.set(sx, 1.72, sz);
      post.castShadow = true;
      g.add(post);
    }
  }
  const awning = mats.awningStripes[stripeIdx % mats.awningStripes.length];
  const roof = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.22, 4.9), awning);
  roof.position.y = 3.35;
  roof.castShadow = true;
  const valance = new THREE.Mesh(new THREE.BoxGeometry(6.05, 0.28, 4.95), mats.whiteGloss);
  valance.position.y = 3.18;
  g.add(roof, valance);

  // Twin teak sun loungers with aqua cushions
  for (const lx of [-1.2, 1.2]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.24, 2.35), mats.woodDeck);
    frame.position.set(lx, 0.48, -0.2);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 2.18), mats.whiteGloss);
    cushion.position.set(lx, 0.64, -0.2);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.72), mats.whiteGloss);
    backrest.position.set(lx, 0.85, -1.0);
    backrest.rotation.x = 0.55;
    g.add(frame, cushion, backrest);
  }
  return g;
}

export function buildAeroKiosk(mats: MaterialBank, signTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 3.4), mats.plazaTile);
  base.position.y = 0.14;
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 2.1), mats.whiteGloss);
  counter.position.y = 0.82;
  counter.castShadow = true;
  const top = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 2.4), mats.aquaGlass);
  top.position.y = 1.44;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.28, 3.6), mats.whiteGloss);
  roof.position.y = 3.35;
  roof.castShadow = true;
  const glow = new THREE.Mesh(new THREE.BoxGeometry(5.82, 0.08, 3.62), mats.accentCyan);
  glow.position.y = 3.22;
  for (const px of [-2.3, 2.3]) {
    for (const pz of [-1.25, 1.25]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.9, 10), mats.chrome);
      p.position.set(px, 1.9, pz);
      g.add(p);
    }
  }
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.25, emissive: 0x0c4a6e, emissiveIntensity: 0.18 });
  mats.disposables.push(signMat);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.15), signMat);
  sign.position.set(0, 3.92, 1.75);
  const signBack = sign.clone();
  signBack.rotation.y = Math.PI;
  signBack.position.z = -1.75;
  g.add(base, counter, top, roof, glow, sign, signBack);
  return g;
}

export function buildBillboard(mats: MaterialBank, tex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 7.6, 14), mats.chrome);
  pole.position.y = 3.8;
  pole.castShadow = true;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(9.2, 5.1, 0.55), mats.whiteGloss);
  frame.position.y = 8.4;
  frame.castShadow = true;
  const displayMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.2,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.28,
  });
  mats.disposables.push(displayMat);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 4.65), displayMat);
  front.position.set(0, 8.4, 0.29);
  const back = front.clone();
  back.rotation.y = Math.PI;
  back.position.z = -0.29;
  g.add(pole, frame, front, back);
  return g;
}

export function buildAeroBench(mats: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.06, 0.14), mats.woodDeck);
    slat.position.set(0, 0.48, -0.22 + i * 0.15);
    slat.castShadow = true;
    g.add(slat);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.34, 0.08), mats.woodDeck);
  back.position.set(0, 0.78, -0.28);
  back.rotation.x = -0.18;
  g.add(back);
  for (const sx of [-0.95, 0.95]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.54), mats.chrome);
    leg.position.set(sx, 0.24, 0);
    g.add(leg);
  }
  return g;
}

export function buildAeroLamp(mats: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.38, 12), mats.pearlTrim);
  base.position.y = 0.19;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 5.4, 12), mats.chrome);
  pole.position.y = 2.9;
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, 0.12), mats.whiteGloss);
  arm.position.set(0.5, 5.58, 0);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mats.headlightMat);
  lens.scale.set(1.8, 0.48, 0.85);
  lens.position.set(0.95, 5.5, 0);
  g.add(base, pole, arm, lens);
  return g;
}

export function buildSkyPod(mats: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 2.2, 8, 16), mats.whiteGloss);
  body.rotation.z = Math.PI / 2;
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.86, 16, 12), mats.aquaGlass);
  canopy.scale.set(1.45, 0.72, 0.92);
  canopy.position.y = 0.45;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.09, 8, 18), mats.accentCyan);
  ring.rotation.y = Math.PI / 2;
  ring.position.x = -1.65;
  g.add(body, canopy, ring);
  return g;
}

export function buildCoastalBoulder(mats: MaterialBank, scale = 1.6, seed = 1): THREE.Mesh {
  const geo = new THREE.DodecahedronGeometry(1, 2);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n = 0.78 + 0.34 * Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 - seed * 0.5) + 0.14 * Math.sin(z * 4.3);
    p.setXYZ(i, x * n * scale * 1.25, y * n * scale * 0.68, z * n * scale);
  }
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, mats.rockCliff);
  rock.castShadow = true;
  rock.receiveShadow = true;
  return rock;
}

// --- New Interactive Activity Builders ---

export function buildChimeTile(mats: MaterialBank, noteColor: number): { group: THREE.Group; glowMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 2.3), mats.chrome);
  frame.position.y = 0.06;
  const glowMat = new THREE.MeshStandardMaterial({
    color: noteColor,
    emissive: noteColor,
    emissiveIntensity: 0.28,
    roughness: 0.16,
    metalness: 0.12,
  });
  mats.disposables.push(glowMat);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.15, 2.02), glowMat);
  pad.position.y = 0.08;
  group.add(frame, pad);
  return { group, glowMat };
}

export function buildAquaPearl(mats: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 20, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0xaef6ff,
      emissive: 0x1ac8ee,
      emissiveIntensity: 0.65,
      roughness: 0.06,
      metalness: 0.25,
      clearcoat: 1.0,
    })
  );
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.055, 10, 28), mats.whiteGloss);
  ring.rotation.x = Math.PI * 0.32;
  g.add(core, ring);
  mats.disposables.push(core.material as THREE.Material);
  return g;
}

export function buildVistaMarker(mats: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 10, 32), mats.accentCyan);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.14;
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.06, 24), mats.aquaGlass);
  inner.position.y = 0.08;
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mats.headlightMat);
  diamond.position.y = 2.0;
  g.add(ring, inner, diamond);
  return g;
}

export function buildHydroGeyser(mats: MaterialBank): { group: THREE.Group; ring: THREE.Mesh } {
  const group = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.2, 0.28, 24), mats.chrome);
  pad.position.y = 0.14;
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 0.34, 24), mats.accentCyan);
  nozzle.position.y = 0.2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.12, 10, 28), mats.aquaGlass);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.8;
  group.add(pad, nozzle, ring);
  return { group, ring };
}

/**
 * Raised paved street segment with interlocking paver sidewalks & beveled concrete curbs.
 * Supports style variety ('highway' asphalt expressway vs 'cobble' resort stone promenade) and strict Y separation.
 */
export function buildRoadSegment(
  mats: MaterialBank,
  length: number,
  roadWidth = 18,
  style: 'highway' | 'cobble' = 'highway',
  surfaceTopY = 0.3
): THREE.Group {
  const g = new THREE.Group();
  const baseMat = style === 'cobble' ? mats.cobbleRoad : mats.highway;
  const repeatY = Math.max(1, Math.round(length / 24));
  const roadMat = baseMat.clone();
  const roadTex = baseMat.map!.clone();
  roadTex.repeat.set(style === 'cobble' ? 2 : 1, repeatY);
  roadTex.needsUpdate = true;
  roadMat.map = roadTex;
  mats.disposables.push(roadMat, roadTex);

  const asphalt = new THREE.Mesh(new THREE.BoxGeometry(roadWidth, surfaceTopY, length), roadMat);
  asphalt.position.y = surfaceTopY * 0.5;
  asphalt.receiveShadow = true;
  g.add(asphalt);

  const swWidth = 4.6;
  const swMat = mats.sidewalk.clone();
  const swTex = mats.sidewalk.map!.clone();
  swTex.repeat.set(2, Math.max(1, Math.round(length / 10)));
  swTex.needsUpdate = true;
  swMat.map = swTex;
  mats.disposables.push(swMat, swTex);

  const swTop = surfaceTopY + 0.16;
  for (const s of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(swWidth, swTop, length), swMat);
    sw.position.set(s * (roadWidth * 0.5 + swWidth * 0.5), swTop * 0.5, 0);
    sw.receiveShadow = true;
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, swTop + 0.02, length), mats.pearlTrim);
    curb.position.set(s * (roadWidth * 0.5 + 0.21), (swTop + 0.02) * 0.5, 0);
    g.add(sw, curb);
  }
  return g;
}

export function buildCrosswalk(mats: MaterialBank, width = 16.5, surfaceY = 0.36): THREE.Group {
  const g = new THREE.Group();
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf1f6fa, roughness: 0.72 });
  mats.disposables.push(stripeMat);
  const count = 8;
  const spacing = width / count;
  for (let i = 0; i < count; i++) {
    const x = -width * 0.5 + spacing * (i + 0.5);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(spacing * 0.54, 0.03, 3.6), stripeMat);
    bar.position.set(x, surfaceY, 0);
    g.add(bar);
  }
  return g;
}

/**
 * Broad-leaf coastal shade tree with branched bark trunk & layered alpha-cutout leafy crown cards.
 */
export function buildShadeTree(mats: MaterialBank, height = 10.5, seed = 1): THREE.Group {
  const g = new THREE.Group();
  let s = Math.max(1, seed * 4999);
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, height * 0.58, 10), mats.palmBark);
  trunk.position.y = height * 0.29;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const cardGeo = new THREE.PlaneGeometry(4.8, 4.8);
  for (let i = 0; i < 9; i++) {
    const card = new THREE.Mesh(cardGeo, mats.leafCluster);
    const a = (i / 9) * Math.PI * 2;
    const rad = i < 3 ? 0.5 : 1.7 + rand() * 1.1;
    card.position.set(
      Math.cos(a) * rad,
      height * 0.62 + (i < 3 ? 1.5 : (rand() - 0.3) * 1.8),
      Math.sin(a) * rad
    );
    card.rotation.set((rand() - 0.5) * 0.9, rand() * Math.PI, (rand() - 0.5) * 0.7);
    card.scale.setScalar(0.8 + rand() * 0.55);
    card.castShadow = true;
    g.add(card);
  }
  return g;
}

/**
 * Sleek glass & chrome coastal bus/shuttle stop shelter with bench & aqua roof light.
 */
export function buildTransitShelter(mats: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 2.8), mats.plazaTile);
  base.position.y = 0.08;
  const back = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.65, 0.12), mats.clearGlass);
  back.position.set(0, 1.4, -1.05);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 3.2), mats.whiteGloss);
  roof.position.set(0, 2.85, 0.1);
  roof.castShadow = true;
  const glow = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 0.24), mats.accentCyan);
  glow.position.set(0, 2.8, 1.65);
  for (const px of [-2.9, 0, 2.9]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.8, 10), mats.chrome);
    col.position.set(px, 1.45, -1.05);
    g.add(col);
  }
  const bench = buildAeroBench(mats);
  bench.position.set(0, 0.16, -0.35);
  g.add(base, back, roof, glow, bench);
  return g;
}

/**
 * Sleek modern coastal glass residential condo tower with wraparound white concrete balconies.
 */
export function buildGlassCondo(
  mats: MaterialBank,
  w: number,
  d: number,
  h: number,
  facade: 'cerulean' | 'aqua' | 'pearl' | 'cobalt'
): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.facades[facade]);
  core.position.y = h * 0.5;
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  const floors = Math.max(4, Math.floor(h / 4.2));
  for (let i = 1; i <= floors; i++) {
    const y = i * (h / floors);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 2.2, 0.34, d + 2.2), mats.whiteGloss);
    slab.position.y = y;
    g.add(slab);
    if (i < floors) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w + 2.1, 0.85, d + 2.1), mats.clearGlass);
      rail.position.y = y + 0.56;
      g.add(rail);
    }
  }
  const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 2.6, 0.85, d + 2.6), mats.accentCyan);
  cap.position.y = h + 0.4;
  g.add(cap);
  return g;
}

/**
 * Sleek tall white coastal/offshore Wind Turbine with slowly spinning 3-blade rotor.
 */
export function buildWindTurbine(mats: MaterialBank, height = 68): { group: THREE.Group; rotor: THREE.Group } {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.8, 3.2, 16), mats.seawall);
  base.position.y = 1.6;
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 2.3, height, 18), mats.whiteGloss);
  tower.position.y = height * 0.5 + 2.0;
  tower.castShadow = true;
  const nacelle = new THREE.Mesh(new THREE.CapsuleGeometry(1.5, 4.4, 8, 14), mats.whiteGloss);
  nacelle.rotation.x = Math.PI / 2;
  nacelle.position.set(0, height + 2.0, -0.5);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), mats.accentCyan);
  beacon.position.set(0, height + 3.8, -1.5);
  group.add(base, tower, nacelle, beacon);

  const rotor = new THREE.Group();
  rotor.position.set(0, height + 2.0, 2.9);
  const hub = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 14), mats.accentCyan);
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 3) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.45, 28, 0.36), mats.whiteGloss);
    blade.position.y = 14.5;
    blade.rotation.y = 0.22;
    blade.castShadow = true;
    arm.add(blade);
    rotor.add(arm);
  }
  group.add(rotor);
  return { group, rotor };
}

/**
 * Elevated pastel-white & aqua coastal beach Lifeguard Lookout Tower with ramp & orange rescue buoy.
 */
export function buildLifeguardTower(mats: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  for (const sx of [-1.45, 1.45]) {
    for (const sz of [-1.45, 1.45]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 8), mats.woodDeck);
      leg.position.set(sx, 1.8, sz);
      leg.castShadow = true;
      g.add(leg);
    }
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.26, 4.4), mats.woodDeck);
  deck.position.set(0, 3.55, 0);
  const shack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 2.6), mats.whiteGloss);
  shack.position.set(0, 4.75, -0.35);
  shack.castShadow = true;
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.72, 2.0), mats.aquaGlass);
  winBand.position.set(0, 5.1, -0.3);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 3.6), mats.accentCyan);
  roof.position.set(0, 6.0, -0.2);
  roof.rotation.x = 0.14;
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 5.6), mats.woodDeck);
  ramp.position.set(0, 1.8, 4.0);
  ramp.rotation.x = 0.58;
  const buoyMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
  mats.disposables.push(buoyMat);
  const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 8, 16), buoyMat);
  buoy.position.set(1.38, 4.5, 0.8);
  buoy.rotation.y = Math.PI / 2;
  g.add(deck, shack, winBand, roof, ramp, buoy);
  return g;
}

/**
 * Sandy beach volleyball court with corner poles, net, boundary tape & floating volleyball.
 */
export function buildVolleyballCourt(mats: MaterialBank): THREE.Group {
  const g = new THREE.Group();
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const netMat = new THREE.MeshStandardMaterial({
    color: 0xe6f4fb,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  mats.disposables.push(tapeMat, netMat);
  for (const sx of [-4.5, 4.5]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 16), tapeMat);
    line.position.set(sx, 0.06, 0);
    g.add(line);
  }
  for (const sz of [-8, 8]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(9.14, 0.04, 0.14), tapeMat);
    line.position.set(0, 0.06, sz);
    g.add(line);
  }
  for (const px of [-5.2, 5.2]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.8, 10), mats.chrome);
    pole.position.set(px, 1.4, 0);
    g.add(pole);
  }
  const net = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 1.0), netMat);
  net.position.set(0, 2.05, 0);
  const topTape = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.08, 0.06), mats.accentCyan);
  topTape.position.set(0, 2.55, 0);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), mats.whiteGloss);
  ball.position.set(1.2, 3.2, -0.8);
  g.add(net, topTape, ball);
  return g;
}

/**
 * Glowing coastal boardwalk portal arch with curved glass skylight crown.
 */
export function buildBoardwalkArch(mats: MaterialBank, span = 18): THREE.Group {
  const g = new THREE.Group();
  const arch = new THREE.Mesh(new THREE.TorusGeometry(span * 0.5, 0.45, 10, 32, Math.PI), mats.whiteGloss);
  const glow = new THREE.Mesh(new THREE.TorusGeometry(span * 0.5 - 0.35, 0.14, 8, 32, Math.PI), mats.accentCyan);
  g.add(arch, glow);
  return g;
}


