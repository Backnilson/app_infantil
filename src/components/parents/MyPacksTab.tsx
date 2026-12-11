import {
  type ChangeEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { db, type Pack, type PackItem } from '../../db/database';
import { audioManager } from '../../services/audioManager';
import { compressImageToBlob } from '../../utils/mediaUtils';
import { ItemMedia } from '../ItemMedia';
import { VoiceRecorder, type VoiceRecordingResult } from './VoiceRecorder';

interface ColorOption {
  token: string;
  label: string;
  swatchClass: string;
  iconBoxClass: string;
  ringClass: string;
}

const COLOR_OPTIONS: ColorOption[] = [
  {
    token: 'coral-orange',
    label: 'Laranja',
    swatchClass: 'bg-coral-orange',
    iconBoxClass: 'bg-tertiary-container text-on-tertiary-container',
    ringClass: 'ring-coral-orange',
  },
  {
    token: 'bright-blue',
    label: 'Azul',
    swatchClass: 'bg-bright-blue',
    iconBoxClass: 'bg-primary-container text-on-primary-container',
    ringClass: 'ring-bright-blue',
  },
  {
    token: 'joy-green',
    label: 'Verde',
    swatchClass: 'bg-joy-green',
    iconBoxClass: 'bg-secondary-container text-on-secondary-container',
    ringClass: 'ring-joy-green',
  },
  {
    token: 'party-purple',
    label: 'Roxo',
    swatchClass: 'bg-party-purple',
    iconBoxClass: 'bg-party-purple/20 text-party-purple-shadow',
    ringClass: 'ring-party-purple',
  },
  {
    token: 'sun-yellow',
    label: 'Amarelo',
    swatchClass: 'bg-sun-yellow',
    iconBoxClass: 'bg-sun-yellow/35 text-on-warning',
    ringClass: 'ring-sun-yellow-shadow',
  },
];

const ICON_OPTIONS = [
  { icon: 'home', label: 'Casa' },
  { icon: 'favorite', label: 'Família' },
  { icon: 'pets', label: 'Pets' },
  { icon: 'toys', label: 'Brinquedos' },
  { icon: 'directions_car', label: 'Passeio' },
  { icon: 'star', label: 'Favoritos' },
];

function getColorOption(token: string): ColorOption {
  return COLOR_OPTIONS.find((c) => c.token === token) ?? COLOR_OPTIONS[0];
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function slugifyPackName(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'pack'}-${suffix}`;
}

export function MyPacksTab() {
  const [packs, setPacks] = useState<Pack[]>([]);
  const [items, setItems] = useState<PackItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const [playingItemId, setPlayingItemId] = useState<string | null>(null);
  const [confirmDeletePackId, setConfirmDeletePackId] = useState<string | null>(null);
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);

  // Create Pack Modal state
  const [isCreatePackOpen, setIsCreatePackOpen] = useState(false);
  const [newPackName, setNewPackName] = useState('');
  const [newPackIcon, setNewPackIcon] = useState(ICON_OPTIONS[0].icon);
  const [newPackColor, setNewPackColor] = useState(COLOR_OPTIONS[0].token);
  const [isSavingPack, setIsSavingPack] = useState(false);

  // Add Item Modal state
  const [addItemTargetPack, setAddItemTargetPack] = useState<Pack | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemPrompt, setItemPrompt] = useState('');
  const [itemPhotoBlob, setItemPhotoBlob] = useState<Blob | null>(null);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [itemRecording, setItemRecording] = useState<VoiceRecordingResult | null>(null);
  const [isSavingItem, setIsSavingItem] = useState(false);

  // Re-record Modal state
  const [rerecordItem, setRerecordItem] = useState<PackItem | null>(null);
  const [rerecordResult, setRerecordResult] = useState<VoiceRecordingResult | null>(null);
  const [isSavingVoice, setIsSavingVoice] = useState(false);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 4500);
  }, []);

  const refreshData = useCallback(async () => {
    const [loadedPacks, loadedItems] = await Promise.all([
      db.packs.orderBy('createdAt').toArray(),
      db.items.orderBy('createdAt').toArray(),
    ]);
    setPacks(loadedPacks);
    setItems(loadedItems);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void refreshData();
    return () => {
      audioManager.stopAll();
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, [refreshData]);

  const customPacks = useMemo(
    () => packs.filter((p) => p.type === 'custom'),
    [packs],
  );

  const defaultPacks = useMemo(
    () => packs.filter((p) => p.type === 'default'),
    [packs],
  );

  const itemsByPackId = useMemo(() => {
    const map = new Map<string, PackItem[]>();
    for (const item of items) {
      const list = map.get(item.packId);
      if (list) {
        list.push(item);
      } else {
        map.set(item.packId, [item]);
      }
    }
    return map;
  }, [items]);

  const visiblePackCount = useMemo(
    () => packs.filter((p) => p.isVisibleInHub).length,
    [packs],
  );

  const handleToggleVisibility = async (pack: Pack) => {
    if (pack.isVisibleInHub && visiblePackCount <= 1) {
      showNotice(
        'Mantenha pelo menos 1 pack visível no Hub para a criança poder jogar.',
      );
      return;
    }

    await db.packs.update(pack.id, { isVisibleInHub: !pack.isVisibleInHub });
    await refreshData();
  };

  const handleDeletePack = async (pack: Pack) => {
    audioManager.stopAll();
    await db.transaction('rw', db.packs, db.items, async () => {
      await db.items.where('packId').equals(pack.id).delete();
      await db.packs.delete(pack.id);

      const remaining = await db.packs.orderBy('createdAt').toArray();
      if (remaining.length > 0 && !remaining.some((p) => p.isVisibleInHub)) {
        await db.packs.update(remaining[0].id, { isVisibleInHub: true });
      }
    });

    setConfirmDeletePackId(null);
    await refreshData();
  };

  const handleDeleteItem = async (pack: Pack, item: PackItem) => {
    audioManager.stopAll();
    await db.transaction('rw', db.packs, db.items, async () => {
      await db.items.delete(item.id);
      const remainingItems = await db.items
        .where('packId')
        .equals(pack.id)
        .sortBy('createdAt');

      const nextCover = remainingItems.length > 0 ? remainingItems[0].image : '';
      await db.packs.update(pack.id, { coverImage: nextCover });
    });

    setConfirmDeleteItemId(null);
    await refreshData();
  };

  const handlePlayItem = async (item: PackItem) => {
    if (playingItemId === item.id) {
      audioManager.stopAll();
      setPlayingItemId(null);
      return;
    }

    setPlayingItemId(item.id);
    await audioManager.unlock();
    await audioManager.playItemPrompt(item);
    setPlayingItemId((current) => (current === item.id ? null : current));
  };

  const openCreatePackModal = () => {
    setNewPackName('');
    setNewPackIcon(ICON_OPTIONS[0].icon);
    setNewPackColor(COLOR_OPTIONS[0].token);
    setIsCreatePackOpen(true);
  };

  const handleCreatePackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newPackName.trim();
    if (!trimmed || isSavingPack) return;

    setIsSavingPack(true);
    try {
      const newPack: Pack = {
        id: generateId('custom'),
        name: trimmed,
        slug: slugifyPackName(trimmed),
        type: 'custom',
        icon: newPackIcon,
        colorToken: newPackColor,
        isVisibleInHub: true,
        coverImage: '',
        createdAt: Date.now(),
      };
      await db.packs.add(newPack);
      setIsCreatePackOpen(false);
      await refreshData();
    } finally {
      setIsSavingPack(false);
    }
  };

  const openAddItemModal = (pack: Pack) => {
    audioManager.stopAll();
    setAddItemTargetPack(pack);
    setItemName('');
    setItemPrompt('');
    setItemPhotoBlob(null);
    setPhotoError(null);
    setItemRecording(null);
  };

  const closeAddItemModal = () => {
    audioManager.stopAll();
    setAddItemTargetPack(null);
    setItemPhotoBlob(null);
    setItemRecording(null);
    setPhotoError(null);
  };

  const handlePhotoSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoError(null);
    setIsCompressingPhoto(true);
    try {
      const compressed = await compressImageToBlob(file);
      setItemPhotoBlob(compressed);
    } catch {
      setPhotoError(
        'Não foi possível processar esta imagem. Tente escolher outra foto.',
      );
      setItemPhotoBlob(null);
    } finally {
      setIsCompressingPhoto(false);
      e.target.value = '';
    }
  };

  const handleAddItemSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!addItemTargetPack || !itemPhotoBlob || isSavingItem) return;

    const trimmedName = itemName.trim();
    if (!trimmedName) return;

    setIsSavingItem(true);
    try {
      const speechPrompt = itemPrompt.trim() || `Cadê o/a ${trimmedName}?`;
      const newItem: PackItem = {
        id: generateId('item'),
        packId: addItemTargetPack.id,
        name: trimmedName,
        speechPrompt,
        image: itemPhotoBlob,
        audioBlob: itemRecording?.blob,
        audioDurationSec: itemRecording?.durationSec,
        createdAt: Date.now(),
      };

      await db.transaction('rw', db.packs, db.items, async () => {
        await db.items.add(newItem);
        const freshPack = await db.packs.get(addItemTargetPack.id);
        if (freshPack && (!freshPack.coverImage || freshPack.coverImage === '')) {
          await db.packs.update(addItemTargetPack.id, {
            coverImage: itemPhotoBlob,
          });
        }
      });

      closeAddItemModal();
      await refreshData();
    } finally {
      setIsSavingItem(false);
    }
  };

  const openRerecordModal = (item: PackItem) => {
    audioManager.stopAll();
    setRerecordItem(item);
    setRerecordResult(
      item.audioBlob
        ? {
            blob: item.audioBlob,
            durationSec: item.audioDurationSec ?? 1.0,
          }
        : null,
    );
  };

  const closeRerecordModal = () => {
    audioManager.stopAll();
    setRerecordItem(null);
    setRerecordResult(null);
  };

  const handleSaveRerecord = async () => {
    if (!rerecordItem || isSavingVoice) return;
    setIsSavingVoice(true);
    try {
      await db.items.update(rerecordItem.id, {
        audioBlob: rerecordResult?.blob,
        audioDurationSec: rerecordResult?.durationSec,
      });
      closeRerecordModal();
      await refreshData();
    } finally {
      setIsSavingVoice(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6 font-body w-full min-w-0">
      {/* Aviso de proteção (ex.: último pack visível) */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-sm bg-tertiary-container border border-warning/40 px-4 py-3 text-on-tertiary-container flex items-center justify-between gap-3 shadow-sm"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="material-symbols-outlined text-xl text-warning shrink-0"
              aria-hidden="true"
            >
              info
            </span>
            <p className="text-body-md font-bold leading-snug">{notice}</p>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Fechar aviso"
            className="p-1 rounded-full hover:bg-on-tertiary-container/10 cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      )}

      {/* Banner Superior */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface rounded-DEFAULT border border-outline-variant p-4 sm:p-6 shadow-sm">
        <div className="min-w-0">
          <h2 className="font-body text-title-md text-on-surface">
            Packs Personalizados (Fotos e Voz)
          </h2>
          <p className="font-body text-body-md text-on-surface-variant mt-1">
            Crie cartões com fotos reais da família ou brinquedos e grave sua própria
            voz para a pergunta.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreatePackModal}
          className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-sm bg-primary text-on-primary font-body text-body-md font-bold hover:brightness-105 active:scale-[0.99] transition cursor-pointer"
        >
          <span className="material-symbols-outlined text-xl" aria-hidden="true">
            add_photo_alternate
          </span>
          <span>+ Novo Pack Personalizado</span>
        </button>
      </section>

      {/* Seção de Packs Personalizados */}
      {isLoading ? (
        <section className="bg-surface rounded-DEFAULT border border-outline-variant p-6 shadow-sm text-center text-on-surface-variant text-body-md">
          Carregando packs...
        </section>
      ) : customPacks.length === 0 ? (
        <section className="bg-surface rounded-DEFAULT border border-dashed border-outline p-6 sm:p-8 shadow-sm flex flex-col items-center text-center gap-3">
          <div className="w-14 h-14 rounded-full bg-tertiary-container text-on-tertiary-container flex items-center justify-center">
            <span
              className="material-symbols-outlined text-3xl icon-filled"
              aria-hidden="true"
            >
              photo_camera_front
            </span>
          </div>
          <div className="max-w-md">
            <h3 className="font-body text-title-md text-on-surface">
              Nenhum pack personalizado ainda
            </h3>
            <p className="font-body text-body-md text-on-surface-variant mt-1">
              Monte um pack como &ldquo;Família e Casa&rdquo; com fotos do Papai, da
              Mamãe, dos avós ou dos brinquedos favoritos.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreatePackModal}
            className="mt-1 inline-flex items-center gap-2 px-5 py-2.5 rounded-sm bg-primary-container text-on-primary-container font-body text-body-md font-bold hover:brightness-95 transition cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              add_circle
            </span>
            <span>Criar meu primeiro pack</span>
          </button>
        </section>
      ) : (
        customPacks.map((pack) => {
          const packItems = itemsByPackId.get(pack.id) ?? [];
          const color = getColorOption(pack.colorToken);
          const recordedCount = packItems.filter((i) => Boolean(i.audioBlob)).length;
          const isConfirmingDelete = confirmDeletePackId === pack.id;

          return (
            <section
              key={pack.id}
              className="bg-surface rounded-DEFAULT border border-outline-variant p-4 sm:p-6 shadow-sm flex flex-col gap-4"
            >
              <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-sm ${color.iconBoxClass} flex items-center justify-center shrink-0`}
                  >
                    <span
                      className="material-symbols-outlined text-2xl icon-filled"
                      aria-hidden="true"
                    >
                      {pack.icon || 'home'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-body text-title-md text-on-surface truncate">
                      {pack.name}
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                      {packItems.length === 0
                        ? 'Nenhum item ainda'
                        : `${packItems.length} ${packItems.length === 1 ? 'item' : 'itens'}${
                            recordedCount > 0
                              ? ` · ${recordedCount} com voz gravada`
                              : ''
                          }`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant cursor-pointer select-none">
                    <span
                      className={`font-body text-label-md ${
                        pack.isVisibleInHub
                          ? 'text-secondary'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {pack.isVisibleInHub ? 'Ativo no Hub' : 'Oculto no Hub'}
                    </span>
                    <input
                      type="checkbox"
                      checked={pack.isVisibleInHub}
                      onChange={() => void handleToggleVisibility(pack)}
                      aria-label={`Visibilidade de ${pack.name} no Hub`}
                      className="sr-only peer"
                    />
                    <span
                      aria-hidden="true"
                      className={`relative w-10 h-5 rounded-full transition-colors ${
                        pack.isVisibleInHub ? 'bg-secondary' : 'bg-outline'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-surface shadow-sm transition-transform ${
                          pack.isVisibleInHub ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </label>

                  {isConfirmingDelete ? (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-error/10 border border-error/30">
                      <span className="text-xs font-bold text-error">Excluir pack?</span>
                      <button
                        type="button"
                        onClick={() => void handleDeletePack(pack)}
                        className="px-2.5 py-1 rounded-sm bg-error text-on-primary text-xs font-bold hover:brightness-105 cursor-pointer"
                      >
                        Sim
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePackId(null)}
                        className="px-2 py-1 rounded-sm bg-surface border border-outline-variant text-on-surface-variant text-xs font-bold hover:bg-surface-container cursor-pointer"
                      >
                        Não
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePackId(pack.id)}
                      aria-label={`Excluir pack ${pack.name}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm border border-outline-variant text-on-surface-variant hover:text-error hover:border-error/40 hover:bg-error/5 font-body text-label-md transition-colors cursor-pointer"
                    >
                      <span
                        className="material-symbols-outlined text-base"
                        aria-hidden="true"
                      >
                        delete
                      </span>
                      <span className="hidden sm:inline">Excluir</span>
                    </button>
                  )}
                </div>
              </header>

              {/* Grid de Itens do Pack Personalizado */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 items-stretch">
                {packItems.map((item) => {
                  const isPlaying = playingItemId === item.id;
                  const isConfirmingItemDelete = confirmDeleteItemId === item.id;

                  return (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between gap-3 p-4 rounded-sm bg-surface-container-low border border-outline-variant min-w-0"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-14 h-14 rounded-sm overflow-hidden bg-surface border border-outline-variant shrink-0 flex items-center justify-center">
                          <ItemMedia
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <h4 className="font-body text-body-lg text-on-surface truncate">
                            {item.name}
                          </h4>
                          {item.audioBlob ? (
                            <p className="font-body text-label-md text-on-surface-variant tabular-nums mt-0.5">
                              Áudio: {(item.audioDurationSec ?? 0).toFixed(1)}s
                            </p>
                          ) : (
                            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-surface-variant text-on-surface-variant font-body text-xs font-bold">
                              Voz padrão TTS
                            </span>
                          )}
                        </div>

                        {!isConfirmingItemDelete && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteItemId(item.id)}
                            aria-label={`Excluir ${item.name}`}
                            className="p-1 rounded-sm text-on-surface-variant/70 hover:text-error hover:bg-error/10 transition-colors cursor-pointer shrink-0"
                          >
                            <span
                              className="material-symbols-outlined text-lg"
                              aria-hidden="true"
                            >
                              delete
                            </span>
                          </button>
                        )}
                      </div>

                      {isConfirmingItemDelete ? (
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant">
                          <span className="text-xs font-bold text-error">
                            Remover item?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleDeleteItem(pack, item)}
                              className="px-2.5 py-1 rounded-sm bg-error text-on-primary text-xs font-bold cursor-pointer"
                            >
                              Sim
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteItemId(null)}
                              className="px-2.5 py-1 rounded-sm bg-surface border border-outline-variant text-on-surface-variant text-xs font-bold cursor-pointer"
                            >
                              Não
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant">
                          <button
                            type="button"
                            onClick={() => void handlePlayItem(item)}
                            className={`inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-sm font-body text-label-md font-bold transition-colors cursor-pointer ${
                              isPlaying
                                ? 'bg-primary text-on-primary'
                                : 'bg-primary-container text-on-primary-container hover:brightness-95'
                            }`}
                          >
                            <span
                              className="material-symbols-outlined text-base icon-filled"
                              aria-hidden="true"
                            >
                              {isPlaying ? 'stop' : 'volume_up'}
                            </span>
                            <span>{isPlaying ? 'Parar' : 'Ouvir'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openRerecordModal(item)}
                            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-sm bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-container font-body text-label-md font-bold transition-colors cursor-pointer"
                          >
                            <span
                              className="material-symbols-outlined text-base"
                              aria-hidden="true"
                            >
                              mic
                            </span>
                            <span>Regravar</span>
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}

                {/* Card tracejado + Adicionar Foto e Voz */}
                <button
                  type="button"
                  onClick={() => openAddItemModal(pack)}
                  className="flex flex-col items-center justify-center gap-2 p-4 min-h-[124px] rounded-sm bg-surface border-2 border-dashed border-outline text-primary hover:bg-primary-container/50 transition-colors cursor-pointer"
                >
                  <span
                    className="material-symbols-outlined text-3xl"
                    aria-hidden="true"
                  >
                    add_circle
                  </span>
                  <span className="font-body text-body-md font-bold text-center">
                    + Adicionar Foto e Voz
                  </span>
                </button>
              </div>
            </section>
          );
        })
      )}

      {/* Seção de Packs Padrão do App */}
      <section className="bg-surface rounded-DEFAULT border border-outline-variant p-4 sm:p-6 shadow-sm flex flex-col gap-4">
        <header>
          <h3 className="font-body text-title-md text-on-surface">
            Packs Padrão do App
          </h3>
          <p className="font-body text-body-md text-on-surface-variant mt-0.5">
            Escolha quais temas aparecem no Hub Inicial para a criança
          </p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          {defaultPacks.map((pack) => {
            const count = (itemsByPackId.get(pack.id) ?? []).length;
            const isLastVisible = pack.isVisibleInHub && visiblePackCount <= 1;

            return (
              <article
                key={pack.id}
                className="flex flex-col justify-between gap-4 p-4 rounded-sm bg-surface-container-low border border-outline-variant min-w-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-14 h-14 rounded-sm bg-surface border border-outline-variant shrink-0 overflow-hidden flex items-center justify-center p-1">
                    {pack.coverImage ? (
                      <ItemMedia
                        src={pack.coverImage}
                        alt={`Pack ${pack.name}`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span
                        className="material-symbols-outlined text-2xl text-primary icon-filled"
                        aria-hidden="true"
                      >
                        {pack.icon || 'category'}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-body text-body-lg text-on-surface truncate">
                      {pack.name}
                    </h4>
                    <p className="font-body text-label-md text-on-surface-variant tabular-nums">
                      {count} {count === 1 ? 'item' : 'itens'}
                    </p>
                  </div>
                </div>

                <label
                  title={
                    isLastVisible
                      ? 'Mantenha pelo menos 1 pack visível no Hub'
                      : undefined
                  }
                  className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant cursor-pointer select-none"
                >
                  <span className="font-body text-label-md text-on-surface-variant">
                    Visível no Hub
                  </span>
                  <input
                    type="checkbox"
                    checked={pack.isVisibleInHub}
                    onChange={() => void handleToggleVisibility(pack)}
                    aria-label={`Deixar ${pack.name} visível no Hub`}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ${
                      pack.isVisibleInHub ? 'bg-primary' : 'bg-outline'
                    } ${isLastVisible ? 'opacity-75' : ''}`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-surface shadow-sm transition-transform ${
                        pack.isVisibleInHub ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </label>
              </article>
            );
          })}
        </div>
      </section>

      {/* Modal: + Novo Pack Personalizado */}
      {isCreatePackOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-create-pack-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCreatePackOpen(false);
          }}
        >
          <div className="w-full max-w-md bg-surface rounded-DEFAULT border border-outline-variant shadow-lg p-5 sm:p-6 my-auto">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3
                id="modal-create-pack-title"
                className="font-body text-title-md text-on-surface"
              >
                Novo Pack Personalizado
              </h3>
              <button
                type="button"
                onClick={() => setIsCreatePackOpen(false)}
                aria-label="Fechar modal"
                className="p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-xl" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form
              onSubmit={(e) => void handleCreatePackSubmit(e)}
              className="flex flex-col gap-4"
            >
              <div>
                <label
                  htmlFor="new-pack-name"
                  className="block font-body text-body-md font-bold text-on-surface mb-1.5"
                >
                  Nome do Pack
                </label>
                <input
                  id="new-pack-name"
                  type="text"
                  required
                  maxLength={40}
                  value={newPackName}
                  onChange={(e) => setNewPackName(e.target.value)}
                  placeholder="Ex.: Família e Casa"
                  className="w-full px-3.5 py-2.5 rounded-sm border border-outline bg-surface text-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <span className="block font-body text-body-md font-bold text-on-surface mb-1.5">
                  Ícone
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {ICON_OPTIONS.map((opt) => {
                    const selected = newPackIcon === opt.icon;
                    return (
                      <button
                        key={opt.icon}
                        type="button"
                        onClick={() => setNewPackIcon(opt.icon)}
                        aria-label={opt.label}
                        aria-pressed={selected}
                        className={`flex flex-col items-center justify-center gap-1 p-2.5 rounded-sm border transition cursor-pointer ${
                          selected
                            ? 'border-primary bg-primary-container text-on-primary-container ring-2 ring-primary/30'
                            : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                        }`}
                      >
                        <span
                          className="material-symbols-outlined text-2xl icon-filled"
                          aria-hidden="true"
                        >
                          {opt.icon}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block font-body text-body-md font-bold text-on-surface mb-1.5">
                  Cor do Tema
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {COLOR_OPTIONS.map((opt) => {
                    const selected = newPackColor === opt.token;
                    return (
                      <button
                        key={opt.token}
                        type="button"
                        onClick={() => setNewPackColor(opt.token)}
                        aria-label={opt.label}
                        aria-pressed={selected}
                        className={`w-10 h-10 rounded-full ${opt.swatchClass} flex items-center justify-center transition cursor-pointer ${
                          selected
                            ? `ring-4 ring-offset-2 ${opt.ringClass} scale-105`
                            : 'opacity-85 hover:opacity-100'
                        }`}
                      >
                        {selected && (
                          <span
                            className="material-symbols-outlined text-xl text-on-primary drop-shadow"
                            aria-hidden="true"
                          >
                            check
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreatePackOpen(false)}
                  className="px-4 py-2.5 rounded-sm bg-surface-container text-on-surface font-body text-body-md font-bold hover:bg-surface-variant cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!newPackName.trim() || isSavingPack}
                  className="px-5 py-2.5 rounded-sm bg-primary text-on-primary font-body text-body-md font-bold hover:brightness-105 disabled:opacity-50 cursor-pointer"
                >
                  {isSavingPack ? 'Criando...' : 'Criar Pack'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: + Adicionar Foto e Voz */}
      {addItemTargetPack && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-add-item-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeAddItemModal();
          }}
        >
          <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-surface rounded-DEFAULT border border-outline-variant shadow-lg p-5 sm:p-6 my-auto">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="min-w-0">
                <h3
                  id="modal-add-item-title"
                  className="font-body text-title-md text-on-surface truncate"
                >
                  Adicionar Foto e Voz
                </h3>
                <p className="font-body text-label-md text-on-surface-variant truncate">
                  Pack: {addItemTargetPack.name}
                </p>
              </div>
              <button
                type="button"
                onClick={closeAddItemModal}
                aria-label="Fechar modal"
                className="p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-xl" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form
              onSubmit={(e) => void handleAddItemSubmit(e)}
              className="flex flex-col gap-4"
            >
              {/* Upload de Foto */}
              <div>
                <span className="block font-body text-body-md font-bold text-on-surface mb-1.5">
                  Foto do Item
                </span>
                <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-sm bg-surface-container-low border border-outline-variant">
                  <div className="w-24 h-24 rounded-sm bg-surface border border-outline-variant overflow-hidden flex items-center justify-center shrink-0">
                    {isCompressingPhoto ? (
                      <span className="text-xs font-bold text-on-surface-variant text-center px-2">
                        Otimizando...
                      </span>
                    ) : itemPhotoBlob ? (
                      <ItemMedia
                        src={itemPhotoBlob}
                        alt="Prévia da foto"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span
                        className="material-symbols-outlined text-4xl text-outline"
                        aria-hidden="true"
                      >
                        photo_camera
                      </span>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 w-full sm:w-auto flex-1">
                    <label className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-sm bg-primary-container text-on-primary-container font-body text-body-md font-bold hover:brightness-95 transition cursor-pointer">
                      <span
                        className="material-symbols-outlined text-lg"
                        aria-hidden="true"
                      >
                        upload
                      </span>
                      <span>
                        {itemPhotoBlob ? 'Trocar Foto' : 'Escolher Foto / Câmera'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handlePhotoSelected(e)}
                        className="sr-only"
                      />
                    </label>
                    <p className="text-xs text-on-surface-variant">
                      A imagem é redimensionada automaticamente para economizar espaço
                      no aparelho.
                    </p>
                  </div>
                </div>
                {photoError && (
                  <p role="alert" className="text-xs font-bold text-error mt-1.5">
                    {photoError}
                  </p>
                )}
              </div>

              {/* Nome */}
              <div>
                <label
                  htmlFor="new-item-name"
                  className="block font-body text-body-md font-bold text-on-surface mb-1.5"
                >
                  Nome
                </label>
                <input
                  id="new-item-name"
                  type="text"
                  required
                  maxLength={40}
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Ex.: Papai, Vovó Maria, Bola"
                  className="w-full px-3.5 py-2.5 rounded-sm border border-outline bg-surface text-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Frase de Pergunta */}
              <div>
                <label
                  htmlFor="new-item-prompt"
                  className="block font-body text-body-md font-bold text-on-surface mb-1.5"
                >
                  Frase de Pergunta (opcional)
                </label>
                <input
                  id="new-item-prompt"
                  type="text"
                  maxLength={80}
                  value={itemPrompt}
                  onChange={(e) => setItemPrompt(e.target.value)}
                  placeholder={
                    itemName.trim()
                      ? `Cadê o/a ${itemName.trim()}?`
                      : 'Ex.: Cadê o Papai?'
                  }
                  className="w-full px-3.5 py-2.5 rounded-sm border border-outline bg-surface text-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Gravador de Voz */}
              <VoiceRecorder value={itemRecording} onChange={setItemRecording} />

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeAddItemModal}
                  className="px-4 py-2.5 rounded-sm bg-surface-container text-on-surface font-body text-body-md font-bold hover:bg-surface-variant cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={
                    !itemPhotoBlob ||
                    !itemName.trim() ||
                    isCompressingPhoto ||
                    isSavingItem
                  }
                  className="px-5 py-2.5 rounded-sm bg-primary text-on-primary font-body text-body-md font-bold hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSavingItem ? 'Salvando...' : 'Salvar Cartão'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Regravar Voz */}
      {rerecordItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-rerecord-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeRerecordModal();
          }}
        >
          <div className="w-full max-w-md bg-surface rounded-DEFAULT border border-outline-variant shadow-lg p-5 sm:p-6 my-auto flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-sm overflow-hidden bg-surface-container-low border border-outline-variant shrink-0">
                  <ItemMedia
                    src={rerecordItem.image}
                    alt={rerecordItem.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h3
                    id="modal-rerecord-title"
                    className="font-body text-title-md text-on-surface truncate"
                  >
                    Voz de {rerecordItem.name}
                  </h3>
                  <p className="font-body text-label-md text-on-surface-variant truncate">
                    {rerecordItem.speechPrompt}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeRerecordModal}
                aria-label="Fechar modal"
                className="p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-xl" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <VoiceRecorder value={rerecordResult} onChange={setRerecordResult} />

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeRerecordModal}
                className="px-4 py-2.5 rounded-sm bg-surface-container text-on-surface font-body text-body-md font-bold hover:bg-surface-variant cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleSaveRerecord()}
                disabled={isSavingVoice}
                className="px-5 py-2.5 rounded-sm bg-primary text-on-primary font-body text-body-md font-bold hover:brightness-105 disabled:opacity-50 cursor-pointer"
              >
                {isSavingVoice ? 'Salvando...' : 'Salvar Voz'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
