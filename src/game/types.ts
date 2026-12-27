export type ZoneId =
  | 'boardwalk'
  | 'boulevard'
  | 'downtown'
  | 'marina'
  | 'park'
  | 'hydro'
  | 'crest'
  | 'beach';

export type SkyMoodId = 'noon' | 'crystal' | 'golden';

export interface ZoneDefinition {
  id: ZoneId;
  name: string;
  shortName: string;
  subtitle: string;
  spawnPos: [number, number, number];
  spawnYaw: number;
}

export interface DialogueChoice {
  label: string;
  nextId: string;
}

export interface DialogueNode {
  id: string;
  text: string;
  choices?: DialogueChoice[];
}

export interface NpcDefinition {
  id: string;
  name: string;
  role: string;
  zone: ZoneId;
  position: [number, number, number];
  yaw: number;
  shirtColor: number;
  accentColor: number;
  pantsColor: number;
  hairColor: number;
  skinColor: number;
  hasVisor?: boolean;
  hasHat?: boolean;
  hasHeadphones?: boolean;
  accessory?: 'tablet' | 'camera' | 'clipboard' | 'cup' | 'easel' | 'none';
  greetingNodeId: string;
  nodes: Record<string, DialogueNode>;
}

export interface SkyMoodConfig {
  id: SkyMoodId;
  label: string;
  zenith: string;
  midSky: string;
  horizon: string;
  sunColor: string;
  sunDir: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunIntensity: number;
  fogColor: string;
  fogDensity: number;
  bloomStrength: number;
  bloomThreshold: number;
  exposure: number;
  cloudTint: string;
}

export interface ActiveDialogueState {
  npcId: string;
  npcName: string;
  npcRole: string;
  accentHex: string;
  text: string;
  choices: DialogueChoice[];
}

export interface HudSnapshot {
  started: boolean;
  pointerLocked: boolean;
  currentZone: ZoneId;
  zoneName: string;
  zoneSubtitle: string;
  zoneBannerVisible: boolean;
  nearbyNpc: { id: string; name: string; role: string } | null;
  nearbyInteractLabel: string | null;
  activeDialogue: ActiveDialogueState | null;
  metNpcIds: string[];
  totalNpcs: number;
  vistasCaptured: number;
  totalVistas: number;
  pearlsCollected: number;
  totalPearls: number;
  bubblesEnabled: boolean;
  skyMood: SkyMoodId;
  muted: boolean;
  hudHidden: boolean;
  isSoftwareGl: boolean;
  flying: boolean;
  vistaToast: string | null;
}

export const ZONES: ZoneDefinition[] = [
  {
    id: 'boardwalk',
    name: 'Aqua Boardwalk',
    shortName: 'Boardwalk',
    subtitle: 'Curved glass pavilion, chime deck & bayfront pier',
    spawnPos: [-4, 1.2, 128],
    spawnYaw: 0.04,
  },
  {
    id: 'boulevard',
    name: 'Palm Boulevard',
    shortName: 'Boulevard',
    subtitle: 'Canal avenue, aero coupes, cafes & glossy billboards',
    spawnPos: [-16, 1.2, 26],
    spawnYaw: 0.05,
  },
  {
    id: 'downtown',
    name: 'Spire District',
    shortName: 'Downtown',
    subtitle: 'Glass skyscraper core, monorail loop & holo-fish arch',
    spawnPos: [0, 1.2, -98],
    spawnYaw: 0.0,
  },
  {
    id: 'marina',
    name: 'Coral Marina',
    shortName: 'Marina',
    subtitle: 'Yacht harbor, cruising boats & waterfront Ferris wheel',
    spawnPos: [122, 1.2, 72],
    spawnYaw: -0.95,
  },
  {
    id: 'park',
    name: 'Solstice Palm Park',
    shortName: 'Palm Park',
    subtitle: 'Botanical glass dome, amphitheater & chime steps',
    spawnPos: [-136, 1.2, -26],
    spawnYaw: 1.5,
  },
  {
    id: 'hydro',
    name: 'Prism Hydro Oasis',
    shortName: 'Hydro Oasis',
    subtitle: 'Twin glass water slides, geysers & turquoise lagoon',
    spawnPos: [126, 1.2, -112],
    spawnYaw: -1.3,
  },
  {
    id: 'crest',
    name: 'North Crest Bluff',
    shortName: 'North Crest',
    subtitle: 'Panoramic island overlook, sun-ring & reflecting pool',
    spawnPos: [0, 12.2, -288],
    spawnYaw: Math.PI,
  },
  {
    id: 'beach',
    name: 'Coral Shore Beach',
    shortName: 'Beach',
    subtitle: '360° golden sand coastline & crystal aqua surf',
    spawnPos: [-980, 1.2, 1020],
    spawnYaw: -2.4,
  },
];

export const SKY_MOODS: Record<SkyMoodId, SkyMoodConfig> = {
  noon: {
    id: 'noon',
    label: 'Noon Vista',
    zenith: '#002e94',
    midSky: '#0872d8',
    horizon: '#88d2f2',
    sunColor: '#fff4da',
    sunDir: [0.46, 0.48, -0.74],
    hemiSky: '#6ebef2',
    hemiGround: '#3d854a',
    hemiIntensity: 0.72,
    sunIntensity: 1.65,
    fogColor: '#8cd0ed',
    fogDensity: 0.00016,
    bloomStrength: 0.16,
    bloomThreshold: 0.98,
    exposure: 0.88,
    cloudTint: '#eef7ff',
  },
  crystal: {
    id: 'crystal',
    label: 'Crystal Dawn',
    zenith: '#0640ad',
    midSky: '#1b94de',
    horizon: '#a4e3f5',
    sunColor: '#e6f5ff',
    sunDir: [-0.56, 0.38, -0.73],
    hemiSky: '#78caf0',
    hemiGround: '#31806f',
    hemiIntensity: 0.76,
    sunIntensity: 1.48,
    fogColor: '#9cd8eb',
    fogDensity: 0.00019,
    bloomStrength: 0.2,
    bloomThreshold: 0.95,
    exposure: 0.9,
    cloudTint: '#e6f3ff',
  },
  golden: {
    id: 'golden',
    label: 'Golden Aero',
    zenith: '#0b3994',
    midSky: '#2c80c9',
    horizon: '#f2c896',
    sunColor: '#ffd494',
    sunDir: [0.7, 0.24, -0.67],
    hemiSky: '#70b0e0',
    hemiGround: '#54843d',
    hemiIntensity: 0.66,
    sunIntensity: 1.88,
    fogColor: '#c4d2cf',
    fogDensity: 0.0002,
    bloomStrength: 0.24,
    bloomThreshold: 0.94,
    exposure: 0.86,
    cloudTint: '#ffebd0',
  },
};
