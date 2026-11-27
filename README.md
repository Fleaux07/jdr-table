# JDR Table — écran MJ + écran joueurs (TV)

Ton PC affiche l'**écran MJ** (tu vois tout et tu contrôles tout). La télé affiche l'**écran joueurs** :
la battlemap, la grille et les pions visibles. Rien d'autre.

## Utilisation

1. Lance `release\win-unpacked\JDR Table.exe` (crée un raccourci sur le Bureau : clic droit → Envoyer vers → Bureau).
   Au premier lancement, Windows demande l'accès réseau :
   coche **Réseaux privés** et valide. Sinon la télé ne pourra pas se connecter.
2. Dans le panneau **📺 Écran joueurs**, une adresse s'affiche (ex. `http://192.168.1.13:3000/player`)
   avec un QR code.
3. Sur la télé, ouvre cette adresse. Il faut être sur le **même Wi-Fi** que le PC.
   - Smart TV : son navigateur web.
   - Chromecast : ouvre l'adresse dans Chrome sur un appareil, puis « Caster l'onglet ».
   - Vieux PC portable ou mini-PC branché en HDMI à la télé : son navigateur, puis plein écran (F11).
   - Câble HDMI depuis ton PC : bouton **« Ouvrir l'écran joueurs ici »**. La fenêtre s'ouvre en plein écran sur le 2e écran.
4. Importe une carte (bouton ou glisser-déposer), puis règle la grille pour l'aligner sur celle de l'image.
5. Ajoute des pions. Coche **Caché** pour qu'un pion n'existe que pour toi : il n'est **jamais envoyé** à la télé.
6. Le **cadre jaune « Télé »** sur ta carte montre ce que voient les joueurs. Attrape-le par son bord ou par
   son étiquette pour le déplacer. Le zoom de la télé se règle dans le panneau.

Commandes de l'écran MJ : molette = zoom · glisser le fond = se déplacer · glisser un pion = le déplacer
(il s'aimante à la grille) · **Suppr** = supprimer le pion sélectionné.

La partie est sauvegardée automatiquement dans `%APPDATA%\jdr-table\` (`scene.json` et `uploads/`).

## Développement

```bash
npm install
npm run dev        # lance l'appli avec rechargement à chaud du code de l'interface
npm run typecheck  # vérifie les types TypeScript
npm run build:win  # fabrique release/win-unpacked/JDR Table.exe
```

### Comment c'est organisé

```
electron/main.ts     démarre le serveur et ouvre la fenêtre MJ (+ fenêtre joueurs en HDMI)
electron/server.ts   serveur web (port 3000) + WebSocket temps réel + upload d'images
electron/state.ts    l'état de la partie, les actions (reduce) et le filtre joueurs (toPlayerView)
src/shared/types.ts  les types communs (Scene, Token, Grid, Action…)
src/board/Board.tsx  le plateau (Konva) partagé par les deux écrans
src/gm/              l'écran MJ (GmApp + panneaux)
src/player/          l'écran joueurs
src/net/useSync.ts   la connexion WebSocket (avec reconnexion automatique)
```

Le **serveur est la seule source de vérité**. Le MJ envoie des *actions*, le serveur met à jour la scène
et renvoie à chaque écran ce qu'il a le droit de voir. Seul un écran ouvert **sur le PC lui-même** peut
être MJ : un joueur sur le Wi-Fi ne peut pas se connecter en MJ.

### Ajouter une fonctionnalité (ex. brouillard de guerre)
1. Ajouter les données dans `Scene` (`src/shared/types.ts`).
2. Ajouter une `Action` et la gérer dans `reduce` (`electron/state.ts`).
3. Si c'est secret, le retirer dans `toPlayerView`.
4. L'afficher dans `Board.tsx` et ajouter les contrôles dans `src/gm/panels.tsx`.

### « Windows a bloqué cette application »
Windows 11 a une protection, **Smart App Control**, qui bloque les programmes sans signature numérique
payante. La version « un seul fichier » (portable) était bloquée. On fabrique donc une version **dossier**
(`release/win-unpacked/`), qui n'est pas bloquée. Garde tout le dossier ensemble : le `.exe` a besoin des
autres fichiers. Si Windows la bloque un jour quand même, `npm start` lance l'appli depuis le code source.
