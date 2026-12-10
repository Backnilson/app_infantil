import Dexie, { type Table } from 'dexie';

export type PackType = 'default' | 'custom';
export type GameMode = 'find' | 'shadow';

export interface Pack {
  id: string;
  name: string;
  slug: string;
  type: PackType;
  icon: string;
  colorToken: string;
  isVisibleInHub: boolean;
  coverImage: string | Blob;
  createdAt: number;
}

export interface PackItem {
  id: string;
  packId: string;
  name: string;
  nameEn?: string;
  speechPrompt: string;
  speechPromptEn?: string;
  image: string | Blob;
  audioBlob?: Blob;
  audioDurationSec?: number;
  createdAt: number;
}

export interface PartyTrack {
  id: string;
  title: string;
  audioBlob: Blob;
  startTimeSec: number;
  durationSec: number;
  createdAt: number;
}

export interface PlayEvent {
  id: string;
  itemId: string;
  packId: string;
  gameMode: GameMode;
  isCorrect: boolean;
  attempts: number;
  timestamp: number;
}

export interface PartySession {
  id: string;
  packId: string;
  timestamp: number;
}

export interface AppSettings {
  id: 'app_settings';
  difficultyCards: 4 | 6;
  partyDurationSec: number;
  soundEffectsEnabled: boolean;
  language?: 'pt-BR' | 'en-US';
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  id: 'app_settings',
  difficultyCards: 4,
  partyDurationSec: 30,
  soundEffectsEnabled: true,
  language: 'pt-BR',
};

export class MundoDivertidoDB extends Dexie {
  packs!: Table<Pack, string>;
  items!: Table<PackItem, string>;
  partyTracks!: Table<PartyTrack, string>;
  playEvents!: Table<PlayEvent, string>;
  partySessions!: Table<PartySession, string>;
  settings!: Table<AppSettings, 'app_settings'>;

  constructor() {
    super('MundoDivertidoDB');

    this.version(1).stores({
      packs: 'id, slug, type, isVisibleInHub, createdAt',
      items: 'id, packId, createdAt',
      partyTracks: 'id, createdAt',
      playEvents: 'id, itemId, packId, gameMode, timestamp',
      partySessions: 'id, packId, timestamp',
      settings: 'id',
    });
  }
}

export const db = new MundoDivertidoDB();
