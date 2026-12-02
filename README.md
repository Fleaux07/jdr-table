# JDR Table — écran MJ + écran joueurs (TV)

Ton PC affiche l'**écran MJ** (tu vois tout et tu contrôles tout). La télé affiche l'**écran joueurs** :
la battlemap, la grille et les pions visibles. Rien d'autre.

## Utilisation

1. Lance l'appli avec le raccourci `release/JDR Table.lnk` (copie-le sur ton Bureau).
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

### Cartes enregistrées
- En haut à gauche, **Carte affichée** : clique sur le nom pour le changer. Une carte importée sans nom prend celui du fichier.
- Tout est **enregistré automatiquement** : image, grille, position des pions, cadrage de la télé.
  « ✓ Enregistrée à … » le confirme. **💾 Enregistrer** (Ctrl+S) force l'enregistrement tout de suite.
- **🔍 Mes cartes** (Ctrl+O) : recherche par nom (les accents et les majuscules ne comptent pas), ↑ ↓ puis Entrée pour charger.
  La télé passe aussitôt à la nouvelle carte. Le même écran sert à créer une **nouvelle carte** ou à en supprimer une 🗑️.
- La télé ne reçoit jamais le nom de la carte (il pourrait dévoiler la suite).

### Fiche et points de vie (écran MJ uniquement)
- **Double-clic sur un pion** (ou **📖 Fiche** dans « Pion sélectionné ») : ouvre sa fiche à droite du plateau :
  PV, caractéristiques, compétences, incantation (sorts par niveau, emplacements), actions, notes. **Échap** ferme.
- **PV** : dans la fiche ou dans « Pion sélectionné » : **− Dégâts** / **+ Soins** (Entrée = dégâts, Maj+Entrée = soins),
  PV temporaires (absorbent les dégâts en premier), PV max. « ❤️ Donner des PV » pour un pion sans fiche (ex. un PJ).
- **Barre de vie** au-dessus de chaque pion qui a des PV : verte, orange puis rouge. La télé ne reçoit jamais les PV.
- Les PV max d'un pion relié à une fiche suivent la fiche ; chaque exemplaire posé a ses propres PV actuels.

### Sorts
- Table `spells` : nom, nom VO, niveau, école, temps d'incantation, portée, composantes, durée, concentration, rituel,
  description et « Aux niveaux supérieurs » (comme une fiche de sort).
- Dans la fiche d'une créature, un sort **rempli** est cliquable et ouvre sa fiche ; un sort encore vide reste en pointillés.
- Les sorts ajoutés à la main sont dans `electron/seed.ts` (`SPELLS`) : si le sort existe déjà (créé vide avec un monstre),
  sa ligne est complétée et les liens avec les créatures sont conservés.
### Lancer un sort (effets visuels et sons)
- Dans la fiche d'un sort : **⚙️ Au lancement** → effet (halo), couleur, son (🎵 importer un mp3/ogg/wav, ▶ écouter).
  Les sons sont copiés dans `uploads/sounds/` (table `sounds`).
- **✨ Lancer** puis clic sur le pion ciblé (Échap annule) : halo animé sur l'écran MJ et à la télé, **son joué sur la télé**.
  La cible est ensuite sélectionnée : ses PV sont dans « Pion sélectionné ».
- Une cible cachée ou dans le brouillard : rien n'est envoyé à la télé (ni halo, ni son).
- Sur un navigateur de télé, le son peut être bloqué tant que personne n'a touché la page : la télé affiche alors
  « 🔊 Touchez l'écran pour activer le son ».

### Personnages joueurs (section de droite → 🧙 Personnages)
- **Ouvrir une fiche** : clic sur le personnage, ou double-clic sur son pion. Tout est modifiable et **enregistré
  automatiquement** (« ✓ Enregistré »). Modificateurs, sauvegardes, compétences, DD des sorts… sont calculés.
- **＋ Nouveau personnage** : fiche vierge + son pion dans « Mes pions ». **🗑️** supprime la fiche (le pion reste, sans fiche).
- **Portrait** : clic sur le rond en haut de la fiche ; il devient aussi l'image de son pion.
- **PV** : un pion de personnage a les PV de sa fiche. Dégâts sur le pion = fiche à jour (et inversement).
- **📱 QR code** : affiche sur la télé le QR code de la fiche. Le joueur le scanne (même Wi-Fi) et retrouve sa fiche
  sur son téléphone, **en lecture seule**, mise à jour en direct. Re-clic sur 📱 pour retirer le QR de la télé.
  « 🔑 Nouveau lien » (en bas de la fiche) invalide l'ancien QR code.
- Le téléphone ne reçoit que **sa** fiche : jamais la carte, ni les autres fiches, ni les routes du MJ.

### Compendium des sorts (outils à droite → 📚 Bibliothèque)
- Liste de tous les sorts (recherche, filtre par niveau), fiche à droite : **✏️ Modifier**, **⧉ Dupliquer**, **＋ Nouveau sort**.
- **📋 Coller le texte d'une fiche** : nom, « Évocation de niveau 1 (classes) », « Temps d'incantation : … », « Portée : … »,
  « Composantes : … », « Durée : … », description, « Emplacement de niveau supérieur. … » → tout est pré-rempli.
  Les réglages du lancer devinés d'après le texte (attaque, sauvegarde, dégâts, portée) sont surlignés ✱ : à vérifier.
- L'éditeur a un **aperçu en direct** (la fiche telle que la voient les joueurs) ; rien n'est écrit avant « Enregistrer ».
- **🗑️ Supprimer** (dans l'éditeur) : confirmation qui liste qui connaît le sort ; il est retiré de leurs fiches.
- Les téléphones des personnages qui connaissent un sort reçoivent tout de suite la nouvelle version.
- Aussi depuis la fiche d'un personnage (« ＋ Ajouter des sorts ») et depuis la fiche d'un sort (✏️).

### Lancer un sort depuis le téléphone (ex. Décharge occulte)
1. Onglet **Sorts** du téléphone → **Lancer** (sorts dont l'attaque est renseignée : type, dégâts, portée).
2. La télé montre le **cercle de portée** et une **lettre** sur chaque cible possible (visible, à portée) ; son de lancement.
3. Le joueur touche la lettre, lance son **d20 physique** et touche le chiffre du dé (le bonus est ajouté tout seul).
4. **Toi** : la carte du sort (en haut à gauche du plateau) montre le jet contre la CA → **✔ Touché / ✘ Raté**.
   Rayon touché ou raté sur la télé + son d'impact.
5. Touché : le joueur lance ses **dés de dégâts** et touche le total ; les PV de la cible sont retirés
   (**↩ Annuler les dégâts** possible). 20 naturel = critique (dés doublés), 1 naturel = raté.
- **⚙️ Paramètres** (en haut à gauche) : vérification de la CA **automatique** ou non, dégâts affichés sur la télé ou non.
  Enregistré dans la base (`settings` → `gm_settings`).
- Sons : fiche du sort → « Au lancement » : **Son (télé)** = au lancement, **Son d'impact** = à la validation du d20.
- **Armes au corps à corps** : onglet Combat du téléphone → **Attaquer** à côté d'une ligne « Attaques » (Dague…).
  Même déroulé, portée 1,50 m (au contact), bonus et dégâts lus sur la ligne (« +3 », « 1d4+1 perforant » : le +1
  est ajouté tout seul). Effet : coup de lame vers la cible ; son réglé dans ⚙️ Paramètres (« Son du coup »).
  **Animation** : ⚙️ Paramètres → « Animation » → importer une planche d'images (sprite sheet PNG) + colonnes,
  lignes, nombre d'images, vitesse. Sans planche : arc dessiné par l'appli. Le fichier est copié dans les données
  (jamais dans le code : les packs achetés ne doivent pas être redistribués).

### Combat : initiative et tours (panneau ⚔️ Combat, à gauche)
Règles du Manuel des joueurs 2024 : Initiative, Surprise, ordre et égalités p. 23 ; valeur d'Initiative fixe p. 368 ;
Concentration p. 364.
1. **⚔️ Lancer un combat** : coche les pions qui combattent (les pions 💀 morts sont décochés).
   « Un seul jet par groupe de créatures identiques » : les pions d'une même fiche (ex. 4 gobelins) ont le même rang.
2. **Jets d'initiative** : 🎲 par ligne, **🎲 Monstres et PNJ**, **🎲 Tous les manquants**, ou saisie à la main.
   Bonus : Dex du statblock, ou Initiative de la fiche du personnage (bonus compris). **Surpris** = Désavantage
   (deux d20, le plus faible). Menu « Valeur fixe » : 10 + Dex (−5 si surpris).
   Le **téléphone** d'un joueur affiche « Lance ton d20 » : il touche le chiffre, son bonus est ajouté tout seul.
3. Égalité : flèches ↑↓ (le MJ ordonne les monstres, les joueurs les PJ, le MJ tranche entre les deux).
4. **▶ Commencer le combat** quand tout le monde a son initiative. Puis **Tour suivant ▶** (◀ pour corriger) :
   le round augmente après le dernier. Un pion 💀 mort est sauté. Le pion qui joue est entouré en orange et sélectionné.
5. Clic sur un nom : **🧠 Concentration** (à chaque dégât subi, une alerte donne le DD du jet de sauvegarde de
   Constitution), **⏰ rappels** au début ou à la fin de son tour (ex. « Boule de feu à retardement +1d6 »),
   retirer du combat. Les alertes s'affichent en bas à gauche du plateau.
- **Télé** : bandeau en bas avec l'ordre des tours et le round. Un pion caché ou dans le brouillard n'y figure pas ;
  les valeurs d'initiative ne sont jamais envoyées.
- **Téléphone** : « C'est ton tour ! », « Tu es le prochain » ou « Encore N tours avant le tien » (sans compter les
  monstres cachés).
- Enregistré avec la carte (`scenes.combat`) : le combat reprend après un redémarrage.
- **Pour les développeurs** : `store.combatEvents.on('turnEnd' | 'turnStart' | 'roundStart', …)` (`electron/combat.ts`)
  est le point d'accroche des futurs effets de sorts qui dépendent des tours.

### Effets sur les pions (outils à droite → ✨ Effets, touche E)
- Clique sur un pion, puis sur **💀 Mort** : voile sombre + tête de mort, sur ton écran et à la télé.
  Re-clic pour retirer. Rien d'automatique : c'est toi qui décides (un pion à 0 PV ne change pas tout seul).
- Enregistré avec la carte (`tokens.conditions`). La télé reçoit seulement « mort », jamais les autres états ni les PV.

### Outils (section de droite)
- **📏 Règle** (touche **R**) : cliquer-glisser pour mesurer, comme dans Foundry VTT. La règle s'aimante au centre des cases,
  surligne les cases traversées et affiche la distance **en cases et en mètres** (1 case = 1,5 m, réglable).
  En glissant : **clic droit** ou **Espace** = point de passage, **Retour arrière** = retirer le dernier, **Échap** = effacer.
  La règle s'affiche **en direct à la télé** (désactivable) et disparaît 3 s après avoir relâché.
- Déplacer un pion affiche aussi la distance parcourue. Un pion caché ou dans le brouillard ne la montre pas à la télé.
- Diagonales : 1 case (règle de base 5e) ou 1, 2, 1… (variante). Réglages enregistrés avec la carte.
- **✋ Sélection** (touche **V**) : l'outil normal (déplacer la carte et les pions).

### Mes pions (panneau 📚)
- Chaque pion créé est enregistré dans la bibliothèque **Mes pions** (table `token_templates`).
- **＋ Poser** place un exemplaire sur la carte affichée, au centre de ta vue.
- Les pions posés sont **liés** : changer le nom, la couleur, la taille ou l'image d'un pion le change sur **toutes les cartes**.
  La position, « caché », les PV… restent propres à chaque carte.
- 🗑️ retire un pion de la bibliothèque : les exemplaires déjà posés restent, mais ne sont plus liés.

### Brouillard de guerre (panneau 🌫️)
- **Activer le brouillard** : la télé devient noire, sauf les zones révélées. Le MJ voit la carte assombrie (réglage « Opacité MJ »).
- Tracer des zones : **▭ Rectangle** (cliquer-glisser) ou **⬠ Polygone** (un clic par coin, puis double-clic, Entrée
  ou clic sur le 1er point ; Retour arrière enlève un point, Échap annule). « Aligner sur la grille » cale les coins sur les cases.
- Révéler/cacher : 👁/🙈 dans la liste, **👆 Révéler au clic** directement sur la carte, ou « Tout révéler / Tout cacher ».
- Chaque zone se renomme dans la liste. Tout est enregistré avec la carte (table `fog_zones`).
- La télé ne reçoit **que les zones révélées** et **que les pions qui s'y trouvent** : un monstre dans le noir n'est jamais envoyé.

Commandes de l'écran MJ : molette = zoom · glisser le fond = se déplacer · glisser un pion = le déplacer
(il s'aimante à la grille) · **Suppr** = supprimer le pion sélectionné.

Tout est sauvegardé automatiquement dans `%APPDATA%\jdr-table\` (bouton **📁 Dossier des données**) :
`campagne.db` (la base), `uploads/` (les images), `backups/` (une copie de la base à chaque lancement, les 10 dernières).

## Développement

```bash
npm install
npm run dev        # lance l'appli avec rechargement à chaud du code de l'interface
npm run typecheck  # vérifie les types TypeScript
npm run build:win  # fabrique release/JDR Table/ + le raccourci release/JDR Table.lnk
```

### Comment c'est organisé

```
electron/main.ts     démarre le serveur et ouvre la fenêtre MJ (+ fenêtre joueurs en HDMI)
electron/server.ts   serveur web (port 3000) + WebSocket temps réel + upload d'images
electron/state.ts    l'état de la partie, les actions (reduce) et le filtre joueurs (toPlayerView)
electron/db.ts       la base SQLite : schéma, migrations, lecture/écriture
electron/seed.ts     les créatures d'exemple (SRD 5.1)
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
Windows 11 a une protection, **Smart App Control**, qui bloque les `.exe` inconnus et non signés.
Les outils habituels (electron-builder) modifient le `.exe` à chaque build : Windows voit un fichier
nouveau et le bloque au hasard.

La solution utilisée ici (`scripts/package-win.mjs`) : on garde le **`electron.exe` officiel, sans le modifier**,
que Windows connaît et autorise. Notre appli est copiée à côté, dans `resources/app`, où Electron la charge
automatiquement. Le `.exe` reste donc identique d'une version à l'autre et n'est plus bloqué.
Garde tout le dossier `release/JDR Table/` ensemble, et lance l'appli avec le raccourci `release/JDR Table.lnk`.

## Données & base (SQLite)

Fichier : `%APPDATA%\jdr-table\campagne.db`.

| Table | Contenu |
|---|---|
| `scenes` | les scènes : carte, grille, cadrage télé, notes, combat en cours (JSON) |
| `tokens` | les pions de chaque scène, avec les infos MJ : PV actuels, états, initiative, statblock lié |
| `creatures` | les statblocks D&D 5e (monstres, PNJ, PJ) |
| `assets` | la fiche de chaque image du dossier `uploads/` (nom, type, taille) |
| `token_templates` | la bibliothèque « Mes pions » : nom, couleur, taille, image (les `tokens` y sont liés par `template_id`) |
| `fog_zones` | les zones du brouillard de chaque carte : nom, forme (points JSON), révélée ou non |
| `settings` | les réglages, dont la scène active |

**Personnages joueurs** (fiche dématérialisée) :

| Table | Contenu |
|---|---|
| `characters` | la fiche : caractéristiques, cases cochées (sauvegardes, compétences), CA, PV, pièces, personnalité, page 2, `access_code` (futur lien téléphone) |
| `character_classes` | classe(s) et niveau (plusieurs lignes = multiclassage), sous-classe |
| `character_spells` / `character_spell_slots` | sorts connus (liés à `spells`) ; emplacements max et utilisés (normal ou pacte) |
| `character_items` / `character_attacks` | équipement (quantité, équipé) ; lignes « Attaques et incantations » telles qu'écrites |
| `character_features` | capacités et traits du personnage (liés à `features`) |
| `classes`, `races`, `backgrounds`, `items`, `features` | catalogues partagés : saisis une fois, réutilisés par tous les personnages |

Seul ce que le joueur écrit est enregistré. Modificateurs, maîtrise, sauvegardes, compétences, Perception passive,
DD et attaque des sorts sont **calculés** (`getCharacter` dans `electron/db.ts`). Un bonus spécial (expertise,
objet magique…) va dans `characters.bonuses`, ex. `{"initiative": 1, "skill:stealth": 2}`.

Les champs écrits entre crochets ou accolades (`speed`, `skills`, `actions`…) sont du **JSON**.
Exemple : `[{"name": "Morsure", "desc": "..."}]`.
Les vitesses sont en **mètres**. Les modificateurs (+2 pour 14) ne sont pas stockés : ils sont calculés.

### La visualiser
1. Installe **DB Browser for SQLite** (gratuit) : https://sqlitebrowser.org/dl/ (version Windows).
2. *Ouvrir une base de données* → `%APPDATA%\jdr-table\campagne.db`. Tape ce chemin dans la barre d'adresse de la fenêtre.
3. Onglet **Parcourir les données** : choisis la table (`creatures`, `tokens`…).
4. Onglet **Exécuter le SQL** pour poser des questions, par exemple :
   ```sql
   SELECT name, cr, ac, hp_max FROM creatures ORDER BY name;
   SELECT t.name, t.hp_current, s.name AS scene FROM tokens t JOIN scenes s ON s.id = t.scene_id;
   ```

⚠️ Pendant que l'appli tourne, regarde seulement. Pour **modifier** à la main : ferme l'appli,
modifie, clique **Écrire les modifications** (Ctrl+S), puis relance l'appli.

### Faire évoluer le schéma
Ajoute une entrée à la fin de `MIGRATIONS` dans `electron/db.ts` (ex. `ALTER TABLE creatures ADD COLUMN ...`).
Ne modifie jamais une migration existante. L'appli applique les nouvelles migrations au lancement.
