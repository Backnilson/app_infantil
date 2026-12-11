import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { BouncingWord } from '../components/BouncingWord';
import { GameHeader } from '../components/GameHeader';
import { ItemMedia } from '../components/ItemMedia';
import { db, type Pack, type PackItem } from '../db/database';
import { audioManager } from '../services/audioManager';

export interface ShadowGameScreenProps {
  pack: Pack;
  onHome: () => void;
  onComplete: () => void;
}

interface Tray {
  id: number;
  shadows: PackItem[];
  pieces: PackItem[];
}

interface DragState {
  itemId: string;
  left: number;
  top: number;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  dx: number;
  dy: number;
  returning: boolean;
}

const TOTAL_STARS = 5;
const NEXT_TRAY_DELAY_MS = 1400;
const RETURN_MS = 220;
const SHAKE_MS = 450;

function shuffle<T>(source: readonly T[]): T[] {
  const r = [...source];
  for (let i = r.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function buildTray(items: PackItem[], used: Set<string>, id: number): Tray {
  const count = Math.min(3, items.length);
  let fresh = items.filter((i) => !used.has(i.id));
  if (fresh.length < count) {
    used.clear();
    fresh = items;
  }
  const shadows = shuffle(fresh).slice(0, count);
  shadows.forEach((s) => used.add(s.id));
  let pieces = shuffle(shadows);
  if (count > 1) {
    for (let t = 0; t < 8 && pieces.every((p, i) => p.id === shadows[i].id); t += 1) {
      pieces = shuffle(shadows);
    }
  }
  return { id, shadows, pieces };
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function findHit(
  box: Box,
  targets: { id: string; rect: DOMRect }[],
): string | null {
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  let best: string | null = null;
  let bestDist = Infinity;
  for (const t of targets) {
    const r = t.rect;
    const overlaps =
      box.left < r.right &&
      box.right > r.left &&
      box.top < r.bottom &&
      box.bottom > r.top;
    const tx = (r.left + r.right) / 2;
    const ty = (r.top + r.bottom) / 2;
    const dist = Math.hypot(cx - tx, cy - ty);
    const near = dist < 0.7 * Math.max(r.width, r.height);
    if ((overlaps || near) && dist < bestDist) {
      best = t.id;
      bestDist = dist;
    }
  }
  return best;
}

export function ShadowGameScreen({ pack, onHome, onComplete }: ShadowGameScreenProps) {
  const [items, setItems] = useState<PackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tray, setTray] = useState<Tray | null>(null);
  const [stars, setStars] = useState(0);
  const [snapped, setSnapped] = useState<Set<string>>(new Set());
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [shakingId, setShakingId] = useState<string | null>(null);
  const [hintId, setHintId] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const mountedRef = useRef(true);
  const timersRef = useRef<Set<number>>(new Set());
  const shadowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const slotRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const usedRef = useRef<Set<string>>(new Set());
  const attemptsRef = useRef<Record<string, number>>({});
  const snappedRef = useRef<Set<string>>(new Set());
  const starsRef = useRef(0);
  const lockedRef = useRef(false);
  const trayRef = useRef<Tray | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const speakSeqRef = useRef(0);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const timers = timersRef.current;
    return () => {
      mountedRef.current = false;
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
      audioManager.stopAll();
    };
  }, []);

  const speak = useCallback((item: PackItem) => {
    const seq = ++speakSeqRef.current;
    setIsSpeaking(true);
    void audioManager.playItemPrompt(item).finally(() => {
      if (mountedRef.current && speakSeqRef.current === seq) setIsSpeaking(false);
    });
  }, []);

  const hintOne = useCallback(() => {
    const t = trayRef.current;
    if (!t) return;
    const pending = t.pieces.filter((p) => !snappedRef.current.has(p.id));
    if (pending.length === 0) return;
    const pick = pending[Math.floor(Math.random() * pending.length)];
    setHintId(pick.id);
    speak(pick);
  }, [speak]);

  const startTray = useCallback(
    (source: PackItem[], id: number) => {
      const next = buildTray(source, usedRef.current, id);
      trayRef.current = next;
      snappedRef.current = new Set();
      attemptsRef.current = {};
      setSnapped(new Set());
      setHoverId(null);
      setShakingId(null);
      setHintId(null);
      setTray(next);
      later(hintOne, 450);
    },
    [hintOne, later],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void db.items
      .where('packId')
      .equals(pack.id)
      .toArray()
      .then((loaded) => {
        if (cancelled) return;
        setItems(loaded);
        setLoading(false);
        starsRef.current = 0;
        setStars(0);
        lockedRef.current = false;
        usedRef.current = new Set();
        if (loaded.length > 0) startTray(loaded, 1);
      });
    return () => {
      cancelled = true;
    };
  }, [pack.id, startTray]);

  const handleHome = useCallback(() => {
    audioManager.stopAll();
    onHome();
  }, [onHome]);

  const handleSnap = useCallback(
    (piece: PackItem) => {
      const t = trayRef.current;
      if (!t) return;
      snappedRef.current = new Set(snappedRef.current).add(piece.id);
      setSnapped(snappedRef.current);
      setHintId(null);

      const attempts = (attemptsRef.current[piece.id] ?? 0) + 1;
      void db.playEvents.put({
        id: createId(),
        itemId: piece.id,
        packId: pack.id,
        gameMode: 'shadow',
        isCorrect: attempts === 1,
        attempts,
        timestamp: Date.now(),
      });

      const nextStars = Math.min(TOTAL_STARS, starsRef.current + 1);
      starsRef.current = nextStars;
      setStars(nextStars);

      audioManager.playSfx('correct');
      audioManager.playSfx('star');
      later(() => speak(piece), 200);

      const allDone = t.shadows.every((s) => snappedRef.current.has(s.id));
      if (nextStars >= TOTAL_STARS) {
        lockedRef.current = true;
        later(() => {
          audioManager.playSfx('fanfare');
          onComplete();
        }, NEXT_TRAY_DELAY_MS);
      } else if (allDone) {
        lockedRef.current = true;
        later(() => {
          lockedRef.current = false;
          startTray(items, t.id + 1);
        }, NEXT_TRAY_DELAY_MS);
      }
    },
    [items, later, onComplete, pack.id, speak, startTray],
  );

  const pendingTargets = useCallback(() => {
    const t = trayRef.current;
    if (!t) return [];
    const out: { id: string; rect: DOMRect }[] = [];
    for (const s of t.shadows) {
      if (snappedRef.current.has(s.id)) continue;
      const el = shadowRefs.current[s.id];
      if (el) out.push({ id: s.id, rect: el.getBoundingClientRect() });
    }
    return out;
  }, []);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>, piece: PackItem) => {
    if (lockedRef.current || dragRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const slot = slotRefs.current[piece.id];
    if (!slot) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = slot.getBoundingClientRect();
    const next: DragState = {
      itemId: piece.id,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      dx: 0,
      dy: 0,
      returning: false,
    };
    dragRef.current = next;
    setDrag(next);
    setHintId(null);
  };

  const dragBox = (d: DragState): Box => ({
    left: d.left + d.dx,
    top: d.top + d.dy,
    right: d.left + d.dx + d.width,
    bottom: d.top + d.dy + d.height,
  });

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.returning) return;
    const next = {
      ...d,
      dx: e.clientX - d.offsetX - d.left,
      dy: e.clientY - d.offsetY - d.top,
    };
    dragRef.current = next;
    setDrag(next);
    setHoverId(findHit(dragBox(next), pendingTargets()));
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = dragRef.current;
    if (!d || d.returning) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setHoverId(null);
    const t = trayRef.current;
    const piece = t?.pieces.find((p) => p.id === d.itemId);
    const hit = cancelled ? null : findHit(dragBox(d), pendingTargets());

    if (piece && hit === piece.id) {
      dragRef.current = null;
      setDrag(null);
      handleSnap(piece);
      return;
    }

    if (piece && hit) {
      attemptsRef.current[piece.id] = (attemptsRef.current[piece.id] ?? 0) + 1;
      audioManager.playSfx('gentleError');
      setShakingId(null);
      window.requestAnimationFrame(() => {
        if (!mountedRef.current) return;
        setShakingId(hit);
        later(() => setShakingId(null), SHAKE_MS);
      });
    }

    const back = { ...d, dx: 0, dy: 0, returning: true };
    dragRef.current = back;
    setDrag(back);
    later(() => {
      dragRef.current = null;
      setDrag(null);
    }, RETURN_MS);
  };

  const dragItem = drag && tray ? tray.pieces.find((p) => p.id === drag.itemId) : null;
  const shadowCols =
    tray && tray.shadows.length === 1
      ? 'grid-cols-1 max-w-xs w-full mx-auto'
      : tray && tray.shadows.length === 2
        ? 'grid-cols-2'
        : 'grid-cols-3';

  return (
    <div
      className="h-dvh w-full overflow-hidden flex flex-col select-none bg-gradient-to-b from-sky-top to-cream-bottom"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      <GameHeader
        stars={stars}
        onHome={handleHome}
        onReplayAudio={hintOne}
        isSpeaking={isSpeaking}
      />

      <main className="flex-1 min-h-0 w-full max-w-[1080px] mx-auto px-3 sm:px-6 pb-3 sm:pb-6 flex flex-col justify-evenly gap-3 sm:gap-6">
        {loading ? (
          <div className="flex-1 flex items-center justify-center text-primary">
            <span className="material-symbols-outlined icon-filled text-5xl animate-bounce">
              extension
            </span>
          </div>
        ) : !tray ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="toy-card bg-surface px-6 py-8 flex flex-col items-center gap-4 text-center max-w-md">
              <p className="font-display text-xl text-on-surface">
                Este tema ainda não tem figuras para jogar.
              </p>
              <button
                type="button"
                onClick={handleHome}
                className="rounded-full bg-bright-blue text-surface font-display font-bold px-6 py-3 border-2 border-bright-blue-shadow border-b-[6px] active:translate-y-1 active:border-b-2 cursor-pointer"
              >
                Voltar ao Hub
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Shadows */}
            <div key={`s-${tray.id}`} className={`flex-1 min-h-0 grid ${shadowCols} gap-3 sm:gap-6`}>
              {tray.shadows.map((item) => {
                const isSnapped = snapped.has(item.id);
                const isHover = hoverId === item.id;
                return (
                  <div
                    key={item.id}
                    ref={(el) => {
                      shadowRefs.current[item.id] = el;
                    }}
                    className={[
                      'relative min-h-0 h-full rounded-md p-2 sm:p-4 flex items-center justify-center transition-all duration-state-change ease-state-change',
                      isSnapped
                        ? 'bg-secondary-container border-4 border-joy-green'
                        : isHover
                          ? 'border-4 border-dashed border-bright-blue bg-primary-container/30 scale-[1.03]'
                          : 'border-4 border-dashed border-outline bg-surface/70',
                      shakingId === item.id ? 'animate-shake' : '',
                    ].join(' ')}
                  >
                    <ItemMedia
                      src={item.image}
                      alt={isSnapped ? item.name : ''}
                      silhouette={!isSnapped}
                      className={`max-h-full max-w-full object-contain ${isSnapped ? 'animate-star-pop' : ''}`}
                    />
                    {isSnapped && (
                      <>
                        <span
                          aria-hidden="true"
                          className="absolute top-1.5 right-1.5 sm:top-3 sm:right-3 w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-joy-green text-surface border-2 border-joy-green-shadow flex items-center justify-center shadow-md animate-star-pop"
                        >
                          <span className="material-symbols-outlined icon-filled text-xl sm:text-3xl">
                            check
                          </span>
                        </span>
                        <BouncingWord word={item.name} />
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Pieces */}
            <div key={`p-${tray.id}`} className={`flex-1 min-h-0 grid ${shadowCols} gap-3 sm:gap-6`}>
              {tray.pieces.map((item) => {
                const isOut = snapped.has(item.id) || drag?.itemId === item.id;
                return (
                  <div
                    key={item.id}
                    ref={(el) => {
                      slotRefs.current[item.id] = el;
                    }}
                    className="relative min-h-0 h-full rounded-md border-2 border-dashed border-outline-variant/80 bg-surface/40"
                  >
                    {snapped.has(item.id) ? (
                      <div className="absolute inset-0 rounded-md opacity-50" />
                    ) : null}
                    {!isOut && (
                      <div
                        onPointerDown={(e) => handlePointerDown(e, item)}
                        onPointerMove={handlePointerMove}
                        onPointerUp={(e) => endDrag(e, false)}
                        onPointerCancel={(e) => endDrag(e, true)}
                        onContextMenu={(e) => e.preventDefault()}
                        style={{ touchAction: 'none' }}
                        className={`draggable-piece absolute inset-0 bg-surface border-2 border-outline-variant border-b-[6px] p-2 sm:p-4 flex items-center justify-center cursor-grab active:cursor-grabbing ${
                          hintId === item.id ? 'piece-hint' : ''
                        }`}
                      >
                        <ItemMedia
                          src={item.image}
                          alt={item.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                    )}
                    {isOut && <div className="absolute inset-0 rounded-md opacity-50" />}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>

      {drag && dragItem && (
        <div
          className="draggable-piece fixed z-50 pointer-events-none bg-surface border-2 border-outline-variant border-b-[6px] p-2 sm:p-4 flex items-center justify-center"
          style={{
            left: drag.left,
            top: drag.top,
            width: drag.width,
            height: drag.height,
            transform: `translate3d(${drag.dx}px, ${drag.dy}px, 0) scale(${drag.returning ? 1 : 1.06})`,
            transition: drag.returning ? `transform ${RETURN_MS}ms ease-out` : 'none',
          }}
        >
          <ItemMedia
            src={dragItem.image}
            alt={dragItem.name}
            className="max-h-full max-w-full object-contain"
          />
        </div>
      )}
    </div>
  );
}
