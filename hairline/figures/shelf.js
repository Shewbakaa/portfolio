/**
 * Shelf: a plank holding eight books of different heights and thicknesses,
 * with a bookend at the near end and the last book leaning against it. Each
 * spine has two dim bands across it. The book under the pointer is pulled a
 * little toward the viewer and tips out about its front foot, as when pulled
 * by a finger at its top; its neighbours lean into the gap a little,
 * staggered outwards, on the 700ms curve. At rest one book is already half
 * pulled. The slider is how far it tips, in degrees.
 *
 * Each book is a rounded box in its own frame, leaned about one foot edge and
 * tipped about its front foot: the hull of its two end rings and one crease
 * where its top turns. The hit test reads the spines' resting screen x.
 */
const {
  Cam, fit, hull, open, poly, prism, proj, rad, rings, rrect, run, seg, facing,
  tdone, tset, tval, tween, disposer, mk, pointer, put, register, solid,
} = HL;

const D = 30, GAP = 0.8, END = 48, REST_A = 4, STEP = 45, LEAN0 = 16, MAXT = 34, SLIDE = 0.3, LN = 7;
const BOOKS = [[12, 58], [9, 51], [14, 62], [10, 47], [13, 56], [9, 52], [11, 60], [10, 46]];
const NEAR = [0, 5, 2.4, 1], V = [0.612, 0.612, 0.5]; // V: toward the viewer, at Cam(45, 0.5)

/** Each book's left foot, upright. The last leans on the bookend: its raised left foot clears its neighbour, its top-right edge touches the bookend at XE. */
const LAY = [];
{
  let x = 0;
  BOOKS.forEach(([t, h], i) => {
    LAY.push(i === LN ? x - t + t * Math.cos(rad(LEAN0)) : x);
    x += t + GAP;
  });
}
const [TL, HL0] = BOOKS[LN], XE = LAY[LN] + TL + HL0 * Math.sin(rad(LEAN0)), XB0 = -10, XB1 = XE + 11;

/** Book i's frame, leaning c degrees (positive tips its top toward +x, about that foot edge), then pulled toward the viewer and tipped a degrees about its front foot. */
function frame(i, c, a) {
  const t = BOOKS[i][0], up = c > 0 ? t : 0, x0 = LAY[i];
  const sc = Math.sin(rad(c)), cc = Math.cos(rad(c)), sa = Math.sin(rad(a)), ca = Math.cos(rad(a));
  return {
    w: (u, v, z) => {
      const du = u - up, Z = -du * sc + z * cc, dy = v - D;
      return [x0 + up + du * cc + z * sc, D + a * SLIDE + dy * ca + Z * sa, -dy * sa + Z * ca];
    },
    faces: (q) => q.nu * cc * V[0] + (q.nv * ca - q.nu * sc * sa) * V[1] + (-q.nv * sa - q.nu * sc * ca) * V[2] > 0,
  };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let tip = value, act = -1;

  // Fitted to the plank, the bookend, and the tallest books at full tip, so nothing leaves the frame.
  const C = Cam(45, 0.5, 1.8);
  const far = D + MAXT * SLIDE + 62 * Math.sin(rad(MAXT));
  fit(C, [[XB0, -4, -6], [XB1, D + 12, -6], [XB1, -4, -6], [XB0, D + 12, -6], [XE + 3, 3, END], [LAY[2], 0, 62],
    [LAY[2], far, 62 * Math.cos(rad(MAXT))], [XE, far, 50]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const block = (x0, y0, x1, y1, r, b, z0, z1) => {
    const [ring, inner] = rings(x0, y0, x1, y1, r, b);
    put(solid(g), prism(P, front, ring, inner, z0, z1));
  };
  block(XB0, -4, XB1, D + 12, 3, 1.5, -6, 0);   // the plank

  const tipOf = (i, a) => (a < 0 ? (i === REST_A ? tip * 0.5 : 0) : i === a ? tip : 0);
  const leanOf = (i, a) => (i === LN ? (a === LN ? 0 : LEAN0) : a < 0 || i === a ? 0 : Math.sign(a - i) * (NEAR[Math.abs(i - a)] || 0));

  const books = BOOKS.map(([t, h], i) => {
    const el = solid(g);
    return {
      i, t, h, el, bands: mk("path", { class: "nf lo" }, el.g), dc: NaN, da: NaN,
      ring: rrect(0, 0, t, D, 1.6, 4), inner: rrect(0.9, 0.9, t - 0.9, D - 0.9, 0.7, 4),
      c: tween(leanOf(i, -1)), a: tween(tipOf(i, -1)),
    };
  });
  // The bookend, nearest of all: an upright with a well-rounded top, so it is not taken for a book. Its outline
  // is in (y, z), clipped flat at its foot, and it is a slab across x: the hull of both faces, one crease on the outer.
  const flat = (ring) => ring.map((q) => ({ ...q, v: Math.max(0, q.v) }));
  const be = flat(rrect(3, -12, D - 3, END, 11, 6)), beI = flat(rrect(3.8, -12, D - 3.8, END - 0.8, 10.2, 6));
  const bp = (ring, x) => ring.map((q) => P(x, q.u, q.v));
  put(solid(g), {
    sil: poly(hull(bp(be, XE).concat(bp(be, XE + 3)))),
    crease: open(bp(run(beI, (q) => q.nu * V[1] + q.nv * V[2] > 0), XE + 3)),
  });

  function draw(b, c, a) {
    if (c === b.dc && a === b.da) return;
    b.dc = c; b.da = a;
    const f = frame(b.i, c, a), at = (ring, z) => ring.map((q) => P(...f.w(q.u, q.v, z)));
    put(b.el, { sil: poly(hull(at(b.ring, 0).concat(at(b.ring, b.h)))), crease: open(at(run(b.inner, f.faces), b.h)) });
    const p = (u, z) => P(...f.w(u, D, z));
    b.bands.setAttribute("d", [7, b.h - 8].map((z) => seg(p(1.4, z), p(b.t - 1.4, z))).join(""));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const b of books) { draw(b, tval(b.c, now), tval(b.a, now)); if (!tdone(b.c, now) || !tdone(b.a, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  /** Tips book a out (-1 is the rest); the stagger spreads out from the book chosen, or the one let go. */
  function setActive(a, force) {
    if (a === act && !force) return;
    const now = performance.now(), from = a >= 0 ? a : act >= 0 ? act : REST_A;
    act = a;
    books.forEach((b, i) => {
      const delay = Math.abs(i - from) * STEP;
      tset(b.c, leanOf(i, a), now, delay); tset(b.a, tipOf(i, a), now, delay);
      b.el.sil.classList.toggle("hi", i === (a < 0 ? REST_A : a));
    });
    read.textContent = a < 0 ? "rest" : `book ${a + 1}`;
    B.wake();
  }
  setActive(-1, true);

  // The hit test: the book whose resting spine centre is nearest the pointer's screen x. Nothing it reads ever moves.
  const xs = books.map((b) => P(...frame(b.i, leanOf(b.i, -1), 0).w(b.t / 2, D, b.h / 2))[0]);
  const hit = ([x]) => {
    let best = -1, d = 18;
    xs.forEach((cx, i) => { if (Math.abs(x - cx) < d) { d = Math.abs(x - cx); best = i; } });
    return best;
  };

  bag.add(pointer(stage, { move: (pt) => setActive(hit(pt)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { tip = v; setActive(act, true); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "shelf",
  means: "A shelf of books: the one under the pointer tips out toward you, and its neighbours lean into the gap.",
  rules: [1, 2, 5, 9],
  range: [14, 24, 34],
  tour: [[217, 159], [140, 129], [172, 144], null],
  mount,
});
