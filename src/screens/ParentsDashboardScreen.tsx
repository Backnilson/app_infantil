import { useCallback, useEffect, useState } from 'react';
import { AnalyticsTab } from '../components/parents/AnalyticsTab';
import { MyPacksTab } from '../components/parents/MyPacksTab';
import { PlaylistSettingsTab } from '../components/parents/PlaylistSettingsTab';
import { audioManager } from '../services/audioManager';

type ParentsTab = 'analytics' | 'packs' | 'settings';

export interface ParentsDashboardScreenProps {
  onBackToGame: () => void;
}

const TABS: { id: ParentsTab; label: string }[] = [
  { id: 'analytics', label: 'Como Ele Está Indo' },
  { id: 'packs', label: 'Meus Packs (Fotos e Voz)' },
  { id: 'settings', label: 'Playlist da Festa & Ajustes' },
];

export function ParentsDashboardScreen({
  onBackToGame,
}: ParentsDashboardScreenProps) {
  const [activeTab, setActiveTab] = useState<ParentsTab>('analytics');

  useEffect(() => {
    return () => {
      audioManager.stopAll();
    };
  }, []);

  const handleSelectTab = useCallback((nextTab: ParentsTab) => {
    audioManager.stopAll();
    setActiveTab(nextTab);
  }, []);

  const handleBack = useCallback(() => {
    audioManager.stopAll();
    onBackToGame();
  }, [onBackToGame]);

  return (
    <div className="min-h-dvh w-full overflow-y-auto bg-admin-bg text-on-surface font-body">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 flex flex-col gap-5 sm:gap-6">
        <header className="bg-surface border border-outline-variant shadow-sm rounded-lg p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface-container text-on-surface font-body text-body-md font-bold hover:bg-primary-container hover:text-on-primary-container transition-colors cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-lg"
                aria-hidden="true"
              >
                arrow_back
              </span>
              <span>Voltar pro Jogo</span>
            </button>
            <h1 className="font-body text-headline-md font-bold text-on-surface">
              Painel dos Pais
            </h1>
          </div>

          <nav
            aria-label="Seções do Painel dos Pais"
            className="flex items-center gap-1.5 p-1.5 rounded-full bg-surface-container border border-outline-variant overflow-x-auto no-scrollbar max-w-full"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`whitespace-nowrap shrink-0 px-4 sm:px-5 py-2 rounded-full font-body text-body-md font-bold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:bg-surface hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </header>

        <main>
          {activeTab === 'analytics' && (
            <AnalyticsTab
              onGoToSettings={() => handleSelectTab('settings')}
            />
          )}
          {activeTab === 'packs' && <MyPacksTab />}
          {activeTab === 'settings' && <PlaylistSettingsTab />}
        </main>
      </div>
    </div>
  );
}
