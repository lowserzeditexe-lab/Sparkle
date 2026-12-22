[← Suite Sparkle](../../README.md) · [Catalogue des plugins](../README.md)

# AutoQuest

![AutoQuest pour BDVencord](../../docs/autoquest.png)

<p align="center">
  <a href="#installation"><b>Installation</b></a>　 · 　<a href="#réglages">Réglages</a>　 · 　<a href="CHANGELOG.md">Versions</a>　 · 　<a href="docs/BUILD.md">Compilation</a>
</p>

AutoQuest ajoute les commandes **Tout lancer** et **Réclamer les récompenses** à la page Quêtes de Discord. Chaque carte indique sa progression. Un cercle barré orange signale les quêtes incompatibles.

> [!WARNING]
> Plugin indépendant de Discord. L’automatisation des quêtes peut entraîner des restrictions de compte. Les CAPTCHA restent manuels. Sur Xbox et PlayStation, lie ton compte et lance le jeu sur ta console. AutoQuest affiche la progression que Discord lui transmet.

## Installation

1. Télécharge [AutoQuest.plugin.js](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest/download/AutoQuest.plugin.js) depuis la dernière version de Sparkle. Si tu as déjà installé AutoQuest avec Sparkle, passe à l’étape 4.
2. Dans les paramètres de Discord, ouvre **BD Plugins** ou **BetterDiscord → Plugins**, puis **Open Plugin Folder**.
3. Copie le fichier dans ce dossier et active **AutoQuest**. Pour une mise à jour, remplace le fichier existant.
4. Ouvre **Quêtes**. La roue dentée de la bannière donne accès aux mêmes préférences que **BD Plugins**.

La version distribuée embarque le moteur Rust/WebAssembly. Aucun outil de compilation à installer pour l’utiliser.

## Réglages

| Option | Effet |
| :--- | :--- |
| Lancement automatique | Accepte et lance les quêtes compatibles en arrière-plan. |
| Quêtes simultanées | Choisis de 1 à 10 quêtes, avec au maximum un jeu PC et un stream à la fois. |
| Ordre des quêtes | Place les quêtes à terminer ou les récompenses à réclamer en tête, ou garde l’ordre de Discord. |
| Masquer les publicités | Retire les encarts promotionnels au-dessus des quêtes. |
| Masquer les quêtes Xbox | Conserve les quêtes qui offrent aussi une autre tâche compatible. |
| Masquer les quêtes non prises en charge | Masque aussi les quêtes sans méthode automatique. Les récompenses à réclamer restent visibles. |
| Masquer les quêtes déjà récupérées | Masque les récompenses déjà réclamées. |
| Notifications | Signale les nouvelles quêtes. |
| Mises à jour automatiques | Préférence enregistrée. La version 1.24.1 ne dispose pas de source de mise à jour. |

## Dépannage

**La bannière n’apparaît pas** — Vérifie que le plugin est activé dans BD Plugins, puis recharge Discord. Les changements de l’interface de Discord peuvent affecter l’intégration.

**Une récompense reste en attente** — Ouvre la carte dans Discord et termine les vérifications demandées. En cas de limitation, attends le délai indiqué.

Pour signaler un problème, ouvre une issue en précisant la version et les étapes de reproduction. Retire les identifiants, jetons et données personnelles des captures et journaux.

---

**999none** · Inspiré du script de quêtes d’aamiaa. Lettrage AutoQuest tracé à partir de Coolvetica Regular de Typodermic Fonts.
