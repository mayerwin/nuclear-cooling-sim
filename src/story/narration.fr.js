// The narrator in French: the same lines as narration.js, by the name of the recording.
// Written for the ear, not word for word. After a change run node tools/narrate.mjs.
export const SAY_FR = {
  'normal.0':
    'Deux centrales nucléaires, sur la même côte. Elles produisent la même électricité. Ce qui les distingue, c’est leur façon de rester froides quand tout va mal.',
  'normal.1':
    'Mais d’abord, quelque chose de beaucoup plus simple : une flamme, et une boucle de tuyaux remplie d’eau. L’eau chaude est plus légère, alors elle monte. Dans le radiateur, elle donne sa chaleur à l’air, redevient lourde, et redescend vers la flamme. Tant que la flamme brûle, la boucle tourne, sans pompe. Au fond, toute centrale nucléaire est cette boucle, en très grand.',
  'normal.2':
    'Ici, la flamme, c’est le combustible. Une particule minuscule, un neutron, frappe un atome d’uranium. L’atome se casse, et dégage de la chaleur. Il libère aussi deux ou trois nouveaux neutrons. L’un d’eux casse l’atome suivant, et ainsi de suite. C’est la réaction en chaîne.',
  'normal.3':
    'Suivons une goutte. Le combustible la chauffe, et une pompe la pousse plus loin, vers le générateur de vapeur. C’est le radiateur de cette boucle : ici, sa chaleur fait bouillir une autre eau. Puis elle revient se réchauffer.',
  'normal.4': 'La vapeur fait tourner une turbine, et la turbine entraîne un alternateur.',
  'normal.5':
    'Le courant part par la ligne électrique, vers des maisons très loin d’ici. Mais une partie reste sur place, car les pompes de la centrale en vivent.',
  'normal.6': 'L’eau froide de la mer retransforme la vapeur en eau, et le cycle recommence.',
  'normal.7':
    'Maintenant, on arrête le réacteur. Des aimants retiennent les barres de contrôle en haut. On coupe leur courant, et les barres tombent entre les crayons de combustible. Là, elles avalent les neutrons. Sans neutrons, plus aucun atome ne se casse, et en quelques secondes la réaction en chaîne est finie. Mais les morceaux des atomes cassés restent dans le combustible, et dégagent de la chaleur pendant des jours. L’eau ne doit donc jamais s’arrêter de circuler.',
  'normal.8':
    'C’est le point faible de la centrale active. Des pompes font circuler son eau, et son eau de réserve attend ici, en bas, dans une cuve posée au sol. L’eau ne monte jamais toute seule. Si les lignes tombent, des moteurs diesel, au sous-sol, doivent donc entraîner les pompes.',
  'normal.9':
    'La centrale passive garde son eau froide ici, en haut, dans un bassin au-dessus du réacteur. Quand le courant est coupé, une vanne s’ouvre toute seule, et c’est de nouveau la boucle avec la flamme. L’eau chaude monte dans le bassin, et l’eau fraîche redescend vers le combustible. La gravité fait le travail.',
  'normal.10':
    'Suivons une goutte. Le combustible la rend chaude et légère, alors elle monte. Dans le bassin, elle cède sa chaleur, et redevient lourde. Alors elle redescend, vers le combustible. Rien ne la pousse. Rien ne peut donc l’arrêter.',
  'normal.11':
    'Au bout de quelques heures, le bassin bout, et sa vapeur ne doit pas se perdre. Une bouteille d’acier entoure donc tout le réacteur. Sur l’acier froid, la vapeur redevient de l’eau, s’y accroche, et ruisselle. Une gouttière la ramène au bassin. Dehors, l’eau d’un réservoir sur le toit coule sur l’acier, et l’air aide à le garder froid.',
  'normal.12':
    'L’une a donc besoin de pompes, et l’autre seulement de la gravité. Coupons maintenant le courant, et voyons ce qui se passe.',

  'blackout.0':
    'Un jour ordinaire. Les deux centrales tournent à pleine puissance. Dans un instant, toutes les lignes électriques de la côte vont tomber.',
  'blackout.1.a':
    'Les lignes sont mortes, et les moteurs de secours refusent de démarrer. Toutes les pompes électriques ralentissent, puis s’arrêtent.',
  'blackout.1.p':
    'La même panne. Mais ici, sans courant, des vannes s’ouvrent d’elles-mêmes, et l’eau chaude monte vers le bassin, au-dessus du réacteur.',
  'blackout.2.a':
    'Une pompe tourne encore, entraînée par la vapeur du réacteur. Mais ses commandes vivent sur des batteries, et rien ne les recharge.',
  'blackout.2.p':
    'Aucune pompe ne tourne ici, et il n’en faut aucune. L’eau chaude monte, l’eau froide descend, et le bassin prend la chaleur.',
  'blackout.3.a': 'Les heures passent. La pompe à vapeur remplit toujours le générateur de vapeur, et ses batteries se vident.',
  'blackout.3.p':
    'Le bassin bout maintenant, exactement comme prévu. La vapeur redevient de l’eau sur la coque d’acier, et une gouttière la ramène au bassin.',
  'blackout.4.a':
    'Après huit heures, les batteries sont vides, et la dernière pompe s’arrête. Le générateur de vapeur sera bientôt à sec.',
  'blackout.4.p': 'Cette centrale n’a pas besoin de batteries pour rester froide. La gravité ne tombe jamais en panne.',
  'blackout.5.a':
    'Plus rien ne refroidit le réacteur, et sa propre eau s’évapore. Le niveau baisse, jusqu’à mettre le combustible à nu.',
  'blackout.5.p': 'Ce réacteur est encore plein. Sa chaleur part dans le bassin, et non dans sa propre eau.',
  'blackout.6.a': 'À nu, le combustible chauffe, jusqu’à ce que sa gaine de métal brûle dans la vapeur. Puis il fond.',
  'blackout.6.p': 'Ici, le combustible reste sous l’eau, bien au fond, car le bassin prend toujours sa chaleur.',
  'blackout.6.same':
    'Arrêtons l’horloge. C’est la même minute, après le même accident. Dans une centrale, le combustible est à nu, et il fond. Dans l’autre, il est sous l’eau, et plus froid qu’un jour normal.',
  'blackout.7.a': 'Le métal qui brûle a produit de l’hydrogène. Il s’échappe sous le toit, et explose.',
  'blackout.7.p': 'Ici, le combustible n’a jamais été à nu. Donc pas d’hydrogène, et rien qui puisse exploser.',
  'blackout.8.all':
    'Trois jours plus tard. La centrale active a perdu son cœur, et des poussières radioactives sont retombées sur les terres. Des villes entières doivent partir. De la centrale passive, rien ne s’est échappé.',
  'blackout.8.later':
    'Et ensuite ? Son réservoir de toit est maintenant presque vide. Mais il reste si peu de chaleur qu’une lance à incendie suffit à le remplir, et l’air qui circule fait presque tout le travail. Les pompes ont besoin de courant. La gravité, non.',

  'tsunami.0':
    'Le Japon, mars 2011. Voici ce qui s’est passé à Fukushima. Nos deux centrales tournent à pleine puissance. Dans un instant, la terre va trembler.',
  'tsunami.1.a':
    'Le séisme coupe les lignes électriques. Le réacteur s’arrête aussitôt, et des moteurs diesel démarrent au sous-sol pour faire tourner les pompes.',
  'tsunami.1.p':
    'Ici aussi, le réacteur s’arrête. Des vannes s’ouvrent toutes seules, et le bassin commence à le refroidir. Aucun moteur n’est nécessaire.',
  'tsunami.2': 'Cinquante minutes plus tard, la mer se retire. Puis une vague arrive, haute de quatorze mètres.',
  'tsunami.3.a':
    'L’eau passe par-dessus la digue, et descend dans le sous-sol. Les moteurs sont noyés, puis les batteries. Bientôt, plus aucune pompe ne tourne.',
  'tsunami.3.p': 'Le sous-sol est inondé ici aussi. Mais rien, en bas, ne servait à refroidir le réacteur.',
  'tsunami.4.a':
    'Plus aucune pompe ne remplit le générateur de vapeur, et il s’assèche. Le réacteur fait maintenant bouillir sa propre eau.',
  'tsunami.4.p': 'Le bassin devient chaud. Mais il peut prendre de la chaleur pendant des jours encore, en bouillant.',
  'tsunami.5.a': 'L’eau baisse, encore et encore, jusqu’à ce que le combustible soit à nu.',
  'tsunami.5.p': 'Ce réacteur reste plein. C’est le bassin qui bout à sa place.',
  'tsunami.6.a': 'Sans eau, la gaine de métal du combustible brûle dans la vapeur, et le cœur fond.',
  'tsunami.6.p': 'Ici, la vapeur du bassin retombe en pluie de la coque d’acier froide. La même eau sert encore et encore.',
  'tsunami.6.same':
    'Arrêtons l’horloge. La même vague, la même minute. Un cœur est en train de fondre. L’autre est sous l’eau, et plus froid qu’avant le séisme.',
  'tsunami.7.a': 'Le combustible fondu perce le fond du réacteur, et tombe sur le sol de béton.',
  'tsunami.7.p': 'Ce combustible est intact, couvert d’eau, et il refroidit.',
  'tsunami.8.a':
    'L’hydrogène du combustible brûlé s’est accumulé sous le toit. Il explose, et le bâtiment se retrouve à ciel ouvert.',
  'tsunami.8.p': 'Pas de combustible à nu, donc pas d’hydrogène. Dehors, l’eau du toit et l’air emportent la chaleur.',
  'tsunami.9':
    'Trois jours plus tard. Comme en 2011, toute une région doit quitter ses maisons, parce que tous les secours se trouvaient dans le même sous-sol. La centrale passive n’en a jamais eu besoin.',

  'pipebreak.0': 'Ici, l’ennemi, c’est le temps. Dans un instant, le plus gros tuyau de chaque réacteur va se déchirer.',
  'pipebreak.1.a': 'L’eau se change en vapeur d’un seul coup, et jaillit en hurlant. En dix secondes, le combustible est à nu.',
  'pipebreak.1.p': 'La même rupture, et le même danger. Ici aussi, le combustible est à nu.',
  'pipebreak.2.a':
    'L’eau gagne la course. Des réservoirs sous pression se vident dans le réacteur, puis des pompes, alimentées par les diesels, recouvrent le combustible. Il faut environ une minute.',
  'pipebreak.2.p':
    'Ici aussi, les réservoirs sous pression agissent d’abord. Puis le bassin, au-dessus, tombe dans le réacteur, par son propre poids.',
  'pipebreak.3.a': 'Une heure plus tard, la réserve d’eau est vide. Les pompes boivent maintenant l’eau répandue sur le sol.',
  'pipebreak.3.p': 'Ici, la vapeur redevient de l’eau sur la coque d’acier, et revient toute seule.',
  'pipebreak.4.a': 'Mais des morceaux d’isolant bouchent les grilles du sol. Les pompes s’étouffent, et s’arrêtent.',
  'pipebreak.4.p': 'Cette centrale n’a pas de pompe à étouffer. Son eau n’a qu’à tomber.',
  'pipebreak.5.a': 'Le réacteur s’assèche une seconde fois. Cette fois, rien ne vient l’aider, et le combustible fond.',
  'pipebreak.5.p': 'La pluie qui tombe de la coque d’acier froide garde le combustible sous l’eau.',
  'pipebreak.5.same':
    'Arrêtons l’horloge. Les deux ont perdu le même tuyau, à la même seconde. Un cœur est à sec. L’autre est couvert, par une eau qui n’a eu besoin d’aucune pompe.',
  'pipebreak.6.a': 'De l’hydrogène brûle dans le bâtiment. Cette fois, ses murs épais tiennent bon.',
  'pipebreak.6.p': 'Ici, le combustible est resté à nu moins d’une minute, trop peu pour produire beaucoup d’hydrogène.',
  'pipebreak.7':
    'Trois jours plus tard. Le cœur de la centrale active a fondu, mais son bâtiment a presque tout retenu. Les deux centrales ont gagné la première minute. Une seule a gardé son eau jusqu’au bout.',

  'stuckvalve.0':
    'Three Mile Island, 1979, quatre heures du matin. Tout commence par un détail. Dans un instant, les pompes qui remplissent les générateurs de vapeur vont s’arrêter.',
  'stuckvalve.1.a':
    'La pression bondit, et une soupape s’ouvre pour la laisser sortir. Puis elle se coince. En salle de commande, un voyant laisse croire que la soupape est fermée. Mais il ne montre que l’ordre donné, pas la soupape.',
  'stuckvalve.1.p': 'La même soupape se coince ici. Quand la pression baisse, le chemin vers le bassin s’ouvre tout seul.',
  'stuckvalve.2.a':
    'Les instruments indiquent trop d’eau, alors l’équipe réduit l’eau de secours. C’est une erreur de bonne foi.',
  'stuckvalve.2.p': 'Ici, personne n’a rien à décider. Le bassin et les réservoirs sous pression agissent tout seuls.',
  'stuckvalve.3.a': 'Il s’échappe plus d’eau qu’il n’en entre, et aucun instrument ne montre le peu qu’il en reste.',
  'stuckvalve.3.p': 'Les réservoirs sous pression remplacent ce qui s’échappe, et ce réacteur reste plein.',
  'stuckvalve.4.a': 'Au bout de presque deux heures, le haut du combustible sort de l’eau.',
  'stuckvalve.4.p': 'Ici, le combustible reste couvert, alors que la même soupape a fui tout aussi longtemps.',
  'stuckvalve.5.a': 'À nu, le combustible brûle dans la vapeur, et le haut du cœur fond.',
  'stuckvalve.5.p': 'Le bassin prend la chaleur, soupape ou pas.',
  'stuckvalve.5.same':
    'Arrêtons l’horloge. La même soupape s’est coincée des deux côtés. Un cœur est à nu. L’autre est encore plein, car personne ne pouvait lui couper l’eau.',
  'stuckvalve.6.a': 'Enfin, l’équipe comprend, et rouvre l’eau, juste avant que le combustible ne perce le réacteur.',
  'stuckvalve.6.p': 'La fuite est fermée, et le bassin continue de refroidir.',
  'stuckvalve.7.a': 'De l’hydrogène brûle dans le bâtiment, avec un bruit sourd. Les murs épais tiennent bon.',
  'stuckvalve.7.p': 'Pas de combustible à nu, donc pas d’hydrogène.',
  'stuckvalve.8':
    'Trois jours plus tard. Un cœur est détruit, mais ses murs ont presque tout retenu. L’autre peut être réparé, et resservir. On peut tromper les hommes. Pas la gravité.',

  'quake.0':
    'Voici un séisme bien plus fort que tout ce qui était prévu. Il détruit les secours d’une centrale, et fissure le bassin de l’autre.',
  'quake.1.a': 'Les moteurs diesel et la conduite d’eau de mer sont détruits. Il ne reste que la pompe entraînée par la vapeur.',
  'quake.1.p': 'Ici, le bassin se fissure, et l’eau dont il a besoin se répand sur le sol.',
  'quake.2.a': 'La pompe à vapeur fonctionne, mais la moitié de ses batteries est cassée. Elles tiendront environ quatre heures.',
  'quake.2.p': 'Le bassin se vide. Ce qu’il en reste prend encore la chaleur.',
  'quake.3.a': 'Les batteries sont vides, et la dernière pompe s’arrête. Plus rien ne remplit le générateur de vapeur.',
  'quake.3.p': 'Le bassin est maintenant trop bas pour bien refroidir. Lentement, ce réacteur chauffe lui aussi.',
  'quake.4.a': 'Le générateur de vapeur est à sec, et le réacteur commence à faire bouillir sa propre eau.',
  'quake.4.p':
    'Le dernier recours. Des vannes laissent sortir la pression, pour que le reste du bassin puisse tomber dans le réacteur.',
  'quake.5.a': 'Rien ne le remplit. L’eau baisse, jusqu’à ce que le combustible soit à nu.',
  'quake.5.p': 'Le bassin a donné tout ce qu’il avait. C’est juste assez pour couvrir le combustible.',
  'quake.6.a': 'Le réacteur est à sec, et le combustible fond.',
  'quake.6.p': 'Ici, la vapeur monte, redevient de l’eau sur la coque d’acier, et retombe sur le combustible.',
  'quake.6.same':
    'Arrêtons l’horloge. Le même séisme a frappé les deux. Un cœur est en train de fondre. L’autre est encore couvert, par les derniers restes de son bassin.',
  'quake.7.a': 'De l’hydrogène s’accumule sous le toit, et explose.',
  'quake.7.p': 'La même eau tourne en rond, encore et encore, et le combustible reste couvert.',
  'quake.8':
    'Trois jours plus tard. Un cœur a fondu, et ses poussières se sont échappées. L’autre a tenu, mais les dégâts ont mangé une grande partie de sa marge de sécurité. La gravité a quand même trouvé un chemin.',

  'runaway.0':
    'Tchernobyl, 1986. C’est un accident d’un autre genre. Pour cette histoire, la centrale active devient un réacteur soviétique RBMK, et la centrale moderne fait le même essai. Il est une heure et demie du matin.',
  'runaway.1.a':
    'L’équipe laisse ralentir les pompes. Moins d’eau, c’est plus de vapeur, et dans ce modèle, la vapeur accélère la réaction.',
  'runaway.1.p': 'Dans ce réacteur, moins d’eau affaiblit la réaction. Il se calme tout seul.',
  'runaway.2.a':
    'L’équipe appuie sur le bouton d’arrêt d’urgence. Mais le bout des barres commence par ajouter de la puissance, au pire moment.',
  'runaway.2.p': 'Le même bouton. Les barres tombent, et en quelques secondes la réaction s’arrête.',
  'runaway.3.a': 'La puissance bondit à cent fois la normale, et fait éclater le réacteur.',
  'runaway.3.p': 'Ici, il ne reste que la chaleur résiduelle, et le bassin au-dessus du réacteur la prend.',
  'runaway.4.a': 'Le graphite du cœur brûle, et emporte des poussières radioactives très haut dans le ciel.',
  'runaway.4.p': 'Ici, l’eau continue de monter et de redescendre, bien calmement. Rien n’est abîmé.',
  'runaway.5.a': 'Le lendemain, des bus évacuent quarante-neuf mille personnes de la ville la plus proche.',
  'runaway.5.p': 'Ce réacteur est froid et calme. Personne n’a besoin de partir.',
  'runaway.6':
    'Trois jours plus tard, il brûle encore, et aucun bâtiment solide n’était là pour le contenir. C’était un défaut de conception, pas une panne de refroidissement. Dans les autres réacteurs de ces histoires, perdre l’eau arrête la réaction.',

  'heatsink.0':
    'Cruas, en France, 2009. Des plantes aquatiques dérivent vers l’eau de refroidissement d’une centrale. Dans un instant, nos deux centrales vont perdre la mer.',
  'heatsink.1.a':
    'Le réacteur s’arrête. Il doit désormais évacuer sa chaleur en faisant bouillir de l’eau de réserve, vers le ciel.',
  'heatsink.1.p': 'Celui-ci s’arrête aussi, et envoie sa chaleur au bassin, au-dessus de lui.',
  'heatsink.2.a':
    'Les grosses pompes ont elles-mêmes besoin d’eau de mer pour rester froides. Après une heure, elles surchauffent, et seules les petites tournent encore.',
  'heatsink.2.p': 'Ici, l’eau circule sans pompe, parce que l’eau chaude monte.',
  'heatsink.3.a': 'La réserve d’eau baisse un peu à chaque heure.',
  'heatsink.3.p': 'Le bassin bout, et sa vapeur redevient de l’eau sur la coque d’acier.',
  'heatsink.4.a': 'Un jour plus tard, plus de la moitié de la réserve est partie. Mais il y a toujours du courant.',
  'heatsink.4.p': 'Ici, l’eau tourne en rond, et il s’en perd très peu.',
  'heatsink.5.a': 'Les pompiers arrivent, et remplissent le réservoir, juste au moment où il s’épuise.',
  'heatsink.5.p': 'La centrale passive n’a encore eu besoin d’aucune aide.',
  'heatsink.6':
    'Trois jours plus tard, les deux sont sauves. L’une parce que le courant est resté, et qu’on lui a apporté de l’eau. L’autre n’a presque eu besoin de personne.',

  'fire.0':
    'Browns Ferry, aux États-Unis, 1975. Dans une salle pleine de câbles, un ouvrier cherche des fuites d’air, avec une bougie.',
  'fire.1.a': 'La flamme prend aux câbles. Or, les câbles de tous les secours passent par cette seule salle.',
  'fire.1.p': 'Le même incendie commence dans cette centrale.',
  'fire.2.a': 'Les câbles brûlent. Il y a toujours du courant, mais il n’arrive plus aux pompes.',
  'fire.2.p':
    'Ici aussi, les vannes perdent leur courant. C’est justement pour cela qu’elles s’ouvrent, et que le bassin prend le relais.',
  'fire.3.a': 'Le générateur de vapeur est vide, et le réacteur commence à faire bouillir sa propre eau.',
  'fire.3.p': 'Le bassin prend la chaleur, et le combustible reste sous l’eau, bien au fond.',
  'fire.4.a': 'Il reste peu d’eau au-dessus du combustible, quand l’équipe fait démarrer une petite pompe, à la main.',
  'fire.4.p': 'Cette équipe peut s’occuper de l’incendie, et laisser le réacteur tranquille.',
  'fire.5.a': 'Après sept heures, le feu est éteint. Le réacteur est de nouveau plein, grâce à des gens ingénieux.',
  'fire.5.p': 'Ici, le bassin bout, et la coque d’acier retransforme la vapeur en eau.',
  'fire.6':
    'Trois jours plus tard, les deux sont sauves. L’une d’elles est passée tout près de la catastrophe. Des secours qui partagent une même salle peuvent tomber tous ensemble.',

  'everything.0': 'Et maintenant, un essai volontairement injuste. Dans un instant, tout va mal tourner en même temps.',
  'everything.1.a':
    'Un séisme coupe le courant, détruit les moteurs, et allume un incendie qui emporte les batteries. Toutes les pompes s’arrêtent pour de bon.',
  'everything.1.p':
    'Cette centrale est durement touchée, elle aussi. Son bassin s’ouvre d’une large fissure, et les tuyaux de son refroidisseur se rompent.',
  'everything.2.wave': 'Quinze minutes plus tard arrive la vague, haute de seize mètres.',
  'everything.2.a': 'La mer éteint l’incendie, et remplit le sous-sol. Il n’y avait plus rien à perdre en bas.',
  'everything.2.p': 'Le refroidisseur est perdu, et le bassin fissuré se vide sur le sol.',
  'everything.3.a': 'Sans pompe pour le remplir, le générateur de vapeur s’assèche, et ne refroidit plus rien.',
  'everything.3.p': 'Son générateur de vapeur est presque vide, lui aussi, et le réacteur chauffe.',
  'everything.4.a': 'Le réacteur fait bouillir sa propre eau, et rien ne la remplace.',
  'everything.4.p':
    'Le dernier recours. Des vannes laissent sortir la pression, pour que le reste du bassin puisse tomber dans le réacteur.',
  'everything.5.a': 'L’eau baisse, jusqu’à ce que le combustible soit à nu.',
  'everything.5.p': 'Le reste du bassin est tombé. C’est juste assez pour couvrir le combustible.',
  'everything.6.a': 'Le combustible brûle dans la vapeur, et il fond.',
  'everything.6.p': 'Ici, la vapeur refroidit sur la coque d’acier, et retombe sur le combustible.',
  'everything.6.same':
    'Arrêtons l’horloge. Les deux ont été touchées aussi durement que possible. Un cœur est en train de fondre. L’autre est couvert, par la dernière eau qui lui restait.',
  'everything.7.a': 'De l’hydrogène explose sous le toit, et le bâtiment se retrouve à ciel ouvert.',
  'everything.7.p': 'Dehors, l’air qui longe la coque d’acier emporte la chaleur.',
  'everything.8':
    'Trois jours plus tard. Un cœur a fondu, et toute une région doit partir. L’autre a tenu, parce que son bâtiment a tenu. Le passif est solide, pas magique. Cassez aussi ce bâtiment, et il fondra comme l’autre.',
};
