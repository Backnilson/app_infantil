import { useEffect, useState } from 'react';
import {
  db,
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type Pack,
  type PackItem,
  type PartySession,
  type PlayEvent,
} from '../../db/database';
import { ItemMedia } from '../ItemMedia';

export interface AnalyticsTabProps {
  onGoToSettings: () => void;
}

interface PackMasteryRow {
  pack: Pack;
  totalPlays: number;
  accuracyPct: number | null;
}

interface ReinforceItemRow {
  item: PackItem;
  packName: string;
  totalPlays: number;
  accuracyRatio: number;
  accuracyPct: number;
  avgAttempts: number;
}

interface AnalyticsSnapshot {
  daysPlayed7d: number;
  partySessionsCount: number;
  overallAccuracyPct: number | null;
  totalPlayEvents: number;
  packMastery: PackMasteryRow[];
  topReinforce: ReinforceItemRow[];
  partyTracksCount: number;
  settings: AppSettings;
}

const PACK_ICON_COLOR_MAP: Record<string, string> = {
  'joy-green': 'text-secondary',
  'bright-blue': 'text-bright-blue',
  'sun-yellow': 'text-warning',
  'coral-orange': 'text-coral-orange',
  'party-purple': 'text-party-purple',
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
};

function getPackIconColorClass(colorToken: string): string {
  return PACK_ICON_COLOR_MAP[colorToken] ?? 'text-primary';
}

function getLocalDayKey(timestamp: number): string {
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function computeDaysPlayedLast7Days(
  playEvents: PlayEvent[],
  partySessions: PartySession[],
): number {
  const now = new Date();
  const startOfWindow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 6,
    0,
    0,
    0,
    0,
  ).getTime();
  const endOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0,
  ).getTime();

  const distinctDays = new Set<string>();

  for (const ev of playEvents) {
    if (ev.timestamp >= startOfWindow && ev.timestamp < endOfToday) {
      distinctDays.add(getLocalDayKey(ev.timestamp));
    }
  }

  for (const session of partySessions) {
    if (session.timestamp >= startOfWindow && session.timestamp < endOfToday) {
      distinctDays.add(getLocalDayKey(session.timestamp));
    }
  }

  return Math.min(7, distinctDays.size);
}

function getMasteryStatus(accuracyPct: number | null): {
  label: string;
  badgeClass: string;
  barClass: string;
} {
  if (accuracyPct === null) {
    return {
      label: 'Ainda não jogado',
      badgeClass: 'bg-surface-container text-on-surface-variant',
      barClass: 'bg-outline-variant',
    };
  }
  if (accuracyPct >= 85) {
    return {
      label: 'Dominado — pode subir nível',
      badgeClass: 'bg-secondary-container text-secondary',
      barClass: 'bg-joy-green',
    };
  }
  if (accuracyPct >= 65) {
    return {
      label: 'Evoluindo bem',
      badgeClass: 'bg-sun-yellow/25 text-on-surface',
      barClass: 'bg-sun-yellow',
    };
  }
  return {
    label: 'Em descoberta',
    badgeClass: 'bg-primary-container text-on-primary-container',
    barClass: 'bg-bright-blue',
  };
}

function buildSnapshot(
  playEvents: PlayEvent[],
  partySessions: PartySession[],
  packs: Pack[],
  items: PackItem[],
  partyTracksCount: number,
  settings: AppSettings,
): AnalyticsSnapshot {
  const daysPlayed7d = computeDaysPlayedLast7Days(playEvents, partySessions);
  const partySessionsCount = partySessions.length;
  const totalPlayEvents = playEvents.length;

  let totalCorrect = 0;
  const packStats = new Map<string, { total: number; correct: number }>();
  const itemStats = new Map<
    string,
    { total: number; correct: number; totalAttempts: number }
  >();

  for (const ev of playEvents) {
    if (ev.isCorrect) {
      totalCorrect += 1;
    }

    const pStat = packStats.get(ev.packId) ?? { total: 0, correct: 0 };
    pStat.total += 1;
    if (ev.isCorrect) {
      pStat.correct += 1;
    }
    packStats.set(ev.packId, pStat);

    const iStat = itemStats.get(ev.itemId) ?? {
      total: 0,
      correct: 0,
      totalAttempts: 0,
    };
    iStat.total += 1;
    if (ev.isCorrect) {
      iStat.correct += 1;
    }
    iStat.totalAttempts += ev.attempts;
    itemStats.set(ev.itemId, iStat);
  }

  const overallAccuracyPct =
    totalPlayEvents > 0
      ? Math.round((totalCorrect / totalPlayEvents) * 100)
      : null;

  const packById = new Map<string, Pack>();
  for (const pack of packs) {
    packById.set(pack.id, pack);
  }

  const packMastery: PackMasteryRow[] = packs.map((pack) => {
    const stat = packStats.get(pack.id);
    if (!stat || stat.total === 0) {
      return {
        pack,
        totalPlays: 0,
        accuracyPct: null,
      };
    }
    return {
      pack,
      totalPlays: stat.total,
      accuracyPct: Math.round((stat.correct / stat.total) * 100),
    };
  });

  const itemById = new Map<string, PackItem>();
  for (const item of items) {
    itemById.set(item.id, item);
  }

  const reinforceCandidates: ReinforceItemRow[] = [];
  for (const [itemId, stat] of itemStats.entries()) {
    const item = itemById.get(itemId);
    if (!item || stat.total === 0) {
      continue;
    }
    const accuracyRatio = stat.correct / stat.total;
    const avgAttempts = stat.totalAttempts / stat.total;
    const packName = packById.get(item.packId)?.name ?? 'Tema';

    reinforceCandidates.push({
      item,
      packName,
      totalPlays: stat.total,
      accuracyRatio,
      accuracyPct: Math.round(accuracyRatio * 100),
      avgAttempts,
    });
  }

  reinforceCandidates.sort((a, b) => {
    if (a.accuracyRatio !== b.accuracyRatio) {
      return a.accuracyRatio - b.accuracyRatio;
    }
    if (a.avgAttempts !== b.avgAttempts) {
      return b.avgAttempts - a.avgAttempts;
    }
    return a.item.name.localeCompare(b.item.name, 'pt-BR');
  });

  return {
    daysPlayed7d,
    partySessionsCount,
    overallAccuracyPct,
    totalPlayEvents,
    packMastery,
    topReinforce: reinforceCandidates.slice(0, 3),
    partyTracksCount,
    settings,
  };
}

export function AnalyticsTab({ onGoToSettings }: AnalyticsTabProps) {
  const [snapshot, setSnapshot] = useState<AnalyticsSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadAnalytics() {
      try {
        const [
          playEvents,
          partySessions,
          packs,
          items,
          partyTracksCount,
          storedSettings,
        ] = await Promise.all([
          db.playEvents.toArray(),
          db.partySessions.toArray(),
          db.packs.orderBy('createdAt').toArray(),
          db.items.toArray(),
          db.partyTracks.count(),
          db.settings.get('app_settings'),
        ]);

        if (cancelled) {
          return;
        }

        const settings: AppSettings = storedSettings ?? DEFAULT_APP_SETTINGS;
        setSnapshot(
          buildSnapshot(
            playEvents,
            partySessions,
            packs,
            items,
            partyTracksCount,
            settings,
          ),
        );
      } catch (error) {
        console.error('Erro ao carregar dados do Painel dos Pais:', error);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadAnalytics();

    return () => {
      cancelled = true;
    };
  }, []);

  if (isLoading || !snapshot) {
    return (
      <div className="font-body flex flex-col gap-5" aria-busy="true">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="bg-surface rounded border border-outline-variant p-5 sm:p-6 shadow-sm h-28 animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 bg-surface rounded border border-outline-variant p-5 sm:p-6 shadow-sm h-64 animate-pulse" />
          <div className="lg:col-span-4 bg-surface rounded border border-outline-variant p-5 sm:p-6 shadow-sm h-64 animate-pulse" />
        </div>
      </div>
    );
  }

  const tracksLabel =
    snapshot.partyTracksCount === 1
      ? '1 música MP3'
      : `${snapshot.partyTracksCount} músicas MP3`;

  return (
    <div className="font-body flex flex-col gap-5 w-full min-w-0">
      {/* Linha de KPIs */}
      <section
        aria-label="Resumo de desempenho"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        <article className="bg-surface rounded border border-outline-variant p-5 sm:p-6 shadow-sm flex items-center justify-between gap-3 min-w-0">
          <div className="min-w-0">
            <p className="font-body text-body-md text-on-surface-variant">
              Dias Jogados (7d)
            </p>
            <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-1">
              {snapshot.daysPlayed7d} / 7
            </p>
          </div>
          <div className="w-12 h-12 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <span
              className="material-symbols-outlined icon-filled text-2xl"
              aria-hidden="true"
            >
              calendar_today
            </span>
          </div>
        </article>

        <article className="bg-surface rounded border border-outline-variant p-5 sm:p-6 shadow-sm flex items-center justify-between gap-3 min-w-0">
          <div className="min-w-0">
            <p className="font-body text-body-md text-on-surface-variant">
              Festas Musicais
            </p>
            <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-1">
              {snapshot.partySessionsCount}
            </p>
          </div>
          <div className="w-12 h-12 rounded bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0">
            <span
              className="material-symbols-outlined icon-filled text-2xl"
              aria-hidden="true"
            >
              celebration
            </span>
          </div>
        </article>

        <article className="bg-surface rounded border border-outline-variant p-5 sm:p-6 shadow-sm flex items-center justify-between gap-3 min-w-0">
          <div className="min-w-0">
            <p className="font-body text-body-md text-on-surface-variant">
              Taxa Média de Acerto
            </p>
            <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-1">
              {snapshot.overallAccuracyPct !== null
                ? `${snapshot.overallAccuracyPct}%`
                : '—'}
            </p>
          </div>
          <div className="w-12 h-12 rounded bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <span
              className="material-symbols-outlined icon-filled text-2xl"
              aria-hidden="true"
            >
              trending_up
            </span>
          </div>
        </article>
      </section>

      {/* Seção Analítica: Domínio por Tema (8 cols) + Top 3 para Reforçar (4 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Domínio por Tema */}
        <article className="lg:col-span-8 bg-surface rounded border border-outline-variant p-5 sm:p-6 shadow-sm flex flex-col gap-5 min-w-0">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-body text-title-md text-on-surface">
                Domínio por Tema
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Acertos de primeira por pack de atividades
              </p>
            </div>
            <span className="font-body text-label-md text-on-surface-variant tabular-nums">
              {snapshot.totalPlayEvents === 0
                ? 'Sem rodadas ainda'
                : snapshot.totalPlayEvents === 1
                  ? '1 rodada registrada'
                  : `${snapshot.totalPlayEvents} rodadas registradas`}
            </span>
          </header>

          {snapshot.packMastery.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-8 px-4 rounded-sm bg-surface-container-low border border-outline-variant">
              <span
                className="material-symbols-outlined text-3xl text-on-surface-variant mb-2"
                aria-hidden="true"
              >
                auto_awesome
              </span>
              <p className="font-body text-body-lg text-on-surface">
                Nenhum tema encontrado
              </p>
              <p className="font-body text-body-md text-on-surface-variant mt-1">
                Crie um pack personalizado ou ative os temas padrão para
                acompanhar o progresso.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {snapshot.packMastery.map(({ pack, accuracyPct }) => {
                const status = getMasteryStatus(accuracyPct);
                const progressWidth =
                  accuracyPct !== null ? Math.max(0, Math.min(100, accuracyPct)) : 0;

                return (
                  <div key={pack.id} className="flex flex-col gap-2 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`material-symbols-outlined icon-filled text-xl shrink-0 ${getPackIconColorClass(pack.colorToken)}`}
                          aria-hidden="true"
                        >
                          {pack.icon || 'category'}
                        </span>
                        <span className="font-body text-body-lg text-on-surface truncate">
                          {pack.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full font-body text-label-md ${status.badgeClass}`}
                        >
                          {status.label}
                        </span>
                        <span className="font-body text-body-lg font-bold text-on-surface tabular-nums min-w-[3rem] text-right">
                          {accuracyPct !== null ? `${accuracyPct}%` : '—'}
                        </span>
                      </div>
                    </div>

                    <div
                      className="h-3.5 w-full rounded-full bg-surface-container overflow-hidden"
                      role="progressbar"
                      aria-label={`Domínio em ${pack.name}`}
                      aria-valuenow={accuracyPct ?? 0}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${status.barClass}`}
                        style={{ width: `${progressWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        {/* Top 3 para Reforçar */}
        <article className="lg:col-span-4 bg-surface rounded border border-outline-variant p-5 sm:p-6 shadow-sm flex flex-col gap-4 min-w-0">
          <header>
            <h2 className="font-body text-title-md text-on-surface">
              Top 3 para Reforçar
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Itens com menor taxa de acerto
            </p>
          </header>

          {snapshot.topReinforce.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4 rounded-sm bg-surface-container-low border border-outline-variant">
              <div className="w-12 h-12 rounded-full bg-primary-container/60 text-primary flex items-center justify-center mb-3">
                <span
                  className="material-symbols-outlined icon-filled text-2xl"
                  aria-hidden="true"
                >
                  school
                </span>
              </div>
              <p className="font-body text-body-lg text-on-surface">
                Ainda sem dados de reforço
              </p>
              <p className="font-body text-body-md text-on-surface-variant mt-1">
                Assim que a criança jogar algumas rodadas, os itens que pedem
                mais atenção aparecerão aqui.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {snapshot.topReinforce.map((entry) => (
                <li
                  key={entry.item.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-sm bg-surface-container-low border border-outline-variant min-w-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-sm bg-surface border border-outline-variant p-1 flex items-center justify-center shrink-0 overflow-hidden">
                      <ItemMedia
                        src={entry.item.image}
                        alt={entry.item.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-body text-body-lg text-on-surface truncate">
                        {entry.item.name}
                      </p>
                      <p className="font-body text-label-md text-on-surface-variant truncate">
                        {entry.packName}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-surface border border-outline-variant font-body text-label-md text-on-surface tabular-nums shrink-0">
                    {entry.accuracyPct}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      {/* Atalho Inferior para Aba 3 */}
      <section aria-label="Atalho para Playlist da Festa e Ajustes">
        <button
          type="button"
          onClick={onGoToSettings}
          className="w-full text-left bg-surface rounded border border-outline-variant p-5 sm:p-6 shadow-sm hover:border-primary/40 hover:bg-surface-container-low/60 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0"
        >
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <span
                className="material-symbols-outlined icon-filled text-2xl"
                aria-hidden="true"
              >
                tune
              </span>
            </div>
            <div className="min-w-0">
              <h2 className="font-body text-title-md text-on-surface">
                Gerenciar Playlist da Festa &amp; Ajustes
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 font-body text-body-md text-on-surface-variant">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <span
                    className="material-symbols-outlined icon-filled text-base text-party-purple"
                    aria-hidden="true"
                  >
                    music_note
                  </span>
                  {tracksLabel}
                </span>
                <span aria-hidden="true" className="text-outline">
                  •
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <span
                    className="material-symbols-outlined text-base text-primary"
                    aria-hidden="true"
                  >
                    timer
                  </span>
                  Festa de {snapshot.settings.partyDurationSec}s
                </span>
                <span aria-hidden="true" className="text-outline">
                  •
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <span
                    className="material-symbols-outlined text-base text-secondary"
                    aria-hidden="true"
                  >
                    grid_view
                  </span>
                  {snapshot.settings.difficultyCards} cards
                </span>
              </div>
            </div>
          </div>

          <span className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-sm bg-primary-container text-on-primary-container font-body text-body-md font-bold shrink-0 self-start sm:self-center">
            <span>Abrir ajustes</span>
            <span
              className="material-symbols-outlined text-lg"
              aria-hidden="true"
            >
              arrow_forward
            </span>
          </span>
        </button>
      </section>
    </div>
  );
}
