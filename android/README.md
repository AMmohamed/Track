# Track pour Android (Google Play)

Appli Android « Trusted Web Activity » : elle affiche en plein écran le site
https://ammohamed.github.io/Track/ (mises à jour du site sans repasser par le Play Store),
plus un petit module d'alarmes pour que les rappels sonnent même appli fermée.

## Comment marchent les rappels
Quand le chauffeur appuie sur Conduite / Pause / Repos, enregistre un papier ou change de langue,
le site envoie la liste des prochains rappels à l'appli (lien `trackalarm://set?d=…`, voir
`app.js`, section « Appli Android »). `AlarmBridgeActivity` les programme avec AlarmManager,
`AlarmReceiver` affiche la notification, `BootReceiver` les remet après un redémarrage.
Les textes contenant un lien sont refusés (anti-hameçonnage).

## Compiler
1. Installer le SDK Android (Android Studio, ou `sdkmanager "platforms;android-36" "build-tools;36.0.0"`).
2. Créer `keystore.properties` à côté de ce fichier (jamais versionné) :
   ```
   storeFile=/chemin/vers/track-upload.jks
   storePassword=...
   keyAlias=track
   keyPassword=...
   ```
3. `./gradlew bundleRelease` → `app/build/outputs/bundle/release/app-release.aab` (pour le Play Store).
   `./gradlew assembleRelease` → APK pour tester directement sur un téléphone.

À chaque nouvelle version Play : augmenter `versionCode` (et `versionName`) dans `app/build.gradle`.

## Lien site ↔ appli (Digital Asset Links)
Pour que l'appli s'ouvre sans barre d'adresse, le fichier `assetlinks.json` doit être servi à
**la racine du domaine** : https://ammohamed.github.io/.well-known/assetlinks.json
(dépôt `AMmohamed/ammohamed.github.io`, pas ce dépôt). Il contient l'empreinte SHA-256 de la clé
d'envoi et celle de la clé de signature Google Play (Play Console › Test et publication ›
Intégrité de l'appli › Signature de l'appli).
