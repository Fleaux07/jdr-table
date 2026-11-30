---
name: regles-dd2024
description: Règles de D&D 2024 d'après le Manuel des joueurs VF (PDF scanné, un fichier par page). À utiliser pour TOUTE question de règle D&D (sorts, combat, états, actions, jets, PV, repos, classes, espèces, historiques, dons, équipement) et AVANT d'implémenter ou de modifier une règle dans l'appli. Lit la page du livre au lieu de répondre de mémoire.
---

# Règles D&D 2024 : Manuel des joueurs (VF)

Source unique : le Manuel des joueurs 2024, un fichier par page :
`C:\Users\romai\Documents\JDR\regles_dnd5e\mdj2024\pNNN.pdf`
NNN = numéro de page **imprimé** sur 3 chiffres : p. 27 → `p027.pdf`, p. 364 → `p364.pdf`.
Le fichier porte le numéro du livre : aucun calcul. Le PDF est un scan : il faut l'ouvrir avec Read (pas de grep possible dedans).

## Règle d'or : rien de mémoire

Les souvenirs de D&D mélangent les éditions 2014 et 2024 et se trompent sur les détails. Donc :

1. **Aucune règle sans page lue.** Chaque affirmation de règle vient d'une page ouverte avec Read dans cette
   conversation. Si la conversation a été résumée depuis, relire la page.
2. **Citer la page** de chaque règle utilisée : « (MdJ 2024 p. 364) ».
3. **Reformuler fidèlement**, sans arrondir, compléter ni « améliorer ». Mot pour mot seulement pour une courte
   expression quand le mot exact compte.
4. **Le livre ne tranche pas ?** Le dire. Toute déduction est écrite « Interprétation (pas dans le livre) : … »
   et c'est le MJ qui décide.
5. **Page illisible, entrée introuvable ?** Le dire et s'arrêter. Ne jamais deviner un numéro de page, un dé,
   une portée ou une durée.
6. **Une seule édition.** Jamais le Guide du maître (même dossier, édition 2014) ni le SRD 5.1, sauf demande
   explicite. Les créatures de `electron/seed.ts` viennent du SRD 5.1 (2014) : le signaler si une règle 2024
   les contredit.
7. **Règles maison** : `regles-maison.md` dans ce dossier, s'il existe, passe avant le livre. Le dire à chaque
   fois qu'une règle maison s'applique.

## Trouver la page

1. **Raccourcis** : Grep le mot dans `index.md` (ce dossier), insensible à la casse. Avec les accents, ou un
   morceau sans accent (`tourdi` pour Étourdi). Ne lire `index.md` en entier que si le Grep ne donne rien.
2. **Sinon, l'index du livre** (alphabétique ; les sorts y sont en italique : « boule de feu, sort, 250 »).
   Ouvrir la seule page qui couvre le mot :

   | Fichier | De | À |
   |---|---|---|
   | p378 | 0 point de vie | Caractéristiques de jet d'attaque |
   | p379 | Carcères | dégâts de foudre |
   | p380 | dégâts de froid | Focaliseurs druidiques |
   | p381 | Foncer | Manifestation occulte |
   | p382 | Manifestations de l'ordre | présence royale de Yolane |
   | p383 | Présent des profondeurs | supérieur (Abri) |
   | p384 | surprise | zone de vérité |

3. **Lire jusqu'au titre suivant, pas seulement la page indiquée.** Une section (classe, sous-classe, aptitude,
   sort, entrée du glossaire) se termine au titre suivant de même niveau. Tant que ce titre n'est pas vu, ouvrir
   la page suivante : la fin d'une aptitude peut être en haut de la page d'après, même à côté d'une illustration
   (ex. Survivant du Champion : p. 107, suite p. 108). Page sans texte (illustration d'ouverture) : lire la
   suivante. Suivre un « Lire aussi » seulement s'il change la réponse.
4. **Deux pages pour un terme** (ex. « Coup critique, 27, 364 ») : la page de 360 à 377 est l'entrée du glossaire
   de règles ; l'autre l'explique dans le chapitre. Lire celle qui répond ; les deux en cas de doute.
5. **Vérifier que c'est la bonne page** : le titre ou le nom du sort lu doit être celui cherché. Sinon, le dire.

## Dans le code de l'appli

- Avant d'implémenter ou de modifier une règle (dégâts, DD, emplacements, états, portée…), lire la page.
- Mettre un commentaire `// MdJ 2024 p. N` à côté du code qui applique la règle, pour pouvoir vérifier.
- Si le code ou les données existantes (ex. un sort dans la base) contredisent la page : le signaler à
  l'utilisateur avant de changer quoi que ce soit.
