import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_APP_SETTINGS,
  db,
  type AppSettings,
  type PartyTrack,
} from '../../db/database';
import { audioManager } from '../../services/audioManager';

const PREVIEW_DURATION_SEC = 8;

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `track-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function stripFileExtension(filename: string): string {
  const withoutExt = filename.replace(/\.[^/.]+$/, '').trim();
  const cleaned = withoutExt.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || filename;
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '--:--';
  }
  const totalSec = Math.round(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getMaxStartTime(durationSec: number): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return 0;
  }
  return Math.max(0, Math.floor(durationSec) - 1);
}

function readAudioDuration(blob: Blob): Promise<number> {
  return new Promise<number>((resolve) => {
    const objectUrl = URL.createObjectURL(blob);
    const audio = new Audio();
    audio.preload = 'metadata';

    let settled = false;

    const finish = (duration: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      audio.removeEventListener('loadedmetadata', handleLoaded);
      audio.removeEventListener('error', handleError);
      try {
        audio.src = '';
      } catch {
        // Ignore teardown errors
      }
      URL.revokeObjectURL(objectUrl);
      resolve(Number.isFinite(duration) && duration > 0 ? duration : 0);
    };

    const handleLoaded = () => {
      finish(audio.duration);
    };

    const handleError = () => {
      finish(0);
    };

    const timeoutId = window.setTimeout(() => finish(0), 4000);

    audio.addEventListener('loadedmetadata', handleLoaded);
    audio.addEventListener('error', handleError);
    audio.src = objectUrl;
    audio.load();
  });
}

export function PlaylistSettingsTab() {
  const [tracks, setTracks] = useState<PartyTrack[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewingTrackId, setPreviewingTrackId] = useState<string | null>(
    null,
  );
  const [startTimeDrafts, setStartTimeDrafts] = useState<
    Record<string, string>
  >({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewSeqRef = useRef(0);

  const loadData = useCallback(async () => {
    try {
      const [loadedTracks, storedSettings] = await Promise.all([
        db.partyTracks.orderBy('createdAt').toArray(),
        db.settings.get('app_settings'),
      ]);

      setTracks(loadedTracks);
      const mergedSettings: AppSettings = {
        ...DEFAULT_APP_SETTINGS,
        ...storedSettings,
        id: 'app_settings',
      };
      setSettings(mergedSettings);
      audioManager.setSfxEnabled(mergedSettings.soundEffectsEnabled);
    } catch {
      setErrorMessage('Não foi possível carregar as músicas e ajustes salvos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
    return () => {
      audioManager.stopAll();
    };
  }, [loadData]);

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const next: AppSettings = {
        ...settings,
        ...patch,
        id: 'app_settings',
      };
      setSettings(next);

      if (typeof patch.soundEffectsEnabled === 'boolean') {
        audioManager.setSfxEnabled(patch.soundEffectsEnabled);
      }

      try {
        await db.settings.put(next);
      } catch {
        setErrorMessage('Não foi possível salvar os ajustes no dispositivo.');
      }
    },
    [settings],
  );

  const handleOpenFilePicker = () => {
    setErrorMessage(null);
    fileInputRef.current?.click();
  };

  const handleFilesSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    event.target.value = '';

    setImporting(true);
    setErrorMessage(null);

    try {
      const createdTracks: PartyTrack[] = [];

      for (const file of files) {
        const buffer = await file.arrayBuffer();
        const audioBlob = new Blob([buffer], {
          type: file.type || 'audio/mpeg',
        });
        const durationSec = await readAudioDuration(audioBlob);

        const newTrack: PartyTrack = {
          id: generateId(),
          title: stripFileExtension(file.name),
          audioBlob,
          startTimeSec: 0,
          durationSec,
          createdAt: Date.now() + createdTracks.length,
        };

        await db.partyTracks.add(newTrack);
        createdTracks.push(newTrack);
      }

      if (createdTracks.length > 0) {
        setTracks((prev) => [...prev, ...createdTracks]);
      }
    } catch {
      setErrorMessage(
        'Ocorreu um erro ao adicionar um ou mais arquivos de áudio.',
      );
    } finally {
      setImporting(false);
    }
  };

  const handleStartTimeChange = async (track: PartyTrack, rawValue: string) => {
    setStartTimeDrafts((prev) => ({ ...prev, [track.id]: rawValue }));

    if (rawValue.trim() === '') {
      return;
    }

    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) {
      return;
    }

    const maxStart = getMaxStartTime(track.durationSec);
    const clamped = Math.max(0, Math.min(maxStart, Math.floor(parsed)));

    setTracks((prev) =>
      prev.map((item) =>
        item.id === track.id ? { ...item, startTimeSec: clamped } : item,
      ),
    );

    try {
      await db.partyTracks.update(track.id, { startTimeSec: clamped });
    } catch {
      setErrorMessage('Não foi possível salvar o tempo inicial da música.');
    }
  };

  const handleStartTimeBlur = async (track: PartyTrack) => {
    const rawValue = startTimeDrafts[track.id];
    const maxStart = getMaxStartTime(track.durationSec);
    const parsed = rawValue === undefined ? track.startTimeSec : Number(rawValue);
    const clamped = Number.isFinite(parsed)
      ? Math.max(0, Math.min(maxStart, Math.floor(parsed)))
      : 0;

    setStartTimeDrafts((prev) => {
      const next = { ...prev };
      delete next[track.id];
      return next;
    });

    if (clamped !== track.startTimeSec) {
      setTracks((prev) =>
        prev.map((item) =>
          item.id === track.id ? { ...item, startTimeSec: clamped } : item,
        ),
      );
      try {
        await db.partyTracks.update(track.id, { startTimeSec: clamped });
      } catch {
        setErrorMessage('Não foi possível salvar o tempo inicial da música.');
      }
    }
  };

  const handleTogglePreview = async (track: PartyTrack) => {
    setErrorMessage(null);

    if (previewingTrackId === track.id) {
      previewSeqRef.current += 1;
      audioManager.stopAll();
      setPreviewingTrackId(null);
      return;
    }

    const currentSeq = previewSeqRef.current + 1;
    previewSeqRef.current = currentSeq;

    await audioManager.unlock();
    setPreviewingTrackId(track.id);

    try {
      await audioManager.playPartyTrack(track, PREVIEW_DURATION_SEC, () => {
        if (previewSeqRef.current === currentSeq) {
          setPreviewingTrackId(null);
        }
      });
    } finally {
      if (previewSeqRef.current === currentSeq) {
        setPreviewingTrackId(null);
      }
    }
  };

  const handleRemoveTrack = async (trackId: string) => {
    setErrorMessage(null);

    if (previewingTrackId === trackId) {
      previewSeqRef.current += 1;
      audioManager.stopAll();
      setPreviewingTrackId(null);
    }

    setTracks((prev) => prev.filter((item) => item.id !== trackId));
    setStartTimeDrafts((prev) => {
      if (!(trackId in prev)) return prev;
      const next = { ...prev };
      delete next[trackId];
      return next;
    });

    try {
      await db.partyTracks.delete(trackId);
    } catch {
      setErrorMessage('Não foi possível remover a música.');
      void loadData();
    }
  };

  const handleToggleSfx = () => {
    const nextValue = !settings.soundEffectsEnabled;
    void updateSettings({ soundEffectsEnabled: nextValue });
    if (nextValue) {
      void audioManager.unlock().then(() => {
        audioManager.playSfx('pop');
      });
    }
  };

  if (loading) {
    return (
      <div className="bg-surface rounded-lg border border-outline-variant p-6 shadow-sm">
        <p className="font-body text-body-md text-on-surface-variant">
          Carregando playlist e ajustes...
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-sm border border-error/30 bg-error/10 px-4 py-3 text-body-md text-error"
        >
          <div className="flex items-center gap-2">
            <span
              className="material-symbols-outlined text-xl shrink-0"
              aria-hidden="true"
            >
              error
            </span>
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-label-md font-bold underline cursor-pointer shrink-0"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Card principal: Playlist da Festa & Ajustes */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Playlist da Festa (MP3) */}
        <article className="lg:col-span-7 bg-surface rounded-lg border border-outline-variant p-4 sm:p-6 shadow-sm flex flex-col gap-4">
          <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-body text-title-md text-on-surface">
                Playlist da Festa (MP3)
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Músicas tocadas ao completar as 5 estrelas da rodada
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              multiple
              onChange={(e) => {
                void handleFilesSelected(e);
              }}
              className="hidden"
            />

            <button
              type="button"
              disabled={importing}
              onClick={handleOpenFilePicker}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-primary text-on-primary font-body text-body-md font-bold hover:brightness-105 disabled:opacity-60 transition cursor-pointer shrink-0"
            >
              <span
                className="material-symbols-outlined text-lg"
                aria-hidden="true"
              >
                {importing ? 'hourglass_top' : 'library_music'}
              </span>
              <span>{importing ? 'Importando...' : '+ Adicionar MP3'}</span>
            </button>
          </header>

          {tracks.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center gap-3 rounded-sm border border-dashed border-outline bg-surface-container-low px-5 py-8">
              <div className="w-12 h-12 rounded-full bg-party-purple/15 text-party-purple flex items-center justify-center">
                <span
                  className="material-symbols-outlined icon-filled text-2xl"
                  aria-hidden="true"
                >
                  music_note
                </span>
              </div>
              <div className="max-w-md space-y-1">
                <p className="font-body text-body-lg font-bold text-on-surface">
                  Nenhuma música adicionada ainda
                </p>
                <p className="font-body text-body-md text-on-surface-variant">
                  Enquanto a playlist estiver vazia, a tela de recompensa toca a
                  melodia infantil padrão do aplicativo. Adicione os MP3s
                  favoritos da criança para personalizar a festa!
                </p>
              </div>
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {tracks.map((track) => {
                const isPreviewing = previewingTrackId === track.id;
                const maxStart = getMaxStartTime(track.durationSec);
                const inputValue =
                  startTimeDrafts[track.id] ?? String(track.startTimeSec);

                return (
                  <li
                    key={track.id}
                    className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3.5 rounded-sm border transition-colors ${
                      isPreviewing
                        ? 'bg-primary-container/25 border-primary/40'
                        : 'bg-surface-container-low border-outline-variant'
                    }`}
                  >
                    {/* Título + duração total */}
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`material-symbols-outlined icon-filled text-2xl shrink-0 ${
                          isPreviewing
                            ? 'text-primary animate-pulse'
                            : 'text-party-purple'
                        }`}
                        aria-hidden="true"
                      >
                        {isPreviewing ? 'graphic_eq' : 'music_note'}
                      </span>
                      <div className="min-w-0">
                        <p
                          className="font-body text-body-md font-bold text-on-surface truncate"
                          title={track.title}
                        >
                          {track.title}
                        </p>
                        <p className="font-body text-label-md text-on-surface-variant tabular-nums">
                          Duração: {formatDuration(track.durationSec)}
                        </p>
                      </div>
                    </div>

                    {/* Controles */}
                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
                      <label className="inline-flex items-center gap-2 font-body text-label-md text-on-surface-variant">
                        <span>Iniciar em (seg):</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={maxStart}
                          value={inputValue}
                          onChange={(e) => {
                            void handleStartTimeChange(track, e.target.value);
                          }}
                          onBlur={() => {
                            void handleStartTimeBlur(track);
                          }}
                          aria-label={`Iniciar ${track.title} em segundos`}
                          className="w-16 px-2 py-1 rounded-sm border border-outline-variant bg-surface text-on-surface text-center tabular-nums text-body-md font-bold focus:outline-none focus:border-primary"
                        />
                      </label>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            void handleTogglePreview(track);
                          }}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-sm font-body text-label-md font-bold transition-colors cursor-pointer ${
                            isPreviewing
                              ? 'bg-tertiary-container text-on-tertiary-container hover:brightness-95'
                              : 'bg-primary-container text-on-primary-container hover:brightness-95'
                          }`}
                        >
                          <span
                            className="material-symbols-outlined icon-filled text-base"
                            aria-hidden="true"
                          >
                            {isPreviewing ? 'stop' : 'play_arrow'}
                          </span>
                          <span>{isPreviewing ? 'Parar' : 'Prévia'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            void handleRemoveTrack(track.id);
                          }}
                          aria-label={`Remover ${track.title}`}
                          title="Remover música"
                          className="inline-flex items-center justify-center w-9 h-9 rounded-sm border border-outline-variant bg-surface text-on-surface-variant hover:text-error hover:border-error/40 hover:bg-error/10 transition-colors cursor-pointer"
                        >
                          <span
                            className="material-symbols-outlined text-lg"
                            aria-hidden="true"
                          >
                            delete
                          </span>
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </article>

        {/* Ajustes do Jogo */}
        <article className="lg:col-span-5 bg-surface rounded-lg border border-outline-variant p-4 sm:p-6 shadow-sm flex flex-col gap-5">
          <header>
            <h2 className="font-body text-title-md text-on-surface">
              Ajustes do Jogo
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Personalize o ritmo da festa, dificuldade e sons
            </p>
          </header>

          <div className="flex flex-col gap-5 p-4 rounded-sm bg-surface-container-low border border-outline-variant">
            {/* Duração da Festa */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="party-duration-slider"
                  className="font-body text-body-md font-bold text-on-surface"
                >
                  Duração da Festa
                </label>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-body text-body-md font-bold tabular-nums">
                  {settings.partyDurationSec}s
                </span>
              </div>
              <input
                id="party-duration-slider"
                type="range"
                min={15}
                max={60}
                step={5}
                value={settings.partyDurationSec}
                onChange={(e) => {
                  void updateSettings({
                    partyDurationSec: Number(e.target.value),
                  });
                }}
                className="w-full accent-primary cursor-pointer"
              />
              <div className="flex items-center justify-between text-label-md text-on-surface-variant tabular-nums">
                <span>15s</span>
                <span>30s</span>
                <span>45s</span>
                <span>60s</span>
              </div>
            </div>

            {/* Dificuldade */}
            <div className="flex flex-col gap-2.5 pt-4 border-t border-outline-variant">
              <div>
                <span className="font-body text-body-md font-bold text-on-surface">
                  Dificuldade
                </span>
                <p className="font-body text-label-md text-on-surface-variant font-semibold">
                  Quantidade de opções no jogo “Cadê o X?”
                </p>
              </div>
              <div
                role="group"
                aria-label="Dificuldade"
                className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-surface border border-outline-variant"
              >
                <button
                  type="button"
                  aria-pressed={settings.difficultyCards === 4}
                  onClick={() => {
                    void updateSettings({ difficultyCards: 4 });
                  }}
                  className={`px-3 py-2 rounded-full font-body text-label-md font-bold transition-colors cursor-pointer text-center ${
                    settings.difficultyCards === 4
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  4 cards (Fácil)
                </button>
                <button
                  type="button"
                  aria-pressed={settings.difficultyCards === 6}
                  onClick={() => {
                    void updateSettings({ difficultyCards: 6 });
                  }}
                  className={`px-3 py-2 rounded-full font-body text-label-md font-bold transition-colors cursor-pointer text-center ${
                    settings.difficultyCards === 6
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  6 cards (Avançado)
                </button>
              </div>
            </div>

            {/* Efeitos Sonoros */}
            <div className="flex items-center justify-between gap-4 pt-4 border-t border-outline-variant">
              <div>
                <span
                  id="sfx-switch-label"
                  className="font-body text-body-md font-bold text-on-surface"
                >
                  Efeitos Sonoros
                </span>
                <p className="font-body text-label-md text-on-surface-variant font-semibold">
                  Sons de acerto, bolhas e estrelas durante o jogo
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.soundEffectsEnabled}
                aria-labelledby="sfx-switch-label"
                onClick={handleToggleSfx}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/40 ${
                  settings.soundEffectsEnabled
                    ? 'bg-secondary'
                    : 'bg-outline'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-surface shadow-sm transition-transform ${
                    settings.soundEffectsEnabled
                      ? 'translate-x-6'
                      : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </article>
      </section>
    </div>
  );
}
