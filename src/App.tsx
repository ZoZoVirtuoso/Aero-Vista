import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Plane,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AeroGameEngine } from './game/engine';
import { HudSnapshot, SKY_MOODS, SkyMoodId, ZONES } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  started: false,
  pointerLocked: false,
  currentZone: 'boardwalk',
  zoneName: 'Aqua Boardwalk',
  zoneSubtitle: 'Curved glass pavilion, chime deck & bayfront pier',
  zoneBannerVisible: false,
  nearbyNpc: null,
  nearbyInteractLabel: null,
  activeDialogue: null,
  metNpcIds: [],
  totalNpcs: 16,
  vistasCaptured: 0,
  totalVistas: 12,
  pearlsCollected: 0,
  totalPearls: 24,
  bubblesEnabled: true,
  skyMood: 'noon',
  muted: false,
  hudHidden: false,
  isSoftwareGl: false,
  flying: false,
  vistaToast: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AeroGameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [dockOpen, setDockOpen] = useState(true);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const engine = new AeroGameEngine(mount, (snap) => setHud(snap));
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const showControlsOverlay = hud.started && !hud.hudHidden;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0c7ae8]">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Title Screen — Full-bleed live animated 3D city right behind it */}
      {!hud.started && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-end pb-14 px-6">
          <div className="pointer-events-auto aero-fade-in flex flex-col items-center text-center max-w-xl">
            <h1
              className="font-display text-5xl sm:text-6xl font-bold tracking-tight text-white mb-2"
              style={{ textShadow: '0 4px 28px rgba(0, 56, 148, 0.55)' }}
            >
              Aero Vista
            </h1>
            <p
              className="text-base sm:text-lg font-medium text-sky-50 mb-7 max-w-md"
              style={{ textShadow: '0 2px 14px rgba(0, 48, 128, 0.65)' }}
            >
              A sunlit coastal city of glass towers, palm boulevards, and crystal aqua bays.
            </p>
            <button
              onClick={() => engineRef.current?.startExploration()}
              className="aero-btn-primary rounded-full px-10 py-3.5 text-base font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              Enter City
            </button>
            <div
              className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-white/95"
              style={{ textShadow: '0 1px 10px rgba(0, 42, 118, 0.72)' }}
            >
              <span>WASD Move</span>
              <span aria-hidden="true">·</span>
              <span>Mouse Look</span>
              <span aria-hidden="true">·</span>
              <span>Shift Glide</span>
              <span aria-hidden="true">·</span>
              <span>Space Jump</span>
              <span aria-hidden="true">·</span>
              <span>F Fly</span>
              <span aria-hidden="true">·</span>
              <span>E Talk</span>
            </div>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Zone Name & Unboxed Progress */}
      {showControlsOverlay && (
        <div className="pointer-events-none absolute top-5 left-6 z-10 flex flex-col gap-0.5">
          <div
            className="font-display text-lg font-semibold text-white tracking-tight"
            style={{ textShadow: '0 2px 12px rgba(0, 48, 122, 0.58)' }}
          >
            {hud.zoneName}
          </div>
          <div
            className="flex items-center gap-2 text-xs font-medium text-sky-50 tabular-nums"
            style={{ textShadow: '0 1px 8px rgba(0, 48, 122, 0.6)' }}
          >
            <span>
              {hud.metNpcIds.length}/{hud.totalNpcs} residents
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {hud.vistasCaptured}/{hud.totalVistas} vistas
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {hud.pearlsCollected}/{hud.totalPearls} pearls
            </span>
          </div>
        </div>
      )}

      {/* Top-Center Zone Arrival or Vista/Pearl Toast */}
      {showControlsOverlay && (hud.vistaToast || hud.zoneBannerVisible) && !hud.activeDialogue && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-10 aero-fade-in">
          <div className="aero-glass-dark rounded-2xl px-6 py-2.5 text-center">
            {hud.vistaToast ? (
              <div className="font-display text-sm font-semibold text-white whitespace-nowrap">
                {hud.vistaToast}
              </div>
            ) : (
              <>
                <div className="font-display text-lg font-semibold text-white whitespace-nowrap">
                  {hud.zoneName}
                </div>
                <div className="text-xs text-sky-100 whitespace-nowrap">{hud.zoneSubtitle}</div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Crisp Center FPS Reticle */}
      {showControlsOverlay && !hud.activeDialogue && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <div
            className={`rounded-full transition-all duration-150 ${
              hud.nearbyNpc || hud.nearbyInteractLabel
                ? 'w-3.5 h-3.5 border-2 border-white bg-sky-300/60 shadow-[0_0_12px_rgba(125,211,252,0.95)]'
                : 'w-1.5 h-1.5 bg-white/85 shadow-[0_1px_4px_rgba(0,48,122,0.65)]'
            }`}
          />
        </div>
      )}

      {/* Context Interaction Prompt (NPC Talk or Bubble Launch Ring) */}
      {showControlsOverlay && !hud.activeDialogue && (hud.nearbyNpc || hud.nearbyInteractLabel) && (
        <div className="pointer-events-auto absolute bottom-28 left-1/2 -translate-x-1/2 z-20 aero-fade-in">
          {hud.nearbyNpc ? (
            <button
              onClick={() => engineRef.current?.openNearbyDialogue()}
              className="aero-glass rounded-full px-5 py-2.5 flex items-center gap-2.5 text-sm font-semibold text-[#064e8a] cursor-pointer hover:brightness-105 transition"
            >
              <MessageCircle className="w-4 h-4 text-[#0284c7]" />
              <span className="whitespace-nowrap">
                Talk to {hud.nearbyNpc.name}
              </span>
              <span className="text-xs font-medium text-[#0c7eb8]">· E</span>
            </button>
          ) : (
            <button
              onClick={() => engineRef.current?.captureNearbyVista()}
              className="aero-glass rounded-full px-5 py-2.5 flex items-center gap-2 text-sm font-semibold text-[#064e8a] cursor-pointer hover:brightness-105 transition"
            >
              <Sparkles className="w-4 h-4 text-[#0284c7]" />
              <span className="whitespace-nowrap">{hud.nearbyInteractLabel}</span>
              <span className="text-xs font-medium text-[#0c7eb8]">· E</span>
            </button>
          )}
        </div>
      )}

      {/* Interactive NPC Dialogue Card */}
      {hud.started && hud.activeDialogue && (
        <div className="pointer-events-auto absolute bottom-24 left-1/2 -translate-x-1/2 z-30 w-[min(620px,92vw)] aero-fade-in">
          <div className="aero-glass rounded-2xl p-5 text-[#083d6e]">
            <div className="flex items-start justify-between gap-4 mb-2.5">
              <div>
                <h2 className="font-display text-lg font-bold text-[#053b6e] leading-tight">
                  {hud.activeDialogue.npcName}
                </h2>
                <p className="text-xs font-medium text-[#0c72b0]">{hud.activeDialogue.npcRole}</p>
              </div>
              <button
                onClick={() => engineRef.current?.closeDialogue()}
                className="p-1.5 rounded-lg text-[#0c69a8] hover:bg-sky-100/80 transition cursor-pointer"
                aria-label="Close conversation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[15px] leading-relaxed text-[#0b3963] mb-4">
              {hud.activeDialogue.text}
            </p>
            <div className="flex flex-wrap gap-2">
              {hud.activeDialogue.choices.length > 0 ? (
                hud.activeDialogue.choices.map((c) => (
                  <button
                    key={c.nextId + c.label}
                    onClick={() => engineRef.current?.selectDialogueChoice(c.nextId)}
                    className="rounded-xl px-3.5 py-2 text-xs font-semibold text-[#064e8a] bg-white/85 border border-sky-200 hover:bg-sky-500 hover:text-white hover:border-sky-500 transition cursor-pointer"
                  >
                    {c.label}
                  </button>
                ))
              ) : (
                <button
                  onClick={() => engineRef.current?.closeDialogue()}
                  className="aero-btn-primary rounded-xl px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Continue exploring
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subtle Pointer-Lock Hint when user pressed Esc to free cursor */}
      {showControlsOverlay && !hud.pointerLocked && !hud.activeDialogue && (
        <div className="pointer-events-none absolute top-5 right-6 z-10">
          <button
            onClick={() => engineRef.current?.requestPointerLock()}
            className="pointer-events-auto text-xs font-medium text-white/95 hover:text-white cursor-pointer"
            style={{ textShadow: '0 1px 10px rgba(0, 48, 122, 0.7)' }}
          >
            Click sky to look around · Drag also works
          </button>
        </div>
      )}

      {/* Unified Collapsible Bottom Aero Control Dock (Zero Mid-Viewport Occlusion) */}
      {hud.started && !hud.hudHidden && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96vw]">
          <button
            onClick={() => setDockOpen((v) => !v)}
            className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-t-xl px-3.5 py-1 text-[11px] font-semibold text-[#064e8a] aero-glass cursor-pointer hover:brightness-105 transition whitespace-nowrap"
          >
            {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>{dockOpen ? 'Hide Controls' : 'Show Controls'}</span>
          </button>

          {dockOpen && (
            <div className="pointer-events-auto aero-glass rounded-2xl px-3 py-2 flex items-center gap-2 overflow-x-auto max-w-[94vw]">
              {/* Zone Teleport Segmented Buttons */}
              <div className="flex items-center gap-1 pr-2 border-r border-sky-300/60 shrink-0">
                {ZONES.map((z) => {
                  const active = hud.currentZone === z.id;
                  return (
                    <button
                      key={z.id}
                      onClick={() => engineRef.current?.teleportToZone(z.id)}
                      className={`aero-btn-tab rounded-xl px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'aero-btn-tab-active'
                          : 'text-[#0a528a] hover:bg-white/70'
                      }`}
                    >
                      {z.shortName}
                    </button>
                  );
                })}
              </div>

              {/* Sky Mood Selector */}
              <div className="flex items-center gap-1 pr-2 border-r border-sky-300/60 shrink-0">
                <Sun className="w-3.5 h-3.5 text-[#0a74bd] mr-0.5 shrink-0" />
                {(['noon', 'crystal', 'golden'] as SkyMoodId[]).map((id) => {
                  const mood = SKY_MOODS[id];
                  const active = hud.skyMood === id;
                  return (
                    <button
                      key={id}
                      onClick={() => engineRef.current?.setSkyMood(id)}
                      className={`aero-btn-tab rounded-xl px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'aero-btn-tab-active'
                          : 'text-[#0a528a] hover:bg-white/70'
                      }`}
                    >
                      {mood.label.split(' ')[0]}
                    </button>
                  );
                })}
              </div>

              {/* Utility Actions */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => engineRef.current?.toggleFly()}
                  className={`aero-btn-tab rounded-xl px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                    hud.flying
                      ? 'aero-btn-tab-active'
                      : 'text-[#0a528a] hover:bg-white/70'
                  }`}
                  title="Toggle flight mode (F) — Space/Q up, C down, Shift turbo"
                >
                  <Plane className="w-3.5 h-3.5 shrink-0" />
                  <span>{hud.flying ? 'Flying' : 'Fly'}</span>
                </button>
                <button
                  onClick={() => engineRef.current?.toggleBubbles()}
                  className={`aero-btn-tab rounded-xl px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                    hud.bubblesEnabled
                      ? 'aero-btn-tab-active'
                      : 'text-[#0a528a] hover:bg-white/70'
                  }`}
                  title="Toggle drifting bubbles on or off (B)"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{hud.bubblesEnabled ? 'Bubbles On' : 'Bubbles Off'}</span>
                </button>
                <button
                  onClick={() => engineRef.current?.toggleMute()}
                  className="rounded-xl p-1.5 text-[#0a528a] hover:bg-white/70 cursor-pointer shrink-0"
                  aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
                  title={hud.muted ? 'Unmute (M)' : 'Mute (M)'}
                >
                  {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quiet Zen / Photo Mode Recovery Hint */}
      {hud.started && hud.hudHidden && (
        <button
          onClick={() => engineRef.current?.toggleHudHidden()}
          className="fixed bottom-4 right-5 z-20 aero-glass rounded-full px-4 py-1.5 text-xs font-semibold text-[#064e8a] cursor-pointer"
        >
          Show HUD (H)
        </button>
      )}
    </div>
  );
}
