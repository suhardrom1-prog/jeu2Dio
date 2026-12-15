# 🎒 Version portable (clé USB)

Le jeu est une petite application **Node.js** : un mini-serveur qui tourne sur ta
machine et à qui ton navigateur se connecte. Voici comment le mettre sur une clé USB
pour y jouer **sans internet et sans installation**.

## 📦 Ce qu'il faut sur la clé

1. **Le dossier du jeu** (tout le repo, avec `node_modules` inclus).
2. **Node.js en version portable**, dans le dossier `portable/` :

### Windows
- Va sur https://nodejs.org/fr/download → catégorie **Windows Binary (.zip)** (pas l'installeur !)
- Extrayez le zip dans `portable/node` de façon à avoir :
  ```
  clé/
  └── jeu2Dio/
      ├── client/
      ├── server/
      ├── shared/
      ├── node_modules/
      └── portable/
          └── node/
              └── node.exe
  ```

### Mac / Linux / Chromebook (avec Linux activé)
- https://nodejs.org/fr/download → **macOS Binary (.tar.gz)** ou **Linux Binary (.tar.xz)**
- Extrayez dans `portable/node` de façon à avoir `portable/node/bin/node`.
- Sur Chromebook : ça marche seulement **dans l'environnement Linux (Crostini)**,
  et la clé USB doit être montée avec le partage Linux activé (clic droit sur la
  clé → "Partager avec Linux").

## ▶️ Lancer le jeu

- **Windows** : double-clic sur `portable/start-windows.bat`
- **Linux** : `sh portable/start-linux.sh`
- **Mac** : `sh portable/start-linux.sh`

Le navigateur s'ouvre tout seul sur **http://localhost:3000**. Pour arrêter :
ferme la fenêtre noire du serveur (ou Ctrl+C dans le terminal).

## ⚠️ Notes

- Le jeu est **local** : tu joues seul contre les bots (c'est déjà le cas,
  le serveur ne gère qu'une partie à la fois sur ta machine).
- Les fichiers de la clé doivent rester **inscriptibles** (pas en lecture seule),
  Node écrit rien d'important mais le cache npm peut en avoir besoin.
- Pas besoin d'internet une fois Node téléchargé.
