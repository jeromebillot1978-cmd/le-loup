# Planches d'images à générer avec Gemini

Pour chaque planche : joindre l'image de référence (style « livre d'images »), coller le **début commun** puis le texte de la planche.
Déposer ensuite la planche dans la conversation, ou la découper soi-même :
`python3 tools/slice.py planche.png --preview` puis `python3 tools/slice.py planche.png nom1 nom2 …` (noms dans l'ordre de lecture).

## Début commun (à coller à chaque fois)

Use the attached image as the style reference. Create a game asset sheet in exactly the same art style: cozy hand-painted storybook illustration, soft painterly shading, warm saturated colors, clean dark-brown outlines, seen slightly from above (3/4 view). Draw each object separately, all at a similar size, with lots of empty space between them: objects must never touch or overlap. Solid flat pure magenta background (#FF00FF) everywhere, with no gradient, no ground, no grass, no cast shadow, no text, no label and no frame.

## Planche 1 — personnages (fichiers : wolf dog fox badger)
One row of 4 characters, full body, side view facing RIGHT, in a walking pose: 1) the grey wolf from the reference with his red neckerchief, 2) a brown farm guard dog with a red collar, looking alert, 3) Mrs Fox from the reference with her white apron, 4) a friendly badger traveling merchant with a small backpack.

## Planche 2 — clients (fichiers : bear raccoon rabbit hedgehog pig cow hen owl)
A grid of 2 rows × 4 cute animal characters, full body, side view facing RIGHT: bear, raccoon, white rabbit, hedgehog, pink pig, spotted cow, hen, owl.

## Planche 3 — récoltes et ressources (fichiers : apple bread carrot egg corn mushroom cherries fish milk grapes wood stone coin coinbag gift wheat)
A grid of 4 rows × 4 icons: red apple, baguette, carrot, egg, corn cob, red-capped mushroom, pair of cherries, fish, glass bottle of milk, bunch of grapes, small pile of wooden logs, grey stone, single gold coin, small sack of gold coins, wrapped gift box, sheaf of wheat.

## Planche 4 — plats (fichiers : cheese croissant drumstick sausage shrimp chestnut strawberry pretzel pie honey lobster cake steak chocolate sushi royalcake)
A grid of 4 rows × 4 food icons: wedge of cheese, croissant, roast chicken drumstick, sausage, shrimp, chestnut, strawberry, pretzel, apple pie, honey pot, red lobster, slice of strawberry cake, juicy steak, chocolate bar, sushi, tall tiered celebration cake.

## Planche 5 — plats légendaires (fichiers : gigot turkey crystal amphora oyster flan)
A grid of 2 rows × 3 luxurious golden food icons with a soft magical glow: royal roast leg of lamb, golden roast turkey, sparkling crystal sugar candy, ancient amphora of honey, open oyster with a pearl, golden caramel flan.

## Planche 6 — nature (fichiers : oak fruittree pine bush haybale barrel rock flowers)
A grid of 2 rows × 4 objects: big round leafy oak tree, apple tree with red apples, pine tree, round green bush, round hay bale, wooden barrel, mossy grey rock, small patch of wildflowers.

## Planche 7 — bâtiments (fichiers : den house stall well mill)
A grid of 2 rows × 3 buildings seen from the front, slightly from above (leave the 6th spot empty): the wolf's burrow den from the reference (round wooden door in a grassy hill), a cozy village cottage, a market stall with a striped awning, a stone well with a wooden roof, a farm windmill.
