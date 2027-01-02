// Everything the page says, in French: English -> French, in the order of the places it stands in.
// # is a number, ~ a length of time (see src/i18n.js). node tools/words.mjs says what is missing here.
const UNIT = { second: 'seconde', minute: 'minute', hour: 'heure', day: 'jour' };
export const unit = (n, u) => UNIT[u] + (n < 2 ? '' : 's');

const T = {
  // ---- the start -----------------------------------------------------------------------------------
  'When the power fails: two nuclear stations, one disaster': 'Quand le courant lâche : deux centrales nucléaires, un désastre',
  'Two nuclear stations go through the same accidents, side by side. One is cooled by pumps, the other by gravity, water and air. Cut open, in 3D, in your browser.':
    'Deux centrales nucléaires vivent les mêmes accidents, côte à côte. L’une est refroidie par des pompes, l’autre par la gravité, l’eau et l’air. En coupe, en 3D, dans votre navigateur.',
  'When the power fails': 'Quand le courant lâche',
  'Two nuclear stations, the same disaster. One is cooled by pumps. The other needs only gravity, water and air. Cut them open and see which one holds.':
    'Deux centrales nucléaires, le même désastre. L’une est refroidie par des pompes. L’autre n’a besoin que de la gravité, de l’eau et de l’air. Ouvrez-les, et voyez laquelle tient.',
  Start: 'Commencer',
  'With a narrator. Turn your sound on.': 'Avec un narrateur. Montez le son.',
  'Building two power stations': 'Construction de deux centrales',
  'This page needs a browser with WebGL 2.': 'Cette page a besoin d’un navigateur avec WebGL 2.',
  'Two nuclear stations on a coast, cut open': 'Deux centrales nucléaires sur une côte, vues en coupe',

  // ---- the bar ---------------------------------------------------------------------------------------
  Active: 'Active',
  Passive: 'Passive',
  Both: 'Les deux',
  Guided: 'Guidé',
  'Active station': 'Centrale active',
  'Passive station': 'Centrale passive',
  'Whole station': 'Centrale',
  Reactor: 'Réacteur',
  Core: 'Cœur',
  'Turbine hall': 'Turbine',
  'Backup power': 'Secours',
  Roof: 'Toit',
  'From the air': 'Vue du ciel',
  Follow: 'Suivre',
  'the story': 'l’histoire',
  'Break something': 'Casser quelque chose',
  Pause: 'Pause',
  Play: 'Lecture',
  Back: 'Retour',
  Next: 'Suivant',
  Time: 'Temps',
  View: 'Vue',
  Speed: 'Vitesse',
  Labels: 'Étiquettes',
  Sound: 'Son',
  Settings: 'Réglages',
  Help: 'Aide',
  Close: 'Fermer',
  'Start again': 'Recommencer',
  'Start this story again': 'Recommencer cette histoire',
  'How to watch': 'Façon de regarder',
  'A narrator shows one station after the other': 'Un narrateur montre une centrale après l’autre',
  'Let the story choose the view': 'Laisser l’histoire choisir la vue',

  // ---- the clock ---------------------------------------------------------------------------------------
  'Day #, #:#': 'Jour #, #:#',
  'Day #, #:#, before': 'Jour #, #:#, avant l’accident',
  'Day #, #:#, ~ in': 'Jour #, #:#, après ~',
  'Step # of #': 'Étape # sur #',
  '~ = ~': '~ = ~',
  'Real speed × #': 'Vitesse réelle × #',
  'The clock stands still': 'L’horloge est arrêtée',
  'The same moment again': 'Le même moment, revu',
  'The same moment': 'Le même moment',
  'Leftover heat': 'Chaleur restante',
  '#%': '# %',

  // ---- the chain ---------------------------------------------------------------------------------------
  'needs pumps': 'dépend de pompes',
  'needs only gravity': 'dépend de la gravité',
  'passive safety off': 'sûreté passive coupée',
  Heat: 'La chaleur',
  goes: 'part',
  to: '',
  'the sea': 'dans la mer',
  'the pool': 'dans le bassin',
  'the outside air': 'dans l’air',
  'the open air': 'à l’air libre',
  'the sky, as steam': 'au ciel, en vapeur',
  nowhere: 'nulle part',
  Electricity: 'Électricité',
  Pumps: 'Pompes',
  Gravity: 'Gravité',
  Water: 'Eau',
  Fuel: 'Combustible',
  Walls: 'Enceinte',
  so: 'donc',
  'power lines': 'lignes',
  'diesel engines': 'moteurs diesel',
  'batteries only': 'batteries seules',
  none: 'aucune',
  running: 'en marche',
  stopped: 'à l’arrêt',
  waiting: 'en attente',
  'at work': 'au travail',
  'one steam pump': 'pompe à vapeur',
  'small ones only': 'les petites seules',
  'emergency pumps': 'pompes de secours',
  'boiler water only': 'dernière eau',
  'pool falls in': 'le bassin tombe',
  'rain falls back in': 'la pluie retombe',
  full: 'niveau plein',
  gone: 'plus d’eau',
  'fuel is bare': 'combustible à nu',
  melted: 'fondu',
  melting: 'en fusion',
  'cooling down': 'refroidit',
  'radiation out': 'fuite radioactive',
  'blown open': 'à ciel ouvert',
  leaking: 'fuit',
  'under pressure': 'sous pression',
  closed: 'étanche',
  'power lines down': 'lignes coupées',
  earthquake: 'séisme',
  'engines fail to start': 'diesels en panne',
  'engines wrecked': 'diesels détruits',
  'engines start': 'diesels démarrés',
  'engines drowned': 'diesels noyés',
  'batteries drowned': 'batteries noyées',
  'batteries empty': 'batteries vides',
  'batteries burnt': 'batteries brûlées',
  'pumps slowed down': 'pompes ralenties',
  'cables burnt': 'câbles brûlés',
  'started by hand': 'démarrées à la main',
  'sea water blocked': 'eau de mer bloquée',
  'big pumps too hot': 'grosses pompes trop chaudes',
  'main pumps stopped': 'pompes principales arrêtées',
  'drains clogged': 'grilles bouchées',
  'valve opened by itself': 'vanne ouverte toute seule',
  'pool cracked': 'bassin fissuré',
  'last valve opened': 'dernière vanne ouverte',
  'pool pipe broken': 'tuyau du bassin cassé',
  'pool drains away': 'le bassin se vide',
  'steam pipe broken': 'tuyau de vapeur cassé',
  'boiler pipe broken': 'alimentation cassée',
  'sea pipe broken': 'conduite de mer cassée',
  'spare pipe broken': 'tuyau de secours cassé',
  'valve stuck open': 'soupape coincée',
  'crew turns water down': 'l’équipe réduit l’eau',
  'valve closed': 'soupape fermée',
  'crew turns water up': 'l’équipe rouvre l’eau',
  'pipe burst': 'tuyau rompu',
  'reaction runs wild': 'réaction emballée',
  'burnt through its pot': 'cuve percée',
  'hydrogen burns': 'l’hydrogène brûle',
  'steam let out': 'vapeur relâchée',
  'wall splits': 'le mur se fend',
  'hydrogen explodes': 'explosion d’hydrogène',
  'blown apart': 'pulvérisée',
  'wall torn open': 'mur éventré',
  'Reactor destroyed': 'Réacteur détruit',
  'Fuel bare for ~': 'Combustible à nu depuis ~',
  'Too late: the fuel has melted': 'Trop tard : le combustible a fondu',
  'Fuel under water again': 'Combustible à nouveau sous l’eau',
  'The reaction runs wild': 'La réaction s’emballe',
  'Fuel bare in ~': 'Combustible à nu dans ~',
  'Leaking. Fuel bare in ~': 'Fuite. À nu dans ~',
  'Nothing cools it for now': 'Rien ne le refroidit pour l’instant',
  'Gravity stopped. Fuel bare in ~': 'Plus de gravité. À nu dans ~',
  'No pump left. Fuel bare in ~': 'Plus de pompe. À nu dans ~',
  'Cooling still works': 'Refroidi, pour l’instant',
  'Cooling works, no power needed': 'Refroidi, sans courant',
  'Cooling works': 'Refroidi',

  // ---- the labels ----------------------------------------------------------------------------------------
  Boiler: 'Générateur de vapeur',
  Turbine: 'Turbine',
  Generator: 'Alternateur',
  Condenser: 'Condenseur',
  'Power line': 'Ligne électrique',
  'Backup diesels': 'Diesels de secours',
  'Diesel engines': 'Moteurs diesel',
  Batteries: 'Batteries',
  'Water pool': 'Bassin d’eau',
  'Roof tank': 'Réservoir du toit',
  'Spare water': 'Réserve d’eau',
  'Main pump': 'Pompe principale',
  'Emergency pump': 'Pompe de secours',
  'Drying plates': 'Plaques de séchage',
  'They catch the last drops in the steam, so that only dry steam reaches the turbine.':
    'Elles retiennent les dernières gouttes de la vapeur, pour que seule de la vapeur sèche atteigne la turbine.',
  'Steam passes.': 'La vapeur passe.',
  'Hardly any steam comes.': 'Presque plus de vapeur.',
  Crane: 'Pont roulant',
  'Lifts the lid and the fuel when the reactor is opened, about every 18 months.':
    'Il soulève le couvercle et le combustible quand on ouvre le réacteur, environ tous les 18 mois.',
  'Fallen, with the roof.': 'Tombé, avec le toit.',
  'Parked.': 'À l’arrêt.',
  'Steam vent': 'Échappement de vapeur',
  'When no sea water comes to turn the boiler’s steam back into water, the steam leaves here, over the roof. It is clean, because it never touched the fuel. But every puff is water that the boiler has to get back.':
    'Quand l’eau de mer ne vient plus changer la vapeur en eau, la vapeur s’échappe ici, au-dessus du toit. Elle est propre : elle n’a jamais touché le combustible. Mais chaque bouffée est de l’eau qu’il faut rendre au générateur de vapeur.',
  'Steam pump': 'Pompe à vapeur',
  'It lets steam out.': 'Il laisse sortir la vapeur.',
  'It is shut.': 'Il est fermé.',
  'It needs no power line. Steam from the boiler blows through the wheel above. The screw below sits on the same shaft, and lifts spare water to the boiler. But its valve lives on the batteries.':
    'Elle n’a pas besoin du réseau. La vapeur du générateur souffle dans la roue du haut. L’hélice du bas est sur le même arbre, et fait monter l’eau de réserve vers le générateur. Mais sa vanne vit sur les batteries.',
  'Stopped, because the batteries are gone.': 'À l’arrêt : les batteries sont perdues.',
  'Floor drain': 'Puisard',
  'When the spare tank is empty, the emergency pump drinks the spilled water from here. After a big break, torn insulation can block its grid.':
    'Quand le réservoir de secours est vide, la pompe de secours puise ici l’eau tombée au sol. Après une grosse rupture, de l’isolant arraché peut boucher sa grille.',
  'Clogged.': 'Bouché.',
  'Hose connection': 'Raccord pompiers',
  'A fire engine can couple its hose here and fill the spare tank from outside.':
    'Un camion de pompiers peut y brancher son tuyau et remplir le réservoir de secours de l’extérieur.',
  'In use.': 'Utilisé.',
  'Not in use.': 'Inutilisé.',
  'Vent of the building': 'Évent du bâtiment',
  'The last way out when the pressure in the building gets too high. Opening it saves the walls, but it lets radioactive steam out.':
    'La dernière issue quand la pression du bâtiment monte trop. L’ouvrir sauve les murs, mais laisse sortir de la vapeur radioactive.',
  Cables: 'Câbles',
  'The cables of all pumps and gauges run through this one room. When they burn, power no longer reaches the machines.':
    'Les câbles de toutes les pompes et de tous les instruments passent par cette seule pièce. S’ils brûlent, le courant n’arrive plus aux machines.',
  'On fire.': 'En feu.',
  'Not burning.': 'Ils ne brûlent pas.',
  Vent: 'Évent',
  'open: radioactive steam out': 'ouvert : vapeur radioactive',
  'clogged with torn insulation': 'bouché par de l’isolant arraché',
  'the pump drinks from it': 'la pompe y puise',
  'lets the boiler’s steam out': 'laisse sortir la vapeur',
  'Fire engine': 'Camion de pompiers',
  'fills the tank': 'remplit le réservoir',
  'Sea pump': 'Pompe d’eau de mer',
  'Relief valve': 'Soupape',
  'Control rods': 'Barres de contrôle',
  'Hot water rises': 'L’eau chaude monte',
  'Cool water sinks': 'L’eau fraîche descend',
  'Roof water': 'Eau du toit',
  'Outside air': 'Air extérieur',
  'Steel shell': 'Coque d’acier',
  'Top of the fuel': 'Haut du combustible',
  'Cold water goes in': 'L’eau froide entre',
  'Molten fuel': 'Combustible fondu',
  'Warm water': 'Eau tiède',
  'Cold sea water': 'Eau de mer froide',
  'One drop of water': 'Une goutte d’eau',
  'Pressurised tank': 'Réservoir sous pression',
  'Roof valve': 'Vanne du toit',
  Gutter: 'Gouttière',
  'Air guide': 'Guide d’air',
  'Concrete wall': 'Mur de béton',
  'Warm air out': 'L’air chaud sort',
  'Cool air in': 'L’air frais entre',
  'Concrete dome': 'Dôme de béton',
  'Reactor building': 'Bâtiment du réacteur',
  'You broke this': 'Cassé par vous',
  'slowing down': 'ralentit',
  'above the fuel': 'au-dessus du combustible',
  'just above the fuel': 'juste au-dessus du combustible',
  'below the top of the fuel': 'sous le haut du combustible',
  'halfway down the fuel': 'à mi-hauteur du combustible',
  'wrecked, not needed': 'détruits, sans conséquence',
  wrecked: 'détruits',
  'not needed': 'pas besoin',
  'under water': 'sous l’eau',
  'cables on fire': 'câbles en feu',
  ready: 'en veille',
  'not running': 'ne tournent pas',
  'filled by the steam pump': 'rempli par la pompe à vapeur',
  'not needed now': 'pas besoin pour l’instant',
  'turns heat into steam': 'change la chaleur en vapeur',
  'cools nothing now': 'ne refroidit plus rien',
  'takes the leftover heat': 'prend la chaleur restante',
  'drying out': 's’assèche',
  dry: 'à sec',
  'no sea water comes': 'plus d’eau de mer',
  'sea water cools the steam': 'l’eau de mer refroidit la vapeur',
  'no steam comes': 'plus de vapeur',
  'pumped in': 'pompée vers le réacteur',
  'turned down to a trickle': 'réduite à un filet',
  'used up': 'épuisée',
  'no pump to move it': 'pas de pompe pour l’amener',
  'stopped: the pipe is broken': 'à l’arrêt : tuyau cassé',
  'done: the pool falls in': 'fini : le bassin tombe',
  'stopped: the pool is too low': 'à l’arrêt : bassin trop bas',
  'tops the reactor up': 'complète le niveau du réacteur',
  'gone, not needed': 'perdues, mais inutiles',
  'driven by the boiler’s own steam': 'entraînée par la vapeur du générateur',
  'stopped: no batteries': 'à l’arrêt : plus de batteries',
  empty: 'vide',
  'nearly empty': 'presque vide',
  'boiling, #% full': 'bout, plein à # %',
  'carries power away': 'emporte le courant',
  'brings power in': 'apporte du courant',
  dead: 'coupée',
  'nearly empty, a hose can refill it': 'presque vide, une lance suffit',
  '#% left': 'reste # %',
  'runs down the steel, #% left': 'coule sur l’acier, reste # %',
  'full, waiting': 'plein, en attente',
  'pushes its water in': 'pousse son eau',
  'has done its work': 'a fait son travail',
  'open, by itself': 'ouverte, toute seule',
  'shut, opens without power': 'fermée, s’ouvre sans courant',
  'cool air down, warm air up': 'l’air frais descend, l’air chaud monte',
  'protects the steel, stays dry': 'protège l’acier, reste sec',
  'leads the water home': 'ramène l’eau au bassin',
  'leads the water back to the pool': 'ramène l’eau au bassin',
  'steam turns to water on its cold inside': 'la vapeur y redevient de l’eau, à l’intérieur',
  cold: 'froide',
  'makes electricity': 'produit du courant',
  'open, so the pool can fall in': 'ouverte, pour laisser tomber le bassin',
  'open: water escapes': 'ouverte : l’eau s’échappe',
  'in: reaction stopped': 'insérées : réaction arrêtée',
  out: 'sorties',
  'by itself': 'toute seule',
  'no pump needed': 'sans pompe',
  'runs down the steel': 'coule sur l’acier',
  'takes the heat away': 'emporte la chaleur',
  'cools the steel shell': 'refroidit la coque d’acier',
  'turns steam back to water': 'change la vapeur en eau',
  'turned down': 'réduite',
  'does not work': 'ne marche pas',
  'no power': 'pas de courant',
  'pushed by the pump': 'poussée par la pompe',
  'pulled by gravity': 'tirée par la gravité',
  'hardly moving': 'bouge à peine',
  'on the concrete floor': 'sur le sol de béton',
  'spun by steam': 'tourne grâce à la vapeur',
  'makes nothing': 'ne produit rien',
  'back to the sea': 'retourne à la mer',
  'not moving': 'ne bouge pas',
  'others still work': 'd’autres marchent encore',
  'burnt, not needed': 'brûlées, mais inutiles',
  burnt: 'brûlées',
  'Backup pump': 'Pompe de secours du générateur',
  'running, fills the boiler': 'tourne, remplit le générateur',
  'goes to the boiler, #% left': 'va au générateur, reste # %',
  drowning: 'prises par l’eau',
  flat: 'vides',
  'heated by the fuel': 'chauffée par le combustible',
  'hot: to the boiler': 'chaude : vers le générateur de vapeur',
  'gives its heat to the boiler': 'cède sa chaleur au générateur de vapeur',
  'cool: back to the fuel': 'refroidie : retour au combustible',
  'hot and light: it rises': 'chaude et légère : elle monte',
  'gives its heat to the pool': 'cède sa chaleur au bassin',
  'cool and heavy: it sinks': 'fraîche et lourde : elle descend',
  'rises as steam': 'monte en vapeur',
  'turns to rain': 'devient pluie',
  'rises by itself': 'monte tout seul',
  'steam turns back to water': 'la vapeur redevient de l’eau',
  'pressure rising': 'la pression monte',

  // ---- the cards beside the story ------------------------------------------------------------------------
  'Heat left in the fuel': 'La chaleur qui reste dans le combustible',
  'At full power': 'À pleine puissance',
  'Right after the stop': 'Juste après l’arrêt',
  'One hour later': 'Une heure plus tard',
  'Three days later': 'Trois jours plus tard',
  'Little, but it never stops. After an hour it still boils away a full bathtub in under ten seconds.':
    'C’est peu, mais cela ne s’arrête jamais. Après une heure, elle fait encore bouillir une baignoire entière en moins de dix secondes.',
  'What the lamp said': 'Ce que disait le voyant',
  'It went out when the order to close was sent. Nobody saw that the valve had not obeyed.':
    'Il s’est éteint quand l’ordre de fermer est parti. Personne n’a vu que la soupape n’avait pas obéi.',
  'The emergency button': 'Le bouton d’urgence',
  'AZ-5 sends every control rod into the core. In this reactor that takes 18 seconds.':
    'AZ-5 envoie toutes les barres de contrôle dans le cœur. Dans ce réacteur, cela prend 18 secondes.',
  '# people must leave': '# personnes doivent partir',
  '# people must leave in the end': 'Au total, # personnes devront partir',
  'Everyone stays at home': 'Tout le monde reste chez soi',
  'Bare fuel, melting': 'Combustible à nu, en fusion',
  'Bare fuel': 'Combustible à nu',
  'Fuel under water': 'Combustible sous l’eau',
  'over # °C': 'plus de # °C',

  // ---- the stories: what goes wrong -------------------------------------------------------------------------
  'What goes wrong?': 'Qu’est-ce qui tourne mal ?',
  'Switch off the passive safety': 'Couper la sûreté passive',
  'No pool, no falling water, no air draught in the passive station. See how much they matter.':
    'Ni bassin, ni eau qui tombe, ni courant d’air dans la centrale passive. Voyez à quel point ils comptent.',
  'Or take the hammer, and hit whatever you want to break yourself.':
    'Ou prenez le marteau, et frappez vous-même ce que vous voulez casser.',
  'A normal day': 'Un jour normal',
  'Two stations by the sea': 'Deux centrales au bord de la mer',
  'Two nuclear stations at full power. Look around, then break something.':
    'Deux centrales nucléaires à pleine puissance. Faites le tour, puis cassez quelque chose.',
  'Even after the off switch, nuclear fuel keeps making heat. Cooling must never stop.':
    'Même arrêté, le combustible nucléaire produit encore de la chaleur. Il faut le refroidir sans jamais s’arrêter.',
  'Total blackout': 'Panne totale',
  'Any station, any night': 'N’importe quelle centrale, n’importe quelle nuit',
  'The power lines fail and the backup engines will not start. Who keeps the fuel cool?':
    'Les lignes électriques tombent et les moteurs de secours ne démarrent pas. Qui refroidit le combustible ?',
  'Pumps need power. Gravity, boiling and rain do not, and they never run flat.':
    'Les pompes ont besoin de courant. La gravité, l’ébullition et la pluie, non, et elles ne tombent jamais en panne.',
  'The great wave': 'La grande vague',
  '#, Fukushima, Japan': '#, Fukushima, Japon',
  'An earthquake cuts the power lines. Fifty minutes later a 14 metre wave arrives.':
    'Un séisme coupe les lignes électriques. Cinquante minutes plus tard, une vague de 14 mètres arrive.',
  'Backups in the same basement fail together. Fukushima lost its pumps, then three reactors.':
    'Des secours dans le même sous-sol tombent ensemble. Fukushima a perdu ses pompes, puis trois réacteurs.',
  'The big pipe bursts': 'Le gros tuyau éclate',
  'A pipe as wide as a car wheel': 'Un tuyau large comme une roue de voiture',
  'The largest pipe tears open and the reactor empties in seconds. Can water win the race?':
    'Le plus gros tuyau se déchire et le réacteur se vide en quelques secondes. L’eau peut-elle gagner la course ?',
  'Refilling takes a minute. Keeping it filled for days is the hard part for pumps.':
    'Remplir prend une minute. Le garder plein pendant des jours, voilà le plus dur pour des pompes.',
  'The stuck valve': 'La soupape coincée',
  '#, Three Mile Island, USA': '#, Three Mile Island, États-Unis',
  'A small valve sticks open and the gauges mislead the crew. Before breakfast, the fuel melts.':
    'Une petite soupape reste coincée et les instruments trompent l’équipe. Avant le petit-déjeuner, le combustible fond.',
  'People can be fooled at 4 in the morning. A strong building kept the damage inside.':
    'À 4 heures du matin, on se laisse tromper. Un bâtiment solide a gardé les dégâts à l’intérieur.',
  'The cracked pool': 'Le bassin fissuré',
  '#, Kashiwazaki, Japan, but far stronger': '#, Kashiwazaki, Japon, mais en bien plus fort',
  'A giant earthquake breaks the backups of one station and cracks the pool of the other.':
    'Un séisme géant détruit les secours d’une centrale et fissure le bassin de l’autre.',
  'Damage costs the passive station most of its margin, but gravity still finds a way.':
    'Les dégâts coûtent à la centrale passive presque toute sa marge, mais la gravité trouve encore un chemin.',
  'The runaway reactor': 'Le réacteur emballé',
  '#, Chernobyl, Ukraine': '#, Tchernobyl, Ukraine',
  'A night test goes wrong. The active station is now a Soviet RBMK, a different kind of reactor.':
    'Un essai de nuit tourne mal. La centrale active est ici un RBMK soviétique, un réacteur d’un autre genre.',
  'This was a design flaw, not lost cooling. In the other reactors here, losing water stops the reaction.':
    'C’était un défaut de conception, pas une panne de refroidissement. Dans les autres réacteurs d’ici, perdre l’eau arrête la réaction.',
  'The intake is blocked': 'La prise d’eau est bouchée',
  'No sea water': 'Plus d’eau de mer',
  'The sea pipe breaks': 'La conduite de mer casse',
  '#, Cruas, France': '#, Cruas, France',
  'Weeds block the cooling water intake. Where can the heat go now?':
    'Des plantes bouchent la prise d’eau. Où la chaleur peut-elle aller ?',
  'With power and time, both stations cope. One needs trucks of water, the other does not.':
    'Avec du courant et du temps, les deux s’en sortent. L’une a besoin de camions d’eau, l’autre non.',
  'The candle': 'La bougie',
  '#, Browns Ferry, USA': '#, Browns Ferry, États-Unis',
  'A worker looks for air leaks with a candle and burns 1,600 cables.':
    'Un ouvrier cherche des fuites d’air avec une bougie et brûle 1 600 câbles.',
  'Backups that share one cable room can all fail at once. Quick thinking saved the day.':
    'Des secours qui partagent la même salle de câbles peuvent tous tomber d’un coup. La présence d’esprit a tout sauvé.',
  'Everything at once': 'Tout à la fois',
  'A deliberately unfair test': 'Un essai volontairement injuste',
  'Earthquake, fire, blackout, broken pool and a 16 metre wave. All on one day.':
    'Séisme, incendie, panne totale, bassin cassé et vague de 16 mètres. Le même jour.',
  'Passive is strong, not magic: tear its building open as well, and it melts too. Try it.':
    'Le passif est solide, pas magique : éventrez aussi son bâtiment, et il fond à son tour. Essayez.',
  'As long as new water can come in, a reactor can lose almost any other part. Without it, it can lose nothing more.':
    'Tant que de l’eau nouvelle peut arriver, un réacteur peut perdre presque n’importe quelle autre pièce. Sans elle, il ne peut plus rien perdre.',

  // ---- the tour ------------------------------------------------------------------------------------------------
  'Two nuclear stations by the sea. Both make electricity in the same way. Here is how.':
    'Deux centrales nucléaires au bord de la mer. Les deux produisent l’électricité de la même façon. Voici comment.',
  'One flame, one loop': 'Une flamme, une boucle',
  'Warm water is lighter, so it climbs. The radiator cools it, and it sinks back to the flame. A nuclear station is this loop, built very large.':
    'L’eau chaude est plus légère, alors elle monte. Le radiateur la refroidit, et elle redescend. Une centrale nucléaire est cette boucle, en très grand.',
  'The fuel is the flame': 'La flamme, c’est le combustible',
  'A neutron splits an atom of uranium. That gives heat, and new neutrons, which split the next atoms. This is the chain reaction.':
    'Un neutron casse un atome d’uranium. Cela donne de la chaleur, et de nouveaux neutrons, qui cassent les atomes suivants. C’est la réaction en chaîne.',
  'Warm water climbs, cool water sinks': 'L’eau chaude monte, l’eau froide descend',
  'The chain reaction': 'La réaction en chaîne',
  Neutron: 'Neutron',
  'Uranium atom': 'Atome d’uranium',
  'Its pieces': 'Ses morceaux',
  'Control rod': 'Barre de contrôle',
  'Of the two or three neutrons from each split, one splits the next atom. The others are lost on the way.':
    'Sur les deux ou trois neutrons de chaque cassure, un seul casse l’atome suivant. Les autres se perdent en route.',
  'Water carries it away': 'L’eau emporte la chaleur',
  'A pump pushes the hot water to the boiler, where it turns other water into steam. Then it comes back for more.':
    'Une pompe pousse l’eau chaude vers le générateur de vapeur, où elle fait bouillir une autre eau. Puis elle revient.',
  'Steam makes electricity': 'La vapeur fait le courant',
  'The steam spins a turbine, and the turbine turns a generator.':
    'La vapeur fait tourner une turbine, et la turbine entraîne un alternateur.',
  'Power for homes far away': 'Du courant pour des maisons lointaines',
  'The current leaves over the power line. Some of it stays, because the station’s own pumps live on it.':
    'Le courant part par la ligne électrique. Une partie reste, car les pompes de la centrale en vivent.',
  'The sea takes the rest': 'La mer prend le reste',
  'Cold sea water turns the used steam back into water, and the circle starts again.':
    'L’eau froide de la mer retransforme la vapeur en eau, et le cycle recommence.',
  'Heat you cannot switch off': 'Une chaleur qu’on ne peut pas éteindre',
  'Control rods fall between the fuel rods and swallow the neutrons, so no more atoms split. But the pieces go on giving off heat for days.':
    'Les barres de contrôle tombent entre les crayons et avalent les neutrons : plus aucun atome ne se casse. Mais les morceaux chauffent encore des jours.',
  'Active: it needs power': 'Active : il lui faut du courant',
  'Pumps move its water, and its spare water lies low. When the power lines fail, diesel engines in the basement must take over.':
    'Des pompes font circuler son eau, et son eau de réserve est en bas. Si les lignes tombent, des moteurs diesel, au sous-sol, doivent prendre le relais.',
  'Passive: it needs gravity': 'Passive : il lui faut la gravité',
  'Its cold water waits high above the reactor. When the power fails, a valve opens by itself. Hot water rises, cool water sinks. No pump.':
    'Son eau froide attend bien au-dessus du réacteur. Si le courant tombe, une vanne s’ouvre toute seule. L’eau chaude monte, l’eau fraîche descend. Sans pompe.',
  'Its passive safety is switched off, so this station now needs pumps just the same.':
    'Sa sûreté passive est coupée : cette centrale a maintenant besoin de pompes, elle aussi.',
  'Follow one drop': 'Suivre une goutte',
  'The fuel makes it hot and light, so it rises. The pool cools it, and it sinks again. Nothing pushes it.':
    'Le combustible la rend chaude et légère, alors elle monte. Le bassin la refroidit, et elle redescend. Rien ne la pousse.',
  'Its passive safety is switched off, so no drop goes round by itself.':
    'Sa sûreté passive est coupée : aucune goutte ne circule toute seule.',
  'The water comes back': 'L’eau revient',
  'After hours the pool boils. Its steam turns to water on the steel shell, and a gutter leads it back in. Roof water and air cool the shell.':
    'Après des heures, le bassin bout. Sa vapeur redevient de l’eau sur la coque d’acier, et une gouttière l’y ramène. L’eau du toit et l’air refroidissent la coque.',
  'Without its pool, roof water and air draught, nothing here cools the fuel when the pumps stop.':
    'Sans son bassin, l’eau du toit et le courant d’air, rien ici ne refroidit le combustible quand les pompes s’arrêtent.',
  'Now break something': 'Maintenant, cassez quelque chose',
  'Cut the power, send a wave, burst a pipe. The chain at the top shows what fails, and what fails next.':
    'Coupez le courant, envoyez une vague, crevez un tuyau. La chaîne, en haut, montre ce qui lâche, et ce qui lâche ensuite.',

  // ---- the chapters ----------------------------------------------------------------------------------------------
  'Both stations run at full power.': 'Les deux centrales tournent à pleine puissance.',
  'In a moment every power line goes dead.': 'Dans un instant, toutes les lignes électriques tombent.',
  'In a moment the ground will shake.': 'Dans un instant, la terre va trembler.',
  'In a moment their largest pipe tears open.': 'Dans un instant, leur plus gros tuyau se déchire.',
  'In a moment the pumps that fill the boilers stop.':
    'Dans un instant, les pompes qui remplissent les générateurs de vapeur s’arrêtent.',
  'In a moment a giant earthquake hits.': 'Dans un instant, un séisme géant frappe.',
  'In a moment weeds block the cooling water from the sea.': 'Dans un instant, des plantes bouchent l’arrivée d’eau de mer.',
  'In a room full of cables, a worker lights a candle.': 'Dans une salle pleine de câbles, un ouvrier allume une bougie.',
  'In a moment everything goes wrong at once.': 'Dans un instant, tout va mal tourner en même temps.',

  'The lights go out': 'Les lumières s’éteignent',
  'The backup engines fail too, so every electric pump slows to a stop.':
    'Les moteurs de secours tombent aussi en panne : toutes les pompes électriques s’arrêtent.',
  'With no power, valves spring open and hot water climbs to the pool.':
    'Sans courant, des vannes s’ouvrent toutes seules et l’eau chaude monte vers le bassin.',
  'One pump left': 'Il reste une pompe',
  'A pump driven by the reactor’s own steam still works, but it needs batteries.':
    'Une pompe entraînée par la vapeur du réacteur marche encore, mais il lui faut des batteries.',
  'Hot water rises, cold water sinks. That alone carries the heat to the pool.':
    'L’eau chaude monte, l’eau froide descend. Cela suffit pour porter la chaleur au bassin.',
  'The pool boils': 'Le bassin bout',
  'The backup pump still runs, but its batteries drain hour by hour.':
    'La pompe de secours tourne encore, mais ses batteries se vident heure après heure.',
  'This is the plan: steam cools on the steel shell and runs back as water.':
    'C’est prévu : la vapeur refroidit sur la coque d’acier et revient sous forme d’eau.',
  'Batteries run flat': 'Les batteries sont vides',
  'The last pump stops, so the boiler will dry out and stop cooling.':
    'La dernière pompe s’arrête : le générateur de vapeur va s’assécher et ne plus refroidir.',
  'Its batteries are not needed. Gravity never runs flat.':
    'Ses batteries ne servent à rien ici. La gravité ne tombe jamais en panne.',
  'The water boils away': 'L’eau s’évapore',
  'Nothing refills the reactor. Its water boils off until the fuel sticks out.':
    'Rien ne remplit le réacteur. Son eau s’évapore jusqu’à ce que le combustible dépasse.',
  'The pool takes the heat, so the water in this reactor stays.': 'Le bassin prend la chaleur, donc l’eau de ce réacteur reste.',
  Meltdown: 'Le cœur fond',
  'The water has boiled away. Bare fuel burns in steam and melts.':
    'L’eau s’est évaporée. À nu, le combustible brûle dans la vapeur et fond.',
  'The fuel is still deep under water, because the pool still takes its heat.':
    'Le combustible est toujours sous l’eau, car le bassin prend toujours sa chaleur.',
  'The roof blows off': 'Le toit explose',
  'Hydrogen made by the burning fuel leaked under the roof and exploded.':
    'L’hydrogène produit par le combustible en feu s’est échappé sous le toit et a explosé.',
  'The fuel was never bare, so there is no hydrogen to explode.':
    'Le combustible n’a jamais été à nu, donc pas d’hydrogène pour exploser.',
  'The core has melted and radioactive dust drifts over the land.':
    'Le cœur a fondu et des poussières radioactives dérivent sur les terres.',
  'Nothing escaped. Soon the roof tank needs a refill from a hose.':
    'Rien ne s’est échappé. Bientôt, il faudra remplir le réservoir du toit avec une lance.',

  'The earthquake': 'Le séisme',
  'The reactor stops, the power lines fall and diesel engines take over.':
    'Le réacteur s’arrête, les lignes tombent et des moteurs diesel prennent le relais.',
  'The reactor stops, valves spring open and the pool starts to cool it.':
    'Le réacteur s’arrête, des vannes s’ouvrent et le bassin commence à le refroidir.',
  'The wave is coming': 'La vague arrive',
  'The engines in the basement still drive the pumps.': 'Les moteurs du sous-sol font encore tourner les pompes.',
  'The pool is cooling the reactor. No engine is running.': 'Le bassin refroidit le réacteur. Aucun moteur ne tourne.',
  'The engines drown': 'Les moteurs sont noyés',
  'Sea water drowns the engines, then the batteries. Soon every pump stops.':
    'L’eau de mer noie les moteurs, puis les batteries. Bientôt, toutes les pompes s’arrêtent.',
  'The basement floods here too, but nothing down there does the cooling.':
    'Le sous-sol est inondé ici aussi, mais rien, en bas, ne sert à refroidir.',
  'The boiler runs dry': 'Le générateur s’assèche',
  'No pump fills the boiler, so the reactor now boils off its own water.':
    'Aucune pompe ne remplit le générateur de vapeur : le réacteur fait bouillir sa propre eau.',
  'The pool grows hot, but it can take heat for days by boiling.':
    'Le bassin devient chaud, mais il peut prendre de la chaleur pendant des jours en bouillant.',
  'This reactor stays full. The pool boils in its place.': 'Ce réacteur reste plein. Le bassin bout à sa place.',
  'The fuel is bare. Its metal skin burns in steam, and it melts.':
    'Le combustible est à nu. Sa gaine de métal brûle dans la vapeur, et il fond.',
  'The pool boils, and its steam turns back to water on the cool steel shell.':
    'Le bassin bout, et sa vapeur redevient de l’eau sur la coque d’acier froide.',
  'Through the bottom': 'À travers le fond',
  'The molten fuel burns a hole in the reactor and drops to the floor.':
    'Le combustible fondu perce le réacteur et tombe sur le sol.',
  'The fuel is whole, covered by water, and cooling down.': 'Le combustible est intact, couvert d’eau, et il refroidit.',
  'Hydrogen from the burnt fuel leaked under the roof and exploded.':
    'L’hydrogène du combustible brûlé s’est échappé sous le toit et a explosé.',
  'No bare fuel, so no hydrogen. Outside air carries the heat away.':
    'Pas de combustible à nu, donc pas d’hydrogène. L’air extérieur emporte la chaleur.',
  'As in Japan in 2011, a whole region has to leave home.': 'Comme au Japon en 2011, toute une région doit quitter ses maisons.',
  'Everyone nearby can stay at home. Nothing escaped.': 'Tous les voisins peuvent rester chez eux. Rien ne s’est échappé.',

  'The pipe tears open': 'Le tuyau se déchire',
  'Water flashes to steam and roars out. The fuel is bare in seconds.':
    'L’eau se change en vapeur et jaillit. En quelques secondes, le combustible est à nu.',
  'The same break, the same danger. The fuel is bare here too.':
    'La même rupture, le même danger. Ici aussi, le combustible est à nu.',
  'Water wins the race': 'L’eau gagne la course',
  'Pressurised tanks and diesel-powered pumps cover the fuel in about a minute.':
    'Des réservoirs sous pression et des pompes alimentées par les diesels recouvrent le combustible en une minute environ.',
  'Pressurised tanks and the falling pool cover the fuel in about a minute.':
    'Des réservoirs sous pression et le bassin qui tombe recouvrent le combustible en une minute environ.',
  'Drinking from the floor': 'Boire l’eau du sol',
  'The tank is empty, so the pumps suck up the water spilled on the floor.':
    'La réserve est vide : les pompes aspirent l’eau répandue sur le sol.',
  'Steam turns to water on the steel shell and runs back by itself.':
    'La vapeur redevient de l’eau sur la coque d’acier et revient toute seule.',
  'The drains clog': 'Les grilles se bouchent',
  'Torn insulation blocks the floor drains, so the pumps choke and stop.':
    'Des morceaux d’isolant bouchent les grilles du sol : les pompes s’étouffent et s’arrêtent.',
  'There is no pump to choke. Falling water needs no suction.':
    'Aucune pompe à étouffer. L’eau qui tombe n’a pas besoin d’être aspirée.',
  'Without new water the reactor boils dry and the fuel melts.':
    'Sans eau nouvelle, le réacteur s’assèche et le combustible fond.',
  'Rain from the steel shell keeps the fuel covered.': 'La pluie de la coque d’acier garde le combustible sous l’eau.',
  'Hydrogen burns': 'L’hydrogène brûle',
  'Hydrogen burns inside the building. This time the thick walls hold.':
    'De l’hydrogène brûle dans le bâtiment. Cette fois, les murs épais tiennent bon.',
  'The fuel was bare for less than a minute, so it made almost no hydrogen.':
    'Le combustible est resté à nu moins d’une minute : presque pas d’hydrogène.',
  'The core has melted, but the building kept nearly everything inside.':
    'Le cœur a fondu, mais le bâtiment a presque tout retenu.',
  'The outside air takes the heat, and the fuel is under water.':
    'L’air extérieur prend la chaleur, et le combustible est sous l’eau.',

  'A valve sticks open': 'Une soupape se coince',
  'Pressure jumps, a valve opens and sticks. Water leaks out, but a lamp suggests it is closed.':
    'La pression bondit, une soupape s’ouvre et se coince. L’eau s’échappe, mais un voyant laisse croire qu’elle est fermée.',
  'The same valve sticks. Low pressure opens the way to the pool.':
    'La même soupape se coince. La pression basse ouvre le chemin vers le bassin.',
  'An honest mistake': 'Une erreur de bonne foi',
  'The gauges say the reactor is too full, so the crew turns the water down.':
    'Les instruments disent que le réacteur est trop plein : l’équipe réduit l’eau.',
  'Nobody has to decide. The pool and the pressurised tanks act by themselves.':
    'Personne n’a rien à décider. Le bassin et les réservoirs sous pression agissent tout seuls.',
  'The water leaks away': 'L’eau s’échappe',
  'More water leaks out than comes in, and no gauge shows how little is left.':
    'Il sort plus d’eau qu’il n’en entre, et aucun instrument ne montre le peu qu’il reste.',
  'Pressurised tanks replace what leaks out, so the water here stays.':
    'Des réservoirs sous pression remplacent ce qui s’échappe : ici, l’eau reste.',
  'The fuel is bare': 'Le combustible est à nu',
  'After nearly two hours of leaking, water drops below the top of the fuel.':
    'Après presque deux heures de fuite, l’eau passe sous le haut du combustible.',
  'Pressurised tanks replaced the lost water, so the fuel stays covered.':
    'Des réservoirs sous pression ont remplacé l’eau perdue : le combustible reste couvert.',
  'The fuel melts': 'Le combustible fond',
  'Bare fuel burns in the steam, and the top of the core melts.':
    'À nu, le combustible brûle dans la vapeur, et le haut du cœur fond.',
  'The pool takes the heat, valve or no valve.': 'Le bassin prend la chaleur, soupape ou pas.',
  'Water at last': 'Enfin de l’eau',
  'The crew turns the water back on, just before it melts through.':
    'L’équipe rouvre l’eau, juste avant que le réacteur ne soit percé.',
  'The leak is closed, and the pool goes on cooling.': 'La fuite est fermée, et le bassin continue de refroidir.',
  'A thump inside': 'Un bruit sourd',
  'Hydrogen burns inside the building, but its thick walls hold.':
    'De l’hydrogène brûle dans le bâtiment, mais ses murs épais tiennent bon.',
  'The fuel was never bare, so there is no hydrogen.': 'Le combustible n’a jamais été à nu, donc pas d’hydrogène.',
  'The core is ruined, but the walls kept nearly everything in.': 'Le cœur est détruit, mais les murs ont presque tout retenu.',
  'The reactor can be repaired and used again.': 'Le réacteur peut être réparé et resservir.',

  'The ground shakes': 'La terre tremble',
  'The quake wrecks the engines, so only a steam-driven pump is left.':
    'Le séisme détruit les moteurs : il ne reste qu’une pompe à vapeur.',
  'The pool cracks, and the water it needs pours onto the floor.':
    'Le bassin se fissure, et l’eau dont il a besoin se répand sur le sol.',
  'Counting what is left': 'Compter ce qui reste',
  'The steam-driven pump works, but half its batteries are broken.':
    'La pompe à vapeur fonctionne, mais la moitié de ses batteries est cassée.',
  'The pool is draining, but what is left still takes the heat.':
    'Le bassin se vide, mais ce qu’il en reste prend encore la chaleur.',
  'The last pump stops, so nothing fills the boiler any more.':
    'La dernière pompe s’arrête : plus rien ne remplit le générateur de vapeur.',
  'The pool is now too low to cool well, so the reactor slowly heats up.':
    'Le bassin est trop bas pour bien refroidir : le réacteur chauffe lentement.',
  'The last resort': 'Le dernier recours',
  'The boiler is empty, so the reactor starts to boil off its own water.':
    'Le générateur de vapeur est vide : le réacteur commence à faire bouillir sa propre eau.',
  'Valves let the pressure out, so the last of the pool can fall in.':
    'Des vannes laissent sortir la pression, pour que le reste du bassin puisse tomber.',
  'The last of the pool has fallen in. It is just enough to cover the fuel.':
    'Le reste du bassin est tombé. C’est juste assez pour couvrir le combustible.',
  'The reactor has boiled dry, so the bare fuel melts.': 'Le réacteur est à sec : le combustible, à nu, fond.',
  'The last of the pool has fallen in, and steam keeps running back as water.':
    'Le reste du bassin est tombé, et la vapeur revient sans cesse sous forme d’eau.',
  'Steam cools on the steel shell and runs back in, again and again.':
    'La vapeur refroidit sur la coque d’acier et revient, encore et encore.',
  'The core has melted, and radioactive dust has escaped.': 'Le cœur a fondu, et des poussières radioactives se sont échappées.',
  'It held, but the damage used up much of its safety margin.':
    'Elle a tenu, mais les dégâts ont mangé une grande partie de sa marge de sécurité.',

  'The night test': 'L’essai de nuit',
  'This is a Soviet RBMK, a different kind of reactor, running at low power.':
    'Voici un RBMK soviétique, un réacteur d’un autre genre, à faible puissance.',
  'The modern station runs the same test at the same low power.':
    'La centrale moderne fait le même essai, à la même faible puissance.',
  'The pumps slow down': 'Les pompes ralentissent',
  'Less water means more steam, and in this design steam speeds it up.':
    'Moins d’eau, c’est plus de vapeur, et dans ce modèle, la vapeur accélère la réaction.',
  'Less water makes this reaction weaker. The reactor calms itself.':
    'Moins d’eau affaiblit la réaction. Le réacteur se calme tout seul.',
  'The crew hits the stop button, but the tips of the rods first add power.':
    'L’équipe appuie sur le bouton d’arrêt, mais le bout des barres ajoute d’abord de la puissance.',
  'The same button. The rods fall in three seconds, and the reaction stops.':
    'Le même bouton. Les barres tombent en trois secondes, et la réaction s’arrête.',
  'The reactor explodes': 'Le réacteur explose',
  'Power leaps to a hundred times normal and bursts the reactor.':
    'La puissance bondit à cent fois la normale et fait éclater le réacteur.',
  'Only leftover heat remains, and the pool above the reactor takes it.':
    'Il ne reste que la chaleur résiduelle, et le bassin au-dessus du réacteur la prend.',
  'The fire burns': 'Le feu brûle',
  'Burning graphite lifts radioactive dust high into the sky.':
    'Le graphite en feu emporte des poussières radioactives très haut dans le ciel.',
  'The water goes on rising and sinking by itself. Nothing is damaged.':
    'L’eau continue de monter et de redescendre toute seule. Rien n’est abîmé.',
  'The town must leave': 'La ville doit partir',
  'The next day, buses take 49,000 people out of the nearest town.':
    'Le lendemain, des bus évacuent 49 000 personnes de la ville la plus proche.',
  'The reactor is cool and quiet, so no one has to go anywhere.':
    'Le réacteur est froid et calme : personne n’a besoin de partir.',
  'It still burns, and no strong building was there to hold it in.':
    'Il brûle encore, et aucun bâtiment solide n’était là pour le contenir.',
  'Nothing escaped. The station could start again.': 'Rien ne s’est échappé. La centrale pourrait redémarrer.',

  'The reactor stops. Its heat now has to boil spare water into the sky.':
    'Le réacteur s’arrête. Sa chaleur doit maintenant faire bouillir de l’eau de réserve, vers le ciel.',
  'The reactor stops. Its heat now goes to the pool above it.':
    'Le réacteur s’arrête. Sa chaleur va maintenant dans le bassin, au-dessus.',
  'Pumps overheat': 'Les pompes surchauffent',
  'Big pumps need sea water to stay cool, so only small ones still run.':
    'Les grosses pompes ont besoin d’eau de mer pour rester froides : seules les petites tournent encore.',
  'The water moves without pumps, because hot water rises.': 'L’eau circule sans pompe, parce que l’eau chaude monte.',
  'The spare water tank sinks a little every hour.': 'La réserve d’eau baisse un peu à chaque heure.',
  'Steam from the pool turns back to water on the steel shell.': 'La vapeur du bassin redevient de l’eau sur la coque d’acier.',
  'One day later': 'Un jour plus tard',
  'More than half of the spare water is gone, but the power is still on.':
    'Plus de la moitié de la réserve est partie, mais il y a toujours du courant.',
  'Its water goes round in a circle, so very little is lost.': 'Son eau tourne en rond : il s’en perd très peu.',
  'Fire engines arrive': 'Les pompiers arrivent',
  'Crews refill the tank by hose, just as it runs low.':
    'Ils remplissent la réserve à la lance, juste au moment où elle s’épuise.',
  'No help is needed yet.': 'Aucune aide n’est encore nécessaire.',
  'Safe, because the power stayed on and people brought water.':
    'Sauve, parce que le courant est resté et qu’on lui a apporté de l’eau.',
  'Safe, and it hardly needed anyone.': 'Sauve, et presque sans l’aide de personne.',

  'A candle and cables': 'Une bougie et des câbles',
  'A candle flame sets the cables on fire, and all backups share that room.':
    'La flamme d’une bougie met le feu aux câbles, et tous les secours partagent cette salle.',
  'The same fire starts in this station.': 'Le même incendie commence dans cette centrale.',
  'The controls burn': 'Les commandes brûlent',
  'Without cables, the pumps stop even though there is power.': 'Sans câbles, les pompes s’arrêtent, même s’il y a du courant.',
  'Without cables, the valves spring open and the pool takes over.':
    'Sans câbles, les vannes s’ouvrent et le bassin prend le relais.',
  'Boiling dry': 'Le réacteur s’assèche',
  'The boiler is empty, so the reactor boils off its own water.':
    'Le générateur de vapeur est vide : le réacteur fait bouillir sa propre eau.',
  'The pool takes the heat, so the fuel stays deep under water.': 'Le bassin prend la chaleur : le combustible reste sous l’eau.',
  'Saved by hand': 'Sauvé à la main',
  'The crew starts one pump by hand, with little water left above the fuel.':
    'L’équipe démarre une pompe à la main, alors qu’il reste peu d’eau au-dessus du combustible.',
  'The crew here can look after the fire, not the reactor.': 'Ici, l’équipe peut s’occuper du feu, et non du réacteur.',
  'The fire is out': 'Le feu est éteint',
  'The refilled reactor is safe, thanks to clever people.':
    'Le réacteur, de nouveau plein, est sauvé, grâce à des gens ingénieux.',
  'The pool is boiling, and the steel shell turns the steam back to water.':
    'Le bassin bout, et la coque d’acier retransforme la vapeur en eau.',
  'Safe, after a very close call.': 'Sauve, mais de justesse.',
  'Safe. The burnt cables did not matter for cooling.': 'Sauve. Les câbles brûlés n’ont rien changé au refroidissement.',

  'All at once': 'Tout d’un coup',
  'No power lines, no engines, no batteries: every pump stops for good.':
    'Ni lignes, ni moteurs, ni batteries : toutes les pompes s’arrêtent pour de bon.',
  'The pool cracks and its cooler breaks off. This station is hurt too.':
    'Le bassin se fissure et son refroidisseur se casse. Cette centrale est touchée aussi.',
  'Then the wave': 'Puis la vague',
  'The sea puts the fire out and fills the basement. There was nothing left to lose down there.':
    'La mer éteint le feu et remplit le sous-sol. Il n’y avait plus rien à perdre en bas.',
  'Its cooler is gone, and the cracked pool is draining onto the floor.':
    'Son refroidisseur est perdu, et le bassin fissuré se vide sur le sol.',
  'The boilers run dry': 'Les générateurs s’assèchent',
  'With no pump to fill it, the boiler is empty and cools nothing.':
    'Sans pompe pour le remplir, le générateur de vapeur est vide et ne refroidit plus rien.',
  'Its boiler is almost empty too, and the reactor heats up.':
    'Son générateur de vapeur est presque vide, lui aussi, et le réacteur chauffe.',
  'The reactor boils off its own water, and nothing replaces it.':
    'Le réacteur fait bouillir sa propre eau, et rien ne la remplace.',
  'Valves let the pressure out, so what is left of the pool can fall in.':
    'Des vannes laissent sortir la pression, pour que le reste du bassin puisse tomber.',
  'What was left of the pool has fallen in. It is just enough to cover the fuel.':
    'Le reste du bassin est tombé. C’est juste assez pour couvrir le combustible.',
  'The fuel is bare, so it burns in steam and melts.': 'Le combustible est à nu : il brûle dans la vapeur et fond.',
  'Steam cools on the steel shell and runs back over the fuel.':
    'La vapeur refroidit sur la coque d’acier et retombe sur le combustible.',
  'Air outside the steel shell carries the heat away.': 'Dehors, l’air qui longe la coque d’acier emporte la chaleur.',
  'The core has melted, and a whole region has to leave.': 'Le cœur a fondu, et toute une région doit partir.',
  'It held, because its building did. Break that too, and it loses.':
    'Elle a tenu, parce que son bâtiment a tenu. Cassez-le aussi, et elle perd.',

  // ---- the titles of the guided film -------------------------------------------------------------------------------
  'Hours go by': 'Les heures passent',
  'No batteries needed': 'Sans batteries',
  'Still full of water': 'Toujours plein d’eau',
  'The fuel stays covered': 'Le combustible reste couvert',
  'Nothing to explode': 'Rien à faire exploser',
  'After day three': 'Après le troisième jour',
  'Nothing lost here': 'Rien de perdu ici',
  'The pool grows hot': 'Le bassin chauffe',
  'Rain inside the building': 'Il pleut dans le bâtiment',
  'The fuel is whole': 'Le combustible est intact',
  'No pump to choke': 'Aucune pompe à étouffer',
  'Hardly any hydrogen': 'Presque pas d’hydrogène',
  'Nobody has to decide': 'Personne n’a à décider',
  'The tanks help out': 'Des réservoirs en renfort',
  'The pool takes the heat': 'Le bassin prend la chaleur',
  'The leak is closed': 'La fuite est fermée',
  'Nothing to burn': 'Rien à brûler',
  'The pool cracks': 'Le bassin se fissure',
  'The pool is too low': 'Le bassin est trop bas',
  'The boiler is dry': 'Le générateur est à sec',
  'Just enough water': 'Juste assez d’eau',
  'The same water, again': 'La même eau, encore',
  'It calms itself': 'Il se calme tout seul',
  'Only leftover heat': 'Seule la chaleur résiduelle',
  'Nothing is damaged': 'Rien n’est abîmé',
  'Nobody has to leave': 'Personne ne doit partir',
  'No pumps needed': 'Sans pompes',
  'The spare water sinks': 'La réserve baisse',
  'No help needed': 'Aucune aide nécessaire',
  'The valves spring open': 'Les vannes s’ouvrent',
  'Nothing to save': 'Rien à sauver',
  'The pool drains': 'Le bassin se vide',
  'This one heats up too': 'Celle-ci chauffe aussi',
  'Air carries the heat away': 'L’air emporte la chaleur',

  // ---- what the visitor broke: titles, and one sentence for each state ---------------------------------------------
  'An explosion': 'Une explosion',
  'The building splits': 'Le bâtiment se fend',
  'The passive one melts': 'Le cœur de la passive fond',
  'The active one melts': 'Le cœur de l’active fond',
  'Now the active one melts': 'Le cœur de l’active fond aussi',
  'The pool falls in': 'Le bassin tombe',
  'Water covers the fuel': 'L’eau recouvre le combustible',
  'The wave': 'La vague',
  'The pool takes over': 'Le bassin prend le relais',
  'Flood it by hand': 'Noyer le cœur à la main',
  'Boiling its own water': 'Il évapore sa propre eau',
  'Letting out steam': 'Laisser sortir la vapeur',
  'Rain inside': 'Pluie à l’intérieur',
  'Engines to the rescue': 'Les moteurs à la rescousse',
  'The roof tank empties': 'Le réservoir du toit se vide',
  'The water sinks': 'L’eau baisse',
  'A big pipe bursts': 'Un gros tuyau éclate',
  'The steam pipe bursts': 'Le tuyau de vapeur éclate',
  'The boiler pipe breaks': 'L’alimentation casse',
  'The pool pipe snaps': 'Le tuyau du bassin casse',
  'The pool drains away': 'Le bassin se vide',
  'The spare pipe breaks': 'Le tuyau de secours casse',
  'The building tears open': 'Le bâtiment s’éventre',
  'The power line tears': 'La ligne électrique se rompt',
  'The engines are wrecked': 'Les moteurs sont détruits',
  'The batteries burn out': 'Les batteries brûlent',
  'Nothing else fails': 'Rien d’autre ne lâche',
  'Eight hours later': 'Huit heures plus tard',
  'Two days later': 'Deux jours plus tard',
  'All is normal.': 'Tout est normal.',
  'Pumps carry the waste heat to the sea.': 'Des pompes emportent la chaleur vers la mer.',
  'The pool above the reactor waits, just in case.': 'Le bassin au-dessus du réacteur attend, au cas où.',
  'All is normal, but its passive safety has been switched off.': 'Tout est normal, mais sa sûreté passive a été coupée.',
  'The reaction has stopped, but the fuel still makes heat that must go somewhere.':
    'La réaction est arrêtée, mais le combustible produit encore une chaleur qui doit aller quelque part.',
  'The power is on, so pumps carry the leftover heat away.': 'Il y a du courant : des pompes emportent la chaleur restante.',
  'The pool boils, and its steam carries the heat to the cool steel shell.':
    'Le bassin bout, et sa vapeur porte la chaleur à la coque d’acier froide.',
  'Hot water rises to the pool, cools down and sinks back. No pump is needed.':
    'L’eau chaude monte au bassin, refroidit et redescend. Sans aucune pompe.',
  'The pool falls into the reactor by its own weight and keeps the fuel covered.':
    'Le bassin tombe dans le réacteur par son propre poids et garde le combustible sous l’eau.',
  'Steam escapes through the torn building, so less water runs back each time.':
    'La vapeur s’échappe du bâtiment éventré : chaque fois, il revient moins d’eau.',
  'Steam turns back to water on the steel shell, and the outside air takes the heat.':
    'La vapeur redevient de l’eau sur la coque d’acier, et l’air extérieur prend la chaleur.',
  'Diesel engines power the pumps, and the pumps keep the fuel cool.':
    'Des moteurs diesel alimentent les pompes, et les pompes refroidissent le combustible.',
  'One steam-driven pump fills the boiler, but it needs batteries to go on.':
    'Une pompe à vapeur remplit le générateur de vapeur, mais il lui faut des batteries.',
  'It boils spare water into the sky, because the sea cannot take the heat.':
    'Elle fait bouillir de l’eau de réserve vers le ciel, car la mer ne peut pas prendre la chaleur.',
  'Water is escaping, and not enough is coming back in.': 'De l’eau s’échappe, et il n’en revient pas assez.',
  'Nothing carries the heat away, so the reactor boils off its own water.':
    'Rien n’emporte la chaleur : le réacteur fait bouillir sa propre eau.',
  'No pump fills the boiler, so it is slowly boiling dry.':
    'Aucune pompe ne remplit le générateur de vapeur : il s’assèche lentement.',
  'The top of the fuel is out of the water, so it heats up fast.': 'Le haut du combustible est hors de l’eau : il chauffe vite.',
  'Water is back, and the red-hot fuel is cooling down.': 'L’eau est revenue, et le combustible chauffé au rouge refroidit.',
  'The bare fuel is so hot that its metal skin burns in the steam.':
    'Le combustible à nu est si chaud que sa gaine de métal brûle dans la vapeur.',
  'The fuel is melting, because no water reaches it.': 'Le combustible fond, car aucune eau ne l’atteint.',
  'Molten fuel burnt through the reactor and lies on the floor of the building.':
    'Le combustible fondu a percé le réacteur et repose sur le sol du bâtiment.',
  'The fuel melted, and an explosion opened the building. Radioactive dust escapes.':
    'Le combustible a fondu, et une explosion a ouvert le bâtiment. Des poussières radioactives s’échappent.',
  'Fuel has melted, but water covers it and the walls keep it in.':
    'Du combustible a fondu, mais l’eau le recouvre et les murs le retiennent.',
  'The reactor is destroyed and burns under the open sky.': 'Le réacteur est détruit et brûle à ciel ouvert.',
  'The fuel is damaged, but water covers it again.': 'Le combustible est abîmé, mais l’eau le recouvre de nouveau.',
  'Water pours back into the reactor to cover the fuel.': 'L’eau revient dans le réacteur et recouvre le combustible.',
  'The reactor runs at low power for a test.': 'Le réacteur tourne à faible puissance pour un essai.',
  'The cracked pool is draining, but what is left still cools the reactor.':
    'Le bassin fissuré se vide, mais ce qu’il en reste refroidit encore le réacteur.',
  'The fuel has melted and the building leaks, so radioactive dust escapes.':
    'Le combustible a fondu et le bâtiment fuit : des poussières radioactives s’échappent.',
  'Pumps push cold water in and cool what spills out.':
    'Des pompes injectent de l’eau froide et refroidissent celle qui déborde.',
  'It lives on the water left in its boiler, while the heat slowly fades.':
    'Elle vit sur l’eau qui reste dans son générateur de vapeur, tandis que la chaleur baisse lentement.',

  // ---- the diary of the model ---------------------------------------------------------------------------------------------
  'This station has no such pipe, so nothing breaks here.': 'Cette centrale n’a pas ce tuyau : rien ne casse ici.',
  'In this run the passive safety is switched off.': 'Cette fois, la sûreté passive est coupée.',
  'The sea pulls back.': 'La mer se retire.',
  'A wave # metres high is racing toward the shore.': 'Une vague haute de # mètres fonce vers la côte.',
  'Three days later the fuel is whole and covered with water.':
    'Trois jours plus tard, le combustible est intact et couvert d’eau.',
  'Every power line to the station goes dead.': 'Toutes les lignes électriques de la centrale tombent.',
  'The backup diesel engines do not start. The big pumps have no power.':
    'Les moteurs diesel de secours ne démarrent pas. Les grosses pompes n’ont plus de courant.',
  'A huge earthquake shakes the coast and cuts the power lines.':
    'Un énorme séisme secoue la côte et coupe les lignes électriques.',
  'The wave pours over the sea wall and into the basements.': 'La vague passe par-dessus la digue et remplit les sous-sols.',
  'At the same moment the power lines fail.': 'Au même moment, les lignes électriques tombent.',
  'The pumps that fill the boiler stop. The spare ones are shut off by mistake.':
    'Les pompes qui remplissent le générateur de vapeur s’arrêtent. Celles de réserve sont fermées par erreur.',
  'A relief valve opens and sticks. Hot water escapes, and nobody notices.':
    'Une soupape s’ouvre et se coince. De l’eau chaude s’échappe, et personne ne le remarque.',
  'The gauges mislead the crew. They turn the emergency water down.':
    'Les instruments trompent l’équipe. Elle réduit l’eau de secours.',
  'The crew finds the shut valves and fills the boiler again.':
    'L’équipe trouve les vannes fermées et remplit de nouveau le générateur de vapeur.',
  'The main pumps shake badly on the steamy water. The crew stops them.':
    'Les pompes principales vibrent fort dans l’eau pleine de vapeur. L’équipe les arrête.',
  'Someone finally closes the leak with a second valve.': 'Quelqu’un ferme enfin la fuite avec une seconde vanne.',
  'The crew turns the emergency water back up.': 'L’équipe rouvre l’eau de secours.',
  'A giant earthquake hits. The power lines and the roads are gone.':
    'Un séisme géant frappe. Les lignes électriques et les routes sont coupées.',
  'The pool above the reactor cracks. Its water runs onto the floor.':
    'Le bassin au-dessus du réacteur se fissure. Son eau coule sur le sol.',
  'The diesel engines and the sea water pipe are wrecked. Half the batteries too.':
    'Les moteurs diesel et la conduite d’eau de mer sont détruits. La moitié des batteries aussi.',
  'The test begins. The crew lets the pumps slow down.': 'L’essai commence. L’équipe laisse ralentir les pompes.',
  'The crew presses the emergency stop button.': 'L’équipe appuie sur le bouton d’arrêt d’urgence.',
  'The crew presses the stop button.': 'L’équipe appuie sur le bouton d’arrêt.',
  'Weeds and storm debris block the water intake. No sea water comes in.':
    'Des plantes et des débris de tempête bouchent la prise d’eau. La mer est perdue.',
  'A candle sets fire to the cables of every backup.': 'Une bougie met le feu aux câbles de tous les secours.',
  'The cables burn through. Pumps and gauges stop working, one after another.':
    'Les câbles brûlent. Pompes et instruments s’arrêtent, l’un après l’autre.',
  'The cables burn through. The valves lose power, and so they spring open.':
    'Les câbles brûlent. Les vannes perdent leur courant, et donc elles s’ouvrent.',
  'The crew gets a small pump running by hand, just in time.': 'L’équipe démarre une petite pompe à la main, juste à temps.',
  'After seven hours the fire is finally put out.': 'Après sept heures, le feu est enfin éteint.',
  'A giant earthquake cuts the power, wrecks the engines and starts a fire.':
    'Un séisme géant coupe le courant, détruit les moteurs et allume un incendie.',
  'The pool cracks wide open.': 'Le bassin s’ouvre d’une large fissure.',
  'The pipes of its cooler snap.': 'Les tuyaux de son refroidisseur se rompent.',
  'The fire takes the batteries. The control room goes dark.':
    'Le feu emporte les batteries. La salle de commande est dans le noir.',
  'The control rods creep in. This old design needs 18 seconds to stop.':
    'Les barres de contrôle descendent lentement. Ce vieux modèle met 18 secondes à s’arrêter.',
  'Control rods drop. The chain reaction stops, but the fuel keeps making heat.':
    'Les barres de contrôle tombent. La réaction en chaîne s’arrête, mais le combustible chauffe encore.',
  'A main pipe tears open. The reactor loses its water in seconds.':
    'Un tuyau principal se déchire. Le réacteur perd son eau en quelques secondes.',
  'The pipe to the pool cooler snaps. That cooler is gone, and water pours out.':
    'Le tuyau du refroidisseur du bassin se rompt. Ce refroidisseur est perdu, et l’eau s’échappe.',
  'The steam pipe bursts. Steam from the boiler roars into the open.':
    'Le tuyau de vapeur éclate. La vapeur du générateur jaillit à l’air libre.',
  'The pipe that fills the boiler breaks. The boiler will boil dry.':
    'Le tuyau qui remplit le générateur de vapeur casse. Il va s’assécher.',
  'The sea water pipe breaks. The plant has lost the sea.': 'La conduite d’eau de mer casse. La centrale a perdu la mer.',
  'The pipe under the pool breaks. The pool pours onto the floor.':
    'Le tuyau sous le bassin casse. Le bassin se vide sur le sol.',
  'The emergency pump’s pipe breaks. Its water will never reach the fuel.':
    'Le tuyau de la pompe de secours casse. Son eau n’atteindra jamais le combustible.',
  'The building around the reactor is torn open.': 'Le bâtiment autour du réacteur est éventré.',
  'The power line tears. No electricity comes in from outside any more.':
    'La ligne électrique se rompt. Plus aucun courant n’arrive de l’extérieur.',
  'The falling ceiling wrecks the diesel engines. Nothing that cools this reactor needs them.':
    'Le plafond tombe et détruit les moteurs diesel. Rien de ce qui refroidit ce réacteur n’en a besoin.',
  'The falling ceiling wrecks the diesel engines. Now the power line is all the pumps have.':
    'Le plafond tombe et détruit les moteurs diesel. Les pompes n’ont plus que la ligne électrique.',
  'The falling ceiling wrecks the diesel engines. The big pumps have no power left.':
    'Le plafond tombe et détruit les moteurs diesel. Les grosses pompes n’ont plus de courant.',
  'The batteries burst and burn out. Nothing that cools this reactor needs them.':
    'Les batteries éclatent et brûlent. Rien de ce qui refroidit ce réacteur n’en a besoin.',
  'The batteries burst and burn out. As long as the big pumps have power, nobody notices.':
    'Les batteries éclatent et brûlent. Tant que les grosses pompes ont du courant, personne ne le remarque.',
  'The batteries burst and burn out. The steam-driven pump loses its controls and stops.':
    'Les batteries éclatent et brûlent. La pompe à vapeur perd ses commandes et s’arrête.',
  'The boiler has boiled dry. It can take no more heat from the reactor.':
    'Le générateur de vapeur est à sec. Il ne peut plus prendre la chaleur du réacteur.',
  'The water drops below the top of the fuel. Bare fuel heats up fast.':
    'L’eau passe sous le haut du combustible. À nu, il chauffe vite.',
  'Water covers the fuel again.': 'L’eau recouvre de nouveau le combustible.',
  'The metal around the fuel burns in the steam and makes hydrogen gas.':
    'Le métal autour du combustible brûle dans la vapeur et produit de l’hydrogène.',
  'The fuel is melting.': 'Le combustible fond.',
  'Steam turns to rain on the cold steel shell and runs back into the reactor.':
    'La vapeur devient pluie sur la coque d’acier froide et retourne dans le réacteur.',
  'The sea water puts the fire out.': 'L’eau de mer éteint le feu.',
  'Sea water drowns the diesel engines in the basement. No more electricity.':
    'L’eau de mer noie les moteurs diesel au sous-sol. Plus d’électricité.',
  'The batteries are under water too. The backup pump loses its controls.':
    'Les batteries aussi sont sous l’eau. La pompe de secours perd ses commandes.',
  'The diesel engines start. The pumps have power again.': 'Les moteurs diesel démarrent. Les pompes ont de nouveau du courant.',
  'The batteries run flat. Nothing here needs them.': 'Les batteries sont vides. Rien ici n’en a besoin.',
  'The batteries run flat. Without them the steam-driven pump stops as well.':
    'Les batteries sont vides. Sans elles, la pompe à vapeur s’arrête aussi.',
  'Without sea water the big electric pumps overheat and have to stop.':
    'Sans eau de mer, les grosses pompes électriques surchauffent et doivent s’arrêter.',
  'The crew opens the reactor’s relief valve and pumps cold water straight in.':
    'L’équipe ouvre la soupape du réacteur et y pompe directement de l’eau froide.',
  'Valves to the pool swing open. Hot water rises to it all by itself.':
    'Les vannes du bassin s’ouvrent. L’eau chaude y monte toute seule.',
  'No power, so the valves to the pool spring open. Hot water rises to it by itself.':
    'Sans courant, les vannes du bassin s’ouvrent. L’eau chaude y monte toute seule.',
  'Relief valves open on purpose. Once the pressure is gone, water can fall in.':
    'Des soupapes s’ouvrent exprès. Une fois la pression partie, l’eau peut tomber dans le réacteur.',
  'Water from the roof tank trickles down the steel shell to keep it cool.':
    'L’eau du réservoir du toit ruisselle sur la coque d’acier et la garde froide.',
  'Molten fuel eats through the bottom of the reactor and falls to the floor.':
    'Le combustible fondu perce le fond du réacteur et tombe sur le sol.',
  'The tank is empty. The pumps now drink the spilled water from the floor.':
    'La réserve est vide. Les pompes boivent maintenant l’eau répandue sur le sol.',
  'Torn insulation blocks the floor drains. The pumps choke and stop.':
    'Des morceaux d’isolant bouchent les grilles du sol. Les pompes s’étouffent et s’arrêtent.',
  'Pressurised tanks squirt their water in. No pump is needed.':
    'Des réservoirs sous pression injectent leur eau. Aucune pompe n’est nécessaire.',
  'The pool pours into the reactor. Gravity does the pumping.':
    'Le bassin se déverse dans le réacteur. La gravité sert de pompe.',
  'The reactor’s relief valve lifts. Its own cooling water leaves as steam.':
    'La soupape du réacteur s’ouvre. Sa propre eau s’en va en vapeur.',
  'A backup pump starts, driven by the reactor’s own steam. It needs batteries.':
    'Une pompe de secours démarre, entraînée par la vapeur du réacteur. Il lui faut des batteries.',
  'Fire engines arrive and refill the emergency tank by hose.':
    'Les pompiers arrivent et remplissent la réserve d’eau à la lance.',
  'The pool begins to boil. Its steam rises and carries the heat away.':
    'Le bassin commence à bouillir. Sa vapeur monte et emporte la chaleur.',
  'The roof tank is empty after three days. Air alone cools the shell now.':
    'Le réservoir du toit est vide après trois jours. L’air seul refroidit maintenant la coque.',
  'Pressure is near bursting. The crew opens a vent and lets radioactive steam out.':
    'La pression est près de tout faire éclater. L’équipe ouvre un évent et laisse sortir de la vapeur radioactive.',
  'Hydrogen from the burnt fuel has leaked under the roof. It explodes.':
    'L’hydrogène du combustible brûlé s’est échappé sous le toit. Il explose.',
  'The pressure is too much. The building around the reactor splits open.':
    'La pression est trop forte. Le bâtiment autour du réacteur se fend.',
  'Hydrogen from the overheated fuel explodes. The top of the building is blown off.':
    'L’hydrogène du combustible surchauffé explose. Le haut du bâtiment est arraché.',
  'Hydrogen from the damaged fuel burns inside the building. The pressure jumps.':
    'L’hydrogène du combustible abîmé brûle dans le bâtiment. La pression bondit.',
  'Hydrogen from the damaged fuel burns off inside the building. The walls hold.':
    'L’hydrogène du combustible abîmé brûle dans le bâtiment. Les murs tiennent bon.',
  'Power leaps to a hundred times normal. The reactor blows itself apart.':
    'La puissance bondit à cent fois la normale. Le réacteur se pulvérise.',

  // ---- the end ----------------------------------------------------------------------------------------------------------------
  'Active, cooled by pumps': 'Active, refroidie par des pompes',
  'Passive, cooled by gravity and air': 'Passive, refroidie par la gravité et l’air',
  'Passive safety switched off': 'Sûreté passive coupée',
  'The chain stops here': 'La chaîne s’arrête ici',
  'Radiation let out': 'Radioactivité libérée',
  'People who must leave': 'Personnes à évacuer',
  'Comparable to': 'Comparable à',
  'Chernobyl, 1986': 'Tchernobyl, 1986',
  'Fukushima, 2011': 'Fukushima, 2011',
  'Three Mile Island, 1979': 'Three Mile Island, 1979',
  'very little': 'très peu',
  '#% of Fukushima': '# % de Fukushima',
  '# times Fukushima': '# fois Fukushima',
  some: 'quelques-unes',
  nobody: 'aucune',
  'The reactor exploded and burned in the open air.': 'Le réacteur a explosé et brûlé à l’air libre.',
  'The core melted, and radioactive dust spread over the land.':
    'Le cœur a fondu, et des poussières radioactives se sont répandues sur les terres.',
  'The core melted, and some radioactive dust escaped.': 'Le cœur a fondu, et un peu de poussière radioactive s’est échappée.',
  'The core melted, but the building kept nearly everything in.': 'Le cœur a fondu, mais le bâtiment a presque tout retenu.',
  'The fuel is damaged for good, but nearly nothing escaped.': 'Le combustible est perdu, mais presque rien ne s’est échappé.',
  'It has lost its backup, and it is still making electricity.':
    'Elle a perdu ses secours, et elle produit toujours de l’électricité.',
  'Nothing happened here. It is still making electricity.': 'Il ne s’est rien passé ici. Elle produit toujours de l’électricité.',
  'Safe. The fuel was bare for a moment, then covered again.': 'Sauve. Le combustible a été à nu un moment, puis recouvert.',
  'Safe, but only just: water fell close to the top of the fuel.':
    'Sauve, mais de justesse : l’eau est descendue presque jusqu’au combustible.',
  'Safe, but it used up much of its safety margin.': 'Sauve, mais avec une bonne partie de sa marge de sécurité en moins.',
  'Safe. Gravity, water and air kept the fuel cool.': 'Sauve. La gravité, l’eau et l’air ont refroidi le combustible.',
  'Safe. The pumps had power, so the fuel stayed cool.': 'Sauve. Les pompes avaient du courant, le combustible est resté froid.',
  'lines lost, engines ran': 'lignes perdues, diesels en marche',
  'lost at once': 'perdue tout de suite',
  'lost after ~': 'perdue après ~',
  'stayed on': 'jamais coupée',
  'engines ran': 'diesels en marche',
  'slowed down for the test': 'ralenties pour l’essai',
  'stopped for ~, then worked again': 'arrêtée ~, puis repartie',
  'stopped for ~, then restarted': 'arrêtées ~, puis reparties',
  'the last one stopped at once': 'la dernière arrêtée tout de suite',
  'the last one stopped after ~': 'la dernière arrêtée après ~',
  'the pool fell in by itself': 'le bassin est tombé tout seul',
  'a valve opened by itself': 'une vanne s’est ouverte toute seule',
  'was not needed': 'pas eu besoin',
  'never stopped': 'jamais arrêtées',
  'fuel bare at once': 'combustible à nu tout de suite',
  'fuel bare after ~': 'combustible à nu après ~',
  'fuel bare for ~': 'combustible à nu pendant ~',
  'the pool boiled, this stayed': 'le bassin a bouilli, elle est restée',
  'stayed full': 'niveau toujours plein',
  'never below #%': 'jamais sous # %',
  'melted at once': 'fondu tout de suite',
  'melted after ~': 'fondu après ~',
  damaged: 'abîmé',
  'never bare, never melted': 'jamais à nu, jamais fondu',
  'did not melt': 'n’a pas fondu',
  'blown open at once': 'soufflée tout de suite',
  'blown open after ~': 'soufflée après ~',
  'torn open at once': 'éventrée tout de suite',
  'torn open after ~': 'éventrée après ~',
  'let radiation out': 'a laissé fuir',
  'stayed closed': 'restée étanche',
  'This time pumps were enough for both. Without power they would not have been.':
    'Cette fois, des pompes ont suffi aux deux. Sans courant, elles n’auraient pas suffi.',
  'Take away the pool, the roof water and the air draught, and this core melts like any other.':
    'Sans le bassin, l’eau du toit et le courant d’air, ce cœur fond comme les autres.',
  'Passive is strong, not magic. Break the right thing, and it fails too.':
    'Le passif est solide, pas magique. Cassez la bonne pièce, et il tombe aussi.',
  'Next:': 'Suite :',
  'Same accident, passive safety on': 'Même accident, avec sûreté passive',
  'Same accident, passive safety off': 'Même accident, sans sûreté passive',
  'Choose another': 'En choisir un autre',
  'Watch again': 'Revoir',

  // ---- the settings ------------------------------------------------------------------------------------------------------------
  Language: 'Langue',
  'Words and narrator': 'Textes et narrateur',
  English: 'English',
  Français: 'Français',
  'Picture quality': 'Qualité d’image',
  'Automatic draws less detail when the page runs slowly': 'Automatique : moins de détails quand la page ralentit',
  'Now # pictures a second': 'En ce moment : # images par seconde',
  Automatic: 'Automatique',
  High: 'Haute',
  Medium: 'Moyenne',
  Low: 'Basse',
  Narrator: 'Narrateur',
  'A voice reads the words of the guided story': 'Une voix lit les textes de l’histoire guidée',
  'Moving sea': 'Mer animée',
  'Waves, and the great wave itself': 'Les vagues, et la grande vague elle-même',
  'Flowing water': 'Eau en mouvement',
  'Currents and bubbles inside the machines': 'Courants et bulles dans les machines',
  'Steam and smoke': 'Vapeur et fumée',
  'Clouds, fire and explosions': 'Nuages, feu et explosions',
  Glow: 'Halo',
  'Light that spills from bright things': 'La lumière qui déborde des objets brillants',
  'Camera shake': 'Secousses de la caméra',
  'When the ground moves': 'Quand la terre bouge',

  // ---- the help -------------------------------------------------------------------------------------------------------------------
  'How to look around': 'Comment explorer',
  Move: 'Se déplacer',
  'The guided story waits while you look around; play goes on with it. Drag to turn, scroll or pinch to zoom, right drag or two fingers to move sideways. W A S D also moves. R puts the camera back.':
    'L’histoire guidée attend pendant que vous explorez ; le bouton lecture la reprend. Glissez pour tourner, molette ou pincement pour zoomer, clic droit ou deux doigts pour vous décaler. Les touches W A S D déplacent aussi. R remet la caméra en place.',
  'Guided is a film: a narrator shows what happens in the active station, then goes back and shows the same moment in the passive one. Active, Both and Passive let the clock run and leave the comparing to you. G switches. Space pauses, left and right arrows go one step back or on. Drag along the time line to go anywhere in the three days.':
    'Guidé est un film : un narrateur montre ce qui se passe dans la centrale active, puis revient en arrière et montre le même moment dans la centrale passive. Active, Les deux et Passive laissent courir l’horloge et vous laissent comparer. G passe de l’un à l’autre. Espace met en pause, les flèches gauche et droite reculent ou avancent d’une étape. Glissez le long de la ligne du temps pour aller n’importe où dans les trois jours.',
  'Ask and break': 'Interroger et casser',
  'Click any part to read what it is and what it does right now. To break one, take the hammer (or press H), point at a part and hit it. The mark shows where it gives way. Everything after that moment is worked out again. The big pipes, the reactor buildings, the engines, the batteries and the power line can break.':
    'Cliquez sur une pièce pour lire ce qu’elle est et ce qu’elle fait en ce moment. Pour en casser une, prenez le marteau (ou touche H), visez une pièce et frappez. La marque montre où elle cède. Toute la suite est recalculée. Les gros tuyaux, les bâtiments réacteur, les moteurs, les batteries et la ligne électrique peuvent casser.',
  'The chain at the top': 'La chaîne, en haut',
  'Electricity turns pumps, pumps move water, water cools the fuel, and the walls hold everything in. When one link falls it takes the next with it. A tag says what knocked it over. In the passive station gravity does the work of the pumps, so the first link may break. Click a link to go there.':
    'L’électricité fait tourner les pompes, les pompes font circuler l’eau, l’eau refroidit le combustible, et l’enceinte retient tout. Quand un maillon tombe, il entraîne le suivant. Une étiquette dit ce qui l’a fait tomber. Dans la centrale passive, la gravité fait le travail des pompes : le premier maillon peut casser. Cliquez sur un maillon pour y aller.',
  'Does the water run out?': 'L’eau peut-elle manquer ?',
  'The pool inside refills itself: its steam turns to water on the steel shell, runs down it into a gutter, and from there back into the pool. The roof tank does not. It empties slowly on purpose, because the leftover heat is small, and lasts three days. Then a fire hose refills it, or air alone carries what is left.':
    'Le bassin intérieur se remplit tout seul : sa vapeur redevient de l’eau sur la coque d’acier, ruisselle jusqu’à une gouttière, et retourne au bassin. Le réservoir du toit, non. Il se vide lentement, exprès, car la chaleur restante est faible, et il dure trois jours. Ensuite, une lance à incendie le remplit, ou l’air seul emporte ce qui reste.',
  'What stops the reaction?': 'Qu’est-ce qui arrête la réaction ?',
  'Not water. Control rods stop the chain reaction in about two seconds. Water is there for the heat that is left in the fuel: 6% of full power at first, 1.5% after an hour, 0.4% after three days.':
    'Pas l’eau. Des barres de contrôle arrêtent la réaction en chaîne en deux secondes environ. L’eau sert à emporter la chaleur qui reste dans le combustible : 6 % de la pleine puissance au début, 1,5 % après une heure, 0,4 % après trois jours.',
  Colours: 'Couleurs',
  'Water is blue when cool and turns orange as it gets hot. Yellow sparks are electricity. Small arrows show which way things flow. Violet light is the chain reaction. A red glow is fuel above 550 °C.':
    'L’eau est bleue quand elle est froide et devient orange en chauffant. Les étincelles jaunes sont l’électricité. Les petites flèches montrent le sens de circulation. La lumière violette est la réaction en chaîne. Une lueur rouge, c’est du combustible à plus de 550 °C.',
  'What is calculated': 'Ce qui est calculé',
  'Heat, water, steam, pressure, burning fuel cladding and hydrogen are worked out for both stations over three days, with real heat figures. Water in the picture follows a computed flow field scaled by those numbers. The great wave is a real shallow water calculation.':
    'La chaleur, l’eau, la vapeur, la pression, les gaines qui brûlent et l’hydrogène sont calculés pour les deux centrales sur trois jours, avec de vrais chiffres. Dans l’image, l’eau suit un écoulement calculé, réglé sur ces valeurs. La grande vague est un vrai calcul d’eau peu profonde.',
  'What is simplified': 'Ce qui est simplifié',
  'One loop stands for several. Machines are arranged on one plane and pipes are drawn wide so you can see inside. The size of a release is an estimate, set against Fukushima and Chernobyl. How far the radioactive cloud spreads is drawn from that size: wind and weather are not calculated. The valves of the passive station open without any power; in a real AP1000 the last and largest ones need a pulse from its batteries. No real station looks exactly like these two.':
    'Un circuit en représente plusieurs. Les machines sont rangées sur un seul plan et les tuyaux sont élargis pour qu’on voie l’intérieur. L’ampleur d’un rejet est une estimation, calée sur Fukushima et Tchernobyl. L’étendue du nuage radioactif est dessinée d’après cette quantité : le vent et la météo ne sont pas calculés. Les vannes de la centrale passive s’ouvrent sans aucun courant ; dans un vrai AP1000, les dernières et les plus grosses ont besoin d’une impulsion des batteries. Aucune vraie centrale ne ressemble exactement à ces deux-là.',
  'Fair play': 'Soyons justes',
  'The active station resembles most reactors running today. The passive one resembles the newest designs, such as the AP1000. Modern pump cooled stations have more backups than this one. Passive safety is not magic either: crack the building or switch it off, and it can fail too.':
    'La centrale active ressemble à la plupart des réacteurs d’aujourd’hui. La passive ressemble aux modèles les plus récents, comme l’AP1000. Les centrales modernes à pompes ont plus de secours que celle-ci. La sûreté passive n’est pas magique non plus : fissurez le bâtiment ou coupez-la, et elle peut échouer aussi.',
  'Sources and credits': 'Sources et crédits',
  'Accident figures follow the public IAEA, UNSCEAR and NRC reports on Three Mile Island, Chernobyl and Fukushima. Surface scans and sky by Poly Haven (CC0). Type is Barlow (OFL). The narrator is a computer voice, Google Chirp 3 HD. Surf recording: see':
    'Les chiffres des accidents suivent les rapports publics de l’AIEA, de l’UNSCEAR et de la NRC sur Three Mile Island, Tchernobyl et Fukushima. Textures et ciel : Poly Haven (CC0). Police : Barlow (OFL). Le narrateur est une voix de synthèse, Google Chirp 3 HD. Bruit des vagues : voir les',
  credits: 'crédits',
  '. Drawn with three.js, modelled and lit in Blender.': '. Dessiné avec three.js, modélisé et éclairé dans Blender.',
  'Source code': 'Code source',
  'What was asked, and the proof': 'Ce qui a été demandé, et la preuve',

  // ---- the hammer ------------------------------------------------------------------------------------------------------------------------
  Accidents: 'Accidents',
  'What do you want to break?': 'Que voulez-vous casser ?',
  'Point at a pipe, a wall, the engines, the batteries or the power line. The mark shows where it gives way.':
    'Visez un tuyau, un mur, les moteurs, les batteries ou la ligne électrique. La marque montre où cela cède.',
  'Tap a pipe, a wall, the engines, the batteries or the power line. Tap it again to hit it.':
    'Touchez un tuyau, un mur, les moteurs, les batteries ou la ligne électrique. Touchez encore pour frapper.',
  'The hammer does nothing here: what would follow is not calculated. Try a part with a mark.':
    'Le marteau n’y fait rien : la suite n’est pas calculée. Essayez une pièce avec une marque.',
  'Tap it again to hit it.': 'Touchez encore pour frapper.',
  'It is broken already.': 'C’est déjà cassé.',
  'Where it breaks': 'Où cela casse',
  'Both stations': 'Les deux',
  'Only this one': 'Seulement celle-ci',
  'Hit it': 'Frapper',
  'Put it down': 'Poser le marteau',
  'Power line, not needed': 'Ligne électrique, inutile ici',
  'Diesel engines, not needed': 'Moteurs diesel, inutiles ici',
  'Batteries, not needed': 'Batteries, inutiles ici',

  // ---- the little card of whatever was clicked ----------------------------------------------------------------------------------------
  'Now:': 'En ce moment :',
  'Look closer': 'Voir de plus près',
  'Take the hammer': 'Prendre le marteau',
  'Only the passive station has this pipe.': 'Seule la centrale passive a ce tuyau.',
  'Only the active station has this pipe.': 'Seule la centrale active a ce tuyau.',
  'Takes electricity to the homes, and brings some in when the station makes none itself.':
    'Porte l’électricité vers les maisons, et en ramène quand la centrale n’en produit pas.',
  'It carries the station’s electricity to the homes.': 'Elle porte l’électricité de la centrale vers les maisons.',
  'It brings power in.': 'Elle amène du courant.',
  'Dead.': 'Coupée.',
  'Hot pipe': 'Tuyau chaud',
  'Carries hot water from the reactor to the boiler.': 'Porte l’eau chaude du réacteur au générateur de vapeur.',
  'Cold pipe': 'Tuyau froid',
  'Brings cooled water back to the reactor.': 'Ramène l’eau refroidie au réacteur.',
  'Steam pipe': 'Tuyau de vapeur',
  'Carries steam from the boiler to the turbine.': 'Porte la vapeur du générateur à la turbine.',
  'Boiler water pipe': 'Alimentation en eau',
  'Brings water back to the boiler.': 'Ramène l’eau au générateur de vapeur.',
  'Sea water pipe': 'Conduite d’eau de mer',
  'Brings cold sea water in and takes the waste heat out.': 'Amène l’eau froide de la mer et emporte la chaleur perdue.',
  'Pool pipe': 'Tuyau du bassin',
  'Part of the standby circuit. Hot reactor water rises to the pool, cools and sinks back, with no pump.':
    'Fait partie du circuit de secours. L’eau chaude du réacteur monte au bassin, refroidit et redescend, sans pompe.',
  'Pool drain': 'Vidange du bassin',
  'Part of the standby circuit. Lets the pool fall into the reactor by its own weight.':
    'Fait partie du circuit de secours. Laisse le bassin tomber dans le réacteur par son propre poids.',
  'Emergency pipe': 'Tuyau de secours',
  'Carries spare water to the reactor, if the pump runs.': 'Porte l’eau de réserve au réacteur, si la pompe tourne.',
  'The last wall between the fuel and the outside.': 'Le dernier mur entre le combustible et l’extérieur.',
  'Two walls. Steam inside turns back to water on the inner one, which is steel. Roof water and outside air run through the gap and take the heat away.':
    'Deux murs. À l’intérieur, la vapeur redevient de l’eau sur le premier, en acier. L’eau du toit et l’air extérieur passent entre les deux et emportent la chaleur.',
  'Lets steam out when the pressure climbs too high, and should then shut by itself. At Three Mile Island in 1979 it stayed open for two hours.':
    'Laisse sortir la vapeur quand la pression monte trop, et devrait ensuite se refermer toute seule. À Three Mile Island, en 1979, elle est restée ouverte deux heures.',
  'Open. Water escapes as steam.': 'Ouverte. L’eau s’échappe en vapeur.',
  'Shut.': 'Fermée.',
  'They drop between the fuel rods and stop the chain reaction in about two seconds. They cannot stop the heat that is left in the fuel.':
    'Elles tombent entre les crayons de combustible et arrêtent la réaction en chaîne en deux secondes environ. Elles ne peuvent rien contre la chaleur qui reste dans le combustible.',
  'In. The chain reaction has stopped.': 'Insérées. La réaction en chaîne est arrêtée.',
  'Out. The chain reaction runs.': 'Sorties. La réaction en chaîne tourne.',
  'Metal rods filled with uranium. After the stop they still give off 6% of their full heat, then 1.5% an hour later and 0.4% after three days. Water has to carry that away all the time.':
    'Des tubes de métal remplis d’uranium. Après l’arrêt, ils dégagent encore 6 % de leur pleine chaleur, puis 1,5 % une heure plus tard et 0,4 % après trois jours. L’eau doit l’emporter sans cesse.',
  'Melted.': 'Fondu.',
  '# °C, under water.': '# °C, sous l’eau.',
  '# °C, out of the water.': '# °C, hors de l’eau.',
  'A steel pot with walls as thick as a hand is long. Water flows in at the side, sinks, and rises through the hot fuel.':
    'Une cuve d’acier aux parois aussi épaisses qu’une main est longue. L’eau entre sur le côté, descend, puis remonte à travers le combustible chaud.',
  'Full of water.': 'Plein d’eau.',
  '#% full.': 'Plein à # %.',
  '#% full, # °C.': 'Plein à # %, # °C.',
  'The fuel ends at #%.': 'Le combustible s’arrête à # %.',
  'Hot reactor water runs through thin tubes and boils other water around them. The two waters never mix.':
    'L’eau chaude du réacteur passe dans des tubes fins et fait bouillir une autre eau autour. Les deux eaux ne se mélangent jamais.',
  'Full enough.': 'Assez plein.',
  'Drying out.': 'Il s’assèche.',
  'Dry: it cools nothing now.': 'À sec : il ne refroidit plus rien.',
  'Pushes water round between the reactor and the boiler. It needs as much electricity as a small town.':
    'Fait tourner l’eau entre le réacteur et le générateur de vapeur. Elle consomme autant d’électricité qu’une petite ville.',
  'Running.': 'En marche.',
  'Slowing down.': 'Ralentit.',
  'Stopped.': 'À l’arrêt.',
  'It has power.': 'Il y a du courant.',
  'It has no power.': 'Pas de courant.',
  'Turned by the turbine. It feeds homes far away, and the pumps of the station itself.':
    'Entraîné par la turbine. Il alimente des maisons lointaines, et les pompes de la centrale elle-même.',
  'Makes electricity for about a million homes.': 'Produit l’électricité d’environ un million de foyers.',
  'Makes nothing. The station now needs power from outside.':
    'Ne produit rien. La centrale a maintenant besoin du courant extérieur.',
  'Steam rushes through its blades and turns them 25 times a second.':
    'La vapeur file entre ses pales et les fait tourner 25 fois par seconde.',
  'Spinning.': 'Elle tourne.',
  'Stopped, because no steam comes.': 'À l’arrêt, car il n’arrive plus de vapeur.',
  'Cold sea water runs through its tubes and turns the used steam back to water. The two never mix.':
    'L’eau froide de la mer passe dans ses tubes et retransforme la vapeur en eau. Les deux ne se mélangent jamais.',
  'The sea takes the heat.': 'La mer prend la chaleur.',
  'No sea water comes, so it cools nothing.': 'Il n’arrive plus d’eau de mer : il ne refroidit rien.',
  'They keep gauges, lamps and small valves alive for some hours. They are far too weak for the big pumps.':
    'Elles alimentent instruments, voyants et petites vannes pendant quelques heures. Elles sont bien trop faibles pour les grosses pompes.',
  'Under water, but the others still work.': 'Sous l’eau, mais les autres marchent encore.',
  'Under water.': 'Sous l’eau.',
  '#% left.': 'Il reste # %.',
  'Flat.': 'Vides.',
  'A small set for lamps and comfort. Nothing that cools this reactor needs them, so the story leaves them off.':
    'Un petit groupe pour l’éclairage et le confort. Rien de ce qui refroidit ce réacteur n’en a besoin : l’histoire les laisse arrêtés.',
  'Under water. It changes nothing.': 'Sous l’eau. Cela ne change rien.',
  'Off.': 'À l’arrêt.',
  'They start by themselves when the power lines fail, and drive the pumps. If they fail too, this station has no big pump left.':
    'Ils démarrent tout seuls quand les lignes tombent, et font tourner les pompes. S’ils lâchent aussi, cette centrale n’a plus aucune grosse pompe.',
  'Ready.': 'En veille.',
  'Not running.': 'À l’arrêt.',
  'Pushes cold sea water to the condenser.': 'Pousse l’eau froide de la mer vers le condenseur.',
  'Water for an emergency. It stands lower than the reactor, so only a pump can bring it in.':
    'De l’eau pour les urgences. Elle est plus bas que le réacteur : seule une pompe peut l’y amener.',
  'Used up.': 'Épuisée.',
  'Being pumped in.': 'Elle est pompée vers le réacteur.',
  'Waiting.': 'En attente.',
  'Useless without a pump.': 'Inutile sans pompe.',
  'Lifts the spare water into the reactor. It needs electricity.':
    'Fait monter l’eau de réserve dans le réacteur. Il lui faut de l’électricité.',
  'It has power, but it does not work.': 'Elle a du courant, mais elle ne marche pas.',
  'No power.': 'Pas de courant.',
  '2,100 tonnes of water above the reactor. Hot reactor water rises into it by itself, cools and sinks back. When the pool boils, its steam turns to water on the steel shell, and a gutter leads it back in: it refills itself.':
    '2 100 tonnes d’eau au-dessus du réacteur. L’eau chaude du réacteur y monte toute seule, refroidit et redescend. Quand le bassin bout, sa vapeur redevient de l’eau sur la coque d’acier, et une gouttière l’y ramène : il se remplit tout seul.',
  'Empty.': 'Vide.',
  'It takes the heat of the reactor.': 'Il prend la chaleur du réacteur.',
  'It waits.': 'Il attend.',
  'No pump, no power.': 'Ni pompe, ni courant.',
  '2,900 tonnes of water that run slowly down the outside of the steel shell and carry its heat into the air. Slowly is enough: the leftover heat is small. The tank lasts three days, then a fire hose refills it.':
    '2 900 tonnes d’eau qui coulent lentement sur l’extérieur de la coque d’acier et emportent sa chaleur dans l’air. Lentement suffit : la chaleur restante est faible. Le réservoir dure trois jours, puis une lance à incendie le remplit.',
  'Air alone cools the shell now, or a hose refills it.': 'L’air seul refroidit la coque, ou une lance le remplit.',
  'Running down the steel.': 'Son eau coule sur l’acier.',
  'Waiting for the valve to open.': 'Il attend que la vanne s’ouvre.',
  'Pushed by the main pump.': 'L’eau est poussée par la pompe principale.',
  'Drifting, without a pump.': 'L’eau dérive, sans pompe.',
  'Not moving.': 'Rien ne bouge.',
  'Full of rushing steam.': 'Plein de vapeur à toute vitesse.',
  'Quiet.': 'Calme.',
  'Flowing to the boiler.': 'L’eau coule vers le générateur de vapeur.',
  'Flowing.': 'L’eau circule.',
  'Open and flowing, with no pump.': 'Ouvert, et l’eau circule, sans pompe.',
  'Full of water behind a shut valve. Without power the valve opens by itself.':
    'Plein d’eau derrière une vanne fermée. Sans courant, la vanne s’ouvre toute seule.',
  'Open: the pool falls in.': 'Ouvert : le bassin tombe.',
  'Full of water behind a shut valve, for the day the reactor loses its own.':
    'Plein d’eau derrière une vanne fermée, pour le jour où le réacteur perdra la sienne.',
  'The emergency pump pushes water in.': 'La pompe de secours y pousse de l’eau.',
  'The emergency pump runs, but the pressure in the reactor is higher than its own.':
    'La pompe de secours tourne, mais la pression du réacteur est plus forte que la sienne.',
  'Full of water, waiting for the pump.': 'Plein d’eau, il attend la pompe.',
  'Blown open.': 'Soufflé par l’explosion.',
  'Leaking.': 'Il fuit.',
  'Closed.': 'Étanche.',
  'Lets the water of the roof tank run onto the steel shell. Compressed air holds it shut. Without power the air escapes, and a spring opens it.':
    'Laisse couler l’eau du réservoir du toit sur la coque d’acier. De l’air comprimé la tient fermée. Sans courant, l’air s’échappe, et un ressort l’ouvre.',
  'Open.': 'Ouverte.',
  'Open, but the tank is empty.': 'Ouverte, mais le réservoir est vide.',
  'Water with compressed gas above it. When a pipe bursts and the reactor loses its pressure, the gas pushes the water in. It needs no pump, but it works only once.':
    'De l’eau, et du gaz comprimé au-dessus. Quand un tuyau éclate et que le réacteur perd sa pression, le gaz pousse l’eau dedans. Il ne faut aucune pompe, mais cela ne marche qu’une fois.',
  'It pushes its water in.': 'Il pousse son eau dans le réacteur.',
  'Full. It waits.': 'Plein. Il attend.',
  'Empty. It has done its work.': 'Vide. Il a fait son travail.',
  'Steam turns to water on the cold steel, clings to it and runs down, like the drops on a cold window. The gutter catches it all round the building and leads it back into the pool. Some also drips from the middle of the dome.':
    'La vapeur redevient de l’eau sur l’acier froid, s’y accroche et ruisselle, comme les gouttes sur une vitre froide. La gouttière la recueille tout autour du bâtiment et la ramène au bassin. Un peu d’eau tombe aussi du milieu du dôme.',
  'Dry.': 'À sec.',
  'A thin wall in the gap between steel and concrete. Outside air has to go down behind it to the very bottom, and then up along the hot steel, so all of the steel is cooled and not only its top.':
    'Une paroi mince entre l’acier et le béton. L’air du dehors doit descendre derrière elle jusqu’en bas, puis remonter le long de l’acier chaud : tout l’acier est refroidi, et pas seulement le haut.',
  'Warm air rises along the steel and pulls fresh air in.': 'L’air chaud monte le long de l’acier et aspire de l’air frais.',
  'Hardly any draught: the steel is cool.': 'Presque pas de courant d’air : l’acier est froid.',
};
/** French sets a space before these, and it must never break a line. */
export const set = (s) => s.replace(/ ([:;?!%»])/g, '\u00a0$1').replace(/(\d) (?=\d{3}\b|°)/g, '$1\u00a0');
export const FR = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, set(v)]));
