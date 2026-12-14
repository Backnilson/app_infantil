import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ItemMedia } from '../components/ItemMedia';
import {
  db,
  DEFAULT_APP_SETTINGS,
  type Pack,
  type PackItem,
} from '../db/database';
import { audioManager } from '../services/audioManager';

export interface RewardScreenProps {
  pack: Pack;
  mode: 'find' | 'shadow';
  onReplay: () => void;
  onHome: () => void;
}

interface BubbleSpec {
  id: number;
  left: number; // %
  top: number; // %
  size: number; // px
  color: string;
  delay: number; // s
}

const BUBBLE_COLORS = [
  'bg-sun-yellow/80',
  'bg-bright-blue/70',
  'bg-joy-green/70',
  'bg-coral-orange/70',
  'bg-party-purple/70',
  'bg-surface/70',
];

const CONFETTI_COLORS = [
  'bg-sun-yellow',
  'bg-coral-orange',
  'bg-joy-green',
  'bg-bright-blue',
  'bg-surface',
  'bg-party-purple-shadow',
];

// Bubble positions in % of the screen, kept inside the upper/middle zone so they never cover the footer button.
const BUBBLE_POSITIONS: Array<{ left: number; top: number; size: number }> = [
  { left: 6, top: 18, size: 46 },
  { left: 86, top: 16, size: 52 },
  { left: 14, top: 40, size: 56 },
  { left: 80, top: 42, size: 48 },
  { left: 4, top: 62, size: 44 },
  { left: 90, top: 64, size: 50 },
  { left: 30, top: 14, size: 40 },
  { left: 62, top: 12, size: 42 },
  { left: 22, top: 66, size: 46 },
  { left: 70, top: 68, size: 44 },
];

const BUBBLE_RESPAWN_MS = 2500;
const BUBBLE_BURST_MS = 260;

function shuffle<T>(source: readonly T[]): T[] {
  const result = [...source];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ps-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function RewardScreen({ pack, onReplay, onHome }: RewardScreenProps) {
  const [dancers, setDancers] = useState<PackItem[]>([]);
  const [poppedIds, setPoppedIds] = useState<Set<number>>(new Set());
  const [hiddenIds, setHiddenIds] = useState<Set<number>>(new Set());

  const sessionLoggedRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const isMountedRef = useRef(true);

  const bubbles = useMemo<BubbleSpec[]>(
    () =>
      BUBBLE_POSITIONS.map((p, i) => ({
        id: i,
        left: p.left,
        top: p.top,
        size: p.size,
        color: BUBBLE_COLORS[i % BUBBLE_COLORS.length],
        delay: (i % 5) * 0.4,
      })),
    [],
  );

  const confetti = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        id: i,
        left: Math.round(Math.random() * 100),
        top: Math.round(Math.random() * 90),
        size: 6 + Math.round(Math.random() * 8),
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotate: Math.round(Math.random() * 360),
        round: i % 3 === 0,
        delay: (i % 6) * 0.3,
      })),
    [],
  );

  // Load dancers + start party (log partySession only once even under React StrictMode)
  useEffect(() => {
    isMountedRef.current = true;
    let cancelled = false;

    async function startParty() {
      if (!sessionLoggedRef.current) {
        sessionLoggedRef.current = true;
        try {
          await db.partySessions.put({
            id: createId(),
            packId: pack.id,
            timestamp: Date.now(),
          });
        } catch {
          // stats are best-effort
        }
      }

      try {
        const [items, settings, tracks] = await Promise.all([
          db.items.where('packId').equals(pack.id).toArray(),
          db.settings.get('app_settings'),
          db.partyTracks.toArray(),
        ]);
        if (cancelled) return;

        setDancers(shuffle(items).slice(0, 3));

        const duration = Math.min(
          60,
          Math.max(
            15,
            settings?.partyDurationSec ?? DEFAULT_APP_SETTINGS.partyDurationSec,
          ),
        );

        if (tracks.length > 0) {
          const track = tracks[Math.floor(Math.random() * tracks.length)];
          void audioManager.playPartyTrack(track, duration);
        } else {
          void audioManager.playFallbackPartyMusic(duration);
        }
      } catch {
        // Party still works silently if the DB fails
      }
    }

    void startParty();

    return () => {
      cancelled = true;
      isMountedRef.current = false;
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      audioManager.stopAll();
    };
  }, [pack.id]);

  const handlePopBubble = useCallback((id: number) => {
    setPoppedIds((prev) => {
      if (prev.has(id)) return prev;
      audioManager.playSfx('pop');
      const next = new Set(prev);
      next.add(id);
      return next;
    });

    const hideTimer = window.setTimeout(() => {
      if (!isMountedRef.current) return;
      setHiddenIds((prev) => new Set(prev).add(id));
    }, BUBBLE_BURST_MS);

    const respawnTimer = window.setTimeout(() => {
      if (!isMountedRef.current) return;
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      setPoppedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, BUBBLE_RESPAWN_MS);

    timersRef.current.push(hideTimer, respawnTimer);
  }, []);

  const handleReplay = useCallback(() => {
    audioManager.stopAll();
    onReplay();
  }, [onReplay]);

  const handleHome = useCallback(() => {
    audioManager.stopAll();
    onHome();
  }, [onHome]);

  return (
    <div
      className="relative h-dvh w-full overflow-hidden flex flex-col select-none bg-gradient-to-br from-party-purple via-bright-blue to-sun-yellow"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      {/* Confetti (decorative) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {confetti.map((c) => (
          <span
            key={c.id}
            className={`absolute opacity-80 animate-bounce ${c.color} ${c.round ? 'rounded-full' : 'rounded-sm'}`}
            style={{
              left: `${c.left}%`,
              top: `${c.top}%`,
              width: c.size,
              height: c.size * (c.round ? 1 : 1.6),
              transform: `rotate(${c.rotate}deg)`,
              animationDelay: `${c.delay}s`,
              animationDuration: '2.4s',
            }}
          />
        ))}
      </div>

      {/* Interactive bubbles */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        {bubbles.map((b) => {
          if (hiddenIds.has(b.id)) return null;
          const popped = poppedIds.has(b.id);
          return (
            <button
              key={b.id}
              type="button"
              aria-label="Estourar bolha"
              onPointerDown={() => handlePopBubble(b.id)}
              className={`bubble pointer-events-auto absolute rounded-full border-2 border-surface/80 cursor-pointer shadow-md ${b.color} ${popped ? 'bubble-pop' : ''}`}
              style={{
                left: `${b.left}%`,
                top: `${b.top}%`,
                width: b.size,
                height: b.size,
                animationDelay: `${b.delay}s`,
                touchAction: 'manipulation',
              }}
            />
          );
        })}
      </div>

      {/* Top bar */}
      <header className="relative z-20 shrink-0 w-full flex items-center gap-2 sm:gap-4 px-3 sm:px-6 lg:px-8 py-2 sm:py-3 landscape:py-1.5">
        <button
          type="button"
          onClick={handleHome}
          aria-label="Voltar ao início"
          className="shrink-0 inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 lg:w-16 lg:h-16 rounded-full bg-surface text-primary border-2 border-outline-variant border-b-[6px] shadow-md active:translate-y-1 active:border-b-2 transition-transform duration-state-change ease-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined icon-filled text-3xl sm:text-4xl">home</span>
        </button>

        <div className="flex-1 min-w-0 flex flex-col items-center gap-1">
          <div className="flex items-center gap-0.5 sm:gap-1.5" aria-label="5 de 5 estrelas">
            {[0, 1, 2, 3, 4].map((i) => (
              <span
                key={i}
                className="material-symbols-outlined icon-filled text-2xl sm:text-4xl lg:text-5xl text-sun-yellow drop-shadow-md animate-star-pop"
                style={{ animationDelay: `${i * 120}ms` }}
              >
                star
              </span>
            ))}
          </div>
          <div className="max-w-full rounded-full bg-surface px-3 sm:px-6 py-1 sm:py-1.5 border-2 border-outline-variant border-b-4 shadow-md">
            <p className="font-display font-bold text-primary text-center leading-tight text-[clamp(0.8rem,2.6vw,1.5rem)]">
              5 ESTRELAS! HORA DA MÚSICA!
            </p>
          </div>
        </div>

        {/* Spacer to keep the center block visually centered */}
        <div aria-hidden="true" className="shrink-0 w-12 sm:w-14 lg:w-16" />
      </header>

      {/* Stage */}
      <main className="relative z-0 flex-1 min-h-0 w-full max-w-[920px] mx-auto px-3 sm:px-6 py-2 flex items-center justify-center">
        <div
          className={`w-full h-full min-h-0 bg-surface/90 rounded-lg sm:rounded-xl border-2 border-surface shadow-lg p-2 sm:p-4 grid ${
            dancers.length === 1
              ? 'grid-cols-1'
              : dancers.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-3'
          } gap-2 sm:gap-4 items-center`}
        >
          {dancers.map((item, i) => (
            <div
              key={item.id}
              className={`h-full min-h-0 flex items-center justify-center ${i % 2 === 0 ? 'dancer-a' : 'dancer-b'}`}
              style={{ animationDelay: `${i * 180}ms` }}
            >
              <ItemMedia
                src={item.image}
                alt={item.name}
                className="max-h-full max-w-full object-contain"
              />
            </div>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-20 shrink-0 w-full flex justify-center px-3 sm:px-6 pt-2 pb-3 sm:pb-5 landscape:pb-2">
        <button
          type="button"
          onClick={handleReplay}
          className="inline-flex items-center justify-center gap-2 sm:gap-3 rounded-full bg-joy-green text-surface font-display font-bold border-2 border-joy-green-shadow border-b-[7px] sm:border-b-[10px] shadow-lg px-6 sm:px-10 py-2 sm:py-3 text-[clamp(1.1rem,3vw,2rem)] active:translate-y-1 active:border-b-2 transition-transform duration-state-change ease-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined icon-filled text-3xl sm:text-4xl">replay</span>
          JOGAR DE NOVO!
        </button>
      </footer>
    </div>
  );
}
