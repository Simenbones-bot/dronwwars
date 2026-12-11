/**
 * Kombinasjoner: bestemte sett med deler som gir en ekstra fordel. Ren logikk.
 */

export const SYN = [
  {
    id: 'heat',
    n: 'Varmesøker',
    d: 'Termisk sensor og kamikaze: treffer fiendtlige droner mye bedre.',
    h: 'Et varmt øye på en enveisreise.',
    t: (m) => m.sensor === 'th' && m.weapon === 'kami',
    f: (s) => {
      s.ha = 0.15;
    },
  },
  {
    id: 'ram',
    n: 'Rambukk',
    d: 'Fiber, tungt panser og kamikaze: 40 % mer skade mot bakkemål.',
    h: 'En kabel, et tykt skall og et stup.',
    t: (m) => m.link === 'fiber' && m.armor === 'heavy' && m.weapon === 'kami',
    f: (s) => {
      s.gm = 1.4;
    },
  },
  {
    id: 'owl',
    n: 'Nattugle',
    d: 'Termisk speider: ser 25 % lenger.',
    h: 'Et varmt øye som ser for andre.',
    t: (m) => m.sensor === 'th' && m.weapon === 'scout',
    f: (s) => {
      s.rng = Math.round(s.rng * 1.25);
    },
  },
  {
    id: 'hunter',
    n: 'Jeger',
    d: 'Radar og avskjærer: ett ekstra missil.',
    h: 'Lange øyne og flere piler.',
    t: (m) => m.sensor === 'radar' && m.weapon === 'intc',
    f: (s) => {
      s.ammo = 5;
    },
  },
  {
    id: 'ghost',
    n: 'Spøkelse',
    d: 'Autonom jammer: 25 % større jammeradius.',
    h: 'En støymaker som tenker selv.',
    t: (m) => m.link === 'auto' && m.weapon === 'jam',
    f: (s) => {
      s.jr = 1.25;
    },
  },
  {
    id: 'tank',
    n: 'Stridsvogn',
    d: 'Tungt skrog, tungt panser, standard motor og maskinkanon: 25 % mer struktur.',
    h: 'Tungt, rolig og pansret, med kanon.',
    t: (m) => m.frame === 'heavy' && m.armor === 'heavy' && m.motor === 'std' && m.weapon === 'mg',
    f: (s) => {
      s.hp = Math.round(s.hp * 1.25);
    },
  },
  {
    id: 'bolt',
    n: 'Lynet',
    d: 'Lett skrog og kraftig motor: 5 prosentpoeng bedre unnvikelse.',
    h: 'Lite og sterkt.',
    t: (m) => m.frame === 'lite' && m.motor === 'pow',
    f: (s) => {
      s.ev = Math.min(0.45, s.ev + 0.05);
    },
  },
  {
    id: 'sniper',
    n: 'Snikskytter',
    d: 'Radar, fiber og maskinkanon: 20 % lengre skuddhold.',
    h: 'Lange øyne i enden av en kabel, med kanon.',
    t: (m) => m.sensor === 'radar' && m.link === 'fiber' && m.weapon === 'mg',
    f: (s) => {
      s.mgr = 84;
    },
  },
  {
    id: 'carpet',
    n: 'Teppebomber',
    d: 'Tungt skrog og bomber: én ekstra bombe.',
    h: 'En tung buk full av last.',
    t: (m) => m.frame === 'heavy' && m.weapon === 'bomb',
    f: (s) => {
      s.ammo = 3;
    },
  },
];
export const synOf = (m) => SYN.filter((x) => x.t(m));
