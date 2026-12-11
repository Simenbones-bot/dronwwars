/**
 * Tegning av baser og bakkeforsvar sett ovenfra. Brukes både på slagmarken
 * (lerret) og som SVG i fabrikken og rapporten, med malerne fra drone.js.
 *
 * Basen er en befestet dronebase: jordvoll med sperrekurver, port mot fienden
 * der veien går inn, kommandobunker med radar på taket, to buehangarer,
 * startplasser for droner, drivstofftanker og et par kjøretøy.
 * dir er 1 for basen til venstre (porten vender mot høyre) og -1 for den andre.
 */

/** Rektangel med sentrum (x, y). */
function box(P, x, y, w, h, r, o) {
  P.rect(x - w / 2, y - h / 2, w, h, r, o);
}
/** Rad med sperrekurver (jordfylte kurver) fra (x1, y1) til (x2, y2). */
function barrier(P, x1, y1, x2, y2, s) {
  const L = Math.hypot(x2 - x1, y2 - y1),
    n = Math.max(1, Math.round(L / s)),
    dx = (x2 - x1) / n,
    dy = (y2 - y1) / n;
  P.line(x1, y1, x2, y2, { s: 'hw2', w: s * 0.95, cap: 'butt' });
  if (P.lod > 1)
    for (let i = 0; i < n; i++) {
      const cx = x1 + dx * (i + 0.5),
        cy = y1 + dy * (i + 0.5);
      box(P, cx, cy, s * 0.74, s * 0.74, 0.3, { f: 'roof', a: 0.9 });
    }
}
/** Buehangar: halvsylindrisk tak med ribber, port i den ene enden. */
function hangar(P, x, y, w, h, dir) {
  box(P, x + 1, y + 1.4, w, h, 1.5, { f: 'shadow' });
  box(P, x, y, w, h, 1.5, { f: 'roof', s: 'hw', w: 0.6 });
  /* lys og skygge på buen */
  box(P, x, y - h * 0.25, w - 1, h * 0.38, 1, { f: '#fff', a: 0.22 });
  box(P, x, y + h * 0.3, w - 1, h * 0.3, 1, { f: 'hw', a: 0.16 });
  if (P.lod > 1)
    for (let i = 1; i < 6; i++) {
      const rx = x - w / 2 + (w * i) / 6;
      P.line(rx, y - h / 2 + 0.6, rx, y + h / 2 - 0.6, { s: 'hw', w: 0.35, a: 0.5 });
    }
  box(P, x + (dir * w) / 2, y, 1.6, h * 0.7, 0.3, { f: 'hw' });
}
/** Startplass for droner: betongsirkel med markering. */
function pad(P, x, y, r) {
  P.circ(x, y, r, { f: 'conc', s: 'hw2', w: 0.7 });
  P.circ(x, y, r * 0.72, { s: 'star', w: 0.8, a: 0.85 });
  P.line(x - r * 0.35, y - r * 0.4, x - r * 0.35, y + r * 0.4, { s: 'hw', w: 1.1 });
  P.line(x + r * 0.35, y - r * 0.4, x + r * 0.35, y + r * 0.4, { s: 'hw', w: 1.1 });
  P.line(x - r * 0.35, y, x + r * 0.35, y, { s: 'hw', w: 1.1 });
}
/** Liten lastebil sett ovenfra, med førerhus mot retningen a. */
function truck(P, x, y, horiz, d) {
  const w = horiz ? 11 : 5,
    h = horiz ? 5 : 11;
  box(P, x + 0.8, y + 1, w, h, 0.8, { f: 'shadow' });
  box(P, x, y, w, h, 0.8, { f: 'hw2', s: 'hw', w: 0.4 });
  if (horiz) box(P, x + (d * w) / 2 - d * 1.8, y, 3, h - 0.6, 0.5, { f: 'hw' });
  else box(P, x, y + (d * h) / 2 - d * 1.8, w - 0.6, 3, 0.5, { f: 'hw' });
}

/** Tegner basen. t er tid (radaren roterer). */
export function paintBase(P, dir, t) {
  const W2 = 38,
    H2 = 46,
    gate = 9;
  /* Grunn: grus og betong innenfor vollen */
  box(P, 0, 0, W2 * 2, H2 * 2, 4, { f: 'conc', a: 0.75 });
  box(P, dir * 12, 0, 42, 14, 1, { f: 'road', a: 0.9 });
  /* Voll med port mot fienden */
  const s = 4.2;
  barrier(P, -W2, -H2, W2, -H2, s);
  barrier(P, -W2, H2, W2, H2, s);
  barrier(P, -dir * W2, -H2, -dir * W2, H2, s);
  barrier(P, dir * W2, -H2, dir * W2, -gate, s);
  barrier(P, dir * W2, gate, dir * W2, H2, s);
  /* Startplasser ved porten, der dronene letter */
  pad(P, dir * 24, -24, 8.5);
  pad(P, dir * 24, 24, 8.5);
  /* Hangarer bak */
  hangar(P, -dir * 16, -32, 26, 12, dir);
  hangar(P, -dir * 16, 32, 26, 12, dir);
  /* Drivstofftanker */
  [-1, 1].forEach((k) => {
    P.circ(-dir * 31, k * 13, 3.6, { f: 'metal', s: 'hw', w: 0.6 });
    P.circ(-dir * 31, k * 13, 1.4, { f: 'hw2' });
  });
  /* Kommandobunker med sandsekker, lagfarget tak og radar */
  box(P, -dir * 12 + 1.6, 2, 24, 30, 2, { f: 'shadow' });
  box(P, -dir * 12, 0, 27, 33, 3, { f: 'hw2', a: 0.7 });
  box(P, -dir * 12, 0, 22, 28, 1.5, { f: 'col', s: 'hw', w: 0.8 });
  box(P, -dir * 12 - 5.5, 0, 11, 28, 1.5, { f: '#fff', a: 0.16 });
  P.line(-dir * 12, -13, -dir * 12, 13, { s: 'hw', w: 0.5, a: 0.6 });
  if (P.lod > 1) {
    box(P, -dir * 7, 8, 4, 4, 0.5, { f: 'hw', a: 0.7 });
    box(P, -dir * 17, 8, 4, 4, 0.5, { f: 'hw', a: 0.7 });
  }
  P.circ(-dir * 12, -5, 5.2, { f: 'metal', s: 'hw', w: 0.6 });
  const a = t * 1.6,
    ca = Math.cos(a),
    sa = Math.sin(a);
  P.line(-dir * 12 - ca * 6.5, -5 - sa * 6.5, -dir * 12 + ca * 6.5, -5 + sa * 6.5, {
    s: 'hw',
    w: 1.8,
    cap: 'butt',
  });
  P.circ(-dir * 12, -5, 1.5, { f: 'hw' });
  /* Kjøretøy */
  truck(P, dir * 6, -12, false, 1);
  truck(P, dir * 12, 13, true, dir);
  /* Sambandsmast med barduner */
  const mx = dir * 30,
    my = -38;
  [
    [-5, 4],
    [5, 4],
    [0, -5],
  ].forEach(([x, y]) => P.line(mx, my, mx + x, my + y, { s: 'hw', w: 0.3, a: 0.7 }));
  P.circ(mx, my, 1.6, { f: 'hw' });
}

/** Tegner bakkeforsvar av typen k, med kanonen dreid vinkelen aim (radianer). */
export function paintDef(P, k, aim, t) {
  const ca = Math.cos(aim),
    sa = Math.sin(aim),
    R = (x, y) => [x * ca - y * sa, x * sa + y * ca];
  /* Stilling: sandsekkvoll rundt */
  P.circ(0, 0, 12, { f: 'conc', a: 0.8 });
  const n = 14;
  for (let i = 0; i < n; i++) {
    const b = (i / n) * 6.2832;
    if (k !== 'ew' && Math.abs(Math.atan2(Math.sin(b - aim), Math.cos(b - aim))) < 0.35) continue;
    P.circ(Math.cos(b) * 11.2, Math.sin(b) * 11.2, 2.3, { f: 'roof', s: 'hw2', w: 0.4 });
  }
  if (k === 'point') {
    /* Tvillingkanon med radar: dreibart tårn */
    P.circ(0.8, 1.1, 6.6, { f: 'shadow' });
    P.circ(0, 0, 6.4, { f: 'hw2', s: 'hw', w: 0.6 });
    const bar = (off) => {
      const [x1, y1] = R(2.5, off),
        [x2, y2] = R(15, off);
      P.line(x1, y1, x2, y2, { s: 'hw', w: 1.5, cap: 'butt' });
      const [x3, y3] = R(15.5, off);
      P.circ(x3, y3, 1, { f: 'hw' });
    };
    bar(-1.6);
    bar(1.6);
    const [hx, hy] = R(-0.5, 0);
    P.circ(hx, hy, 4.2, { f: 'col', s: 'hw', w: 0.6 });
    const [rx1, ry1] = R(-3.5, -3.2),
      [rx2, ry2] = R(-3.5, 3.2);
    P.line(rx1, ry1, rx2, ry2, { s: 'hw', w: 1.4 });
  } else if (k === 'area') {
    /* Rakettkjøretøy: belter, skrog og en dreibar kasse med fire rør */
    const hull = [
      [-8, -6],
      [8, -6],
      [8, 6],
      [-8, 6],
    ].map(([x, y]) => R(x, y));
    const tr = (s) =>
      [
        [-8.5, s * 5],
        [8.5, s * 5],
        [8.5, s * 7.6],
        [-8.5, s * 7.6],
      ].map(([x, y]) => R(x, y));
    P.poly(
      hull.map(([x, y]) => [x + 0.9, y + 1.2]),
      { f: 'shadow' },
    );
    P.poly(tr(1), { f: 'hw' });
    P.poly(tr(-1), { f: 'hw' });
    P.poly(hull, { f: 'hw2', s: 'hw', w: 0.6 });
    const lb = [
      [-5, -4.6],
      [6, -4.6],
      [6, 4.6],
      [-5, 4.6],
    ].map(([x, y]) => R(x, y));
    P.poly(lb, { f: 'col', s: 'hw', w: 0.6 });
    [
      [3.6, -2.2],
      [3.6, 2.2],
      [-0.6, -2.2],
      [-0.6, 2.2],
    ].forEach(([x, y]) => {
      const [px, py] = R(x + 2.4, y);
      P.circ(px, py, 1.55, { f: 'hw', s: 'metal', w: 0.35 });
      if (P.lod > 1) P.circ(px, py, 0.6, { f: 'warm' });
    });
  } else {
    /* EK-mast: gittermast med panelantenner, barduner og en kontainer */
    [0, 2.094, 4.189].forEach((b) =>
      P.line(0, 0, Math.cos(b + 0.5) * 10.5, Math.sin(b + 0.5) * 10.5, {
        s: 'hw',
        w: 0.35,
        a: 0.7,
      }),
    );
    box(P, 5.4, 6.2, 9, 4.6, 0.5, { f: 'col', s: 'hw', w: 0.5 });
    P.poly(
      [
        [-2.6, 1.5],
        [2.6, 1.5],
        [0, -3],
      ],
      { f: 'hw2', s: 'hw', w: 0.5 },
    );
    [0, 2.094, 4.189].forEach((b) => {
      const a = b + t * 0.4,
        x = Math.cos(a) * 4.6,
        y = Math.sin(a) * 4.6,
        px = -Math.sin(a) * 2,
        py = Math.cos(a) * 2;
      P.poly(
        [
          [x - px, y - py],
          [x + px, y + py],
          [x + px + Math.cos(a) * 1.3, y + py + Math.sin(a) * 1.3],
          [x - px + Math.cos(a) * 1.3, y - py + Math.sin(a) * 1.3],
        ],
        { f: 'metal', s: 'hw', w: 0.4 },
      );
    });
    P.circ(0, -0.2, 1.3, { f: 'warm' });
  }
}
