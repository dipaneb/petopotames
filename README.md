# Pétopotames 🦛💨

Deux jeux (1 à 4 joueurs) **en ligne, jouable sur téléphone, tablette et PC** :
des hippos se propulsent… en pétant.

## Jouer
- **Solo** : bouton « Solo ».
- **À plusieurs** : un joueur clique « Créer une partie » et partage le code (ou le lien).
  Les autres tapent le code et « Rejoindre ». Jusqu'à 4 hippos, on peut rejoindre en cours de partie.

L'hôte fait tourner la partie dans son navigateur. Les autres s'y connectent en pair-à-pair (WebRTC via PeerJS).
Il n'y a aucun serveur à héberger.

**Si l'hôte quitte** (ou si son téléphone se met en veille), un autre joueur reprend la partie automatiquement,
au même endroit du niveau, après quelques secondes. Les autres s'y reconnectent tout seuls, et le code de la partie reste valable.

## 🎨 Personnaliser (bouton 🎨 sur l'accueil, dans le salon ou dans le menu)
- **Couleur** (10) et **accessoire** du hippo : casquette, haut-de-forme, couronne, nœud, fleur, viking, pirate, chapeau de fête, lunettes.
- **Son de prout** : classique, grave, couinant, mouillé, trompette, mitraillette, canard ou aléatoire.
- **Ton propre son** : enregistre-le au micro ou importe un fichier audio (2,5 s max). Les autres joueurs l'entendent aussi !
- Volume, zoom de la caméra, et mode **gaucher** (joystick à droite, bouton à gauche).

## 🏞️ La Descente (course sur bouées)
Vue de dessus : chacun sur sa bouée, on descend une rivière en course.
- **Prout** = tu fonces dans la direction visée (maintiens pour charger). Le gaz se recharge tout seul, les 🫘 le remplissent.
- **Le souffle** envoie les autres valser (dans les rochers, de préférence). Les bouées rebondissent entre elles.
- **Courant** (plus fort au milieu), **rapides**, **cascades** (on décolle !), **tourbillons**, **rochers**, une **île**, des **tonneaux** et des **crocos** 🐊 qui mordent et te renvoient en arrière.
- **4 rivières**, chacune avec ses mécaniques :
  1. **La Rivière Folle** : courant, rapides, cascades, tourbillons, île, crocos.
  2. **La Banquise** ❄️ : patinoires de glace (pas de courant, ça glisse), tourniquets géants, glaçons.
  3. **La Jungle des Geysers** 🌴 : geysers qui éjectent (les bulles préviennent), flèches turbo, algues qui collent.
  4. **Le Grand Barrage** 🚧 : barrages dont le trou monte et descend, tourniquets, piments 🌶️ = prouts de feu ×1,5.
- Classement en direct, mini-carte, 25 s pour les retardataires après le premier arrivé, puis les résultats (podium, prouts, morsures, chocs).

## 🧗 L'Aventure (plateformes coop) : niveaux
1. **La Grande Traversée** : tutoriel (prouts, gaz, caisse, mur fissuré, pics, bouton lourd).
2. **Le Marais Venteux** : 💨 ventilos qui te portent, nénuphars au-dessus de l'eau toxique, ascenseur à caisse (on souffle la caisse sur le bouton).
3. **La Grotte aux Torches** : 🔥 péter sur une torche donne un SUPER PROUT (×1,7), murs et sol fissurés, bouton lourd à 2 caisses, fosse à pics en turbo.
4. **Le Volcan Final** : ventilos au-dessus de la lave, tout le reste combiné.
5. **Les Champignons Sauteurs** 🍄 : les champignons font rebondir (maintiens ↓ pour rester dessus).
6. **La Banquise Glissante** 🧊 : la glace glisse, pour les hippos comme pour les caisses.
7. **Le Chantier Mobile** 🚧 : plateformes mobiles au-dessus de l'acide (elles te transportent).
8. **La Tour des Ventilos** 💨 : une grande ascension verticale.
9. **La Mine aux Caisses** 📦 : caisses, bouton lourd et plafond bas.
10. **Le Labyrinthe Fissuré** 🔥 : on descend en cassant les sols, de nuit.
11. **Le Pont des Copains** 🤝 : plusieurs boutons pour une même porte, bouton de poids 3.
12. **La Forêt des Pics** 🌲 : piliers et pics au plafond.
13. **Les Glaçons Volants** ❄️ : glace + plateformes mobiles + champignons.
14. **Le Grand Final du Prout** 🏆 : tout à la fois.
15. **La Lune Molle** 🌙 : gravité lunaire, et le ✨ haricot doré pour grimper la falaise (puis ouvrir la porte aux copains).
16. **Le Monde à l'Envers** 🙃 : zones de gravité inversée, on marche au plafond.
17. **La Plongée** 🫧 : on nage sous l'eau, attention à l'air (poche d'air, bouton au fond).
18. **Les Potions Magiques** 🧪 : mini (passe les grilles), méga (poids 2, écrase le sol fissuré), normal.
19. **Boum !** 💥 : nuages de gaz, torches et piment 🌶️ pour faire sauter les murs renforcés.
20. **Les Ballons** 🎈 : retenir son prout pour s'envoler, caisse à ballon à poser sur le bouton.
21. **Chut ! L'Ours Dort** 🐻 : niveau discrétion, chaque prout fait du bruit.
22. **La Tempête** 🌬️ : vent qui tourne toutes les 8 s, pas de recharge au sol.
23. **Les Inséparables** 🔗 : toute l'équipe est attachée par une corde.
24. **La Lave qui Monte** 🌋 : grimpe plus vite que la lave, sur des plateformes étroites ! Si tu tombes, tu reviens sur un copain.
25. **Les Bousiers** 🪲 : bousiers et guêpes, piliers étroits au-dessus des pics, couloir à plafond piquant.
26. **Le Rythme** 🔴🔵 : blocs rouges / bleus qui s'échangent en rythme, tunnel caoutchouc, anneaux turbo au-dessus du vide.
27. **Le Pont qui S'effondre** 💣 : ponts de blocs friables au-dessus de l'acide, cheminée sous les boulets, piliers sous un plafond à pics.
28. **La Boule de Bouse** 💩 : une énorme boule roule derrière l'équipe, avec tout le reste en chemin.

Des bousiers (niveau 5), des guêpes et un tronc caoutchouc (niveau 12) et un canon (niveau 14) ont aussi été ajoutés.

Le niveau se choisit dans le salon (par l'hôte) ou dans le menu en cours de partie. Après une victoire, l'hôte peut passer au niveau suivant.
Chaque bouton a sa couleur, la même que sa porte. Les flèches au bord de l'écran montrent où sont les copains hors champ.

## 🎲 Modificateurs (dans le salon ou le menu, choisis par l'hôte)
Pour rejouer n'importe quel niveau d'aventure autrement : 🌙 gravité lune, 🐭 tous mini, 🐘 tous méga
(certains passages deviennent trop petits !), ♾️ gaz infini, 🧊 tout glisse, 🔗 attachés, 🌬️ vent,
🎲 chaos (toutes les 9 s, un hippo au hasard devient mini, méga, ballon, cracheur de feu ou passe à l'envers).

## Plein écran
- **Android, PC, iPad** : le jeu passe en plein écran tout seul en cliquant Solo, Créer ou Rejoindre
  (désactivable dans 🎨 Personnaliser ; bouton ⛶ dans le menu). Sur ordinateur, Échap ouvre toujours le menu
  (dans Chrome / Edge, maintenir Échap quitte le plein écran).
- **iPhone** : Safari ne permet pas le plein écran pour un site. Il faut **installer le jeu** :
  ⬆️ Partager → « Sur l'écran d'accueil », puis le lancer depuis l'icône 🦛 : il s'ouvre sans aucune barre.
  L'accueil l'explique aux joueurs sur iPhone.

## Contrôles
| | Tactile | Clavier | Manette |
|---|---|---|---|
| Marcher / viser | joystick (moitié gauche de l'écran) | flèches / ZQSD / WASD | stick gauche ou croix |
| Prout | bouton PROUT (moitié droite) | Espace / J / K / Entrée / Maj | A / B / X / Y / RB / RT |
| Menu | ☰ | Échap | Start / Select |

Maintenir le bouton PROUT charge un plus gros prout. Il part dans la direction visée, et sans direction il part vers le haut.
Au clavier, on vise dans 8 directions (↑+→ = diagonale) ; pour un angle intermédiaire, on se dirige en l'air avec ← → ou on enchaîne un 2e prout.
Si on lâche la direction juste avant PROUT (moins de 0,15 s), la visée est gardée.

## 💬 Aide en jeu
- **❓ Comment jouer** (accueil, salon et menu) : commandes, prouts, objets, zones, modificateurs et La Descente.
- **Panneaux** dans les niveaux, à la première apparition de chaque mécanique.
- **Bulles d'aide** : la première fois que tu rencontres quelque chose (haricot doré, piment, potion, nuage de gaz,
  eau, ours, modificateur…), une bulle l'explique. Chaque bulle n'apparaît qu'une fois par appareil ;
  « 💬 Revoir les bulles d'aide » dans « Comment jouer » les fait revenir. Touche une bulle pour la fermer.

## Mécaniques
- **Propulsion** : petit prout rapide ou gros prout chargé. Le hippo est propulsé vers où on vise.
- **Jauge de gaz** : chaque prout en consomme. Elle se recharge au sol, et les 🫘 haricots la remplissent d'un coup.
- **Le souffle** : un prout pousse les autres hippos et les caisses, ce qui permet de propulser un copain.
- **Gros prout** (charge ≥ 55 %) : casse les murs fissurés. Il faut tourner les fesses vers le mur.
- **Caisses** à pousser, **boutons** et **portes**. Le bouton lourd demande un poids de 2 : 2 hippos, hippo + caisse ou des hippos empilés. Une fois activé, il reste enclenché.
- On peut **monter sur les autres hippos**.
- **Plateformes traversables** par le dessous (↓ pour descendre).
- **Champignons** (rebond), **glace**, **plateformes mobiles**, **pics au plafond**.
- **Retenir son prout** : maintiens le bouton après la pleine charge, ton hippo gonfle et s'envole doucement.
  Lâche pour un méga prout… mais pas trop tard, sinon il explose (retour au checkpoint).
- **Haricot doré** ✨ : jauge de gaz ×2. Un seul hippo peut l'avoir ; s'il tombe, le haricot revient.
- **Nuages de gaz** : un gros prout laisse un nuage vert quelques secondes. Une torche ou un prout de feu
  (🌶️ piment) le fait exploser : BOUM, ça propulse tout le monde et ça casse les **murs renforcés** (gris, 💥).
- **Potions** 🧪 : bleue = mini (passe les grilles, pèse ½, se fait souffler loin), rouge = méga (pèse 2,
  écrase le sol fissuré en retombant, trop gros pour les petits couloirs), verte = taille normale.
- **Zones** : lune 🌙 (gravité faible), envers 🙃 (gravité inversée), eau 🫧 (on nage, jauge d'air).
- **Caisses à ballon** 🎈 : souffle sur le ballon pour le gonfler, la caisse monte puis redescend en se dégonflant.
- **Ours** 🐻 : les prouts font du bruit (plus il est gros et proche, plus c'est fort). Trop de bruit : GRAOU, retour au checkpoint.
- **Vent** 🌬️, **pas de recharge au sol** ⛽, **corde** 🔗 (attachée de gauche à droite, plus longue à 3 ou 4), **lave qui monte** 🌋.
- **Ennemis** : 🪲 bousiers (patrouillent), 🐝 guêpes (volent), 💣 canons. Les toucher = retour au checkpoint.
  Leur **retomber dessus** les écrase (et on rebondit), un **prout** les assomme quelques secondes et détruit les boulets.
- **Pics caoutchouc** 🟣 (renvoient sans tuer), **blocs friables** 🟫 (tombent après ton passage, reviennent 4 s plus tard),
  **blocs rouges / bleus** 🔴🔵 (un seul solide à la fois, ils clignotent avant d'échanger), **anneaux turbo** ⭕ (relancent vers le haut + gaz),
  **boule de bouse** 💩 (roule derrière l'équipe ; chaque drapeau la met en pause).
- **Dangers** : pics et acide. On réapparaît au dernier **checkpoint**, qui est partagé par l'équipe.
- **Melons dorés** à collecter (3).
- **Arrivée** : tous les hippos doivent être dans le bain de boue en même temps. L'écran de fin affiche les stats et le « Champion du prout ».

## Développement
Aucune étape de build : HTML + modules JS + Canvas 2D, sons synthétisés en Web Audio.

```bash
npm install
npm test            # physique, mécaniques, faisabilité, explications (panneaux, bulles), course de bots sur la rivière
npm run serve       # http://127.0.0.1:8080 + serveur PeerJS local sur :9000
npm run e2e         # tests bout-en-bout des deux jeux + contrôles + réseau (versions, coupures, connexion bloquée) (Playwright)
npm run solve       # solveur automatique : vérifie que chaque niveau d'aventure se termine
npm run solve:keys  # pareil, mais seulement avec ce qu'on peut faire au clavier (8 directions)
```
Pour jouer en local avec le serveur PeerJS local, ouvrir `http://127.0.0.1:8080/?peerhost=127.0.0.1&peerport=9000`.
Sans ces paramètres, c'est le serveur public gratuit de PeerJS qui est utilisé.

**Relais TURN.** Quand deux appareils ne peuvent pas se connecter directement (box stricte, wifi public, pare-feu),
le jeu passe par un relais. Celui de PeerJS est utilisé par défaut mais il est souvent saturé : pour un relais fiable,
renseigner `js/turn.js` (par exemple avec un compte gratuit Open Relay de metered.ca).

**Mise à jour.** À chaque nouvelle version : incrémenter `VERSION` dans `js/net.js`, les `?v=` des imports et `version.json`
(`npm test` vérifie qu'ils sont d'accord). Les pages restées en cache se rechargent toutes seules.

Fichiers : `js/sim.js` (physique et règles), `js/level.js` (niveau 1), `js/levels.js` (niveaux 2-4 + liste), `js/levels2.js` (niveaux 5-14), `js/levels3.js` (niveaux 15-24), `js/skins.js` (couleurs, accessoires), `js/render.js` (dessin),
`js/net.js` (réseau), `js/input.js` (contrôles), `js/audio.js` (sons), `js/main.js` (interface), `js/tips.js` (bulles d'aide), `js/river/` (La Descente).
`tests/signcheck.mjs` vérifie qu'aucun panneau ne cache un danger, un objet ou un autre panneau.
