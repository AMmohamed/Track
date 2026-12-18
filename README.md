# Track – appli pour chauffeurs poids lourds (V1)

Application web installable (PWA) pour Android, sans serveur : tout est stocké sur le téléphone.

## Ce que fait la V1
- **Temps** : on touche Conduite / Pause / Autre travail / Repos. L'appli calcule le temps avant la pause obligatoire (4 h 30, pause de 45 min ou 15 + 30 min), la conduite du jour (9 h, ou 10 h deux fois par semaine), de la semaine (56 h) et sur deux semaines (90 h), et l'heure limite pour commencer le repos journalier. Alertes à 30 min, 15 min et à l'échéance, et quand la pause est validée.
- **Papiers** : échéances (permis, visite médicale, FCO, carte conducteur, contrôle technique…) avec rappel X jours avant, et export vers Google Agenda (.ics) pour être prévenu même appli fermée.
- **GPS** : bouton qui ouvre la destination dans Google Maps, Waze ou une autre appli GPS. En option, calcul d'un itinéraire poids lourds (hauteur, largeur, longueur, poids, charge à l'essieu, ADR) avec OpenRouteService, affiché sur une carte OpenStreetMap, puis envoyé à Google Maps via des points de passage. Il faut une clé OpenRouteService gratuite, gardée seulement sur le téléphone.
- **Langues** : français, anglais, arabe, darija en écriture arabe et darija en alphabet latin (menu en haut). L'arabe et la darija arabe s'affichent de droite à gauche.
- **Conseils** : vérification avant départ (cochée chaque jour) et conseils mécanique par thème, avec recherche.

Règles : règlement CE 561/2006. Aide-mémoire seulement, le chronotachygraphe fait foi.

## Fichiers
`index.html` (écrans), `app.js` (logique d'écran, langues, stockage, alertes), `gps.js` (onglet GPS), `rules.js` (calculs 561/2006), `lang/*.js` (textes et conseils par langue), `vendor/leaflet` (carte), `sw.js` + `manifest.webmanifest` (installation et hors ligne), `icons/`.

## Essayer
Servir le dossier (`python3 -m http.server`) puis ouvrir http://localhost:8000. Tests des règles : `node tests/rules.test.js`.

## Publier avec GitHub Pages
Mettre ces fichiers dans un dépôt public, puis Settings › Pages › Deploy from branch › `main` / racine. Sur Android, ouvrir l'adresse dans Chrome puis « Ajouter à l'écran d'accueil ».

## Appli Android (Google Play)
Le dossier `android/` emballe le site en appli Android (Trusted Web Activity) avec un module d'alarmes : dans l'appli, les rappels de pause et d'échéances sonnent même appli fermée. Voir `android/README.md`. Politique de confidentialité : `confidentialite.html`.

## Limites connues
Dans le navigateur (sans l'appli du Play Store), une page web ne peut pas réveiller le téléphone de façon fiable : les alertes de pause marchent appli ouverte (l'écran reste allumé pendant la conduite) ou en arrière-plan récent.
