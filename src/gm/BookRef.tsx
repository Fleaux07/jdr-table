// « Manuel des joueurs 2024, p. 188-190 » → le texte + un bouton 📖 par page, qui ouvre le PDF de la page sur le PC
// du MJ (dossier choisi dans ⚙️ Paramètres), pour vérifier un texte de l'appli contre le livre.

import { rulesApi } from '../net/useSync';

/** Pages citées : « p. 186 », « p. 188-190 », « p. 186, 187 » (au plus 6). */
export function bookPages(source: string): number[] {
  const m = /p\.\s*([\d\s,\-–et]+)/i.exec(source);
  if (!m) return [];
  const pages: number[] = [];
  for (const part of m[1].split(/,|\bet\b/)) {
    const [a, b] = part.split(/[-–]/).map((x) => Number(x.trim()));
    if (!Number.isFinite(a) || a <= 0) continue;
    const end = Number.isFinite(b) && b >= a ? Math.min(b, a + 5) : a;
    for (let p = a; p <= end; p++) if (!pages.includes(p)) pages.push(p);
  }
  return pages.slice(0, 6);
}

export function BookRef({ source }: { source: string }) {
  const pages = bookPages(source);
  const open = (p: number) => rulesApi.open(p).catch((e: Error) => alert(e.message));
  return (
    <span className="muted small book-ref">
      {source}
      {pages.map((p) => (
        <button key={p} className="ghost book-btn" onClick={() => open(p)} title={`Ouvrir la page ${p} du Manuel des joueurs (PDF)`}>
          📖 {p}
        </button>
      ))}
    </span>
  );
}
