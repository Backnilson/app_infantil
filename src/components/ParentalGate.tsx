import { useCallback, useEffect, useRef, useState } from 'react';

export interface ParentalGateProps {
  onUnlock: () => void;
  holdDurationMs?: number;
}

const RING_RADIUS = 13;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function ParentalGate({
  onUnlock,
  holdDurationMs = 15000,
}: ParentalGateProps) {
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const unlockedRef = useRef(false);
  const onUnlockRef = useRef(onUnlock);

  useEffect(() => {
    onUnlockRef.current = onUnlock;
  }, [onUnlock]);

  const cancelHold = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const pid = activePointerIdRef.current;
    if (pid !== null && buttonRef.current?.hasPointerCapture?.(pid)) {
      try {
        buttonRef.current.releasePointerCapture(pid);
      } catch {
        /* ignore */
      }
    }
    startTimeRef.current = null;
    activePointerIdRef.current = null;
    setIsHolding(false);
    setProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const step = useCallback(
    (now: number) => {
      if (startTimeRef.current === null) return;
      const ratio = Math.min(1, (now - startTimeRef.current) / holdDurationMs);
      setProgress(ratio);

      if (ratio >= 1) {
        rafRef.current = null;
        if (!unlockedRef.current) {
          unlockedRef.current = true;
          cancelHold();
          onUnlockRef.current();
        }
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    },
    [holdDurationMs, cancelHold]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (activePointerIdRef.current !== null) return;

      unlockedRef.current = false;
      activePointerIdRef.current = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      startTimeRef.current = performance.now();
      setIsHolding(true);
      setProgress(0);
      rafRef.current = requestAnimationFrame(step);
    },
    [step]
  );

  const handlePointerEnd = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (
        activePointerIdRef.current !== null &&
        e.pointerId !== activePointerIdRef.current
      ) {
        return;
      }
      cancelHold();
    },
    [cancelHold]
  );

  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress);
  const totalSec = Math.round(holdDurationMs / 1000);
  const remainingSec = Math.max(1, Math.ceil(totalSec * (1 - progress)));

  return (
    <button
      ref={buttonRef}
      type="button"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
      onContextMenu={(e) => e.preventDefault()}
      style={{ touchAction: 'none' }}
      aria-label={`Acesso dos Pais — segure por ${totalSec} segundos`}
      title={`Segure por ${totalSec} segundos para abrir o Painel dos Pais`}
      className={[
        'relative inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2',
        'rounded-full bg-surface/85 backdrop-blur-sm text-on-surface-variant',
        'border border-outline-variant shadow-sm select-none cursor-pointer',
        'hover:bg-surface hover:text-on-surface transition-colors duration-state-change',
        'overflow-hidden shrink-0',
        isHolding ? 'ring-2 ring-primary/40 bg-primary-container/50 text-primary' : '',
      ].join(' ')}
    >
      <span className="relative inline-flex items-center justify-center w-8 h-8 shrink-0">
        <svg
          className="absolute inset-0 w-8 h-8 -rotate-90 pointer-events-none"
          viewBox="0 0 32 32"
          aria-hidden="true"
        >
          <circle
            cx="16"
            cy="16"
            r={RING_RADIUS}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.18}
            strokeWidth="2.5"
          />
          <circle
            cx="16"
            cy="16"
            r={RING_RADIUS}
            fill="none"
            stroke="#0062A1"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
          />
        </svg>
        <span className="material-symbols-outlined icon-outlined text-[18px]">
          lock
        </span>
      </span>

      {isHolding ? (
        <span className="font-body text-body-md font-bold tabular-nums">
          {remainingSec}s
        </span>
      ) : (
        <span className="hidden sm:inline font-body text-body-md font-bold tracking-tight">
          Pais
        </span>
      )}

      <span
        aria-hidden="true"
        className="absolute bottom-0 left-0 h-[3px] bg-primary pointer-events-none"
        style={{ width: `${Math.round(progress * 100)}%` }}
      />
    </button>
  );
}
