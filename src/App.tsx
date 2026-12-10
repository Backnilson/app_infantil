import { useCallback, useEffect, useState } from 'react';
import { type Pack } from './db/database';
import { seedDatabaseIfNeeded } from './db/seed';
import { FindGameScreen } from './screens/FindGameScreen';
import { HubScreen, type SelectedGameMode } from './screens/HubScreen';
import { RewardScreen } from './screens/RewardScreen';
import { ShadowGameScreen } from './screens/ShadowGameScreen';
import { audioManager } from './services/audioManager';

type AppScreen = 'hub' | 'game-find' | 'game-shadow' | 'reward' | 'parents';

export default function App() {
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<AppScreen>('hub');
  const [selectedMode, setSelectedMode] = useState<SelectedGameMode>('find');
  const [lastGameMode, setLastGameMode] = useState<SelectedGameMode>('find');
  const [activePack, setActivePack] = useState<Pack | null>(null);
  const [gameSessionKey, setGameSessionKey] = useState(0);

  // Seed IndexedDB once on mount before showing the Hub
  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        await seedDatabaseIfNeeded();
      } finally {
        if (active) {
          setReady(true);
        }
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  // Global one-time pointerdown listener to unlock AudioContext / SpeechSynthesis
  useEffect(() => {
    if (audioManager.isUnlocked()) return;

    const unlockOnce = () => {
      window.removeEventListener('pointerdown', unlockOnce);
      void audioManager.unlock();
    };

    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
    };
  }, []);

  const navigateTo = useCallback((nextScreen: AppScreen) => {
    audioManager.stopAll();
    setScreen(nextScreen);
  }, []);

  const handleGoHome = useCallback(() => {
    navigateTo('hub');
  }, [navigateTo]);

  const handleOpenParents = useCallback(() => {
    navigateTo('parents');
  }, [navigateTo]);

  const handleSelectPack = useCallback(
    (pack: Pack) => {
      audioManager.stopAll();
      setActivePack(pack);
      setLastGameMode(selectedMode);
      setGameSessionKey((prev) => prev + 1);
      setScreen(selectedMode === 'find' ? 'game-find' : 'game-shadow');
    },
    [selectedMode],
  );

  const handleGameComplete = useCallback(() => {
    navigateTo('reward');
  }, [navigateTo]);

  const handlePlayAgain = useCallback(() => {
    if (!activePack) {
      navigateTo('hub');
      return;
    }
    audioManager.stopAll();
    setGameSessionKey((prev) => prev + 1);
    setScreen(lastGameMode === 'find' ? 'game-find' : 'game-shadow');
  }, [activePack, lastGameMode, navigateTo]);

  if (!ready) {
    return (
      <div className="h-dvh w-full overflow-hidden flex flex-col items-center justify-center gap-4 kid-mode bg-gradient-to-b from-sky-top to-cream-bottom">
        <div className="w-16 h-16 rounded-md bg-sun-yellow border-2 border-sun-yellow-shadow border-b-[6px] flex items-center justify-center shadow-tactile animate-bounce">
          <span className="material-symbols-outlined icon-filled text-4xl text-on-surface">
            rocket_launch
          </span>
        </div>
        <p className="font-display font-bold text-2xl text-primary">
          Mundo Divertido
        </p>
      </div>
    );
  }

  if (screen === 'game-find' && activePack) {
    return (
      <FindGameScreen
        key={`${activePack.id}-${gameSessionKey}`}
        pack={activePack}
        onHome={handleGoHome}
        onComplete={handleGameComplete}
      />
    );
  }

  if (screen === 'game-shadow' && activePack) {
    return (
      <ShadowGameScreen
        key={`${activePack.id}-${gameSessionKey}`}
        pack={activePack}
        onHome={handleGoHome}
        onComplete={handleGameComplete}
      />
    );
  }

  if (screen === 'reward' && activePack) {
    return (
      <RewardScreen
        pack={activePack}
        mode={lastGameMode}
        onReplay={handlePlayAgain}
        onHome={handleGoHome}
      />
    );
  }

  if (screen === 'parents') {
    return (
      <div className="min-h-dvh w-full overflow-y-auto bg-admin-bg text-on-surface font-body">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 flex flex-col gap-6">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleGoHome}
                className="inline-flex items-center gap-1.5 rounded-full bg-surface border border-outline-variant px-4 py-2 text-sm font-bold text-primary shadow-sm hover:bg-primary-container/40 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg">
                  arrow_back
                </span>
                Voltar pro Jogo
              </button>
              <h1 className="font-display font-bold text-xl sm:text-2xl text-on-surface">
                Painel dos Pais (Etapa 4)
              </h1>
            </div>
          </header>

          <div className="rounded-lg bg-surface border border-outline-variant p-6 sm:p-8 shadow-sm max-w-2xl">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-primary-container text-primary">
                <span className="material-symbols-outlined icon-filled text-2xl">
                  admin_panel_settings
                </span>
              </span>
              <div className="space-y-2">
                <h2 className="font-display font-bold text-lg sm:text-xl text-on-surface">
                  Acesso Parental Desbloqueado
                </h2>
                <p className="text-sm sm:text-base font-semibold text-on-surface-variant">
                  O Painel dos Pais completo (relatórios de desempenho, criação
                  de packs com fotos e voz, playlist MP3 e ajustes) será
                  construído na Etapa 4.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <HubScreen
      selectedMode={selectedMode}
      onSelectMode={setSelectedMode}
      onSelectPack={handleSelectPack}
      onOpenParents={handleOpenParents}
    />
  );
}
