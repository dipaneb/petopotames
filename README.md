# Pétopotames 🦛💨

Deux jeux (1 à 4 joueurs) **en ligne, jouable sur téléphone, tablette et PC** :
des hippos se propulsent… en pétant.

## Jouer
- **Solo** : bouton « Solo ».
- **À plusieurs** : un joueur clique « Créer une partie » et partage le code (ou le lien).
  Les autres tapent le code et « Rejoindre ». Jusqu'à 4 hippos, on peut rejoindre en cours de partie.

L'hôte fait tourner la partie dans son navigateur. Les autres s'y connectent en pair-à-pair (WebRTC via PeerJS).
Il n'y a aucun serveur à héberger. L'hôte doit garder l'écran allumé et la page ouverte.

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

Le niveau se choisit sur l'accueil. Après une victoire, l'hôte peut passer au niveau suivant.

## Contrôles
| | Tactile | Clavier | Manette |
|---|---|---|---|
| Marcher / viser | joystick (moitié gauche de l'écran) | flèches / ZQSD / WASD | stick gauche |
| Prout | bouton PROUT (moitié droite) | Espace / J / K | A / B / X / Y |

Maintenir le bouton PROUT charge un plus gros prout. Il part dans la direction visée, et sans direction il part vers le haut.

## Mécaniques
- **Propulsion** : petit prout rapide ou gros prout chargé. Le hippo est propulsé vers où on vise.
- **Jauge de gaz** : chaque prout en consomme. Elle se recharge au sol, et les 🫘 haricots la remplissent d'un coup.
- **Le souffle** : un prout pousse les autres hippos et les caisses, ce qui permet de propulser un copain.
- **Gros prout** (charge ≥ 55 %) : casse les murs fissurés. Il faut tourner les fesses vers le mur.
- **Caisses** à pousser, **boutons** et **portes**. Le bouton lourd demande un poids de 2 : 2 hippos, hippo + caisse ou des hippos empilés. Une fois activé, il reste enclenché.
- On peut **monter sur les autres hippos**.
- **Plateformes traversables** par le dessous (↓ pour descendre).
- **Dangers** : pics et acide. On réapparaît au dernier **checkpoint**, qui est partagé par l'équipe.
- **Melons dorés** à collecter (3).
- **Arrivée** : tous les hippos doivent être dans le bain de boue en même temps. L'écran de fin affiche les stats et le « Champion du prout ».

## Développement
Aucune étape de build : HTML + modules JS + Canvas 2D, sons synthétisés en Web Audio.

```bash
npm install
npm test            # physique, faisabilité des niveaux, course de bots sur la rivière
npm run serve       # http://127.0.0.1:8080 + serveur PeerJS local sur :9000
npm run e2e         # tests multijoueur bout-en-bout des deux jeux (Playwright)
```
Pour jouer en local avec le serveur PeerJS local, ouvrir `http://127.0.0.1:8080/?peerhost=127.0.0.1&peerport=9000`.
Sans ces paramètres, c'est le serveur public gratuit de PeerJS qui est utilisé.

Fichiers : `js/sim.js` (physique et règles), `js/level.js` (niveau 1), `js/levels.js` (niveaux 2-4), `js/render.js` (dessin),
`js/net.js` (réseau), `js/input.js` (contrôles), `js/audio.js` (sons), `js/main.js` (interface), `js/river/` (La Descente).
