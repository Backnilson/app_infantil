import { PACK_ASSETS } from '../assets/packs';
import { db, DEFAULT_APP_SETTINGS, type Pack, type PackItem } from './database';

let seedPromise: Promise<void> | null = null;

const EN_TRANSLATIONS: Record<string, { nameEn: string; speechPromptEn: string }> = {
  'item-animals-cachorro': { nameEn: 'Dog', speechPromptEn: 'Where is the dog?' },
  'item-animals-gato': { nameEn: 'Cat', speechPromptEn: 'Where is the cat?' },
  'item-animals-leao': { nameEn: 'Lion', speechPromptEn: 'Where is the lion?' },
  'item-animals-elefante': { nameEn: 'Elephant', speechPromptEn: 'Where is the elephant?' },
  'item-animals-macaco': { nameEn: 'Monkey', speechPromptEn: 'Where is the monkey?' },
  'item-animals-pato': { nameEn: 'Duck', speechPromptEn: 'Where is the duck?' },
  'item-vehicles-carro': { nameEn: 'Car', speechPromptEn: 'Where is the car?' },
  'item-vehicles-onibus': { nameEn: 'Bus', speechPromptEn: 'Where is the bus?' },
  'item-vehicles-aviao': { nameEn: 'Airplane', speechPromptEn: 'Where is the airplane?' },
  'item-vehicles-caminhao': { nameEn: 'Truck', speechPromptEn: 'Where is the truck?' },
  'item-vehicles-barco': { nameEn: 'Boat', speechPromptEn: 'Where is the boat?' },
  'item-vehicles-trem': { nameEn: 'Train', speechPromptEn: 'Where is the train?' },
  'item-shapes-circulo-vermelho': { nameEn: 'Red Circle', speechPromptEn: 'Where is the red circle?' },
  'item-shapes-quadrado-azul': { nameEn: 'Blue Square', speechPromptEn: 'Where is the blue square?' },
  'item-shapes-triangulo-amarelo': { nameEn: 'Yellow Triangle', speechPromptEn: 'Where is the yellow triangle?' },
  'item-shapes-estrela-verde': { nameEn: 'Green Star', speechPromptEn: 'Where is the green star?' },
  'item-shapes-coracao-rosa': { nameEn: 'Pink Heart', speechPromptEn: 'Where is the pink heart?' },
  'item-shapes-retangulo-laranja': { nameEn: 'Orange Rectangle', speechPromptEn: 'Where is the orange rectangle?' },
  'item-alphanum-letra-a': { nameEn: 'Letter A', speechPromptEn: 'Where is the letter A?' },
  'item-alphanum-letra-b': { nameEn: 'Letter B', speechPromptEn: 'Where is the letter B?' },
  'item-alphanum-letra-c': { nameEn: 'Letter C', speechPromptEn: 'Where is the letter C?' },
  'item-alphanum-numero-1': { nameEn: 'Number 1', speechPromptEn: 'Where is the number 1?' },
  'item-alphanum-numero-2': { nameEn: 'Number 2', speechPromptEn: 'Where is the number 2?' },
  'item-alphanum-numero-3': { nameEn: 'Number 3', speechPromptEn: 'Where is the number 3?' },
};

function buildDefaultSeedData(): { packs: Pack[]; items: PackItem[] } {
  const baseTime = Date.now();

  const packs: Pack[] = [
    {
      id: 'pack-animals',
      name: 'Animais',
      slug: 'animais',
      type: 'default',
      icon: 'pets',
      colorToken: 'joy-green',
      isVisibleInHub: true,
      coverImage: PACK_ASSETS.animals.cachorro,
      createdAt: baseTime,
    },
    {
      id: 'pack-vehicles',
      name: 'Veículos',
      slug: 'veiculos',
      type: 'default',
      icon: 'directions_car',
      colorToken: 'bright-blue',
      isVisibleInHub: true,
      coverImage: PACK_ASSETS.vehicles.carro,
      createdAt: baseTime + 1,
    },
    {
      id: 'pack-shapes',
      name: 'Formas e Cores',
      slug: 'formas-e-cores',
      type: 'default',
      icon: 'category',
      colorToken: 'sun-yellow',
      isVisibleInHub: true,
      coverImage: PACK_ASSETS.shapes.estrelaVerde,
      createdAt: baseTime + 2,
    },
    {
      id: 'pack-alphanum',
      name: 'Letras e Números',
      slug: 'letras-e-numeros',
      type: 'default',
      icon: 'abc',
      colorToken: 'coral-orange',
      isVisibleInHub: true,
      coverImage: PACK_ASSETS.alphanum.letraA,
      createdAt: baseTime + 3,
    },
  ];

  const rawItems: Array<Omit<PackItem, 'createdAt'>> = [
    // Animais
    {
      id: 'item-animals-cachorro',
      packId: 'pack-animals',
      name: 'Cachorro',
      speechPrompt: 'Cadê o cachorro?',
      image: PACK_ASSETS.animals.cachorro,
    },
    {
      id: 'item-animals-gato',
      packId: 'pack-animals',
      name: 'Gato',
      speechPrompt: 'Cadê o gato?',
      image: PACK_ASSETS.animals.gato,
    },
    {
      id: 'item-animals-leao',
      packId: 'pack-animals',
      name: 'Leão',
      speechPrompt: 'Cadê o leão?',
      image: PACK_ASSETS.animals.leao,
    },
    {
      id: 'item-animals-elefante',
      packId: 'pack-animals',
      name: 'Elefante',
      speechPrompt: 'Cadê o elefante?',
      image: PACK_ASSETS.animals.elefante,
    },
    {
      id: 'item-animals-macaco',
      packId: 'pack-animals',
      name: 'Macaco',
      speechPrompt: 'Cadê o macaco?',
      image: PACK_ASSETS.animals.macaco,
    },
    {
      id: 'item-animals-pato',
      packId: 'pack-animals',
      name: 'Pato',
      speechPrompt: 'Cadê o pato?',
      image: PACK_ASSETS.animals.pato,
    },

    // Veículos
    {
      id: 'item-vehicles-carro',
      packId: 'pack-vehicles',
      name: 'Carro',
      speechPrompt: 'Cadê o carro?',
      image: PACK_ASSETS.vehicles.carro,
    },
    {
      id: 'item-vehicles-onibus',
      packId: 'pack-vehicles',
      name: 'Ônibus',
      speechPrompt: 'Cadê o ônibus?',
      image: PACK_ASSETS.vehicles.onibus,
    },
    {
      id: 'item-vehicles-aviao',
      packId: 'pack-vehicles',
      name: 'Avião',
      speechPrompt: 'Cadê o avião?',
      image: PACK_ASSETS.vehicles.aviao,
    },
    {
      id: 'item-vehicles-caminhao',
      packId: 'pack-vehicles',
      name: 'Caminhão',
      speechPrompt: 'Cadê o caminhão?',
      image: PACK_ASSETS.vehicles.caminhao,
    },
    {
      id: 'item-vehicles-barco',
      packId: 'pack-vehicles',
      name: 'Barco',
      speechPrompt: 'Cadê o barco?',
      image: PACK_ASSETS.vehicles.barco,
    },
    {
      id: 'item-vehicles-trem',
      packId: 'pack-vehicles',
      name: 'Trem',
      speechPrompt: 'Cadê o trem?',
      image: PACK_ASSETS.vehicles.trem,
    },

    // Formas e Cores
    {
      id: 'item-shapes-circulo-vermelho',
      packId: 'pack-shapes',
      name: 'Círculo Vermelho',
      speechPrompt: 'Cadê o círculo vermelho?',
      image: PACK_ASSETS.shapes.circuloVermelho,
    },
    {
      id: 'item-shapes-quadrado-azul',
      packId: 'pack-shapes',
      name: 'Quadrado Azul',
      speechPrompt: 'Cadê o quadrado azul?',
      image: PACK_ASSETS.shapes.quadradoAzul,
    },
    {
      id: 'item-shapes-triangulo-amarelo',
      packId: 'pack-shapes',
      name: 'Triângulo Amarelo',
      speechPrompt: 'Cadê o triângulo amarelo?',
      image: PACK_ASSETS.shapes.trianguloAmarelo,
    },
    {
      id: 'item-shapes-estrela-verde',
      packId: 'pack-shapes',
      name: 'Estrela Verde',
      speechPrompt: 'Cadê a estrela verde?',
      image: PACK_ASSETS.shapes.estrelaVerde,
    },
    {
      id: 'item-shapes-coracao-rosa',
      packId: 'pack-shapes',
      name: 'Coração Rosa',
      speechPrompt: 'Cadê o coração rosa?',
      image: PACK_ASSETS.shapes.coracaoRosa,
    },
    {
      id: 'item-shapes-retangulo-laranja',
      packId: 'pack-shapes',
      name: 'Retângulo Laranja',
      speechPrompt: 'Cadê o retângulo laranja?',
      image: PACK_ASSETS.shapes.retanguloLaranja,
    },

    // Letras e Números
    {
      id: 'item-alphanum-letra-a',
      packId: 'pack-alphanum',
      name: 'Letra A',
      speechPrompt: 'Cadê a letra A?',
      image: PACK_ASSETS.alphanum.letraA,
    },
    {
      id: 'item-alphanum-letra-b',
      packId: 'pack-alphanum',
      name: 'Letra B',
      speechPrompt: 'Cadê a letra B?',
      image: PACK_ASSETS.alphanum.letraB,
    },
    {
      id: 'item-alphanum-letra-c',
      packId: 'pack-alphanum',
      name: 'Letra C',
      speechPrompt: 'Cadê a letra C?',
      image: PACK_ASSETS.alphanum.letraC,
    },
    {
      id: 'item-alphanum-numero-1',
      packId: 'pack-alphanum',
      name: 'Número 1',
      speechPrompt: 'Cadê o número 1?',
      image: PACK_ASSETS.alphanum.numero1,
    },
    {
      id: 'item-alphanum-numero-2',
      packId: 'pack-alphanum',
      name: 'Número 2',
      speechPrompt: 'Cadê o número 2?',
      image: PACK_ASSETS.alphanum.numero2,
    },
    {
      id: 'item-alphanum-numero-3',
      packId: 'pack-alphanum',
      name: 'Número 3',
      speechPrompt: 'Cadê o número 3?',
      image: PACK_ASSETS.alphanum.numero3,
    },
  ];

  const items: PackItem[] = rawItems.map((item, index) => ({
    ...item,
    ...EN_TRANSLATIONS[item.id],
    createdAt: baseTime + 10 + index,
  }));

  return { packs, items };
}

/**
 * Populates IndexedDB with the 4 default packs (24 items) and default app settings
 * on first launch. Safe against React StrictMode double-invocation via a module-level
 * promise lock and a Dexie read-write transaction.
 */
export function seedDatabaseIfNeeded(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = db
    .transaction('rw', [db.packs, db.items, db.settings], async () => {
      const existingSettings = await db.settings.get('app_settings');
      if (!existingSettings) {
        await db.settings.put({ ...DEFAULT_APP_SETTINGS });
      }

      const packCount = await db.packs.count();
      if (packCount === 0) {
        const { packs, items } = buildDefaultSeedData();
        await db.packs.bulkPut(packs);
        await db.items.bulkPut(items);
      } else {
        // Idempotent backfill of English fields for existing installs
        for (const [id, en] of Object.entries(EN_TRANSLATIONS)) {
          const existing = await db.items.get(id);
          if (existing && (!existing.nameEn || !existing.speechPromptEn)) {
            await db.items.update(id, {
              nameEn: existing.nameEn ?? en.nameEn,
              speechPromptEn: existing.speechPromptEn ?? en.speechPromptEn,
            });
          }
        }
      }

      if (existingSettings && !existingSettings.language) {
        await db.settings.update('app_settings', { language: 'pt-BR' });
      }
    })
    .catch((error: unknown) => {
      seedPromise = null;
      throw error;
    });

  return seedPromise;
}
