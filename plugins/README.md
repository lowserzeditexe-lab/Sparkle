# Plugins de Sparkle

[← Présentation de Sparkle](../README.md)

Chaque plugin dispose de son propre dossier, de ses sources, de ses tests et de son historique de versions. Le numéro de version de Sparkle Installer est indépendant de celui des plugins.

| Plugin | Version | Fonction | Disponibilité |
| --- | --- | --- | --- |
| [AutoQuest](autoquest) | 1.25.1 | Lancement, suivi et réclamation des récompenses depuis la page Quêtes | [Inclus dans Sparkle Installer](../windows/payload/AutoQuest.plugin.js) ou [téléchargement séparé](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest/download/AutoQuest.plugin.js) |

## Ajouter un plugin à la suite

Crée un dossier dans `plugins/` avec un README qui décrit le fonctionnement, les clients compatibles et les étapes de test. Ajoute une ligne au catalogue lorsque le plugin est disponible. L’installeur actuel gère uniquement AutoQuest. L’ajout d’un dossier ne déclenche aucune installation.
