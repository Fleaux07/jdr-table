// Ce que les tables de classe prévoient (MdJ 2024 p. 44-45 et tables « Aptitudes de … ») face à la fiche : sorts
// mineurs, sorts préparés et emplacements. Les emplacements ne sont jamais changés sans un clic du MJ.

import type { Character, CharacterSpellSlot } from '../shared/types';
import { expectedSpellcasting } from '../shared/progression';
import { BookRef } from './BookRef';

export function SpellProgression({ c, update }: { c: Character; update: (patch: Partial<Character>) => void }) {
  const exp = expectedSpellcasting(c.classes);
  // Un sort mineur de plus : Ordre divin Thaumaturge (Clerc, MdJ 2024 p. 70), Ordre primitif Mage (Druide, p. 80)
  const EXTRA_CANTRIP: Record<string, [string, string]> = { Clerc: ['ordre_divin', 'Thaumaturge'], Druide: ['ordre_primitif', 'Mage'] };
  const extraFrom: Record<string, string> = {};
  for (const k of exp.perClass) {
    const rule = EXTRA_CANTRIP[k.name];
    const id = c.classes.find((x) => x.name === k.name)?.classId;
    if (!rule || k.cantrips == null) continue;
    if (c.choices.some((x) => x.sourceKind === 'classe' && x.sourceId === id && x.key === rule[0] && x.value === rule[1])) {
      k.cantrips += 1;
      extraFrom[k.name] = rule[1];
    }
  }
  if (!exp.perClass.length && !exp.unknown.length) return null;

  // Sorts choisis au titre des classes : ni sorts d'espèce ou de don (grantedBy), ni sorts toujours préparés
  // (MdJ 2024 p. 60 : « ces sorts ne sont pas décomptés du nombre de sorts que vous pouvez préparer »)
  const own = c.spells.filter((x) => !x.grantedBy);
  const cantrips = own.filter((x) => x.level === 0).length;
  const prepared = own.filter((x) => x.level > 0 && x.prepared && !x.alwaysPrepared).length;
  const wantCantrips = exp.perClass.reduce((t, k) => t + (k.cantrips ?? 0), 0);
  const wantPrepared = exp.perClass.reduce((t, k) => t + k.prepared, 0);
  const hasCantrips = exp.perClass.some((k) => k.cantrips != null);

  const expected: CharacterSpellSlot[] = [
    ...exp.slots.map((x) => ({ level: x.level, kind: 'normal' as const, max: x.max, used: 0 })),
    ...(exp.pact ? [{ level: exp.pact.level, kind: 'pacte' as const, max: exp.pact.max, used: 0 }] : []),
  ];
  // Grimoire du Magicien (MdJ 2024 p. 115) : six sorts du 1er niveau au départ, puis deux par niveau de Magicien après le
  // premier. Les Magiciens érudits (sous-classes, p. 122-125) en ajoutent deux au niveau 3, puis un à chaque nouveau
  // niveau d'emplacements (« vous pouvez »). Recopier d'autres sorts est toujours possible (p. 117).
  // Interprétation (pas dans le livre) : les sorts du 1er niveau et plus de la fiche sont ceux du grimoire, les cases
  // cochées sont les sorts préparés.
  const wizard = exp.perClass.find((k) => k.name === 'Magicien');
  const book = wizard
    ? (() => {
        const L = wizard.level;
        const base = 6 + 2 * (L - 1);
        const scholar = L >= 3 ? 2 + [5, 7, 9, 11, 13, 15, 17].filter((n) => n <= L).length : 0; // nouveaux niveaux d'emplacements (table p. 116)
        // Maîtrise des sorts et Sorts de prédilection (p. 117) sont toujours préparés mais tirés du grimoire
        const inBook = own.filter((x) => x.level > 0 && (exp.perClass.length === 1 || !x.alwaysPrepared));
        return { base, scholar, count: inBook.length, unprepared: inBook.filter((x) => !x.prepared).length };
      })()
    : null;

  const key = (x: CharacterSpellSlot) => `${x.kind}:${x.level}:${x.max}`;
  const sheet = [...c.spellSlots].filter((x) => x.max > 0).map(key).sort().join(',');
  const slotsOk = sheet === expected.map(key).sort().join(',');
  const label = (x: CharacterSpellSlot) => `${x.max} × niv. ${x.level}${x.kind === 'pacte' ? ' (pacte)' : ''}`;

  const apply = () => {
    if (!confirm(`Remplacer les emplacements de la fiche par ceux du livre ?\n${expected.map(label).join(', ') || 'aucun'}\nLes emplacements déjà utilisés restent utilisés.`)) return;
    update({
      spellSlots: expected.map((x) => {
        const old = c.spellSlots.find((o) => o.kind === x.kind && o.level === x.level);
        return { ...x, used: Math.min(x.max, old?.used ?? 0) };
      }),
    });
  };

  return (
    <div className="cs-progression small">
      <h4>Selon le livre</h4>
      <ul className="cs-effects">
        {exp.perClass.map((k) => (
          <li key={k.name}>
            <b>
              {k.name} {k.level}
            </b>{' '}
            : {k.cantrips != null && <>{k.cantrips} sorts mineurs{extraFrom[k.name] ? ` (dont 1 du ${extraFrom[k.name]})` : ''} · </>}
            {k.prepared} sorts préparés <BookRef source={`p. ${k.page}`} />
          </li>
        ))}
        {exp.unknown.map((u) => (
          <li key={u} className="muted">
            {u}
          </li>
        ))}
        <li>
          Sur la fiche :{' '}
          {hasCantrips && (
            <span className={cantrips === wantCantrips ? '' : 'warn'}>
              {cantrips} / {wantCantrips} sorts mineurs ·{' '}
            </span>
          )}
          <span className={prepared === wantPrepared ? '' : 'warn'}>
            {prepared} / {wantPrepared} sorts préparés
          </span>
          <span className="muted"> (hors sorts d'espèce, de don et toujours préparés)</span>
        </li>
        {book && (
          <li>
            Grimoire :{' '}
            <span className={book.count >= book.base ? '' : 'warn'}>
              {book.count} sorts du 1<sup>er</sup> niveau et plus sur la fiche
            </span>
            {book.unprepared > 0 && <> (dont {book.unprepared} non préparés)</>}
            <span className="muted">
              {' '}
              · le livre en donne {book.base} (6, puis 2 par niveau de Magicien)
              {book.scholar > 0 && <>, + jusqu'à {book.scholar} gratuits de l'aptitude « érudit » de la sous-classe</>}, plus ceux recopiés
              en chemin <BookRef source="p. 115" /> <BookRef source="p. 117" />
              {exp.perClass.length > 1 && <> · multiclassé : seuls les sorts de Magicien vont dans le grimoire</>}
            </span>
          </li>
        )}
        <li>
          Emplacements : {expected.map(label).join(', ') || 'aucun'}
          {exp.how && <span className="muted"> · {exp.how}</span>}
          {exp.slots.length > 0 && exp.pact && <span className="muted"> · Magie de pacte à part (p. 45)</span>}{' '}
          {slotsOk ? (
            <span className="muted">✓ comme sur la fiche</span>
          ) : (
            <button className="ghost small" onClick={apply} title="Remplace les emplacements ci-dessous par ceux du livre">
              Appliquer à la fiche
            </button>
          )}
        </li>
      </ul>
      {exp.perClass.length > 1 && (
        <p className="muted">
          Multiclassé : les sorts se préparent classe par classe, chacun avec la caractéristique d'incantation de sa classe (MdJ 2024 p. 44).
        </p>
      )}
    </div>
  );
}
