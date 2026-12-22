# Compiler AutoQuest pour Sparkle

[← Guide AutoQuest](../README.md) · [Suite Sparkle](../../../README.md)

Utilise Node.js 24 et Rust avec Cargo et rustup. La version 1.24.1 a été vérifiée avec Rust 1.100.1 sous Windows x64. Depuis la racine du dépôt Sparkle, exécute les commandes suivantes.

```sh
cd plugins/autoquest
rustup target add wasm32-unknown-unknown
npm ci --ignore-scripts
npm run verify
npm run check:bundle
```

La commande `verify` compile [le moteur Rust](../src/lib.rs) en WebAssembly puis l’intègre au [module JavaScript](../host.js) avec les fichiers d’interface. Les tests utilisent des données simulées et couvrent le moteur Rust, le mode de secours JavaScript et l’interface. Aucun compte Discord n’est nécessaire.

Les fichiers produits dans ce dossier sont `AutoQuest.plugin.js` et `SHA256SUMS`. La commande `check:bundle` compare le plugin généré à celui de [Sparkle Installer](../../../windows/payload/AutoQuest.plugin.js) sans le modifier. Un autre compilateur Rust peut produire un binaire différent.

## Mettre à jour le plugin embarqué

1. Aligne les versions dans l’en-tête de `host.js`, dans `META` et dans `Cargo.toml`. Actualise `Cargo.lock` avec `cargo generate-lockfile`.
2. Depuis `plugins/autoquest`, exécute `npm run sync:bundle`. La commande recompile le plugin, lance les tests et copie le résultat dans `windows/payload` uniquement après leur réussite.
3. Vérifie les différences et mets à jour [le journal des versions](../CHANGELOG.md), [le catalogue](../../README.md) et les versions indiquées dans le README principal.
4. Reconstruis l’installeur avant de publier les deux fichiers. Une copie dans `windows/payload` ne modifie aucun exécutable déjà publié.

Le tag de la release désigne Sparkle. La variable facultative `AUTOQUEST_VERSION` permet de vérifier la version du plugin séparément.
