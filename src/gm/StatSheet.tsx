import { useEffect, useState, type ReactNode } from 'react';
import {
  abilityMod,
  SIZE_LABELS,
  type Ability,
  type Action,
  type Creature,
  type CreatureSpell,
  type NamedText,
  type Speed,
  type Spell,
  type Token,
  type Scene,
  type FxEvent,
  type GmSettings,
} from '../shared/types';
import type { MonsterAction } from '../shared/creatures';
import { MonsterActionList, MonsterAttackPanel } from './MonsterAttack';
import { HpEditor } from './HpEditor';
import { SpellCard } from './SpellCard';

const ABILITIES: { key: Ability; label: string; name: string }[] = [
  { key: 'str', label: 'FOR', name: 'Force' },
  { key: 'dex', label: 'DEX', name: 'Dextérité' },
  { key: 'con', label: 'CON', name: 'Constitution' },
  { key: 'int', label: 'INT', name: 'Intelligence' },
  { key: 'wis', label: 'SAG', name: 'Sagesse' },
  { key: 'cha', label: 'CHA', name: 'Charisme' },
];
const abilityName = (a: Ability) => ABILITIES.find((x) => x.key === a)!.name;
const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
const meters = (n: number) => `${n.toLocaleString('fr-FR')} m`;
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** « L'acolyte », « Le gobelin » */
const theName = (name: string) => (/^[aeiouyhéèêàâîôû]/i.test(name) ? `L'${name.toLowerCase()}` : `Le ${name.toLowerCase()}`);

function speedText(s: Speed): string {
  const parts: string[] = [];
  if (s.walk != null) parts.push(meters(s.walk));
  if (s.climb) parts.push(`escalade ${meters(s.climb)}`);
  if (s.fly) parts.push(`vol ${meters(s.fly)}${s.hover ? ' (vol stationnaire)' : ''}`);
  if (s.swim) parts.push(`nage ${meters(s.swim)}`);
  if (s.burrow) parts.push(`fouissement ${meters(s.burrow)}`);
  return parts.join(', ') || '—';
}

/** Au milieu d'une phrase : « Soins » → « soins » (seule la 1re lettre). */
const inSentence = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

/** Un nom de sort : cliquable si sa fiche est remplie, sinon en pointillés (« détails à venir »). */
function SpellName({ spell, onOpen }: { spell: CreatureSpell; onOpen: (id: string) => void }) {
  if (spell.hasDetails && spell.spellId) {
    const id = spell.spellId;
    return (
      <button className="spell-link active" onClick={() => onOpen(id)} title="Voir le sort">
        {inSentence(spell.name)}
      </button>
    );
  }
  return (
    <span className="spell-link" title={`${spell.nameEn ? `VO : ${spell.nameEn} — ` : ''}détails du sort à venir`}>
      {inSentence(spell.name)}
    </span>
  );
}

function SpellcastingBlock({ c, onOpenSpell }: { c: Creature; onOpenSpell: (id: string) => void }) {
  const sc = c.spellcasting!;
  const byLevel = new Map<number, CreatureSpell[]>();
  for (const s of sc.spells) byLevel.set(s.level, [...(byLevel.get(s.level) ?? []), s]);
  const levels = [...byLevel.keys()].sort((a, b) => a - b);
  return (
    <div className="sb-trait">
      <p>
        <b>
          <i>Incantation.</i>
        </b>{' '}
        {theName(c.name)} est un lanceur de sorts{sc.casterLevel ? ` de niveau ${sc.casterLevel}` : ''}. Sa caractéristique
        d'incantation est la {abilityName(sc.ability)} (DD de sauvegarde des sorts {sc.saveDc}, {signed(sc.attackBonus)}{' '}
        pour toucher avec les attaques de sort).
        {sc.spellList && ` Il a préparé les sorts de ${sc.spellList} suivants :`}
      </p>
      <ul className="sb-spells">
        {levels.map((lvl) => {
          const spells = byLevel.get(lvl)!;
          const label =
            lvl === 0
              ? `Sorts mineurs (${spells[0].uses || 'à volonté'})`
              : `Niveau ${lvl}${sc.slots[lvl] ? ` (${sc.slots[lvl]} emplacement${sc.slots[lvl] > 1 ? 's' : ''})` : ''}`;
          return (
            <li key={lvl}>
              {label} :{' '}
              {spells.map((s, i) => (
                <span key={s.name}>
                  {i > 0 && ', '}
                  <SpellName spell={s} onOpen={onOpenSpell} />
                  {lvl > 0 && s.uses && ` (${s.uses})`}
                </span>
              ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="sb-line">
      <b>{label}</b> {children}
    </p>
  );
}

function Traits({ title, items }: { title?: string; items: NamedText[] }) {
  if (items.length === 0) return null;
  return (
    <>
      {title && <h4 className="sb-section">{title}</h4>}
      {items.map((t) => (
        <p key={t.name} className="sb-trait">
          <b>
            <i>{t.name}.</i>
          </b>{' '}
          {t.desc}
        </p>
      ))}
    </>
  );
}

/** Fiche d'un pion, sur l'écran MJ uniquement (la télé ne reçoit jamais ces informations). */
export function StatSheet({
  token,
  dispatch,
  onClose,
  onCast,
  scene,
  castFx,
  settings,
  pickTarget,
}: {
  token: Token;
  dispatch: (a: Action) => void;
  onClose: () => void;
  onCast: (spell: Spell) => void;
  scene?: Scene;
  castFx: (fx: FxEvent, shared: boolean) => void;
  settings: GmSettings | null;
  /** Choisir la cible en cliquant sur un pion de la carte (null = arrêter). */
  pickTarget: (cb: ((tokenId: string) => void) | null) => void;
}) {
  const [creature, setCreature] = useState<Creature | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openSpellId, setOpenSpellId] = useState<string | null>(null);
  const [attack, setAttack] = useState<MonsterAction | null>(null);

  useEffect(() => {
    setAttack(null);
    setOpenSpellId(null);
    setCreature(null);
    setError(null);
    if (!token.creatureId) return;
    fetch(`/api/creatures/${encodeURIComponent(token.creatureId)}`)
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(await r.text()))))
      .then(setCreature)
      .catch((e: Error) => setError(e.message));
  }, [token.creatureId]);

  const c = creature;

  return (
    <>
    {openSpellId && <SpellCard spellId={openSpellId} onClose={() => setOpenSpellId(null)} onCast={onCast} />}
    <aside className="stat-sheet">
      <header className="sb-header">
        <div>
          <h2>{token.name}</h2>
          {c && c.name !== token.name && <span className="muted small">Fiche : {c.name}</span>}
        </div>
        <button className="ghost" onClick={onClose} aria-label="Fermer la fiche" title="Fermer (Échap)">
          ✕
        </button>
      </header>

      <HpEditor token={token} dispatch={dispatch} />

      {!token.creatureId && <p className="muted small">Ce pion n'est relié à aucune fiche.</p>}
      {error && <p className="error">{error}</p>}
      {token.creatureId && !c && !error && <p className="muted">Chargement…</p>}

      {c && attack && scene && (
        <MonsterAttackPanel
          key={`${token.id}:${attack.name}`}
          attacker={token}
          creature={c}
          action={attack}
          scene={scene}
          castFx={castFx}
          settings={settings}
          pickTarget={pickTarget}
          onClose={() => setAttack(null)}
        />
      )}
      {c && (
        <MonsterActionList creature={c} onUse={setAttack} active={attack?.name ?? null} />
      )}

      {c && <StatBlock c={c} onOpenSpell={setOpenSpellId} />}
    </aside>
    </>
  );
}

/** Bloc de statistiques d'une créature (fiche d'un pion, compendium des monstres). */
export function StatBlock({ c, onOpenSpell }: { c: Creature; onOpenSpell: (id: string) => void }) {
  const skills = Object.entries(c.skills);
  const saves = Object.entries(c.saves) as [Ability, number][];
  return (
        <div className="statblock">
          <p className="sb-sub">
            {[
              c.creatureType
                ? `${capitalize(c.creatureType)} de taille ${SIZE_LABELS[c.size].toLowerCase()}`
                : `Taille ${SIZE_LABELS[c.size].toLowerCase()}`,
              c.alignment,
            ]
              .filter(Boolean)
              .join(', ')}
          </p>
          <hr />
          <Line label="Classe d'armure">
            {c.ac}
            {c.acNote && ` (${c.acNote})`}
          </Line>
          <Line label="Points de vie">
            {c.hpMax}
            {c.hitDice && ` (${c.hitDice})`}
          </Line>
          <Line label="Vitesse">{speedText(c.speed)}</Line>
          <hr />
          <div className="sb-abilities">
            {ABILITIES.map((a) => (
              <div key={a.key} title={a.name}>
                <b>{a.label}</b>
                <span>
                  {c.abilities[a.key]} ({signed(abilityMod(c.abilities[a.key]))})
                </span>
              </div>
            ))}
          </div>
          <hr />
          {saves.length > 0 && (
            <Line label="Jets de sauvegarde">
              {saves.map(([k, v]) => `${ABILITIES.find((a) => a.key === k)!.label.charAt(0)}${ABILITIES.find((a) => a.key === k)!.label.slice(1).toLowerCase()} ${signed(v)}`).join(', ')}
            </Line>
          )}
          {skills.length > 0 && <Line label="Compétences">{skills.map(([k, v]) => `${k} ${signed(v)}`).join(', ')}</Line>}
          {c.damageVulnerabilities && <Line label="Vulnérabilités aux dégâts">{c.damageVulnerabilities}</Line>}
          {c.damageResistances && <Line label="Résistances aux dégâts">{c.damageResistances}</Line>}
          {c.damageImmunities && <Line label="Immunités aux dégâts">{c.damageImmunities}</Line>}
          {c.conditionImmunities && <Line label="Immunités aux états">{c.conditionImmunities}</Line>}
          <Line label="Sens">
            {[c.senses, `Perception passive ${c.passivePerception}`].filter(Boolean).join(', ')}
          </Line>
          <Line label="Langues">{c.languages || '—'}</Line>
          <Line label="Facteur de puissance">
            {c.cr} ({c.xp.toLocaleString('fr-FR')} PX) · bonus de maîtrise {signed(c.proficiencyBonus)}
          </Line>
          <hr />
          <Traits items={c.traits} />
          {c.spellcasting && <SpellcastingBlock c={c} onOpenSpell={onOpenSpell} />}
          <Traits title="Actions" items={c.actions} />
          <Traits title="Actions bonus" items={c.bonusActions} />
          <Traits title="Réactions" items={c.reactions} />
          <Traits title="Actions légendaires" items={c.legendaryActions} />
          {c.notes && (
            <>
              <h4 className="sb-section">Notes</h4>
              <p className="sb-notes">{c.notes}</p>
            </>
          )}
          {c.source && <p className="muted small">Source : {c.source}</p>}
        </div>
  );
}
