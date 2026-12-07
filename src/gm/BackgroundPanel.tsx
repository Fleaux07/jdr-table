// Historique du personnage (MdJ 2024 p. 177-185) : ce qu'il apporte (texte du livre) et les choix qu'il demande
// (valeurs de caractéristique, outil au choix, équipement A ou B). Le don accordé apparaît dans « Dons ».

import { SKILLS, type BackgroundInfo, type Character, type FeatInfo, type SkillKey, type SpellSummary } from '../shared/types';
import { BookRef } from './BookRef';
import { ChoiceFields, missingChoices } from './ChoiceFields';

export function BackgroundPanel({ c, bg, featCatalog, spells, update }: {
  c: Character;
  bg: BackgroundInfo;
  featCatalog: FeatInfo[];
  spells: SpellSummary[];
  update: (patch: Partial<Character>) => void;
}) {
  // Historique créé à la main (pas dans le livre) : rien à déclarer
  if (!bg.effects.length && !bg.featId) {
    return <p className="muted small cs-race">Historique hors Manuel des joueurs : à décrire à la main (Capacités et traits).</p>;
  }
  const src = { sourceKind: 'historique', sourceId: bg.id } as const;
  const missing = missingChoices(c, src, bg.effects);
  const feat = featCatalog.find((f) => f.id === bg.featId);
  const skills = bg.effects.flatMap((e) => (e.type === 'maitrise' && e.kind === 'competence' ? [SKILLS[e.key as SkillKey]?.label ?? e.key] : []));
  const tool = bg.effects.flatMap((e) => (e.type === 'maitrise' && e.kind === 'outil' ? [e.key] : []));
  return (
    <div className="cs-race">
      <details className="cs-feat" open={missing}>
        <summary>
          <b>{bg.name}</b>
          {feat && <span className="muted small"> · don {feat.name}</span>}
          {missing && <span className="warn small"> · choix à faire</span>}
        </summary>
        {bg.description.split('\n').map((line, k) => {
          const m = k > 0 ? /^([^.]{2,40}?)\. (.*)$/.exec(line) : null;
          return <p key={k} className="small">{m ? <><b>{m[1]}.</b> {m[2]}</> : line}</p>;
        })}
        <ul className="small cs-effects">
          {skills.length > 0 && <li>Maîtrise : {skills.join(', ')} (pas encore cochées toutes seules)</li>}
          {tool.length > 0 && <li>Maîtrise d'outils : {tool.join(', ')}</li>}
          {feat && <li>Don : {feat.name} (voir Dons)</li>}
        </ul>
        <ChoiceFields c={c} src={src} effects={bg.effects} update={update} featCatalog={featCatalog} spells={spells} />
        <p><BookRef source={bg.source} /></p>
      </details>
    </div>
  );
}
