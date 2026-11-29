import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { charactersApi } from '../net/useSync';
import type { CharacterSummary, GmInfo, QrInfo } from '../shared/types';

/**
 * Section « Personnages » des outils : les fiches des joueurs.
 * Ouvrir / créer / supprimer une fiche, et afficher sur la télé le QR code qui l'ouvre sur un téléphone.
 */
export function CharactersPanel({
  openId,
  onOpen,
  qr,
  onShowQr,
  characterEvent,
  info,
}: {
  openId: string | null;
  onOpen: (id: string | null) => void;
  qr: QrInfo | null;
  onShowQr: (id: string | null) => void;
  characterEvent: { id: string; n: number } | null;
  info: GmInfo | null;
}) {
  const [list, setList] = useState<CharacterSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const reload = () =>
    charactersApi
      .list()
      .then((l) => {
        setList(l);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));

  // Au départ, puis à chaque fiche modifiée (nom, classe, portrait…).
  useEffect(() => {
    reload();
  }, [characterEvent?.n]);

  const create = async () => {
    const name = newName.trim();
    if (!name) return;
    try {
      const { id } = await charactersApi.create(name);
      setNewName('');
      setCreating(false);
      await reload();
      onOpen(id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const remove = async (c: CharacterSummary) => {
    const ok = confirm(
      `Supprimer la fiche de « ${c.name} » ?\n\nToute la fiche est effacée (sorts, équipement…). ` +
        'Son pion reste dans « Mes pions » et sur les cartes, mais sans fiche.\n' +
        'Une copie de la base est faite à chaque lancement de l\'appli (dossier backups).',
    );
    if (!ok) return;
    try {
      await charactersApi.remove(c.id);
      if (openId === c.id) onOpen(null);
      await reload();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const shown = qr ? list.find((c) => c.id === qr.characterId) : null;

  return (
    <section className="tool-options characters">
      <h3>🧙 Personnages</h3>
      {error && <p className="error small">{error}</p>}
      {list.length === 0 && !error && <p className="muted small">Aucun personnage.</p>}
      <ul className="char-list">
        {list.map((c) => (
          <li key={c.id} className={openId === c.id ? 'open' : ''}>
            <button className="char-main" onClick={() => onOpen(openId === c.id ? null : c.id)} title="Ouvrir la fiche">
              {c.portraitUrl ? <img src={c.portraitUrl} alt="" /> : <span className="char-initial">{c.name.charAt(0)}</span>}
              <span className="char-text">
                <b>{c.name}</b>
                <span>{c.summary || 'fiche à remplir'}</span>
              </span>
            </button>
            <div className="char-actions">
              <button
                className={qr?.characterId === c.id ? 'active' : ''}
                onClick={() => onShowQr(qr?.characterId === c.id ? null : c.id)}
                title={qr?.characterId === c.id ? 'Retirer le QR code de la télé' : 'Afficher sur la télé le QR code de sa fiche'}
              >
                📱
              </button>
              <button onClick={() => remove(c)} title="Supprimer la fiche">
                🗑️
              </button>
            </div>
          </li>
        ))}
      </ul>

      {creating ? (
        <div className="row">
          <input
            autoFocus
            placeholder="Nom du personnage"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') create();
              if (e.key === 'Escape') setCreating(false);
            }}
            style={{ flex: 1, minWidth: 0 }}
          />
          <button className="primary" onClick={create} disabled={!newName.trim()}>
            Créer
          </button>
        </div>
      ) : (
        <button onClick={() => setCreating(true)}>＋ Nouveau personnage</button>
      )}

      {shown && <QrPreview character={shown} info={info} onHide={() => onShowQr(null)} />}
    </section>
  );
}

/** Le QR code affiché en ce moment sur la télé, avec le lien (pour l'ouvrir aussi à la main). */
function QrPreview({ character, info, onHide }: { character: CharacterSummary; info: GmInfo | null; onHide: () => void }) {
  // Adresse du PC sur le Wi-Fi (comme pour la télé), avec /perso/<code>.
  const base = info?.playerUrls[0]?.replace(/\/player$/, '');
  const url = base ? `${base}/perso/${character.accessCode}` : null;
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => {
    if (url) QRCode.toDataURL(url, { margin: 1, width: 180 }).then(setImg);
  }, [url]);
  return (
    <div className="qr-preview">
      <p className="small">
        📺 À la télé : QR code de <b>{character.name}</b>
      </p>
      {img && <img src={img} alt="" />}
      {url && <code>{url}</code>}
      <button onClick={onHide}>Retirer de la télé</button>
    </div>
  );
}
