# 🐺 Le Loup des Bonnes Affaires

Jeu navigateur HTML5 (canvas 2D, aucune dépendance) : un loup malin et gourmand explore une ville colorée, chaparde la meilleure nourriture, rafle les promos avant les habitants et transforme sa tanière en palais du gourmand.

## Jouer
Ouvrir `index.html` dans un navigateur (ou déployer le dossier tel quel sur Vercel / Playgama / CrazyGames).

- **Clavier** : ZQSD / WASD / flèches · Maj sprint · Espace ruée · E leurre · R ombre · F flair · Échap menu
- **Mobile** : joystick virtuel + boutons de pouvoirs

## Contenu
- 7 territoires (Village, Marché, Ferme, Forêt, Port, Château, Collines dorées) débloqués par la tanière (niv. 1 → 10)
- 32 aliments à collectionner en 4 raretés, bonus de collection par territoire
- Chiens de garde (patrouille, poursuite, recherche), buissons pour se cacher, habitants rivaux pour les bonnes affaires
- 6 améliorations, 4 pouvoirs, 8 costumes avec bonus, 25 succès
- Récompense quotidienne sur 7 jours, 3 quêtes par jour + coffre bonus, événement différent chaque jour de la semaine, pluie de pièces, revenu hors ligne
- Sauvegarde locale (localStorage)

## Ferme & cuisine (mise à jour 2)
- **Ferme du Loup** (sous la tanière) : 4 à 18 parcelles. Marcher sur une parcelle pour planter, arroser (eau du puits) et récolter. Après chaque arrosage, le blé grandit pendant 2 min 15 puis a de nouveau soif ; 3 arrosages = blé mûr. 2 % de chance de **blé d'or** légendaire.
- **6 ateliers** au-dessus de la tanière : Moulin, Boulangerie, Pâtisserie, Cuisine, Restaurant (vend tout seul tes recettes), Atelier légendaire. Files de production, niveaux 1 à 5, production hors ligne (8 h max).
- **20 recettes** : 5 de base, 7 avancées (parchemins), 8 secrètes à découvrir au **chaudron** en mélangeant les ingrédients des nouveaux territoires (avec indices « tu chauffes / froid »).
- **Livre des Recettes du Loup** (façon Pokédex) avec récompenses à 25/50/75/100 % : skins exclusifs, toque d'or, titre « Grand Chef du Royaume ».
- **5 nouveaux territoires** : Montagne, Marais, Grotte de Cristal, Neiges Éternelles, Volcan Gourmand (tanière jusqu'au niveau 15), chacun avec ses ingrédients.
- **8 assistants animaux** (poules, ruche, vache, chèvre, grenouille arroseuse, hérisson moissonneur, écureuil meunier, hibou explorateur).
- **Coffres rares** (bois, argent, or) dans le monde, **ressources légendaires** (blé d'or, éclat de prisme, plume de phénix), **skins du loup**, **événements hebdomadaires** avec points de saison et paliers de récompenses, nouveaux succès et quêtes de ferme.
- **Classement** : score « Renommée du chef » envoyé au leaderboard Playgama `chef_fermier` (voir `playgama-bridge-config.json`), plus un classement local contre les rivaux du royaume.

## Farming des 12 royaumes (mise à jour 3)
- **12 zones** débloquées par la tanière (niv. 1 à 11 puis 13). Les niveaux 12, 14 et 15 donnent un **bonus global** (+10 % / +10 % / +15 %, plus +5 % par niveau au-delà de 10) sur la vitesse des ateliers, la croissance des cultures et la valeur des ventes.
- **29 cultures** réparties dans 10 territoires, chacun avec son **champ régional** (3 parcelles offertes, jusqu'à 6, puits sur place, bonus terroir +1). La ferme du village peut planter toutes les cultures débloquées. Semence choisie au panneau du champ ou dans l'onglet Ferme.
- **Chaîne de production** : récolte → atelier → produit → vente, restaurant ou nouvelle recette (blé → farine → pain → sandwich, maïs → pop-corn, cacao → chocolat, baies → confiture…).
- **Livre des recettes : 45 recettes** — 15 communes, 15 rares (parchemins), 9 secrètes (chaudron ou parchemin caché dans leur région), 5 légendaires multi-régions (Gâteau du Roi Loup, Pizza Cosmique, Ambroisie Éternelle, Pain des Anciens, Festin des 12 Royaumes).
- Herbier des cultures avec bonus par région, nouveaux succès et quêtes, onglet Tuto qui propose toujours un prochain objectif.

## Monétisation (mise à jour 4)
Publicités récompensées toujours facultatives, intégrées à la progression :
- **Doublements** (x3 pendant certains événements) : récolte, vente, butin, quête, récompense du jour, gains hors ligne.
- **Gain de temps** : remplir l'arrosoir, avancer toutes les cultures de 10 min, terminer une recette, terminer une construction ou une amélioration d'atelier (les ateliers ont maintenant un temps de construction : attendre ou pub), débloquer une parcelle tout de suite, relancer une quête, faire revenir le marchand.
- **Bonus** : coffre supplémentaire, graine rare 🔆 (récolte x3), 2e récompense quotidienne, cadeau de session boosté.
- **Fragments Déco 🧩** : 1 par publicité. 10 / 50 / 200 / 500 fragments = décorations communes / rares / épiques / légendaires (Bannière, Trophées, Arbre Lumineux, Fontaine Dorée, Moulin Royal, Statue du Grand Loup, Jardin Légendaire, Trône du Roi Loup) avec bonus permanents.
- **Cadeaux de session** à 3, 4… 10 min puis toutes les 10 min (du Petit Cadeau au Coffre Mythique), ouverture normale ou boostée.
- **Calendrier de 30 jours** (J7 coffre rare, J14 coffre épique, J21 décoration exclusive, J30 skin exclusif), doublable.
- **Marchand ambulant** (offres toutes les 30 min) et événements hebdomadaires avec bonus publicitaires.

## Terriers relais
Un point de dépôt toutes les 2 zones, en plus de la tanière : Forêt·Montagne, Marché·Collines, Port·Château, Marais·Grotte, Neiges·Volcan. Chaque relais s'active avec la première zone de sa paire, vend et range le butin comme le dépôt principal, et protège des chiens. La flèche verte pointe vers le dépôt le plus proche.

## Plateformes
Le jeu détecte automatiquement le SDK s'il est chargé dans `index.html` :
- Playgama Bridge (`window.bridge`) : `game_ready`, pubs récompensées et interstitielles
- CrazyGames SDK v3 (`window.CrazyGames.SDK`) : `gameplayStart/Stop`, pubs `rewarded` et `midgame`

Sans SDK, les boutons « ▶ pub » accordent directement la récompense.
