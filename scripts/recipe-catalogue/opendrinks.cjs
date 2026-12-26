// The recipes taken from Open Drinks (https://github.com/alfg/opendrinks, MIT; notice in docs/recipe-sources.md).
// Quantities are the source's, in ml (1 oz = 30 ml, 1 tablespoon = 15 ml). Wording is ours. `note` says where we differ.
//
//   node scripts/recipe-catalogue/opendrinks.cjs
//
// writes, from this one list: supabase/planned/opendrinks_recipes.sql, the test recipes in scripts/fixtures, and the
// taste and pantry reviews in app/find-my-drink. Safe to repeat. It never connects to the database.
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..', '..')
const RETRIEVED = '2026-12-26T11:00:00+00:00'
const REVIEWED = '2026-12-26'

// An ingredient is [amount, unit, name, pantry id]. No pantry id means optional: it is shown but not required.
const ml = (amount, name, id) => [String(amount), 'ml', name, id]
const ICE = 'Ice'
const RECIPES = [
  // Gin
  { slug: 'basil-smash', name: 'Basil Smash', base: 'gin', method: 'shake', tastes: ['herbal', 'citrusy'], ice: ICE, glass: null, garnish: 'Basil leaf',
    description: 'Gin and lemon shaken with a handful of fresh basil.',
    ingredients: [ml(50, 'Gin', 'gin'), ml(20, 'Lemon juice', 'lemon-juice'), ml(10, 'Sugar syrup', 'sugar-syrup'), ['1', 'bunch', 'Basil leaves', 'basil-leaves']],
    steps: ['Put the basil, lemon juice and sugar syrup in a shaker.', 'Add the gin and fill with ice.', 'Shake hard so the basil breaks up.', 'Strain into a glass of fresh ice and add a basil leaf.'],
    note: 'The source lists the gin but leaves it out of the steps.', why: 'Basil is shaken into gin and lemon.' },
  { slug: 'bees-knees', name: 'Bee’s Knees', base: 'gin', method: 'shake', tastes: ['citrusy', 'sweet'], ice: ICE, glass: 'Cocktail glass', garnish: null,
    description: 'Gin, lemon and honey, shaken cold.',
    ingredients: [ml(40, 'Dry gin', 'gin'), ml(10, 'Lemon juice', 'lemon-juice'), ml(15, 'Honey', 'honey')],
    steps: ['Stir the honey into the gin in a shaker until it loosens.', 'Add the lemon juice and ice, then shake until cold.', 'Strain through a fine sieve into a cocktail glass.'], why: 'Honey sweetens gin and lemon juice.' },
  { slug: 'gimlet', name: 'Gimlet', base: 'gin', method: 'stir', tastes: ['citrusy'], ice: ICE, glass: 'Cocktail glass', garnish: 'Lime wedge',
    description: 'Gin and fresh lime with a little sugar.',
    ingredients: [ml(60, 'Gin', 'gin'), ml(15, 'Sugar syrup', 'sugar-syrup'), ml(15, 'Fresh lime juice', 'fresh-lime-juice')],
    steps: ['Fill a mixing glass with ice.', 'Add the gin, sugar syrup and lime juice, and stir until very cold.', 'Strain into a chilled cocktail glass and add the lime wedge.'], why: 'Lime juice leads, balanced by syrup.' },
  { slug: 'gin-fizz-with-pomegranate', name: 'Pomegranate Gin Fizz', base: 'gin', method: 'build', tastes: ['citrusy', 'fruity'], ice: ICE, glass: 'Wine glass', garnish: 'Rosemary sprig',
    description: 'Gin, lemon and soda over pomegranate seeds.',
    ingredients: [ml(50, 'Gin', 'gin'), ml(120, 'Chilled soda water', 'soda-water'), ml(40, 'Lemon juice', 'lemon-juice'), ['1', 'tablespoon', 'Sugar', 'sugar'], ['1.5', 'tablespoons', 'Pomegranate seeds', 'pomegranate-seeds']],
    steps: ['Stir the sugar into the lemon juice in a large wine glass until it dissolves.', 'Add the pomegranate seeds and gin.', 'Fill the glass with ice and top up with the soda water.', 'Add the rosemary.'], why: 'Lemon and pomegranate carry the drink.' },
  // Vodka
  { slug: 'caipiroska', name: 'Caipiroska', base: 'vodka', method: 'shake', tastes: ['citrusy', 'sweet'], ice: 'Cracked ice', glass: null, garnish: null,
    description: 'Vodka with crushed lime and sugar.',
    ingredients: [ml(60, 'Vodka', 'vodka'), ['1', 'tablespoon', 'Sugar', 'sugar'], ['1', null, 'Lime, cut into quarters', 'lime']],
    steps: ['Press the lime quarters with the sugar to get the juice out. Don’t grind the skin; it turns bitter.', 'Add the vodka and cracked ice.', 'Shake briefly and pour everything into a glass.'], why: 'Whole lime is pressed with sugar.' },
  { slug: 'moscow-mule-simple', name: 'Simple Moscow Mule', base: 'vodka', method: 'build', tastes: ['citrusy'], ice: 'Ice cubes', glass: 'Copper mug or tall glass', garnish: 'Mint leaf',
    description: 'Vodka, lime and lemon topped with ginger ale.',
    ingredients: [ml(60, 'Vodka', 'vodka'), ml(20, 'Lime juice', 'lime-juice'), ml(40, 'Lemon juice', 'lemon-juice'), ml(180, 'Ginger ale, to taste', 'ginger-ale')],
    steps: ['Put several ice cubes in a mug or tall glass.', 'Add the lime juice, lemon juice and vodka.', 'Top up with ginger ale and add the mint leaf.'], note: 'The source gives 60 to 100 ml of vodka. We use 60.', why: 'Lime and lemon with ginger ale.' },
  { slug: 'bloody-mary', name: 'Bloody Mary', base: 'vodka', method: 'shake', tastes: [], ice: ICE, glass: 'Tall glass', garnish: 'Celery stick (optional)', allergens: ['celery', 'fish'],
    description: 'Vodka and tomato juice with lemon, pepper and hot sauce.',
    ingredients: [ml(60, 'Vodka', 'vodka'), ml(120, 'Tomato juice', 'tomato-juice'), ['1', 'wedge', 'Lemon', 'lemon-wedge'], ['1', 'wedge', 'Lime', 'lime-wedge'], ['2', 'dashes', 'Tabasco', 'hot-sauce'], ['2', 'dashes', 'Worcestershire sauce', 'worcestershire-sauce'], ['1', 'pinch', 'Celery salt', 'celery-salt'], ['1', 'pinch', 'Black pepper', 'black-pepper'], ['1', 'pinch', 'Smoked paprika', 'smoked-paprika'], ['2', 'teaspoons', 'Horseradish (optional)', null]],
    steps: ['Rub the glass rim with lemon and dip it in celery salt. Fill the glass with ice.', 'Squeeze the lemon and lime wedges into a shaker and drop them in.', 'Add everything else with ice and shake gently.', 'Strain into the glass.'], note: 'Horseradish is optional here because it is hard to find.', why: 'Savoury, so none of the six flavours fits.' },
  // Rum
  { slug: 'mango-daiquiri', name: 'Mango Daiquiri', base: 'rum', primary: 'white rum', method: 'blend', tastes: ['fruity', 'citrusy'], ice: ICE, glass: 'Cocktail glass', garnish: null,
    description: 'White rum blended with ripe mango and lime.',
    ingredients: [ml(45, 'White rum', 'light-rum'), ml(25, 'Lime juice', 'lime-juice'), ml(15, 'Sugar syrup', 'sugar-syrup'), ['1', null, 'Small ripe mango, chopped', 'mango']],
    steps: ['Put a small scoop of ice in a blender.', 'Add the rum, lime juice, sugar syrup and mango.', 'Blend for about 30 seconds and pour into a cocktail glass.'], note: 'The source gives no amount for the mango.', why: 'Fresh mango with lime juice.' },
  { slug: 'miami-vice', name: 'Miami Vice', base: 'rum', method: 'blend', tastes: ['fruity', 'creamy', 'sweet'], ice: ICE, glass: 'Tall glass', garnish: 'Pineapple slice (optional)',
    description: 'Half strawberry daiquiri, half piña colada, in one glass.',
    ingredients: [ml(60, 'Rum', 'rum'), ml(60, 'Pineapple juice', 'pineapple-juice'), ml(60, 'Coconut cream', 'coconut-cream'), ['1', 'cup', 'Strawberries', 'fresh-strawberries'], ml(15, 'Sugar syrup', 'sugar-syrup'), ml(30, 'Lime juice', 'lime-juice')],
    steps: ['Blend the strawberries, lime juice, sugar syrup, half the rum and a cup of ice. Pour into the glass.', 'Rinse the blender.', 'Blend the pineapple juice, coconut cream, the rest of the rum and another cup of ice.', 'Pour it slowly over the strawberry layer.'], why: 'Strawberry and pineapple with coconut cream.' },
  { slug: 'painkiller', name: 'Painkiller', base: 'rum', method: 'shake', tastes: ['fruity', 'creamy', 'sweet'], ice: 'Crushed ice', glass: 'Tall glass', garnish: 'Pineapple wedge',
    description: 'Dark rum with pineapple, orange and coconut.',
    ingredients: [ml(60, 'Dark rum', 'dark-rum'), ml(120, 'Pineapple juice', 'pineapple-juice'), ml(30, 'Fresh orange juice', 'orange-juice'), ml(30, 'Cream of coconut', 'cream-of-coconut'), ['1', 'pinch', 'Grated nutmeg', 'nutmeg']],
    steps: ['Shake the rum, pineapple juice, orange juice and cream of coconut briefly with ice.', 'Strain over crushed ice.', 'Grate the nutmeg on top and add the pineapple wedge.'], note: 'The source says a cup of nutmeg, a clear slip. It names Pusser’s, a dark rum we don’t list.', why: 'Pineapple and orange with coconut.' },
  { slug: 'planters-punch', name: 'Planter’s Punch', base: 'rum', method: 'shake', tastes: ['citrusy', 'sweet'], ice: ICE, glass: 'Highball glass', garnish: 'Orange slice',
    description: 'Dark rum, lime and grenadine with a splash of soda.', extra: ['angostura bitters'],
    ingredients: [ml(50, 'Dark rum', 'dark-rum'), ml(30, 'Lime juice', 'lime-juice'), ml(10, 'Grenadine', 'grenadine'), ml(15, 'Sugar syrup', 'sugar-syrup'), ['1', 'splash', 'Soda water', 'soda-water'], ['2', 'dashes', 'Angostura bitters', 'bitters']],
    steps: ['Shake the rum, lime juice, grenadine and sugar syrup with ice.', 'Strain into a tall glass of fresh ice.', 'Top with soda and stir gently.', 'Add the bitters and the orange slice.'], note: 'We add the soda at the end only, so it isn’t shaken.', why: 'Lime with grenadine and syrup.' },
  { slug: 'bees-kiss', name: 'Bee’s Kiss', base: 'rum', primary: 'white rum', method: 'shake', tastes: ['creamy', 'sweet'], ice: ICE, glass: 'Cocktail glass', garnish: 'Grated nutmeg', allergens: ['milk'],
    description: 'White rum, cream and honey, with nutmeg on top.',
    ingredients: [ml(40, 'White rum', 'light-rum'), ml(30, 'Fresh cream', 'fresh-cream'), ['2', 'teaspoons', 'Honey', 'honey'], ['1', 'pinch', 'Grated nutmeg', 'nutmeg']],
    steps: ['Stir the honey into the rum in a shaker until it loosens.', 'Add the cream and ice, and shake until cold.', 'Strain into a cocktail glass and grate the nutmeg on top.'], why: 'Cream and honey lead.' },
  { slug: 'kokum-stings', name: 'Kokum Sting', base: 'rum', method: 'shake', tastes: ['citrusy', 'herbal'], ice: ICE, glass: 'Old-fashioned glass', garnish: 'Curry leaf',
    description: 'Rum with kokum, lime, ginger and curry leaves.',
    ingredients: [ml(45, 'Rum', 'rum'), ml(20, 'Kokum syrup', 'kokum-syrup'), ml(20, 'Lime juice', 'lime-juice'), ['2', 'teaspoons', 'Sugar', 'sugar'], ['4', null, 'Curry leaves', 'curry-leaves'], ['1', 'slice', 'Fresh ginger', 'fresh-ginger']],
    steps: ['Crush the ginger in a shaker and add the curry leaves, lightly torn.', 'Add the rum, kokum syrup, lime juice, sugar and ice. Shake well.', 'Strain over ice in a short glass and add a curry leaf.'], note: 'The source gives the sugar as 10 ml.', why: 'Sour kokum and lime with curry leaf and ginger.' },
  // Whisky
  { slug: 'whiskey-smash', name: 'Whiskey Smash', base: 'whisky', primary: 'bourbon', method: 'shake', tastes: ['citrusy', 'herbal'], ice: 'Ice cubes', glass: 'Old-fashioned glass', garnish: 'Mint sprig',
    description: 'Bourbon shaken with lemon and mint.',
    ingredients: [ml(50, 'Bourbon', 'bourbon'), ml(22.5, 'Lemon juice', 'lemon-juice'), ml(22.5, 'Sugar syrup', 'sugar-syrup'), ['8', null, 'Mint leaves', 'fresh-mint-leaves']],
    steps: ['Put everything in a shaker and fill it with ice.', 'Shake well.', 'Strain through a fine sieve over fresh ice.', 'Clap the mint sprig between your hands and add it.'], note: 'The source gives no number for the mint leaves.', why: 'Lemon and mint with bourbon.' },
  { slug: 'maple-bourbon-smash', name: 'Maple Bourbon Smash', base: 'whisky', primary: 'bourbon', method: 'stir', tastes: ['citrusy', 'sweet'], ice: 'One large ice cube', glass: 'Old-fashioned glass', garnish: 'Lemon twist',
    description: 'Bourbon, lemon and maple syrup over one big cube.',
    ingredients: [ml(60, 'Bourbon', 'bourbon'), ml(30, 'Maple syrup', 'maple-syrup'), ml(30, 'Fresh lemon juice', 'fresh-lemon-juice')],
    steps: ['Stir the bourbon, maple syrup and lemon juice with ice for about 20 seconds.', 'Strain over a large ice cube.', 'Add the lemon twist.'], why: 'Maple syrup against lemon juice.' },
  { slug: 'old-fashioned', name: 'Old Fashioned', base: 'whisky', method: 'stir', tastes: ['bitter'], ice: 'One large ice cube', glass: 'Old-fashioned glass', garnish: 'Orange peel (optional)', extra: ['bitters'],
    description: 'Whisky with a little sugar and bitters.',
    ingredients: [ml(60, 'Whisky', 'whisky'), ['1.5', 'teaspoons', 'Sugar syrup', 'sugar-syrup'], ['4', 'dashes', 'Bitters', 'bitters']],
    steps: ['Put a large ice cube in a short glass.', 'Add the sugar syrup and bitters, then the whisky.', 'Stir gently until cold.'], note: 'The source gives 60 to 120 ml of whisky and 4 to 6 dashes. We use the lower of each.', why: 'Bitters season the whisky.' },
  { slug: 'irish-coffee', name: 'Irish Coffee', base: 'whisky', method: 'hot', tastes: ['creamy', 'sweet', 'bitter'], ice: null, glass: 'Heatproof glass or mug', garnish: null, temp: 'hot', allergens: ['milk'], caffeine: true,
    description: 'Hot coffee and Irish whiskey under soft cream.',
    ingredients: [ml(45, 'Irish whiskey', 'irish-whiskey'), ml(120, 'Hot fresh coffee', 'hot-coffee'), ml(15, 'Sugar syrup', 'sugar-syrup'), ['2', 'tablespoons', 'Heavy cream', 'heavy-cream']],
    steps: ['Whip the cream until thick but still pourable.', 'Warm the glass with hot water, then empty it.', 'Stir the whiskey, sugar syrup and hot coffee together in the glass.', 'Spoon the cream gently on top.'], note: 'The source gives ranges and no amount for the cream.', why: 'Coffee and sugar under cream.' },
  // Tequila
  { slug: 'tequila-sunrise', name: 'Tequila Sunrise', base: 'tequila', method: 'build', tastes: ['fruity', 'sweet'], ice: 'Ice cubes', glass: 'Highball glass', garnish: null,
    description: 'Tequila and orange juice with grenadine sinking through.',
    ingredients: [ml(60, 'Tequila', 'tequila'), ml(120, 'Orange juice', 'orange-juice'), ['1.5', 'teaspoons', 'Grenadine', 'grenadine']],
    steps: ['Fill a tall glass with ice.', 'Add the tequila, then the orange juice.', 'Pour the grenadine in slowly and let it sink. Don’t stir.'], why: 'Orange juice with grenadine.' },
  { slug: 'batanga', name: 'Batanga', base: 'tequila', method: 'build', tastes: ['sweet', 'citrusy'], ice: ICE, glass: 'Highball glass', garnish: 'Lime wedge', caffeine: true,
    description: 'Tequila, cola and lime with a salted rim.',
    ingredients: [ml(45, 'Tequila', 'tequila'), ml(15, 'Fresh lime juice', 'fresh-lime-juice'), ml(120, 'Cola', 'cola'), ['1', 'pinch', 'Salt, for the rim', 'salt-for-rim']],
    steps: ['Salt the rim of a tall glass and fill it with ice.', 'Add the lime juice and tequila.', 'Top with cola, stir gently and add the lime wedge.'], note: 'The source asks for blanco. Our agave spirit is a reposado, which also works.', why: 'Cola with fresh lime.' },
  { slug: 'ranch-water', name: 'Ranch Water', base: 'tequila', method: 'build', tastes: ['citrusy'], ice: ICE, glass: 'Highball glass', garnish: 'Lime wedge',
    description: 'Tequila, lime and sparkling water. Nothing sweet.',
    ingredients: [ml(60, 'Tequila', 'tequila'), ml(22.5, 'Fresh lime juice', 'fresh-lime-juice'), ml(120, 'Chilled sparkling water', 'sparkling-water')],
    steps: ['Fill a tall glass with ice.', 'Add the tequila and lime juice.', 'Top with sparkling water, stir gently and add the lime wedge.'], note: 'The source asks for blanco. Our agave spirit is a reposado, which also works.', why: 'Lime juice and sparkling water.' },
  { slug: 'spicy-tamarind-margarita', name: 'Spicy Tamarind Margarita', base: 'tequila', method: 'shake', tastes: ['citrusy', 'sweet'], ice: 'Ice cubes', glass: null, garnish: 'Lime slice',
    description: 'Tequila with imli, lime and chilli.',
    ingredients: [ml(60, 'Tequila', 'tequila'), ml(30, 'Tamarind paste', 'tamarind-paste'), ml(30, 'Lime juice', 'lime-juice'), ml(15, 'Sugar syrup', 'sugar-syrup'), ['0.25', 'teaspoon', 'Chilli powder', 'chilli-powder'], ['1', 'tablespoon', 'Salt, for the rim', 'salt-for-rim']],
    steps: ['Run a lime slice around the rim and dip it in salt.', 'Shake the tequila, tamarind paste, lime juice, sugar syrup and chilli powder with ice for 15 to 20 seconds.', 'Strain into the glass over fresh ice and add the lime slice.'], why: 'Sour tamarind and lime with syrup.' },
  // Brandy
  { slug: 'brandy-sour', name: 'Brandy Sour', base: 'brandy', method: 'stir', tastes: ['citrusy'], ice: ICE, glass: 'Highball glass', garnish: null, extra: ['angostura bitters'],
    description: 'Brandy with lemon and bitters. Dry, not sweet.',
    ingredients: [ml(60, 'Brandy', 'brandy'), ml(10, 'Lemon juice', 'lemon-juice'), ['2', 'dashes', 'Angostura bitters', 'bitters']],
    steps: ['Stir the brandy, lemon juice and bitters with ice.', 'Strain into a glass of fresh ice.'], note: 'The source gives 2 to 4 drops of bitters.', why: 'Lemon juice and bitters, no sugar.' },
  // Wine
  { slug: 'kalimotxo', name: 'Kalimotxo', base: 'wine', method: 'build', tastes: ['sweet', 'fruity'], ice: ICE, glass: 'Tall glass', garnish: 'Lemon or lime wedge', caffeine: true,
    description: 'Equal parts red wine and cola over ice.',
    ingredients: [ml(120, 'Red wine', 'red-wine'), ml(120, 'Cola', 'cola')],
    steps: ['Fill a tall glass with ice.', 'Pour in the red wine, then the cola.', 'Squeeze in the lemon or lime wedge and stir.'], why: 'Red wine and cola.' },
  { slug: 'mulled-wine', name: 'Mulled Wine', base: 'wine', method: 'hot', tastes: ['sweet', 'fruity'], ice: null, glass: 'Heatproof glass or mug', garnish: null, temp: 'hot', yield: '1 bottle of wine, to share', servings: null,
    description: 'Red wine warmed with cinnamon and orange.',
    ingredients: [['1', 'bottle', 'Red wine', 'red-wine'], ['1', null, 'Orange, sliced', 'orange'], ['4', 'sticks', 'Cinnamon', 'cinnamon-sticks'], ['0.25', 'cup', 'Sugar', 'sugar']],
    steps: ['Put everything in a large pan over medium heat.', 'Stir until the sugar dissolves.', 'As soon as it starts to bubble, turn the heat down low.', 'Keep it warm for 20 minutes, then serve hot.'], why: 'Sugar and orange in red wine.' },
  { slug: 'clericot', name: 'Clericot', base: 'wine', method: 'batch', tastes: ['fruity', 'citrusy'], ice: ICE, glass: 'Jug', garnish: null, yield: '1 jug, to share', servings: null,
    description: 'White wine, orange juice and cut fruit in a jug.',
    ingredients: [ml(500, 'Dry white wine', 'white-wine'), ml(200, 'Lemon soda', 'lemon-soda'), ['1', 'cup', 'Orange juice', 'orange-juice'], ['2', 'cups', 'Mixed fruit, chopped', 'mixed-fruit']],
    steps: ['Cut the fruit into bite-size pieces. Orange, kiwi, apple and pineapple all work.', 'Put it in a large jug.', 'Add the orange juice, lemon soda and wine.', 'Add plenty of ice and serve.'], why: 'Fruit and orange juice in white wine.' },
  { slug: 'hugo', name: 'Hugo', base: 'wine', method: 'build', tastes: ['herbal', 'sweet'], ice: 'Ice cubes', glass: 'Wine glass', garnish: 'Lime slice',
    description: 'Sparkling wine with elderflower, mint and soda.',
    ingredients: [ml(100, 'Sparkling wine', 'sparkling-wine'), ml(25, 'Elderflower syrup', 'elderflower-syrup'), ml(50, 'Soda water', 'soda-water'), ['2', null, 'Mint leaves', 'fresh-mint-leaves']],
    steps: ['Press the mint lightly and put it in a wine glass with ice.', 'Add the elderflower syrup, sparkling wine and soda water.', 'Stir gently and add the lime slice.'], note: 'The source asks for Prosecco. We say sparkling wine, which we list.', why: 'Elderflower syrup and mint.' },
  { slug: 'bellini', name: 'Bellini', base: 'wine', method: 'build', tastes: ['fruity', 'sweet'], ice: null, glass: 'Champagne flute', garnish: null,
    description: 'Peach juice and sparkling wine with a little raspberry.',
    ingredients: [ml(60, 'Peach juice', 'peach-juice'), ml(120, 'Chilled sparkling wine', 'sparkling-wine'), ml(15, 'Raspberry juice', 'raspberry-juice')],
    steps: ['Pour the peach juice into a flute.', 'Add the sparkling wine slowly and leave it for a minute.', 'Pour the raspberry juice on top.'], why: 'Peach and raspberry juice.' },
  // Beer
  { slug: 'monaco', name: 'Monaco', base: 'beer', method: 'build', tastes: ['sweet', 'fruity'], ice: null, glass: 'Beer glass', garnish: null, allergens: ['gluten'],
    description: 'Cold beer with lemonade and grenadine.',
    ingredients: [ml(150, 'Cold lager', 'beer'), ['2', 'teaspoons', 'Grenadine', 'grenadine'], ml(60, 'Fizzy lemonade', 'lemonade')],
    steps: ['Pour the grenadine into the glass.', 'Add the lemonade.', 'Top up slowly with the beer.'], why: 'Grenadine and lemonade sweeten the beer.' },
  { slug: 'colombian-michelada', name: 'Michelada', base: 'beer', method: 'build', tastes: ['citrusy', 'bitter'], ice: null, glass: 'Beer glass', garnish: null, allergens: ['gluten'],
    description: 'Cold beer with fresh lime and a salted rim.',
    ingredients: [['1', 'bottle', 'Cold lager', 'beer'], ['1', null, 'Lime, halved', 'lime'], ['1', 'pinch', 'Salt, for the rim', 'salt-for-rim']],
    steps: ['Wet the rim of the glass with lime and dip it in salt.', 'Squeeze both lime halves into the glass.', 'Pour in the beer.'], note: 'This is the simple Colombian version, without sauces.', why: 'Lime juice in lager.' },
]

const EQUIPMENT = { shake: ['Cocktail shaker', 'Strainer'], stir: ['Mixing glass', 'Stirring utensil', 'Strainer'], blend: ['Blender'], build: ['Serving glass', 'Spoon'], batch: ['Large jug', 'Spoon'], hot: ['Heatproof glass or mug', 'Spoon'] }
const cap = value => value[0].toUpperCase() + value.slice(1)

// The shape server/recipes.ts returns, so the tests and the signatures match what the site reads.
const toRow = r => {
  const details = r.ingredients.map(([amount, unit, name]) => ({ raw: [amount, unit, name].filter(Boolean).join(' '), name, unit, amount }))
  return {
    id: 'od-' + r.slug, name: r.name, description: r.description, category: cap(r.base), baseSpirit: r.base, alcoholType: 'cocktail',
    ingredients: details.map(d => d.raw), preparation: r.steps, ingredientDetails: details,
    recipeYield: r.yield ?? '1 drink', servings: r.servings === undefined ? 1 : r.servings, preparationMethod: r.method, prepTimeMin: null,
    iceType: r.ice, allergens: r.allergens ?? null, hasCaffeine: r.caffeine ?? null, glassware: r.glass, garnish: r.garnish, abv: null, featured: false,
    sourceName: 'opendrinks', sourceUrl: 'https://github.com/alfg/opendrinks/blob/master/src/recipes/' + r.slug + '.json',
    sourceRetrievedAt: RETRIEVED, contentOrigin: 'allcheers_original_from_facts', imageUrl: null, imageAlt: null,
  }
}

const text = value => value === null ? 'null' : `'${String(value).replace(/'/g, "''")}'`
const json = value => text(JSON.stringify(value)) + '::jsonb'
const list = value => value === null ? 'null' : `array[${value.map(text).join(', ')}]::text[]`
function toSql(rows) {
  const columns = 'id, name, description, category, base_spirit, alcohol_type, ingredients, preparation, ingredient_details, recipe_yield, servings, preparation_method, ice_type, serving_temp, allergens, has_caffeine, glassware, garnish, source_name, source_url, source_retrieved_at, content_origin, recipe_quality_issues, editorial_ready, status'
  const values = rows.map((r, i) => '(' + [text(r.id), text(r.name), text(r.description), text(r.category), text(r.baseSpirit), text(r.alcoholType), json(r.ingredients), json(r.preparation), json(r.ingredientDetails), text(r.recipeYield), r.servings ?? 'null', text(r.preparationMethod), text(r.iceType),
    text(RECIPES[i].temp ?? 'iced'), list(r.allergens), r.hasCaffeine ?? 'null', text(r.glassware), text(r.garnish), text(r.sourceName), text(r.sourceUrl), text(r.sourceRetrievedAt), text(r.contentOrigin), "'{}'::text[]", 'true', "'published'"].join(', ') + ')')
  const updates = columns.split(', ').filter(c => c !== 'id').map(c => `${c} = excluded.${c}`).join(', ')
  return `-- Adds ${rows.length} recipes from Open Drinks (MIT) and files Mimosa under wine, so every cocktail's base is a kind of drink in the catalogue.
-- Written by scripts/recipe-catalogue/opendrinks.cjs: change that and run it again. Run with psql -1. Safe to repeat.
-- Not live while it is in supabase/planned/ (see supabase/README.md).

alter table public.drinks drop constraint drinks_source_name_check;
alter table public.drinks add constraint drinks_source_name_check
  check (source_name is null or source_name = any (array['drinknation'::text, 'mindfulmocktail'::text, 'opendrinks'::text]));

update public.drinks set base_spirit = 'wine', category = 'Wine' where id = 'dn-mimosa' and base_spirit = 'champagne';

insert into public.drinks (${columns}) values
${values.join(',\n')}
on conflict (id) do update set ${updates};
`
}

function main() {
  const load = require('../fixtures/load-ts.cjs')()
  const file = name => path.join(root, name)
  const read = name => JSON.parse(fs.readFileSync(file(name), 'utf8'))
  const write = (name, value) => fs.writeFileSync(file(name), typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n')
  const { pantrySignature } = load('app/find-my-drink/pantry.ts')
  const { discoverySignature } = load('app/find-my-drink/discovery.ts')
  const added = RECIPES.map(toRow)
  const ours = row => (row.id ?? row.recipeId).startsWith('od-')

  const FIXTURE = 'scripts/fixtures/guided-discovery/recipes.json'
  const kept = read(FIXTURE).filter(row => !ours(row)).map(row => row.id === 'dn-mimosa' ? { ...row, baseSpirit: 'wine', category: 'Wine' } : row)
  write(FIXTURE, [...kept, ...added])

  const DISCOVERY = 'app/find-my-drink/discovery-audit.json'
  const mimosa = kept.find(row => row.id === 'dn-mimosa')
  write(DISCOVERY, [...read(DISCOVERY).filter(row => !ours(row)).map(row => row.recipeId === 'dn-mimosa' ? { ...row, sourceSignature: discoverySignature(mimosa) } : row),
    ...added.map((row, i) => ({ recipeId: row.id, sourceSignature: discoverySignature(row), version: 1, reviewedAt: REVIEWED, tastes: RECIPES[i].tastes, primaryBase: RECIPES[i].primary ?? RECIPES[i].base,
      additionalAlcohol: RECIPES[i].extra ?? [], occasions: [], tasteRationale: RECIPES[i].why, nonAlcoholicPath: 'not-applicable', pathNote: null, pantryReview: null }))])

  const PANTRY = 'app/find-my-drink/pantry-audit.json'
  write(PANTRY, [...read(PANTRY).filter(row => !ours(row)), ...added.map((row, i) => ({
    recipeId: row.id, sourceSignature: pantrySignature(row),
    requirements: [...RECIPES[i].ingredients.flatMap(([, , name, id], n) => id ? [{ ingredientId: id, label: name.split(',')[0], quantityText: row.ingredients[n] }] : []),
      ...(row.iceType ? [{ ingredientId: 'ice', label: 'Ice', quantityText: null }] : [])],
    equipment: EQUIPMENT[row.preparationMethod],
  }))])
  write('supabase/planned/opendrinks_recipes.sql', toSql(added))
  console.log(added.length, 'recipes written:', Object.entries(Object.groupBy(added, r => r.baseSpirit)).map(([k, v]) => `${v.length} ${k}`).join(', '))
}
module.exports = { RECIPES }
if (require.main === module) main()
