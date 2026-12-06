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

## Plateformes
Le jeu détecte automatiquement le SDK s'il est chargé dans `index.html` :
- Playgama Bridge (`window.bridge`) : `game_ready`, pubs récompensées et interstitielles
- CrazyGames SDK v3 (`window.CrazyGames.SDK`) : `gameplayStart/Stop`, pubs `rewarded` et `midgame`

Sans SDK, les boutons « ▶ pub » accordent directement la récompense.
