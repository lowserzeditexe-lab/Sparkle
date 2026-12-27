<div align="center">

<img src="docs/banner.png" width="100%" alt="Sparkle">

**Client de bureau léger pour Discord et suite de plugins (AutoQuest intégré).**

[![Télécharger Sparkle (Windows x64)](https://img.shields.io/badge/Télécharger_Sparkle-Windows_x64-ade6c2?style=for-the-badge&labelColor=202020)](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest/download/Sparkle-Setup.exe)
[![Release](https://img.shields.io/github/v/release/lowserzeditexe-lab/Sparkle?style=for-the-badge&color=dddddd&labelColor=202020)](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest)

[Le client Sparkle](#le-client-de-bureau-sparkle)　·　[AutoQuest](#autoquest)　·　[Thèmes](#thèmes-et-animations)　·　[Installation](#installation)　·　[Compatibilité](#compatibilité)　·　[Développement](#développement)

</div>

## Le client de bureau Sparkle

**Sparkle `0.1.88`** est un client de bureau autonome pour Discord propulsé par un moteur natif **Rust + WebView2** et **BDVencord**, qui intègre **AutoQuest `1.27.1`**, **BetterAnimations `2.1.15`** et les thèmes Sparkle dès l’ouverture, tout en conservant votre profil existant (`%APPDATA%\SparkleClient`).

![Aperçu du client Sparkle 0.1.88 (session de démonstration)](docs/client-preview.png)

<p align="center">
  <img src="docs/client-settings.png" width="100%" alt="Paramètres du client Sparkle : thèmes, Mode éco, accélération GPU et bloqueur de publicités">
</p>

- **Ultra-léger et rapide** : moteur natif **Rust + WebView2** (~**3,6 Mo** pour l’installateur), empreinte mémoire **< 500 Mo de RAM** (~401 Mo en mémoire privée / ~41 Mo en Working Set après stabilisation), **Mode éco** et purge mémoire automatique.
- **Thèmes et animations intégrés** : **BetterAnimations `2.1.15`** intégré nativement, thèmes Obsidienne, Lapis-lazuli, Améthyste et Écarlate synchronisés avec les barres de défilement et le splash screen, dégradés fixes ou animés, fond animé et prise en charge complète des thèmes `theme.css`.
- **Navigation intégrée « Liens dans Sparkle »** : ouvre les liens directement dans le client en session InPrivate avec **bloqueur de publicités** et protection SSRF.
- **Confort Windows & mises à jour** : raccourcis en français, icône dans la zone de notification, badge de notifications, lancement automatique configurable dans **Paramètres → Sparkle** et mises à jour automatiques vérifiées par SHA-512 via GitHub Releases.

## AutoQuest

![Bannière AutoQuest avec les commandes de lancement et de réclamation et le suivi des quêtes](docs/autoquest.png)

Dans **Quêtes**, clique sur **Tout lancer** pour démarrer les quêtes compatibles. La bannière indique combien sont en cours, combien attendent une place et combien de récompenses tu peux réclamer. Le bouton **Réclamer les récompenses** regroupe les demandes disponibles.

- **Rythme** · Lance les quêtes à la demande ou active le lancement automatique. Choisis de 1 à 10 quêtes simultanées, avec au maximum un jeu PC et une diffusion à la fois.
- **Affichage** · Place en tête les objectifs à terminer ou les récompenses à récupérer. Tu peux masquer les publicités, les quêtes incompatibles et celles déjà réclamées.
- **Suivi manuel** · Sur Xbox et PlayStation, joue sur la console liée à ton compte. Pour un succès dans une activité, réalise l’objectif demandé. AutoQuest affiche la progression confirmée par Discord.

La roue dentée ouvre les réglages. Déplie **Affichage** pour gérer les quatre filtres. Le compteur indique combien sont actifs.

[Guide et réglages](plugins/autoquest/README.md) · [Historique du plugin](plugins/autoquest/CHANGELOG.md) · [Télécharger AutoQuest seul](https://github.com/lowserzeditexe-lab/Sparkle/releases/download/v0.1.87/AutoQuest.plugin.js)

### Compagnon

Clique sur l’étoile ✦ de la barre d’outils pour ouvrir le compagnon depuis un salon. Si la barre est absente, l’étoile se place en bas à droite. Le compagnon affiche les mêmes compteurs et commandes que la page Quêtes. Ferme-le avec **Échap**, un clic à l’extérieur ou un second clic sur l’étoile.

Sur la page Quêtes, la bannière remplace le compagnon. Pour masquer l’étoile partout, désactive **Compagnon AutoQuest** dans les réglages.

<p align="center"><img src="docs/amethyst.png" width="43%" alt="Compagnon Améthyste">　<img src="docs/scarlet.png" width="43%" alt="Compagnon Écarlate"></p>

### Thèmes et animations

![Bannière AutoQuest avec un dégradé fixe de gauche à droite, du bleu Lapis-lazuli au rouge Écarlate en passant par Améthyste](docs/autoquest-gradient.png)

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

1. Télécharge et exécute [Sparkle-Setup.exe](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest/download/Sparkle-Setup.exe) pour installer **Sparkle `0.1.88`** (Windows x64, ~3,6 Mo).
2. Lance **Sparkle**, connecte-toi à ton compte Discord et ouvre **Paramètres → Sparkle** pour personnaliser le thème, le Mode éco, **BetterAnimations** et **AutoQuest** (déjà intégrés).

**Installation manuelle d’AutoQuest** · Si tu utilises déjà BDVencord ou BetterDiscord sur un autre client, tu peux télécharger [AutoQuest.plugin.js](https://github.com/lowserzeditexe-lab/Sparkle/releases/download/v0.1.87/AutoQuest.plugin.js) seul et le placer dans le dossier des plugins de ton moteur.

## Mises à jour d’AutoQuest

Dans la bannière **Quêtes**, clique sur les flèches circulaires à côté des réglages. Si une mise à jour est disponible, le bouton devient vert et permet de l’installer. La commande **Vérifier les mises à jour** reste accessible dans les réglages. La vérification automatique est activée par défaut au démarrage puis toutes les six heures. Si une version plus récente est disponible, choisis **Mettre à jour** dans la notification ou **Installer** dans les réglages quand tu es prêt.

Le plugin vérifie l’empreinte SHA-256 du fichier publié sur GitHub puis conserve la version précédente dans `AutoQuest.plugin.js.bak`. Recharge Discord si la nouvelle version n’apparaît pas. Cette commande met à jour uniquement AutoQuest.

## Compatibilité

| Client Windows | Moteur | AutoQuest |
| :--- | :---: | :--- |
| **Sparkle (Windows x64)** | Natif (Rust + WebView2) | Intégré dès l’installation avec BDVencord, BetterAnimations, thèmes et Mode éco |
| Discord classique, PTB, Canary et Development | BDVencord / BetterDiscord | Installation manuelle via `AutoQuest.plugin.js` |
| Vesktop installé ou portable | BDVencord | Installation manuelle via `AutoQuest.plugin.js` |
| Yapfast | — | Incompatible |

AutoQuest utilise BdApi. Aucune version native pour Vencord standard n’est disponible.

## Questions fréquentes

<details>
<summary><b>Comment vérifier le téléchargement ?</b></summary>

L’exécutable Windows est non signé. Compare l’empreinte SHA-512 indiquée dans `latest.yml` sur les [notes de version](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest) avec le résultat de cette commande PowerShell dans le dossier du téléchargement.

```powershell
Get-FileHash .\Sparkle-Setup.exe -Algorithm SHA512
```

</details>

<details>
<summary><b>Comment revenir à ma configuration précédente ?</b></summary>

Sparkle utilise un profil séparé (`%APPDATA%\SparkleClient`) et peut être désinstallé depuis les paramètres Windows sans toucher à Discord. Sur Discord/Vesktop, désactive AutoQuest dans les réglages de ton moteur.

</details>

> [!WARNING]
> Projet indépendant de Discord. La modification du client et l’automatisation des quêtes peuvent entraîner des restrictions de compte. Les CAPTCHA restent manuels.

## Développement

| Composant | Contenu |
| --- | --- |
| [Plugins de la suite](plugins) | Catalogue et organisation des plugins |
| [AutoQuest](plugins/autoquest) | Intégration JavaScript, moteur Rust compilé en WebAssembly, interface et tests |
| [Plugin embarqué](windows/payload/AutoQuest.plugin.js) | Plugin inclus dans Sparkle 0.1.88 (Rust + WebView2) |

Pour compiler et tester AutoQuest, suis le [guide de compilation](plugins/autoquest/docs/BUILD.md). Les versions du plugin et du client évoluent indépendamment.

[Signaler un problème](https://github.com/lowserzeditexe-lab/Sparkle/issues/new) · [Toutes les versions](https://github.com/lowserzeditexe-lab/Sparkle/releases)

Merci aux projets [Vencord](https://github.com/Vendicated/Vencord), [Vesktop](https://github.com/Vencord/Vesktop) et [BDVencord](https://github.com/TheLazySquid/BDVencord), à 999none pour AutoQuest et à aamiaa pour le script d’origine. Police [Instrument Sans](windows/app/ui/LICENSE).
