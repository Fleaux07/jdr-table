import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  SPELL_FX,
  AREA_SHAPES,
  type AreaShape,
  abilityMod,
  proficiencyForLevel,
  SKILLS,
  DEFAULT_GM_SETTINGS,
  DEFAULT_SCENE,
  DEFAULT_SCENE_NAME,
  type Ability,
  type Asset,
  type AssetKind,
  type DecalImage,
  type Character,
  type Combat,
  type CharacterAttack,
  type CharacterClass,
  type CharacterData,
  type CharacterFeature,
  type CharacterItem,
  type CharacterSpell,
  type CharacterSpellSlot,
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
} from '../src/shared/types.js';
import { imageSize } from './imageSize.js';
import { PLAYER_CHARACTERS, SPELLS, SRD_CREATURES, SRD_NPCS } from './seed.js';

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
             ch.id AS character_id, ch.hp_max AS ch_hp_max, ch.hp_current AS ch_hp_current, ch.hp_temp AS ch_hp_temp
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
      db.prepare(`SELECT id, name, name_en, level, school, description != '' AS filled FROM spells ORDER BY level, name COLLATE NOCASE`).all() as Row[]
    ).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      nameEn: String(r.name_en),
      level: Number(r.level),
      school: String(r.school),
      hasDetails: Number(r.filled) === 1,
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
           fx = ?, fx_color = ?, sound_id = ?, sound_impact_id = ?, updated_at = datetime('now')
         WHERE id = ?`,
      ).run(
        name, str(sp.nameEn, 120), level, str(sp.school, 60), str(sp.castingTime, 200), str(sp.range, 200),
        str(sp.components, 500), str(sp.duration, 200), sp.concentration ? 1 : 0, sp.ritual ? 1 : 0,
        str(sp.description), str(sp.higherLevels), str(sp.classes, 300), str(sp.source, 200),
        resolutions.includes(sp.resolution) ? sp.resolution : '', abilities.includes(sp.saveAbility) ? sp.saveAbility : '',
        sp.saveSuccess === 'aucun' ? 'aucun' : 'moitie', areaOk(sp.areaRadiusM), shapeOk(sp.areaShape), str(sp.damage, 60), rangeM, rays && Object.keys(rays).length ? json(rays) : '',
        sp.rollEffect === 'soins' ? 'soins' : 'degats', sp.addAbilityMod ? 1 : 0,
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
         add_ability_mod = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      m.resolution, m.saveAbility, m.saveSuccess === 'aucun' ? 'aucun' : 'moitie', areaOk(m.areaRadiusM), shapeOk(m.areaShape), m.damage, m.rangeM, m.rays ? json(m.rays) : '',
      m.rollEffect === 'soins' ? 'soins' : 'degats', m.addAbilityMod ? 1 : 0, id,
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

  /** Une seule fois par PNJ : ajoute les fiches de SRD_NPCS (ex. l'Acolyte). */
  function seedNpcs() {
    for (const { key, creature } of SRD_NPCS) {
      if (getSetting(key, false)) continue;
      tx(() => {
        saveCreature(creature);
        setSetting(key, true);
      });
    }
  }

  /**
   * Relie à leur fiche les pions de « Mes pions » qui portent le même nom qu'une créature
   * (ex. ton pion « Acolyte » ↔ la fiche Acolyte). Leurs exemplaires posés reçoivent la fiche et
   * leurs PV maximum. Ne touche jamais à un pion déjà relié.
   */
  function linkProfilesByName() {
    tx(() => {
      const pairs = db
        .prepare(
          `SELECT tt.id AS tpl_id, c.id AS creature_id, c.hp_max FROM token_templates tt
           JOIN creatures c ON c.name = tt.name COLLATE NOCASE
           WHERE tt.creature_id IS NULL`,
        )
        .all() as Row[];
      for (const p of pairs) {
        db.prepare('UPDATE token_templates SET creature_id = ? WHERE id = ?').run(String(p.creature_id), String(p.tpl_id));
        db.prepare(
          `UPDATE tokens SET creature_id = ?, hp_current = COALESCE(hp_current, ?)
           WHERE template_id = ? AND creature_id IS NULL`,
        ).run(String(p.creature_id), Number(p.hp_max), String(p.tpl_id));
      }
    });
  }

  function deleteCreature(id: string) {
    db.prepare('DELETE FROM creatures WHERE id = ?').run(id);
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
          `SELECT cc.*, c.name, c.hit_die, c.spell_ability FROM character_classes cc
           JOIN classes c ON c.id = cc.class_id WHERE cc.character_id = ? ORDER BY cc.sort_order`,
        )
        .all(id) as Row[]
    ).map(
      (c): CharacterClass => ({
        classId: String(c.class_id),
        name: String(c.name),
        subclass: String(c.subclass),
        level: Number(c.level),
        hitDie: String(c.hit_die),
        spellAbility: (c.spell_ability as Ability | null) ?? null,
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
        castable: s.resolution === 'attaque_distance' || s.resolution === 'attaque_cac' || s.resolution === 'automatique' || (s.resolution === 'sauvegarde' && !!s.save_ability),
      }),
    );
    const spellSlots = (
      db.prepare('SELECT * FROM character_spell_slots WHERE character_id = ? ORDER BY level, kind').all(id) as Row[]
    ).map((s): CharacterSpellSlot => ({ level: Number(s.level), kind: s.kind as 'normal' | 'pacte', max: Number(s.max), used: Number(s.used) }));
    const items = (
      db
        .prepare(
          `SELECT ci.*, i.name, i.weight_kg FROM character_items ci JOIN items i ON i.id = ci.item_id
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
    const mods = Object.fromEntries(ABILITY_KEYS.map((k) => [k, abilityMod(abilities[k])])) as Record<Ability, number>;
    const saves = Object.fromEntries(
      ABILITY_KEYS.map((k) => [k, mods[k] + (saveProfs.includes(k) ? pb : 0) + (bonuses[`save:${k}`] ?? 0)]),
    ) as Record<Ability, number>;
    const skills = Object.fromEntries(
      (Object.keys(SKILLS) as SkillKey[]).map((k) => [
        k,
        mods[SKILLS[k].ability] + pb * (skillProfs[k] ?? 0) + (bonuses[`skill:${k}`] ?? 0),
      ]),
    ) as Record<SkillKey, number>;
    const spellAbility = classes.find((c) => c.spellAbility)?.spellAbility ?? null;
    // Dés de vie : « 1d8 », ou « 3d10 + 2d8 » en multiclasse
    const dice = new Map<string, number>();
    for (const c of classes) if (c.hitDie) dice.set(c.hitDie, (dice.get(c.hitDie) ?? 0) + c.level);
    const hitDice = [...dice].map(([die, n]) => `${n}${die}`).join(' + ');

    return {
      id: String(r.id),
      name: String(r.name),
      playerName: String(r.player_name),
      raceId: (r.race_id as string | null) ?? null,
      raceName: String(r.race_name ?? ''),
      backgroundId: (r.background_id as string | null) ?? null,
      backgroundName: String(r.background_name ?? ''),
      alignment: String(r.alignment),
      xp: Number(r.xp),
      abilities,
      saveProfs,
      skillProfs,
      bonuses,
      ac: Number(r.ac),
      speedM: Number(r.speed_m),
      hpMax: Number(r.hp_max),
      hpCurrent: r.hp_current == null ? null : Number(r.hp_current),
      hpTemp: Number(r.hp_temp),
      hitDiceUsed: Number(r.hit_dice_used),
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
      items,
      attacks,
      features,
      derived: {
        level,
        proficiencyBonus: pb,
        mods,
        saves,
        skills,
        passivePerception: 10 + skills.perception,
        initiative: mods.dex + (bonuses.initiative ?? 0),
        hitDice,
        spellAbility,
        spellSaveDc: spellAbility ? 8 + pb + mods[spellAbility] : null,
        spellAttack: spellAbility ? pb + mods[spellAbility] : null,
      },
    };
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

  /** Nouvelle fiche vierge. */
  function createBlankCharacter(name: string): string {
    const id = newId();
    db.prepare('INSERT INTO characters (id, name, access_code) VALUES (?, ?, ?)').run(
      id, name.trim() || 'Nouveau personnage', newAccessCode(),
    );
    return id;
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
  }

  /**
   * Enregistre la fiche modifiée par le MJ. Les listes (classes, sorts, objets…) sont réécrites ;
   * les catalogues (classes, races, objets, capacités…) sont retrouvés par leur nom, ou créés.
   */
  function updateCharacter(id: string, c: Character): Character | null {
    if (!getCharacter(id)) return null;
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
        int(c.ac, 0, 10), Math.max(0, Number(c.speedM) || 0), int(c.hpMax, 1, 1),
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
      named<CharacterClass>(c.classes).forEach((k, i) => {
        const ability = ABILITY_KEYS.includes(k.spellAbility as Ability) ? k.spellAbility : null;
        const classId = findOrCreate('classes', str(k.name));
        db.prepare(`UPDATE classes SET hit_die = ?, spell_ability = ?, updated_at = datetime('now') WHERE id = ?`).run(
          str(k.hitDie), ability, classId,
        );
        db.prepare(
          'INSERT OR IGNORE INTO character_classes (character_id, class_id, subclass, level, sort_order) VALUES (?, ?, ?, ?, ?)',
        ).run(id, classId, str(k.subclass), Math.min(20, int(k.level, 1, 1)), i);
      });

      db.prepare('DELETE FROM character_spells WHERE character_id = ?').run(id);
      named<CharacterSpell>(c.spells).forEach((sp, i) =>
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
        if (level < 1 || level > 9 || max < 1) continue;
        db.prepare(
          'INSERT OR REPLACE INTO character_spell_slots (character_id, level, kind, max, used) VALUES (?, ?, ?, ?, ?)',
        ).run(id, level, sl.kind === 'pacte' ? 'pacte' : 'normal', max, Math.min(max, int(sl.used)));
      }

      db.prepare('DELETE FROM character_items WHERE character_id = ?').run(id);
      named<CharacterItem>(c.items).forEach((it, i) =>
        db.prepare(
          'INSERT INTO character_items (id, character_id, item_id, quantity, equipped, notes, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
        ).run(newId(), id, findOrCreate('items', str(it.name)), int(it.quantity, 0, 1), it.equipped ? 1 : 0, str(it.notes), i),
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
    return getCharacter(id);
  }

  /** Crée un personnage et tout ce qui va avec (à appeler dans une transaction). Catalogues : retrouvés par nom, sinon créés. */
  function createCharacter(c: CharacterData): string {
    const id = newId();
    const raceId = c.race ? findOrCreate('races', c.race.name, { size: c.race.size, speed_m: c.race.speedM }) : null;
    const backgroundId = c.background ? findOrCreate('backgrounds', c.background.name) : null;
    const a = c.abilities;
    db.prepare(
      `INSERT INTO characters (id, name, player_name, race_id, background_id, alignment, xp, str, dex, con, int, wis, cha,
         save_profs, skill_profs, ac, speed_m, hp_max, prof_weapons, prof_armor, prof_tools, languages,
         cp, sp, ep, gp, pp, personality, ideals, bonds, flaws, age, height, weight, eyes, skin, hair,
         appearance, backstory, notes, access_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id, c.name, c.playerName, raceId, backgroundId, c.alignment, c.xp, a.str, a.dex, a.con, a.int, a.wis, a.cha,
      json(c.saveProfs), json(c.skillProfs), c.ac, c.speedM, c.hpMax, c.profWeapons, c.profArmor, c.profTools, c.languages,
      c.coins.cp, c.coins.sp, c.coins.ep, c.coins.gp, c.coins.pp, c.personality, c.ideals, c.bonds, c.flaws,
      c.age, c.height, c.weight, c.eyes, c.skin, c.hair, c.appearance, c.backstory, c.notes,
      newAccessCode(),
    );

    const classIds = new Map<string, string>();
    c.classes.forEach((k, i) => {
      const classId = findOrCreate('classes', k.name, {
        hit_die: k.hitDie, spell_ability: k.spellAbility, save_profs: json(k.saveProfs),
      });
      classIds.set(k.name.toLowerCase(), classId);
      db.prepare('INSERT INTO character_classes (character_id, class_id, subclass, level, sort_order) VALUES (?, ?, ?, ?, ?)').run(
        id, classId, k.subclass, k.level, i,
      );
    });
    c.spells.forEach((s, i) =>
      db.prepare('INSERT OR IGNORE INTO character_spells (character_id, spell_id, sort_order) VALUES (?, ?, ?)').run(
        id, findOrCreateSpell(s.name, '', s.level), i,
      ),
    );
    for (const s of c.spellSlots) {
      db.prepare('INSERT INTO character_spell_slots (character_id, level, kind, max) VALUES (?, ?, ?, ?)').run(id, s.level, s.kind, s.max);
    }
    c.items.forEach((it, i) => {
      const extra: Row = {};
      if (it.category) extra.category = it.category;
      if (it.properties) extra.properties = it.properties;
      db.prepare('INSERT INTO character_items (id, character_id, item_id, quantity, sort_order) VALUES (?, ?, ?, ?, ?)').run(
        newId(), id, findOrCreate('items', it.name, extra), it.quantity, i,
      );
    });
    c.attacks.forEach((at, i) =>
      db.prepare(
        'INSERT INTO character_attacks (id, character_id, name, attack_bonus, damage, notes, item_id, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(newId(), id, at.name, at.attackBonus, at.damage, at.notes, at.item ? findOrCreate('items', at.item) : null, i),
    );
    c.features.forEach((f, i) => {
      const sourceId =
        f.sourceType === 'classe' ? (classIds.get(f.source.toLowerCase()) ?? findOrCreate('classes', f.source))
        : f.sourceType === 'race' ? findOrCreate('races', f.source)
        : f.sourceType === 'historique' ? findOrCreate('backgrounds', f.source)
        : null;
      const featureId = findOrCreate('features', f.name, { source_type: f.sourceType, source_id: sourceId, level: f.level ?? null });
      db.prepare('INSERT OR IGNORE INTO character_features (character_id, feature_id, sort_order) VALUES (?, ?, ?)').run(id, featureId, i);
    });
    return id;
  }

  /** Une seule fois par personnage : importe les fiches de PLAYER_CHARACTERS (ex. Nalna). */
  function seedCharacters() {
    for (const c of PLAYER_CHARACTERS) {
      if (!c.key || getSetting(c.key, false)) continue;
      tx(() => {
        createCharacter(c);
        setSetting(c.key!, true);
      });
    }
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
  /** Reprend les données d'avant la base (scene.json + images) et ajoute les exemples SRD. */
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

    if (!getSetting('srd_seeded', false)) {
      tx(() => {
        for (const c of SRD_CREATURES) saveCreature(c);
        setSetting('srd_seeded', true);
      });
    }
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
  seedNpcs();
  seedSpells();
  seedCharacters();
  if (!getSetting('profiles_linked_v4', false)) {
    linkProfilesByName(); // une seule fois : relie ton pion « Acolyte » à sa fiche
    setSetting('profiles_linked_v4', true);
  }

  return {
    file: dbFile,
    uploadsDir,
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
    listCharacters,
    getCharacter,
    getCharacterByCode,
    createBlankCharacter,
    updateCharacter,
    deleteCharacter,
    regenerateAccessCode,
    setCharacterHp,
    setCharacterPortrait,
    linkTemplateToCharacter,
    getSpell,
    listSpells,
    createSpell,
    upsertSpell,
    spellUsage,
    deleteSpell,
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
