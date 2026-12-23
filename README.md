<div align="center">

<img src="docs/banner.png" width="100%" alt="Sparkle">

**Une suite de plugins pour Discord, à commencer par AutoQuest.**

[![Télécharger Sparkle pour Windows](https://img.shields.io/badge/Télécharger_Sparkle-Windows_x64-ade6c2?style=for-the-badge&labelColor=202020)](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest/download/Sparkle.-.Installer.exe)
[![Release](https://img.shields.io/github/v/release/lowserzeditexe-lab/Sparkle?style=for-the-badge&color=dddddd&labelColor=202020)](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest)

[La suite](#la-suite-sparkle)　·　[AutoQuest](#autoquest)　·　[Thèmes](#thèmes-et-animations)　·　[Installation](#installation)　·　[Compatibilité](#compatibilité)　·　[Développement](#développement)

</div>

## La suite Sparkle

Sparkle réunit des plugins qui ajoutent des fonctions directement aux écrans de Discord. Le premier, **AutoQuest**, transforme la page Quêtes en tableau de suivi. Tu y retrouves les objectifs en cours, les quêtes en attente et les récompenses disponibles.

**Aujourd’hui**, [Sparkle Installer 1.2.6](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest) détecte ton client Windows et installe AutoQuest 1.27.0 avec BDVencord ou BetterDiscord. Si le moteur sélectionné est déjà présent, laisse AutoQuest coché pour mettre à jour le plugin seul. Tu peux aussi installer AutoQuest manuellement.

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

La roue dentée ouvre les réglages. Déplie **Affichage** pour gérer les quatre filtres. Le compteur indique combien sont actifs.

[Guide et réglages](plugins/autoquest/README.md) · [Historique du plugin](plugins/autoquest/CHANGELOG.md) · [Télécharger AutoQuest seul](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest/download/AutoQuest.plugin.js)

### Compagnon

Clique sur l’étoile ✦ de la barre d’outils pour ouvrir le compagnon depuis un salon. Si la barre est absente, l’étoile se place en bas à droite. Le compagnon affiche les mêmes compteurs et commandes que la page Quêtes. Ferme-le avec **Échap**, un clic à l’extérieur ou un second clic sur l’étoile.

Sur la page Quêtes, la bannière remplace le compagnon. Pour masquer l’étoile partout, désactive **Compagnon AutoQuest** dans les réglages.

<p align="center"><img src="docs/amethyst.png" width="43%" alt="Compagnon Améthyste">　<img src="docs/scarlet.png" width="43%" alt="Compagnon Écarlate"></p>

### Thèmes et animations

![Bannière AutoQuest avec un dégradé fixe de gauche à droite, du bleu Lapis-lazuli au rouge Écarlate en passant par Améthyste](docs/autoquest-gradient.png)

> [!NOTE]
> Le dégradé fixe et la synchronisation étendue des commandes sont disponibles sur la branche `main`. La [version publiée 1.2.6](https://github.com/lowserzeditexe-lab/Sparkle/releases/tag/v1.2.6) propose déjà les fondus animés. [Télécharger le plugin de la branche principale](https://raw.githubusercontent.com/lowserzeditexe-lab/Sparkle/main/windows/payload/AutoQuest.plugin.js).

Pour reproduire la bannière ci-dessus, ouvre **Réglages → Thèmes**. Sélectionne **Lapis-lazuli**, **Améthyste** puis **Écarlate**, sans autre couleur. Active **Fondu**, désactive **Animer le fondu** et choisis **Droite →**.

| Rendu souhaité | Réglages |
| --- | --- |
| Couleur unique | Garde une seule couleur, par exemple **Obsidienne**. |
| Dégradé fixe | Sélectionne plusieurs couleurs, active **Fondu**, puis désactive **Animer le fondu**. Choisis l’une des huit directions. |
| Fondu uniforme | Active les deux interrupteurs et choisis **Uniforme**. Toutes les couleurs changent au même rythme. |
| Fondu directionnel | Active les deux interrupteurs et choisis **Directionnel**. La vague suit la flèche sélectionnée. |

La durée d’un fondu animé se règle de **0,5 à 6 secondes**. Les boutons, les curseurs, les bordures, les lignes du fond, la barre de défilement et l’étoile du compagnon suivent la transition. Les pastilles du sélecteur gardent leur couleur pour rester identifiables.

Dans **Animations**, **Curseur** active les réactions au survol et au clic. **Animé** fait bouger les lignes en continu. Pour un affichage entièrement immobile, désactive ces deux options ainsi que **Animer le fondu**.

## Installation

**Mise à jour avec Sparkle** · Si Discord est ouvert, **Mettre à jour** le ferme puis le relance automatiquement. Les appels et les diffusions en cours seront coupés. Si Discord reste en arrière-plan, Sparkle termine les processus de cette installation après trois secondes. Si Discord était fermé, il reste fermé.

1. Télécharge [Sparkle - Installer.exe](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest/download/Sparkle.-.Installer.exe) et, pour une première installation, quitte ton client depuis la zone de notification Windows.
2. Ouvre Sparkle, clique sur **Installer** et vérifie le chemin du client. Pour une installation portable, utilise **Localiser un client…** et sélectionne son fichier `.exe`.
3. Choisis **BDVencord** ou **BetterDiscord** et coche **AutoQuest**. Pour une première installation de BetterDiscord, sélectionne le même client dans [l’assistant officiel](https://github.com/BetterDiscord/Installer), puis ferme l’assistant. Sparkle vérifie la présence de BetterDiscord avant de copier le plugin.
4. Relance le client. Vérifie que le plugin est actif dans **BD Plugins** ou **BetterDiscord → Plugins**, puis ouvre **Quêtes**.

> [!NOTE]
> Le plugin est embarqué. L’installation d’un moteur nécessite une connexion à GitHub. Sparkle vérifie la taille et l’empreinte SHA-256 des fichiers téléchargés.

**Installation manuelle** · Si tu utilises déjà BDVencord ou BetterDiscord, tu peux aussi télécharger [AutoQuest.plugin.js](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest/download/AutoQuest.plugin.js) seul et le placer dans le dossier des plugins de ton moteur.

## Mises à jour d’AutoQuest

Dans la bannière **Quêtes**, clique sur les flèches circulaires à côté des réglages. Si une mise à jour est disponible, le bouton devient vert et permet de l’installer. La commande **Vérifier les mises à jour** reste accessible dans les réglages. La vérification automatique est activée par défaut au démarrage puis toutes les six heures. Si une version plus récente est disponible, choisis **Mettre à jour** dans la notification ou **Installer** dans les réglages quand tu es prêt.

Le plugin vérifie l’empreinte SHA-256 du fichier publié sur GitHub puis conserve la version précédente dans `AutoQuest.plugin.js.bak`. Recharge Discord si la nouvelle version n’apparaît pas. Cette commande met à jour uniquement AutoQuest.

## Compatibilité

| Client Windows | Détection | AutoQuest |
| :--- | :---: | :--- |
| Discord, PTB, Canary et Development | Oui | BDVencord ou BetterDiscord si l’édition est reconnue par l’assistant officiel |
| Vesktop installé ou portable | Oui | Avec BDVencord |
| Yapfast | Oui | Incompatible |

AutoQuest utilise BdApi. Aucune version native pour Vencord standard n’est disponible. Sur Discord, retire le moteur actuel avant de passer à BetterDiscord ou de le remplacer par BDVencord. Les éditions de Discord partagent habituellement le dossier des plugins du même moteur.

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

Désactive AutoQuest dans les réglages de ton moteur. Pour retirer BetterDiscord, utilise son assistant officiel. Pour restaurer un client configuré avec BDVencord, quitte-le et choisis **Désinstaller** dans Sparkle. Les plugins et les préférences sont conservés.

</details>

> [!WARNING]
> Projet indépendant de Discord. La modification du client et l’automatisation des quêtes peuvent entraîner des restrictions de compte. Les CAPTCHA restent manuels.

## Développement

| Composant | Contenu |
| --- | --- |
| [Sparkle Installer](windows/app) | Interface Electron, détection des clients et installation sous Windows |
| [Plugins de la suite](plugins) | Catalogue et organisation des plugins |
| [AutoQuest](plugins/autoquest) | Intégration JavaScript, moteur Rust compilé en WebAssembly, interface et tests |
| [Plugin embarqué](windows/payload/AutoQuest.plugin.js) | Fichier intégré à la prochaine compilation de l’installeur |

Pour compiler et tester AutoQuest, suis le [guide de compilation](plugins/autoquest/docs/BUILD.md). Les versions du plugin et de l’installeur évoluent indépendamment.

Pour ouvrir Sparkle Installer depuis les sources, lance `npx electron@31.7.7 windows/app` à la racine du dépôt. Les actions d’installation modifient le client sélectionné. Les dossiers `desktop`, `frontend` et `backend` appartiennent à l’ancienne version.

[Signaler un problème](https://github.com/lowserzeditexe-lab/Sparkle/issues/new) · [Toutes les versions](https://github.com/lowserzeditexe-lab/Sparkle/releases)

Merci aux projets [Vencord](https://github.com/Vendicated/Vencord) et [BDVencord](https://github.com/TheLazySquid/BDVencord), à 999none pour AutoQuest et à aamiaa pour le script d’origine. Police [Instrument Sans](windows/app/ui/LICENSE).
