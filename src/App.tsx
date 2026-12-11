import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_APP_SETTINGS, db, type Pack } from './db/database';
import { seedDatabaseIfNeeded } from './db/seed';
import { FindGameScreen } from './screens/FindGameScreen';
import { HubScreen, type SelectedGameMode } from './screens/HubScreen';
import { ParentsDashboardScreen } from './screens/ParentsDashboardScreen';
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
        const settings = await db.settings.get('app_settings');
        audioManager.setSfxEnabled(
          settings?.soundEffectsEnabled ??
            DEFAULT_APP_SETTINGS.soundEffectsEnabled,
        );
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
    return <ParentsDashboardScreen onBackToGame={handleGoHome} />;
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
