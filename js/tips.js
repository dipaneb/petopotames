// Bulles d'aide : la 1re fois qu'un joueur rencontre une mécanique, une petite bulle l'explique.
// Chaque bulle n'apparaît qu'une fois par appareil (mémorisé dans localStorage).
// Aucune dépendance au DOM : l'affichage est confié à un rappel (testable sous Node).
const T = 40;

export const TIPS = {
  // Les bases
  start: '🦛 Flèches / joystick : marcher et viser. PROUT (Espace) : maintiens pour charger, lâche pour décoller !',
  gas: '⛽ Ta jauge de gaz (la barre sous ton pseudo) baisse ! Elle se remplit quand tu es au sol… ou d\'un coup avec un 🫘 haricot.',
  dry: '😮‍💨 Pfff… plus assez de gaz ! Pose-toi au sol pour recharger.',
  chain: '🚀 Bien vu : en l\'air tu peux re-péter ! Enchaîne les prouts tant qu\'il reste du gaz ⛽.',
  inflate: '🎈 Tu retiens ton prout : tu gonfles et tu flottes ! Plus tu rougis, plus ça urge : lâche avant le PLOF !',
  pop: '💥 PLOF ! Prout trop retenu… Quand tu deviens tout rouge et que tu trembles, LÂCHE !',
  die: '🚩 Pas grave : tu repars au dernier drapeau vert (checkpoint).',
  cp: '🚩 Checkpoint ! Si tu tombes, tu repars d\'ici.',
  // Objets
  gold: '✨ Haricot doré : ta jauge passe à ×2 ! (si tu tombes, il retourne à sa place)',
  chili: '🌶️ Piment : prouts de FEU pendant 10 s ! Ça pousse plus fort et ça allume le gaz 💥',
  chiliRiver: '🌶️ Piment : prouts de FEU pendant 6 s… tu fonces encore plus vite !',
  mini: '🧪 Potion bleue : MINI hippo ! Tu passes à travers les grilles, mais tu pèses moins sur les boutons.',
  mega: '🧪 Potion rouge : MÉGA hippo ! Tu comptes double sur les boutons, et en retombant de haut tu écrases les sols fissurés.',
  n: '🧪 Potion verte : retour à la taille normale.',
  // Gaz, feu et explosions
  cloud: '☁️ Un gros prout laisse un nuage de gaz… Près d\'une 🔥 torche ou d\'un prout de feu : BOUM !',
  torch: '🔥 Péter SUR une torche = SUPER PROUT ! (attention, le nuage de gaz peut faire BOUM)',
  boom: '💥 BOUM ! Le gaz a explosé : ça souffle fort et ça casse les murs fissurés et les murs gris.',
  // Zones
  moon: '🌙 Gravité lunaire : tu tombes tout doucement, un petit prout va très loin !',
  flip: '🙃 Gravité à l\'envers : tu tombes vers le plafond ! Pète vers le haut pour redescendre.',
  water: '🫧 Sous l\'eau : le joystick fait nager. Surveille ta réserve d\'air (les bulles) et remonte respirer !',
  // Dangers et règles spéciales
  bear: '🐻 Chut ! Un ours dort. Chaque prout fait du bruit (les gros encore plus). Si la barre se remplit… GRAOUU !',
  balloon: '🎈 Caisse à ballon : souffle dessous pour la gonfler, elle s\'envole ! (les pics la crèvent)',
  wind: '🌬️ Le vent souffle fort et change de sens régulièrement : regarde la girouette !',
  noregen: '⛽ Ici, le sol ne recharge PAS ta jauge : seuls les 🫘 haricots la remplissent. Économise !',
  rope: '🔗 Vous êtes attachés ! Celui qui est au sol retient les autres : avancez ensemble.',
  lava: '🌋 La lave monte ! Grimpe vite. Chaque drapeau atteint la met en pause un petit moment.',
  chase: '💩 La grosse boule de bouse roule derrière vous ! Avancez sans traîner : chaque drapeau la met en pause.',
  // Ennemis et pièges
  beetle: '🪲 Un bousier ! Le toucher = Aïe. Retombe-lui DESSUS pour l\'écraser, ou pète-lui dessus pour l\'assommer 💫',
  wasp: '🐝 Une guêpe ! Attends qu\'elle s\'écarte, saute-lui dessus… ou un prout l\'assomme quelques secondes 💫',
  cannon: '💣 Canon ! Ses boulets font mal : saute par-dessus, retombe dessus, ou pète dessus pour les détruire.',
  bumper: '🟣 Pics caoutchouc : ils ne tuent pas, mais BOING, ils te renvoient (impossible de s\'y poser) !',
  crumble: '🟫 Blocs friables : ils tombent juste après qu\'on a marché dessus (et reviennent plus tard). Ne t\'arrête pas !',
  blink: '🔴🔵 Blocs rouges et bleus : un seul des deux est solide à la fois. Ils clignotent juste avant d\'échanger !',
  ring: '⭕ Anneau turbo : passe dedans pour être relancé vers le haut (et récupérer du gaz) !',
  // Modificateurs
  mod_moon: '🎲 Modificateur Gravité lune : tout le monde flotte !',
  mod_mini: '🎲 Modificateur Tous mini : vous passez les grilles, mais vous êtes légers.',
  mod_mega: '🎲 Modificateur Tous méga : lourds, puissants… et un peu encombrants.',
  mod_infgas: '🎲 Modificateur Gaz infini : la jauge ne se vide jamais, prouts à volonté !',
  mod_ice: '🎲 Modificateur Tout glisse : le sol entier est en glace.',
  mod_rope: '🎲 Modificateur Attachés : une corde relie les hippos.',
  mod_wind: '🎲 Modificateur Vent : un vent tournant souffle sur tout le niveau.',
  mod_chaos: '🎲 Modificateur Chaos : toutes les 9 s, un effet surprise (mini, méga, ballon, feu, à l\'envers…) !',
  // La Descente
  river: '🛟 Course sur bouées ! Vise + PROUT pour foncer. Pousse les autres dans les rochers… et évite les crocos 🐊',
  croc: '🐊 CROC ! Les crocos vont et viennent : passe quand ils s\'éloignent.',
  geyser: '🌋 Quand les bulles d\'un geyser s\'agitent, écarte-toi : il va souffler !',
  boost: '➡️ Flèche turbo : elle te propulse dans sa direction !',
};

const near = (a, b, d) => Math.hypot(a.x - b.x, a.y - b.y) < d;

export class Tips {
  constructor(show, store) {
    this.show = show;                       // show(id, text)
    this.store = store;                     // { get(): string[], set(string[]) } ou null
    let seen = [];
    try { seen = (store && store.get()) || []; } catch (e) { /* stockage indisponible */ }
    this.seen = new Set(seen);
    this.queue = [];
    this.cur = null; this.t = 0;
  }
  reset() { this.seen.clear(); this.queue = []; this.save(); }
  save() { try { this.store && this.store.set([...this.seen]); } catch (e) { /* tant pis */ } }
  // Demande une bulle (ignorée si déjà vue ou déjà en file)
  want(id) {
    if (!TIPS[id] || this.seen.has(id) || this.queue.includes(id) || this.cur === id) return;
    this.queue.push(id);
  }
  // Fait défiler la file : une bulle à la fois
  tick(dt, dur = 6) {
    if (this.cur && (this.t -= dt) > 0) return;
    if (this.cur) { this.cur = null; this.show(null); this.t = 0.4; return; }
    if (this.t > 0) { this.t -= dt; return; }
    const id = this.queue.shift();
    if (!id) return;
    this.cur = id; this.t = dur;
    this.seen.add(id); this.save();
    this.show(id, TIPS[id]);
  }
  skip() { if (this.cur) this.t = 0; }

  // Début de niveau
  onLevel(level) {
    this.queue = this.queue.filter(id => id === 'start');
    if (level.kind === 'river') { this.want('river'); return; }
    this.want('start');
    if (level.noRegen) this.want('noregen');
  }

  // Événement de la simulation. me = mon hippo décodé (ou null)
  onEvent(e, myId, me, river) {
    const mine = e.id === myId;
    switch (e.t) {
      case 'gold': if (mine) this.want('gold'); break;
      case 'chili': if (mine) this.want(river ? 'chiliRiver' : 'chili'); break;
      case 'potion': if (mine) this.want(e.k); break;
      case 'inflate': if (mine) this.want('inflate'); break;
      case 'dry': if (mine && !river) this.want('dry'); break;
      case 'cp': if (mine) this.want('cp'); break;
      case 'die': if (mine) this.want(e.why === 'pop' ? 'pop' : 'die'); break;
      case 'croc': if (mine) this.want('croc'); break;
      case 'geyser': if (mine) this.want('geyser'); break;
      case 'boost': if (mine) this.want('boost'); break;
      case 'fart': if (mine && me && !me.grounded && !me.water && !river) this.want('chain'); break;
      case 'fire': if (me && near(me, e, 200)) this.want('torch'); break;
      case 'boom': if (me && near(me, e, 500)) this.want('boom'); break;
    }
  }

  // Chaque image : ce qui se trouve autour de moi
  watch(level, snap, me) {
    if (!me || me.dead || level.kind === 'river') return;
    const mods = snap.md || [];
    for (const m of mods) this.want('mod_' + m);
    if (!level.noRegen && !mods.includes('infgas') && !me.grounded && me.gas < 40) this.want('gas');
    if (me.water) this.want('water');
    if (me.flip && !mods.includes('chaos')) this.want('flip');
    if (!mods.includes('moon') && (level.zones || []).some(z => z.kind === 'moon' && me.x > z.x0 && me.x < z.x1 && me.y > z.y0 && me.y < z.y1)) this.want('moon');
    if (snap.cl && snap.cl.some(c => Math.hypot(c[0] - me.x, c[1] - me.y) < 260)) this.want('cloud');
    if ((level.bears || []).some(b => near(me, b, (b.range || 9 * T) * 1.6))) this.want('bear');
    if ((level.crates || []).some((c, i) => c.balloon && snap.c[i] && Math.hypot(snap.c[i][0] - me.x, snap.c[i][1] - me.y) < 320)) this.want('balloon');
    if (snap.wd && !mods.includes('wind')) this.want('wind');
    if (snap.rp && !mods.includes('rope')) this.want('rope');
    if (snap.la !== undefined) this.want('lava');
    if (snap.cs !== undefined) this.want('chase');
    if (snap.en) (level.enemies || []).forEach((e, i) => { const p = snap.en[i]; if (p && Math.hypot(p[0] - me.x, p[1] - me.y) < 330) this.want(e.kind); });
    if (snap.sh && snap.sh.some(p => Math.hypot(p[0] - me.x, p[1] - me.y) < 400)) this.want('cannon');
    if ((level.cannons || []).some(k => near(me, k, 380))) this.want('cannon');
    if ((level.rings || []).some(r => near(me, r, 300))) this.want('ring');
    // Pièges posés dans le décor, autour de moi
    if (level.tiles) {
      const tx = Math.floor(me.x / T), ty = Math.floor(me.y / T);
      for (let y = Math.max(0, ty - 4); y <= Math.min(level.h - 1, ty + 4); y++) {
        const row = level.tiles[y];
        for (let x = Math.max(0, tx - 6); x <= Math.min(level.w - 1, tx + 6); x++) {
          const ch = row[x];
          if (ch === 'K') this.want('bumper');
          else if (ch === 'Q') this.want('crumble');
          else if (ch === 'R' || ch === 'U') this.want('blink');
        }
      }
    }
  }
}
