import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { exportCampaign } from './campaignFile.js';
import {
  SPELL_FX,
  withRage,
  withEffect,
  AREA_SHAPES,
  type AreaShape,
  abilityMod,
  proficiencyForLevel,
  SKILLS,
  DEFAULT_GM_SETTINGS,
  DEFAULT_SCENE,
  DEFAULT_SCENE_NAME,
  SIZE_CELLS,
  type Ability,
  type Asset,
  type AssetKind,
  type DecalImage,
  type Character,
  type Combat,
  type CharacterAttack,
  type CharacterClass,
  type CharacterChoice,
  type ClassInfo,
  type CharacterFeat,
  type FeatCategory,
  type FeatInfo,
  type CreatureSize,
  type BackgroundInfo,
  type RaceAction,
  type RaceInfo,
  type TraitEffect,
  type CharacterFeature,
  type CharacterItem,
  type ItemCharges,
  type CharacterSpell,
  type CharacterSpellSlot,
  type CharacterResource,
  type CharacterSummary,
  type Creature,
  type FeatureSource,
  type GmSettings,
  type SpellMechanics,
  type SpellSummary,
  type SpellInput,
  type SpellUsage,
  type SkillKey,
  type Scene,
  type SceneSummary,
  type Sound,
  type Spell,
  type SpellData,
  type Spellcasting,
  type LinkedTokenField,
  type TokenTemplate,
  type Token,
  type ArmorState,
} from '../src/shared/types.js';
import { guessScaling } from '../src/shared/spellScaling.js';
import { imageSize } from './imageSize.js';
import { CLASS_FEATURES } from './classFeatures.js';
import { BEASTS, beastAttacks, beastByName, wildShapeRules } from '../src/shared/beasts.js';
import { ARMORS, ARMOR_CATEGORY_LABELS, armorOfItem, trainedFor, type ArmorCategory } from '../src/shared/armor.js';
import { hitPointsOf } from '../src/shared/creation.js';
import { WEAPONS, parseGear, proficientWith, weaponAttack, weaponOfItem } from '../src/shared/weapons.js';
import { BACKGROUNDS, CLASSES, FEATS, RACES, SPELLS } from './seed.js';
import { ITEM_BATCHES } from './itemSeeds.js';
import { CREATURE_BATCHES } from './creatureSeeds.js';
import { EMPTY_ITEM, type CatalogItem, type ItemInput } from '../src/shared/items.js';

/**
 * Migrations du schéma, dans l'ordre. On n'en modifie JAMAIS une déjà publiée :
 * pour changer la base, on ajoute une nouvelle entrée à la fin.
 * `PRAGMA user_version` retient combien ont déjà été appliquées.
 */
const MIGRATIONS: string[] = [
  /* 1 — création */ `
  CREATE TABLE assets (
    id          TEXT PRIMARY KEY,
    file        TEXT NOT NULL UNIQUE,          -- nom du fichier dans uploads/
    name        TEXT NOT NULL DEFAULT '',
    kind        TEXT NOT NULL DEFAULT 'map' CHECK (kind IN ('map', 'token', 'handout')),
    tags        TEXT NOT NULL DEFAULT '[]',     -- JSON : ["donjon", "nuit"]
    width       INTEGER NOT NULL DEFAULT 0,
    height      INTEGER NOT NULL DEFAULT 0,
    hash        TEXT NOT NULL UNIQUE,          -- empreinte SHA-256 : évite les doublons
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE creatures (
    id                      TEXT PRIMARY KEY,
    name                    TEXT NOT NULL,
    kind                    TEXT NOT NULL DEFAULT 'monster' CHECK (kind IN ('monster', 'npc', 'pc')),
    size                    TEXT NOT NULL DEFAULT 'medium'
                            CHECK (size IN ('tiny', 'small', 'medium', 'large', 'huge', 'gargantuan')),
    creature_type           TEXT NOT NULL DEFAULT '',
    alignment               TEXT NOT NULL DEFAULT '',
    ac                      INTEGER NOT NULL DEFAULT 10,
    ac_note                 TEXT NOT NULL DEFAULT '',
    hp_max                  INTEGER NOT NULL DEFAULT 1,
    hit_dice                TEXT NOT NULL DEFAULT '',
    speed                   TEXT NOT NULL DEFAULT '{"walk":9}',  -- JSON, en mètres
    str                     INTEGER NOT NULL DEFAULT 10,
    dex                     INTEGER NOT NULL DEFAULT 10,
    con                     INTEGER NOT NULL DEFAULT 10,
    int                     INTEGER NOT NULL DEFAULT 10,
    wis                     INTEGER NOT NULL DEFAULT 10,
    cha                     INTEGER NOT NULL DEFAULT 10,
    saves                   TEXT NOT NULL DEFAULT '{}',  -- JSON {"dex": 4}
    skills                  TEXT NOT NULL DEFAULT '{}',  -- JSON {"Discrétion": 6}
    damage_vulnerabilities  TEXT NOT NULL DEFAULT '',
    damage_resistances      TEXT NOT NULL DEFAULT '',
    damage_immunities       TEXT NOT NULL DEFAULT '',
    condition_immunities    TEXT NOT NULL DEFAULT '',
    senses                  TEXT NOT NULL DEFAULT '',
    passive_perception      INTEGER NOT NULL DEFAULT 10,
    languages               TEXT NOT NULL DEFAULT '',
    cr                      TEXT NOT NULL DEFAULT '0',
    xp                      INTEGER NOT NULL DEFAULT 0,
    proficiency_bonus       INTEGER NOT NULL DEFAULT 2,
    class_level             TEXT NOT NULL DEFAULT '',
    traits                  TEXT NOT NULL DEFAULT '[]',  -- JSON [{"name": "...", "desc": "..."}]
    actions                 TEXT NOT NULL DEFAULT '[]',
    bonus_actions           TEXT NOT NULL DEFAULT '[]',
    reactions               TEXT NOT NULL DEFAULT '[]',
    legendary_actions       TEXT NOT NULL DEFAULT '[]',
    notes                   TEXT NOT NULL DEFAULT '',
    token_asset_id          TEXT REFERENCES assets(id) ON DELETE SET NULL,
    source                  TEXT NOT NULL DEFAULT '',
    created_at              TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at              TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX creatures_name ON creatures(name);

  CREATE TABLE scenes (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    map_asset_id  TEXT REFERENCES assets(id) ON DELETE SET NULL,
    grid          TEXT NOT NULL,   -- JSON (taille, décalage, couleur…)
    view          TEXT NOT NULL,   -- JSON (cadrage de la télé)
    notes         TEXT NOT NULL DEFAULT '',
    sort_order    INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE tokens (
    id              TEXT PRIMARY KEY,
    scene_id        TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
    creature_id     TEXT REFERENCES creatures(id) ON DELETE SET NULL,
    name            TEXT NOT NULL,
    color           TEXT NOT NULL,
    size            INTEGER NOT NULL DEFAULT 1,
    col             INTEGER NOT NULL,
    row             INTEGER NOT NULL,
    image_asset_id  TEXT REFERENCES assets(id) ON DELETE SET NULL,
    hidden          INTEGER NOT NULL DEFAULT 0,   -- 0/1
    hp_current      INTEGER,
    hp_temp         INTEGER NOT NULL DEFAULT 0,
    conditions      TEXT NOT NULL DEFAULT '[]',   -- JSON ["à terre"]
    initiative      INTEGER,
    sort_order      INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX tokens_scene ON tokens(scene_id);

  CREATE TABLE settings (
    key    TEXT PRIMARY KEY,
    value  TEXT NOT NULL   -- JSON
  );
  `,

  /* 2 — brouillard de guerre */ `
  ALTER TABLE scenes ADD COLUMN fog_enabled INTEGER NOT NULL DEFAULT 0;      -- 0/1
  ALTER TABLE scenes ADD COLUMN fog_gm_opacity REAL NOT NULL DEFAULT 0.5;    -- opacité côté MJ

  CREATE TABLE fog_zones (
    id          TEXT PRIMARY KEY,
    scene_id    TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
    name        TEXT NOT NULL DEFAULT '',
    kind        TEXT NOT NULL DEFAULT 'polygon' CHECK (kind IN ('rect', 'polygon')),
    points      TEXT NOT NULL,                  -- JSON [x1, y1, x2, y2, …] en pixels de la carte
    revealed    INTEGER NOT NULL DEFAULT 0,     -- 0 = cachée aux joueurs, 1 = révélée
    sort_order  INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX fog_zones_scene ON fog_zones(scene_id);
  `,

  /* 3 — bibliothèque « Mes pions » */ `
  CREATE TABLE token_templates (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    color           TEXT NOT NULL DEFAULT '#2f6fdf',
    size            INTEGER NOT NULL DEFAULT 1,
    image_asset_id  TEXT REFERENCES assets(id) ON DELETE SET NULL,
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
  );
  -- Chaque pion posé sur une carte peut être lié à un pion de la bibliothèque.
  ALTER TABLE tokens ADD COLUMN template_id TEXT REFERENCES token_templates(id) ON DELETE SET NULL;
  CREATE INDEX tokens_template ON tokens(template_id);
  `,

  /* 4 — incantation des créatures, sorts, lien pion ↔ fiche */ `
  -- Incantation (NULL = la créature ne lance pas de sorts)
  ALTER TABLE creatures ADD COLUMN spell_ability TEXT;                    -- 'wis', 'int', 'cha'…
  ALTER TABLE creatures ADD COLUMN spell_save_dc INTEGER;                 -- DD de sauvegarde des sorts
  ALTER TABLE creatures ADD COLUMN spell_attack INTEGER;                  -- bonus pour toucher avec un sort
  ALTER TABLE creatures ADD COLUMN spellcaster_level INTEGER;             -- « lanceur de sorts de niveau 1 »
  ALTER TABLE creatures ADD COLUMN spell_list TEXT NOT NULL DEFAULT '';   -- liste de sorts : « clerc »…

  -- Les sorts. Pour l'instant seuls name / name_en / level sont remplis ; le reste viendra plus tard.
  CREATE TABLE spells (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL,                     -- nom français
    name_en       TEXT NOT NULL DEFAULT '',          -- nom anglais (VO)
    level         INTEGER NOT NULL DEFAULT 0 CHECK (level BETWEEN 0 AND 9),  -- 0 = sort mineur
    school        TEXT NOT NULL DEFAULT '',          -- école de magie
    casting_time  TEXT NOT NULL DEFAULT '',          -- temps d'incantation
    range         TEXT NOT NULL DEFAULT '',          -- portée (en mètres)
    components    TEXT NOT NULL DEFAULT '',          -- V, S, M (…)
    duration      TEXT NOT NULL DEFAULT '',
    description   TEXT NOT NULL DEFAULT '',
    source        TEXT NOT NULL DEFAULT '',
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX spells_name ON spells(name COLLATE NOCASE);

  -- Quels sorts connaît chaque créature (lien créature ↔ sort)
  CREATE TABLE creature_spells (
    creature_id  TEXT NOT NULL REFERENCES creatures(id) ON DELETE CASCADE,
    spell_id     TEXT NOT NULL REFERENCES spells(id) ON DELETE CASCADE,
    uses         TEXT NOT NULL DEFAULT '',   -- « à volonté », « 1/jour »… ; vide = utilise les emplacements
    sort_order   INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (creature_id, spell_id)
  );

  -- Emplacements de sorts par niveau (ex. niveau 1 : 3 emplacements)
  CREATE TABLE creature_spell_slots (
    creature_id  TEXT NOT NULL REFERENCES creatures(id) ON DELETE CASCADE,
    level        INTEGER NOT NULL CHECK (level BETWEEN 1 AND 9),
    slots        INTEGER NOT NULL,
    PRIMARY KEY (creature_id, level)
  );

  -- Un pion de « Mes pions » peut être relié à une fiche : ses exemplaires posés en reçoivent les PV.
  ALTER TABLE token_templates ADD COLUMN creature_id TEXT REFERENCES creatures(id) ON DELETE SET NULL;
  `,

  /* 5 — PV max propres à un pion */ `
  -- Vide = les PV max de la fiche liée. Rempli = PV max propres à ce pion (ex. un PJ sans fiche).
  ALTER TABLE tokens ADD COLUMN hp_max INTEGER;
  `,

  /* 6 — sorts : comme sur une fiche de sort */ `
  ALTER TABLE spells ADD COLUMN higher_levels TEXT NOT NULL DEFAULT '';      -- « Aux niveaux supérieurs. … »
  ALTER TABLE spells ADD COLUMN concentration INTEGER NOT NULL DEFAULT 0;    -- 0/1
  ALTER TABLE spells ADD COLUMN ritual INTEGER NOT NULL DEFAULT 0;           -- 0/1 (rituel)
  `,

  /* 7 — sons, et effet + son des sorts au lancement */ `
  CREATE TABLE sounds (
    id          TEXT PRIMARY KEY,
    file        TEXT NOT NULL UNIQUE,     -- fichier dans uploads/sounds/
    name        TEXT NOT NULL DEFAULT '',
    hash        TEXT NOT NULL UNIQUE,     -- empreinte : évite les doublons
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
  ALTER TABLE spells ADD COLUMN fx TEXT NOT NULL DEFAULT '';         -- effet visuel au lancement : '' (aucun), 'halo'
  ALTER TABLE spells ADD COLUMN fx_color TEXT NOT NULL DEFAULT '';   -- couleur de l'effet
  ALTER TABLE spells ADD COLUMN sound_id TEXT REFERENCES sounds(id) ON DELETE SET NULL;  -- son joué sur la télé
  `,

  /* 8 — fiches des personnages joueurs + catalogues (classes, races, historiques, objets, capacités) */ `
  -- ---------- Catalogues : saisis une fois, partagés par tous les personnages
  CREATE TABLE classes (
    id             TEXT PRIMARY KEY,
    name           TEXT NOT NULL,                   -- « Occultiste »
    hit_die        TEXT NOT NULL DEFAULT '',        -- « d8 »
    spell_ability  TEXT,                            -- caractéristique d'incantation ('cha'…), NULL = pas de sorts
    save_profs     TEXT NOT NULL DEFAULT '[]',      -- JSON : sauvegardes maîtrisées ["wis","cha"]
    description    TEXT NOT NULL DEFAULT '',
    source         TEXT NOT NULL DEFAULT '',
    created_at     TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX classes_name ON classes(name COLLATE NOCASE);

  CREATE TABLE races (
    id           TEXT PRIMARY KEY,
    name         TEXT NOT NULL,                     -- « Tieffelin »
    size         TEXT NOT NULL DEFAULT 'medium'
                 CHECK (size IN ('tiny', 'small', 'medium', 'large', 'huge', 'gargantuan')),
    speed_m      REAL NOT NULL DEFAULT 9,           -- vitesse en mètres
    description  TEXT NOT NULL DEFAULT '',
    source       TEXT NOT NULL DEFAULT '',
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX races_name ON races(name COLLATE NOCASE);

  CREATE TABLE backgrounds (
    id           TEXT PRIMARY KEY,
    name         TEXT NOT NULL,                     -- historique : « Hanté »
    description  TEXT NOT NULL DEFAULT '',
    source       TEXT NOT NULL DEFAULT '',
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX backgrounds_name ON backgrounds(name COLLATE NOCASE);

  CREATE TABLE items (
    id           TEXT PRIMARY KEY,
    name         TEXT NOT NULL,                     -- « Dague »
    category     TEXT NOT NULL DEFAULT '',          -- arme, armure, équipement, outil…
    weight_kg    REAL,                              -- poids unitaire (vide = non renseigné)
    cost         TEXT NOT NULL DEFAULT '',          -- « 2 po »
    damage       TEXT NOT NULL DEFAULT '',          -- armes : « 1d4 perforant »
    properties   TEXT NOT NULL DEFAULT '',          -- « finesse, légère, lancer (portée 6 m/18 m) »
    description  TEXT NOT NULL DEFAULT '',
    source       TEXT NOT NULL DEFAULT '',
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX items_name ON items(name COLLATE NOCASE);

  -- Capacités et traits (de classe, de race, d'historique, dons…)
  CREATE TABLE features (
    id           TEXT PRIMARY KEY,
    name         TEXT NOT NULL,                     -- « Magie de pacte »
    description  TEXT NOT NULL DEFAULT '',
    source_type  TEXT NOT NULL DEFAULT 'autre' CHECK (source_type IN ('classe', 'race', 'historique', 'don', 'autre')),
    source_id    TEXT,                              -- id de la classe / race / historique d'origine
    level        INTEGER,                           -- niveau de classe où on l'obtient
    source       TEXT NOT NULL DEFAULT '',
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX features_name ON features(name COLLATE NOCASE);

  -- ---------- Le personnage
  CREATE TABLE characters (
    id               TEXT PRIMARY KEY,
    name             TEXT NOT NULL,
    player_name      TEXT NOT NULL DEFAULT '',
    race_id          TEXT REFERENCES races(id) ON DELETE SET NULL,
    background_id    TEXT REFERENCES backgrounds(id) ON DELETE SET NULL,
    alignment        TEXT NOT NULL DEFAULT '',
    xp               INTEGER NOT NULL DEFAULT 0,
    -- caractéristiques (les modificateurs sont calculés)
    str              INTEGER NOT NULL DEFAULT 10,
    dex              INTEGER NOT NULL DEFAULT 10,
    con              INTEGER NOT NULL DEFAULT 10,
    int              INTEGER NOT NULL DEFAULT 10,
    wis              INTEGER NOT NULL DEFAULT 10,
    cha              INTEGER NOT NULL DEFAULT 10,
    -- cases cochées de la fiche
    save_profs       TEXT NOT NULL DEFAULT '[]',    -- JSON ["wis","cha"]
    skill_profs      TEXT NOT NULL DEFAULT '{}',    -- JSON {"arcana":1} (1 = maîtrise, 2 = expertise)
    bonuses          TEXT NOT NULL DEFAULT '{}',    -- JSON bonus divers {"initiative":1}
    -- combat
    ac               INTEGER NOT NULL DEFAULT 10,   -- telle qu'écrite (dépend de l'armure portée)
    speed_m          REAL NOT NULL DEFAULT 9,
    hp_max           INTEGER NOT NULL DEFAULT 1,
    hp_current       INTEGER,                       -- vide = PV au maximum
    hp_temp          INTEGER NOT NULL DEFAULT 0,
    hit_dice_used    INTEGER NOT NULL DEFAULT 0,
    death_successes  INTEGER NOT NULL DEFAULT 0 CHECK (death_successes BETWEEN 0 AND 3),
    death_failures   INTEGER NOT NULL DEFAULT 0 CHECK (death_failures BETWEEN 0 AND 3),
    inspiration      INTEGER NOT NULL DEFAULT 0,    -- 0/1
    -- maîtrises et langues
    prof_weapons     TEXT NOT NULL DEFAULT '',
    prof_armor       TEXT NOT NULL DEFAULT '',
    prof_tools       TEXT NOT NULL DEFAULT '',
    languages        TEXT NOT NULL DEFAULT '',
    -- pièces : cuivre, argent, électrum, or, platine
    cp               INTEGER NOT NULL DEFAULT 0,
    sp               INTEGER NOT NULL DEFAULT 0,
    ep               INTEGER NOT NULL DEFAULT 0,
    gp               INTEGER NOT NULL DEFAULT 0,
    pp               INTEGER NOT NULL DEFAULT 0,
    -- personnalité
    personality      TEXT NOT NULL DEFAULT '',
    ideals           TEXT NOT NULL DEFAULT '',
    bonds            TEXT NOT NULL DEFAULT '',
    flaws            TEXT NOT NULL DEFAULT '',
    -- page 2
    age              TEXT NOT NULL DEFAULT '',
    height           TEXT NOT NULL DEFAULT '',
    weight           TEXT NOT NULL DEFAULT '',
    eyes             TEXT NOT NULL DEFAULT '',
    skin             TEXT NOT NULL DEFAULT '',
    hair             TEXT NOT NULL DEFAULT '',
    appearance       TEXT NOT NULL DEFAULT '',
    backstory        TEXT NOT NULL DEFAULT '',
    allies           TEXT NOT NULL DEFAULT '',
    extra_features   TEXT NOT NULL DEFAULT '',
    treasure         TEXT NOT NULL DEFAULT '',
    -- divers
    access_code      TEXT NOT NULL UNIQUE,          -- code secret du lien / QR code du joueur (téléphone)
    token_asset_id   TEXT REFERENCES assets(id) ON DELETE SET NULL,
    notes            TEXT NOT NULL DEFAULT '',
    created_at       TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE character_classes (
    character_id  TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    class_id      TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    subclass      TEXT NOT NULL DEFAULT '',         -- « Fiélon »
    level         INTEGER NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 20),
    sort_order    INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (character_id, class_id)
  );

  CREATE TABLE character_spells (
    character_id  TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    spell_id      TEXT NOT NULL REFERENCES spells(id) ON DELETE CASCADE,
    prepared      INTEGER NOT NULL DEFAULT 0,       -- 0/1 (case cochée sur la fiche)
    sort_order    INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (character_id, spell_id)
  );

  CREATE TABLE character_spell_slots (
    character_id  TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    level         INTEGER NOT NULL CHECK (level BETWEEN 1 AND 9),
    kind          TEXT NOT NULL DEFAULT 'normal' CHECK (kind IN ('normal', 'pacte')),
    max           INTEGER NOT NULL,
    used          INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (character_id, level, kind)
  );

  CREATE TABLE character_items (
    id            TEXT PRIMARY KEY,
    character_id  TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    item_id       TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    quantity      INTEGER NOT NULL DEFAULT 1,
    equipped      INTEGER NOT NULL DEFAULT 0,       -- 0/1
    notes         TEXT NOT NULL DEFAULT '',
    sort_order    INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX character_items_character ON character_items(character_id);

  -- Lignes « Attaques et incantations », telles qu'écrites sur la fiche
  CREATE TABLE character_attacks (
    id            TEXT PRIMARY KEY,
    character_id  TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    name          TEXT NOT NULL,
    attack_bonus  TEXT NOT NULL DEFAULT '',         -- « +3 »
    damage        TEXT NOT NULL DEFAULT '',         -- « 1d4+1 perforant »
    notes         TEXT NOT NULL DEFAULT '',
    item_id       TEXT REFERENCES items(id) ON DELETE SET NULL,
    sort_order    INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX character_attacks_character ON character_attacks(character_id);

  CREATE TABLE character_features (
    character_id  TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    feature_id    TEXT NOT NULL REFERENCES features(id) ON DELETE CASCADE,
    sort_order    INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (character_id, feature_id)
  );

  -- Un pion de « Mes pions » peut être relié à un personnage joueur
  ALTER TABLE token_templates ADD COLUMN character_id TEXT REFERENCES characters(id) ON DELETE SET NULL;

  -- ---------- Sorts : ce qu'il faut pour les lancer avec un jet de dé
  ALTER TABLE spells ADD COLUMN resolution TEXT NOT NULL DEFAULT ''
    CHECK (resolution IN ('', 'attaque_distance', 'attaque_cac', 'sauvegarde', 'automatique'));
  ALTER TABLE spells ADD COLUMN save_ability TEXT NOT NULL DEFAULT '';   -- 'dex', 'wis'… (jet de sauvegarde)
  ALTER TABLE spells ADD COLUMN damage TEXT NOT NULL DEFAULT '';         -- « 1d10 force »
  ALTER TABLE spells ADD COLUMN range_m REAL;                            -- portée en mètres
  `,

  /* 9 — lancer un sort depuis le téléphone : rayons, son d'impact */ `
  -- Nombre de rayons / d'attaques selon le niveau du personnage, ex. {"1":1,"5":2,"11":3,"17":4} (vide = 1)
  ALTER TABLE spells ADD COLUMN rays TEXT NOT NULL DEFAULT '';
  -- Son joué quand le jet d'attaque est validé, que ça touche ou non (sound_id = son au lancement)
  ALTER TABLE spells ADD COLUMN sound_impact_id TEXT REFERENCES sounds(id) ON DELETE SET NULL;
  `,

  /* 10 — sorts : classes qui les ont (comme sur la fiche : « (Barde, Ensorceleur, Occultiste, Magicien) ») */ `
  ALTER TABLE spells ADD COLUMN classes TEXT NOT NULL DEFAULT '';
  `,

  /* 11 — sorts « jet de dé seulement » (ex. Soins) : le jet soigne ou blesse, + modificateur d'incantation ou non */ `
  ALTER TABLE spells ADD COLUMN roll_effect TEXT NOT NULL DEFAULT 'degats' CHECK (roll_effect IN ('degats', 'soins'));
  ALTER TABLE spells ADD COLUMN add_ability_mod INTEGER NOT NULL DEFAULT 0;   -- 0/1
  `,

  /* 12 — décors posés sur la carte (flaque de sang…) et bibliothèque « Mes décors » */ `
  CREATE TABLE decal_images (
    id          TEXT PRIMARY KEY,
    asset_id    TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    name        TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE scene_decals (
    id          TEXT PRIMARY KEY,
    scene_id    TEXT NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
    asset_id    TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
    x           REAL NOT NULL,                 -- centre, en pixels de la carte
    y           REAL NOT NULL,
    size        REAL NOT NULL DEFAULT 1,       -- largeur en cases
    rotation    REAL NOT NULL DEFAULT 0,       -- degrés
    opacity     REAL NOT NULL DEFAULT 1,
    blend       TEXT NOT NULL DEFAULT 'multiply' CHECK (blend IN ('multiply', 'normal')),
    sort_order  INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX scene_decals_scene ON scene_decals(scene_id);
  `,

  /* 13 — sorts à jet de sauvegarde : en cas de réussite, moitié des dégâts ou aucun */ `
  ALTER TABLE spells ADD COLUMN save_success TEXT NOT NULL DEFAULT 'moitie' CHECK (save_success IN ('moitie', 'aucun'));
  -- Sorts déjà saisis : sans « moitié » dans le texte, une réussite annule tout (ex. Aspersion acide).
  UPDATE spells SET save_success = 'aucun' WHERE resolution = 'sauvegarde' AND description NOT LIKE '%moitié%';
  `,

  /* 14 — sorts de zone : rayon autour du point visé (MdJ 2024 p. 375, Sphère) */ `
  ALTER TABLE spells ADD COLUMN area_radius_m REAL;   -- NULL = une seule cible
  `,

  /* 15 — combat : initiative, ordre des tours, round (un combat par carte) */ `
  -- JSON (type Combat) : phase, round, tour en cours, combattants (pion, initiative, surpris,
  -- concentration, rappels de début / fin de tour). NULL = pas de combat sur cette carte.
  ALTER TABLE scenes ADD COLUMN combat TEXT;
  `,

  /* 16 — forme des zones : Sphère (rayon) ou Cube / carré au sol (arête) (MdJ 2024 p. 364, 375) */ `
  -- 'cube' : area_radius_m contient alors la longueur de l'arête, et non un rayon.
  ALTER TABLE spells ADD COLUMN area_shape TEXT NOT NULL DEFAULT 'sphere' CHECK (area_shape IN ('sphere', 'cube'));
  `,

  /* 17 — zones qui partent du lanceur : Émanation, Cône, Cube depuis le lanceur (MdJ 2024 p. 364, 365) */ `
  -- SQLite ne sait pas modifier un CHECK : on refait la colonne.
  ALTER TABLE spells ADD COLUMN area_shape2 TEXT NOT NULL DEFAULT 'sphere'
    CHECK (area_shape2 IN ('sphere', 'cube', 'emanation', 'cone', 'cube_lanceur'));
  UPDATE spells SET area_shape2 = area_shape;
  ALTER TABLE spells DROP COLUMN area_shape;
  ALTER TABLE spells RENAME COLUMN area_shape2 TO area_shape;
  `,

  /* 18 — montée en puissance des sorts en base (MdJ 2024 p. 236) au lieu de la lire dans le texte au lancement */ `
  ALTER TABLE spells ADD COLUMN cantrip_dice TEXT NOT NULL DEFAULT '';               -- JSON { "5": "2d10" } (sort mineur)
  ALTER TABLE spells ADD COLUMN upcast_dice TEXT NOT NULL DEFAULT '';                -- « 1d6 » par niveau d'emplacement
  ALTER TABLE spells ADD COLUMN upcast_targets INTEGER NOT NULL DEFAULT 0;           -- cibles / rayons en plus par niveau
  `,

  /* 19 — sous-classes en catalogue (rattachées à leur classe) ; la fiche choisit au lieu d'écrire */ `
  ALTER TABLE classes ADD COLUMN subclass_level INTEGER;   -- niveau de classe où l'on choisit la sous-classe (ex. 3)
  CREATE TABLE subclasses (
    id           TEXT PRIMARY KEY,
    class_id     TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    name         TEXT NOT NULL,                     -- « Protecteur Fiélon »
    description  TEXT NOT NULL DEFAULT '',
    source       TEXT NOT NULL DEFAULT '',
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX subclasses_name ON subclasses(class_id, name COLLATE NOCASE);
  ALTER TABLE character_classes ADD COLUMN subclass_id TEXT REFERENCES subclasses(id) ON DELETE SET NULL;
  -- Les sous-classes déjà écrites sur les fiches deviennent des entrées du catalogue (rien n'est perdu).
  INSERT INTO subclasses (id, class_id, name)
    SELECT lower(hex(randomblob(16))), class_id, trim(subclass) FROM character_classes
    WHERE trim(subclass) != '' GROUP BY class_id, trim(subclass) COLLATE NOCASE;
  UPDATE character_classes SET subclass_id = (
    SELECT s.id FROM subclasses s WHERE s.class_id = character_classes.class_id AND s.name = trim(character_classes.subclass) COLLATE NOCASE
  );
  ALTER TABLE character_classes DROP COLUMN subclass;
  `,

  /* 20 — espèces en catalogue (MdJ 2024 p. 177 : type de créature, taille, Vitesse, traits spéciaux) : variantes
          (héritage, lignée, ancêtre), traits par niveau avec effets calculables, choix du personnage (builder) */ `
  -- La table garde son nom « races » ; l'interface dit « Espèce », comme le livre de 2024.
  ALTER TABLE races ADD COLUMN creature_type TEXT NOT NULL DEFAULT 'Humanoïde';
  ALTER TABLE races ADD COLUMN size_options TEXT NOT NULL DEFAULT '[]';  -- JSON ["medium","small"] ; [] = la colonne size seule
  ALTER TABLE races ADD COLUMN variant_label TEXT NOT NULL DEFAULT '';   -- « Héritage fiélon », « Ancêtre draconique » ; '' = pas de variante

  -- Variante d'une espèce, choisie à la création : héritage du tieffelin, lignée de l'elfe, dragon du drakéide…
  CREATE TABLE race_variants (
    id           TEXT PRIMARY KEY,
    race_id      TEXT NOT NULL REFERENCES races(id) ON DELETE CASCADE,
    name         TEXT NOT NULL,                     -- « Infernal »
    description  TEXT NOT NULL DEFAULT '',
    source       TEXT NOT NULL DEFAULT '',
    sort_order   INTEGER NOT NULL DEFAULT 0,
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX race_variants_name ON race_variants(race_id, name COLLATE NOCASE);

  -- Trait spécial d'une espèce (ou d'une seule de ses variantes), obtenu à partir d'un niveau de personnage.
  CREATE TABLE race_traits (
    id           TEXT PRIMARY KEY,
    race_id      TEXT NOT NULL REFERENCES races(id) ON DELETE CASCADE,
    variant_id   TEXT REFERENCES race_variants(id) ON DELETE CASCADE,  -- NULL = toutes les variantes
    name         TEXT NOT NULL,                     -- « Vision dans le noir »
    description  TEXT NOT NULL DEFAULT '',          -- texte du livre
    min_level    INTEGER NOT NULL DEFAULT 1 CHECK (min_level BETWEEN 1 AND 20),  -- niveau de PERSONNAGE
    effects      TEXT NOT NULL DEFAULT '[]',        -- JSON TraitEffect[] : ce que l'appli calcule (vide = texte seul)
    source       TEXT NOT NULL DEFAULT '',
    sort_order   INTEGER NOT NULL DEFAULT 0,
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX race_traits_race ON race_traits(race_id);

  -- Le personnage : variante et taille choisies (la taille parmi size_options de l'espèce).
  ALTER TABLE characters ADD COLUMN race_variant_id TEXT REFERENCES race_variants(id) ON DELETE SET NULL;
  ALTER TABLE characters ADD COLUMN size TEXT
    CHECK (size IS NULL OR size IN ('tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'));

  -- Choix faits pour un trait (character builder) : caractéristique d'incantation des sorts d'espèce, compétence
  -- au choix… Un trait déclare ses choix dans effects ({ "type": "choix", "key": … }) ; la réponse est ici.
  -- source_kind/source_id : d'où vient le choix ('race_trait' + id du trait ; plus tard classe, historique, don).
  CREATE TABLE character_choices (
    character_id  TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    source_kind   TEXT NOT NULL CHECK (source_kind IN ('race_trait', 'classe', 'sous_classe', 'historique', 'don')),
    source_id     TEXT NOT NULL,
    choice_key    TEXT NOT NULL,                    -- « spell_ability »
    value         TEXT NOT NULL,                    -- JSON : "cha", ["arcana","history"]…
    PRIMARY KEY (character_id, source_kind, source_id, choice_key)
  );
  `,

  /* 21 — catalogue des dons (MdJ 2024 chapitre 5) et dons des personnages */ `
  CREATE TABLE feats (
    id            TEXT PRIMARY KEY,                 -- stable : « feat:doue »
    name          TEXT NOT NULL,
    category      TEXT NOT NULL CHECK (category IN ('origines', 'general', 'style_combat', 'faveur_epique')),
    prerequisite  TEXT NOT NULL DEFAULT '',         -- texte du livre ; '' = aucun
    repeatable    INTEGER NOT NULL DEFAULT 0,       -- 0/1 « Répétable »
    description   TEXT NOT NULL DEFAULT '',
    effects       TEXT NOT NULL DEFAULT '[]',       -- JSON TraitEffect[] (mêmes effets que les traits d'espèce)
    source        TEXT NOT NULL DEFAULT '',
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE UNIQUE INDEX feats_name ON feats(name COLLATE NOCASE);

  -- Un don du personnage : une ligne par don pris (un don répétable peut avoir plusieurs lignes).
  -- Ses choix (compétences de Doué…) sont dans character_choices, source_kind 'don', source_id = id de cette ligne.
  CREATE TABLE character_feats (
    id            TEXT PRIMARY KEY,
    character_id  TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    feat_id       TEXT NOT NULL REFERENCES feats(id) ON DELETE CASCADE,
    origin_kind   TEXT NOT NULL CHECK (origin_kind IN ('race_trait', 'historique', 'classe', 'manuel')),
    origin_id     TEXT NOT NULL DEFAULT '',
    sort_order    INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX character_feats_character ON character_feats(character_id);
  `,

  // v22 : historiques du Manuel des joueurs 2024 (p. 177-185). Ce que l'historique apporte est déclaré en effets
  // (choix des valeurs de caractéristique, maîtrises, outil, équipement) ; feat_id = le don d'origines accordé,
  // feat_preset = ses choix imposés par l'historique (Initié à la magie : la liste de sorts).
  `
  ALTER TABLE backgrounds ADD COLUMN effects TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE backgrounds ADD COLUMN feat_id TEXT REFERENCES feats(id) ON DELETE SET NULL;
  ALTER TABLE backgrounds ADD COLUMN feat_preset TEXT NOT NULL DEFAULT '{}';
  `,

  // v23 : traits de base des classes (MdJ 2024 ch. 3) : effects = ce que la classe apporte au niveau 1 de personnage
  // (compétences au choix, armes, armures, outils, équipement A/B) ; multiclass_effects = ce qu'elle apporte quand
  // elle est prise en multiclassage (encadré « En tant que personnage multiclassé »).
  `
  ALTER TABLE classes ADD COLUMN effects TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE classes ADD COLUMN multiclass_effects TEXT NOT NULL DEFAULT '[]';
  `,

  // v24 : aptitudes de classe par niveau (MdJ 2024 ch. 3) et options qu'elles font choisir (Manifestations occultes).
  // Ids stables (« class:occultiste/1/magie de pacte ») : les choix des personnages restent attachés.
  `
  CREATE TABLE class_features (
    id            TEXT PRIMARY KEY,
    class_id      TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    subclass_id   TEXT REFERENCES subclasses(id) ON DELETE CASCADE,  -- NULL = aptitude de la classe
    kind          TEXT NOT NULL DEFAULT 'aptitude' CHECK (kind IN ('aptitude', 'option')),
    grp           TEXT NOT NULL DEFAULT '',          -- option : « manifestation »
    name          TEXT NOT NULL,
    description   TEXT NOT NULL DEFAULT '',
    level         INTEGER NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 20),  -- niveau de CLASSE
    prerequisite  TEXT NOT NULL DEFAULT '',
    effects       TEXT NOT NULL DEFAULT '[]',        -- JSON TraitEffect[]
    source        TEXT NOT NULL DEFAULT '',
    sort_order    INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX class_features_class ON class_features(class_id);
  `,

  // v25 : ressources des aptitudes (Rage, points de Credo…) : seules les utilisations dépensées sont enregistrées,
  // le maximum se calcule d'après la classe et le niveau
  `
  CREATE TABLE character_resources (
    character_id  TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    key           TEXT NOT NULL,          -- « classId/rage »
    used          INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (character_id, key)
  );
  `,

  // v26 : Rage du Barbare en cours (MdJ 2024 p. 51) ; les pions du personnage portent l'effet « rage »
  `
  ALTER TABLE characters ADD COLUMN rage_active INTEGER NOT NULL DEFAULT 0;
  `,

  // v27 : dé d'Inspiration bardique reçu d'un Barde (MdJ 2024 p. 59) : {"die":"d8","from":"Lyra"} ou NULL
  `
  ALTER TABLE characters ADD COLUMN bardic_die TEXT;
  `,

  // v28 : CA et Vitesse calculées d'après l'armure équipée (MdJ 2024 p. 219). Fiches existantes : valeurs saisies gardées
  `
  ALTER TABLE characters ADD COLUMN ac_auto INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE characters ADD COLUMN speed_auto INTEGER NOT NULL DEFAULT 0;
  `,

  // v29 : Forme sauvage du Druide (MdJ 2024 p. 80-81) : formes connues ["Loup", …] et forme en cours {"form":"Loup"}
  `
  ALTER TABLE characters ADD COLUMN wild_forms TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE characters ADD COLUMN wild_shape TEXT;
  `,

  // v30 : Ensorceleur (MdJ 2024 p. 92-93) : Sorcellerie innée active, emplacements créés avec des points de Sorcellerie
  `
  ALTER TABLE characters ADD COLUMN innate_sorcery INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE character_spell_slots ADD COLUMN created INTEGER NOT NULL DEFAULT 0;
  `,

  // v31 : PV max calculés d'après les classes (MdJ 2024 p. 40, 42, 44) ; jets de dé de vie {"classId:niveau": 7}.
  // Fiches existantes : PV max saisi gardé
  `
  ALTER TABLE characters ADD COLUMN hp_auto INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE characters ADD COLUMN hp_rolls TEXT NOT NULL DEFAULT '{}';
  `,

  // v32 : équipement de départ ajouté à l'inventaire (MdJ 2024 p. 36, 41) : {"classe:class:guerrier": {"option":"A","gp":4}}
  `
  ALTER TABLE characters ADD COLUMN starting_gear TEXT NOT NULL DEFAULT '{}';
  `,

  // v33 : compendium des objets : nom anglais, rareté et harmonisation (objets magiques), mots-clés
  `
  ALTER TABLE items ADD COLUMN name_en TEXT NOT NULL DEFAULT '';
  ALTER TABLE items ADD COLUMN rarity TEXT NOT NULL DEFAULT '';
  ALTER TABLE items ADD COLUMN attunement TEXT NOT NULL DEFAULT '';
  ALTER TABLE items ADD COLUMN tags TEXT NOT NULL DEFAULT '';
  `,

  // v34 : objets magiques dans l'inventaire (MdJ 2024 p. 232) : identifié, texte vu avant identification, harmonisé, charges
  `
  ALTER TABLE character_items ADD COLUMN identified INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE character_items ADD COLUMN unidentified_text TEXT NOT NULL DEFAULT '';
  ALTER TABLE character_items ADD COLUMN attuned INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE character_items ADD COLUMN charges_max INTEGER;
  ALTER TABLE character_items ADD COLUMN charges_used INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE character_items ADD COLUMN charges_recharge TEXT NOT NULL DEFAULT 'aube';
  `,
];

type Row = Record<string, unknown>;

const newId = () => crypto.randomUUID();
const json = (v: unknown) => JSON.stringify(v ?? null);
const shapeOk = (v: unknown): AreaShape => ((AREA_SHAPES as readonly unknown[]).includes(v) ? (v as AreaShape) : 'sphere');
function parse<T>(v: unknown, fallback: T): T {
  try {
    return v == null ? fallback : (JSON.parse(String(v)) as T);
  } catch {
    return fallback;
  }
}

export type Db = ReturnType<typeof openDatabase>;

// Caractéristique d'incantation des sous-classes qui lancent des sorts (MdJ 2024 p. 110 : Chevalier occulte)
const ABILITY_SHORT: Record<Ability, string> = { str: 'For', dex: 'Dex', con: 'Con', int: 'Int', wis: 'Sag', cha: 'Cha' };
const SUBCLASS_SPELL_ABILITY: Record<string, Ability> = { 'Chevalier occulte': 'int', 'Arnaqueur arcanique': 'int' }; // p. 110, p. 173

export function openDatabase(dataDir: string) {
  const uploadsDir = path.join(dataDir, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const dbFile = path.join(dataDir, 'campagne.db');
  const db = new DatabaseSync(dbFile);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');

  /** Exécute fn dans une transaction : tout ou rien. */
  function tx<T>(fn: () => T): T {
    db.exec('BEGIN');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }

  // ------------------------------------------------------------ migrations
  const version = Number((db.prepare('PRAGMA user_version').get() as Row).user_version);
  if (version > 0 && version < MIGRATIONS.length) {
    // Sécurité : copie de la base telle qu'elle est AVANT de la faire évoluer.
    const dir = path.join(dataDir, 'backups');
    fs.mkdirSync(dir, { recursive: true });
    const target = path.join(dir, `avant-migration-v${version}-${Date.now()}.db`);
    db.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
  }
  for (let v = version; v < MIGRATIONS.length; v++) {
    tx(() => {
      db.exec(MIGRATIONS[v]);
      db.exec(`PRAGMA user_version = ${v + 1}`);
    });
  }

  // ------------------------------------------------------------ settings
  function getSetting<T>(key: string, fallback: T): T {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as Row | undefined;
    return row ? parse(row.value, fallback) : fallback;
  }
  function setSetting(key: string, value: unknown) {
    db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    ).run(key, json(value));
  }

  // ------------------------------------------------------------ assets
  const urlOf = (file: string) => `/uploads/${file}`;
  const fileOfUrl = (url: string | undefined) => (url?.startsWith('/uploads/') ? url.slice('/uploads/'.length) : null);

  function rowToAsset(r: Row): Asset {
    return {
      id: String(r.id),
      file: String(r.file),
      url: urlOf(String(r.file)),
      name: String(r.name),
      kind: r.kind as AssetKind,
      tags: parse(r.tags, []),
      width: Number(r.width),
      height: Number(r.height),
    };
  }

  /**
   * Enregistre une image : écrit le fichier dans uploads/ et l'ajoute à la base.
   * Si la même image (même empreinte) existe déjà, on renvoie celle-là.
   */
  function registerAsset(data: Buffer, ext: string, name: string, kind: AssetKind): Asset {
    const hash = crypto.createHash('sha256').update(data).digest('hex');
    const existing = db.prepare('SELECT * FROM assets WHERE hash = ?').get(hash) as Row | undefined;
    if (existing) return rowToAsset(existing);
    const file = hash.slice(0, 16) + ext;
    fs.writeFileSync(path.join(uploadsDir, file), data);
    const { width, height } = imageSize(data);
    const id = newId();
    db.prepare('INSERT INTO assets (id, file, name, kind, width, height, hash) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      id, file, name, kind, width, height, hash,
    );
    return rowToAsset(db.prepare('SELECT * FROM assets WHERE id = ?').get(id) as Row);
  }

  /** Ajoute à la base un fichier déjà présent dans uploads/ (images d'avant la base). */
  function registerExistingFile(file: string, kind: AssetKind): Asset | null {
    const known = db.prepare('SELECT * FROM assets WHERE file = ?').get(file) as Row | undefined;
    if (known) return rowToAsset(known);
    const full = path.join(uploadsDir, file);
    if (!fs.existsSync(full)) return null;
    const data = fs.readFileSync(full);
    const hash = crypto.createHash('sha256').update(data).digest('hex');
    const dup = db.prepare('SELECT * FROM assets WHERE hash = ?').get(hash) as Row | undefined;
    if (dup) return rowToAsset(dup);
    const { width, height } = imageSize(data);
    const id = newId();
    db.prepare('INSERT INTO assets (id, file, name, kind, width, height, hash) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      id, file, file, kind, width, height, hash,
    );
    return rowToAsset(db.prepare('SELECT * FROM assets WHERE id = ?').get(id) as Row);
  }

  function assetIdForUrl(url: string | undefined, kind: AssetKind): string | null {
    const file = fileOfUrl(url);
    return file ? (registerExistingFile(file, kind)?.id ?? null) : null;
  }

  function listAssets(kind?: AssetKind): Asset[] {
    const rows = kind
      ? db.prepare('SELECT * FROM assets WHERE kind = ? ORDER BY created_at DESC').all(kind)
      : db.prepare('SELECT * FROM assets ORDER BY created_at DESC').all();
    return (rows as Row[]).map(rowToAsset);
  }

  // ------------------------------------------------------------ bibliothèque « Mes décors »
  function listDecalImages(): DecalImage[] {
    return (
      db
        .prepare(
          `SELECT d.id, d.name, a.file, a.width, a.height FROM decal_images d JOIN assets a ON a.id = d.asset_id
           ORDER BY d.created_at DESC`,
        )
        .all() as Row[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      url: urlOf(String(r.file)),
      width: Number(r.width),
      height: Number(r.height),
    }));
  }

  /** Ajoute une image (déjà importée) à la bibliothèque ; si elle y est déjà, la renvoie. */
  function addDecalImage(url: string, name: string): DecalImage | null {
    const assetId = assetIdForUrl(url, 'handout');
    if (!assetId) return null;
    const known = db.prepare('SELECT id FROM decal_images WHERE asset_id = ?').get(assetId) as Row | undefined;
    const id = known ? String(known.id) : newId();
    if (!known) db.prepare('INSERT INTO decal_images (id, asset_id, name) VALUES (?, ?, ?)').run(id, assetId, name.slice(0, 120));
    return listDecalImages().find((d) => d.id === id) ?? null;
  }

  /** Retire une image de la bibliothèque (les décors déjà posés restent sur les cartes). */
  function deleteDecalImage(id: string) {
    db.prepare('DELETE FROM decal_images WHERE id = ?').run(id);
  }

  // ------------------------------------------------------------ scènes
  function loadScene(id: string): Scene | null {
    const s = db
      .prepare(
        `SELECT s.*, a.file AS map_file, a.width AS map_w, a.height AS map_h
         FROM scenes s LEFT JOIN assets a ON a.id = s.map_asset_id WHERE s.id = ?`,
      )
      .get(id) as Row | undefined;
    if (!s) return null;
    const tokens = (
      db
        .prepare(
          // Un pion lié prend nom, couleur, taille et image dans la bibliothèque (tt).
          `SELECT t.*, a.file AS image_file,
             tt.id AS tpl_id, tt.name AS tpl_name, tt.color AS tpl_color, tt.size AS tpl_size, ta.file AS tpl_image,
             c.hp_max AS creature_hp_max,
             ch.id AS character_id, ch.hp_max AS ch_hp_max, ch.hp_current AS ch_hp_current, ch.hp_temp AS ch_hp_temp,
             ch.rage_active AS ch_rage, ch.wild_shape AS ch_wild
           FROM tokens t
           LEFT JOIN creatures c ON c.id = t.creature_id
           LEFT JOIN assets a ON a.id = t.image_asset_id
           LEFT JOIN token_templates tt ON tt.id = t.template_id
           LEFT JOIN characters ch ON ch.id = tt.character_id
           LEFT JOIN assets ta ON ta.id = tt.image_asset_id
           WHERE t.scene_id = ? ORDER BY t.sort_order`,
        )
        .all(id) as Row[]
    ).map((t): Token => {
      const token: Token = {
        id: String(t.id),
        templateId: t.tpl_id ? String(t.tpl_id) : null,
        name: String(t.tpl_id ? t.tpl_name : t.name),
        color: String(t.tpl_id ? t.tpl_color : t.color),
        size: Number(t.tpl_id ? t.tpl_size : t.size),
        col: Number(t.col),
        row: Number(t.row),
        imageUrl: t.tpl_id
          ? t.tpl_image ? urlOf(String(t.tpl_image)) : undefined
          : t.image_file ? urlOf(String(t.image_file)) : undefined,
        hidden: Number(t.hidden) === 1,
        creatureId: (t.creature_id as string | null) ?? null,
        hpCurrent: t.hp_current == null ? null : Number(t.hp_current),
        hpMax: t.hp_max != null ? Number(t.hp_max) : t.creature_hp_max != null ? Number(t.creature_hp_max) : null,
        hpTemp: Number(t.hp_temp),
        conditions: parse(t.conditions, []),
        initiative: t.initiative == null ? null : Number(t.initiative),
      };
      // Pion d'un personnage joueur : ses PV sont ceux de la fiche du personnage (une seule source).
      if (t.character_id) {
        token.characterId = String(t.character_id);
        token.hpMax = Number(t.ch_hp_max);
        token.hpCurrent = t.ch_hp_current == null ? Number(t.ch_hp_max) : Number(t.ch_hp_current);
        token.hpTemp = Number(t.ch_hp_temp);
        token.conditions = withRage(token.conditions ?? [], Number(t.ch_rage) === 1);
        token.conditions = withEffect(token.conditions, 'forme sauvage', t.ch_wild != null);
      }
      return token;
    });
    return {
      id: String(s.id),
      name: String(s.name),
      map: s.map_file ? { url: urlOf(String(s.map_file)), width: Number(s.map_w), height: Number(s.map_h) } : null,
      grid: { ...DEFAULT_SCENE.grid, ...parse(s.grid, {}) },
      view: { ...DEFAULT_SCENE.view, ...parse(s.view, {}) },
      tokens,
      fog: {
        enabled: Number(s.fog_enabled) === 1,
        gmOpacity: Number(s.fog_gm_opacity ?? 0.5),
        zones: (
          db.prepare('SELECT * FROM fog_zones WHERE scene_id = ? ORDER BY sort_order').all(id) as Row[]
        ).map((z) => ({
          id: String(z.id),
          name: String(z.name),
          kind: z.kind as 'rect' | 'polygon',
          points: parse<number[]>(z.points, []),
          revealed: Number(z.revealed) === 1,
        })),
      },
      decals: (
        db
          .prepare(
            `SELECT d.*, a.file FROM scene_decals d JOIN assets a ON a.id = d.asset_id
             WHERE d.scene_id = ? ORDER BY d.sort_order`,
          )
          .all(id) as Row[]
      ).map((d) => ({
        id: String(d.id),
        imageUrl: urlOf(String(d.file)),
        x: Number(d.x),
        y: Number(d.y),
        size: Number(d.size),
        rotation: Number(d.rotation),
        opacity: Number(d.opacity),
        blend: d.blend === 'normal' ? 'normal' : 'multiply',
      })),
      combat: loadCombat(s.combat, new Set(tokens.map((t) => t.id))),
    };
  }

  /** Combat enregistré avec la carte : on oublie les combattants dont le pion n'existe plus. */
  function loadCombat(raw: unknown, tokenIds: Set<string>): Combat | null {
    const c = parse<Combat | null>(raw, null);
    if (!c || !Array.isArray(c.combatants)) return null;
    const combatants = c.combatants.filter((x) => tokenIds.has(x.tokenId));
    if (combatants.length === 0) return null;
    const currentId = combatants.some((x) => x.tokenId === c.currentId) ? c.currentId : (c.phase === 'combat' ? combatants[0].tokenId : null);
    return { ...c, combatants, currentId };
  }

  /** Enregistre une scène complète (et ses pions) d'un coup. */
  function saveScene(scene: Scene) {
    tx(() => {
      const mapAssetId = scene.map ? assetIdForUrl(scene.map.url, 'map') : null;
      db.prepare(
        `INSERT INTO scenes (id, name, map_asset_id, grid, view, fog_enabled, fog_gm_opacity, combat) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, map_asset_id = excluded.map_asset_id,
           grid = excluded.grid, view = excluded.view, fog_enabled = excluded.fog_enabled,
           fog_gm_opacity = excluded.fog_gm_opacity, combat = excluded.combat, updated_at = datetime('now')`,
      ).run(
        scene.id, scene.name.trim() || 'Sans nom', mapAssetId, json(scene.grid), json(scene.view),
        scene.fog.enabled ? 1 : 0, scene.fog.gmOpacity, scene.combat ? json(scene.combat) : null,
      );

      db.prepare('DELETE FROM fog_zones WHERE scene_id = ?').run(scene.id);
      const insertZone = db.prepare(
        'INSERT INTO fog_zones (id, scene_id, name, kind, points, revealed, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
      );
      scene.fog.zones.forEach((z, i) =>
        insertZone.run(z.id, scene.id, z.name, z.kind, json(z.points.map((n) => Math.round(n * 10) / 10)), z.revealed ? 1 : 0, i),
      );

      db.prepare('DELETE FROM scene_decals WHERE scene_id = ?').run(scene.id);
      const insertDecal = db.prepare(
        `INSERT INTO scene_decals (id, scene_id, asset_id, x, y, size, rotation, opacity, blend, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      const r1 = (n: number) => Math.round(n * 10) / 10;
      (scene.decals ?? []).forEach((d, i) => {
        const assetId = assetIdForUrl(d.imageUrl, 'handout');
        if (!assetId) return; // image disparue : le décor n'est pas gardé
        insertDecal.run(
          d.id, scene.id, assetId, r1(d.x), r1(d.y), Math.max(0.1, r1(d.size * 10) / 10), r1(d.rotation),
          Math.max(0, Math.min(1, d.opacity)), d.blend === 'normal' ? 'normal' : 'multiply', i,
        );
      });

      db.prepare('DELETE FROM tokens WHERE scene_id = ?').run(scene.id);
      const insert = db.prepare(
        `INSERT INTO tokens (id, scene_id, creature_id, template_id, name, color, size, col, row, image_asset_id,
           hidden, hp_current, hp_max, hp_temp, conditions, initiative, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      scene.tokens.forEach((t, i) => {
        const creature = t.creatureId
          ? (db.prepare('SELECT hp_max FROM creatures WHERE id = ?').get(t.creatureId) as Row | undefined)
          : undefined;
        const creatureOk = creature ? (t.creatureId as string) : null;
        // PV max : on n'enregistre que ce qui diffère de la fiche (si la fiche change, le pion suit).
        const hpMaxOwn = t.hpMax == null || (creature && Number(creature.hp_max) === t.hpMax) ? null : t.hpMax;
        const templateOk =
          t.templateId && db.prepare('SELECT 1 FROM token_templates WHERE id = ?').get(t.templateId) ? t.templateId : null;
        insert.run(
          t.id, scene.id, creatureOk, templateOk, t.name, t.color, t.size, Math.round(t.col), Math.round(t.row),
          assetIdForUrl(t.imageUrl, 'token'), t.hidden ? 1 : 0, t.hpCurrent ?? null, hpMaxOwn, t.hpTemp ?? 0,
          json(t.conditions ?? []), t.initiative ?? null, i,
        );
      });
    });
  }

  /** Toutes les cartes enregistrées, la plus récemment modifiée en premier. */
  function listScenes(): SceneSummary[] {
    const activeId = getSetting<string | null>('active_scene_id', null);
    const rows = db
      .prepare(
        `SELECT s.id, s.name, s.updated_at, a.file AS map_file, a.width AS map_w, a.height AS map_h,
           (SELECT count(*) FROM tokens t WHERE t.scene_id = s.id) AS token_count
         FROM scenes s LEFT JOIN assets a ON a.id = s.map_asset_id
         ORDER BY s.updated_at DESC, s.created_at DESC`,
      )
      .all() as Row[];
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      mapUrl: r.map_file ? urlOf(String(r.map_file)) : null,
      mapWidth: Number(r.map_w ?? 0),
      mapHeight: Number(r.map_h ?? 0),
      tokenCount: Number(r.token_count),
      // SQLite stocke l'heure UTC sous la forme "AAAA-MM-JJ HH:MM:SS"
      updatedAt: new Date(String(r.updated_at).replace(' ', 'T') + 'Z').toISOString(),
      active: r.id === activeId,
    }));
  }

  function setActiveScene(id: string) {
    setSetting('active_scene_id', id);
  }

  /** Crée une carte vide (et l'enregistre). */
  function createScene(name = DEFAULT_SCENE_NAME): Scene {
    const scene: Scene = { ...DEFAULT_SCENE, id: newId(), name: name.trim() || DEFAULT_SCENE_NAME };
    saveScene(scene);
    return scene;
  }

  /** Supprime une carte et ses pions (l'image reste dans la bibliothèque). */
  function deleteScene(id: string) {
    db.prepare('DELETE FROM scenes WHERE id = ?').run(id);
  }

  /** La carte affichée ; en crée une vide s'il n'y en a aucune. */
  function getActiveScene(): Scene {
    const activeId = getSetting<string | null>('active_scene_id', null);
    const fallback = listScenes()[0];
    const scene = (activeId && loadScene(activeId)) || (fallback && loadScene(fallback.id));
    if (scene) {
      if (scene.id !== activeId) setActiveScene(scene.id);
      return scene;
    }
    const fresh = createScene();
    setActiveScene(fresh.id);
    return fresh;
  }

  // ------------------------------------------------------------ bibliothèque « Mes pions »
  function rowToTemplate(r: Row): TokenTemplate {
    return {
      id: String(r.id),
      name: String(r.name),
      color: String(r.color),
      size: Number(r.size),
      imageUrl: r.image_file ? urlOf(String(r.image_file)) : undefined,
      usage: Number(r.usage ?? 0),
      creatureId: (r.creature_id as string | null) ?? null,
      characterId: (r.character_id as string | null) ?? null,
    };
  }

  const TEMPLATE_SELECT = `SELECT tt.*, a.file AS image_file,
      (SELECT count(*) FROM tokens t WHERE t.template_id = tt.id) AS usage
    FROM token_templates tt LEFT JOIN assets a ON a.id = tt.image_asset_id`;

  function listTemplates(): TokenTemplate[] {
    return (db.prepare(`${TEMPLATE_SELECT} ORDER BY tt.name COLLATE NOCASE`).all() as Row[]).map(rowToTemplate);
  }

  function getTemplate(id: string): TokenTemplate | null {
    const r = db.prepare(`${TEMPLATE_SELECT} WHERE tt.id = ?`).get(id) as Row | undefined;
    return r ? rowToTemplate(r) : null;
  }

  function createTemplate(t: { name: string; color: string; size: number; imageUrl?: string }): TokenTemplate {
    const id = newId();
    db.prepare('INSERT INTO token_templates (id, name, color, size, image_asset_id) VALUES (?, ?, ?, ?, ?)').run(
      id, t.name.trim() || 'Pion', t.color, t.size, assetIdForUrl(t.imageUrl, 'token'),
    );
    return getTemplate(id)!;
  }

  function updateTemplate(id: string, patch: Partial<Pick<TokenTemplate, LinkedTokenField>>): TokenTemplate | null {
    const cur = getTemplate(id);
    if (!cur) return null;
    const next = { ...cur, ...patch };
    db.prepare(
      `UPDATE token_templates SET name = ?, color = ?, size = ?, image_asset_id = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(next.name.trim() || cur.name, next.color, next.size, assetIdForUrl(next.imageUrl || undefined, 'token'), id);
    return getTemplate(id);
  }

  /** Supprime un pion de la bibliothèque. Les pions déjà posés restent, mais ne sont plus liés. */
  function deleteTemplate(id: string) {
    db.prepare('DELETE FROM token_templates WHERE id = ?').run(id);
  }

  /** Une seule fois : chaque pion déjà posé rejoint la bibliothèque (un pion de bibliothèque par nom). */
  function linkExistingTokens() {
    if (getSetting('templates_migrated', false)) return;
    tx(() => {
      const rows = db
        // Les pions avec image d'abord : pour un même nom, c'est leur image qui sera gardée.
        .prepare('SELECT * FROM tokens WHERE template_id IS NULL ORDER BY image_asset_id IS NULL, scene_id, sort_order')
        .all() as Row[];
      const byName = new Map<string, string>();
      for (const t of rows) {
        const key = String(t.name).trim().toLowerCase();
        let tplId = byName.get(key);
        if (!tplId) {
          tplId = newId();
          db.prepare('INSERT INTO token_templates (id, name, color, size, image_asset_id) VALUES (?, ?, ?, ?, ?)').run(
            tplId, String(t.name), String(t.color), Number(t.size), (t.image_asset_id as string | null) ?? null,
          );
          byName.set(key, tplId);
        }
        db.prepare('UPDATE tokens SET template_id = ? WHERE id = ?').run(tplId, String(t.id));
      }
      setSetting('templates_migrated', true);
    });
  }

  // ------------------------------------------------------------ créatures (bestiaire)
  function rowToCreature(r: Row): Creature {
    return {
      id: String(r.id),
      name: String(r.name),
      kind: r.kind as Creature['kind'],
      size: r.size as Creature['size'],
      creatureType: String(r.creature_type),
      alignment: String(r.alignment),
      ac: Number(r.ac),
      acNote: String(r.ac_note),
      hpMax: Number(r.hp_max),
      hitDice: String(r.hit_dice),
      speed: parse(r.speed, {}),
      abilities: {
        str: Number(r.str), dex: Number(r.dex), con: Number(r.con),
        int: Number(r.int), wis: Number(r.wis), cha: Number(r.cha),
      },
      saves: parse(r.saves, {}),
      skills: parse(r.skills, {}),
      damageVulnerabilities: String(r.damage_vulnerabilities),
      damageResistances: String(r.damage_resistances),
      damageImmunities: String(r.damage_immunities),
      conditionImmunities: String(r.condition_immunities),
      senses: String(r.senses),
      passivePerception: Number(r.passive_perception),
      languages: String(r.languages),
      cr: String(r.cr),
      xp: Number(r.xp),
      proficiencyBonus: Number(r.proficiency_bonus),
      classLevel: String(r.class_level),
      traits: parse(r.traits, []),
      actions: parse(r.actions, []),
      bonusActions: parse(r.bonus_actions, []),
      reactions: parse(r.reactions, []),
      legendaryActions: parse(r.legendary_actions, []),
      notes: String(r.notes),
      tokenAssetId: (r.token_asset_id as string | null) ?? null,
      source: String(r.source),
      spellcasting: loadSpellcasting(r),
    };
  }

  // ------------------------------------------------------------ sorts
  function rowToSpell(r: Row): Spell {
    return {
      id: String(r.id),
      name: String(r.name),
      nameEn: String(r.name_en),
      level: Number(r.level),
      school: String(r.school),
      castingTime: String(r.casting_time),
      range: String(r.range),
      components: String(r.components),
      duration: String(r.duration),
      concentration: Number(r.concentration) === 1,
      ritual: Number(r.ritual) === 1,
      description: String(r.description),
      higherLevels: String(r.higher_levels),
      classes: String(r.classes ?? ''),
      source: String(r.source),
      fx: (String(r.fx ?? '') as Spell['fx']) || '',
      fxColor: String(r.fx_color ?? ''),
      soundId: (r.sound_id as string | null) ?? null,
      soundUrl: r.sound_file ? `/uploads/sounds/${String(r.sound_file)}` : null,
      soundName: r.sound_name ? String(r.sound_name) : undefined,
      resolution: (String(r.resolution ?? '') as Spell['resolution']) || '',
      saveAbility: (String(r.save_ability ?? '') as Spell['saveAbility']) || '',
      saveSuccess: r.save_success === 'aucun' ? 'aucun' : 'moitie',
      areaRadiusM: r.area_radius_m == null ? null : Number(r.area_radius_m),
      areaShape: shapeOk(r.area_shape),
      damage: String(r.damage ?? ''),
      rangeM: r.range_m == null ? null : Number(r.range_m),
      rays: r.rays ? parse<Record<string, number> | null>(r.rays, null) : null,
      cantripDice: r.cantrip_dice ? parse<Record<string, string> | null>(r.cantrip_dice, null) : null,
      upcastDice: String(r.upcast_dice ?? ''),
      upcastTargets: Number(r.upcast_targets ?? 0),
      soundImpactId: (r.sound_impact_id as string | null) ?? null,
      soundImpactUrl: r.impact_file ? `/uploads/sounds/${String(r.impact_file)}` : null,
      soundImpactName: r.impact_name ? String(r.impact_name) : undefined,
      rollEffect: r.roll_effect === 'soins' ? 'soins' : 'degats',
      addAbilityMod: Number(r.add_ability_mod) === 1,
    };
  }

  function getSpell(id: string): Spell | null {
    const r = db
      .prepare(
        `SELECT sp.*, so.file AS sound_file, so.name AS sound_name, si.file AS impact_file, si.name AS impact_name
         FROM spells sp
         LEFT JOIN sounds so ON so.id = sp.sound_id
         LEFT JOIN sounds si ON si.id = sp.sound_impact_id
         WHERE sp.id = ?`,
      )
      .get(id) as Row | undefined;
    return r ? rowToSpell(r) : null;
  }

  /** Tous les sorts (Compendium), par niveau puis par nom. */
  function listSpells(): SpellSummary[] {
    return (
      db.prepare(`SELECT id, name, name_en, level, school, classes, description != '' AS filled FROM spells ORDER BY level, name COLLATE NOCASE`).all() as Row[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      nameEn: String(r.name_en),
      level: Number(r.level),
      school: String(r.school),
      hasDetails: Number(r.filled) === 1,
      classes: String(r.classes ?? ''),
    }));
  }

  /** Nouveau sort (vide, à remplir plus tard). Un sort du même nom existe déjà : on le renvoie. */
  function createSpell(name: string, level: number): Spell {
    return getSpell(findOrCreateSpell(name, '', Math.min(9, Math.max(0, Math.round(level) || 0))))!;
  }

  /**
   * Enregistre un sort depuis l'éditeur (création si id absent). Toutes les valeurs sont vérifiées ici.
   * Erreur « NOM_PRIS » si un autre sort porte déjà ce nom.
   */
  /** Rayon de zone : un nombre de mètres > 0, sinon pas de zone. */
  const areaOk = (v: unknown) => (v == null || (v as unknown) === '' || !(Number(v) > 0) ? null : Math.min(300, Number(v)));
  /** Dés « 2d10 » (sinon '') — montée en puissance (MdJ 2024 p. 236). */
  const diceOk = (v: unknown) => {
    const m = typeof v === 'string' ? /^\s*(\d{1,2})\s*d\s*(\d{1,3})\s*$/i.exec(v) : null;
    return m ? `${Number(m[1])}d${Number(m[2])}` : '';
  };
  /** Sort mineur : { niveau de personnage : dés } en JSON, '' si vide. */
  const cantripOk = (v: unknown) => {
    if (!v || typeof v !== 'object') return '';
    const out = Object.fromEntries(
      Object.entries(v as Record<string, unknown>)
        .map(([k, d]) => [String(Math.round(Number(k))), diceOk(d)] as const)
        .filter(([k, d]) => Number(k) >= 1 && Number(k) <= 20 && d),
    );
    return Object.keys(out).length ? json(out) : '';
  };
  const targetsOk = (v: unknown) => Math.min(10, Math.max(0, Math.round(Number(v) || 0)));

  function upsertSpell(id: string | null, sp: SpellInput): Spell {
    const str = (v: unknown, max = 20000) => (typeof v === 'string' ? v.slice(0, max) : '');
    const name = str(sp.name, 120).trim();
    if (!name) throw new Error('NOM_VIDE');
    const other = db.prepare('SELECT id FROM spells WHERE name = ? COLLATE NOCASE').get(name) as Row | undefined;
    if (other && String(other.id) !== id) throw new Error('NOM_PRIS');
    const sid = id ?? newId();
    const level = Math.min(9, Math.max(0, Math.round(Number(sp.level) || 0)));
    const resolutions = ['', 'attaque_distance', 'attaque_cac', 'sauvegarde', 'automatique'];
    const abilities = ['', 'str', 'dex', 'con', 'int', 'wis', 'cha'];
    const rays =
      sp.rays && typeof sp.rays === 'object'
        ? Object.fromEntries(
            Object.entries(sp.rays)
              .map(([k, v]) => [String(Math.round(Number(k))), Math.round(Number(v))] as const)
              .filter(([k, v]) => Number(k) >= 1 && Number(k) <= 20 && v >= 1 && v <= 10),
          )
        : null;
    const soundOk = (v: unknown) => (typeof v === 'string' && db.prepare('SELECT 1 FROM sounds WHERE id = ?').get(v) ? v : null);
    const rangeM = sp.rangeM == null || (sp.rangeM as unknown) === '' ? null : Math.max(0, Number(sp.rangeM) || 0);
    tx(() => {
      if (!id) db.prepare('INSERT INTO spells (id, name) VALUES (?, ?)').run(sid, name);
      db.prepare(
        `UPDATE spells SET name = ?, name_en = ?, level = ?, school = ?, casting_time = ?, range = ?, components = ?,
           duration = ?, concentration = ?, ritual = ?, description = ?, higher_levels = ?, classes = ?, source = ?,
           resolution = ?, save_ability = ?, save_success = ?, area_radius_m = ?, area_shape = ?, damage = ?, range_m = ?, rays = ?, roll_effect = ?, add_ability_mod = ?,
           cantrip_dice = ?, upcast_dice = ?, upcast_targets = ?,
           fx = ?, fx_color = ?, sound_id = ?, sound_impact_id = ?, updated_at = datetime('now')
         WHERE id = ?`,
      ).run(
        name, str(sp.nameEn, 120), level, str(sp.school, 60), str(sp.castingTime, 200), str(sp.range, 200),
        str(sp.components, 500), str(sp.duration, 200), sp.concentration ? 1 : 0, sp.ritual ? 1 : 0,
        str(sp.description), str(sp.higherLevels), str(sp.classes, 300), str(sp.source, 200),
        resolutions.includes(sp.resolution) ? sp.resolution : '', abilities.includes(sp.saveAbility) ? sp.saveAbility : '',
        sp.saveSuccess === 'aucun' ? 'aucun' : 'moitie', areaOk(sp.areaRadiusM), shapeOk(sp.areaShape), str(sp.damage, 60), rangeM, rays && Object.keys(rays).length ? json(rays) : '',
        sp.rollEffect === 'soins' ? 'soins' : 'degats', sp.addAbilityMod ? 1 : 0,
        level === 0 ? cantripOk(sp.cantripDice) : '', level > 0 ? diceOk(sp.upcastDice) : '', level > 0 ? targetsOk(sp.upcastTargets) : 0,
        (SPELL_FX as readonly string[]).includes(sp.fx) ? sp.fx : '', /^#[0-9a-f]{6}$/i.test(str(sp.fxColor)) ? sp.fxColor : '',
        soundOk(sp.soundId), soundOk(sp.soundImpactId), sid,
      );
    });
    return getSpell(sid)!;
  }

  /** Personnages et créatures qui connaissent un sort. */
  function spellUsage(id: string): SpellUsage & { characterIds: string[] } {
    const chars = db
      .prepare('SELECT c.id, c.name FROM character_spells cs JOIN characters c ON c.id = cs.character_id WHERE cs.spell_id = ? ORDER BY c.name')
      .all(id) as Row[];
    const creatures = db
      .prepare('SELECT c.name FROM creature_spells cs JOIN creatures c ON c.id = cs.creature_id WHERE cs.spell_id = ? ORDER BY c.name')
      .all(id) as Row[];
    return {
      characters: chars.map((r) => String(r.name)),
      characterIds: chars.map((r) => String(r.id)),
      creatures: creatures.map((r) => String(r.name)),
    };
  }

  /** Supprime un sort : il disparaît aussi des fiches qui le connaissaient. */
  function deleteSpell(id: string) {
    db.prepare('DELETE FROM spells WHERE id = ?').run(id);
  }

  /** Effet visuel et son joués quand on lance le sort. */
  function setSpellFx(
    id: string,
    fx: { fx: Spell['fx']; fxColor: string; soundId: string | null; soundImpactId?: string | null },
  ): Spell | null {
    const ok = (sid: string | null | undefined) =>
      sid && db.prepare('SELECT 1 FROM sounds WHERE id = ?').get(sid) ? sid : null;
    db.prepare(
      `UPDATE spells SET fx = ?, fx_color = ?, sound_id = ?, sound_impact_id = ?, updated_at = datetime('now') WHERE id = ?`,
    ).run(fx.fx, fx.fxColor, ok(fx.soundId), ok(fx.soundImpactId), id);
    return getSpell(id);
  }

  /** Ce qu'il faut pour lancer le sort avec un jet de dé (type d'attaque, dégâts, portée, rayons). */
  function setSpellMechanics(id: string, m: SpellMechanics) {
    db.prepare(
      `UPDATE spells SET resolution = ?, save_ability = ?, save_success = ?, area_radius_m = ?, area_shape = ?, damage = ?, range_m = ?, rays = ?, roll_effect = ?,
         add_ability_mod = ?, cantrip_dice = ?, upcast_dice = ?, upcast_targets = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      m.resolution, m.saveAbility, m.saveSuccess === 'aucun' ? 'aucun' : 'moitie', areaOk(m.areaRadiusM), shapeOk(m.areaShape), m.damage, m.rangeM, m.rays ? json(m.rays) : '',
      m.rollEffect === 'soins' ? 'soins' : 'degats', m.addAbilityMod ? 1 : 0,
      cantripOk(m.cantripDice), diceOk(m.upcastDice), targetsOk(m.upcastTargets), id,
    );
  }

  // ------------------------------------------------------------ réglages du MJ
  function getGmSettings(): GmSettings {
    return { ...DEFAULT_GM_SETTINGS, ...getSetting<Partial<GmSettings>>('gm_settings', {}) };
  }
  function setGmSettings(patch: Partial<GmSettings>): GmSettings {
    const next = { ...getGmSettings() };
    if (typeof patch.autoAc === 'boolean') next.autoAc = patch.autoAc;
    if (typeof patch.showDamageOnTv === 'boolean') next.showDamageOnTv = patch.showDamageOnTv;
    if (patch.tvHpBars === 'none' || patch.tvHpBars === 'pcs' || patch.tvHpBars === 'monsters' || patch.tvHpBars === 'all') next.tvHpBars = patch.tvHpBars;
    if (typeof patch.tvHpNumbers === 'boolean') next.tvHpNumbers = patch.tvHpNumbers;
    if (patch.meleeSprite === null) next.meleeSprite = null;
    else if (patch.meleeSprite && typeof patch.meleeSprite === 'object') {
      const sp = patch.meleeSprite;
      const n = (v: unknown, max: number) => Math.min(max, Math.max(1, Math.round(Number(v) || 1)));
      if (typeof sp.url === 'string' && sp.url.startsWith('/uploads/')) {
        const cols = n(sp.cols, 32), rows = n(sp.rows, 32);
        next.meleeSprite = { url: sp.url, cols, rows, frames: Math.min(cols * rows, n(sp.frames, 1024)), fps: n(sp.fps, 60) };
      }
    }
    if (patch.meleeSoundId === null || typeof patch.meleeSoundId === 'string') {
      next.meleeSoundId =
        patch.meleeSoundId && db.prepare('SELECT 1 FROM sounds WHERE id = ?').get(patch.meleeSoundId) ? patch.meleeSoundId : null;
    }
    if (typeof patch.rulesPdfDir === 'string') next.rulesPdfDir = patch.rulesPdfDir.trim();
    setSetting('gm_settings', next);
    return next;
  }

  // ------------------------------------------------------------ sons
  const soundsDir = path.join(uploadsDir, 'sounds');
  fs.mkdirSync(soundsDir, { recursive: true });
  const rowToSound = (r: Row): Sound => ({ id: String(r.id), name: String(r.name), url: `/uploads/sounds/${String(r.file)}` });

  /** Enregistre un son (copié dans uploads/sounds/). Le même fichier n'est jamais enregistré deux fois. */
  function registerSound(data: Buffer, ext: string, name: string): Sound {
    const hash = crypto.createHash('sha256').update(data).digest('hex');
    const existing = db.prepare('SELECT * FROM sounds WHERE hash = ?').get(hash) as Row | undefined;
    if (existing) return rowToSound(existing);
    const file = hash.slice(0, 16) + ext;
    fs.writeFileSync(path.join(soundsDir, file), data);
    const id = newId();
    db.prepare('INSERT INTO sounds (id, file, name, hash) VALUES (?, ?, ?, ?)').run(id, file, name, hash);
    return rowToSound(db.prepare('SELECT * FROM sounds WHERE id = ?').get(id) as Row);
  }

  function listSounds(): Sound[] {
    return (db.prepare('SELECT * FROM sounds ORDER BY name COLLATE NOCASE').all() as Row[]).map(rowToSound);
  }

  /**
   * Enregistre un sort. S'il existe déjà un sort du même nom (majuscules ignorées), on met à jour
   * CETTE ligne : son id ne change pas, donc les créatures qui le connaissent restent liées.
   */
  function saveSpellByName(sp: SpellData): Spell {
    const found = db.prepare('SELECT id FROM spells WHERE name = ? COLLATE NOCASE').get(sp.name.trim()) as Row | undefined;
    const id = found ? String(found.id) : newId();
    db.prepare(
      `INSERT INTO spells (id, name, name_en, level, school, casting_time, range, components, duration,
         concentration, ritual, description, higher_levels, classes, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, name_en = excluded.name_en, level = excluded.level,
         school = excluded.school, casting_time = excluded.casting_time, range = excluded.range,
         components = excluded.components, duration = excluded.duration, concentration = excluded.concentration,
         ritual = excluded.ritual, description = excluded.description, higher_levels = excluded.higher_levels,
         classes = excluded.classes, source = excluded.source, updated_at = datetime('now')`,
    ).run(
      id, sp.name.trim(), sp.nameEn, sp.level, sp.school, sp.castingTime, sp.range, sp.components, sp.duration,
      sp.concentration ? 1 : 0, sp.ritual ? 1 : 0, sp.description, sp.higherLevels, sp.classes ?? '', sp.source,
    );
    return getSpell(id)!;
  }

  /** Une seule fois par sort : applique les sorts de SPELLS (ex. Soins). */
  function seedSpells() {
    for (const { key, spell, mechanics } of SPELLS) {
      if (getSetting(key, false)) continue;
      tx(() => {
        const saved = saveSpellByName(spell);
        if (mechanics) setSpellMechanics(saved.id, mechanics);
        setSetting(key, true);
      });
    }
  }
  /**
   * Une seule fois (migration v18) : remplit la montée en puissance de chaque sort d'après son texte, puis corrige
   * les sorts dont la phrase n'est pas reconnue ou se lit mal. Ensuite, seule la base fait foi (éditeur).
   */
  function fillSpellScaling() {
    if (getSetting('spell_scaling_v18', false)) return;
    // Texte relu dans le livre : la proposition automatique ne suffit pas pour ces sorts.
    const FIXES: Record<string, Partial<Pick<Spell, 'upcastDice' | 'upcastTargets'>>> = {
      // MdJ 2024 p. 258 : les dégâts de feu ET les dégâts radiants augmentent de 1d6 → 2d6 (dégâts : « 10d6 feu et radiants »)
      'Colonne de flamme': { upcastDice: '2d6' },
      // MdJ 2024 p. 336 : radiants ET tonnerre augmentent de 1d10 → 2d10 (dégâts : « 4d10 radiants et tonnerre »)
      'Tempête radieuse de Jallarzi': { upcastDice: '2d10' },
      // MdJ 2024 p. 303 : poing serré (5d8 force, la ligne de dégâts du sort) +2d8 par niveau
      'Main de Bigby': { upcastDice: '2d8' },
      // Le 1d6 de son texte concerne les dégâts de froid de l'explosion, pas les 1d10 perforants lancés par l'appli.
      'Couteau de glace': { upcastDice: '' },
    };
    const rows = db.prepare('SELECT id, name, level, higher_levels FROM spells').all() as Row[];
    const upd = db.prepare('UPDATE spells SET cantrip_dice = ?, upcast_dice = ?, upcast_targets = ? WHERE id = ?');
    tx(() => {
      for (const r of rows) {
        const g = { ...guessScaling(Number(r.level), String(r.higher_levels ?? '')), ...FIXES[String(r.name)] };
        upd.run(g.cantripDice ? json(g.cantripDice) : '', g.upcastDice, g.upcastTargets, String(r.id));
      }
      setSetting('spell_scaling_v18', true);
    });
  }

  /** Retrouve un sort par son nom (sans tenir compte des majuscules), ou le crée vide. */
  function findOrCreateSpell(name: string, nameEn = '', level = 0): string {
    const found = db.prepare('SELECT id FROM spells WHERE name = ? COLLATE NOCASE').get(name.trim()) as Row | undefined;
    if (found) return String(found.id);
    const id = newId();
    db.prepare('INSERT INTO spells (id, name, name_en, level) VALUES (?, ?, ?, ?)').run(id, name.trim(), nameEn, level);
    return id;
  }

  /** L'incantation d'une créature, reconstruite à partir des colonnes et des tables de liens. */
  function loadSpellcasting(r: Row): Spellcasting | null {
    if (r.spell_ability == null) return null;
    const spells = (
      db
        .prepare(
          `SELECT s.id, s.name, s.name_en, s.level, cs.uses, s.description != '' AS has_details FROM creature_spells cs
           JOIN spells s ON s.id = cs.spell_id WHERE cs.creature_id = ? ORDER BY s.level, cs.sort_order`,
        )
        .all(String(r.id)) as Row[]
    ).map((s) => ({
      spellId: String(s.id),
      name: String(s.name),
      nameEn: String(s.name_en),
      level: Number(s.level),
      uses: String(s.uses),
      hasDetails: Number(s.has_details) === 1,
    }));
    const slots: Record<number, number> = {};
    for (const s of db.prepare('SELECT level, slots FROM creature_spell_slots WHERE creature_id = ?').all(String(r.id)) as Row[]) {
      slots[Number(s.level)] = Number(s.slots);
    }
    return {
      ability: r.spell_ability as Spellcasting['ability'],
      saveDc: Number(r.spell_save_dc),
      attackBonus: Number(r.spell_attack),
      casterLevel: r.spellcaster_level == null ? null : Number(r.spellcaster_level),
      spellList: String(r.spell_list),
      spells,
      slots,
    };
  }

  /** Écrit l'incantation d'une créature (à appeler dans une transaction). */
  function writeSpellcasting(creatureId: string, sc: Spellcasting | null) {
    db.prepare(
      `UPDATE creatures SET spell_ability = ?, spell_save_dc = ?, spell_attack = ?, spellcaster_level = ?, spell_list = ?
       WHERE id = ?`,
    ).run(sc?.ability ?? null, sc?.saveDc ?? null, sc?.attackBonus ?? null, sc?.casterLevel ?? null, sc?.spellList ?? '', creatureId);
    db.prepare('DELETE FROM creature_spells WHERE creature_id = ?').run(creatureId);
    db.prepare('DELETE FROM creature_spell_slots WHERE creature_id = ?').run(creatureId);
    if (!sc) return;
    const link = db.prepare('INSERT OR IGNORE INTO creature_spells (creature_id, spell_id, uses, sort_order) VALUES (?, ?, ?, ?)');
    sc.spells.forEach((s, i) => link.run(creatureId, s.spellId || findOrCreateSpell(s.name, s.nameEn, s.level), s.uses, i));
    const slot = db.prepare('INSERT INTO creature_spell_slots (creature_id, level, slots) VALUES (?, ?, ?)');
    for (const [level, n] of Object.entries(sc.slots)) if (n > 0) slot.run(creatureId, Number(level), n);
  }

  function listCreatures(search = ''): Creature[] {
    return (
      db
        .prepare('SELECT * FROM creatures WHERE name LIKE ? ORDER BY name COLLATE NOCASE')
        .all(`%${search}%`) as Row[]
    ).map(rowToCreature);
  }

  function getCreature(id: string): Creature | null {
    const r = db.prepare('SELECT * FROM creatures WHERE id = ?').get(id) as Row | undefined;
    return r ? rowToCreature(r) : null;
  }

  /** Crée ou met à jour un statblock. Sans id → création. */
  function saveCreature(c: Omit<Creature, 'id'> & { id?: string }): Creature {
    const id = c.id || newId();
    const a = c.abilities;
    db.prepare(
      `INSERT INTO creatures (id, name, kind, size, creature_type, alignment, ac, ac_note, hp_max, hit_dice, speed,
         str, dex, con, int, wis, cha, saves, skills, damage_vulnerabilities, damage_resistances, damage_immunities,
         condition_immunities, senses, passive_perception, languages, cr, xp, proficiency_bonus, class_level,
         traits, actions, bonus_actions, reactions, legendary_actions, notes, token_asset_id, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name, kind = excluded.kind, size = excluded.size, creature_type = excluded.creature_type,
         alignment = excluded.alignment, ac = excluded.ac, ac_note = excluded.ac_note, hp_max = excluded.hp_max,
         hit_dice = excluded.hit_dice, speed = excluded.speed, str = excluded.str, dex = excluded.dex,
         con = excluded.con, int = excluded.int, wis = excluded.wis, cha = excluded.cha, saves = excluded.saves,
         skills = excluded.skills, damage_vulnerabilities = excluded.damage_vulnerabilities,
         damage_resistances = excluded.damage_resistances, damage_immunities = excluded.damage_immunities,
         condition_immunities = excluded.condition_immunities, senses = excluded.senses,
         passive_perception = excluded.passive_perception, languages = excluded.languages, cr = excluded.cr,
         xp = excluded.xp, proficiency_bonus = excluded.proficiency_bonus, class_level = excluded.class_level,
         traits = excluded.traits, actions = excluded.actions, bonus_actions = excluded.bonus_actions,
         reactions = excluded.reactions, legendary_actions = excluded.legendary_actions, notes = excluded.notes,
         token_asset_id = excluded.token_asset_id, source = excluded.source, updated_at = datetime('now')`,
    ).run(
      id, c.name, c.kind, c.size, c.creatureType, c.alignment, c.ac, c.acNote, c.hpMax, c.hitDice, json(c.speed),
      a.str, a.dex, a.con, a.int, a.wis, a.cha, json(c.saves), json(c.skills), c.damageVulnerabilities,
      c.damageResistances, c.damageImmunities, c.conditionImmunities, c.senses, c.passivePerception, c.languages,
      c.cr, c.xp, c.proficiencyBonus, c.classLevel, json(c.traits), json(c.actions), json(c.bonusActions),
      json(c.reactions), json(c.legendaryActions), c.notes, c.tokenAssetId, c.source,
    );
    writeSpellcasting(id, c.spellcasting ?? null);
    return getCreature(id)!;
  }

  function deleteCreature(id: string) {
    db.prepare('DELETE FROM creatures WHERE id = ?').run(id);
  }

  /** Pions posés et pions de la bibliothèque reliés à une fiche (une fiche utilisée ne se supprime pas). */
  function creatureUsage(id: string): number {
    const n = (sql: string) => Number((db.prepare(sql).get(id) as Row).n);
    return n('SELECT count(*) AS n FROM tokens WHERE creature_id = ?') + n('SELECT count(*) AS n FROM token_templates WHERE creature_id = ?');
  }

  /** Toutes les fiches, avec leur nombre d'utilisations (compendium des monstres). */
  function listCreaturesWithUsage(): (Creature & { uses: number })[] {
    const uses = new Map<string, number>();
    for (const sql of [
      'SELECT creature_id AS id, count(*) AS n FROM tokens WHERE creature_id IS NOT NULL GROUP BY creature_id',
      'SELECT creature_id AS id, count(*) AS n FROM token_templates WHERE creature_id IS NOT NULL GROUP BY creature_id',
    ]) {
      for (const r of db.prepare(sql).all() as Row[]) uses.set(String(r.id), (uses.get(String(r.id)) ?? 0) + Number(r.n));
    }
    return listCreatures().map((c) => ({ ...c, uses: uses.get(c.id) ?? 0 }));
  }

  function creatureNameTaken(name: string, exceptId: string | null): boolean {
    const r = db.prepare('SELECT id FROM creatures WHERE name = ? COLLATE NOCASE').get(name.trim()) as Row | undefined;
    return !!r && String(r.id) !== exceptId;
  }

  /**
   * Import de fiches (compendium des monstres) : une fiche retrouvée par son nom est complétée (champs vides
   * seulement) ou remplacée ; sinon créée. L'image du pion d'une fiche existante est gardée.
   */
  function importCreatures(list: (Omit<Creature, 'id'>)[], mode: 'remplir' | 'remplacer'): { created: number; updated: number; unchanged: number } {
    let created = 0;
    let updated = 0;
    let unchanged = 0;
    const empty = (v: unknown) =>
      v == null || v === '' || (Array.isArray(v) && v.length === 0) || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v as object).length === 0);
    tx(() => {
      for (const x of list) {
        if (!x.name?.trim()) continue;
        const found = db.prepare('SELECT * FROM creatures WHERE name = ? COLLATE NOCASE').get(x.name.trim()) as Row | undefined;
        if (!found) {
          saveCreature({ ...x, name: x.name.trim() });
          created++;
          continue;
        }
        const cur = rowToCreature(found);
        const next: Creature = { ...cur };
        for (const k of Object.keys(x) as (keyof Creature)[]) {
          if (k === 'id' || k === 'name' || k === 'tokenAssetId') continue;
          const v = x[k as keyof typeof x];
          if (empty(v)) continue;
          if (mode === 'remplacer' || empty(cur[k])) (next as unknown as Record<string, unknown>)[k] = v;
        }
        if (JSON.stringify(next) !== JSON.stringify(cur)) {
          saveCreature(next);
          updated++;
        } else unchanged++;
      }
    });
    return { created, updated, unchanged };
  }

  /**
   * Pion de la bibliothèque relié à une fiche (« Poser sur la carte » depuis le compendium) : celui qui porte le nom
   * de la fiche, sinon un nouveau (taille d'après la catégorie de taille, image de la fiche s'il y en a une).
   */
  function templateForCreature(creatureId: string): TokenTemplate | null {
    const c = getCreature(creatureId);
    if (!c) return null;
    const found = db
      .prepare('SELECT id FROM token_templates WHERE creature_id = ? AND name = ? COLLATE NOCASE ORDER BY created_at LIMIT 1')
      .get(c.id, c.name) as Row | undefined;
    if (found) return getTemplate(String(found.id));
    const id = newId();
    db.prepare(
      'INSERT INTO token_templates (id, name, color, size, image_asset_id, creature_id) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(id, c.name, c.kind === 'npc' ? '#4a7bd1' : '#b33939', SIZE_CELLS[c.size] ?? 1, c.tokenAssetId, c.id);
    return getTemplate(id);
  }

  /**
   * Lots de fiches fournis avec l'appli (electron/creatureSeeds.ts) : chacun versé une fois, sans écraser le MJ.
   * `publicDir` : dossier des fichiers du site, où sont les images des pions (creatures/…).
   */
  function seedCreatures(publicDir: string) {
    for (const b of CREATURE_BATCHES) {
      const key = `creatures:${b.key}@v${b.version}`;
      if (getSetting(key, false)) continue;
      importCreatures(b.creatures.map((x) => x.creature), 'remplir');
      for (const x of b.creatures) {
        if (!x.image) continue;
        const row = db.prepare('SELECT id, token_asset_id FROM creatures WHERE name = ? COLLATE NOCASE').get(x.creature.name) as Row | undefined;
        const file = path.join(publicDir, x.image);
        if (!row || row.token_asset_id || !fs.existsSync(file)) continue;
        const asset = registerAsset(fs.readFileSync(file), path.extname(file), x.creature.name, 'token');
        db.prepare(`UPDATE creatures SET token_asset_id = ?, updated_at = datetime('now') WHERE id = ?`).run(asset.id, String(row.id));
      }
      setSetting(key, true);
    }
  }

  /** Échecs aux jets de sauvegarde contre la mort (0 à 3), écrits par le serveur (dégâts subis à 0 PV, MdJ 2024 p. 29). */
  function setDeathFailures(id: string, n: number) {
    db.prepare(`UPDATE characters SET death_failures = ?, updated_at = datetime('now') WHERE id = ?`).run(
      Math.max(0, Math.min(3, Math.round(n))), id,
    );
  }

  // ------------------------------------------------------------ personnages joueurs
  /** Retrouve une ligne d'un catalogue par son nom (majuscules ignorées), ou la crée avec `extra`. */
  function findOrCreate(table: 'classes' | 'races' | 'backgrounds' | 'items' | 'features', name: string, extra: Row = {}): string {
    const found = db.prepare(`SELECT id FROM ${table} WHERE name = ? COLLATE NOCASE`).get(name.trim()) as Row | undefined;
    if (found) return String(found.id);
    const id = newId();
    const cols = ['id', 'name', ...Object.keys(extra)];
    db.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).run(
      id, name.trim(), ...(Object.values(extra) as (string | number | null)[]),
    );
    return id;
  }

  const ABILITY_KEYS: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

  // ------------------------------------------------------------ classes et sous-classes (catalogue)
  /** Sous-classe d'une classe par son nom (majuscules ignorées) ou par un ancien nom (alias de CLASSES). */
  function findSubclass(classId: string, name: string): string | null {
    const byName = (n: string) =>
      (db.prepare('SELECT id FROM subclasses WHERE class_id = ? AND name = ? COLLATE NOCASE').get(classId, n.trim()) as Row | undefined)?.id;
    const direct = byName(name);
    if (direct) return String(direct);
    const cls = db.prepare('SELECT name FROM classes WHERE id = ?').get(classId) as Row | undefined;
    const known = CLASSES.find((k) => k.name.toLowerCase() === String(cls?.name ?? '').toLowerCase());
    const sc = known?.subclasses.find((s) => s.aliases?.some((a) => a.toLowerCase() === name.trim().toLowerCase()));
    const viaAlias = sc && byName(sc.name);
    return viaAlias ? String(viaAlias) : null;
  }

  /** Une seule fois par classe : complète le catalogue avec les classes de CLASSES (Manuel des joueurs 2024). */
  function seedClasses() {
    for (const k of CLASSES) {
      // La clé porte la version : une classe complétée dans seed.ts est réappliquée (les fiches restent liées)
      const featureSet = CLASS_FEATURES[k.key];
      const settingKey = (k.version ? `${k.key}@v${k.version}` : k.key) + (featureSet ? `+f${featureSet.version}` : '');
      if (getSetting(settingKey, false)) continue;
      tx(() => {
        const classId = findOrCreate('classes', k.name);
        db.prepare(
          `UPDATE classes SET hit_die = ?, spell_ability = ?, save_profs = ?, subclass_level = ?, source = ?, description = ?, effects = ?,
             multiclass_effects = ?, updated_at = datetime('now') WHERE id = ?`,
        ).run(k.hitDie, k.spellAbility, json(k.saveProfs), k.subclassLevel, k.source, k.description, json(k.effects), json(k.multiclassEffects), classId);
        for (const sc of k.subclasses) {
          let id = (db.prepare('SELECT id FROM subclasses WHERE class_id = ? AND name = ? COLLATE NOCASE').get(classId, sc.name) as Row | undefined)?.id as
            | string
            | undefined;
          // Ancien nom écrit sur une fiche (« Fiélon ») : renommé au nom du livre, les fiches restent liées.
          for (const alias of sc.aliases ?? []) {
            if (id) break;
            const old = db.prepare('SELECT id FROM subclasses WHERE class_id = ? AND name = ? COLLATE NOCASE').get(classId, alias) as Row | undefined;
            if (old) {
              id = String(old.id);
              db.prepare('UPDATE subclasses SET name = ? WHERE id = ?').run(sc.name, id);
            }
          }
          if (!id) {
            id = newId();
            db.prepare('INSERT INTO subclasses (id, class_id, name) VALUES (?, ?, ?)').run(id, classId, sc.name);
          }
          db.prepare(`UPDATE subclasses SET source = ?, updated_at = datetime('now') WHERE id = ?`).run(sc.source, id);
        }
        if (featureSet) seedClassFeatures(k.key, classId, featureSet);
        setSetting(settingKey, true);
      });
    }
  }

  /**
   * Aptitudes de classe et options (electron/classFeatures.ts) : le catalogue de la classe est remplacé par celui du
   * livre ; les ids sont stables, les choix des personnages restent attachés.
   */
  function seedClassFeatures(classKey: string, classId: string, set: (typeof CLASS_FEATURES)[string]) {
    const MDJ = (p: number) => `Manuel des joueurs 2024, p. ${p}`;
    const optionNames = (group: string) => set.options.filter((o) => o.group === group).map((o) => o.name);
    const keep: string[] = [];
    const put = (id: string, kind: 'aptitude' | 'option', grp: string, name: string, description: string, level: number, prerequisite: string, effects: TraitEffect[], page: number, order: number, subclassId: string | null = null) => {
      keep.push(id);
      db.prepare(
        `INSERT INTO class_features (id, class_id, subclass_id, kind, grp, name, description, level, prerequisite, effects, source, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET subclass_id = excluded.subclass_id, kind = excluded.kind, grp = excluded.grp, name = excluded.name,
           description = excluded.description, level = excluded.level, prerequisite = excluded.prerequisite, effects = excluded.effects,
           source = excluded.source, sort_order = excluded.sort_order`,
      ).run(id, classId, subclassId, kind, grp, name, description, level, prerequisite, json(effects), MDJ(page), order);
    };
    set.features.forEach((f, i) => {
      // Les choix d'option proposent les options du groupe (noms du livre)
      const effects = (f.effects ?? []).map((e) => (e.type === 'choix' && e.kind === 'option' && e.optionGroup ? { ...e, options: optionNames(e.optionGroup) } : e));
      put(`${classKey}/${f.level}/${f.name.toLowerCase()}`, 'aptitude', '', f.name, f.description, f.level, '', effects, f.page, i);
    });
    set.options.forEach((o, i) =>
      put(`${classKey}/option/${o.group}/${o.name.toLowerCase()}`, 'option', o.group, o.name, o.description, o.minLevel, o.prerequisite, o.effects ?? [], o.page, i),
    );
    // Sous-classes (lot 4) : aptitudes liées à la sous-classe du catalogue, retrouvée par son nom
    for (const [subName, sub] of Object.entries(set.subclasses ?? {})) {
      const row = db.prepare('SELECT id FROM subclasses WHERE class_id = ? AND name = ? COLLATE NOCASE').get(classId, subName) as Row | undefined;
      if (!row) throw new Error(`Sous-classe inconnue « ${subName} » (${classKey})`);
      db.prepare(`UPDATE subclasses SET description = ?, updated_at = datetime('now') WHERE id = ?`).run(sub.description, String(row.id));
      sub.features.forEach((f, i) =>
        put(`${classKey}/${subName.toLowerCase()}/${f.level}/${f.name.toLowerCase()}`, 'aptitude', '', f.name, f.description, f.level, '', f.effects ?? [], f.page, 100 + i, String(row.id)),
      );
    }
    const old = (db.prepare('SELECT id FROM class_features WHERE class_id = ?').all(classId) as Row[]).map((r) => String(r.id));
    for (const id of old.filter((x) => !keep.includes(x))) db.prepare('DELETE FROM class_features WHERE id = ?').run(id);
  }

  // ------------------------------------------------------------ espèces (catalogue) — MdJ 2024 p. 177, 186-197
  const SIZES: CreatureSize[] = ['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'];
  const TRAIT_EFFECTS = ['vision_noir', 'resistance', 'vitesse', 'vol', 'maitrise', 'sort', 'utilisations', 'choix', 'initiative', 'pv_max_par_niveau', 'avantage_sauvegarde', 'zone_sauvegarde', 'echelle', 'ressource',
    'ca_sans_armure', 'bonus_vitesse', 'vitesse_speciale', 'demi_maitrise', 'bonus_sauvegardes', 'immunite_etat', 'si_choix'];

  /** Une seule fois par espèce : complète le catalogue avec les espèces de RACES (Manuel des joueurs 2024). */
  function seedRaces() {
    for (const k of RACES) {
      // La clé dans settings porte la version : une espèce corrigée dans seed.ts est réappliquée (les ids des traits
      // ne changent pas : les choix des personnages restent attachés).
      const settingKey = k.version ? `${k.key}@v${k.version}` : k.key;
      if (getSetting(settingKey, false)) continue;
      tx(() => {
        const raceId = findOrCreate('races', k.name);
        db.prepare(
          `UPDATE races SET size = ?, size_options = ?, speed_m = ?, creature_type = ?, variant_label = ?, source = ?,
             updated_at = datetime('now') WHERE id = ?`,
        ).run(k.sizes[0], json(k.sizes), k.speedM, k.creatureType, k.variantLabel, k.source, raceId);
        // Le catalogue de l'espèce est remplacé en entier par celui du livre (les variantes déjà choisies sont gardées par nom).
        const variantIds = new Map<string, string>();
        k.variants.forEach((v, i) => {
          const old = db.prepare('SELECT id FROM race_variants WHERE race_id = ? AND name = ? COLLATE NOCASE').get(raceId, v.name) as Row | undefined;
          const vid = old ? String(old.id) : newId();
          if (!old) db.prepare('INSERT INTO race_variants (id, race_id, name) VALUES (?, ?, ?)').run(vid, raceId, v.name);
          db.prepare(`UPDATE race_variants SET description = ?, source = ?, sort_order = ?, updated_at = datetime('now') WHERE id = ?`).run(
            v.description, v.source, i, vid,
          );
          variantIds.set(v.name.toLowerCase(), vid);
        });
        // Identifiant STABLE (espèce / variante / nom) : les choix enregistrés par les personnages (character_choices)
        // restent attachés à leur trait quand le catalogue est remis à jour.
        const keep: string[] = [];
        k.traits.forEach((t, i) => {
          const variantId = t.variant ? variantIds.get(t.variant.toLowerCase()) : null;
          if (t.variant && !variantId) throw new Error(`Espèce ${k.name} : variante inconnue « ${t.variant} » pour le trait ${t.name}`);
          const tid = `${k.key}/${(t.variant ?? '*').toLowerCase()}/${t.name.toLowerCase()}`;
          keep.push(tid);
          db.prepare(
            `INSERT INTO race_traits (id, race_id, variant_id, name, description, min_level, effects, source, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET variant_id = excluded.variant_id, name = excluded.name, description = excluded.description,
               min_level = excluded.min_level, effects = excluded.effects, source = excluded.source, sort_order = excluded.sort_order,
               updated_at = datetime('now')`,
          ).run(tid, raceId, variantId ?? null, t.name, t.description, t.minLevel, json(t.effects), t.source, i);
        });
        const old = (db.prepare('SELECT id FROM race_traits WHERE race_id = ?').all(raceId) as Row[]).map((r) => String(r.id));
        for (const tid of old.filter((x) => !keep.includes(x))) db.prepare('DELETE FROM race_traits WHERE id = ?').run(tid);
        setSetting(settingKey, true);
      });
    }
  }

  /**
   * Une fois par historique (et par version) : les historiques du Manuel des joueurs 2024 (p. 177-185). Un historique
   * du même nom créé à la main est complété ; ceux qui ne sont pas dans le livre (« Hanté ») restent tels quels.
   */
  function seedBackgrounds() {
    for (const b of BACKGROUNDS) {
      const settingKey = b.version ? `${b.key}@v${b.version}` : b.key;
      if (getSetting(settingKey, false)) continue;
      tx(() => {
        const id = findOrCreate('backgrounds', b.name);
        const featId = db.prepare('SELECT 1 FROM feats WHERE id = ?').get(b.featId) ? b.featId : null;
        db.prepare(
          `UPDATE backgrounds SET description = ?, source = ?, effects = ?, feat_id = ?, feat_preset = ?, updated_at = datetime('now') WHERE id = ?`,
        ).run(b.description, b.source, json(b.effects), featId, json(b.featPreset), id);
        setSetting(settingKey, true);
      });
    }
  }

  /** Le catalogue des historiques (liste de choix de la fiche). */
  function listBackgrounds(): BackgroundInfo[] {
    return (db.prepare('SELECT * FROM backgrounds ORDER BY name COLLATE NOCASE').all() as Row[]).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      description: String(r.description),
      effects: parse<TraitEffect[]>(r.effects, []).filter((e) => TRAIT_EFFECTS.includes(e?.type)),
      featId: (r.feat_id as string | null) ?? null,
      featPreset: parse<Record<string, unknown>>(r.feat_preset, {}),
      source: String(r.source),
    }));
  }

  /** Le catalogue des espèces, avec variantes et traits (listes de choix de la fiche et du builder). */
  function listRaces(): RaceInfo[] {
    const variants = db.prepare('SELECT * FROM race_variants ORDER BY sort_order, name COLLATE NOCASE').all() as Row[];
    const traits = db.prepare('SELECT * FROM race_traits ORDER BY min_level, sort_order').all() as Row[];
    return (db.prepare('SELECT * FROM races ORDER BY name COLLATE NOCASE').all() as Row[]).map((r) => {
      const sizes = parse<CreatureSize[]>(r.size_options, []).filter((s) => SIZES.includes(s));
      return {
        id: String(r.id),
        name: String(r.name),
        creatureType: String(r.creature_type ?? ''),
        sizes: sizes.length ? sizes : [r.size as CreatureSize],
        speedM: Number(r.speed_m),
        variantLabel: String(r.variant_label ?? ''),
        variants: variants
          .filter((v) => v.race_id === r.id)
          .map((v) => ({ id: String(v.id), name: String(v.name), description: String(v.description) })),
        traits: traits
          .filter((t) => t.race_id === r.id)
          .map((t) => ({
            id: String(t.id),
            variantId: (t.variant_id as string | null) ?? null,
            name: String(t.name),
            description: String(t.description),
            minLevel: Number(t.min_level),
            effects: parse<TraitEffect[]>(t.effects, []).filter((e) => TRAIT_EFFECTS.includes(e?.type)),
            source: String(t.source),
          })),
        source: String(r.source),
      };
    });
  }

  type ChoiceDecl = Extract<TraitEffect, { type: 'choix' }>;

  /**
   * Vérifie une réponse à un choix déclaré par le catalogue (trait d'espèce ou don). Renvoie les valeurs gardées,
   * ou null si la réponse est refusée. `siblings` : les autres réponses de la même source (liste de sorts choisie).
   */
  function checkChoice(decl: ChoiceDecl, raw: unknown, siblings: Map<string, unknown>): string[] | null {
    const values = (Array.isArray(raw) ? raw : [raw]).filter((v): v is string => typeof v === 'string' && v.trim() !== '');
    if (values.length === 0 || values.length > decl.count || new Set(values).size !== values.length) return null;
    const inKind = (v: string): boolean => {
      switch (decl.kind) {
        case 'competence':
          return v in SKILLS;
        case 'caracteristique':
          return ABILITY_KEYS.includes(v as Ability);
        case 'bonus_caracteristiques': {
          // « wis:2 » : une des caractéristiques de l'historique, +1 ou +2 (MdJ 2024 p. 177)
          const [ab, n] = v.split(':');
          return decl.options.includes(ab) && (n === '1' || n === '2');
        }
        case 'don': {
          // Un don du catalogue, de la catégorie imposée (« don d'origines », MdJ 2024 p. 199)
          const f = db.prepare('SELECT category FROM feats WHERE id = ?').get(v) as Row | undefined;
          return !!f && (!decl.featCategory || f.category === decl.featCategory);
        }
        case 'sort': {
          // Un sort du catalogue, du niveau demandé, de la liste de sorts choisie (ex. Initié à la magie, p. 201)
          const s = db.prepare('SELECT level, classes FROM spells WHERE name = ? COLLATE NOCASE').get(v) as Row | undefined;
          if (!s || (decl.spellLevel != null && Number(s.level) !== decl.spellLevel)) return false;
          const list = decl.spellList ?? (decl.spellListFrom ? siblings.get(decl.spellListFrom) : null);
          if (decl.spellListFrom && typeof list !== 'string') return false;
          // plusieurs listes séparées par des virgules : le sort doit figurer dans l'une (Découvertes magiques, MdJ 2024 p. 65)
          const own = String(s.classes).toLowerCase().split(/\s*,\s*/);
          return !list || String(list).toLowerCase().split(/\s*,\s*/).some((l) => own.includes(l));
        }
        default:
          return true; // outil, langue, texte : nom libre (pas encore de catalogue)
      }
    };
    if (decl.kind === 'bonus_caracteristiques') {
      // +2 à l'une et +1 à une autre, ou +1 aux trois (MdJ 2024 p. 177) : 3 points, sur des caractéristiques différentes
      const parts = values.map((v) => v.split(':'));
      const total = parts.reduce((n, [, x]) => n + Number(x), 0);
      const distinct = new Set(parts.map(([ab]) => ab)).size === parts.length;
      // Total : 3 pour un historique (p. 177), 2 pour Amélioration de caractéristique (p. 202), 1 pour les autres dons
      return values.every(inKind) && distinct && total === (decl.total ?? 3) ? values : null;
    }
    return values.every((v) => inKind(v) && (!decl.options.length || decl.options.includes(v))) ? values : null;
  }

  /** Enregistre les réponses d'une source (trait ou ligne de don) : seules celles que la source déclare. */
  function saveChoices(characterId: string, kind: 'race_trait' | 'don' | 'historique' | 'classe', sourceId: string, effects: TraitEffect[], answers: CharacterChoice[]) {
    const decls = effects.filter((e): e is ChoiceDecl => e.type === 'choix');
    const given = new Map(answers.filter((a) => a.sourceKind === kind && a.sourceId === sourceId).map((a) => [a.key, a.value]));
    // Les choix sans dépendance d'abord (la liste de sorts avant les sorts qui en dépendent).
    const kept = new Map<string, unknown>();
    for (const decl of [...decls].sort((a, b) => Number(!!a.spellListFrom) - Number(!!b.spellListFrom))) {
      if (!given.has(decl.key)) continue;
      const values = checkChoice(decl, given.get(decl.key), kept);
      if (!values) continue;
      const value = decl.count === 1 ? values[0] : values;
      kept.set(decl.key, value);
      db.prepare('INSERT INTO character_choices (character_id, source_kind, source_id, choice_key, value) VALUES (?, ?, ?, ?, ?)').run(
        characterId, kind, sourceId, decl.key, json(value),
      );
    }
    return kept;
  }

  /**
   * Variante, taille, choix des traits d'espèce et dons, vérifiés contre les catalogues : une variante d'une autre espèce,
   * une taille que l'espèce n'offre pas, un choix qu'aucun trait ne déclare ou un don non répétable pris deux fois
   * sont ignorés.
   */
  /**
   * Classes du personnage, dans l'ordre de la fiche, avec ce que chacune apporte : la première donne ses traits de
   * base au complet, les suivantes seulement ceux de l'encadré « En tant que personnage multiclassé » (MdJ 2024 ch. 3).
   */
  function characterClassTraits(characterId: string) {
    const rows = db.prepare('SELECT class_id, subclass_id, level FROM character_classes WHERE character_id = ? ORDER BY sort_order').all(characterId) as Row[];
    const catalog = listClasses();
    return rows.flatMap((r, i) => {
      const k = catalog.find((x) => x.id === r.class_id);
      if (!k) return [];
      // Aptitudes de la classe (et de la sous-classe du personnage) : leurs choix sont déclarés pour tous les niveaux,
      // ceux au-delà du niveau de classe restent sans effet (minLevel)
      const features = k.features.filter((f) => f.kind === 'aptitude' && (!f.subclassId || f.subclassId === r.subclass_id));
      const base = i === 0 ? k.effects : k.multiclassEffects;
      // Les choix restent déclarés à tous les niveaux (réponses gardées) ; les effets fixes, seulement une fois
      // l'aptitude obtenue (Survivant discipliné du Moine au niveau 14)
      const own = features.flatMap((f) => f.effects.filter((e) => e.type === 'choix' || f.level <= Number(r.level)));
      return [{ cls: k, first: i === 0, level: Number(r.level), effects: [...base, ...own] }];
    });
  }

  /** Réponses aux choix des classes (compétences, outils, équipement), vérifiées contre ce que chaque classe déclare. */
  function saveClassChoices(characterId: string, c: Character): Granted[] {
    const answers = Array.isArray(c.choices) ? c.choices.filter((x) => x && typeof x === 'object') : [];
    db.prepare("DELETE FROM character_choices WHERE character_id = ? AND source_kind = 'classe'").run(characterId);
    const granted: Granted[] = [];
    for (const t of characterClassTraits(characterId)) {
      const kept = saveChoices(characterId, 'classe', t.cls.id, t.effects, answers);
      // Don choisi par une aptitude (Amélioration de caractéristique, Faveur épique), une fois le niveau de classe atteint
      for (const e of t.effects) {
        if (e.type !== 'choix' || e.grants !== 'don' || !kept.has(e.key) || (e.minLevel ?? 1) > t.level) continue;
        if (e.onlyIf && kept.get(e.onlyIf.key) !== e.onlyIf.value) continue;
        for (const featId of [kept.get(e.key)].flat() as string[]) granted.push({ kind: 'classe', originId: `${t.cls.id}/${e.key}`, featId, preset: {} });
      }
    }
    return granted;
  }

  /** Un don accordé par un trait d'espèce ou par l'historique, avec les choix que la source impose. */
  type Granted = { kind: 'race_trait' | 'historique' | 'classe'; originId: string; featId: string; preset: Record<string, unknown> };

  function saveRaceChoices(characterId: string, raceId: string | null, backgroundId: string | null, c: Character, classGranted: Granted[]) {
    const race = raceId ? listRaces().find((x) => x.id === raceId) : undefined;
    const variantId = race?.variants.some((v) => v.id === c.raceVariantId) ? c.raceVariantId : null;
    const size = race && c.size && race.sizes.includes(c.size) ? c.size : null;
    db.prepare('UPDATE characters SET race_variant_id = ?, size = ? WHERE id = ?').run(variantId, size, characterId);
    const answers = Array.isArray(c.choices) ? c.choices.filter((x) => x && typeof x === 'object') : [];

    db.prepare("DELETE FROM character_choices WHERE character_id = ? AND source_kind IN ('race_trait', 'don', 'historique')").run(characterId);
    // Dons accordés par un trait (ex. Polyvalent de l'humain, MdJ 2024 p. 193) ou par l'historique (p. 177)
    const granted: Granted[] = [];
    for (const t of race?.traits ?? []) {
      if (t.variantId && t.variantId !== variantId) continue;
      const kept = saveChoices(characterId, 'race_trait', t.id, t.effects, answers);
      for (const e of t.effects) {
        if (e.type !== 'choix' || e.grants !== 'don' || !kept.has(e.key)) continue;
        for (const featId of [kept.get(e.key)].flat() as string[]) granted.push({ kind: 'race_trait', originId: t.id, featId, preset: {} });
      }
    }
    const bg = backgroundId ? listBackgrounds().find((x) => x.id === backgroundId) : undefined;
    if (bg) {
      saveChoices(characterId, 'historique', bg.id, bg.effects, answers);
      if (bg.featId) granted.push({ kind: 'historique', originId: bg.id, featId: bg.featId, preset: bg.featPreset });
    }
    saveFeats(characterId, c, [...granted, ...classGranted], answers);
  }

  /**
   * Dons du personnage : ceux accordés par un trait (recréés d'après le choix) + ceux ajoutés à la main.
   * Une ligne garde son id tant que le don ne change pas : les choix du don (character_choices) restent attachés.
   */
  function saveFeats(characterId: string, c: Character, granted: Granted[], answers: CharacterChoice[]) {
    const old = db.prepare('SELECT * FROM character_feats WHERE character_id = ?').all(characterId) as Row[];
    const catalog = new Map(listFeats().map((f) => [f.id, f]));
    const rows: { id: string; featId: string; originKind: CharacterFeat['originKind']; originId: string; preset: Record<string, unknown> }[] = [];
    // 1. accordés par un trait d'espèce ou par l'historique
    for (const g of granted) {
      if (!catalog.has(g.featId)) continue;
      const prev = old.find((r) => r.origin_kind === g.kind && r.origin_id === g.originId && r.feat_id === g.featId);
      rows.push({ id: prev ? String(prev.id) : newId(), featId: g.featId, originKind: g.kind, originId: g.originId, preset: g.preset });
    }
    // 2. ajoutés à la main par le MJ
    for (const f of Array.isArray(c.feats) ? c.feats : []) {
      if (f?.originKind !== 'manuel' || !catalog.has(f.featId)) continue;
      const prev = old.find((r) => r.id === f.id && r.origin_kind === 'manuel' && r.feat_id === f.featId);
      rows.push({ id: prev ? String(prev.id) : newId(), featId: f.featId, originKind: 'manuel', originId: '', preset: {} });
    }
    // Un don ne se prend qu'une fois, sauf s'il est « Répétable » (MdJ 2024 p. 199)
    const seen = new Set<string>();
    const kept = rows.filter((r) => {
      if (!catalog.get(r.featId)!.repeatable && seen.has(r.featId)) return false;
      seen.add(r.featId);
      return true;
    });
    db.prepare('DELETE FROM character_feats WHERE character_id = ?').run(characterId);
    kept.forEach((r, i) => {
      db.prepare('INSERT INTO character_feats (id, character_id, feat_id, origin_kind, origin_id, sort_order) VALUES (?, ?, ?, ?, ?, ?)').run(
        r.id, characterId, r.featId, r.originKind, r.originId, i,
      );
      // Choix imposés par la source (Initié à la magie (Clerc) de l'Acolyte, MdJ 2024 p. 178) : remplacent la réponse
      const forced = Object.entries(r.preset).map(([key, value]): CharacterChoice => ({ sourceKind: 'don', sourceId: r.id, key, value }));
      const mine = answers.filter((a) => !(a.sourceKind === 'don' && a.sourceId === r.id && a.key in r.preset));
      saveChoices(characterId, 'don', r.id, catalog.get(r.featId)!.effects, [...mine, ...forced]);
    });
  }

  // ------------------------------------------------------------ dons (catalogue) — MdJ 2024 chapitre 5
  const FEAT_CATEGORIES: FeatCategory[] = ['origines', 'general', 'style_combat', 'faveur_epique'];

  /** Une seule fois par version de FEATS : complète / met à jour le catalogue des dons (id stables). */
  function seedFeats() {
    const version = FEATS.map((f) => f.id).join('|');
    if (getSetting('feats_seeded', '') === version) return;
    tx(() => {
      for (const f of FEATS) {
        db.prepare(
          `INSERT INTO feats (id, name, category, prerequisite, repeatable, description, effects, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET name = excluded.name, category = excluded.category, prerequisite = excluded.prerequisite,
             repeatable = excluded.repeatable, description = excluded.description, effects = excluded.effects, source = excluded.source,
             updated_at = datetime('now')`,
        ).run(f.id, f.name, f.category, f.prerequisite, f.repeatable ? 1 : 0, f.description, json(f.effects), f.source);
      }
      setSetting('feats_seeded', version);
    });
  }

  function listFeats(): FeatInfo[] {
    return (db.prepare('SELECT * FROM feats ORDER BY name COLLATE NOCASE').all() as Row[]).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: (FEAT_CATEGORIES.includes(r.category as FeatCategory) ? r.category : 'general') as FeatCategory,
      prerequisite: String(r.prerequisite),
      repeatable: Number(r.repeatable) === 1,
      description: String(r.description),
      effects: parse<TraitEffect[]>(r.effects, []).filter((e) => TRAIT_EFFECTS.includes(e?.type)),
      source: String(r.source),
    }));
  }

  /** Le catalogue des classes et de leurs sous-classes (listes de choix de la fiche). */
  function listClasses(): ClassInfo[] {
    const subs = db.prepare('SELECT id, class_id, name FROM subclasses ORDER BY name COLLATE NOCASE').all() as Row[];
    const feats = db.prepare('SELECT * FROM class_features ORDER BY kind, level, sort_order').all() as Row[];
    return (db.prepare('SELECT * FROM classes ORDER BY name COLLATE NOCASE').all() as Row[]).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      hitDie: String(r.hit_die),
      spellAbility: (r.spell_ability as Ability | null) ?? null,
      saveProfs: parse<Ability[]>(r.save_profs, []),
      subclassLevel: r.subclass_level == null ? null : Number(r.subclass_level),
      description: String(r.description ?? ''),
      effects: parse<TraitEffect[]>(r.effects, []).filter((e) => TRAIT_EFFECTS.includes(e?.type)),
      multiclassEffects: parse<TraitEffect[]>(r.multiclass_effects, []).filter((e) => TRAIT_EFFECTS.includes(e?.type)),
      features: feats
        .filter((f) => f.class_id === r.id)
        .map((f) => ({
          id: String(f.id),
          subclassId: (f.subclass_id as string | null) ?? null,
          kind: f.kind === 'option' ? ('option' as const) : ('aptitude' as const),
          group: String(f.grp),
          name: String(f.name),
          description: String(f.description),
          level: Number(f.level),
          prerequisite: String(f.prerequisite),
          effects: parse<TraitEffect[]>(f.effects, []).filter((e) => TRAIT_EFFECTS.includes(e?.type)),
          source: String(f.source),
        })),
      source: String(r.source),
      subclasses: subs.filter((s) => s.class_id === r.id).map((s) => ({ id: String(s.id), name: String(s.name) })),
    }));
  }

  /**
   * CA d'après l'armure et le bouclier équipés (MdJ 2024 p. 12, 219, 364).
   * - Une seule méthode de calcul de la CA de base ; une seule armure et un seul bouclier à la fois (p. 12, 219).
   * - Armure portée : CA de la table + modificateur de Dex (limité à 2 en armure intermédiaire, aucun en armure lourde).
   * - Sans armure : 10 + Dex, ou une Défense sans armure (p. 51, 127…).
   * - Bouclier : +2, seulement avec la formation (p. 219).
   */
  function armorStateOf(
    items: CharacterItem[], training: string[], featNames: string[], abilities: Record<Ability, number>, mods: Record<Ability, number>,
    unarmored: { abilities: Ability[]; shield: boolean; from: string }[],
  ): ArmorState {
    const worn = items.filter((i) => i.equipped).flatMap((i) => {
      const a = armorOfItem(i.name);
      return a ? [{ ...a, label: i.name }] : [];
    });
    const bodies = worn.filter((w) => w.armor.category !== 'bouclier');
    const shields = worn.filter((w) => w.armor.category === 'bouclier');
    const warnings: string[] = [];
    // MdJ 2024 p. 219 : « pas plus d'une armure et un bouclier à la fois »
    if (bodies.length > 1) warnings.push(`Plusieurs armures équipées : seule « ${bodies[0].label} » compte (une seule à la fois, MdJ 2024 p. 219)`);
    if (shields.length > 1) warnings.push(`Plusieurs boucliers équipés : un seul compte (MdJ 2024 p. 219)`);
    const body = bodies[0] ?? null;
    const shield = shields[0] ?? null;
    const parts: string[] = [];
    let ac: number;
    if (body) {
      // MdJ 2024 p. 206, Maître des armures intermédiaires : +3 au lieu de +2 avec une Dextérité de 16 ou plus
      const agile = body.armor.category === 'intermediaire' && featNames.includes('Maître des armures intermédiaires') && abilities.dex >= 16;
      const cap = agile ? 3 : body.armor.dexMax;
      const dex = cap == null ? mods.dex : Math.min(mods.dex, cap);
      ac = body.armor.ac + body.magic + dex;
      parts.push(`${body.label} ${body.armor.ac + body.magic}`);
      if (cap !== 0) parts.push(`Dex ${dex >= 0 ? '+' : '−'}${Math.abs(dex)}${cap != null && mods.dex > cap ? ` (max ${cap}${agile ? ', Maître des armures intermédiaires' : ''})` : ''}`);
    } else {
      // Interprétation (pas dans le livre) : p. 12, le joueur choisit sa formule ; l'appli prend la plus haute permise
      const options = [
        { ac: 10 + mods.dex, label: `10 + Dex` },
        ...unarmored
          .filter((u) => u.shield || !shield)
          .map((u) => ({ ac: 10 + u.abilities.reduce((n, a) => n + mods[a], 0), label: `${u.from} (10 + ${u.abilities.map((a) => ABILITY_SHORT[a]).join(' + ')})` })),
      ];
      const best = options.reduce((a, b) => (b.ac > a.ac ? b : a));
      ac = best.ac;
      parts.push(`${best.label} = ${best.ac}`);
    }
    const trained = (c: ArmorCategory) => trainedFor(c, training);
    if (shield) {
      if (trained('bouclier')) {
        ac += shield.armor.ac + shield.magic;
        parts.push(`${shield.label} +${shield.armor.ac + shield.magic}`);
      } else warnings.push(`${shield.label} sans formation aux boucliers : aucun bonus à la CA (MdJ 2024 p. 219)`);
    }
    // MdJ 2024 p. 209, Défense : +1 à la CA en armure légère, intermédiaire ou lourde
    if (body && featNames.includes('Défense')) {
      ac += 1;
      parts.push('Défense +1');
    }
    const untrained = body && !trained(body.armor.category) ? body.label : null;
    if (untrained) {
      warnings.push(`« ${untrained} » sans formation (${ARMOR_CATEGORY_LABELS[body!.armor.category]}) : Désavantage aux Tests d20 de Force et de Dextérité, et pas de sorts (MdJ 2024 p. 219)`);
    }
    const strPenalty =
      body?.armor.str && abilities.str < body.armor.str ? `Force ${body.armor.str} requise pour « ${body.label} » : Vitesse −3 m (MdJ 2024 p. 219)` : null;
    return {
      ac,
      formula: parts.join(' + '),
      worn: body?.label ?? null,
      shield: shield?.label ?? null,
      untrained,
      stealthDisadvantage: body?.armor.stealth ? body.label : null,
      strPenalty,
      warnings,
    };
  }

  /** Vitesse : celle de l'espèce + les bonus dont la condition est remplie, − 3 m si la Force manque (MdJ 2024 p. 219). */
  function autoSpeedOf(raceId: string | null, armor: ArmorState, bonuses: { m: number; condition: string; from: string }[]) {
    const race = raceId ? (db.prepare('SELECT speed_m FROM races WHERE id = ?').get(raceId) as Row | undefined) : undefined;
    const notApplied: string[] = [];
    if (!race || !Number(race.speed_m)) return { m: null, formula: "Pas d'espèce : Vitesse saisie", notApplied };
    const heavy = !!armor.worn && armorOfItem(armor.worn)?.armor.category === 'lourde';
    let m = Number(race.speed_m);
    const parts = [`espèce ${String(m).replace('.', ',')} m`];
    const mText = (x: number) => `${String(x).replace('.', ',')} m`;
    for (const b of bonuses) {
      // Conditions connues : « sans armure lourde » (p. 52, 134), « sans armure ni bouclier » (p. 103)
      const ok = b.condition === '' || (b.condition === 'sans armure lourde' && !heavy) || (b.condition === 'sans armure ni bouclier' && !armor.worn && !armor.shield);
      if (ok) {
        m += b.m;
        parts.push(`${b.from} +${mText(b.m)}`);
      } else notApplied.push(`${b.from} (+${mText(b.m)}, ${b.condition})`);
    }
    if (armor.strPenalty) m = Math.max(0, m - 3);
    return { m, formula: parts.join(' + ') + (armor.strPenalty ? ' − 3 m (Force insuffisante)' : ''), notApplied };
  }

  /** Les armures et le bouclier du livre dans le catalogue d'objets (MdJ 2024 p. 219). Ce qui est déjà rempli à la main est gardé. */
  function seedArmors() {
    tx(() => {
      for (const a of ARMORS) {
        const id = findOrCreate('items', a.name);
        const dex = a.category === 'bouclier' ? '' : a.dexMax == null ? ' + modificateur de Dex' : a.dexMax === 0 ? '' : ` + modificateur de Dex (max ${a.dexMax})`;
        const props = [
          ARMOR_CATEGORY_LABELS[a.category],
          a.category === 'bouclier' ? `CA +${a.ac}` : `CA ${a.ac}${dex}`,
          a.str ? `For ${a.str}` : '',
          a.stealth ? 'Discrétion : Désavantage' : '',
        ].filter(Boolean).join(', ');
        db.prepare(
          `UPDATE items SET
             category = CASE WHEN category = '' THEN ? ELSE category END,
             weight_kg = COALESCE(weight_kg, ?),
             cost = CASE WHEN cost = '' THEN ? ELSE cost END,
             properties = CASE WHEN properties = '' THEN ? ELSE properties END,
             source = CASE WHEN source = '' THEN 'MdJ 2024 p. 219' ELSE source END
           WHERE id = ?`,
        ).run('armure', a.weightKg, a.cost, props, id);
      }
    });
  }

  /** Armes du livre dans le catalogue d'objets (MdJ 2024 p. 215) ; ce qui a déjà été saisi est gardé. */
  function seedWeapons() {
    tx(() => {
      for (const w of WEAPONS) {
        const id = findOrCreate('items', w.name);
        db.prepare(
          `UPDATE items SET
             category = CASE WHEN category = '' THEN 'arme' ELSE category END,
             weight_kg = COALESCE(weight_kg, ?),
             cost = CASE WHEN cost = '' THEN ? ELSE cost END,
             damage = CASE WHEN damage = '' THEN ? ELSE damage END,
             properties = CASE WHEN properties = '' THEN ? ELSE properties END,
             source = CASE WHEN source = '' THEN 'MdJ 2024 p. 215' ELSE source END
           WHERE id = ?`,
        ).run(w.weightKg, w.cost, w.damage, [w.properties, `botte : ${w.mastery}`].filter(Boolean).join(' · '), id);
      }
    });
  }

  // ------------------------------------------------------------ compendium des objets

  const ITEM_COLS: [keyof ItemInput, string][] = [
    ['name', 'name'], ['nameEn', 'name_en'], ['category', 'category'], ['rarity', 'rarity'], ['attunement', 'attunement'],
    ['weightKg', 'weight_kg'], ['cost', 'cost'], ['damage', 'damage'], ['properties', 'properties'],
    ['description', 'description'], ['source', 'source'], ['tags', 'tags'],
  ];

  function rowToItem(r: Row): CatalogItem {
    return {
      id: String(r.id),
      name: String(r.name),
      nameEn: String(r.name_en ?? ''),
      category: String(r.category),
      rarity: String(r.rarity ?? ''),
      attunement: String(r.attunement ?? ''),
      weightKg: r.weight_kg == null ? null : Number(r.weight_kg),
      cost: String(r.cost),
      damage: String(r.damage),
      properties: String(r.properties),
      description: String(r.description),
      source: String(r.source),
      tags: String(r.tags ?? ''),
      uses: Number(r.uses ?? 0),
    };
  }

  /** Tout le compendium des objets, avec le nombre de personnages qui ont chaque objet. */
  function listItems(): CatalogItem[] {
    return (
      db.prepare(
        `SELECT i.*, (SELECT COUNT(DISTINCT character_id) FROM character_items ci WHERE ci.item_id = i.id) AS uses
         FROM items i ORDER BY i.name COLLATE NOCASE`,
      ).all() as Row[]
    ).map(rowToItem);
  }

  function getItem(id: string): CatalogItem | null {
    const r = db.prepare(
      `SELECT i.*, (SELECT COUNT(DISTINCT character_id) FROM character_items ci WHERE ci.item_id = i.id) AS uses FROM items i WHERE id = ?`,
    ).get(id) as Row | undefined;
    return r ? rowToItem(r) : null;
  }

  /** Nettoie ce qui vient de l'écran ou d'un import. */
  function cleanItem(x: Partial<ItemInput>): ItemInput {
    const out: ItemInput = { ...EMPTY_ITEM };
    for (const [k] of ITEM_COLS) {
      const v = x[k];
      if (k === 'weightKg') out.weightKg = v == null || v === '' || !Number.isFinite(Number(v)) ? null : Math.max(0, Number(v));
      else if (v != null) (out as unknown as Record<string, string>)[k] = String(v).trim().slice(0, k === 'description' ? 50000 : 500);
    }
    return out;
  }

  /** Crée (id null) ou modifie un objet du compendium. Renvoie un message d'erreur si le nom est vide ou déjà pris. */
  function saveItem(id: string | null, input: Partial<ItemInput>): CatalogItem | string {
    const x = cleanItem(input);
    if (!x.name) return "Il faut un nom d'objet.";
    const other = db.prepare('SELECT id FROM items WHERE name = ? COLLATE NOCASE').get(x.name) as Row | undefined;
    if (other && String(other.id) !== id) return `Un objet s'appelle déjà « ${x.name} ».`;
    const values = ITEM_COLS.map(([k]) => x[k] as string | number | null);
    if (id) {
      const r = db.prepare(
        `UPDATE items SET ${ITEM_COLS.map(([, c]) => `${c} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`,
      ).run(...values, id);
      if (!r.changes) return 'Objet introuvable.';
    } else {
      id = newId();
      db.prepare(`INSERT INTO items (id, ${ITEM_COLS.map(([, c]) => c).join(', ')}) VALUES (?, ${ITEM_COLS.map(() => '?').join(', ')})`).run(id, ...values);
    }
    return getItem(id)!;
  }

  /** Supprime un objet du compendium, sauf s'il est dans l'inventaire d'un personnage (il en disparaîtrait). */
  function deleteItem(id: string): true | string {
    const users = (
      db.prepare(
        'SELECT DISTINCT c.name FROM character_items ci JOIN characters c ON c.id = ci.character_id WHERE ci.item_id = ? ORDER BY c.name',
      ).all(id) as Row[]
    ).map((r) => String(r.name));
    if (users.length) return `Dans l'inventaire de : ${users.join(', ')}. Retire-le d'abord de leur fiche.`;
    db.prepare('DELETE FROM items WHERE id = ?').run(id);
    return true;
  }

  /**
   * Import en masse (MJ) : chaque objet est retrouvé par son nom.
   * - mode 'remplir' : un objet existant ne reçoit que les champs encore vides ;
   * - mode 'remplacer' : les champs remplis dans l'import remplacent ceux de l'objet (les champs vides de l'import ne
   *   changent rien).
   */
  function importItems(list: Partial<ItemInput>[], mode: 'remplir' | 'remplacer'): { created: number; updated: number; unchanged: number } {
    let created = 0;
    let updated = 0;
    let unchanged = 0;
    tx(() => {
      for (const raw of list) {
        const x = cleanItem(raw);
        if (!x.name) continue;
        const found = db.prepare('SELECT * FROM items WHERE name = ? COLLATE NOCASE').get(x.name) as Row | undefined;
        if (!found) {
          saveItem(null, x);
          created++;
          continue;
        }
        const cur = rowToItem(found);
        const next: ItemInput = { ...cur };
        for (const [k] of ITEM_COLS) {
          if (k === 'name') continue;
          const v = x[k];
          const empty = (val: unknown) => val == null || val === '';
          if (empty(v)) continue;
          if (mode === 'remplacer' || empty(cur[k])) (next as unknown as Record<string, unknown>)[k] = v;
        }
        if (ITEM_COLS.some(([k]) => next[k] !== cur[k])) {
          saveItem(cur.id, next);
          updated++;
        } else unchanged++;
      }
    });
    return { created, updated, unchanged };
  }

  /** Lots d'objets fournis avec l'appli (electron/itemSeeds.ts) : chacun versé une fois, sans écraser le MJ. */
  function seedItems() {
    for (const b of ITEM_BATCHES) {
      const key = `items:${b.key}@v${b.version}`;
      if (getSetting(key, false)) continue;
      importItems(b.items, 'remplir');
      setSetting(key, true);
    }
  }

  /**
   * Objets de l'historique Hanté (noms de 2014) remplacés dans les inventaires par l'objet du Manuel des joueurs 2024
   * (demande du MJ ; la Gourde garde son nom). Une fois ; l'ancien objet du catalogue est supprimé s'il ne sert plus.
   */
  const RENAMED_2014: [string, string][] = [
    ["Boîte d'allume-feu", 'Boîte à amadou'], // MdJ 2024 p. 222
    ['Rations/1 jour', 'Rations'], // p. 228
    ['Corde en chanvre de 15 m', 'Corde'], // p. 224
    ['Miroir en acier', 'Miroir'], // p. 226
    ['Huile/flasque', 'Huile'], // p. 225-226
    ['Eau bénite/flasque', 'Eau bénite'], // p. 224
    ['Focaliseur arcanique/sceptre', 'Focaliseur arcanique (sceptre)'], // p. 225
    ['Symbole sacré/amulette', 'Symbole sacré (amulette)'], // p. 228
  ];
  function renameItems2014() {
    const key = 'items:renommage-2014@v1';
    if (getSetting(key, false)) return;
    tx(() => {
      for (const [oldName, newName] of RENAMED_2014) {
        const from = db.prepare('SELECT id FROM items WHERE name = ? COLLATE NOCASE').get(oldName) as Row | undefined;
        const to = db.prepare('SELECT id FROM items WHERE name = ? COLLATE NOCASE').get(newName) as Row | undefined;
        if (!from || !to) continue;
        db.prepare('UPDATE character_items SET item_id = ? WHERE item_id = ?').run(String(to.id), String(from.id));
        db.prepare('UPDATE character_attacks SET item_id = ? WHERE item_id = ?').run(String(to.id), String(from.id));
        db.prepare('DELETE FROM items WHERE id = ? AND NOT EXISTS (SELECT 1 FROM character_items WHERE item_id = ?)').run(String(from.id), String(from.id));
      }
      setSetting(key, true);
    });
  }

  /** Texte de l'option d'équipement choisie (« A : Lance, 2 dagues… » → « Lance, 2 dagues… »), ou null. */
  function gearOptionText(c: Character, sourceKind: 'classe' | 'historique', sourceId: string): { option: string; text: string; label: string } | null {
    const value = c.choices.find((x) => x.sourceKind === sourceKind && x.sourceId === sourceId && x.key === 'equipement')?.value;
    if (typeof value !== 'string') return null;
    const src = sourceKind === 'classe' ? listClasses().find((k) => k.id === sourceId) : listBackgrounds().find((b) => b.id === sourceId);
    const decl = src?.effects.find((e): e is Extract<TraitEffect, { type: 'choix' }> => e.type === 'choix' && e.key === 'equipement');
    const i = decl?.options.indexOf(value) ?? -1;
    if (!src || !decl || i < 0) return null;
    const text = String(decl.optionLabels?.[i] ?? '').replace(/^[A-C] : /, '');
    return { option: value, text, label: `${src.name} (${value})` };
  }

  /** Maîtrises d'arme du personnage, en textes (classe, espèce, dons, saisie libre). */
  const weaponTexts = (c: Character) => [...c.derived.grantedWeapons.map((w) => w.name), c.profWeapons];

  /** Ligne d'attaque calculée pour un objet de l'inventaire qui est une arme du livre. */
  function attackForItem(c: Character, itemName: string) {
    const w = weaponOfItem(itemName);
    if (!w) return null;
    const magic = Number(/\+(\d+)\s*$/.exec(itemName)?.[1] ?? 0);
    return weaponAttack(w, c.derived.mods, c.derived.proficiencyBonus, proficientWith(w, weaponTexts(c)), magic);
  }

  /**
   * Équipement de départ (MdJ 2024 p. 36, 41 ; options A / B de la classe et de l'historique) : ajoute à l'inventaire les
   * objets de l'option choisie (marqués « Départ : … »), ses pièces d'or, et les attaques de ses armes. Si une option avait
   * déjà été ajoutée pour cette source, elle est d'abord retirée (objets marqués, attaques de ces armes, pièces).
   */
  function applyStartingGear(id: string, sourceKind: 'classe' | 'historique', sourceId: string): Character | string {
    const c = getCharacter(id);
    if (!c) return 'Personnage introuvable';
    const key = `${sourceKind}:${sourceId}`;
    const row = db.prepare('SELECT starting_gear, gp, sp FROM characters WHERE id = ?').get(id) as Row;
    const record = parse<Record<string, { option: string; gp: number; sp?: number; tag: string; weapons: string[] }>>(row.starting_gear, {});
    const chosen = gearOptionText(c, sourceKind, sourceId);
    tx(() => {
      let gp = Number(row.gp);
      let sp = Number(row.sp);
      const prev = record[key];
      if (prev) {
        db.prepare('DELETE FROM character_items WHERE character_id = ? AND notes = ?').run(id, prev.tag);
        for (const w of prev.weapons) {
          db.prepare('DELETE FROM character_attacks WHERE character_id = ? AND name = ? AND item_id = (SELECT id FROM items WHERE name = ? COLLATE NOCASE)').run(id, w, w);
        }
        gp = Math.max(0, gp - prev.gp);
        sp = Math.max(0, sp - (prev.sp ?? 0));
        delete record[key];
      }
      if (chosen) {
        const gear = parseGear(chosen.text);
        const tag = `Départ : ${chosen.label}`;
        let order = Number((db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS n FROM character_items WHERE character_id = ?').get(id) as Row).n) + 1;
        let atkOrder = Number((db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS n FROM character_attacks WHERE character_id = ?').get(id) as Row).n) + 1;
        const weapons: string[] = [];
        for (const it of gear.items) {
          const itemId = findOrCreate('items', it.name);
          db.prepare('INSERT INTO character_items (id, character_id, item_id, quantity, equipped, notes, sort_order) VALUES (?, ?, ?, ?, 0, ?, ?)').run(
            newId(), id, itemId, it.quantity, tag, order++,
          );
          const atk = attackForItem(c, it.name);
          const has = db.prepare('SELECT 1 FROM character_attacks WHERE character_id = ? AND item_id = ?').get(id, itemId);
          if (atk && !has) {
            db.prepare('INSERT INTO character_attacks (id, character_id, name, attack_bonus, damage, notes, item_id, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
              newId(), id, it.name, atk.attackBonus, atk.damage, atk.notes, itemId, atkOrder++,
            );
            weapons.push(it.name);
          }
        }
        gp += gear.gp;
        sp += gear.sp;
        record[key] = { option: chosen.option, gp: gear.gp, sp: gear.sp, tag, weapons };
      }
      db.prepare(`UPDATE characters SET gp = ?, sp = ?, starting_gear = ?, updated_at = datetime('now') WHERE id = ?`).run(gp, sp, json(record), id);
    });
    return getCharacter(id)!;
  }

  /**
   * Attaques d'après les armes de l'inventaire (MdJ 2024 p. 213-215) : une ligne par arme du livre qui n'en a pas encore,
   * et les lignes déjà liées à une arme recalculées (bonus d'attaque, dégâts, propriétés et botte).
   */
  function refreshWeaponAttacks(id: string): Character | null {
    const c = getCharacter(id);
    if (!c) return null;
    tx(() => {
      let order = Number((db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS n FROM character_attacks WHERE character_id = ?').get(id) as Row).n) + 1;
      for (const a of c.attacks) {
        const item = a.itemId ? (db.prepare('SELECT name FROM items WHERE id = ?').get(a.itemId) as Row | undefined) : undefined;
        const atk = item ? attackForItem(c, String(item.name)) : null;
        if (atk) db.prepare('UPDATE character_attacks SET attack_bonus = ?, damage = ?, notes = ? WHERE id = ?').run(atk.attackBonus, atk.damage, atk.notes, a.id);
      }
      for (const it of c.items) {
        const atk = attackForItem(c, it.name);
        if (!atk || c.attacks.some((a) => a.itemId === it.itemId)) continue;
        db.prepare('INSERT INTO character_attacks (id, character_id, name, attack_bonus, damage, notes, item_id, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
          newId(), id, it.name, atk.attackBonus, atk.damage, atk.notes, it.itemId, order++,
        );
      }
    });
    return getCharacter(id);
  }

  function getCharacter(id: string): Character | null {
    const r = db
      .prepare(
        `SELECT ch.*, ra.name AS race_name, bg.name AS background_name, a.file AS portrait_file FROM characters ch
         LEFT JOIN races ra ON ra.id = ch.race_id LEFT JOIN backgrounds bg ON bg.id = ch.background_id
         LEFT JOIN assets a ON a.id = ch.token_asset_id
         WHERE ch.id = ?`,
      )
      .get(id) as Row | undefined;
    if (!r) return null;

    const classes = (
      db
        .prepare(
          `SELECT cc.*, c.name, c.hit_die, c.spell_ability, s.name AS subclass_name FROM character_classes cc
           JOIN classes c ON c.id = cc.class_id LEFT JOIN subclasses s ON s.id = cc.subclass_id
           WHERE cc.character_id = ? ORDER BY cc.sort_order`,
        )
        .all(id) as Row[]
    ).map(
      (c): CharacterClass => ({
        classId: String(c.class_id),
        name: String(c.name),
        subclassId: (c.subclass_id as string | null) ?? null,
        subclass: String(c.subclass_name ?? ''),
        level: Number(c.level),
        hitDie: String(c.hit_die),
        // Sous-classe qui donne des sorts à une classe qui n'en a pas (Chevalier occulte : Intelligence, MdJ 2024 p. 110)
        spellAbility: (c.spell_ability as Ability | null) ?? SUBCLASS_SPELL_ABILITY[String(c.subclass_name ?? '')] ?? null,
      }),
    );
    const spells = (
      db
        .prepare(
          `SELECT s.id, s.name, s.level, cs.prepared, s.description != '' AS has_details, s.resolution, s.save_ability FROM character_spells cs
           JOIN spells s ON s.id = cs.spell_id WHERE cs.character_id = ? ORDER BY s.level, cs.sort_order`,
        )
        .all(id) as Row[]
    ).map(
      (s): CharacterSpell => ({
        spellId: String(s.id),
        name: String(s.name),
        level: Number(s.level),
        prepared: Number(s.prepared) === 1,
        hasDetails: Number(s.has_details) === 1,
        castable: isCastable(s),
        manual: true,
      }),
    );
    const spellSlots = (
      db.prepare('SELECT * FROM character_spell_slots WHERE character_id = ? ORDER BY level, kind').all(id) as Row[]
    ).map((s): CharacterSpellSlot => ({ level: Number(s.level), kind: s.kind as 'normal' | 'pacte', max: Number(s.max), used: Number(s.used), created: Number(s.created) }));
    const items = (
      db
        .prepare(
          `SELECT ci.*, i.name, i.weight_kg, i.category AS i_category, i.rarity AS i_rarity, i.attunement AS i_attunement,
             i.cost AS i_cost, i.damage AS i_damage, i.properties AS i_properties, i.description AS i_description, i.source AS i_source
           FROM character_items ci JOIN items i ON i.id = ci.item_id
           WHERE ci.character_id = ? ORDER BY ci.sort_order`,
        )
        .all(id) as Row[]
    ).map(
      (i): CharacterItem => ({
        id: String(i.id),
        itemId: String(i.item_id),
        name: String(i.name),
        quantity: Number(i.quantity),
        equipped: Number(i.equipped) === 1,
        weightKg: i.weight_kg == null ? null : Number(i.weight_kg),
        notes: String(i.notes),
        identified: Number(i.identified) !== 0,
        unidentifiedText: String(i.unidentified_text ?? ''),
        attuned: Number(i.attuned) === 1,
        charges:
          i.charges_max == null
            ? null
            : {
                max: Number(i.charges_max),
                used: Number(i.charges_used),
                recharge: (['aube', 'repos_long', 'repos_court', 'jamais'].includes(String(i.charges_recharge)) ? String(i.charges_recharge) : 'aube') as ItemCharges['recharge'],
              },
        info: {
          category: String(i.i_category ?? ''),
          rarity: String(i.i_rarity ?? ''),
          attunement: String(i.i_attunement ?? ''),
          cost: String(i.i_cost ?? ''),
          damage: String(i.i_damage ?? ''),
          properties: String(i.i_properties ?? ''),
          description: String(i.i_description ?? ''),
          source: String(i.i_source ?? ''),
        },
      }),
    );
    const attacks = (
      db.prepare('SELECT * FROM character_attacks WHERE character_id = ? ORDER BY sort_order').all(id) as Row[]
    ).map(
      (a): CharacterAttack => ({
        id: String(a.id),
        name: String(a.name),
        attackBonus: String(a.attack_bonus),
        damage: String(a.damage),
        notes: String(a.notes),
        itemId: (a.item_id as string | null) ?? null,
      }),
    );
    const features = (
      db
        .prepare(
          `SELECT f.*, COALESCE(c.name, ra.name, bg.name, '') AS source_name FROM character_features cf
           JOIN features f ON f.id = cf.feature_id
           LEFT JOIN classes c ON f.source_type = 'classe' AND c.id = f.source_id
           LEFT JOIN races ra ON f.source_type = 'race' AND ra.id = f.source_id
           LEFT JOIN backgrounds bg ON f.source_type = 'historique' AND bg.id = f.source_id
           WHERE cf.character_id = ? ORDER BY cf.sort_order`,
        )
        .all(id) as Row[]
    ).map(
      (f): CharacterFeature => ({
        featureId: String(f.id),
        name: String(f.name),
        description: String(f.description),
        sourceType: f.source_type as FeatureSource,
        sourceName: String(f.source_name),
      }),
    );

    const abilities = Object.fromEntries(ABILITY_KEYS.map((k) => [k, Number(r[k])])) as Record<Ability, number>;
    const saveProfs = parse<Ability[]>(r.save_profs, []);
    const skillProfs = parse<Character['skillProfs']>(r.skill_profs, {});
    const bonuses = parse<Record<string, number>>(r.bonuses, {});

    // ---- Ce que la fiche calcule
    const level = classes.reduce((n, c) => n + c.level, 0) || 1;
    const pb = proficiencyForLevel(level);
    addRaceSpells(spells, r, level);
    addFeatSpells(spells, id);
    addClassSpells(spells, id);
    spells.sort((a, b) => a.level - b.level); // tri stable : l'ordre de la fiche est gardé dans chaque niveau
    const grants = originGrants(r, level);
    // MdJ 2024 p. 177, 199 : les bonus de l'historique et des dons ne portent pas une valeur au-dessus de 20 ;
    // ceux des Faveurs épiques, pas au-dessus de 30 (p. 210)
    const finalAbilities = Object.fromEntries(
      ABILITY_KEYS.map((k) => {
        const b20 = grants.abilityBonus[k] ?? 0;
        const b30 = grants.abilityBonus30[k] ?? 0;
        let v = b20 ? Math.max(abilities[k], Math.min(20, abilities[k] + b20)) : abilities[k];
        if (b30) v = Math.max(v, Math.min(30, v + b30));
        return [k, v];
      }),
    ) as Record<Ability, number>;
    const mods = Object.fromEntries(ABILITY_KEYS.map((k) => [k, abilityMod(finalAbilities[k])])) as Record<Ability, number>;
    // Maîtrise accordée : au moins « maîtrise » ; l'expertise reste celle cochée à la main
    // Expertise d'une aptitude : seulement sur une compétence maîtrisée (MdJ 2024 p. 60)
    const profOf = (k: SkillKey) => {
      const p = Math.max(skillProfs[k] ?? 0, grants.skills[k] ? 1 : 0);
      return p >= 1 && grants.expertise[k] ? 2 : p;
    };
    const ex = grants.extra;
    // Aura de protection (MdJ 2024 p. 149) : bonus égal au modificateur de Charisme (+1 au minimum) à tous les jets de sauvegarde
    const saveBonus = ex.saveBonus ? Math.max(ex.saveBonus.min, mods[ex.saveBonus.ability]) : 0;
    const saves = Object.fromEntries(
      ABILITY_KEYS.map((k) => [k, mods[k] + (saveProfs.includes(k) || grants.saves[k] ? pb : 0) + (bonuses[`save:${k}`] ?? 0) + saveBonus]),
    ) as Record<Ability, number>;
    // Touche-à-tout (MdJ 2024 p. 60) : moitié du bonus de maîtrise (arrondie à l'inférieur) sans maîtrise de la compétence
    const half = ex.halfProficiencyFrom ? Math.floor(pb / 2) : 0;
    const skills = Object.fromEntries(
      (Object.keys(SKILLS) as SkillKey[]).map((k) => [
        k,
        mods[SKILLS[k].ability] + (profOf(k) ? pb * profOf(k) : half) + (bonuses[`skill:${k}`] ?? 0),
      ]),
    ) as Record<SkillKey, number>;
    const spellAbility = classes.find((c) => c.spellAbility)?.spellAbility ?? null;
    // Dés de vie : « 1d8 », ou « 3d10 + 2d8 » en multiclasse
    const dice = new Map<string, number>();
    for (const c of classes) if (c.hitDie) dice.set(c.hitDie, (dice.get(c.hitDie) ?? 0) + c.level);
    const hitDice = [...dice].map(([die, n]) => `${n}${die}`).join(' + ');

    // Dons du personnage et leurs effets calculables (ex. Vigilant : + bonus de maîtrise à l'Initiative, MdJ 2024 p. 202)
    const feats = (
      db
        .prepare(
          `SELECT cf.*, f.name, f.category, f.effects FROM character_feats cf JOIN feats f ON f.id = cf.feat_id
           WHERE cf.character_id = ? ORDER BY cf.sort_order`,
        )
        .all(id) as Row[]
    ).map((f) => ({
      row: {
        id: String(f.id),
        featId: String(f.feat_id),
        name: String(f.name),
        category: f.category as FeatCategory,
        originKind: f.origin_kind as CharacterFeat['originKind'],
        originId: String(f.origin_id),
      } satisfies CharacterFeat,
      effects: parse<TraitEffect[]>(f.effects, []),
    }));
    const featEffects = feats.flatMap((f) => f.effects);
    const initiativeBonus = featEffects.reduce(
      (n, e) => n + (e.type === 'initiative' ? (e.bonus === 'maitrise' ? pb : Number(e.bonus) || 0) : 0),
      0,
    );
    const ex0 = grants.extra;
    const armor = armorStateOf(items, [...grants.armor.map((a) => a.name), String(r.prof_armor)], feats.map((f) => f.row.name), finalAbilities, mods, ex0.unarmored);
    const autoSpeed = autoSpeedOf(r.race_id as string | null, armor, ex0.speedBonuses);
    const acAuto = Number(r.ac_auto) === 1;
    const sorc = classes.find((k) => k.name === 'Ensorceleur') ?? null;
    // Options de Métamagie choisies (MdJ 2024 p. 92-94) : coût lu dans leur texte (« Coût : 2 points de Sorcellerie »)
    const metamagicOf = (classId: string) => {
      const names = (db.prepare("SELECT value FROM character_choices WHERE character_id = ? AND source_kind = 'classe' AND source_id = ? AND choice_key LIKE 'metamagie_%'").all(id, classId) as Row[])
        .flatMap((x) => [parse<unknown>(x.value, [])].flat())
        .filter((v): v is string => typeof v === 'string');
      const opts = CLASS_FEATURES['class:ensorceleur']?.options ?? [];
      return [...new Set(names)].flatMap((n) => {
        const o = opts.find((x) => x.name === n);
        if (!o) return [];
        const cost = Number(/Coût : (\d+)/.exec(o.description)?.[1] ?? 1);
        return [{ name: o.name, cost, page: o.page, text: o.description.replace(/^Coût : [^\n]*\n/, '') }];
      });
    };
    // Forme sauvage (MdJ 2024 p. 80-81) : la CA et la Vitesse sont celles de la Bête ;
    // Cercle de la Lune (p. 86) : CA = 13 + Sagesse si c'est plus que la CA de la Bête
    const druid = classes.find((k) => k.name === 'Druide');
    const moon = druid?.subclass === 'Cercle de la Lune';
    const wildRules = wildShapeRules(druid?.level ?? 0, moon);
    const wildShape = wildRules ? parse<{ form: string } | null>(r.wild_shape, null) : null;
    const beast = wildShape ? beastByName(wildShape.form) : null;
    const beastAc = beast ? (moon ? Math.max(beast.ac, 13 + mods.wis) : beast.ac) : null;
    const speedAuto = Number(r.speed_auto) === 1;
    // PV max calculés (MdJ 2024 p. 40, 42, 44), avec le modificateur de Constitution final et les bonus de PV
    const hpRolls = parse<Record<string, number>>(r.hp_rolls, {});
    const hp = hitPointsOf(classes, mods.con, hpRolls, ex0.hpBonus);
    const hpAuto = Number(r.hp_auto) === 1;

    return {
      id: String(r.id),
      name: String(r.name),
      playerName: String(r.player_name),
      raceId: (r.race_id as string | null) ?? null,
      raceName: String(r.race_name ?? ''),
      raceVariantId: (r.race_variant_id as string | null) ?? null,
      size: (r.size as CreatureSize | null) ?? null,
      choices: (
        db.prepare('SELECT source_kind, source_id, choice_key, value FROM character_choices WHERE character_id = ?').all(id) as Row[]
      ).map((x) => ({
        sourceKind: x.source_kind as CharacterChoice['sourceKind'],
        sourceId: String(x.source_id),
        key: String(x.choice_key),
        value: parse<unknown>(x.value, null),
      })),
      feats: feats.map((x) => x.row),
      backgroundId: (r.background_id as string | null) ?? null,
      backgroundName: String(r.background_name ?? ''),
      alignment: String(r.alignment),
      xp: Number(r.xp),
      abilities,
      saveProfs,
      skillProfs,
      bonuses,
      ac: beastAc ?? (acAuto ? armor.ac : Number(r.ac)),
      speedM: beast ? (beast.speed.walk ?? 0) : speedAuto && autoSpeed.m != null ? autoSpeed.m : Number(r.speed_m),
      acAuto,
      speedAuto,
      hpMax: hpAuto && hp ? hp.max : Number(r.hp_max),
      hpAuto,
      hpRolls,
      startingGear: Object.fromEntries(
        Object.entries(parse<Record<string, { option: string; gp: number; sp?: number }>>(r.starting_gear, {})).map(([k, v]) => [k, { option: v.option, gp: v.gp, sp: v.sp ?? 0 }]),
      ),
      hpCurrent: r.hp_current == null ? null : Number(r.hp_current),
      hpTemp: Number(r.hp_temp),
      hitDiceUsed: Number(r.hit_dice_used),
      rageActive: Number(r.rage_active) === 1,
      bardicDie: parse<{ die: string; from: string } | null>(r.bardic_die, null),
      wildForms: parse<string[]>(r.wild_forms, []),
      innateSorcery: !!sorc && Number(r.innate_sorcery) === 1,
      wildShape: beast ? { form: beast.name } : null,
      deathSuccesses: Number(r.death_successes),
      deathFailures: Number(r.death_failures),
      inspiration: Number(r.inspiration) === 1,
      profWeapons: String(r.prof_weapons),
      profArmor: String(r.prof_armor),
      profTools: String(r.prof_tools),
      languages: String(r.languages),
      coins: { cp: Number(r.cp), sp: Number(r.sp), ep: Number(r.ep), gp: Number(r.gp), pp: Number(r.pp) },
      personality: String(r.personality),
      ideals: String(r.ideals),
      bonds: String(r.bonds),
      flaws: String(r.flaws),
      age: String(r.age),
      height: String(r.height),
      weight: String(r.weight),
      eyes: String(r.eyes),
      skin: String(r.skin),
      hair: String(r.hair),
      appearance: String(r.appearance),
      backstory: String(r.backstory),
      allies: String(r.allies),
      extraFeatures: String(r.extra_features),
      treasure: String(r.treasure),
      notes: String(r.notes),
      tokenAssetId: (r.token_asset_id as string | null) ?? null,
      portraitUrl: r.portrait_file ? urlOf(String(r.portrait_file)) : undefined,
      accessCode: String(r.access_code),
      classes,
      spells,
      spellSlots,
      resources: resourcesOf(id, mods),
      items,
      attacks,
      features,
      raceActions: raceActionsOf(r, level, pb, mods),
      derived: {
        level,
        abilities: finalAbilities,
        abilityBonus: Object.fromEntries(
          ABILITY_KEYS.flatMap((k) => {
            const n = (grants.abilityBonus[k] ?? 0) + (grants.abilityBonus30[k] ?? 0);
            return n ? [[k, n]] : [];
          }),
        ),
        grantedSkills: grants.skills,
        grantedExpertise: grants.expertise,
        grantedTools: grants.tools,
        grantedWeapons: grants.weapons,
        grantedArmor: grants.armor,
        grantedSaves: grants.saves,
        proficiencyBonus: pb,
        mods,
        saves,
        skills,
        passivePerception: 10 + skills.perception,
        initiative: mods.dex + (bonuses.initiative ?? 0) + initiativeBonus,
        hitDice,
        spellAbility,
        // Sorcellerie innée (MdJ 2024 p. 92) : DD des sorts d'Ensorceleur +1
        spellSaveDc: spellAbility ? 8 + pb + mods[spellAbility] + (sorc && Number(r.innate_sorcery) === 1 && spellAbility === 'cha' ? 1 : 0) : null,
        spellAttack: spellAbility ? pb + mods[spellAbility] : null,
        // CA sans armure : 10 + modificateurs (Défense sans armure, MdJ 2024 p. 51, 127 ; Danse p. 64 ; draconique p. 98)
        unarmoredAc: ex.unarmored.map((u) => ({
          ac: 10 + u.abilities.reduce((n, a) => n + mods[a], 0),
          formula: `10 + ${u.abilities.map((a) => ABILITY_SHORT[a]).join(' + ')}`,
          shield: u.shield,
          from: u.from,
        })),
        speedBonuses: ex.speedBonuses,
        speeds: ex.speeds,
        // Vision dans le noir : la plus grande ; « si vous l'avez déjà, sa portée augmente » (MdJ 2024 p. 132, 163)
        ...(() => {
          let m = Math.max(0, ...ex.darkvision.filter((v) => !v.add).map((v) => v.m));
          for (const v of ex.darkvision.filter((v) => v.add)) m = m ? m + v.m : v.m;
          return { darkvisionM: m || null, darkvisionFrom: ex.darkvision.map((v) => v.from) };
        })(),
        resistances: ex.resistances,
        immunities: ex.immunities,
        saveAdvantages: ex.saveAdvantages,
        hpBonus: ex.hpBonus,
        hp,
        halfProficiencyFrom: ex.halfProficiencyFrom,
        saveBonus: ex.saveBonus ? { bonus: saveBonus, condition: ex.saveBonus.condition, from: ex.saveBonus.from } : null,
        armor,
        autoSpeed,
        sorcery: sorc
          ? {
              level: sorc.level,
              pointsKey: `${sorc.classId}/sorcellerie`,
              innateKey: `${sorc.classId}/sorcellerie_innee`,
              restoreKey: `${sorc.classId}/restauration_ensorcelee`,
              metamagic: metamagicOf(sorc.classId),
            }
          : null,
        wildShape: wildRules && druid
          ? {
              level: druid.level,
              ...wildRules,
              moon,
              tempHp: moon ? 3 * druid.level : druid.level, // p. 80 ; Cercle de la Lune : le triple (p. 86)
              hours: Math.floor(druid.level / 2),
              attacks: beast ? beastAttacks(beast) : [],
            }
          : null,
      },
    };
  }

  /**
   * Traits d'espèce à zone, prêts à lancer depuis le téléphone (Souffle du drakéide, MdJ 2024 p. 187) : ceux de
   * l'espèce et de la variante choisie, au niveau atteint, avec le DD et les dés du niveau actuel.
   */
  function raceActionsOf(r: Row, level: number, pb: number, mods: Record<Ability, number>): RaceAction[] {
    const race = r.race_id ? listRaces().find((x) => x.id === r.race_id) : undefined;
    if (!race) return [];
    return race.traits
      .filter((t) => (!t.variantId || t.variantId === r.race_variant_id) && t.minLevel <= level)
      .flatMap((t) =>
        t.effects.flatMap((e): RaceAction[] => {
          if (e.type !== 'zone_sauvegarde') return [];
          // Dés du plus haut palier atteint (« 1d10 », « 2d10 » au niveau 5…)
          const tier = Object.keys(e.dice).map(Number).filter((n) => n <= level).sort((a, b) => b - a)[0];
          return [
            {
              traitId: t.id,
              name: t.name,
              damage: `${e.dice[String(tier)] ?? ''} ${e.damageType}`.trim(),
              save: e.save,
              dc: 8 + mods[e.dcAbility] + pb,
              onSuccess: e.onSuccess,
              shapes: e.shapes,
            },
          ];
        }),
      );
  }

  /** Lançable depuis le téléphone : attaque de sort, effet automatique, ou sauvegarde avec sa caractéristique. */
  function isCastable(s: Row): boolean {
    return s.resolution === 'attaque_distance' || s.resolution === 'attaque_cac' || s.resolution === 'automatique' || (s.resolution === 'sauvegarde' && !!s.save_ability);
  }

  /**
   * Sorts donnés par les traits d'espèce (MdJ 2024 p. 189, 190, 197) : ceux de l'espèce et de la variante choisie,
   * à partir du niveau de personnage du trait. Ajoutés à la liste de la fiche, pas enregistrés : ils suivent
   * un changement d'espèce, de variante ou de niveau. Un sort déjà ajouté à la main est seulement annoté.
   */
  function addRaceSpells(spells: CharacterSpell[], r: Row, level: number) {
    const race = r.race_id ? listRaces().find((x) => x.id === r.race_id) : undefined;
    if (!race) return;
    const traits = race.traits.filter((t) => (!t.variantId || t.variantId === r.race_variant_id) && t.minLevel <= level);
    // Caractéristique d'incantation : réponse au choix nommé par le sort, dans n'importe quel trait de l'espèce
    const answers = db
      .prepare("SELECT source_id, choice_key, value FROM character_choices WHERE character_id = ? AND source_kind = 'race_trait'")
      .all(String(r.id)) as Row[];
    const abilityOf = (key: string | null): Ability | null => {
      const a = answers.find((x) => x.choice_key === key && race.traits.some((t) => t.id === x.source_id));
      const v = a ? parse<unknown>(a.value, null) : null;
      return typeof v === 'string' && ABILITY_KEYS.includes(v as Ability) ? (v as Ability) : null;
    };
    for (const t of traits) {
      for (const e of t.effects) {
        if (e.type !== 'sort') continue;
        grantSpell(spells, e.spell, {
          grantedBy: `${race.name} · ${t.name}`,
          alwaysPrepared: e.alwaysPrepared,
          freeCast: e.freeCast,
          ability: e.ability ?? abilityOf(e.abilityChoice),
        });
      }
    }
  }

  /** Ajoute un sort accordé (espèce, don) à la liste de la fiche ; un sort déjà ajouté à la main est seulement annoté. */
  function grantSpell(spells: CharacterSpell[], name: string, extra: Pick<CharacterSpell, 'grantedBy' | 'alwaysPrepared' | 'freeCast' | 'ability'>) {
    const s = db
      .prepare(`SELECT id, name, level, description != '' AS has_details, resolution, save_ability FROM spells WHERE name = ? COLLATE NOCASE`)
      .get(name) as Row | undefined;
    if (!s) return;
    const known = spells.find((x) => x.spellId === s.id);
    if (known) Object.assign(known, extra, { prepared: known.prepared || !!extra.alwaysPrepared });
    else
      spells.push({
        spellId: String(s.id),
        name: String(s.name),
        level: Number(s.level),
        prepared: !!extra.alwaysPrepared,
        hasDetails: Number(s.has_details) === 1,
        castable: isCastable(s),
        manual: false,
        ...extra,
      });
  }

  /**
   * Sorts choisis dans une aptitude de classe (Arcanum mystique de l'Occultiste, MdJ 2024 p. 137 : lançable sans
   * emplacement, une fois par Repos long), à partir du niveau de classe du choix. Interprétation (pas dans le livre) :
   * marqué « toujours préparé » pour qu'il ne compte pas dans les sorts préparés de la table.
   */
  /**
   * Ressources des aptitudes de classe atteintes (Rage, Inspiration bardique…) : maximum calculé d'après le niveau de
   * classe, les colonnes de la table de classe et les modificateurs ; utilisations dépensées lues dans la base.
   */
  function resourcesOf(characterId: string, mods: Record<Ability, number>): CharacterResource[] {
    const used = new Map(
      (db.prepare('SELECT key, used FROM character_resources WHERE character_id = ?').all(characterId) as Row[]).map((x) => [String(x.key), Number(x.used)]),
    );
    const rows = db.prepare('SELECT class_id, subclass_id, level FROM character_classes WHERE character_id = ? ORDER BY sort_order').all(characterId) as Row[];
    const catalog = listClasses();
    const out: CharacterResource[] = [];
    for (const r of rows) {
      const k = catalog.find((x) => x.id === r.class_id);
      if (!k) continue;
      const level = Number(r.level);
      const own = k.features.filter((f) => f.kind === 'aptitude' && f.level <= level && (!f.subclassId || f.subclassId === r.subclass_id));
      const scaleOf = (label: string) => {
        for (const f of own) for (const e of f.effects) if (e.type === 'echelle' && e.label === label) return parseInt(e.values[level - 1] ?? '', 10) || 0;
        return 0;
      };
      for (const f of own) {
        for (const e of f.effects) {
          if (e.type !== 'ressource' || (e.minLevel ?? 1) > level) continue;
          const m = e.max;
          const mod = m.ability ? (m.minOne ? Math.max(1, mods[m.ability]) : mods[m.ability]) : 0;
          const max = Math.max(0, (m.fixed ?? 0) + (m.scale ? scaleOf(m.scale) : 0) + mod + (m.perLevel ?? 0) * level);
          if (!max) continue;
          const key = `${k.id}/${e.key}`;
          const shortAll = e.recharge === 'repos_court' || (e.shortFromLevel != null && level >= e.shortFromLevel);
          out.push({
            key,
            label: e.label,
            source: `${k.name} · ${f.name}`,
            max,
            used: Math.min(max, used.get(key) ?? 0),
            recharge: shortAll ? 'repos_court' : 'repos_long',
            shortRegain: shortAll ? null : e.shortRegain === 'demi_niveau' ? Math.floor(level / 2) : (e.shortRegain ?? null),
            unit: e.unit ?? '',
            ...(e.key === 'rage' && { rageDamage: scaleOf('Dégâts de Rage') }), // MdJ 2024 p. 52
          });
        }
      }
    }
    return out;
  }

  function addClassSpells(spells: CharacterSpell[], characterId: string) {
    const answers = db
      .prepare("SELECT source_id, choice_key, value FROM character_choices WHERE character_id = ? AND source_kind = 'classe'")
      .all(characterId) as Row[];
    const rows = db.prepare('SELECT class_id, subclass_id, level FROM character_classes WHERE character_id = ? ORDER BY sort_order').all(characterId) as Row[];
    const catalog = listClasses();
    for (const r of rows) {
      const k = catalog.find((x) => x.id === r.class_id);
      if (!k) continue;
      for (const f of k.features) {
        if (f.kind !== 'aptitude' || f.level > Number(r.level) || (f.subclassId && f.subclassId !== r.subclass_id)) continue;
        for (const e of f.effects) {
          // Sort fixe de l'aptitude (Verbe de la création du Barde, MdJ 2024 p. 61 : toujours préparés)
          if (e.type === 'sort') {
            if ((e.minLevel ?? 1) > Number(r.level)) continue;
            // Sorts de cercle selon l'environnement choisi (MdJ 2024 p. 88-89)
            if (e.onlyIf) {
              const cond = answers.find((x) => x.source_id === k.id && x.choice_key === e.onlyIf!.key);
              if (!cond || parse<unknown>(cond.value, null) !== e.onlyIf.value) continue;
            }
            grantSpell(spells, e.spell, { grantedBy: `${k.name} · ${f.name}`, alwaysPrepared: e.alwaysPrepared, freeCast: e.freeCast, ability: e.ability ?? k.spellAbility });
            continue;
          }
          if (e.type !== 'choix' || e.grants !== 'sort' || (e.minLevel ?? 1) > Number(r.level)) continue;
          if (e.onlyIf) {
            const cond = answers.find((x) => x.source_id === k.id && x.choice_key === e.onlyIf!.key);
            if (!cond || parse<unknown>(cond.value, null) !== e.onlyIf.value) continue;
          }
          const a = answers.find((x) => x.source_id === k.id && x.choice_key === e.key);
          for (const name of [a ? parse<unknown>(a.value, null) : null].flat()) {
            if (typeof name !== 'string') continue;
            grantSpell(spells, name, { grantedBy: `${k.name} · ${f.name}`, alwaysPrepared: true, freeCast: e.spellFreeCast === 'aucun' ? null : (e.spellFreeCast ?? 'repos_long'), ability: k.spellAbility });
          }
        }
      }
    }
  }

  /**
   * Sorts choisis dans un don (Initié à la magie, MdJ 2024 p. 201) : les sorts mineurs, et le sort du 1er niveau
   * « toujours considéré comme préparé », lançable une fois sans emplacement (récupéré au Repos long).
   * Caractéristique : la réponse au choix « spell_ability » du même don.
   */
  function addFeatSpells(spells: CharacterSpell[], characterId: string) {
    const rows = db
      .prepare('SELECT cf.id, f.name, f.effects FROM character_feats cf JOIN feats f ON f.id = cf.feat_id WHERE cf.character_id = ? ORDER BY cf.sort_order')
      .all(characterId) as Row[];
    const answers = db
      .prepare("SELECT source_id, choice_key, value FROM character_choices WHERE character_id = ? AND source_kind = 'don'")
      .all(characterId) as Row[];
    for (const f of rows) {
      const answer = (key: string) => {
        const a = answers.find((x) => x.source_id === f.id && x.choice_key === key);
        return a ? parse<unknown>(a.value, null) : null;
      };
      const ab = answer('spell_ability');
      const ability = typeof ab === 'string' && ABILITY_KEYS.includes(ab as Ability) ? (ab as Ability) : null;
      for (const e of parse<TraitEffect[]>(f.effects, [])) {
        if (e.type !== 'choix' || e.grants !== 'sort') continue;
        const leveled = (e.spellLevel ?? 0) > 0;
        for (const name of [answer(e.key)].flat()) {
          if (typeof name !== 'string') continue;
          grantSpell(spells, name, {
            grantedBy: `Don · ${String(f.name)}`,
            alwaysPrepared: leveled,
            freeCast: leveled ? 'repos_long' : null,
            ability,
          });
        }
      }
    }
  }

  /**
   * Ce que l'espèce, l'historique et les dons apportent aux chiffres de la fiche : bonus de caractéristique de
   * l'historique (MdJ 2024 p. 177), maîtrises de compétence et d'outils fixes ou choisies (historique p. 178-185,
   * traits d'espèce p. 186-197, dons ch. 5). `from` : d'où vient chaque maîtrise (affiché sur la fiche).
   */
  function originGrants(r: Row, level: number) {
    const abilityBonus: Partial<Record<Ability, number>> = {};
    const abilityBonus30: Partial<Record<Ability, number>> = {}; // Faveurs épiques : jusqu'à 30 (MdJ 2024 p. 210)
    const expertise: Partial<Record<SkillKey, string>> = {};
    const skills: Partial<Record<SkillKey, string>> = {};
    const tools: { name: string; from: string }[] = [];
    const weapons: { name: string; from: string }[] = [];
    const armor: { name: string; from: string }[] = [];
    const saves: Partial<Record<Ability, string>> = {};
    // Effets calculés (lot 5) : affichés sur la fiche à côté des valeurs saisies
    const extra = {
      unarmored: [] as { abilities: Ability[]; shield: boolean; from: string }[],
      speedBonuses: [] as { m: number; condition: string; from: string }[],
      speeds: [] as { kind: 'escalade' | 'nage' | 'vol'; condition: string; from: string }[],
      darkvision: [] as { m: number; add: boolean; from: string }[],
      resistances: [] as { damage: string; condition: string; from: string }[],
      immunities: [] as { state: string; condition: string; from: string }[],
      saveAdvantages: [] as { against: string; from: string }[],
      hpBonus: [] as { n: number; from: string }[],
      halfProficiencyFrom: null as string | null,
      saveBonus: null as { ability: Ability; min: number; condition: string; from: string } | null,
    };
    let ctx: { level: number; effects: TraitEffect[] } = { level, effects: [] }; // niveau de classe et colonnes, pour les classes
    const scaleM = (label: string) => {
      const e = ctx.effects.find((x): x is Extract<TraitEffect, { type: 'echelle' }> => x.type === 'echelle' && x.label === label);
      return Number(String(e?.values[ctx.level - 1] ?? '').replace(/[^\d,]/g, '').replace(',', '.')) || 0;
    };
    const answers = db.prepare('SELECT source_kind, source_id, choice_key, value FROM character_choices WHERE character_id = ?').all(String(r.id)) as Row[];
    const answer = (kind: string, id: string, key: string) => {
      const a = answers.find((x) => x.source_kind === kind && x.source_id === id && x.choice_key === key);
      return a ? [parse<unknown>(a.value, null)].flat().filter((v): v is string => typeof v === 'string') : [];
    };
    // Compétence écrite en toutes lettres (« Arcanes ») ou par sa clé ; sinon c'est un outil
    const skillKey = (v: string): SkillKey | null =>
      v in SKILLS ? (v as SkillKey) : ((Object.keys(SKILLS) as SkillKey[]).find((k) => SKILLS[k].label.toLowerCase() === v.trim().toLowerCase()) ?? null);
    const addSkill = (k: SkillKey, from: string) => (skills[k] ??= from);
    const addTool = (name: string, from: string) => {
      if (name.trim() && !tools.some((t) => t.name.toLowerCase() === name.trim().toLowerCase())) tools.push({ name: name.trim(), from });
    };
    const apply = (effects: TraitEffect[], kind: string, id: string, from: string) => {
      for (const e of effects) {
        if (e.type === 'si_choix') {
          if (answer(kind, id, e.key).includes(e.value)) apply(e.effects, kind, id, `${from} (${e.value})`);
        } else if (e.type === 'vision_noir') extra.darkvision.push({ m: e.m, add: !!e.add, from });
        else if (e.type === 'resistance') extra.resistances.push({ damage: e.damage, condition: e.condition ?? '', from });
        else if (e.type === 'immunite_etat') extra.immunities.push({ state: e.state, condition: e.condition ?? '', from });
        else if (e.type === 'avantage_sauvegarde') extra.saveAdvantages.push({ against: e.against, from });
        else if (e.type === 'ca_sans_armure') extra.unarmored.push({ abilities: e.abilities, shield: e.shield, from });
        else if (e.type === 'bonus_vitesse') {
          const m = e.m ?? (e.scale ? scaleM(e.scale) : 0);
          if (m) extra.speedBonuses.push({ m, condition: e.condition, from });
        } else if (e.type === 'vitesse_speciale') extra.speeds.push({ kind: e.kind, condition: e.condition ?? '', from });
        else if (e.type === 'vol') extra.speeds.push({ kind: 'vol', condition: '', from });
        else if (e.type === 'demi_maitrise') extra.halfProficiencyFrom ??= from;
        else if (e.type === 'bonus_sauvegardes') extra.saveBonus ??= { ability: e.ability, min: e.min, condition: e.condition, from };
        else if (e.type === 'pv_max_par_niveau') extra.hpBonus.push({ n: e.n * (e.classLevel ? ctx.level : level), from });
        else if (e.type === 'maitrise' && e.kind === 'competence' && e.key in SKILLS) addSkill(e.key as SkillKey, from);
        else if (e.type === 'maitrise' && e.kind === 'outil') addTool(e.key, from);
        else if (e.type === 'maitrise' && (e.kind === 'arme' || e.kind === 'armure')) (e.kind === 'arme' ? weapons : armor).push({ name: e.key, from });
        else if (e.type === 'maitrise' && e.kind === 'sauvegarde' && ABILITY_KEYS.includes(e.key as Ability)) saves[e.key as Ability] ??= from;
        else if (e.type === 'choix' && e.kind === 'bonus_caracteristiques') {
          const into = (e.cap ?? 20) > 20 ? abilityBonus30 : abilityBonus;
          for (const v of answer(kind, id, e.key)) {
            const [ab, n] = v.split(':');
            if (!ABILITY_KEYS.includes(ab as Ability)) continue;
            into[ab as Ability] = (into[ab as Ability] ?? 0) + Number(n);
            // Résilient (MdJ 2024 p. 208) : maîtrise du jet de sauvegarde de la caractéristique augmentée
            if (e.grants === 'sauvegarde') saves[ab as Ability] ??= from;
          }
        } else if (e.type === 'choix' && e.kind === 'caracteristique' && e.grants === 'sauvegarde') {
          // Maîtrise d'un jet de sauvegarde choisi (Mental d'acier du Traqueur des ténèbres, MdJ 2024 p. 163)
          for (const v of answer(kind, id, e.key)) if (ABILITY_KEYS.includes(v as Ability)) saves[v as Ability] ??= from;
        } else if (e.type === 'choix' && e.grants === 'expertise') {
          for (const v of answer(kind, id, e.key)) {
            const k = skillKey(v);
            if (k) expertise[k] ??= from;
          }
        } else if (e.type === 'choix' && e.grants === 'maitrise') {
          for (const v of answer(kind, id, e.key)) {
            const k = e.kind === 'outil' ? null : skillKey(v);
            if (k) addSkill(k, from);
            else if (e.kind !== 'competence') addTool(v, from);
          }
        }
      }
    };
    const race = r.race_id ? listRaces().find((x) => x.id === r.race_id) : undefined;
    for (const t of race?.traits ?? []) {
      if ((t.variantId && t.variantId !== r.race_variant_id) || t.minLevel > level) continue;
      apply(t.effects, 'race_trait', t.id, `${race!.name} · ${t.name}`);
    }
    const bg = r.background_id ? listBackgrounds().find((x) => x.id === r.background_id) : undefined;
    if (bg) apply(bg.effects, 'historique', bg.id, `Historique ${bg.name}`);
    const feats = db
      .prepare('SELECT cf.id, f.name, f.effects FROM character_feats cf JOIN feats f ON f.id = cf.feat_id WHERE cf.character_id = ?')
      .all(String(r.id)) as Row[];
    for (const f of feats) apply(parse<TraitEffect[]>(f.effects, []), 'don', String(f.id), `Don ${String(f.name)}`);
    // Classes : la première au complet (dont les jets de sauvegarde), les suivantes en multiclassage (MdJ 2024 ch. 3)
    for (const t of characterClassTraits(String(r.id))) {
      const from = t.first ? `Classe ${t.cls.name}` : `Classe ${t.cls.name} (multiclassage)`;
      // Choix d'aptitude au-delà du niveau de classe : sans effet (réponse gardée si le niveau remonte)
      const open = t.effects.filter((e) => e.type !== 'choix' || (e.minLevel ?? 1) <= t.level);
      ctx = { level: t.level, effects: t.effects };
      apply(open, 'classe', t.cls.id, from);
      // Options choisies (Ordre divin Protecteur, MdJ 2024 p. 70) : leurs effets s'ajoutent
      for (const e of open) {
        if (e.type !== 'choix' || e.kind !== 'option') continue;
        for (const name of answer('classe', t.cls.id, e.key)) {
          const o = t.cls.features.find((f) => f.kind === 'option' && f.group === e.optionGroup && f.name === name);
          if (o) apply(o.effects, 'classe', t.cls.id, `${from} · ${o.name}`);
        }
      }
      if (t.first) for (const a of t.cls.saveProfs) saves[a] ??= from;
    }
    return { abilityBonus, abilityBonus30, skills, expertise, tools, weapons, armor, saves, extra };
  }

  function listCharacters(): CharacterSummary[] {
    return (db.prepare('SELECT id FROM characters ORDER BY name COLLATE NOCASE').all() as Row[]).map((r) => {
      const c = getCharacter(String(r.id))!;
      const cls = c.classes.map((k) => `${k.name}${k.subclass ? ` (${k.subclass})` : ''} ${k.level}`).join(' / ');
      return {
        id: c.id,
        name: c.name,
        summary: [cls, c.raceName].filter(Boolean).join(' · '),
        portraitUrl: c.portraitUrl,
        accessCode: c.accessCode,
      };
    });
  }

  const newAccessCode = () => crypto.randomBytes(9).toString('base64url');

  function getCharacterByCode(code: string): Character | null {
    const r = db.prepare('SELECT id FROM characters WHERE access_code = ?').get(code) as Row | undefined;
    return r ? getCharacter(String(r.id)) : null;
  }

  /**
   * PV max calculés (case « PV calculés ») : la valeur enregistrée suit le calcul (les pions la lisent), et les PV
   * actuels ne dépassent pas le nouveau maximum.
   */
  function syncHpMax(id: string) {
    const ch = getCharacter(id);
    const row = db.prepare('SELECT hp_max, hp_current FROM characters WHERE id = ?').get(id) as Row | undefined;
    if (!ch || !row || !ch.hpAuto || !ch.derived.hp || Number(row.hp_max) === ch.derived.hp.max) return;
    const max = ch.derived.hp.max;
    const cur = row.hp_current == null ? null : Math.min(max, Number(row.hp_current));
    db.prepare('UPDATE characters SET hp_max = ?, hp_current = ? WHERE id = ?').run(max, cur, id);
  }

  /** Nouvelle fiche vierge. */
  function createBlankCharacter(name: string): string {
    const id = newId();
    // Nouvelle fiche : CA et Vitesse calculées d'après l'armure équipée et l'espèce
    db.prepare('INSERT INTO characters (id, name, access_code, ac_auto, speed_auto, hp_auto) VALUES (?, ?, ?, 1, 1, 1)').run(
      id, name.trim() || 'Nouveau personnage', newAccessCode(),
    );
    return id;
  }

  /** Objet équipé ou non (ligne de l'équipement du personnage). */
  function setItemEquipped(characterId: string, rowId: string, equipped: boolean): boolean {
    const r = db.prepare('UPDATE character_items SET equipped = ? WHERE id = ? AND character_id = ?').run(equipped ? 1 : 0, rowId, characterId);
    if (r.changes) db.prepare(`UPDATE characters SET updated_at = datetime('now') WHERE id = ?`).run(characterId);
    return r.changes > 0;
  }

  function deleteCharacter(id: string) {
    db.prepare('DELETE FROM characters WHERE id = ?').run(id);
  }

  /** Nouveau code d'accès : l'ancien lien / QR code ne fonctionne plus. */
  function regenerateAccessCode(id: string): string {
    const code = newAccessCode();
    db.prepare(`UPDATE characters SET access_code = ?, updated_at = datetime('now') WHERE id = ?`).run(code, id);
    return code;
  }

  /** PV du personnage (modifiés depuis un de ses pions sur la carte). */
  function setCharacterHp(id: string, hp: { hpCurrent: number | null; hpMax: number; hpTemp: number }) {
    db.prepare(
      `UPDATE characters SET hp_current = ?, hp_max = ?, hp_temp = ?, updated_at = datetime('now') WHERE id = ?`,
    ).run(hp.hpCurrent, Math.max(1, hp.hpMax), Math.max(0, hp.hpTemp), id);
    syncHpMax(id); // PV calculés : le maximum ne se change pas depuis un pion
  }

  /**
   * Téléphone : dépense (amount > 0) ou rend (amount < 0) des utilisations d'une ressource de SA fiche.
   * La clé doit être une ressource calculée de la fiche ; le total reste entre 0 et le maximum. Renvoie false sinon.
   */
  function useCharacterResource(id: string, key: string, amount: number): boolean {
    const r = getCharacter(id)?.resources.find((x) => x.key === key);
    const n = Math.round(Number(amount));
    if (!r || !Number.isFinite(n) || n === 0) return false;
    const used = Math.max(0, Math.min(r.max, r.used + n));
    if (used === r.used) return false;
    if (used === 0) db.prepare('DELETE FROM character_resources WHERE character_id = ? AND key = ?').run(id, key);
    else db.prepare('INSERT OR REPLACE INTO character_resources (character_id, key, used) VALUES (?, ?, ?)').run(id, key, used);
    db.prepare(`UPDATE characters SET updated_at = datetime('now') WHERE id = ?`).run(id);
    return true;
  }

  /**
   * Enregistre la fiche modifiée par le MJ. Les listes (classes, sorts, objets…) sont réécrites ;
   * les catalogues (classes, races, objets, capacités…) sont retrouvés par leur nom, ou créés.
   */
  /** Dé d'Inspiration bardique reçu (MdJ 2024 p. 59) ; null = aucun. Un seul à la fois : le nouveau remplace l'ancien. */
  function setBardicDie(id: string, die: { die: string; from: string } | null) {
    db.prepare(`UPDATE characters SET bardic_die = ?, updated_at = datetime('now') WHERE id = ?`).run(die ? JSON.stringify(die) : null, id);
  }

  /** Sorcellerie innée active ou non (MdJ 2024 p. 92). */
  function setInnateSorcery(id: string, on: boolean) {
    db.prepare(`UPDATE characters SET innate_sorcery = ?, updated_at = datetime('now') WHERE id = ?`).run(on ? 1 : 0, id);
  }
  /** Emplacements de sort : dépenser (+1) ou rendre (−1) un emplacement, ou en créer un (Sorcellerie, p. 93). */
  /** Téléphone : dépenser (> 0) ou rendre (< 0) des charges d'un objet de l'inventaire, entre 0 et le maximum. */
  function useItemCharge(characterId: string, rowId: string, amount: number): boolean {
    const n = Math.round(Number(amount));
    if (!Number.isFinite(n) || n === 0) return false;
    const r = db.prepare(
      'UPDATE character_items SET charges_used = MAX(0, MIN(charges_max, charges_used + ?)) WHERE id = ? AND character_id = ? AND charges_max IS NOT NULL AND identified = 1 AND charges_used != MAX(0, MIN(charges_max, charges_used + ?))',
    ).run(n, rowId, characterId, n);
    return r.changes > 0;
  }

  function useSpellSlot(id: string, level: number, kind: 'normal' | 'pacte', delta: number): boolean {
    const r = db.prepare('UPDATE character_spell_slots SET used = used + ? WHERE character_id = ? AND level = ? AND kind = ? AND used + ? BETWEEN 0 AND max + created').run(delta, id, level, kind, delta);
    return r.changes > 0;
  }
  function createSpellSlot(id: string, level: number) {
    db.prepare("INSERT INTO character_spell_slots (character_id, level, kind, max, used, created) VALUES (?, ?, 'normal', 0, 0, 1) ON CONFLICT(character_id, level, kind) DO UPDATE SET created = created + 1").run(id, level);
  }

  /** Forme sauvage en cours (null : forme normale) et formes connues (MdJ 2024 p. 80-81). */
  function setWildShape(id: string, shape: { form: string } | null) {
    db.prepare(`UPDATE characters SET wild_shape = ?, updated_at = datetime('now') WHERE id = ?`).run(shape ? JSON.stringify({ form: shape.form }) : null, id);
  }
  function setWildForms(id: string, forms: string[]) {
    const names = [...new Set(forms.map((f) => beastByName(f)?.name).filter((x): x is string => !!x))];
    db.prepare(`UPDATE characters SET wild_forms = ?, updated_at = datetime('now') WHERE id = ?`).run(JSON.stringify(names), id);
  }

  /** Les Bêtes de l'annexe B (MdJ 2024 p. 346-359) dans le bestiaire, sauf celles qui y ont déjà une créature du même nom. */
  function seedBeasts() {
    tx(() => {
      for (const { page: _page, ...b } of BEASTS) {
        if (db.prepare('SELECT 1 FROM creatures WHERE name = ? COLLATE NOCASE').get(b.name)) continue;
        saveCreature(b);
      }
    });
  }

  /** Rage du Barbare en cours ou terminée (MdJ 2024 p. 51). */
  function setCharacterRage(id: string, on: boolean) {
    db.prepare(`UPDATE characters SET rage_active = ?, updated_at = datetime('now') WHERE id = ?`).run(on ? 1 : 0, id);
  }

  function updateCharacter(id: string, c: Character): Character | null {
    const prev = getCharacter(id);
    if (!prev) return null;
    // Sous Forme sauvage, la fiche montre la CA et la Vitesse de la Bête : on garde celles saisies du personnage
    const stored = db.prepare('SELECT ac, speed_m FROM characters WHERE id = ?').get(id) as Row;
    const int = (v: unknown, min = 0, def = 0) =>
      v !== '' && v != null && Number.isFinite(Number(v)) ? Math.max(min, Math.round(Number(v))) : def;
    const str = (v: unknown) => (typeof v === 'string' ? v : '');
    const named = <T extends { name: string }>(list: unknown): T[] =>
      Array.isArray(list) ? (list as T[]).filter((x) => x && str(x.name).trim()) : [];
    tx(() => {
      const raceId = str(c.raceName).trim() ? findOrCreate('races', str(c.raceName)) : null;
      const backgroundId = str(c.backgroundName).trim() ? findOrCreate('backgrounds', str(c.backgroundName)) : null;
      const a = c.abilities ?? ({} as Character['abilities']);
      const coins = c.coins ?? ({} as Character['coins']);
      const saveProfs = (Array.isArray(c.saveProfs) ? c.saveProfs : []).filter((k) => ABILITY_KEYS.includes(k));
      const skillProfs = Object.fromEntries(
        Object.entries(c.skillProfs ?? {}).filter(([k, v]) => k in SKILLS && (v === 1 || v === 2)),
      );
      const bonuses = Object.fromEntries(
        Object.entries(c.bonuses ?? {}).filter(([, v]) => typeof v === 'number' && Number.isFinite(v)),
      );
      db.prepare(
        `UPDATE characters SET name = ?, player_name = ?, race_id = ?, background_id = ?, alignment = ?, xp = ?,
           str = ?, dex = ?, con = ?, int = ?, wis = ?, cha = ?, save_profs = ?, skill_profs = ?, bonuses = ?,
           ac = ?, speed_m = ?, hp_max = ?, hp_current = ?, hp_temp = ?, hit_dice_used = ?, death_successes = ?,
           death_failures = ?, inspiration = ?, prof_weapons = ?, prof_armor = ?, prof_tools = ?, languages = ?,
           cp = ?, sp = ?, ep = ?, gp = ?, pp = ?, personality = ?, ideals = ?, bonds = ?, flaws = ?,
           age = ?, height = ?, weight = ?, eyes = ?, skin = ?, hair = ?, appearance = ?, backstory = ?, allies = ?,
           extra_features = ?, treasure = ?, notes = ?, token_asset_id = ?, updated_at = datetime('now')
         WHERE id = ?`,
      ).run(
        str(c.name).trim() || 'Sans nom', str(c.playerName), raceId, backgroundId, str(c.alignment), int(c.xp),
        int(a.str, 1, 10), int(a.dex, 1, 10), int(a.con, 1, 10), int(a.int, 1, 10), int(a.wis, 1, 10), int(a.cha, 1, 10),
        json(saveProfs), json(skillProfs), json(bonuses),
        prev.wildShape ? Number(stored.ac) : int(c.ac, 0, 10), prev.wildShape ? Number(stored.speed_m) : Math.max(0, Number(c.speedM) || 0), int(c.hpMax, 1, 1),
        c.hpCurrent == null ? null : int(c.hpCurrent), int(c.hpTemp),
        int(c.hitDiceUsed), Math.min(3, int(c.deathSuccesses)), Math.min(3, int(c.deathFailures)), c.inspiration ? 1 : 0,
        str(c.profWeapons), str(c.profArmor), str(c.profTools), str(c.languages),
        int(coins.cp), int(coins.sp), int(coins.ep), int(coins.gp), int(coins.pp),
        str(c.personality), str(c.ideals), str(c.bonds), str(c.flaws),
        str(c.age), str(c.height), str(c.weight), str(c.eyes), str(c.skin), str(c.hair), str(c.appearance),
        str(c.backstory), str(c.allies), str(c.extraFeatures), str(c.treasure), str(c.notes),
        c.portraitUrl ? assetIdForUrl(c.portraitUrl, 'token') : null, id,
      );

      db.prepare('DELETE FROM character_classes WHERE character_id = ?').run(id);
      // La classe et la sous-classe sont CHOISIES dans le catalogue : rien n'est créé ni modifié ici
      // (dé de vie et incantation appartiennent à la classe). Ligne sans classe connue : ignorée.
      (Array.isArray(c.classes) ? c.classes : []).forEach((k, i) => {
        const classId =
          typeof k.classId === 'string' && db.prepare('SELECT 1 FROM classes WHERE id = ?').get(k.classId) ? k.classId : null;
        if (!classId) return;
        const subclassId =
          typeof k.subclassId === 'string' && db.prepare('SELECT 1 FROM subclasses WHERE id = ? AND class_id = ?').get(k.subclassId, classId)
            ? k.subclassId
            : null;
        db.prepare(
          'INSERT OR IGNORE INTO character_classes (character_id, class_id, subclass_id, level, sort_order) VALUES (?, ?, ?, ?, ?)',
        ).run(id, classId, subclassId, Math.min(20, int(k.level, 1, 1)), i);
      });
      // Classes d'abord : les dons choisis par leurs aptitudes rejoignent ceux de l'espèce et de l'historique
      saveRaceChoices(id, raceId, backgroundId, c, saveClassChoices(id, c));

      db.prepare('DELETE FROM character_spells WHERE character_id = ?').run(id);
      // Les sorts d'espèce sont recalculés à chaque lecture (addRaceSpells) : seuls ceux ajoutés à la main sont enregistrés.
      named<CharacterSpell>(c.spells).filter((sp) => !sp.grantedBy || sp.manual !== false).forEach((sp, i) =>
        db.prepare(
          'INSERT OR IGNORE INTO character_spells (character_id, spell_id, prepared, sort_order) VALUES (?, ?, ?, ?)',
        ).run(
          id,
          sp.spellId && db.prepare('SELECT 1 FROM spells WHERE id = ?').get(sp.spellId)
            ? sp.spellId
            : findOrCreateSpell(str(sp.name), '', Math.min(9, int(sp.level))),
          sp.prepared ? 1 : 0,
          i,
        ),
      );

      db.prepare('DELETE FROM character_spell_slots WHERE character_id = ?').run(id);
      for (const sl of Array.isArray(c.spellSlots) ? c.spellSlots : []) {
        const level = int(sl.level);
        const max = int(sl.max);
        const created = int(sl.created);
        if (level < 1 || level > 9 || max + created < 1) continue;
        db.prepare(
          'INSERT OR REPLACE INTO character_spell_slots (character_id, level, kind, max, used, created) VALUES (?, ?, ?, ?, ?, ?)',
        ).run(id, level, sl.kind === 'pacte' ? 'pacte' : 'normal', max, Math.min(max + created, int(sl.used)), created);
      }

      if (typeof c.rageActive === 'boolean') setCharacterRage(id, c.rageActive);
      if (Array.isArray(c.wildForms)) setWildForms(id, c.wildForms.map(String));
      if (typeof c.innateSorcery === 'boolean') setInnateSorcery(id, c.innateSorcery);
      if (c.wildShape !== undefined) setWildShape(id, c.wildShape && beastByName(String(c.wildShape.form)) ? { form: beastByName(String(c.wildShape.form))!.name } : null);
      if (typeof c.hpAuto === 'boolean') db.prepare('UPDATE characters SET hp_auto = ? WHERE id = ?').run(c.hpAuto ? 1 : 0, id);
      if (c.hpRolls && typeof c.hpRolls === 'object') {
        const rolls = Object.fromEntries(Object.entries(c.hpRolls).filter(([k, v]) => /^.+:\d+$/.test(k) && Number.isInteger(v) && v >= 1 && v <= 20));
        db.prepare('UPDATE characters SET hp_rolls = ? WHERE id = ?').run(json(rolls), id);
      }
      if (typeof c.acAuto === 'boolean' && typeof c.speedAuto === 'boolean') {
        db.prepare('UPDATE characters SET ac_auto = ?, speed_auto = ? WHERE id = ?').run(c.acAuto ? 1 : 0, c.speedAuto ? 1 : 0, id);
      }
      if (c.bardicDie !== undefined) setBardicDie(id, c.bardicDie && typeof c.bardicDie.die === 'string' ? { die: c.bardicDie.die, from: String(c.bardicDie.from ?? '') } : null);
      // Ressources : seules les utilisations dépensées (le maximum se recalcule)
      if (Array.isArray(c.resources)) {
        db.prepare('DELETE FROM character_resources WHERE character_id = ?').run(id);
        for (const rs of c.resources) {
          if (rs && typeof rs.key === 'string' && int(rs.used) > 0)
            db.prepare('INSERT OR REPLACE INTO character_resources (character_id, key, used) VALUES (?, ?, ?)').run(id, rs.key, int(rs.used));
        }
      }

      db.prepare('DELETE FROM character_items WHERE character_id = ?').run(id);
      named<CharacterItem>(c.items).forEach((it, i) =>
        db.prepare(
          `INSERT INTO character_items (id, character_id, item_id, quantity, equipped, notes, sort_order,
             identified, unidentified_text, attuned, charges_max, charges_used, charges_recharge) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          newId(), id, findOrCreate('items', str(it.name)), int(it.quantity, 0, 1), it.equipped ? 1 : 0, str(it.notes), i,
          it.identified === false ? 0 : 1, str(it.unidentifiedText), it.attuned ? 1 : 0,
          it.charges ? int(it.charges.max, 0, 0) : null,
          it.charges ? Math.max(0, Math.min(int(it.charges.max, 0, 0), int(it.charges.used, 0, 0))) : 0,
          it.charges && ['aube', 'repos_long', 'repos_court', 'jamais'].includes(it.charges.recharge) ? it.charges.recharge : 'aube',
        ),
      );

      db.prepare('DELETE FROM character_attacks WHERE character_id = ?').run(id);
      named<CharacterAttack>(c.attacks).forEach((at, i) => {
        const itemOk = at.itemId && db.prepare('SELECT 1 FROM items WHERE id = ?').get(at.itemId) ? at.itemId : null;
        db.prepare(
          'INSERT INTO character_attacks (id, character_id, name, attack_bonus, damage, notes, item_id, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        ).run(newId(), id, str(at.name), str(at.attackBonus), str(at.damage), str(at.notes), itemOk, i);
      });

      db.prepare('DELETE FROM character_features WHERE character_id = ?').run(id);
      named<CharacterFeature>(c.features).forEach((f, i) => {
        const types: FeatureSource[] = ['classe', 'race', 'historique', 'don', 'autre'];
        const type: FeatureSource = types.includes(f.sourceType) ? f.sourceType : 'autre';
        const table = type === 'classe' ? 'classes' : type === 'race' ? 'races' : type === 'historique' ? 'backgrounds' : null;
        const src =
          table && str(f.sourceName).trim()
            ? (db.prepare(`SELECT id FROM ${table} WHERE name = ? COLLATE NOCASE`).get(str(f.sourceName).trim()) as Row | undefined)
            : undefined;
        const sourceId = src ? String(src.id) : null;
        const featureId = findOrCreate('features', str(f.name), { source_type: type, source_id: sourceId });
        // Catalogue partagé : description et origine modifiées ici valent pour tous les personnages.
        db.prepare(
          `UPDATE features SET description = ?, source_type = ?, source_id = ?, updated_at = datetime('now') WHERE id = ?`,
        ).run(str(f.description), type, sourceId, featureId);
        db.prepare('INSERT OR IGNORE INTO character_features (character_id, feature_id, sort_order) VALUES (?, ?, ?)').run(
          id, featureId, i,
        );
      });
    });
    syncHpMax(id);
    return getCharacter(id);
  }

  /** Image (portrait) d'un personnage. */
  function setCharacterPortrait(characterId: string, imageUrl: string) {
    db.prepare(`UPDATE characters SET token_asset_id = ?, updated_at = datetime('now') WHERE id = ?`).run(
      assetIdForUrl(imageUrl, 'token'), characterId,
    );
  }

  /** Relie un pion de « Mes pions » à un personnage joueur. */
  function linkTemplateToCharacter(templateId: string, characterId: string | null) {
    db.prepare(`UPDATE token_templates SET character_id = ?, updated_at = datetime('now') WHERE id = ?`).run(characterId, templateId);
  }

  // ------------------------------------------------------------ premier lancement
  /** Reprend les données d'avant la base (scene.json + images). */
  function firstRunImport() {
    const legacy = path.join(dataDir, 'scene.json');
    if (fs.existsSync(legacy) && listScenes().length === 0) {
      const old = parse<Partial<Scene>>(fs.readFileSync(legacy, 'utf8'), {});
      const scene: Scene = {
        ...DEFAULT_SCENE,
        ...old,
        id: newId(),
        name: 'Scène 1',
        grid: { ...DEFAULT_SCENE.grid, ...old.grid },
        view: { ...DEFAULT_SCENE.view, ...old.view },
        tokens: old.tokens ?? [],
        fog: DEFAULT_SCENE.fog,
      };
      saveScene(scene);
      setSetting('active_scene_id', scene.id);
      fs.renameSync(legacy, legacy + '.bak');
    }

    // Images restantes (non utilisées par la scène) : on les range en « illustration ».
    tx(() => {
      for (const file of fs.readdirSync(uploadsDir)) {
        if (/\.(png|jpe?g|webp|gif)$/i.test(file)) registerExistingFile(file, 'handout');
      }
    });
  }

  // ------------------------------------------------------------ sauvegardes
  /** Copie de la base dans backups/ (on garde les `keep` plus récentes). */
  function backup(keep = 10) {
    const dir = path.join(dataDir, 'backups');
    fs.mkdirSync(dir, { recursive: true });
    const d = new Date();
    const p2 = (n: number) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}`;
    const target = path.join(dir, `campagne-${stamp}.db`);
    if (!fs.existsSync(target)) db.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
    const old = fs
      .readdirSync(dir)
      .filter((f) => /^campagne-.*\.db$/.test(f))
      .sort()
      .reverse()
      .slice(keep);
    for (const f of old) fs.rmSync(path.join(dir, f));
  }

  firstRunImport();
  linkExistingTokens();
  seedFeats();
  seedClasses();
  seedRaces();
  seedBackgrounds();
  seedSpells();
  fillSpellScaling();
  seedArmors();
  seedWeapons();
  seedItems();
  renameItems2014();
  seedBeasts();

  return {
    file: dbFile,
    dataDir,
    uploadsDir,
    /** Version de base que cette appli sait lire (nombre de migrations). */
    schemaVersion: MIGRATIONS.length,
    /** Exporte toute la campagne (base + images + sons) dans un fichier .jdr. */
    exportCampaign: (outFile: string) => exportCampaign(db, uploadsDir, outFile),
    applyStartingGear,
    refreshWeaponAttacks,
    listItems,
    getItem,
    /** Personnages qui ont cet objet dans leur inventaire (à prévenir quand il change). */
    itemCharacterIds: (id: string) =>
      (db.prepare('SELECT DISTINCT character_id FROM character_items WHERE item_id = ?').all(id) as Row[]).map((r) => String(r.character_id)),
    saveItem,
    deleteItem,
    importItems,
    registerAsset,
    listAssets,
    listDecalImages,
    addDecalImage,
    deleteDecalImage,
    getActiveScene,
    loadScene,
    setActiveScene,
    createScene,
    deleteScene,
    listTemplates,
    getTemplate,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    saveScene,
    listScenes,
    listCreatures,
    getCreature,
    saveCreature,
    deleteCreature,
    creatureUsage,
    listCreaturesWithUsage,
    creatureNameTaken,
    importCreatures,
    templateForCreature,
    setDeathFailures,
    seedCreatures,
    listCharacters,
    getCharacter,
    getCharacterByCode,
    createBlankCharacter,
    updateCharacter,
    deleteCharacter,
    regenerateAccessCode,
    setCharacterHp,
    useCharacterResource,
    setCharacterRage,
    setBardicDie,
    setWildShape,
    setInnateSorcery,
    useSpellSlot,
    useItemCharge,
    createSpellSlot,
    setWildForms,
    setCharacterPortrait,
    linkTemplateToCharacter,
    setItemEquipped,
    getSpell,
    listSpells,
    createSpell,
    upsertSpell,
    spellUsage,
    deleteSpell,
    listClasses,
    listRaces,
    listBackgrounds,
    listFeats,
    saveSpellByName,
    setSpellMechanics,
    getGmSettings,
    setGmSettings,
    setSpellFx,
    registerSound,
    listSounds,
    backup,
    close: () => db.close(),
  };
}
