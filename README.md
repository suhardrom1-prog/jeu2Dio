# 🧬 Symbiose.io

Jeu 2D io où tu incarnes un organisme bioluminescent dans une gigantesque boîte de Pétri.
Mange, absorbe des essences de pouvoir, mute, et devours tes adversaires — bots ou humains.

## Lancer le jeu

```bash
npm install
npm start
```

Puis ouvre **http://localhost:3000** dans ton navigateur.

## Le concept

- **Organisme vivant** : blob translucide avec noyau pulsant, cils animés et œil directionnel.
  Chaque pouvoir absorbe un **orbe en orbite** autour de ton corps : ton apparence reflète ton build.
- **Map "La Boîte de Pétri"** : 5 biomes concentriques, chacun avec sa nourriture, son ambiance et son pouvoir exclusif :

| Zone | Pouvoir exclusif | Danger |
|---|---|---|
| 🟢 La Bordure (extérieur) | Vitesse | Aucun (spawn) |
| 🪸 Récif de Corail | Camouflage | camouflage des autres |
| 🌋 Fosse Thermale | Épines | le plus agressif |
| ❄️ Glacier Gelé | Régénération | |
| ⚡ Le Noyau (centre) | Tous, plus puissants | Zone elite, XP x4 |

- **Pouvoirs cumulables** : chaque essence absorbée progresse vers le palier suivant (I → V).
  À chaque palier, choisis entre **2 modificateurs** pour spécialiser ton build.
- **Bots adaptatifs** : 4 niveaux de difficulté (Facile → Cauchemar). Leur puissance
  monte avec la tienne : le jeu reste tendu, que tu joues 5 minutes ou 3 heures.

## Contrôles

- **Souris** : direction
- **Clic gauche (maintenu)** : tir de masse — éjecte un sac de masse vers le curseur
  (dès 100 🧬, coûte ~3 % de ta masse, recharge 0,45 s). L'ennemi touché perd de la
  masse ; un tir qui rate retombe en orbes de nourriture récupérables.
- **Espace** : Impulsion (si le modificateur "Impulsion" est choisi)

## Structure

```
shared/     constantes communes (biomes, pouvoirs, difficultés)
server/     simulation autoritaire (Node.js + ws) : map, combat, IA des bots
client/     rendu Canvas 2D, animations, particules, audio synthétisé, UI
```
