<div align="center">

<img src="docs/banner.png" width="100%" alt="Sparkle">

**Installe AutoQuest sur Discord ou Vesktop depuis une seule fenêtre.**

[![Télécharger Sparkle pour Windows](https://img.shields.io/badge/Télécharger_Sparkle-Windows_x64-ade6c2?style=for-the-badge&labelColor=202020)](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest/download/Sparkle.-.Installer.exe)
[![Release](https://img.shields.io/github/v/release/lowserzeditexe-lab/Sparkle?style=for-the-badge&color=dddddd&labelColor=202020)](https://github.com/lowserzeditexe-lab/Sparkle/releases/latest)

[Installation](#installation)　·　[Compatibilité](#compatibilité)　·　[Versions](https://github.com/lowserzeditexe-lab/Sparkle/releases)　·　[Signaler un problème](https://github.com/lowserzeditexe-lab/Sparkle/issues/new)

<img src="docs/home.png" width="48%" alt="Accueil de Sparkle avec les clients détectés"> <img src="docs/setup.png" width="48%" alt="Sélection du client et mise à jour du plugin seul">

</div>

Sparkle détecte les clients installés et reconnaît Vencord ou BDVencord. **AutoQuest 1.24.1 est inclus** dans Sparkle 1.2.2. Si tu utilises déjà BDVencord, tu peux mettre à jour le plugin en conservant ton moteur.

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

## Sources

La version publiée se trouve dans [windows/app](windows/app). Le [plugin intégré](windows/payload/AutoQuest.plugin.js) embarque son moteur Rust/WebAssembly. Les anciens dossiers `desktop`, `frontend` et `backend` correspondent à la version précédente. Utilise les fichiers joints aux **Releases** pour installer Sparkle.

Pour prévisualiser l’interface avec Node.js et npm depuis la racine du dépôt, lance `npx electron@31.7.7 windows/app`. Les actions d’installation modifient le client sélectionné.

Merci aux projets [Vencord](https://github.com/Vendicated/Vencord) et [BDVencord](https://github.com/TheLazySquid/BDVencord), à 999none pour AutoQuest et à aamiaa pour le script d’origine. Police [Instrument Sans](windows/app/ui/LICENSE).
