// Native direction of the artwork, independent of team, ownership or rarity.
// Straight-on portraits are grouped with their series. Sprite sheets and
// masked video use the same orientation as the corresponding still.
const rightFacing = new Set([
  'tideglow', 'pebblefin', 'foamferret', 'seasprout', 'mistotter',
  'sailskipper', 'kelpcub', 'shellmole', 'starheron', 'reefrabbit',
  'bubbleyak', 'covegecko', 'cloudsail', 'moonmanta', 'driftturtle',
  'coralhare', 'gullwolf', 'pearlbadger', 'rainseal', 'compasscrab',
  'cloudfinch', 'tidellama', 'coralflare', 'lanternlynx', 'currentowl',
  'seaglasspanda', 'cyclonedolphin', 'sunkenram', 'reefgryphon', 'echojelly',
  'aurorawolf', 'stormibis', 'mapleopard', 'tideserpent', 'prismorca',
  'cometcrane', 'crystalboar', 'nebulafox', 'atlaswhale', 'opalgriffin',
  'solaraxolotl', 'meridiantiger', 'aurorakirin', 'eclipseowl', 'stellarmanta',
  'tidephoenix', 'aetherdragon', 'cosmicnautilus', 'infinitywhale', 'astraltide',
  'w2-belljerboa', 'w2-pinhedgehog', 'w2-buttonbeetle', 'w2-mirrorpuffin', 'w2-magnetmantis',
  'w2-gearpangolin', 'w2-silvermarlin', 'w2-belljelly', 'w2-scalebeast', 'w2-gildedmyriapod',
  'w2-mushroomfrog', 'w2-podcaterpillar', 'w2-mossbadger', 'w2-flowersnail', 'w2-bamboomantis',
  'w2-berrysquirrel', 'w2-mapleglider', 'w2-orchidbee', 'w2-banyansloth', 'w2-forestmoose',
  'w2-dewmanatee', 'w2-bubbleanemone', 'w2-rainduck', 'w2-ribbonskater', 'w2-icesquid',
  'w2-springaxolotl', 'w2-glassseahorse', 'w2-tideplatypus', 'w2-glacierbeluga', 'w2-abyssnautilus',
  'w2-embergecko', 'w2-sparrowcoal', 'w2-lanternfirefly', 'w2-peppernewt', 'w2-cinderrooster',
  'w2-furnaceboar', 'w2-cometkangaroo', 'w2-sunlotus', 'w2-phoenixcricket', 'w2-dawnmanticore',
  'w2-pebblewombat', 'w2-claymole', 'w2-sandfennec', 'w2-amberant', 'w2-crystalstar',
  'w2-terracedillo', 'w2-canyontapir', 'w2-geodeoctopus', 'w2-mountainyak', 'w2-worldtortoise',
]);

export function artworkFacing(id: string): 'left' | 'right' {
  return rightFacing.has(id) ? 'right' : 'left';
}
