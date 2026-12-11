import { useEffect, useState } from 'react';
import { ItemMedia } from '../components/ItemMedia';
import { ParentalGate } from '../components/ParentalGate';
import { db, type Pack } from '../db/database';
import { audioManager } from '../services/audioManager';

export type SelectedGameMode = 'find' | 'shadow';

export interface HubScreenProps {
  selectedMode: SelectedGameMode;
  onSelectMode: (mode: SelectedGameMode) => void;
  onSelectPack: (pack: Pack) => void;
  onOpenParents: () => void;
}

interface PackCardColors {
  card: string;
}

const PACK_CARD_COLORS: Record<string, PackCardColors> = {
  'joy-green': {
    card: 'bg-joy-green border-joy-green-shadow',
  },
  'bright-blue': {
    card: 'bg-bright-blue border-bright-blue-shadow',
  },
  'sun-yellow': {
    card: 'bg-sun-yellow border-sun-yellow-shadow',
  },
  'coral-orange': {
    card: 'bg-coral-orange border-coral-orange-shadow',
  },
  'party-purple': {
    card: 'bg-party-purple border-party-purple-shadow',
  },
  primary: {
    card: 'bg-primary border-on-primary-container',
  },
};

function getPackCardColors(colorToken: string): PackCardColors {
  return PACK_CARD_COLORS[colorToken] ?? PACK_CARD_COLORS['bright-blue'];
}

export function HubScreen({
  selectedMode,
  onSelectMode,
  onSelectPack,
  onOpenParents,
}: HubScreenProps) {
  const [packs, setPacks] = useState<Pack[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadPacks = async () => {
      try {
        const allPacks = await db.packs.orderBy('createdAt').toArray();
        if (active) {
          setPacks(allPacks.filter((pack) => pack.isVisibleInHub));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void loadPacks();
    return () => {
      active = false;
    };
  }, []);

  const handleModeChange = (mode: SelectedGameMode) => {
    if (mode === selectedMode) return;
    audioManager.playSfx('pop');
    onSelectMode(mode);
  };

  const handlePackClick = (pack: Pack) => {
    audioManager.playSfx('pop');
    onSelectPack(pack);
  };

  const hasManyPacks = packs.length > 4;

  return (
    <div className="h-dvh w-full overflow-hidden flex flex-col select-none kid-mode bg-gradient-to-b from-sky-top to-cream-bottom">
      {/* Header */}
      <header className="shrink-0 w-full max-w-[1180px] mx-auto flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-4 pb-1.5 sm:pb-2 landscape:py-1.5">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-12 sm:h-12 lg:w-14 lg:h-14 landscape:w-9 landscape:h-9 shrink-0 rounded-sm sm:rounded-DEFAULT bg-sun-yellow border-2 border-sun-yellow-shadow border-b-[4px] sm:border-b-[5px] flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined icon-filled text-2xl sm:text-3xl landscape:text-xl text-on-surface">
              rocket_launch
            </span>
          </div>
          <h1 className="font-display font-bold text-xl sm:text-3xl lg:text-4xl landscape:text-xl text-on-surface tracking-tight truncate">
            Mundo Divertido
          </h1>
        </div>

        <div className="shrink-0">
          <ParentalGate onUnlock={onOpenParents} />
        </div>
      </header>

      {/* Game Mode Selector */}
      <div className="shrink-0 w-full px-3 sm:px-6 pb-2 pt-1 sm:py-2.5 landscape:py-1 flex justify-center">
        <div
          role="tablist"
          aria-label="Modo de jogo"
          className="inline-flex items-center gap-1.5 sm:gap-2.5 p-1.5 sm:p-2 landscape:p-1 rounded-full bg-surface border-2 border-outline-variant shadow-tactile max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedMode === 'find'}
            onClick={() => handleModeChange('find')}
            className={[
              'inline-flex items-center justify-center gap-1.5 sm:gap-2.5 min-h-[44px] sm:min-h-[52px] landscape:min-h-[38px] px-4 sm:px-6 lg:px-7 py-1.5 sm:py-2.5 landscape:py-1 rounded-full font-display font-bold text-sm sm:text-lg landscape:text-sm border-2 border-b-[4px] sm:border-b-[5px] transition-all duration-state-change ease-state-change active:translate-y-0.5 active:border-b-2 cursor-pointer',
              selectedMode === 'find'
                ? 'bg-primary text-on-primary border-bright-blue-shadow shadow-md scale-[1.02]'
                : 'bg-surface-variant text-on-surface-variant border-outline hover:bg-primary-container/60',
            ].join(' ')}
          >
            <span className="material-symbols-outlined icon-filled text-xl sm:text-2xl landscape:text-lg">
              hearing
            </span>
            <span className="whitespace-nowrap">Cadê o X?</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={selectedMode === 'shadow'}
            onClick={() => handleModeChange('shadow')}
            className={[
              'inline-flex items-center justify-center gap-1.5 sm:gap-2.5 min-h-[44px] sm:min-h-[52px] landscape:min-h-[38px] px-4 sm:px-6 lg:px-7 py-1.5 sm:py-2.5 landscape:py-1 rounded-full font-display font-bold text-sm sm:text-lg landscape:text-sm border-2 border-b-[4px] sm:border-b-[5px] transition-all duration-state-change ease-state-change active:translate-y-0.5 active:border-b-2 cursor-pointer',
              selectedMode === 'shadow'
                ? 'bg-party-purple text-white border-party-purple-shadow shadow-md scale-[1.02]'
                : 'bg-surface-variant text-on-surface-variant border-outline hover:bg-party-purple/15',
            ].join(' ')}
          >
            <span className="material-symbols-outlined icon-filled text-xl sm:text-2xl landscape:text-lg">
              extension
            </span>
            <span className="whitespace-nowrap">Encaixe na Sombra</span>
          </button>
        </div>
      </div>

      {/* Packs Grid */}
      <main className="flex-1 min-h-0 w-full max-w-[1120px] mx-auto px-3 sm:px-6 lg:px-8 pb-3 sm:pb-6 pt-1 sm:pt-2 landscape:py-1.5 flex flex-col">
        {loading ? (
          <div className="flex-1 min-h-0 flex items-center justify-center">
            <div className="inline-flex items-center gap-3 rounded-full bg-surface px-6 py-3 border-2 border-outline-variant shadow-tactile">
              <span className="material-symbols-outlined icon-filled text-2xl text-sun-yellow animate-bounce">
                star
              </span>
              <span className="font-display font-semibold text-base sm:text-lg text-on-surface">
                Preparando brincadeiras...
              </span>
            </div>
          </div>
        ) : packs.length === 0 ? (
          <div className="flex-1 min-h-0 flex items-center justify-center">
            <div className="rounded-lg bg-surface border-2 border-outline-variant border-b-[6px] p-6 text-center shadow-tactile max-w-md">
              <span className="material-symbols-outlined icon-filled text-5xl text-outline">
                category
              </span>
              <p className="mt-2 font-display font-bold text-xl text-on-surface">
                Nenhum tema ativo no Hub
              </p>
              <p className="mt-1 font-body text-sm font-semibold text-on-surface-variant">
                Peça aos pais para ativar um pack no Painel dos Pais.
              </p>
            </div>
          </div>
        ) : hasManyPacks ? (
          <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar pr-0.5">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6 auto-rows-[minmax(150px,220px)] pb-2">
              {packs.map((pack) => {
                const colors = getPackCardColors(pack.colorToken);
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => handlePackClick(pack)}
                    className={[
                      'group toy-card w-full h-full min-h-0 flex flex-col items-center justify-between p-2.5 sm:p-4 cursor-pointer',
                      'hover:-translate-y-1 active:translate-y-1 active:border-b-[3px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-bright-blue/50',
                      colors.card,
                    ].join(' ')}
                  >
                    <div className="w-full flex-1 min-h-0 rounded-sm sm:rounded-md bg-surface p-2 sm:p-3 flex items-center justify-center shadow-inner overflow-hidden">
                      {pack.coverImage ? (
                        <ItemMedia
                          src={pack.coverImage}
                          alt={pack.name}
                          className="max-h-full max-w-full object-contain transition-transform duration-state-change group-hover:scale-105"
                        />
                      ) : (
                        <span
                          className="material-symbols-outlined icon-filled text-5xl sm:text-6xl text-primary transition-transform duration-state-change group-hover:scale-105"
                          aria-hidden="true"
                        >
                          {pack.icon || 'photo_library'}
                        </span>
                      )}
                    </div>
                    <div className="shrink-0 mt-2 sm:mt-3 w-full rounded-full bg-surface px-2 py-1 sm:px-3.5 sm:py-1.5 text-center shadow-sm flex items-center justify-center">
                      <span className="block font-display font-bold text-xs sm:text-base lg:text-lg leading-tight whitespace-normal text-center text-on-surface">
                        {pack.name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 w-full flex items-center justify-center">
            <div className="w-full h-full max-h-[540px] lg:max-h-[420px] landscape:max-h-full min-h-0 grid grid-cols-2 grid-rows-2 landscape:grid-cols-4 landscape:grid-rows-1 lg:grid-cols-4 lg:grid-rows-1 gap-3 sm:gap-5 lg:gap-6 items-stretch">
              {packs.map((pack) => {
                const colors = getPackCardColors(pack.colorToken);
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => handlePackClick(pack)}
                    className={[
                      'group toy-card w-full h-full min-h-0 flex flex-col items-center justify-between p-2.5 sm:p-4 lg:p-5 landscape:p-2 cursor-pointer',
                      'hover:-translate-y-1.5 active:translate-y-1 active:border-b-[3px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-bright-blue/50',
                      colors.card,
                    ].join(' ')}
                  >
                    <div className="w-full flex-1 min-h-0 rounded-sm sm:rounded-md bg-surface p-2 sm:p-3 landscape:p-1.5 flex items-center justify-center shadow-inner overflow-hidden">
                      {pack.coverImage ? (
                        <ItemMedia
                          src={pack.coverImage}
                          alt={pack.name}
                          className="max-h-full max-w-full object-contain transition-transform duration-state-change group-hover:scale-105"
                        />
                      ) : (
                        <span
                          className="material-symbols-outlined icon-filled text-5xl sm:text-6xl text-primary transition-transform duration-state-change group-hover:scale-105"
                          aria-hidden="true"
                        >
                          {pack.icon || 'photo_library'}
                        </span>
                      )}
                    </div>
                    <div className="shrink-0 mt-2 sm:mt-3.5 landscape:mt-1.5 w-full rounded-full bg-surface px-2 py-1 sm:px-3.5 sm:py-2 max-lg:landscape:px-1.5 max-lg:landscape:py-1 text-center shadow-sm flex items-center justify-center">
                      <span className="block font-display font-bold text-sm sm:text-lg lg:text-xl max-lg:landscape:text-[11px] leading-tight whitespace-normal text-center text-on-surface">
                        {pack.name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
