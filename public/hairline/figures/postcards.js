/**
 * Postcards: four postcards hung by clothes-pegs from a thread that sags
 * between two posts on a long plinth. Each card shows its back: a stamp with a
 * postmark ring, the divider, and address lines. The pointer brushes them:
 * each card swings about its peg, away from the pointer, the nearest the most
 * (a falloff to a floor), on a spring loose enough to swing past and settle.
 * The card under the pointer takes the bright edge and its number goes to the
 * read-out. At rest the cards lean at varied angles and card 3 is bright. The
 * slider is the reach of the brush, in world units.
 *
 * The pattern: a field (Terrain) over a row. The pointer is solved onto the
 * cards' upright plane, which never moves, and read against each card's rest
 * position, so a card swinging out from under it cannot change the choice.
 */
const {
  Cam, clamp, facing, fillet, fit, open, poly, proj, prism, put, rad, rings, seg, solid,
  spring, stepS, mk, pointer, register, disposer,
} = HL;

const N = 4, W = 34, H = 24, GAP = 42, L = 182, ZT = 48, SAG = 10, TK = 1.4, AMAX = 30, TILT = 32;
const LEAN = [-7, 5, -11, 8], LIT = 2; // the rest leans, in degrees; card 3 is bright at rest
const CX = Array.from({ length: N }, (_, i) => 28 + i * GAP);
/** How far each card may swing, in degrees: the end cards stop short of their posts. */
const LIM = CX.map((_, i) => [i === 0 ? -16 : -TILT, i === N - 1 ? 16 : TILT]);
/** The thread's height along x: a sag between the posts' tops. */
const thread = (x) => ZT - SAG * 4 * (x / L) * (1 - x / L);
/** The share of a full swing at u reaches from the pointer: 1 → .31 at 42% → .09 at the edge and beyond. */
const falloff = (u) =>
  u <= 0 ? 1 : u <= 0.417 ? 1 - (u / 0.417) * 0.6875 : u <= 1 ? 0.3125 - ((u - 0.417) / 0.583) * 0.2185 : 0.094;
// A card in its own plane: s across, v up, the peg's pivot at (0, 0).
const box = (s0, v0, s1, v1, r) => fillet([[s0, v0], [s1, v0], [s1, v1], [s0, v1]], [r, r, r, r]);
const CARD = box(-W / 2, -2, W / 2, -2 - H, 1.6);
const STAMP = box(W / 2 - 10, -5, W / 2 - 3.5, -12.5, 0.9);
const RING = Array.from({ length: 18 }, (_, k) => [W / 2 - 11.5 + 3.6 * Math.cos((k / 18) * Math.PI * 2), -11 + 3.6 * Math.sin((k / 18) * Math.PI * 2)]);
const PEG = box(-2, 3.5, 2, -7.5, 1.2);
const LINES = [[[0, -5], [0, -2 - H + 3]], [[3.5, -16], [W / 2 - 3.5, -16]], [[3.5, -19.5], [W / 2 - 3.5, -19.5]], [[3.5, -23], [W / 2 - 6, -23]]];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let reach = value;

  const C = Cam(45, 0.5, 1.85);
  const low = Math.min(...CX.map((x) => thread(x))) - 2 - H - 4;
  fit(C, [[-10, -9, -5], [L + 10, 9, -5], [L + 10, -9, -5], [-10, 9, -5], [0, 0, ZT + 7], [L, 0, ZT + 7], [CX[0] - 24, 0, low], [CX[N - 1] + 24, 0, low]], 200, 166);
  const P = proj(C), front = facing(C);

  // The pointer, solved onto the upright plane y = 0 that the cards hang in: [x along the thread, height].
  const o = P(0, 0, 0), ex = P(1, 0, 0), ez = P(0, 0, 1);
  const ax = ex[0] - o[0], ay = ex[1] - o[1], bx = ez[0] - o[0], by = ez[1] - o[1], det = ax * by - ay * bx;
  const onPlane = ([x, y]) => { const qx = x - o[0], qy = y - o[1]; return [(qx * by - qy * bx) / det, (ax * qy - ay * qx) / det]; };

  const g = mk("g", {}, svg);
  const [br, bi] = rings(-10, -9, L + 10, 9, 7, 1.8);
  put(solid(g), prism(P, front, br, bi, -5, 0));
  /** A post at x: a rounded column and a wider cap where the thread is tied. */
  const post = (x) => {
    const [r, i] = rings(x - 3.5, -3.5, x + 3.5, 3.5, 1.6, 0.8), [cr, ci] = rings(x - 5, -5, x + 5, 5, 2.4, 1);
    put(solid(g), prism(P, front, r, i, 0, ZT + 3));
    put(solid(g), prism(P, front, cr, ci, ZT + 3, ZT + 6));
  };
  post(0);
  const tp = [];
  for (let k = 0; k <= 40; k++) { const x = 3.5 + ((L - 7) * k) / 40; tp.push(P(x, 0, thread(x))); }
  mk("path", { d: open(tp), class: "nf" }, g);

  const cards = CX.map((cx, i) => {
    const cg = mk("g", {}, g);
    const el = {};
    for (const [k, cls] of [["back", "lo"], ["face", "sil"], ["stamp", "nf"], ["ring", "nf lo"], ["lines", "nf lo"], ["peg", "sil"], ["spring", "nf lo"]]) el[k] = mk("path", { class: cls }, cg);
    return { i, cx, el, sp: spring(LEAN[i], { c: 10, eps: 0.02 }), drawn: NaN };
  });
  post(L);

  // c 10, not 18: a card on a peg swings past its mark once before it settles.
  function draw(cd) {
    const a = cd.sp.x;
    if (a === cd.drawn) return;
    cd.drawn = a;
    const c = Math.cos(rad(a)), s = Math.sin(rad(a)), z0 = thread(cd.cx);
    const w = (y) => ([u, v]) => P(cd.cx + u * c - v * s, y, z0 + u * s + v * c);
    const { el } = cd, f = w(0);
    el.back.setAttribute("d", poly(CARD.map(w(-TK))));
    el.face.setAttribute("d", poly(CARD.map(f)));
    el.stamp.setAttribute("d", poly(STAMP.map(f)));
    el.ring.setAttribute("d", poly(RING.map(f)));
    el.lines.setAttribute("d", LINES.map(([p, q]) => seg(f(p), f(q))).join(""));
    el.peg.setAttribute("d", poly(PEG.map(w(1.4))));
    el.spring.setAttribute("d", seg(w(1.4)([-2, -1.5]), w(1.4)([2, -1.5])));
  }

  const B = register(stage, (dt) => {
    let m = false;
    for (const cd of cards) { if (stepS(cd.sp, dt)) m = true; draw(cd); }
    return m;
  });
  bag.add(B.unregister);

  let over = null, lit = -1;
  function light(k) {
    if (k === lit) return;
    lit = k;
    cards.forEach((cd) => cd.el.face.classList.toggle("hi", cd.i === k));
  }

  /** Each card swings away from the pointer by the falloff of its distance, read from its rest place; the nearest one in the row is chosen. */
  function retarget() {
    let sel = -1, best = Infinity;
    for (const cd of cards) {
      if (!over) { cd.sp.t = LEAN[cd.i]; continue; }
      const d = cd.cx - over[0], mid = thread(cd.cx) - 2 - H / 2;
      const push = AMAX * Math.sign(d) * clamp(Math.abs(d) / 8, 0, 1) * falloff(Math.hypot(d, over[1] - mid) / reach);
      cd.sp.t = clamp(LEAN[cd.i] + push, ...LIM[cd.i]);
      if (Math.abs(d) < best && Math.abs(d) < GAP / 2 + 2 && Math.abs(over[1] - mid) < H / 2 + 10) { best = Math.abs(d); sel = cd.i; }
    }
    light(sel < 0 ? LIT : sel);
    read.textContent = sel < 0 ? "rest" : `card ${sel + 1}`;
    B.wake();
  }

  bag.add(pointer(stage, {
    move: (p) => { over = onPlane(p); retarget(); },
    leave: () => { over = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());
  cards.forEach(draw);
  light(LIT);
  read.textContent = "rest";

  return {
    set: (v) => { reach = v; if (over) retarget(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "postcards",
  means: "Postcards pegged along a sagging thread: brush past and each swings away from the pointer, the nearest the most.",
  rules: [1, 3, 5, 10],
  range: [30, 55, 90],
  tour: [[108, 108], [217, 169], [292, 199], null],
  mount,
});
