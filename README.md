# 🐺 Le Loup des Bonnes Affaires

Jeu navigateur HTML5 (canvas 2D, sans dépendance). Un loup malin et gourmand chaparde la meilleure nourriture, cultive ses champs, cuisine dans ses ateliers et devient le plus grand chef fermier du royaume.

## 1.14.0 — cinq territoires au nord

- 26 niveaux de tanière, 26 territoires : Pays des Tulipes (22), Lagon Tropical (23), Savane Dorée (24), Jungle Perdue (25), Fjord des Aurores (26). Rangée y -1200 à 0 (`Y_MIN`), au-dessus de la Ferme et du Château.
- 11 objets, 5 cultures (avec leurs étapes de pousse), 5 recettes, 15 rivaux, 5 relais, 5 vergers, 8 petits potagers. Aurores boréales au Fjord, pétales aux Tulipes, brume dans la Jungle.

## 1.13.1 — le troisième louveteau devient l'assistant foufou

- Il prend le contenu du sac (rempli au tiers, 5 objets minimum), court le déposer à la tanière ou au relais le plus proche, et le vend. 3 minutes au moins entre deux voyages (`S.pupRunT`).
- Le butin transporté est dans la sauvegarde (`S.pupLoot`) : il est vendu au démarrage si le jeu a été fermé pendant le voyage.

## 1.13.0 — un territoire par niveau de tanière

- 21 niveaux de tanière, 21 territoires : chaque achat en ouvre exactement un. Cerisiers 12, Lavandes 16, Bambous 18, Cascades 20, Automne 21 (ces niveaux n'ouvraient rien avant). Remplace les niveaux indiqués en 1.12.0.
- Les joueurs déjà avancés reçoivent les nouveaux territoires sans payer, avec un message au démarrage.
- Une amélioration au maximum n'affiche plus de niveau suivant.

## 1.12.1 — statistiques plus claires

- Niveau de tanière : `progression_started` (step_id `den`) quand il devient l'objectif ; `progression_completed` donne la durée et le nombre de captures.
- `tutorial_stuck` : joueur bloqué plus de 45 s sur une étape du tuto (4 min à la ferme), une fois par étape.
- Défis : raison de l'échec (`caught`, `time_up`, `abandoned`) et `progress_pct`. Grands bâtiments : `progression_completed`.
- `play_sec` dans chaque événement ; les sorties de moins de 3 s ne sont plus envoyées (66 % des sorties terminées, du bruit).

## 1.12.0 — cinq territoires nature à l'ouest

- 21 territoires : Jardin des Cerisiers (tanière 6), Vallée des Lavandes (9), Forêt de Bambous (20), Cascades d'Émeraude (22), Bois d'Automne (25). Ils sont à gauche de la tanière (x négatif, `X_MIN = -1400`), qui devient plus centrale sur la carte. L'ancien monde ne bouge pas.
- Tanière jusqu'au niveau 25 (hausse de prix plus douce après 20), 11 nouveaux objets, 5 cultures, 5 recettes, 9 rivaux, 5 terriers relais, 9 petits potagers.
- 5 nouveaux vergers : rare (Cerisiers), épique (Lavandes), légendaire (Bambous), exceptionnel (Cascades et Automne).
- Ambiance : pétales, feuilles mortes, brume, cascades avec arc-en-ciel. `tools/slice.py --blue` découpe les planches sur fond bleu.
- Nouvelles zones : toujours à la FIN de `ZONES` (les sauvegardes utilisent les numéros).

## 1.10.0 — langues, chargement, messages

- 5 nouvelles langues : russe, portugais (Brésil), espagnol, turc, allemand (fichiers lang/xx.json, traduits à partir de l'anglais). Langue choisie selon la plateforme, modifiable dans les Réglages.
- Chargement plus rapide sur téléphone (≈ 4,6 s → 2,9 s sur un téléphone lent simulé) : placement du décor accéléré, sol dessiné seulement si besoin, images regroupées, « prêt » envoyé à Playgama même onglet caché. Le monde est identique.
- Téléphone : 2 messages à la fois au maximum, plus courts, jamais par-dessus la consigne ; plus de message « butin vendu » ni « nouvel objet commun » (le texte au-dessus de la tanière suffit).
- Corrections : textes français qui apparaissaient en anglais (« coffre d'argent / d'or », « parcelles »).

## 1.9.6 — pousse rapide au début, écureuil retiré

- Pousse 2× plus rapide pour les nouveaux joueurs, puis un peu plus lente à chaque niveau de tanière (blé : 1 min 41 pendant le guide, 3 min 23 tanière 1, 5 min 38 tanière 4, 9 min 39 tanière 7, rythme normal 13 min 30 à la tanière 9).
- Écureuil meunier retiré (plus aucune fabrication automatique) ; les joueurs qui l'avaient sont remboursés.

## 1.9.5 — vérification complète

- Textes du tuto corrigés : un seul arrosage suffit (plus « 3 arrosages » ni « a de nouveau soif »), durée totale de pousse affichée.
- Objectif « premier blé » corrigé (arrose une fois, durée totale).
- Boutons de graines : durée totale de pousse (et non plus une seule étape).
- Guide des vergers : l'arbre disparaît après la récolte, 8 emplacements par verger.
- Test robot : tous les onglets et tous les boutons cliqués de la tanière 1 à 17, 10 h hors ligne, aucune erreur ni valeur cassée.

## Jouer
Ouvrir `index.html` dans un navigateur, ou déployer le dossier tel quel (Vercel pour les tests, Playgama et CrazyGames pour la publication).

- **Clavier** : ZQSD / WASD / flèches · Maj sprint · Espace ruée · E leurre · R ombre · F flair · Entrée action · Échap fermer
- **Mobile** : joystick virtuel et boutons de pouvoirs

## Premiers pas (directement en jeu)
- **Aucune fenêtre au lancement** : ni calendrier ni « Besoin d'aide ? ». Le calendrier de connexion s'ouvre après 3 minutes de jeu pour une nouvelle partie (tout de suite pour un joueur qui revient).
- **Tuto guidé en 3 étapes**, joué et non lu, avec une flèche : ramasser une pomme (un chien patrouille sur la route sans poursuivre pendant le tuto), la vendre au dépôt, planter du blé. Bouton « Passer le tuto ». Récompense : +40 🪙 +6 🪵, de quoi agrandir la tanière après un sac de nourriture.
- **Interface progressive** : au début, seulement les ressources, le sac, la Ruée et les Options. La Tanière apparaît après le premier dépôt, puis Tuto, Ferme, mini-carte et cadeaux à la fin du tuto, Ateliers à la première récolte ou au niveau 2, Livre, Succès et événements au niveau 2, Garde-robe au niveau 3, Quêtes après 4 min. Chaque nouveauté est annoncée.
- **Village bien garni** : 80 % de nourriture en plus et un 2e chien visible. Pendant le tuto, pas de bonne affaire, de commande express ni de pluie d'or.

## Boucle de jeu
1. **Explorer** : ramasser nourriture, bois, pierre, pièces et ingrédients.
2. **Déposer** le sac à la tanière ou à un terrier relais (un toutes les 2 zones).
3. **Cultiver** : marcher sur une parcelle pour planter, arroser (eau du puits) et récolter. Un stade de blé dure 2 min 15 après arrosage, 3 arrosages pour une récolte.
4. **Cuisiner** dans les ateliers, puis vendre ou servir au restaurant.
5. **Agrandir la tanière** pour ouvrir de nouvelles zones, cultures et recettes.

## Contenu
- **12 zones** débloquées par la tanière (niveaux 1 à 11 puis 13). Les niveaux 12, 14 et 15 donnent un bonus global de production, de croissance et de valeur.
- **11 champs** : la ferme du village (4 à 18 parcelles, toutes cultures débloquées) et 10 champs régionaux (3 à 6 parcelles, bonus terroir +1, puits sur place).
- **29 cultures**, **32 aliments** à collectionner, **ingrédients rares** par zone et **3 ressources légendaires**.
- **6 ateliers** (Moulin, Boulangerie, Pâtisserie, Cuisine, Restaurant, Atelier légendaire) avec temps de construction, niveaux 1 à 5 et production hors ligne (8 h max).
- **Livre des recettes : 45 recettes** (15 communes, 15 rares à parchemin, 9 secrètes par parchemin caché dans les territoires, 5 légendaires multi-régions), avec récompenses à 25 / 50 / 75 / 100 %.
- **28 chiens de garde, plus 1 tous les 2 niveaux de tanière** (jusqu'à 35), plus agressifs (repérage plus large, poursuite plus longue, aboiements qui appellent les chiens voisins), buissons pour se cacher, 4 pouvoirs, 6 améliorations du loup.
- **Vergers magiques** (4 emplacements chacun, arbres jusqu'au niveau 5) : graine rare 🔆 au **Verger magique** (Village, 24 h, pièces) ; graine épique 💠 au **Bosquet épique** (Forêt Profonde, 48 h, environ 3 fois plus de pièces + os) ; graine légendaire 🌟 au **Jardin légendaire** (pied du Château, 72 h, environ 8 fois plus de pièces + os, fragments et une graine rare). On arrose, on attend, on réclame. Graines au marchand (épiques en pièces, légendaires en os) et dans les cadeaux.
- **Commandes express** : toutes les 45 à 75 s, un client apparaît près d'un point de dépôt avec une commande chronométrée (voler des objets, voler dans une zone, apporter des récoltes ou des plats). Une livraison à temps rapporte une prime en pièces et en os, et fait monter la série (×1,5 → ×3). Un échec remet juste la série à zéro.
- **Combo de butin** : ramasser des objets à moins de 2,2 s d'intervalle donne ×2 (dès 3), ×3 (dès 6), ×5 (dès 10), et +50 % si un chien te poursuit (« Butin chaud 🔥 »). Le bonus est payé en pièces au dépôt.
- **Récoltes qui fanent** : une culture mûre non ramassée fane au bout de 7 minutes. ⚠️ s'affiche dans les 2 dernières minutes. Une culture fanée ne rapporte rien et s'arrache en passant dessus. Le hérisson s'en occupe aussi.
- **Petits potagers** : 22 potagers de 2 parcelles répartis sur toute la carte (1 à 3 par région, emplacements fixes), avec la culture locale de leur région. Ils sont gratuits, s'ouvrent avec leur région et fonctionnent comme les champs (arrosage, flétrissement, hérisson et grenouille).
- **Jour et nuit** : cycle de 10 min (6 min de jour, 1 min de crépuscule, 2 min de nuit, 1 min d'aube). La nuit, la carte s'assombrit et les fenêtres, lampadaires, phare, bâtiments, arbres magiques, marchand, coffres et clients s'éclairent, avec un halo chaud. Le loup a une petite lumière autour de lui. Les chiens voient 20 % moins loin la nuit.
- **8 assistants animaux** qui travaillent aussi hors ligne.
- **8 skins**, **9 chapeaux**, **9 décorations** à bonus, **50 succès**.
- **Rétention** : calendrier de connexion sur 30 jours, 3 quêtes par jour + coffre bonus, événement quotidien et hebdomadaire (tickets et paliers), cadeaux de session (3 à 10 min puis toutes les 10 min), coffres rares, marchand ambulant, pluie d'or spectaculaire 30 s après le début de la partie puis toutes les 5 min (annonce, 20 s d'averse, jackpots 💰, compteur).
- **Onglet Tuto** avec objectif conseillé selon la partie.
- Sauvegarde locale (localStorage).

## Publicités récompensées (toujours facultatives)
- Doubler (×3 pendant certains événements) : récolte, vente, butin, quête, récompense du jour, gains hors ligne.
- Gagner du temps : remplir l'arrosoir, avancer les cultures de 10 min, finir une recette ou une construction, débloquer une parcelle, relancer une quête ou le marchand.
- Bonus : coffre supplémentaire, graine rare (pour le Verger magique), −3 h sur un arbre magique, 2e récompense du jour, cadeau de session boosté.
- Chaque pub donne 1 **Fragment Déco** 🧩 : 10 / 50 / 200 / 500 fragments pour une décoration commune / rare / épique / légendaire.

## Son et icônes
- **Son composé pour le jeu** : cordes pincées (synthèse Karplus-Strong), clochettes FM, bruits filtrés (eau, aboiements, ruée) et réverbération. La musique est une petite mélodie folk écrite note par note (accords, basse, couplet et variation) qui s'anime pendant les poursuites. Plus aucun bip.
- **Aucun emoji à l'écran** : chaque emoji du code est affiché comme l'image peinte du même objet (`img/`) ou comme une icône dessinée dans `game.js` (cadenas, goutte, horloge, carte…), dans l'interface comme sur le canevas. Les rares emoji purement décoratifs sont retirés du texte.

## Identité visuelle et fins de cycle
- **Sprites retravaillés** (`tools/stylize.py`) : toutes les images de `img/` passent par la même retouche, avec nettoyage du grain, palette du jeu, aplats façon dessin animé, une lumière unique venant du haut à gauche (reflet et ombre propre calculés sur la silhouette) et un contour brun foncé d'épaisseur régulière. Les tuiles de sol gardent leurs bords pour rester raccordables.
- **États de croissance** (`tools/growth.py`, à lancer avant `stylize.py`) : chaque culture a sa jeune pousse teintée de son feuillage (`c_<id>_1`), sa plante en croissance aux fruits encore verts (`c_<id>_2`), puis la plante mûre (`c_<id>`) et la plante fanée.
- **Calque des nuages** : des ombres de nuages glissent au-dessus du monde, sur une couche séparée du sol et des objets.
- **Bilan de la journée** à chaque tombée de la nuit (pièces gagnées, objets chapardés, récoltes, plats, fois attrapé, quêtes, de 0 à 3 étoiles), et **écran de victoire** « Grand Chef du Royaume » quand le Livre des recettes atteint 100 %.
- **Sauvegarde protégée** : en plus du stockage de la plateforme, une copie de secours est écrite tout de suite dans le navigateur à chaque sauvegarde, et aussi quand Chrome gèle la page (capot fermé, onglet en veille). Au démarrage, toutes les copies sont lues et la plus avancée est gardée. Une lecture qui échoue (réseau pas encore revenu au réveil) est retentée, et une partie vide ne peut plus écraser une vraie partie.

## Télémétrie Playgama (version 1.2.0)
Le jeu envoie ses propres événements via `bridge.analytics.send`, dans l'adaptateur `Tel` de `game.js`. Les noms sont stables, les valeurs bornées et il n'y a aucune donnée personnelle. Chaque événement porte `game_version`, et la version est aussi donnée à Bridge (`bridge.gameVersion`) avant `initialize`, pour les rapports d'erreurs.
- `tutorial_step` (`step_id` apple / deposit / plant, `step_index` 1-3) et `tutorial_completed` (`skipped`).
- `progression_started` / `progression_completed` / `progression_failed` avec `step_id: heist`. Une sortie commence au premier objet mis dans un sac vide et se termine au dépôt (`items`, `coins`, `duration_sec`) ou à la capture par un chien (`reason: caught`, `items_left`).
- `progression_completed` avec `step_id: den` et `step_index` = niveau de tanière atteint (`play_min`).
- `day_completed` (`day_index` plafonné à 30, `stars`, `caught`) à chaque tombée de la nuit, et `game_completed` à 100 % du Livre.
- `performance_sample` environ toutes les 30 s de jeu actif et visible (FPS moyen et p10, temps de frame p50/p95/p99/max, saccades), selon le format du guide Playgama.

Ce que Bridge envoie déjà (session, `game_ready`, `level_started`, pubs) n'est pas doublé. La version du jeu s'affiche en bas des Réglages.

**Entrée directe dans le jeu** : il n'y a plus d'écran titre à franchir. La télémétrie montrait que la moitié des joueurs partaient avant d'appuyer sur Jouer. Le son démarre au premier geste du joueur (toucher, clic ou touche), comme l'exigent les navigateurs.

## Plateformes
Le jeu est intégré à **Playgama Bridge** v2.5.1 (fichier `playgama-bridge.js` fourni dans le dépôt, chargé en premier dans `index.html` : le jeu ne charge rien d'extérieur) :
- démarrage dans l'ordre exigé : Bridge initialisé, sauvegarde chargée, monde généré avec la progression envoyée à Bridge, puis `game_ready` une fois la première image affichée ;
- **sauvegarde uniquement via le Storage de Bridge** (clé `save`), écrite au plus toutes les 20 s et tout de suite quand on quitte la page ou que la plateforme met en pause (une ancienne sauvegarde locale est reprise une seule fois) ;
- son et pause imposés par la plateforme (changement d'onglet, publicité) ;
- pubs récompensées données **uniquement** dans l'état `rewarded`, et interstitielles à des moments calmes (en fermant un menu, après une amélioration de la tanière ; jamais pendant le tuto ni en pleine course), sans minuterie maison : Bridge décide de la fréquence ;
- messages `level_started`, `level_paused`, `level_resumed` ;
- classement `chef_fermier` (voir `playgama-bridge-config.json`).

Commandes : tactiles ou clavier selon le type d'appareil donné par Bridge. La touche Échap n'est pas utilisée (réservée au navigateur), les indications de touches sont masquées sur mobile, et l'appui long n'ouvre aucun menu.

**Langues** : anglais par défaut et en secours, français pour les joueurs francophones. La langue vient uniquement de Bridge (`platform.language`). Titre anglais affiché dans le jeu : « The Wolf of Great Deals ».

Archive à envoyer sur Playgama : `index.html`, `game.js`, `style.css`, `playgama-bridge.js`, `playgama-bridge-config.json`.

### CrazyGames
Même `game.js` et `style.css` : le jeu détecte la plateforme au démarrage (SDK CrazyGames v3 actif → mode CrazyGames, sinon Playgama Bridge, sinon mode web sans pub).

Construire les archives : `./build-crazygames.sh` (`index.html` qui charge `https://sdk.crazygames.com/crazygames-sdk-v3.js` à la place de `playgama-bridge.js`, `game.js`, `style.css`). À envoyer sur le Developer Portal de CrazyGames, moteur « HTML5 » :
- `dist/le-loup-crazygames-basic.zip` pour le **Basic Launch** : CrazyGames y désactive les pubs, donc la version Basic n'affiche aucun bouton « ▶ pub » (`window.LOUP_NO_ADS = true`), comme l'exigent les règles (pas de bouton de pub sans effet) ;
- `dist/le-loup-crazygames-full.zip` pour le **Full Launch**, avec pubs récompensées et midgame.

Intégration :
- `loadingStart` / `loadingStop` pendant le chargement ; `gameplayStart` / `gameplayStop` quand la partie tourne ou non (onglet caché, pub) ; `happytime` à chaque amélioration de la tanière ;
- **sauvegarde dans le module `data`** du SDK (clé `save`, suivie sur tous les appareils du joueur connecté), écrite au plus toutes les 5 s et tout de suite quand on quitte la page (une ancienne sauvegarde locale est reprise une seule fois) ;
- pubs récompensées `rewarded` : récompense donnée **uniquement** dans `adFinished`, rien en cas d'`adError` (pas de pub, bloqueur) ; si le SDK ne répond pas dans les 10 s (ou 90 s après le début de la pub), le jeu reprend la main ; pubs `midgame` aux mêmes moments calmes que sur Playgama, la fréquence étant gérée par CrazyGames ;
- jeu en pause et muet pendant les pubs, son coupé si le joueur le coupe dans les réglages CrazyGames (`muteAudio`) ;
- langue (`user.systemInfo.locale`) et type d'appareil (`systemInfo.device.type`) donnés par le SDK ;
- pas de classement mondial sur CrazyGames (seuls les rivaux du jeu s'affichent) ; aucune mention d'une autre plateforme dans le jeu.

Quand la plateforme ne propose pas de pubs récompensées (test local, Vercel), les boutons « ▶ pub » sont masqués et aucune récompense n'est donnée gratuitement.

## Écran titre et bébé loup (23 décembre)
- L'écran titre avec le bouton **Jouer** est de retour (le jeu ne démarre plus tout seul).
- L'écran titre annonce : « Reviens jouer 7 jours de suite : un bébé loup viendra vivre dans ta bergerie ! », avec la série de connexion en cours.
- Nouvelle **bergerie du louveteau** dans le village, à droite de la route près de la tanière : un enclos en bois au sol paillé, avec une petite grange, des bottes de foin, une gerbe et un nid de paille. Son panneau affiche la série (x/7 jours).
- Après **7 jours de connexion d'affilée**, un bébé loup s'installe dans la bergerie (fenêtre d'annonce, flèche pour aller le voir). Il trotte, fait la sieste dans son nid et accourt quand le loup entre dans l'enclos ; une fois par jour, il apporte 3 os dorés.
- Le calendrier du Loup et le tuto rappellent combien de jours il reste avant le bébé loup.
- **Nourrir le louveteau** : il doit manger de la viande au moins tous les 2 jours (48 h). La viande s'achète chez le marchand ambulant (carte « Viande pour le louveteau », toujours en stock, 1 ou 3 morceaux). Un premier morceau est offert à son arrivée. Dans la bergerie, le bouton « Nourrir le louveteau (viande : n) » le rassasie pour 2 jours.
- Le panneau de la bergerie, l'écran titre, le calendrier et un rappel au lancement indiquent le temps restant ; sous 12 h, une bulle avec un morceau de viande apparaît au-dessus du louveteau.
- **Oubli** : après plus de 2 jours sans manger, il repart dans la forêt. Il faut alors revenir jouer 7 jours de suite (le jour de l'oubli compte comme le 1er) pour qu'il revienne, avec un morceau de viande offert.
- Télémétrie : `pup_unlocked`, `pup_fed`, `pup_lost`, `pup_returned`.
- Chiens et bergerie : le chien du tuto fait maintenant ses rondes sur la route du bas (il ne longe plus la clôture), et un chien dont le chemin traverse la bergerie la contourne par le coin le plus court au lieu de rester bloqué contre la barrière.
- Version 1.3.0 (Playgama) : écran titre, bergerie et louveteau à nourrir.

## Correctif : menus manquants (1.9.4, 26 décembre)
- Un joueur qui agrandissait sa tanière avant de finir le tuto (sans avoir planté) restait sans les boutons Ferme, Tuto, Ateliers, Quêtes, Troc, Défis. Le tuto se termine maintenant automatiquement dès la tanière niveau 2.

## Offre « Tout arroser » plus longue (1.9.3, 26 décembre)
- L'offre « 💧 parcelles ont soif · Tout arroser ▶ pub » reste 20 s à l'écran (6,5 s avant) et n'est plus chassée par les autres messages.

## Restaurant : vente automatique rétablie (1.9.2, 26 décembre)
- Le restaurant revend tout seul à chaque client (annule le bouton « Servir » de la 1.9.0), en gardant toujours 10 exemplaires de chaque recette.

## Grenouille : tout arroser toutes les 20 min (1.9.1, 26 décembre)
- La grenouille arrose toutes les parcelles assoiffées d'un coup, puis attend 20 min (une seule grenouille à acheter). Le menu Ferme affiche le temps avant le prochain arrosage.

## Restaurant sans vente automatique (1.9.0, 26 décembre)
- Le restaurant ne vend plus tout seul : les clients arrivent et attendent (30 max) ; bouton « Servir les clients » dans l'atelier. Chaque client achète la meilleure recette du surplus (au-delà de 10) à 160 %.

## Restaurant : réserve de 10 (1.8.9, 26 décembre)
- Le restaurant ne vend plus que le surplus : il garde toujours 10 exemplaires de chaque recette (pain, etc.) pour les fabrications du joueur.

## Noms des louveteaux (1.8.8, 26 décembre)
- Tanière : section « Tes louveteaux » pour donner un nom à chacun (12 lettres max, gardé dans la sauvegarde du joueur, jamais envoyé ailleurs). Le nom s'affiche au-dessus du louveteau dans la bergerie.
- On peut taper des espaces dans les champs de saisie (la barre d'espace ne déclenche plus la ruée).

## Marchand : graines spéciales toujours proposées (1.8.7, 26 décembre)
- Le marchand ambulant propose toujours chaque graine spéciale dont le verger est débloqué : rare, épique (tanière 4), légendaire, exceptionnelle.

## Grands bâtiments : récolte quotidienne groupée (1.8.6, 26 décembre)
- Une seule récolte par jour (une journée entière de production), et récolter à un grand bâtiment ramasse tous les grands bâtiments d'un coup.

## Louveteaux gardiens (1.8.5, 26 décembre)
- Louveteaux nourris : quand un chien poursuit le loup de près (moins de 230 px), ils aboient et le chien s'arrête net 3 à 5 s. Recharge de 30 s avec 1 louveteau à 10 s avec 5.

## Pluie d'or de bienvenue (1.8.4, 26 décembre)
- Nouveau joueur : une pluie d'or arrive 15 secondes après l'entrée en jeu, même pendant le tuto (avant, il fallait finir le tuto).

## Télémétrie du début de partie (1.8.3, 26 décembre)
- `tutorial_step` : `start` (entrée dans le jeu), puis guide de la ferme (`farm_plant`, `farm_water`, `farm_harvest`, `farm_flour`) avec le champ `tutorial` (intro / farm_guide) ; `tutorial_completed` du guide de la ferme.
- Sorties (`heist`) : champ `zone`. À la fermeture de la page : `progression_failed` avec `reason: abandoned` pour la sortie en cours et pour l'étape du début de partie (tutorial, farm_guide, den_2).

## Démarrage direct et tanière 2 (1.8.2, 26 décembre)
- Nouveau joueur : la partie démarre directement, sans écran titre (6 joueurs sur 10 n'appuyaient pas sur Jouer). L'écran titre reste pour les joueurs qui reviennent.
- Premier agrandissement de la tanière moins cher (60 🪙 et 4 🪵 au lieu de 80 et 6), objectif affiché avec la progression, flèche vers la tanière quand c'est possible.

## Vergers et quantités (1.8.1, 25 décembre)
- Vergers magiques (graines rares, épiques, légendaires, exceptionnelles) : 8 emplacements au lieu de 4 (2e rangée en quinconce). Après sa récolte, l'arbre meurt : il faut replanter une graine.
- Troc et vente au Garde-manger : champ pour taper la quantité, jamais plus que le stock.

## Pubs toutes les 20 min (1.8.0, 25 décembre)
- Une pub à la fermeture d'un menu au maximum toutes les 2 journées de jeu (20 min), plus après chaque agrandissement de la tanière.

## Chaudron retiré, fanage 15 h (1.7.9, 25 décembre)
- Le chaudron est retiré : les 9 recettes secrètes se découvrent uniquement avec les parchemins violets cachés dans les territoires (4 fois plus fréquents).
- Une récolte mûre fane au bout de 15 heures (⚠️ pendant les 30 dernières minutes).

## Arrosoir plus grand (1.7.8, 25 décembre)
- L'arrosoir contient 15 gouttes (au lieu de 6), +6 par niveau de Grand arrosoir (au lieu de +3) : 5 cultures par plein à 3 gouttes.

## Troc : compteur (1.7.7, 25 décembre)
- Le compteur d'échange repart de 1 après chaque échange, quand on choisit un autre produit à donner et quand on rouvre le troc.

## Fanage (1.7.6, 25 décembre)
- Une récolte mûre fane au bout de 4 heures au lieu de 7 minutes (⚠️ pendant les 30 dernières minutes).

## Arrosage (1.7.5, 25 décembre)
- Arroser une culture coûte 3 doses (toujours une seule fois pour toute la pousse) : l'arrosoir se vide au même rythme qu'avant la 1.6.8, le puits redevient utile. 1 dose pendant le tuto.

## Pubs moins fréquentes (1.7.4, 25 décembre)
- Sur Playgama, la plateforme montrait une pub à chaque fermeture de menu. Désormais une seule pub est « due » par journée de jeu (10 min) ou par niveau de tanière, montrée à la fermeture de menu suivante.

## Fluidité (1.7.3, 25 décembre)
- Le bouton d'action, la consigne et le HUD étaient réécrits à chaque image (~330 modifications de page par seconde, les icônes recréées à chaque fois). Ils ne sont maintenant mis à jour que quand leur contenu change (~7 par seconde).

## Bouton Troc (1.7.2, 25 décembre)
- Icône 🔄 Troc ajoutée aux boutons du menu à l'écran (apparaît avec les Ateliers).

## Correctif pluie d'or (1.7.1, 25 décembre)
- La pluie d'or ne s'arrêtait plus depuis la 1.6.9 : le minuteur de la bulle « Tout arroser » utilisait le même nom que celui de la pluie d'or. Corrigé.

## Magasin de troc (1.7.0, 25 décembre)
- Nouvel onglet « 🔄 Troc » (aussi depuis le Garde-manger) : on échange n'importe quel produit (bois, pierre, œufs, farine, récoltes, recettes…) contre un autre selon sa valeur, le troqueur gardant 20 %.
- Valeur de nécessité : 3 produits recherchés par jour valent +50 % quand on les donne (et coûtent autant de plus à obtenir, pour éviter les échanges en boucle) ; un produit dont on a plus de 200 vaut 20 % de moins. Les graines rares et le blé d'or ne s'obtiennent pas au troc.

## Pluie magique et nouveaux joueurs (1.6.9, 25 décembre)
- Dans un champ, quand au moins 2 parcelles ont soif, le jeu propose « 🌧️ Tout arroser ▶ pub » (pub récompensée, au plus toutes les 3 min ; aussi dans le menu Ferme) : toutes les parcelles assoiffées sont arrosées d'un coup.
- Nouveaux joueurs : la première récolte du tutoriel pousse 4 fois plus vite (blé en 3 min 30), puis tout pousse 2 fois plus vite jusqu'à la tanière niveau 4.

## Pousse plus lente, un seul arrosage (1.6.8, 25 décembre)
- Temps de pousse doublés (blé : 13 min 30 au lieu de 6 min 45), sauf la toute première récolte du tutoriel qui garde l'ancien rythme.
- Un seul arrosage suffit pour toute la pousse (avant : à chaque stade). Le guide affiche la durée totale de pousse de chaque culture.

## Culture semée visible (1.6.7, 25 décembre)
- Chaque parcelle semée affiche une pastille avec l'icône de la culture (en haut à gauche), de la graine jusqu'à la récolte : les jeunes pousses se ressemblaient toutes.
- Les petits potagers des régions permettent maintenant de changer de graine : approche-toi de leur panneau, le bouton « Semence ▸ changer » propose la culture locale et toutes les graines débloquées à la ferme.

## Limites des animaux aides (1.6.6, 25 décembre)
- Les animaux aides ne produisent plus à l'infini : poules, ruches, vaches et chèvres s'arrêtent à 50 en stock ; le hibou ne rapporte plus un ingrédient déjà à 50 ; le hérisson ne récolte plus une culture au-delà de 100 en stock ; l'écureuil meunier s'arrête à 20 farines (en stock ou en cours) et garde toujours 20 blés.
- Le menu Ferme affiche ces limites et « En pause : stock plein » ; les farines lancées par l'écureuil sont marquées 🐿️ et les récoltes du hérisson affichent « +n 🦔 ».

## Sons d'origine (1.6.5, 24 décembre)
- Retour aux bips d'origine et à la petite musique d'ambiance du début, à la place des cordes pincées, clochettes et de la musique folk.

## Moins de messages à l'écran (1.6.4, 24 décembre)
- Retirés : la carte « Fin de la journée » qui s'affichait à la tombée de la nuit, les messages « La nuit tombe… » et « Le jour se lève », et le grand titre du territoire au milieu de l'écran. La télémétrie `day_completed` est conservée.

## Audit avant Playgama (1.6.3, 24 décembre)
- Bridge SDK 2.5.1 → **2.5.3** (paquet officiel @playgama/bridge).
- Sur Playgama, plus aucune écriture ni lecture dans localStorage : sauvegarde et langue choisie passent uniquement par le stockage de la Bridge, lus en un seul appel au démarrage (exigences 3.2.1 et étape obligatoire 4). La copie de secours navigateur reste seulement hors Playgama.
- Pubs interstitielles : le jeu ne minute plus lui-même les pubs sur Playgama (étape obligatoire 7) ; le délai minimal (180 s) est dans `playgama-bridge-config.json`. Le jeu choisit toujours les moments (fermeture d'un menu, niveau de tanière), jamais pendant le tutoriel.
- Territoires du sud : densité d'arbres et de buissons ramenée à celle des autres territoires (fluidité sur téléphone presque doublée).
- Emoji sans dessin remplacés (animaux rivaux, titre des grands bâtiments) ; bulle d'aide plus étroite en paysage sur téléphone.

## Portée de louveteaux (1.6.1, 24 décembre)
- Un nouveau bébé loup arrive chaque fois que la série de connexion atteint encore 7 jours de suite (14, 21, 28, 35), jusqu'à **5 louveteaux**, chacun avec son bandana : rouge, bleu, vert, jaune, violet.
- Chacun rapporte 3 os dorés par jour. Un repas de viande nourrit toute la portée pendant 2 jours.
- 1.6.2 : les louveteaux ne partent plus jamais. Après 2 jours sans manger, ils sont affamés et ne rapportent plus d'os dorés jusqu'au repas suivant. Un louveteau parti dans une ancienne sauvegarde revient à la bergerie, affamé.

## Territoires du sud agrandis et nouveaux champs (1.6.0, 24 décembre)
- Les 4 territoires du sud sont plus grands (900 × 1500 au lieu de 900 × 900, le monde fait maintenant 5100 de haut) : deux fois plus de maisons, plus d'arbres, de buissons et de chiens, une seconde route est-ouest.
- **Un champ régional par territoire** (6 parcelles, 3 gratuites, avec son puits) et **8 nouvelles cultures précieuses** : 🍓 Fraise d'or et 🌸 Fleur de sucre (Vergers), 🌰 Dattier et 🏵️ Safran (Désert), ☁️ Coton des nuages et 💠 Baie céleste (Nuages), 🌰 Truffe royale et 🍇 Raisin d'or (Festin).
- Deux tanières-relais de plus : Désert des Épices et Grand Festin.

## Pluie d'or (1.5.1, 24 décembre)
- La pluie d'or tombe toutes les 5 minutes pendant les 25 premières minutes de jeu de la session, puis toutes les 10 minutes.

## Bâtiments et graines exceptionnelles (1.5.0, 24 décembre)
- **4 grands bâtiments** à construire dans les nouveaux territoires, 3 niveaux chacun (chantier en temps réel : 2 min, 10 min, 30 min), qui produisent tout seuls, même hors ligne (12 h de stock) : 🍰 Confiserie royale (pièces), 🏺 Caravansérail (bois et pierre), 🌙 Observatoire des Nuages (os dorés et fragments), 🏰 Palais du Festin (pièces et graines exceptionnelles). On récolte en passant devant ; fiches dans le menu Ateliers.
- **🌠 Jardin des Merveilles** (Vergers Sucrés, tanière 14) : 4 parcelles pour la nouvelle **graine exceptionnelle**, la plus précieuse du jeu (récolte toutes les 48 h, ×22 en pièces contre ×8 pour le Jardin légendaire, + os et fragments). Graines : Palais du Festin, marchand ambulant (140 🦴), défis 15 à 30 réussis à 3 ⭐, coffres rares.

## Nouveaux niveaux (1.4.0, 24 décembre)
- **4 nouveaux territoires** au sud de la carte (le monde passe de 3600 à 4500 de haut) : 🍰 Les Vergers Sucrés (tanière 14), 🏺 Le Désert des Épices (15), ☁️ La Cité des Nuages (17), 👑 Le Grand Festin du Roi (19). Nouvelle route est-ouest, deux tanières-relais, panneaux, mini-carte remise à l'échelle.
- **Tanière jusqu'au niveau 20** (au lieu de 15).
- **Améliorations du loup jusqu'au niveau 15** (au lieu de 10) : +1 niveau tous les 2 niveaux de tanière à partir de la tanière 10.
- **🏅 Défis du loup** : 30 défis chronométrés (vol éclair, gros butin, raid ciblé, moisson express, raid sans faute), 1 à 3 étoiles, débloqués dans l'ordre. Objectifs adaptés au sac et aux territoires du joueur ; pièces et os pour chaque nouvelle étoile. Télémétrie `progression_*` avec `step_id: challenge`.

## Téléphone plus lisible et plus fluide (1.3.1, 24 décembre)
- Vertical : une seule carte compacte en haut à gauche (ressources sur une ligne + sac), petits boutons de menu et mini-carte réduite ; bouton d'action, conseil et messages empilés en bas au centre ; boutons de pouvoirs et joystick plus petits.
- Les conseils ne restent que 7 s sur téléphone, puis reviennent 7 s chaque minute tant qu'ils sont utiles.
- Pluie d'or : deux fois moins de pièces au sol sur téléphone, mais chacune vaut double (même gain) ; moins de pièces et de rayons à l'écran.
- Fluidité : résolution de rendu plafonnée à 1,5 sur téléphone, baisse automatique si le jeu passe sous ~40 images/s, plus de flou derrière les panneaux, calque de nuit à mi-résolution.

## Sauvegarde PC / téléphone (1.10.1)
- Sur Playgama, l'ordinateur écrit dans `save_pc`, le téléphone et la tablette dans `save_tel` : l'un ne peut plus écraser l'autre. L'ancienne case `save` est encore lue. Au démarrage, la partie la plus avancée est gardée.
- Au retour sur un jeu resté ouvert, une partie plus avancée jouée ailleurs est rechargée. La Bridge garde en mémoire les clés déjà lues : `remoteScore()` demande une clé jamais lue pour l'obliger à relire l'état en ligne.

## Retour de modération Playgama du 30 décembre (1.10.2)
- **Pause de la plateforme (3.3.4)** : `holdSync()` fige tout (partie, minuteries `pSet`, heure du jeu `nowMs`, animations CSS, son, commandes) tant que Bridge n'a pas annoncé la reprise. Un clic ne lève plus la pause. Dans le code du jeu, utiliser `pSet`/`pClear`/`nowMs` au lieu de `setTimeout`/`clearTimeout`/`Date.now`.
- **Défilement (1.6.3)** : page fixe, barres du navigateur masquées partout, barre dessinée par le jeu (`.sbar`) dans les menus et fenêtres.
- 1.10.3 : Bridge met aussi en pause quand la fenêtre du jeu perd le focus (clic en dehors). Ne jamais bloquer (`preventDefault`) les appuis pendant la pause, sinon le jeu ne retrouve pas le focus et reste bloqué.

## Trois louveteaux, trois rôles (1.11.0, 30 décembre)
- 3 louveteaux au maximum, après 3, 6 puis 9 jours de suite (`PUP_DAYS`, `PUP_MAX`). Rouge : ramasse la pluie d'or. Bleu : suit le loup et arrête les chiens. Vert : court et saute autour de la bergerie.
- Siestes dans la bergerie (`PUP_REST`, `PUP_AWAKE`) : 40 s après la pluie d'or, 45 s toutes les 4 min pour le gardien, 25 s toutes les minutes pour le joueur. Affamés, ils restent au nid.
- Pluie d'or : le compteur, l'annonce et la bannière sont de nouveau remis à zéro à chaque averse (la ligne était avalée par un commentaire).
- 1.11.1 : un louveteau est donné dès qu'il est dû (`pupNextIn`), même si la série a déjà dépassé 6 ou 9 jours ; la bergerie affiche les jours restants.
- 1.11.2 : le louveteau bleu part de temps en temps (toutes les 20 à 35 s) courser un chien proche, qui détale 4 s (état `flee`) puis reprend sa ronde. Les chiens qui poursuivent le loup fuient aussi.
- 1.11.3 : si minuit passe pendant une partie, le nouveau jour de connexion compte tout de suite (`checkMidnight`), puis le calendrier s'ouvre au calme.
