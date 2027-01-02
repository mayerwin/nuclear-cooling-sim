// What the narrator says, and what stands under the picture while it is said: the same words.
// One entry for each chapter of scenarios.js, in the same order:
//   'words'               both stations at once
//   ['words', 'words']    the active station, then the same moment again in the passive one
//                         and, not spoken, a title for the passive station and one for the active station, where
//                         the title of the chapter would be wrong for it
//   { wave, a, p }        first the wave from the air, then the two stations; title: for the passive one
//     same                and at last both at once, while the clock stands still
//   { all, later, title } both stations, and then the passive one again, for what comes after
// Written for the ear: short sentences, one thought each, no figures that need a second look.
// After a change run node tools/narrate.mjs, which records only what is new.
export const SAY = {
  normal: [
    'Two nuclear stations, on the same coast. They make the same electricity. What sets them apart is how they stay cool when things go wrong.',
    'But first, something much simpler: one flame, and one loop of pipes filled with water. Warm water is lighter, so it climbs. In the radiator it gives its heat to the air, grows heavy again, and sinks back to the flame. As long as the flame burns, the loop keeps turning, without a pump. At heart, every nuclear station is this loop, built very large.',
    'Here, the fuel is the flame. A tiny particle, a neutron, hits an atom of uranium. The atom splits, and gives off heat. It also sends out two or three new neutrons. One of them splits the next atom, and that one the next. This is the chain reaction.',
    'Follow one drop of water. The fuel makes it hot, and a pump pushes it on, to the boiler. That is the radiator of this loop: here, its heat turns other water into steam. Then it comes back for more.',
    'The steam spins a turbine, and the turbine turns a generator.',
    'The current leaves over the power line, to homes far away. But some of it stays, because the station’s own pumps live on it.',
    'Cold sea water turns the used steam back into water, and the circle begins again.',
    'Now we switch the reactor off. Magnets hold the control rods up. We cut their current, and the rods fall between the fuel rods. There they swallow the neutrons. Without neutrons no atom splits, and within seconds the chain reaction is over. But the pieces of the split atoms stay in the fuel, and they give off heat for days. So the water must never stop moving.',
    'That is the weak spot of the active station. Pumps move its water, and its spare water waits down here, in a tank on the ground. Water never climbs by itself. So when the power lines fail, diesel engines in the basement must drive the pumps.',
    'The passive station keeps its cold water up here, in a pool above the reactor. When the power fails, a valve opens by itself, and it is the loop with the flame again. Hot water climbs into the pool, and cool water sinks back to the fuel. Gravity does the work.',
    'Follow one drop. The fuel makes it hot and light, so it rises. In the pool it gives its heat away, and grows heavy again. So it sinks, back to the fuel. Nothing pushes it, and so nothing can stop it.',
    'After some hours the pool boils, and its steam must not be lost. So a bottle of steel stands around everything. On the cold steel the steam turns back to water, clings to it, and runs down. A gutter leads it home, into the pool. Outside, water from a tank on the roof runs over the steel, and moving air helps to keep it cold.',
    'So one station needs pumps, and the other needs only gravity. Now let us take the power away, and see what happens.',
  ],
  blackout: [
    'An ordinary day. Both stations run at full power. In a moment, every power line to the coast goes dead.',
    [
      'The lines are dead, and the backup engines refuse to start. Every electric pump slows to a stop.',
      'The same blackout. But here, without power, valves spring open by themselves, and hot water climbs to the pool above the reactor.',
    ],
    [
      'One pump still runs, driven by the reactor’s own steam. But its controls live on batteries, and nothing charges them.',
      'No pump runs here, and none has to. Hot water rises, cold water sinks, and the pool takes the heat.',
      'No pumps needed',
    ],
    [
      'Hours go by. The steam pump keeps filling the boiler, while its batteries drain.',
      'Now the pool boils, exactly as planned. The steam turns back to water on the steel shell, and a gutter leads it home.',
      null,
      'Hours go by',
    ],
    [
      'After eight hours the batteries are flat, and the last pump stops. The boiler will soon be dry.',
      'This station needs no batteries to stay cool. Gravity never runs flat.',
      'No batteries needed',
    ],
    [
      'With nothing to cool it, the reactor boils off its own water. The level sinks, until the fuel stands bare.',
      'This reactor is still full. Its heat goes into the pool, not into its own water.',
      'Still full of water',
    ],
    {
      a: 'Bare fuel heats up until its metal skin burns in the steam. Then it melts.',
      p: 'Here the fuel stays deep under water, because the pool still takes its heat.',
      title: 'The fuel stays covered',
      same: 'Stop the clock. This is the same minute, after the same accident. In one station the fuel is bare, and melting. In the other it is under water, and cooler than on a normal day.',
    },
    [
      'The burning metal has made hydrogen. It leaks out under the roof, and explodes.',
      'Here the fuel was never bare. So there is no hydrogen, and nothing to explode.',
      'Nothing to explode',
    ],
    {
      all: 'Three days later. The active station has lost its core, and radioactive dust has settled on the land. Whole towns have to leave. From the passive one, nothing escaped.',
      later:
        'And after that? By now its roof tank is almost empty. But so little heat is left that one fire hose can refill it, and moving air does most of the work. Pumps need power. Gravity does not.',
      title: 'After day three',
    },
  ],
  tsunami: [
    'Japan, March 2011. This is what happened at Fukushima. Our two stations run at full power. In a moment, the ground will shake.',
    [
      'The earthquake cuts the power lines. The reactor stops at once, and diesel engines start up in the basement to drive the pumps.',
      'Here the reactor stops too. Valves open by themselves, and the pool begins to cool it. No engine is needed.',
    ],
    'Fifty minutes later, the sea pulls back. Then a wave comes in, fourteen metres high.',
    [
      'The water pours over the wall, and down into the basement. The engines drown, then the batteries. Soon every pump stands still.',
      'The basement floods here too. But nothing down there was cooling the reactor.',
      'Nothing lost here',
    ],
    [
      'No pump fills the boiler any more, and it runs dry. Now the reactor boils off its own water.',
      'The pool grows hot. But it can go on taking heat for days, by boiling.',
      'The pool grows hot',
    ],
    [
      'The water sinks and sinks, until the fuel stands bare.',
      'This reactor stays full. The pool boils in its place.',
      'Still full of water',
    ],
    {
      a: 'Without water, the metal skin of the fuel burns in the steam, and the core melts.',
      p: 'Here, the steam of the pool rains back from the cool steel shell. The same water is used again and again.',
      title: 'Rain inside the building',
      same: 'Stop the clock. The same wave, the same minute. One core is melting. The other is under water, and cooler than before the earthquake.',
    },
    [
      'The molten fuel burns through the bottom of the reactor, and drops to the concrete floor.',
      'This fuel is whole, covered by water, and cooling down.',
      'The fuel is whole',
    ],
    [
      'Hydrogen from the burnt fuel has gathered under the roof. It explodes, and the building stands open to the sky.',
      'No bare fuel, so no hydrogen. Roof water and air carry the heat away outside.',
      'Nothing to explode',
    ],
    'Three days later. As in 2011, a whole region has to leave home, because every backup stood in the same basement. The passive station never needed them.',
  ],
  pipebreak: [
    'Here the enemy is time. In a moment, the largest pipe of each reactor tears open.',
    [
      'Water flashes to steam, and roars out. Within ten seconds the fuel stands bare.',
      'The same break, and the same danger. Here, too, the fuel stands bare.',
    ],
    [
      'Water wins the race. Pressurised tanks empty into the reactor, then pumps on diesel power cover the fuel. It takes about a minute.',
      'Here, too, pressurised tanks go first. Then the pool above falls in, by its own weight.',
    ],
    [
      'An hour later the spare tank is empty. Now the pumps drink the water that has spilled on the floor.',
      'Here, steam turns to water on the steel shell, and runs back by itself.',
      'Rain inside the building',
    ],
    [
      'But torn insulation clogs the drains in the floor. The pumps choke, and stop.',
      'This station has no pump to choke. Its water only has to fall.',
      'No pump to choke',
    ],
    {
      a: 'The reactor boils dry once more. This time nothing comes to help, and the fuel melts.',
      p: 'Rain from the cool steel shell keeps the fuel covered.',
      title: 'The fuel stays covered',
      same: 'Stop the clock. Both lost the same pipe, at the same second. One core has run dry. The other is covered, by water that needed no pump.',
    },
    [
      'Hydrogen burns inside the building. This time, its thick walls hold.',
      'Here the fuel was bare for less than a minute, too short to make much hydrogen.',
      'Hardly any hydrogen',
    ],
    'Three days later. The active core has melted, but its building kept nearly everything inside. Both stations won the first minute. Only one kept the water coming.',
  ],
  stuckvalve: [
    'Three Mile Island, 1979, four in the morning. This one begins with something small. In a moment, the pumps that fill the boilers stop.',
    [
      'Pressure jumps, and a valve opens to let it out. Then it sticks. In the control room, a lamp suggests that the valve is closed. But the lamp only shows the order, not the valve.',
      'The same valve sticks here. As the pressure falls, the way to the pool opens by itself.',
    ],
    [
      'The gauges say there is too much water, so the crew turns the emergency water down. It is an honest mistake.',
      'Here nobody has to decide. The pool and the pressurised tanks act by themselves.',
      'Nobody has to decide',
    ],
    [
      'More water leaks out than comes in, and no gauge shows how little is left.',
      'Pressurised tanks replace what leaks out, and this reactor stays full.',
      'The tanks help out',
    ],
    [
      'After nearly two hours, the top of the fuel comes out of the water.',
      'Here the fuel stays covered, although the same valve leaked just as long.',
      'The fuel stays covered',
    ],
    {
      a: 'Bare fuel burns in the steam, and the top of the core melts.',
      p: 'The pool takes the heat, valve or no valve.',
      title: 'The pool takes the heat',
      same: 'Stop the clock. The same valve stuck in both. One core stands bare. The other is still full, because nobody could turn its water down.',
    },
    [
      'At last the crew understands, and turns the water back up, just before the fuel melts through.',
      'The leak is closed, and the pool goes on cooling.',
      'The leak is closed',
    ],
    [
      'Hydrogen burns inside the building, with a thump. The thick walls hold.',
      'No bare fuel, so no hydrogen.',
      'Nothing to burn',
    ],
    'Three days later. One core is ruined, but its walls kept nearly everything in. The other can be repaired, and used again. People can be fooled. Gravity cannot.',
  ],
  quake: [
    'Now an earthquake far stronger than anyone planned for. It breaks the backups of one station, and cracks the pool of the other.',
    [
      'The diesel engines and the sea water pipe are wrecked. Only the pump driven by steam is left.',
      'Here the pool cracks, and the water it needs pours onto the floor.',
      'The pool cracks',
    ],
    [
      'The steam pump works, but half of its batteries are broken. They will last about four hours.',
      'The pool is draining. What is left still takes the heat.',
    ],
    [
      'The batteries are flat, and the last pump stops. Nothing fills the boiler any more.',
      'Now the pool is too low to cool well. Slowly, this reactor heats up too.',
      'The pool is too low',
    ],
    [
      'The boiler is dry, and the reactor begins to boil off its own water.',
      'The last resort. Valves let the pressure out, so that the last of the pool can fall into the reactor.',
      null,
      'The boiler is dry',
    ],
    [
      'Nothing refills it. The water sinks, until the fuel stands bare.',
      'The pool has given what it had. It is just enough to cover the fuel.',
      'Just enough water',
    ],
    {
      a: 'The reactor has boiled dry, and the fuel melts.',
      p: 'Here steam rises, turns to water on the steel shell, and runs back over the fuel.',
      title: 'Rain inside the building',
      same: 'Stop the clock. The same earthquake hit both. One core is melting. The other is still covered, by the last of its pool.',
    },
    [
      'Hydrogen gathers under the roof, and explodes.',
      'The same water goes round, again and again, and the fuel stays covered.',
      'The same water, again',
    ],
    'Three days later. One core has melted, and its dust has escaped. The other held, but the damage used up much of its safety margin. Gravity still found a way.',
  ],
  runaway: [
    'Chernobyl, 1986. This is a different kind of accident. For this story, the active station becomes a Soviet RBMK reactor, and the modern one runs the same test. It is half past one at night.',
    [
      'The crew lets the pumps slow down. Less water means more steam, and in this design, steam speeds the reaction up.',
      'In this reactor, less water makes the reaction weaker. It calms itself.',
      'It calms itself',
    ],
    [
      'The crew presses the emergency button. But the tips of the rods first add power, at the worst possible moment.',
      'The same button. The rods fall in, and within seconds the reaction stops.',
    ],
    [
      'Power leaps to a hundred times normal, and bursts the reactor.',
      'Here only leftover heat remains, and the pool above the reactor takes it.',
      'Only leftover heat',
    ],
    [
      'The graphite in the core burns, and lifts radioactive dust high into the sky.',
      'Here the water goes on rising and sinking, quite calmly. Nothing is damaged.',
      'Nothing is damaged',
    ],
    [
      'The next day, buses take forty-nine thousand people out of the nearest town.',
      'This reactor is cool and quiet. Nobody has to go anywhere.',
      'Nobody has to leave',
    ],
    'Three days later it still burns, and no strong building was there to hold it in. This was a flaw in the design, not lost cooling. In the other reactors here, losing water stops the reaction.',
  ],
  heatsink: [
    'Cruas, France, 2009. Weeds drift towards the cooling water of a power station. In a moment, both our stations lose the sea.',
    [
      'The reactor stops. From now on, it has to get rid of its heat by boiling spare water into the sky.',
      'This one stops too, and sends its heat to the pool above it.',
    ],
    [
      'Big pumps need sea water to stay cool themselves. After an hour they overheat, and only the small ones still run.',
      'Here the water moves without pumps, because hot water rises.',
      'No pumps needed',
    ],
    [
      'The spare water tank sinks a little every hour.',
      'The pool boils, and its steam turns back to water on the steel shell.',
      null,
      'The spare water sinks',
    ],
    [
      'One day later, more than half of the spare water is gone. But the power is still on.',
      'Here the water goes round in a circle, so very little is lost.',
    ],
    [
      'Fire engines arrive, and fill the tank again, just as it runs low.',
      'The passive station has not needed any help yet.',
      'No help needed',
    ],
    'Three days later, both are safe. One because the power stayed on, and people brought water. The other hardly needed anyone.',
  ],
  fire: [
    'Browns Ferry, 1975. In a room full of cables, a worker looks for air leaks, with a candle.',
    [
      'The flame catches the cables. And the cables of every backup run through this one room.',
      'The same fire starts in this station.',
    ],
    [
      'The cables burn through. There is still power, but it no longer reaches the pumps.',
      'Here, too, the valves lose their power. That is exactly why they spring open, and the pool takes over.',
      'The valves spring open',
    ],
    [
      'The boiler is empty, and the reactor begins to boil off its own water.',
      'The pool takes the heat, and the fuel stays deep under water.',
      'The pool takes the heat',
    ],
    [
      'With little water left above the fuel, the crew gets one small pump running, by hand.',
      'This crew can look after the fire, and leave the reactor alone.',
      'Nothing to save',
    ],
    [
      'After seven hours the fire is out. The reactor is full again, thanks to clever people.',
      'Here the pool is boiling, and the steel shell turns the steam back to water.',
      'The pool boils',
    ],
    'Three days later, both are safe. One of them after a very close call. Backups that share one room can all fail together.',
  ],
  everything: [
    'And now, a deliberately unfair test. In a moment, everything goes wrong at once.',
    [
      'An earthquake cuts the power, wrecks the engines, and starts a fire that takes the batteries. Every pump stops for good.',
      'This station is badly hurt as well. Its pool cracks wide open, and the pipes of its cooler snap.',
    ],
    {
      wave: 'Fifteen minutes later comes the wave, sixteen metres high.',
      a: 'The sea puts the fire out, and fills the basement. There was nothing left to lose down there.',
      p: 'The cooler is gone, and the cracked pool drains onto the floor.',
      title: 'The pool drains',
    },
    [
      'With no pump to fill it, the boiler runs dry, and cools nothing.',
      'Its boiler is almost empty too, and the reactor heats up.',
      'This one heats up too',
    ],
    [
      'The reactor boils off its own water, and nothing replaces it.',
      'The last resort. Valves let the pressure out, so that what is left of the pool can fall in.',
      null,
      'Boiling dry',
    ],
    [
      'The water sinks, until the fuel stands bare.',
      'What was left of the pool has fallen in. It is just enough to cover the fuel.',
      'Just enough water',
    ],
    {
      a: 'The fuel burns in the steam, and melts.',
      p: 'Here steam cools on the steel shell, and runs back over the fuel.',
      title: 'Rain inside the building',
      same: 'Stop the clock. Both were hurt as badly as can be. One core is melting. The other is covered, by the last water it had.',
    },
    [
      'Hydrogen explodes under the roof, and the building stands open to the sky.',
      'Air outside the steel shell carries the heat away.',
      'Air carries the heat away',
    ],
    'Three days later. One core has melted, and a whole region has to leave. The other held, because its building did. Passive is strong, not magic. Break that building too, and it melts as well.',
  ],
};
/** Every recording there has to be: [id, words]. */
export const lines = () => {
  const out = [];
  for (const [id, list] of Object.entries(SAY))
    list.forEach((e, i) => {
      if (typeof e === 'string') out.push([`${id}.${i}`, e]);
      else
        for (const [k, w] of Array.isArray(e)
          ? [
              ['a', e[0]],
              ['p', e[1]],
            ]
          : ['wave', 'all', 'a', 'p', 'same', 'later'].filter((k) => e[k]).map((k) => [k, e[k]]))
          out.push([`${id}.${i}.${k}`, w]);
    });
  return out;
};
