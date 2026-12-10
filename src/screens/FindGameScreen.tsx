import { useCallback, useEffect, useRef, useState } from 'react';
import { BouncingWord } from '../components/BouncingWord';
import { GameHeader } from '../components/GameHeader';
import { ItemMedia } from '../components/ItemMedia';
import {
  db,
  DEFAULT_APP_SETTINGS,
  type Pack,
  type PackItem,
} from '../db/database';
import { audioManager } from '../services/audioManager';

export interface FindGameScreenProps {
  pack: Pack;
  onHome: () => void;
  onComplete: () => void;
}

interface RoundState {
  roundId: number;
  target: PackItem;
  cards: PackItem[];
}

const TOTAL_STARS = 5;
const AUTO_PROMPT_DELAY_MS = 250;
const CELEBRATION_DELAY_MS = 1700;
const SHAKE_DURATION_MS = 450;
const SECOND_MISS_PROMPT_DELAY_MS = 320;

function fisherYatesShuffle<T>(source: readonly T[]): T[] {
  const result = [...source];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

function createEventId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function buildNextRound(
  items: PackItem[],
  difficultyCards: 4 | 6,
  previousTargetId: string | null,
  roundId: number,
): RoundState {
  const cardCount = Math.min(difficultyCards, items.length);

  const candidateTargets =
    items.length > 1 && previousTargetId
      ? items.filter((item) => item.id !== previousTargetId)
      : items;

  const target =
    candidateTargets[Math.floor(Math.random() * candidateTargets.length)];

  const distractorPool = fisherYatesShuffle(
    items.filter((item) => item.id !== target.id),
  );
  const distractors = distractorPool.slice(0, Math.max(0, cardCount - 1));
  const cards = fisherYatesShuffle([target, ...distractors]);

  return { roundId, target, cards };
}

export function FindGameScreen({
  pack,
  onHome,
  onComplete,
}: FindGameScreenProps) {
  const [packItems, setPackItems] = useState<PackItem[]>([]);
  const [difficultyCards, setDifficultyCards] = useState<4 | 6>(
    DEFAULT_APP_SETTINGS.difficultyCards,
  );
  const [soundEffectsEnabled, setSoundEffectsEnabled] = useState<boolean>(
    DEFAULT_APP_SETTINGS.soundEffectsEnabled,
  );
  const [isLoading, setIsLoading] = useState(true);

  const [stars, setStars] = useState(0);
  const [round, setRound] = useState<RoundState | null>(null);
  const [isInputLocked, setIsInputLocked] = useState(false);
  const [correctCardId, setCorrectCardId] = useState<string | null>(null);
  const [shakingCardId, setShakingCardId] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const wrongAttemptsRef = useRef(0);
  const isMountedRef = useRef(true);
  const speakSeqRef = useRef(0);

  const autoPromptTimerRef = useRef<number | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);
  const repeatPromptTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const shakeRafRef = useRef<number | null>(null);

  const clearAllTimers = useCallback(() => {
    if (autoPromptTimerRef.current !== null) {
      window.clearTimeout(autoPromptTimerRef.current);
      autoPromptTimerRef.current = null;
    }
    if (celebrationTimerRef.current !== null) {
      window.clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = null;
    }
    if (repeatPromptTimerRef.current !== null) {
      window.clearTimeout(repeatPromptTimerRef.current);
      repeatPromptTimerRef.current = null;
    }
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
    if (shakeRafRef.current !== null) {
      window.cancelAnimationFrame(shakeRafRef.current);
      shakeRafRef.current = null;
    }
  }, []);

  const speakTarget = useCallback((target: PackItem) => {
    const seq = ++speakSeqRef.current;
    setIsSpeaking(true);

    void audioManager.playItemPrompt(target).finally(() => {
      if (isMountedRef.current && speakSeqRef.current === seq) {
        setIsSpeaking(false);
      }
    });
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearAllTimers();
      audioManager.stopAll();
    };
  }, [clearAllTimers]);

  // Load pack items & app settings from IndexedDB
  useEffect(() => {
    let cancelled = false;

    async function loadGameData() {
      setIsLoading(true);
      try {
        const [loadedItems, storedSettings] = await Promise.all([
          db.items.where('packId').equals(pack.id).toArray(),
          db.settings.get('app_settings'),
        ]);

        if (cancelled) return;

        const cardsSetting: 4 | 6 =
          storedSettings?.difficultyCards === 6 ? 6 : 4;
        const sfxSetting =
          storedSettings?.soundEffectsEnabled ??
          DEFAULT_APP_SETTINGS.soundEffectsEnabled;

        setPackItems(loadedItems);
        setDifficultyCards(cardsSetting);
        setSoundEffectsEnabled(sfxSetting);
        setStars(0);
        setCorrectCardId(null);
        setShakingCardId(null);
        setIsInputLocked(false);
        wrongAttemptsRef.current = 0;

        if (loadedItems.length > 0) {
          setRound(buildNextRound(loadedItems, cardsSetting, null, 1));
        } else {
          setRound(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadGameData();

    return () => {
      cancelled = true;
    };
  }, [pack.id]);

  // Auto-play target prompt ~250ms after each round starts
  useEffect(() => {
    if (!round) return;

    if (autoPromptTimerRef.current !== null) {
      window.clearTimeout(autoPromptTimerRef.current);
    }

    const targetItem = round.target;
    autoPromptTimerRef.current = window.setTimeout(() => {
      autoPromptTimerRef.current = null;
      if (isMountedRef.current) {
        speakTarget(targetItem);
      }
    }, AUTO_PROMPT_DELAY_MS);

    return () => {
      if (autoPromptTimerRef.current !== null) {
        window.clearTimeout(autoPromptTimerRef.current);
        autoPromptTimerRef.current = null;
      }
    };
  }, [round, speakTarget]);

  const handleReplayAudio = useCallback(() => {
    if (!round) return;
    speakTarget(round.target);
  }, [round, speakTarget]);

  const handleHome = useCallback(() => {
    clearAllTimers();
    audioManager.stopAll();
    onHome();
  }, [clearAllTimers, onHome]);

  const triggerCardShake = useCallback((itemId: string) => {
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
    if (shakeRafRef.current !== null) {
      window.cancelAnimationFrame(shakeRafRef.current);
      shakeRafRef.current = null;
    }

    setShakingCardId(null);
    shakeRafRef.current = window.requestAnimationFrame(() => {
      shakeRafRef.current = null;
      if (!isMountedRef.current) return;
      setShakingCardId(itemId);

      shakeTimerRef.current = window.setTimeout(() => {
        shakeTimerRef.current = null;
        if (isMountedRef.current) {
          setShakingCardId(null);
        }
      }, SHAKE_DURATION_MS);
    });
  }, []);

  const handleCardTap = useCallback(
    (selectedItem: PackItem) => {
      if (!round || isInputLocked) return;

      if (selectedItem.id === round.target.id) {
        // Correct answer
        setIsInputLocked(true);
        setShakingCardId(null);
        setCorrectCardId(selectedItem.id);

        if (repeatPromptTimerRef.current !== null) {
          window.clearTimeout(repeatPromptTimerRef.current);
          repeatPromptTimerRef.current = null;
        }

        const totalAttempts = wrongAttemptsRef.current + 1;
        const nextStars = Math.min(TOTAL_STARS, stars + 1);
        setStars(nextStars);

        // Persist round stats to IndexedDB
        void db.playEvents.put({
          id: createEventId(),
          itemId: round.target.id,
          packId: pack.id,
          gameMode: 'find',
          isCorrect: totalAttempts === 1,
          attempts: totalAttempts,
          timestamp: Date.now(),
        });

        if (soundEffectsEnabled) {
          if (nextStars >= TOTAL_STARS) {
            audioManager.playSfx('fanfare');
          } else {
            audioManager.playSfx('correct');
            audioManager.playSfx('star');
          }
        }

        celebrationTimerRef.current = window.setTimeout(() => {
          celebrationTimerRef.current = null;
          if (!isMountedRef.current) return;

          if (nextStars >= TOTAL_STARS) {
            onComplete();
            return;
          }

          wrongAttemptsRef.current = 0;
          setCorrectCardId(null);
          setIsInputLocked(false);
          setRound((prev) =>
            buildNextRound(
              packItems,
              difficultyCards,
              prev?.target.id ?? null,
              (prev?.roundId ?? 0) + 1,
            ),
          );
        }, CELEBRATION_DELAY_MS);
      } else {
        // Non-punishing gentle error feedback
        const nextWrongCount = wrongAttemptsRef.current + 1;
        wrongAttemptsRef.current = nextWrongCount;

        triggerCardShake(selectedItem.id);

        if (soundEffectsEnabled) {
          audioManager.playSfx('gentleError');
        }

        // After 2 misses in the same round, gently repeat the audio prompt
        if (nextWrongCount === 2) {
          if (repeatPromptTimerRef.current !== null) {
            window.clearTimeout(repeatPromptTimerRef.current);
          }
          const targetItem = round.target;
          repeatPromptTimerRef.current = window.setTimeout(() => {
            repeatPromptTimerRef.current = null;
            if (isMountedRef.current) {
              speakTarget(targetItem);
            }
          }, SECOND_MISS_PROMPT_DELAY_MS);
        }
      }
    },
    [
      difficultyCards,
      isInputLocked,
      onComplete,
      pack.id,
      packItems,
      round,
      soundEffectsEnabled,
      speakTarget,
      stars,
      triggerCardShake,
    ],
  );

  const isSixCardLayout = (round?.cards.length ?? difficultyCards) > 4;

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
        onReplayAudio={handleReplayAudio}
        isSpeaking={isSpeaking}
      />

      <main className="flex-1 min-h-0 w-full max-w-[1040px] mx-auto px-3 sm:px-6 pb-3 sm:pb-6 flex items-center justify-center">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center gap-3 text-primary">
            <span className="material-symbols-outlined icon-filled text-5xl animate-bounce">
              toys
            </span>
          </div>
        ) : !round || round.cards.length === 0 ? (
          <div className="toy-card bg-surface border-2 border-outline-variant border-b-[8px] px-6 py-8 flex flex-col items-center gap-4 text-center max-w-md">
            <span className="material-symbols-outlined icon-filled text-5xl text-coral-orange">
              sentiment_neutral
            </span>
            <p className="font-display text-xl text-on-surface">
              Este tema ainda não tem figuras para jogar.
            </p>
            <button
              type="button"
              onClick={handleHome}
              className="rounded-full bg-bright-blue text-surface font-display font-bold px-6 py-3 border-2 border-bright-blue-shadow border-b-[6px] active:translate-y-1 active:border-b-2 transition-transform duration-state-change ease-state-change cursor-pointer"
            >
              Voltar ao Hub
            </button>
          </div>
        ) : (
          <div
            className={`w-full h-full min-h-0 grid ${
              isSixCardLayout
                ? 'grid-cols-2 grid-rows-3 landscape:grid-cols-3 landscape:grid-rows-2 md:grid-cols-3 md:grid-rows-2 gap-2.5 sm:gap-4 lg:gap-6'
                : 'grid-cols-2 grid-rows-2 gap-3 sm:gap-5 lg:gap-7'
            }`}
          >
            {round.cards.map((item) => {
              const isCorrectCard = correctCardId === item.id;
              const isShaking = shakingCardId === item.id;

              return (
                <button
                  key={`${round.roundId}-${item.id}`}
                  type="button"
                  aria-label={item.name}
                  disabled={isInputLocked}
                  onClick={() => handleCardTap(item)}
                  className={`toy-card w-full h-full min-h-0 p-2 sm:p-4 lg:p-6 flex items-center justify-center relative overflow-hidden border-2 border-b-[6px] sm:border-b-[10px] transition-all duration-state-change ease-state-change cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-bright-blue/50 ${
                    isCorrectCard
                      ? 'bg-secondary-container/40 border-joy-green border-b-joy-green-shadow scale-[1.03] ring-4 ring-joy-green/40'
                      : 'bg-surface border-outline-variant hover:-translate-y-0.5 active:translate-y-1 active:border-b-2 sm:active:border-b-4'
                  } ${isShaking ? 'animate-shake' : ''}`}
                >
                  <ItemMedia
                    src={item.image}
                    alt={item.name}
                    className="max-h-full max-w-full object-contain"
                  />

                  {isCorrectCard && <BouncingWord word={item.name} />}

                  {isCorrectCard && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 right-2 sm:top-3 sm:right-3 w-9 h-9 sm:w-12 sm:h-12 rounded-full bg-joy-green text-surface border-2 border-joy-green-shadow border-b-4 flex items-center justify-center shadow-md animate-star-pop"
                    >
                      <span className="material-symbols-outlined icon-filled text-2xl sm:text-3xl">
                        check
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
