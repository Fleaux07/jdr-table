// Fiches de créatures fournies avec l'appli (compendium des monstres). Chaque lot est versé une fois
// (réglage `creatures:<clé>@v<version>`), sans écraser ce que le MJ a saisi : une fiche du même nom est seulement
// complétée. L'image du pion (dossier public/creatures/) est ajoutée si la fiche n'en a pas.
//
// Règles de 2014 : ces fiches suivent le Manuel des monstres 2014, pas les règles de 2024.

import { EMPTY_CREATURE, type CreatureInput } from '../src/shared/creatures.js';

export interface CreatureSeed {
  creature: CreatureInput;
  image?: string; // chemin dans public/ (servi tel quel par le site)
}

export const CREATURE_BATCHES: { key: string; version: number; creatures: CreatureSeed[] }[] = [
  {
    key: 'mm2014-fanatique-main-rampante',
    version: 1,
    creatures: [
      {
        // Recopié depuis la photo de la page envoyée par le MJ (Manuel des monstres 2014, p. 347).
        image: 'creatures/fanatique-de-secte.webp',
        creature: {
          ...EMPTY_CREATURE,
          name: 'Fanatique de secte',
          kind: 'npc',
          size: 'medium',
          creatureType: "humanoïde (n'importe quelle race)",
          alignment: "n'importe quel alignement autre que Bon",
          ac: 13,
          acNote: 'armure de cuir',
          hpMax: 33,
          hitDice: '6d8 + 6',
          speed: { walk: 9 },
          abilities: { str: 11, dex: 14, con: 12, int: 10, wis: 13, cha: 14 },
          skills: { Religion: 2, Persuasion: 4, Tromperie: 4 },
          passivePerception: 11,
          languages: 'une langue au choix (généralement le commun)',
          cr: '2',
          xp: 450,
          proficiencyBonus: 2,
          traits: [
            {
              name: 'Sombre dévotion',
              desc: 'Le fanatique est avantagé lors des jets de sauvegarde effectués pour ne pas être charmé ou effrayé.',
            },
          ],
          actions: [
            { name: 'Attaques multiples', desc: 'Le fanatique effectue deux attaques au corps à corps.' },
            {
              name: 'Dague',
              desc: "Attaque d'arme au corps à corps ou à distance : +4 pour toucher, allonge 1,50 m ou portée 6/18 m, une créature. Touché : 4 (1d4 + 2) dégâts perforants.",
            },
          ],
          notes:
            "Les fanatiques appartiennent souvent à la direction d'un culte et utilisent leur charisme et le dogme pour manipuler et vampiriser les personnes influençables. La plupart s'intéressent avant tout au développement de leur pouvoir personnel.",
          source: 'Manuel des monstres 2014 p. 347',
          spellcasting: {
            ability: 'wis',
            saveDc: 11,
            attackBonus: 3,
            casterLevel: 4,
            spellList: 'prêtre',
            spells: [
              { name: 'Flamme sacrée', level: 0, uses: 'à volonté' },
              { name: 'Lumière', level: 0, uses: 'à volonté' },
              { name: 'Thaumaturgie', level: 0, uses: 'à volonté' },
              { name: 'Blessure', level: 1, uses: '' },
              { name: 'Bouclier de la foi', level: 1, uses: '' },
              { name: 'Injonction', level: 1, uses: '' },
              { name: 'Arme spirituelle', level: 2, uses: '' },
              { name: 'Immobilisation de personne', level: 2, uses: '' },
            ],
            slots: { 1: 4, 2: 3 },
          },
        },
      },
      {
        // Traduit du bloc anglais (Crawling Claw) envoyé par le MJ ; pieds → mètres (5 ft = 1,50 m).
        image: 'creatures/main-rampante.png',
        creature: {
          ...EMPTY_CREATURE,
          name: 'Main rampante',
          kind: 'monster',
          size: 'tiny',
          creatureType: 'mort-vivant',
          alignment: 'neutre mauvais',
          ac: 12,
          hpMax: 2,
          hitDice: '1d4',
          speed: { walk: 6, climb: 6 },
          abilities: { str: 13, dex: 14, con: 11, int: 5, wis: 10, cha: 4 },
          damageImmunities: 'poison',
          conditionImmunities: 'Charmé, Empoisonné, Épuisement',
          senses: 'vision aveugle 9 m (aveugle au-delà de ce rayon)',
          passivePerception: 10,
          languages: 'comprend le commun mais ne peut pas parler',
          cr: '0',
          xp: 10,
          proficiencyBonus: 2,
          traits: [
            {
              name: 'Immunité au renvoi',
              desc: 'La main est immunisée contre les effets qui renvoient les morts-vivants.',
            },
          ],
          actions: [
            {
              name: 'Griffe',
              desc: "Attaque d'arme au corps à corps : +3 pour toucher, allonge 1,50 m, une cible. Touché : 3 (1d4 + 1) dégâts contondants ou tranchants (au choix de la main).",
            },
          ],
          source: 'Manuel des monstres 2014 (Crawling Claw), traduit',
        },
      },
    ],
  },
];
