import { useEffect, useRef, useState } from 'react';

export interface GameHeaderProps {
  stars: number;
  onHome: () => void;
  onReplayAudio: () => void;
  isSpeaking?: boolean;
}

const TOTAL_STARS = 5;

export function GameHeader({
  stars,
  onHome,
  onReplayAudio,
  isSpeaking = false,
}: GameHeaderProps) {
  const clampedStars = Math.max(0, Math.min(TOTAL_STARS, Math.floor(stars)));
  const prevStarsRef = useRef(clampedStars);
  const [poppedStars, setPoppedStars] = useState<number[]>([]);

  useEffect(() => {
    const prev = prevStarsRef.current;
    prevStarsRef.current = clampedStars;

    if (clampedStars > prev) {
      const newlyEarned: number[] = [];
      for (let i = prev; i < clampedStars; i++) {
        newlyEarned.push(i);
      }
      setPoppedStars(newlyEarned);
      const timer = window.setTimeout(() => {
        setPoppedStars([]);
      }, 520);
      return () => window.clearTimeout(timer);
    }

    if (clampedStars < prev) {
      setPoppedStars([]);
    }
  }, [clampedStars]);

  return (
    <header className="shrink-0 w-full flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-8 py-2 sm:py-3 landscape:py-1.5">
      {/* Esquerda: Botão Home */}
      <button
        type="button"
        onClick={onHome}
        aria-label="Voltar para o início"
        className="inline-flex items-center justify-center shrink-0 w-12 h-12 sm:w-14 sm:h-14 lg:w-16 lg:h-16 rounded-full bg-surface text-primary border-2 border-outline-variant border-b-[5px] sm:border-b-[6px] shadow-md hover:bg-primary-container active:translate-y-1 active:border-b-2 transition-all duration-state-change ease-state-change cursor-pointer"
      >
        <span className="material-symbols-outlined icon-filled text-2xl sm:text-3xl lg:text-4xl">
          home
        </span>
      </button>

      {/* Centro: Pílula de Progresso (5 estrelas + nota musical) */}
      <div
        aria-label={`Progresso: ${clampedStars} de ${TOTAL_STARS} estrelas`}
        className="inline-flex items-center justify-center gap-1.5 sm:gap-3 px-2.5 sm:px-5 lg:px-7 py-1.5 sm:py-2.5 rounded-full bg-surface border-2 border-outline-variant border-b-[5px] sm:border-b-[6px] shadow-md min-w-0 shrink"
      >
        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          {Array.from({ length: TOTAL_STARS }, (_, index) => {
            const isFilled = index < clampedStars;
            const isPopping = poppedStars.includes(index);
            return (
              <span
                key={index}
                aria-hidden="true"
                className={[
                  'material-symbols-outlined text-[22px] min-[380px]:text-2xl sm:text-4xl lg:text-5xl',
                  isFilled
                    ? 'icon-filled text-sun-yellow drop-shadow-sm'
                    : 'icon-outlined text-outline',
                  isPopping ? 'animate-star-pop' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                star
              </span>
            );
          })}
        </div>

        <div
          aria-hidden="true"
          className={[
            'w-8 h-8 sm:w-10 sm:h-10 lg:w-12 lg:h-12 rounded-full bg-party-purple flex items-center justify-center border-b-[3px] sm:border-b-4 border-party-purple-shadow shrink-0',
            clampedStars >= TOTAL_STARS ? 'animate-star-pop' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <span className="material-symbols-outlined icon-filled text-base sm:text-xl lg:text-2xl text-surface">
            music_note
          </span>
        </div>
      </div>

      {/* Direita: Botão Ouvir de Novo */}
      <button
        type="button"
        onClick={onReplayAudio}
        aria-label="Ouvir instrução novamente"
        aria-pressed={isSpeaking}
        className={[
          'inline-flex items-center justify-center shrink-0 w-14 h-14 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-full bg-sun-yellow text-on-surface border-2 border-sun-yellow-shadow border-b-[5px] sm:border-b-[7px] shadow-lg hover:brightness-105 active:translate-y-1 active:border-b-2 transition-all duration-state-change ease-state-change cursor-pointer speaker-pulse',
          isSpeaking ? 'ring-4 ring-sun-yellow/60 brightness-105' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <span className="material-symbols-outlined icon-filled text-2xl sm:text-3xl lg:text-4xl">
          volume_up
        </span>
      </button>
    </header>
  );
}
