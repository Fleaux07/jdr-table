// Profils de Bête de l'annexe B du Manuel des joueurs 2024 (p. 346-359), pour la Forme sauvage du Druide
// (MdJ 2024 p. 80-81) et le bestiaire. Texte reformulé ; la page de chaque profil est dans sa source.
// Seules les Bêtes sont reprises (pas le Diablotin, l'Esprit follet… qui ne sont pas des formes de Forme sauvage).

import type { Creature, CreatureSize, Speed } from './types';

type Six = [number, number, number, number, number, number]; // For, Dex, Con, Int, Sag, Cha

interface BeastSeed {
  name: string;
  size: CreatureSize;
  page: number;
  ac: number;
  hp: number;
  hd: string;
  speed: Speed;
  ab: Six;
  saves?: Partial<Record<'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha', number>>; // JS maîtrisés (différents du modificateur)
  skills?: Record<string, number>;
  resist?: string;
  senses: string; // sans la Perception passive
  pp: number;
  cr: string;
  xp: number;
  traits?: [string, string][];
  actions: [string, string][];
  bonus?: [string, string][];
  reactions?: [string, string][];
}

const B: BeastSeed[] = [
  // p. 346
  {
    name: 'Araignée', size: 'tiny', page: 346, ac: 12, hp: 1, hd: '1d4 - 1', speed: { walk: 6, climb: 6 }, ab: [2, 14, 8, 1, 10, 2],
    skills: { 'Discrétion': 4 }, senses: 'Vision dans le noir 9 m', pp: 10, cr: '0', xp: 10,
    traits: [
      ['Marche dans les toiles', "L'araignée ignore les contraintes de déplacement des toiles et connaît la position de toute autre créature en contact avec la même toile."],
      ["Pattes d'araignée", "L'araignée peut parcourir les parois difficiles, plafonds compris, sans test de caractéristique."],
    ],
    actions: [['Morsure', 'Corps à corps : +4, allonge 1,50 m. Touché : 1 dégât perforant plus 2 (1d4) dégâts de poison.']],
  },
  {
    name: 'Araignée géante', size: 'large', page: 346, ac: 14, hp: 26, hd: '4d10 + 4', speed: { walk: 9, climb: 9 }, ab: [14, 16, 12, 2, 11, 4],
    skills: { 'Discrétion': 7, 'Perception': 4 }, senses: 'Vision dans le noir 18 m', pp: 14, cr: '1', xp: 200,
    traits: [
      ['Marche dans les toiles', "L'araignée ignore les contraintes de déplacement des toiles et connaît la position de toute autre créature en contact avec la même toile."],
      ["Pattes d'araignée", "L'araignée peut parcourir les parois difficiles, plafonds compris, sans test de caractéristique."],
    ],
    actions: [
      ['Morsure', 'Corps à corps : +5, allonge 1,50 m. Touché : 7 (1d8 + 3) dégâts perforants plus 7 (2d6) dégâts de poison.'],
      ["Toile d'araignée (recharge 5-6)", "JS de Dextérité DD 13, une créature que l'araignée voit à 18 m ou moins. Échec : état Entravé jusqu'à ce que la toile soit détruite (CA 10 ; 5 PV ; Vulnérabilité au feu ; Immunité aux dégâts psychiques et de poison)."],
    ],
  },
  // p. 347
  {
    name: 'Belette', size: 'tiny', page: 347, ac: 13, hp: 1, hd: '1d4 - 1', speed: { walk: 9, climb: 9 }, ab: [3, 16, 8, 2, 12, 3],
    skills: { 'Acrobaties': 5, 'Discrétion': 5, 'Perception': 3 }, senses: 'Vision dans le noir 18 m', pp: 13, cr: '0', xp: 10,
    actions: [['Morsure', 'Corps à corps : +5, allonge 1,50 m. Touché : 1 dégât perforant.']],
  },
  {
    name: 'Belette géante', size: 'medium', page: 347, ac: 13, hp: 9, hd: '2d8', speed: { walk: 12, climb: 9 }, ab: [11, 17, 10, 4, 12, 5],
    skills: { 'Acrobaties': 5, 'Discrétion': 5, 'Perception': 3 }, senses: 'Vision dans le noir 18 m', pp: 13, cr: '1/8', xp: 25,
    actions: [['Morsure', 'Corps à corps : +5, allonge 1,50 m. Touché : 5 (1d4 + 3) dégâts perforants.']],
  },
  {
    name: 'Blaireau', size: 'tiny', page: 347, ac: 11, hp: 5, hd: '1d4 + 3', speed: { walk: 6, burrow: 1.5 }, ab: [10, 11, 16, 2, 12, 5],
    skills: { 'Perception': 3 }, resist: 'poison', senses: 'Vision dans le noir 9 m', pp: 13, cr: '0', xp: 10,
    actions: [['Morsure', 'Corps à corps : +2, allonge 1,50 m. Touché : 1 dégât perforant.']],
  },
  {
    name: 'Blaireau géant', size: 'medium', page: 347, ac: 13, hp: 15, hd: '2d8 + 6', speed: { walk: 9, burrow: 3 }, ab: [13, 10, 17, 2, 12, 5],
    skills: { 'Perception': 3 }, resist: 'poison', senses: 'Vision dans le noir 18 m', pp: 13, cr: '1/4', xp: 50,
    actions: [['Morsure', 'Corps à corps : +3, allonge 1,50 m. Touché : 6 (2d4 + 1) dégâts perforants.']],
  },
  {
    name: 'Chameau', size: 'large', page: 347, ac: 10, hp: 17, hd: '2d10 + 6', speed: { walk: 15 }, ab: [15, 8, 17, 2, 11, 5],
    saves: { con: 5 }, senses: 'Vision dans le noir 18 m', pp: 10, cr: '1/8', xp: 25,
    actions: [['Morsure', 'Corps à corps : +4, allonge 1,50 m. Touché : 4 (1d4 + 2) dégâts contondants.']],
  },
  // p. 348
  {
    name: 'Chauve-souris', size: 'tiny', page: 348, ac: 12, hp: 1, hd: '1d4 - 1', speed: { walk: 1.5, fly: 9 }, ab: [2, 15, 8, 2, 12, 4],
    senses: 'Vision aveugle 18 m', pp: 11, cr: '0', xp: 10,
    actions: [['Morsure', 'Corps à corps : +4, allonge 1,50 m. Touché : 1 dégât perforant.']],
  },
  {
    name: 'Chat', size: 'tiny', page: 348, ac: 12, hp: 2, hd: '1d4', speed: { walk: 12, climb: 12 }, ab: [3, 15, 10, 3, 12, 7],
    saves: { dex: 4 }, skills: { 'Discrétion': 4, 'Perception': 3 }, senses: 'Vision dans le noir 18 m', pp: 13, cr: '0', xp: 10,
    traits: [['Sauteur', 'La distance de saut du chat se base sur sa Dextérité au lieu de sa Force.']],
    actions: [['Éraflure', 'Corps à corps : +4, allonge 1,50 m. Touché : 1 dégât tranchant.']],
  },
  {
    name: 'Cheval de selle', size: 'large', page: 348, ac: 11, hp: 13, hd: '2d10 + 2', speed: { walk: 18 }, ab: [16, 13, 12, 2, 11, 7],
    senses: '', pp: 10, cr: '1/4', xp: 50,
    actions: [['Sabots', 'Corps à corps : +5, allonge 1,50 m. Touché : 7 (1d8 + 3) dégâts contondants.']],
  },
  {
    name: 'Cheval de trait', size: 'large', page: 348, ac: 10, hp: 15, hd: '2d10 + 4', speed: { walk: 12 }, ab: [18, 10, 15, 2, 11, 7],
    senses: '', pp: 10, cr: '1/4', xp: 50,
    actions: [['Sabots', 'Corps à corps : +6, allonge 1,50 m. Touché : 6 (1d4 + 4) dégâts contondants.']],
  },
  // p. 349
  {
    name: 'Chèvre', size: 'medium', page: 349, ac: 10, hp: 4, hd: '1d8', speed: { walk: 12, climb: 9 }, ab: [11, 10, 11, 2, 10, 5],
    saves: { str: 2 }, skills: { 'Perception': 2 }, senses: 'Vision dans le noir 18 m', pp: 12, cr: '0', xp: 10,
    actions: [['Coup de bélier', "Corps à corps : +2, allonge 1,50 m. Touché : 1 dégât contondant, ou 2 (1d4) dégâts contondants si la chèvre s'est déplacée d'au moins 6 m en ligne droite vers la cible juste avant de la toucher."]],
  },
  {
    name: 'Chèvre géante', size: 'large', page: 349, ac: 11, hp: 19, hd: '3d10 + 3', speed: { walk: 12, climb: 9 }, ab: [17, 13, 12, 3, 12, 6],
    saves: { str: 5 }, skills: { 'Perception': 3 }, senses: 'Vision dans le noir 18 m', pp: 13, cr: '1/2', xp: 100,
    actions: [['Coup de bélier', "Corps à corps : +5, allonge 1,50 m. Touché : 6 (1d6 + 3) dégâts contondants. Si la cible est de taille G ou inférieure et que la chèvre s'est déplacée d'au moins 6 m en ligne droite vers elle juste avant de la toucher, la cible subit 5 (2d4) dégâts contondants de plus et l'état À terre."]],
  },
  {
    name: 'Chouette', size: 'tiny', page: 349, ac: 11, hp: 1, hd: '1d4 - 1', speed: { walk: 1.5, fly: 18 }, ab: [3, 13, 8, 2, 12, 7],
    skills: { 'Discrétion': 5, 'Perception': 5 }, senses: 'Vision dans le noir 36 m', pp: 15, cr: '0', xp: 10,
    traits: [['Repli aérien', "La chouette ne provoque pas d'attaque d'Opportunité quand elle quitte en volant l'allonge d'un ennemi."]],
    actions: [['Serres', 'Corps à corps : +3, allonge 1,50 m. Touché : 1 dégât tranchant.']],
  },
  {
    name: 'Corbeau', size: 'tiny', page: 349, ac: 12, hp: 2, hd: '1d4', speed: { walk: 3, fly: 15 }, ab: [2, 14, 10, 5, 13, 6],
    skills: { 'Perception': 3 }, senses: '', pp: 13, cr: '0', xp: 10,
    traits: [['Imitation', "Le corbeau imite des bruits simples qu'il a entendus (murmure, pépiements). Une créature qui l'entend s'en rend compte en réussissant un test de Sagesse (Intuition) DD 10."]],
    actions: [['Bec', 'Corps à corps : +4, allonge 1,50 m. Touché : 1 dégât perforant.']],
  },
  // p. 350
  {
    name: 'Crabe', size: 'tiny', page: 350, ac: 11, hp: 3, hd: '1d4 + 1', speed: { walk: 6, swim: 6 }, ab: [6, 11, 12, 1, 8, 2],
    skills: { 'Discrétion': 2 }, senses: 'Vision aveugle 9 m', pp: 9, cr: '0', xp: 10,
    traits: [['Amphibie', "Le crabe respire sous l'eau comme à l'air libre."]],
    actions: [['Pince', 'Corps à corps : +2, allonge 1,50 m. Touché : 1 dégât contondant.']],
  },
  {
    name: 'Crabe géant', size: 'medium', page: 350, ac: 15, hp: 13, hd: '3d8', speed: { walk: 9, swim: 9 }, ab: [13, 13, 11, 1, 9, 3],
    skills: { 'Discrétion': 3 }, senses: 'Vision aveugle 9 m', pp: 9, cr: '1/8', xp: 25,
    traits: [['Amphibie', "Le crabe respire sous l'eau comme à l'air libre."]],
    actions: [['Pince', "Corps à corps : +3, allonge 1,50 m. Touché : 4 (1d6 + 1) dégâts contondants. Une cible de taille M ou inférieure subit l'état Agrippé (évasion DD 11) par l'une des deux pinces."]],
  },
  {
    name: 'Crocodile', size: 'large', page: 350, ac: 12, hp: 13, hd: '2d10 + 2', speed: { walk: 6, swim: 9 }, ab: [15, 10, 13, 2, 10, 5],
    saves: { con: 3 }, skills: { 'Discrétion': 2 }, senses: '', pp: 10, cr: '1/2', xp: 100,
    traits: [['Apnée', 'Le crocodile peut retenir son souffle pendant 1 heure.']],
    actions: [['Morsure', "Corps à corps : +4, allonge 1,50 m. Touché : 6 (1d8 + 2) dégâts perforants. Une cible de taille M ou inférieure subit l'état Agrippé (évasion DD 12) ; ainsi agrippée, elle a aussi l'état Entravé."]],
  },
  {
    name: 'Destrier', size: 'large', page: 350, ac: 11, hp: 19, hd: '3d10 + 3', speed: { walk: 18 }, ab: [18, 12, 13, 2, 12, 7],
    saves: { wis: 3 }, senses: '', pp: 11, cr: '1/2', xp: 100,
    actions: [['Sabots', "Corps à corps : +6, allonge 1,50 m. Touché : 9 (2d4 + 4) dégâts contondants. Si la cible est de taille G ou inférieure et que le destrier s'est déplacé d'au moins 6 m en ligne droite vers elle juste avant de la toucher, elle subit 5 (2d4) dégâts contondants de plus et l'état À terre."]],
  },
  // p. 351
  {
    name: 'Éléphant', size: 'huge', page: 351, ac: 12, hp: 76, hd: '8d12 + 24', speed: { walk: 12 }, ab: [22, 9, 17, 3, 11, 6],
    senses: '', pp: 10, cr: '4', xp: 1100,
    actions: [
      ['Attaques multiples', "L'éléphant fait deux attaques de Coup de défense."],
      ['Coup de défense', "Corps à corps : +8, allonge 1,50 m. Touché : 15 (2d8 + 6) dégâts perforants. Si la cible est de taille TG ou inférieure et que l'éléphant s'est déplacé d'au moins 6 m en ligne droite vers elle juste avant de la toucher, elle subit l'état À terre."],
    ],
    bonus: [['Piétinement', 'JS de Dextérité DD 16, une créature À terre à 1,50 m ou moins. Échec : 17 (2d10 + 6) dégâts contondants. Réussite : moitié des dégâts.']],
  },
  // p. 352
  {
    name: 'Faucon', size: 'tiny', page: 352, ac: 13, hp: 1, hd: '1d4 - 1', speed: { walk: 3, fly: 18 }, ab: [5, 16, 8, 2, 14, 6],
    skills: { 'Perception': 6 }, senses: '', pp: 16, cr: '0', xp: 10,
    actions: [['Serres', 'Corps à corps : +5, allonge 1,50 m. Touché : 1 dégât tranchant.']],
  },
  {
    name: 'Grand cervidé', size: 'large', page: 352, ac: 10, hp: 11, hd: '2d10', speed: { walk: 15 }, ab: [16, 10, 11, 2, 10, 6],
    skills: { 'Perception': 2 }, senses: 'Vision dans le noir 18 m', pp: 12, cr: '1/4', xp: 50,
    actions: [['Coup de bélier', "Corps à corps : +5, allonge 1,50 m. Touché : 6 (1d6 + 3) dégâts contondants. Si la cible est de taille G ou inférieure et que le cervidé s'est déplacé d'au moins 6 m en ligne droite vers elle juste avant de la toucher, elle subit 3 (1d6) dégâts contondants de plus et l'état À terre."]],
  },
  // p. 353
  {
    name: 'Grand singe', size: 'medium', page: 353, ac: 12, hp: 19, hd: '3d8 + 6', speed: { walk: 9, climb: 9 }, ab: [16, 14, 14, 6, 12, 7],
    skills: { 'Athlétisme': 5, 'Perception': 3 }, senses: '', pp: 13, cr: '1/2', xp: 100,
    actions: [
      ['Attaques multiples', 'Le singe fait deux attaques de Poing.'],
      ['Poing', 'Corps à corps : +5, allonge 1,50 m. Touché : 5 (1d4 + 3) dégâts contondants.'],
      ['Rocher (recharge 6)', 'À distance : +5, portée 7,50/15 m. Touché : 10 (2d6 + 3) dégâts contondants.'],
    ],
  },
  {
    name: 'Grenouille', size: 'tiny', page: 353, ac: 11, hp: 1, hd: '1d4 - 1', speed: { walk: 6, swim: 6 }, ab: [1, 13, 8, 1, 8, 3],
    skills: { 'Discrétion': 3, 'Perception': 1 }, senses: 'Vision dans le noir 9 m', pp: 11, cr: '0', xp: 10,
    traits: [
      ['Amphibie', "La grenouille respire sous l'eau comme à l'air libre."],
      ['Saut sans élan', 'La grenouille saute jusqu\'à 3 m en longueur et 1,50 m en hauteur, avec ou sans élan.'],
    ],
    actions: [['Morsure', 'Corps à corps : +3, allonge 1,50 m. Touché : 1 dégât perforant.']],
  },
  {
    name: 'Hippocampe géant', size: 'large', page: 353, ac: 14, hp: 16, hd: '3d10', speed: { walk: 1.5, swim: 12 }, ab: [15, 12, 11, 2, 12, 5],
    senses: '', pp: 11, cr: '1/2', xp: 100,
    traits: [['Respiration aquatique', "L'hippocampe ne respire que sous l'eau."]],
    actions: [['Coup de bélier', "Corps à corps : +4, allonge 1,50 m. Touché : 9 (2d6 + 2) dégâts contondants, ou 11 (2d8 + 2) si l'hippocampe s'est déplacé d'au moins 6 m en ligne droite vers la cible juste avant de la toucher."]],
    bonus: [['Accélération bulleuse', "Sous l'eau, l'hippocampe se déplace de la moitié de sa Vitesse de nage au plus, sans provoquer d'attaque d'Opportunité."]],
  },
  {
    name: 'Lézard', size: 'tiny', page: 353, ac: 10, hp: 2, hd: '1d4', speed: { walk: 6, climb: 6 }, ab: [2, 11, 10, 1, 8, 3],
    senses: 'Vision dans le noir 9 m', pp: 9, cr: '0', xp: 10,
    traits: [["Pattes d'araignée", 'Le lézard peut parcourir les parois difficiles, plafonds compris, sans test de caractéristique.']],
    actions: [['Morsure', 'Corps à corps : +2, allonge 1,50 m. Touché : 1 dégât perforant.']],
  },
  // p. 354
  {
    name: 'Lion', size: 'large', page: 354, ac: 12, hp: 22, hd: '4d10', speed: { walk: 15 }, ab: [17, 15, 11, 3, 12, 8],
    skills: { 'Discrétion': 4, 'Perception': 3 }, senses: 'Vision dans le noir 18 m', pp: 13, cr: '1', xp: 200,
    traits: [
      ['Saut avec élan', "Avec 3 m d'élan, le lion saute jusqu'à 7,50 m en longueur."],
      ['Tactique de meute', "Le lion a l'Avantage à un jet d'attaque contre une créature si au moins un de ses alliés non Neutralisé est à 1,50 m ou moins d'elle."],
    ],
    actions: [
      ['Attaques multiples', 'Le lion fait deux attaques de Saignée. Il peut remplacer une de ces attaques par une utilisation de Rugissement.'],
      ['Saignée', 'Corps à corps : +5, allonge 1,50 m. Touché : 7 (1d8 + 3) dégâts tranchants.'],
      ['Rugissement', "JS de Sagesse DD 11, une créature à 4,50 m ou moins. Échec : état Effrayé jusqu'au début du tour suivant du lion."],
    ],
  },
  {
    name: 'Loup', size: 'medium', page: 354, ac: 12, hp: 11, hd: '2d8 + 2', speed: { walk: 12 }, ab: [14, 15, 12, 3, 12, 6],
    skills: { 'Discrétion': 4, 'Perception': 5 }, senses: 'Vision dans le noir 18 m', pp: 15, cr: '1/4', xp: 50,
    traits: [['Tactique de meute', "Le loup a l'Avantage à un jet d'attaque contre une créature si au moins un de ses alliés non Neutralisé est à 1,50 m ou moins d'elle."]],
    actions: [['Morsure', "Corps à corps : +4, allonge 1,50 m. Touché : 5 (1d6 + 2) dégâts perforants. Une cible de taille M ou inférieure subit l'état À terre."]],
  },
  {
    name: 'Loup sanguinaire', size: 'large', page: 354, ac: 14, hp: 22, hd: '3d10 + 6', speed: { walk: 15 }, ab: [17, 15, 15, 3, 12, 7],
    skills: { 'Discrétion': 4, 'Perception': 5 }, senses: 'Vision dans le noir 18 m', pp: 15, cr: '1', xp: 200,
    traits: [['Tactique de meute', "Le loup a l'Avantage à un jet d'attaque contre une créature si au moins un de ses alliés non Neutralisé est à 1,50 m ou moins d'elle."]],
    actions: [['Morsure', "Corps à corps : +5, allonge 1,50 m. Touché : 8 (1d10 + 3) dégâts perforants. Une cible de taille G ou inférieure subit l'état À terre."]],
  },
  {
    name: 'Molosse', size: 'medium', page: 354, ac: 12, hp: 5, hd: '1d8 + 1', speed: { walk: 12 }, ab: [13, 14, 12, 3, 12, 7],
    saves: { wis: 3 }, skills: { 'Perception': 5 }, senses: 'Vision dans le noir 18 m', pp: 15, cr: '1/8', xp: 25,
    actions: [['Morsure', "Corps à corps : +3, allonge 1,50 m. Touché : 4 (1d6 + 1) dégâts perforants. Une cible de taille M ou inférieure subit l'état À terre."]],
  },
  // p. 355
  {
    name: 'Mule', size: 'medium', page: 355, ac: 10, hp: 11, hd: '2d8 + 2', speed: { walk: 12 }, ab: [14, 10, 13, 2, 10, 5],
    saves: { str: 4 }, senses: '', pp: 10, cr: '1/8', xp: 25,
    traits: [['Bête de somme', "La mule compte comme une taille de plus pour sa capacité de charge."]],
    actions: [['Sabots', 'Corps à corps : +4, allonge 1,50 m. Touché : 4 (1d4 + 2) dégâts contondants.']],
  },
  {
    name: 'Ours brun', size: 'large', page: 355, ac: 11, hp: 22, hd: '3d10 + 6', speed: { walk: 12, climb: 9 }, ab: [17, 12, 15, 2, 13, 7],
    skills: { 'Perception': 3 }, senses: 'Vision dans le noir 18 m', pp: 13, cr: '1', xp: 200,
    actions: [
      ['Attaques multiples', "L'ours fait une attaque de Griffe et une de Morsure."],
      ['Griffe', "Corps à corps : +5, allonge 1,50 m. Touché : 5 (1d4 + 3) dégâts tranchants. Une cible de taille G ou inférieure subit l'état À terre."],
      ['Morsure', 'Corps à corps : +5, allonge 1,50 m. Touché : 7 (1d8 + 3) dégâts perforants.'],
    ],
  },
  {
    name: 'Ours noir', size: 'medium', page: 355, ac: 11, hp: 19, hd: '3d8 + 6', speed: { walk: 9, climb: 9, swim: 9 }, ab: [15, 12, 14, 2, 12, 7],
    skills: { 'Perception': 5 }, senses: 'Vision dans le noir 18 m', pp: 15, cr: '1/2', xp: 100,
    actions: [
      ['Attaques multiples', "L'ours fait deux attaques de Saignée."],
      ['Saignée', 'Corps à corps : +4, allonge 1,50 m. Touché : 5 (1d6 + 2) dégâts tranchants.'],
    ],
  },
  {
    name: 'Panthère', size: 'medium', page: 355, ac: 13, hp: 13, hd: '3d8', speed: { walk: 15, climb: 12 }, ab: [14, 16, 10, 3, 14, 7],
    skills: { 'Discrétion': 7, 'Perception': 4 }, senses: 'Vision dans le noir 18 m', pp: 14, cr: '1/4', xp: 50,
    actions: [['Saignée', 'Corps à corps : +5, allonge 1,50 m. Touché : 6 (1d6 + 3) dégâts tranchants.']],
    bonus: [['Fuite agile', 'La panthère prend l\'action Désengagement ou Furtivité.']],
  },
  // p. 356
  {
    name: 'Pieuvre', size: 'small', page: 356, ac: 12, hp: 3, hd: '1d6', speed: { walk: 1.5, swim: 9 }, ab: [4, 15, 11, 3, 10, 4],
    skills: { 'Discrétion': 6, 'Perception': 2 }, senses: 'Vision dans le noir 9 m', pp: 12, cr: '0', xp: 10,
    traits: [
      ['Compression', "La pieuvre passe dans un espace large d'à peine 2,5 cm sans dépenser de déplacement en plus."],
      ['Respiration aquatique', "La pieuvre ne respire que sous l'eau."],
    ],
    actions: [['Tentacules', 'Corps à corps : +4, allonge 1,50 m. Touché : 1 dégât contondant.']],
    reactions: [['Nuage d\'encre (1/jour)', "Déclencheur : une créature finit son tour à 1,50 m ou moins de la pieuvre sous l'eau. Réponse : la pieuvre libère un Cube d'encre de 1,50 m centré sur elle et se déplace de sa Vitesse de nage au plus. Le Cube est une zone à Visibilité nulle pendant 1 minute ; un courant important le disperse."]],
  },
  {
    name: 'Poney', size: 'medium', page: 356, ac: 10, hp: 11, hd: '2d8 + 2', speed: { walk: 12 }, ab: [15, 10, 13, 2, 11, 7],
    saves: { str: 4 }, senses: '', pp: 10, cr: '1/8', xp: 25,
    actions: [['Sabots', 'Corps à corps : +4, allonge 1,50 m. Touché : 4 (1d4 + 2) dégâts contondants.']],
  },
  // p. 357
  {
    name: 'Rat', size: 'tiny', page: 357, ac: 10, hp: 1, hd: '1d4 - 1', speed: { walk: 6, climb: 6 }, ab: [2, 11, 9, 2, 10, 4],
    skills: { 'Perception': 2 }, senses: 'Vision dans le noir 9 m', pp: 12, cr: '0', xp: 10,
    traits: [['Agile', "Le rat ne provoque pas d'attaque d'Opportunité quand il quitte l'allonge d'un ennemi en se déplaçant."]],
    actions: [['Morsure', 'Corps à corps : +2, allonge 1,50 m. Touché : 1 dégât perforant.']],
  },
  {
    name: 'Requin de récif', size: 'medium', page: 357, ac: 12, hp: 22, hd: '4d8 + 4', speed: { walk: 1.5, swim: 9 }, ab: [14, 15, 13, 1, 10, 4],
    skills: { 'Perception': 2 }, senses: 'Vision aveugle 9 m', pp: 12, cr: '1/2', xp: 100,
    traits: [
      ['Respiration aquatique', "Le requin ne respire que sous l'eau."],
      ['Tactique de meute', "Le requin a l'Avantage à un jet d'attaque contre une créature si au moins un de ses alliés non Neutralisé est à 1,50 m ou moins d'elle."],
    ],
    actions: [['Morsure', 'Corps à corps : +4, allonge 1,50 m. Touché : 7 (2d4 + 2) dégâts perforants.']],
  },
  {
    name: 'Sanglier', size: 'medium', page: 357, ac: 11, hp: 13, hd: '2d8 + 4', speed: { walk: 12 }, ab: [13, 11, 14, 2, 9, 5],
    senses: '', pp: 9, cr: '1/4', xp: 50,
    traits: [['Fureur du péril', "Tant qu'il est En péril, le sanglier a l'Avantage à ses jets d'attaque."]],
    actions: [['Coup de défense', "Corps à corps : +3, allonge 1,50 m. Touché : 4 (1d6 + 1) dégâts perforants. Si la cible est de taille M ou inférieure et que le sanglier s'est déplacé d'au moins 6 m en ligne droite vers elle juste avant de la toucher, elle subit 3 (1d6) dégâts perforants de plus et l'état À terre."]],
  },
  // p. 358
  {
    name: 'Scorpion', size: 'tiny', page: 358, ac: 11, hp: 1, hd: '1d4 - 1', speed: { walk: 3 }, ab: [2, 11, 8, 1, 8, 2],
    senses: 'Vision aveugle 3 m', pp: 9, cr: '0', xp: 10,
    actions: [['Dard', 'Corps à corps : +2, allonge 1,50 m. Touché : 1 dégât perforant plus 3 (1d6) dégâts de poison.']],
  },
  {
    name: 'Serpent constricteur', size: 'large', page: 358, ac: 13, hp: 13, hd: '2d10 + 2', speed: { walk: 9, swim: 9 }, ab: [15, 14, 12, 1, 10, 3],
    skills: { 'Discrétion': 4, 'Perception': 2 }, senses: 'Vision aveugle 3 m', pp: 12, cr: '1/4', xp: 50,
    actions: [
      ['Morsure', 'Corps à corps : +4, allonge 1,50 m. Touché : 6 (1d8 + 2) dégâts perforants.'],
      ['Constriction', "JS de Force DD 12, une créature de taille M ou inférieure que le serpent voit à 1,50 m ou moins. Échec : 7 (3d4) dégâts contondants et état Agrippé (évasion DD 12)."],
    ],
  },
  {
    name: 'Serpent venimeux', size: 'tiny', page: 358, ac: 12, hp: 5, hd: '2d4', speed: { walk: 9, swim: 9 }, ab: [2, 15, 11, 1, 10, 3],
    senses: 'Vision aveugle 3 m', pp: 10, cr: '1/8', xp: 25,
    actions: [['Morsure', 'Corps à corps : +4, allonge 1,50 m. Touché : 4 (1d4 + 2) dégâts perforants plus 3 (1d6) dégâts de poison.']],
  },
  // p. 359
  {
    name: 'Tigre', size: 'large', page: 359, ac: 13, hp: 30, hd: '4d10 + 8', speed: { walk: 12 }, ab: [17, 16, 14, 3, 12, 8],
    skills: { 'Discrétion': 7, 'Perception': 3 }, senses: 'Vision dans le noir 18 m', pp: 13, cr: '1', xp: 200,
    actions: [['Saignée', "Corps à corps : +5, allonge 1,50 m. Touché : 10 (2d6 + 3) dégâts tranchants. Une cible de taille G ou inférieure subit l'état À terre."]],
    bonus: [['Actions Bonus', "Le tigre prend l'action Désengagement ou Furtivité."]],
  },
];

const mod = (v: number) => Math.floor((v - 10) / 2);
const crValue = (cr: string) => (cr.includes('/') ? Number(cr.split('/')[0]) / Number(cr.split('/')[1]) : Number(cr));

/** Facteur de puissance en nombre (« 1/4 » → 0,25). */
export const challengeValue = crValue;

/** Les profils, au format du bestiaire. */
export const BEASTS: (Omit<Creature, 'id'> & { page: number })[] = B.map((b) => {
  const keys = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
  const abilities = Object.fromEntries(keys.map((k, i) => [k, b.ab[i]])) as Creature['abilities'];
  const pb = crValue(b.cr) >= 5 ? 3 : 2; // MdJ 2024 annexe B : « BM +2 » pour tous ces profils jusqu'au FP 4
  return {
    page: b.page,
    name: b.name,
    kind: 'monster',
    size: b.size,
    creatureType: 'Bête',
    alignment: 'non alignée',
    ac: b.ac,
    acNote: '',
    hpMax: b.hp,
    hitDice: b.hd,
    speed: b.speed,
    abilities,
    saves: b.saves ?? {},
    skills: b.skills ?? {},
    damageVulnerabilities: '',
    damageResistances: b.resist ?? '',
    damageImmunities: '',
    conditionImmunities: '',
    senses: b.senses,
    passivePerception: b.pp,
    languages: 'aucune',
    cr: b.cr,
    xp: b.xp,
    proficiencyBonus: pb,
    classLevel: '',
    traits: (b.traits ?? []).map(([name, desc]) => ({ name, desc })),
    actions: b.actions.map(([name, desc]) => ({ name, desc })),
    bonusActions: (b.bonus ?? []).map(([name, desc]) => ({ name, desc })),
    reactions: (b.reactions ?? []).map(([name, desc]) => ({ name, desc })),
    legendaryActions: [],
    notes: `Initiative ${mod(b.ab[1]) >= 0 ? '+' : ''}${mod(b.ab[1])}.`,
    tokenAssetId: null,
    source: `MdJ 2024 p. ${b.page}`,
    spellcasting: null,
  };
});

// ------------------------------------------------------------ Forme sauvage (MdJ 2024 p. 80-81, 86)

/** Ce que la Forme sauvage permet à un Druide de ce niveau (table Formes de bête, MdJ 2024 p. 81). */
export function wildShapeRules(druidLevel: number, moon: boolean): { known: number; crMax: number; fly: boolean } | null {
  if (druidLevel < 2) return null;
  const row = druidLevel >= 8 ? { known: 8, crMax: 1, fly: true } : druidLevel >= 4 ? { known: 6, crMax: 0.5, fly: false } : { known: 4, crMax: 0.25, fly: false };
  // Cercle de la Lune (p. 86) : FP maximal = tiers du niveau de Druide (arrondi à l'inférieur).
  // Interprétation (pas dans le livre) : on garde la valeur de la table si elle est plus haute.
  if (moon) row.crMax = Math.max(row.crMax, Math.floor(druidLevel / 3));
  return row;
}

/** La Bête peut-elle être une forme connue à ce niveau ? (FP et Vitesse de vol, p. 80-81) */
export function beastAllowed(b: { cr: string; speed: { fly?: number } }, rules: { crMax: number; fly: boolean }): boolean {
  return challengeValue(b.cr) <= rules.crMax && (rules.fly || !b.speed.fly);
}

export const beastByName = (name: string) => BEASTS.find((b) => b.name.toLowerCase() === name.trim().toLowerCase()) ?? null;

/** Attaque d'une Bête, prête pour le lancer du téléphone (bonus et dégâts lus dans le texte du profil). */
export interface BeastAttack {
  id: string; // « bete:Loup:0 »
  name: string;
  attackBonus: string; // « +4 »
  damage: string; // « 1d6+2 perforant »
  notes: string; // texte complet du profil
}

/** « Corps à corps : +4, allonge 1,50 m. Touché : 5 (1d6 + 2) dégâts perforants… » → bonus et dégâts. */
export function beastAttacks(b: (typeof BEASTS)[number]): BeastAttack[] {
  return b.actions.flatMap((a, i) => {
    const m = /(?:Corps à corps|À distance) : ([+-]\d+)/.exec(a.desc);
    if (!m) return [];
    const dice = /Touché : \d+ \(([^)]+)\) dégâts? ([a-zéèêàç]+)/i.exec(a.desc);
    const flat = /Touché : (\d+) dégâts? ([a-zéèêàç]+)/i.exec(a.desc);
    const damage = dice ? `${dice[1].replace(/\s+/g, '')} ${dice[2]}` : flat ? `${flat[1]} ${flat[2]}` : '';
    return [{ id: `bete:${b.name}:${i}`, name: a.name, attackBonus: m[1], damage, notes: a.desc }];
  });
}
