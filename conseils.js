// Contenu des conseils mécanique et de la vérification avant départ.
window.CONSEILS = [
  { cat: 'Avant départ', titre: 'Tour du véhicule en 5 minutes', texte: 'Faites le tour dans le même sens chaque jour : pneus, éclairage, rétroviseurs, attelage, fuites au sol, sangles et portes. Notez tout défaut avant de partir, c\'est votre meilleure protection en cas de contrôle.' },
  { cat: 'Pneus', titre: 'Pression à froid', texte: 'Contrôlez la pression pneus froids (avant de rouler ou après 2 h d\'arrêt). Un pneu sous-gonflé de 20 % s\'use 30 % plus vite et augmente la consommation. Suivez la plaque constructeur selon la charge.' },
  { cat: 'Pneus', titre: 'Usure et jumelés', texte: 'Profondeur minimale légale : 1,6 mm en Europe (davantage recommandé en hiver). Sur les jumelés, vérifiez qu\'aucun corps étranger n\'est coincé entre les deux pneus et que les deux ont la même pression.' },
  { cat: 'Pneus', titre: 'Serrage des roues', texte: 'Après un changement de roue, resserrez au couple après 50 à 100 km. Les indicateurs d\'écrous (flèches plastiques) permettent de repérer un écrou qui se desserre d\'un coup d\'œil.' },
  { cat: 'Freinage', titre: 'Purge des réservoirs d\'air', texte: 'Purgez les réservoirs régulièrement (quotidiennement si pas de purge automatique). De l\'eau ou de l\'huile à la purge signale un dessiccateur à changer : à faire voir rapidement.' },
  { cat: 'Freinage', titre: 'Pression d\'air au démarrage', texte: 'Attendez que la pression soit remontée et que les témoins soient éteints avant de partir. Une remontée lente ou une chute moteur coupé indique une fuite : écoutez autour du véhicule.' },
  { cat: 'Freinage', titre: 'Descentes longues', texte: 'Utilisez le ralentisseur et le frein moteur, et engagez un rapport adapté avant la descente. Freins qui chauffent = perte d\'efficacité. Une odeur de brûlé impose un arrêt.' },
  { cat: 'Moteur', titre: 'Niveaux quotidiens', texte: 'Huile moteur (moteur arrêté, sur sol plat), liquide de refroidissement (moteur froid uniquement), lave-glace. Une baisse rapide du niveau d\'huile ou de liquide est un signal d\'alerte.' },
  { cat: 'Moteur', titre: 'AdBlue', texte: 'Ne laissez pas le réservoir d\'AdBlue se vider : le moteur passe en mode dégradé (couple réduit). Utilisez un AdBlue propre, ne le mélangez jamais avec du gazole, et refermez bien le bouchon.' },
  { cat: 'Moteur', titre: 'Témoins au tableau de bord', texte: 'Rouge = arrêt dès que possible en sécurité (pression d\'huile, température, freins). Orange = défaut à faire contrôler rapidement. Notez le code défaut affiché pour l\'atelier.' },
  { cat: 'Moteur', titre: 'Filtre à particules', texte: 'Les trajets courts répétés encrassent le FAP. Si une régénération est demandée, laissez-la se terminer ou lancez-la à l\'arrêt selon la procédure constructeur.' },
  { cat: 'Hiver', titre: 'Gazole et froid', texte: 'En dessous de -10 °C, le gazole peut figer : faites le plein en gazole grand froid et vérifiez le réchauffeur de filtre. Gardez équipements chaînes et gants à bord.' },
  { cat: 'Hiver', titre: 'Chaînes et équipements', texte: 'Entraînez-vous à monter les chaînes au dépôt, pas au bord de la route. Le panneau B26 rend les équipements spéciaux obligatoires sur la section concernée.' },
  { cat: 'Électricité', titre: 'Batteries', texte: 'Coupez le coupe-batterie lors des longs arrêts au dépôt. Bornes oxydées = démarrage difficile : nettoyez et graissez. Le chauffage de cabine moteur arrêté vide vite les batteries en hiver.' },
  { cat: 'Électricité', titre: 'Éclairage de la remorque', texte: 'Testez feux, clignotants et feux stop de la remorque à chaque attelage. Une prise mal enfoncée ou oxydée est la cause la plus fréquente de panne d\'éclairage.' },
  { cat: 'Attelage', titre: 'Sellette et verrouillage', texte: 'Après l\'attelage, faites un essai de traction en douceur, vérifiez visuellement le verrou de la sellette, puis remontez complètement les béquilles. Graissez la sellette selon l\'entretien prévu.' },
  { cat: 'Chargement', titre: 'Arrimage', texte: 'Vérifiez les sangles après les premiers kilomètres et après chaque freinage fort. Une charge mal répartie peut dépasser la charge par essieu même si le poids total est bon.' },
  { cat: 'Économie', titre: 'Conduite économique', texte: 'Restez dans la zone verte du compte-tours, anticipez pour limiter les freinages et utilisez le régulateur prédictif quand il existe. Quelques km/h de moins sur autoroute font une vraie différence en fin de mois.' },
];

window.CHECKLIST = [
  'Pneus : état, pression, objets coincés',
  'Feux, clignotants, feux stop (tracteur et remorque)',
  'Rétroviseurs et pare-brise propres et réglés',
  'Niveaux : huile, refroidissement, lave-glace, AdBlue',
  'Pas de fuite visible sous le véhicule',
  'Pression d\'air OK, témoins éteints',
  'Attelage verrouillé, béquilles remontées, prises branchées',
  'Chargement arrimé, portes fermées',
  'Carte conducteur insérée, papiers à bord',
  'Gilet, triangle, extincteur présents',
];

// Modèles d'échéances proposés à l'ajout d'un papier.
window.MODELES_PAPIERS = [
  { nom: 'Permis C / CE', rappel: 90 },
  { nom: 'Visite médicale', rappel: 60 },
  { nom: 'FCO (formation continue)', rappel: 90 },
  { nom: 'Carte conducteur (chronotachygraphe)', rappel: 30 },
  { nom: 'Contrôle technique', rappel: 30 },
  { nom: 'Étalonnage chronotachygraphe', rappel: 30 },
  { nom: 'Assurance', rappel: 30 },
  { nom: 'Certificat ADR', rappel: 90 },
  { nom: 'Vidange / révision', rappel: 14 },
];
