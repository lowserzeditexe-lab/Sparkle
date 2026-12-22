<div align="center">

<img src="docs/banner.png" width="100%" alt="Sparkle">

**Une suite de plugins pour Discord, à commencer par AutoQuest.**

[![Télécharger Sparkle pour Windows](https://img.shields.io/badge/Télécharger_Sparkle-Windows_x64-ade6c2?style=for-the-badge&labelColor=202020)](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest/download/Sparkle.-.Installer.exe)
[![Release](https://img.shields.io/github/v/release/lowserzeditexe-lab/Sparkle?style=for-the-badge&color=dddddd&labelColor=202020)](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest)

[La suite](#la-suite-sparkle)　·　[AutoQuest](#autoquest)　·　[Installation](#installation)　·　[Compatibilité](#compatibilité)　·　[Développement](#développement)

</div>

## La suite Sparkle

Sparkle réunit des plugins qui ajoutent des fonctions directement aux écrans de Discord. Le premier, **AutoQuest**, transforme la page Quêtes en tableau de suivi. Tu y retrouves les objectifs en cours, les quêtes en attente et les récompenses disponibles.

**Aujourd’hui**, [Sparkle Installer 1.2.2](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest) détecte ton client Windows et installe AutoQuest 1.24.1 avec BDVencord. Si BDVencord est déjà présent, le mode **Plugin seul** conserve ton installation. Tu peux aussi installer AutoQuest manuellement.

<p align="center">
  <img src="docs/home.png" width="48%" alt="Clients détectés par Sparkle Installer">
  <img src="docs/setup.png" width="48%" alt="Sélection du client et du mode Plugin seul">
</p>

### Le futur client Sparkle

L’objectif est de proposer un **client de bureau pour Discord** qui embarquera AutoQuest et les prochains plugins de la suite. Ils seront disponibles dès l’ouverture du client, sans avoir à copier chaque fichier séparément. Ce client est encore à l’état de projet. Le téléchargement actuel est l’installeur pour les clients existants.

## AutoQuest

![Bannière AutoQuest avec les commandes de lancement et de réclamation et le suivi des quêtes](docs/autoquest.png)

Dans **Quêtes**, clique sur **Tout lancer** pour démarrer les quêtes compatibles. La bannière indique combien sont en cours, combien attendent une place et combien de récompenses tu peux réclamer. Le bouton **Réclamer les récompenses** regroupe les demandes disponibles.

- **Rythme** · Lance les quêtes à la demande ou active le lancement automatique. Choisis de 1 à 10 quêtes simultanées, avec au maximum un jeu PC et une diffusion à la fois.
- **Affichage** · Place en tête les objectifs à terminer ou les récompenses à récupérer. Tu peux masquer les publicités, les quêtes incompatibles et celles déjà réclamées.
- **Suivi manuel** · Sur Xbox et PlayStation, joue sur la console liée à ton compte. Pour un succès dans une activité, réalise l’objectif demandé. AutoQuest affiche la progression confirmée par Discord.

La roue dentée de la bannière et **BD Plugins** ouvrent les mêmes réglages.

[Guide et réglages](plugins/autoquest/README.md) · [Historique du plugin](plugins/autoquest/CHANGELOG.md) · [Télécharger AutoQuest seul](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest/download/AutoQuest.plugin.js)

## Installation

1. Télécharge [Sparkle - Installer.exe](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest/download/Sparkle.-.Installer.exe) et quitte complètement ton client depuis la zone de notification Windows.
2. Ouvre Sparkle, clique sur **Installer** et vérifie le chemin du client. Pour une installation portable, utilise **Localiser un client…** et sélectionne son fichier `.exe`.
3. Choisis **BDVencord** et coche **AutoQuest**. Si BDVencord est déjà détecté, laisse **Plugin seul** sélectionné.
4. Confirme, puis relance le client et ouvre **Quêtes**. Les réglages sont aussi disponibles dans **BD Plugins**.

> [!NOTE]
> Le plugin est embarqué. L’installation d’un moteur nécessite une connexion à GitHub. Sparkle vérifie la taille et l’empreinte SHA-256 des fichiers téléchargés.

**Installation manuelle** · Si tu utilises déjà BDVencord, tu peux aussi télécharger [AutoQuest.plugin.js](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest/download/AutoQuest.plugin.js) seul et le placer dans le dossier ouvert depuis **BD Plugins → Open Plugin Folder**.

## Compatibilité

| Client Windows | Détection | AutoQuest |
| :--- | :---: | :--- |
| Discord, PTB, Canary et Development | Oui | Avec BDVencord |
| Vesktop installé ou portable | Oui | Avec BDVencord |
| Yapfast | Oui | Incompatible |

Vencord standard peut être installé seul. Pour charger le fichier `.plugin.js`, choisis BDVencord. Les éditions de Discord partagent habituellement le même dossier de plugins.

## Questions fréquentes

<details>
<summary><b>Comment vérifier le téléchargement ?</b></summary>

L’exécutable Windows est non signé. Compare l’empreinte SHA-256 indiquée dans les [notes de version](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest) avec le résultat de cette commande PowerShell dans le dossier du téléchargement.

```powershell
Get-FileHash .\Sparkle.-.Installer.exe -Algorithm SHA256
```

</details>

<details>
<summary><b>Comment revenir à ma configuration précédente ?</b></summary>

Pour désactiver uniquement AutoQuest, ouvre **BD Plugins**. Pour restaurer le client, quitte-le, ouvre Sparkle et choisis **Désinstaller**. Les fichiers de plugins et les préférences sont conservés.

</details>

> [!WARNING]
> Projet indépendant de Discord. La modification du client et l’automatisation des quêtes peuvent entraîner des restrictions de compte. Les CAPTCHA restent manuels.

## Développement

| Composant | Contenu |
| --- | --- |
| [Sparkle Installer](windows/app) | Interface Electron, détection des clients et installation sous Windows |
| [Plugins de la suite](plugins) | Catalogue et organisation des plugins |
| [AutoQuest](plugins/autoquest) | Intégration JavaScript, moteur Rust compilé en WebAssembly, interface et tests |
| [Plugin embarqué](windows/payload/AutoQuest.plugin.js) | Fichier distribué avec l’installeur |

Pour compiler et tester AutoQuest, suis le [guide de compilation](plugins/autoquest/docs/BUILD.md). Les versions du plugin et de l’installeur évoluent indépendamment.

Pour ouvrir Sparkle Installer depuis les sources, lance `npx electron@31.7.7 windows/app` à la racine du dépôt. Les actions d’installation modifient le client sélectionné. Les dossiers `desktop`, `frontend` et `backend` appartiennent à l’ancienne version.

[Signaler un problème](https://github.com/lowserzeditexe-lab/Sparkle/issues/new) · [Toutes les versions](https://github.com/lowserzeditexe-lab/Sparkle/releases)

Merci aux projets [Vencord](https://github.com/Vendicated/Vencord) et [BDVencord](https://github.com/TheLazySquid/BDVencord), à 999none pour AutoQuest et à aamiaa pour le script d’origine. Police [Instrument Sans](windows/app/ui/LICENSE).
