/**
 * Vær på slagmarken og hvordan det påvirker sensorer, fart, flytid og presisjon.
 */

export const WX = {
  klar: {
    n: 'Klart vær',
    d: 'Ingen påvirkning på sensorer eller fart.',
  },
  natt: {
    n: 'Natt',
    d: 'Kamera ser mye kortere og treffer dårligere. Termisk ser litt lenger.',
    sens: {
      cam: [0.55, -0.12],
      th: [1.1, 0.03],
      radar: [1, 0],
    },
  },
  take: {
    n: 'Tåke',
    d: 'Kamera og termisk ser kortere. Radar er upåvirket.',
    sens: {
      cam: [0.6, -0.06],
      th: [0.75, -0.03],
      radar: [1, 0],
    },
  },
  storm: {
    n: 'Storm',
    d: 'Lette droner blir tregere, alle bruker mer batteri og treffer litt dårligere.',
    spd: {
      lite: 0.72,
      mid: 0.88,
      heavy: 1,
    },
    end: 0.85,
    acc: -0.05,
  },
};
