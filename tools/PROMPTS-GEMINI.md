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

## Planche 5 — plats légendaires et graines (fichiers : gigot turkey crystal amphora oyster flan frostflower firetomato rareseed epicseed legseed volcspice)
A grid of 3 rows × 4 icons. First row and the first 2 of the second row are luxurious golden food icons with a soft magical glow: royal roast leg of lamb, golden roast turkey, sparkling crystal sugar candy, ancient amphora of honey, open oyster with a pearl, golden caramel flan. Then: icy blue frost flower, flaming red fire tomato, glowing yellow rare magic seed, glowing blue epic magic seed, glowing golden legendary magic seed with stars, small pouch of smoking volcanic spice.

## Planche 6 — nature (fichiers : oak fruittree pine snowpine palm deadtree bush berrybush)
A grid of 2 rows × 4 objects: big round leafy oak tree, apple tree with red apples, green pine tree, pine tree covered in snow, palm tree, bare dead tree, round green bush, round bush with red berries.

## Planche 7 — bâtiments du village (fichiers : den house barn cabin chalet mill)
A grid of 2 rows × 3 buildings seen from the front, slightly from above: the wolf's burrow den from the reference (round wooden door in a grassy hill with flowers), a cozy village cottage with a red roof, a red wooden farm barn, a small wooden log cabin in the forest, a mountain chalet with a snowy roof, a farm windmill.

## Planche 7b — bâtiments des régions (fichiers : castle igloo crystalcave lavahouse beachhut warehouse)
A grid of 2 rows × 3 buildings seen from the front, slightly from above: a small stone castle tower with a blue flag, a snow igloo, a glowing blue crystal cave entrance, a dark volcanic rock house with glowing lava cracks, a straw beach hut on stilts, a wooden harbor warehouse with crates.

## Planche 7c — ateliers (fichiers : bakery pastry kitchen workshop construction)
A grid of 2 rows × 3 buildings seen from the front, slightly from above (leave the 6th spot empty): a bakery with a bread sign and a chimney, a pink pastry shop with a cake sign, a restaurant kitchen with a cooking-pot sign and smoke, a magical legendary workshop tower with purple glowing windows, a construction site with wooden scaffolding and planks.

## Planche 8 — ingrédients 1 (fichiers : prism phoenix berries peaksalt thunderberry swampherb ghostmist glowspore moonflower icefruit snowflake lavapepper ember barley rye edelweiss)
A grid of 4 rows × 4 ingredient icons: glowing blue crystal prism shard, red and gold phoenix feather, bunch of wild blueberries, small jar of pink summit salt, purple berry crackling with lightning, green marsh herb, little glass jar of swirling ghost mist, glowing purple mushroom spore, white glowing moon flower, sweet blue icicle fruit, sparkling eternal snowflake, red hot chili pepper with small flames, glowing ember in a small iron dish, ear of barley, ear of rye, white edelweiss flower.

## Planche 9 — ingrédients 2 (fichiers : mint potato lemon seaweed seaspice cocoa blackberry marshflower oddroot royalgrape truffle nobleherb sugarcrystal sunflower pumpkin polarberry)
A grid of 4 rows × 4 ingredient icons: sprig of mint, potato, lemon, bundle of green seaweed, seashell filled with sea spices, open cocoa pod with beans, blackberries, pink marsh flower, strange twisted purple root, bunch of royal purple grapes with a tiny golden crown, black truffle, bundle of noble herbs tied with a ribbon, pink sugar crystal, sunflower head full of seeds, orange pumpkin, pale blue frosty polar berries.
