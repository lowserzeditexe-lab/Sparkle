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

> [!NOTE]
> Le réglage **Animer le fondu** est disponible sur la branche `main`. Il ne figure pas dans la release Sparkle 1.2.6. Pour l’essayer, utilise le [plugin de la branche principale](https://raw.githubusercontent.com/lowserzeditexe-lab/Sparkle/main/windows/payload/AutoQuest.plugin.js) à l’étape 1.

Déplie **Affichage** pour retrouver les quatre options de masquage. Le compteur indique combien sont actives.

| Option | Effet |
| :--- | :--- |
| Thèmes | Une ou plusieurs couleurs parmi Obsidienne (par défaut), Lapis-lazuli, Améthyste et Écarlate. |
| Fondu | Mélange au moins deux couleurs dans leur ordre de sélection. |
| Animer le fondu | Désactive cette option pour conserver un dégradé fixe. Active-la pour alterner les couleurs en mode **Uniforme** ou **Directionnel**. |
| Direction | Choisis une des huit flèches pour orienter le dégradé fixe ou la vague animée. |
| Durée | Règle la transition de 0,5 à 6 secondes sans recommencer le cycle. |
| Animations | **Curseur** active les effets de survol et de clic. **Animé** fait bouger les lignes en continu. |
| Compagnon AutoQuest | Affiche l’étoile dans la barre d’outils ou en bas à droite. Clique dessus pour voir les commandes et le suivi depuis un salon. |
| Lancement automatique | Accepte et lance les quêtes compatibles en arrière-plan. |
| Quêtes simultanées | Choisis de 1 à 10 quêtes, avec au maximum un jeu PC et un stream à la fois. |
| Ordre des quêtes | Place les quêtes à terminer ou les récompenses à réclamer en tête, ou garde l’ordre de Discord. |
| Masquer les publicités | Retire les encarts promotionnels au-dessus des quêtes. |
| Masquer les quêtes Xbox | Conserve les quêtes qui offrent aussi une autre tâche compatible. |
| Masquer les quêtes non prises en charge | Masque aussi les quêtes sans méthode automatique. Les récompenses à réclamer restent visibles. |
| Masquer les quêtes déjà récupérées | Masque les récompenses déjà réclamées. |
| Notifications | Signale les nouvelles quêtes. |
| Vérification automatique | Recherche les mises à jour au démarrage et toutes les six heures. L’installation se fait après ton clic. |

### Dégradé fixe

![Bannière en dégradé fixe Lapis-lazuli, Améthyste et Écarlate](../../docs/autoquest-gradient.png)

Dans **Thèmes**, sélectionne plusieurs couleurs et active **Fondu**. Désactive **Animer le fondu**, puis choisis la direction. Les lignes du fond peuvent toujours bouger ou réagir au clic. Pour les immobiliser, désactive aussi **Animé** et **Curseur** dans **Animations**.

## Mises à jour

Depuis la version 1.25.1, le bouton à gauche de la roue dentée vérifie les mises à jour. Quand il devient vert, clique dessus pour installer la version proposée.

À partir de la version 1.25.0, **Vérifier les mises à jour** fonctionne même si la vérification automatique est désactivée. AutoQuest consulte la dernière release stable de Sparkle et compare la version inscrite dans le fichier du plugin. Les deux numéros de version sont indépendants.

Choisis **Installer** dans les réglages ou **Mettre à jour** dans la notification. Le fichier est contrôlé avec l’empreinte SHA-256 de GitHub avant remplacement. Pour revenir à la version précédente, ferme Discord, déplace le fichier actuel hors du dossier des plugins et renomme `AutoQuest.plugin.js.bak` en `AutoQuest.plugin.js`.

## Dépannage

**La bannière n’apparaît pas** — Vérifie que le plugin est activé dans BD Plugins, puis recharge Discord. Les changements de l’interface de Discord peuvent affecter l’intégration.

**Une récompense reste en attente** — Ouvre la carte dans Discord et termine les vérifications demandées. En cas de limitation, attends le délai indiqué.

Pour signaler un problème, ouvre une issue en précisant la version et les étapes de reproduction. Retire les identifiants, jetons et données personnelles des captures et journaux.

---

**999none** · Inspiré du script de quêtes d’aamiaa. Lettrage AutoQuest tracé à partir de Coolvetica Regular de Typodermic Fonts.
