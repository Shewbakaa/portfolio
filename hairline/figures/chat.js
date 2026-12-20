/**
 * Chat: a rounded slab holding a conversation, five bubbles raised as tiles
 * that alternate sides, each with its tail at a lower corner and dim lines of
 * text on top. The pointer picks a bubble by its resting place: it lifts, and
 * its neighbours lift less, staggered by distance. At rest the last bubble,
 * the bot still typing, floats a little with its three dots bright. The
 * slider is the lift.
 *
 * A bubble's outline is not convex (its tail), so it is drawn as a plate: the
 * lower run of its outline at its foot and the upper run at its top make the
 * silhouette, and the lower run of an inset outline at its top is the crease.
 */
const {
  Cam, facing, fillet, fit, flatDot, mk, open, place, poly, prism, proj, put, rings, seg, solid,
  tdone, tset, tval, tween, unproj, disposer, pointer, register,
} = HL;

const L = 128, D = 80, M = 12.5, PB = 7, TH = 3.4, T = 7.5, R = 6.5, BI = 1.2, REST = 5, STEP = 45;
const FALL = [1, 0.4, 0.16, 0.06, 0.03];
// a bubble: where it starts and ends along the conversation, its width, its side (0 the bot's, 1 the user's)
const MSGS = [[7, 25, 36, 0], [31, 49, 30, 1], [55, 75, 42, 0], [81, 99, 27, 1], [105, 121, 26, 0]];
const TYPING = MSGS.length - 1;

/** Moves a closed polygon in by b: each vertex goes to where its two edges, moved in, meet. */
function inset(pts, b) {
  const n = pts.length;
  let A = 0;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }
  const s = Math.sign(A);
  const nrm = (a, p) => { const dx = p[0] - a[0], dy = p[1] - a[1], l = Math.hypot(dx, dy); return [-s * dy / l, s * dx / l]; };
  return pts.map((p, i) => {
    const n1 = nrm(pts[(i + n - 1) % n], p), n2 = nrm(p, pts[(i + 1) % n]), d = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    return [p[0] + (n1[0] + n2[0]) * b / d, p[1] + (n1[1] + n2[1]) * b / d];
  });
}

/** A bubble's outline, its tail at the lower corner on its own side, and the outline of its crease. */
function bubble([a, b, w, side]) {
  const c = side ? D - M - w : M, d = side ? D - M : M + w, k = T;
  const pts = side
    ? [[a, c], [a, d], [b - k, d], [b, d + T], [b, c]]
    : [[a, c], [a, d], [b, d], [b, c - T], [b - k, c]];
  const rad = side ? [R, R, 2.6, 1.2, R] : [R, R, R, 1.2, 2.6];
  return { c, out: fillet(pts, rad, 4), inn: fillet(inset(pts, BI), rad.map((r) => Math.max(0.6, r - BI)), 4) };
}

/** Indices of a ring's lower run, left to right on screen, and of its upper run, right to left. */
function chains(scr) {
  let lo = 0, hi = 0;
  scr.forEach((p, i) => { if (p[0] < scr[lo][0]) lo = i; if (p[0] > scr[hi][0]) hi = i; });
  const walk = (f, t) => { const o = []; for (let i = f; ; i = (i + 1) % scr.length) { o.push(i); if (i === t) return o; } };
  const A = walk(lo, hi), B = walk(hi, lo), ay = (r) => r.reduce((s, i) => s + scr[i][1], 0) / r.length;
  return ay(A) > ay(B) ? [A, B] : [B.reverse(), A.reverse()];
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value;

  // fitted with the first bubble lifted as high as the slider goes, so no pose leaves the frame
  const C = Cam(45, 0.5, 2.0);
  fit(C, [[0, 0, -PB], [L, D, -PB], [L, 0, -PB], [0, D, -PB], [8, 4, 20 + TH], [L, 0, REST + TH]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [sr, si] = rings(0, 0, L, D, 11, 2.2);
  put(solid(g), prism(P, front, sr, si, -PB, 0));

  // bubbles never overlap along the conversation, so index order is back to front
  const bs = MSGS.map((m, i) => {
    const { c, out, inn } = bubble(m);
    const [lower, upper] = chains(out.map((p) => P(p[0], p[1], 0)));
    const [inLow] = chains(inn.map((p) => P(p[0], p[1], 0)));
    const grp = mk("g", {}, g);
    const drop = mk("path", { class: "dash nf" }, grp), el = solid(grp), txt = mk("path", { class: "nf lo" }, grp);
    const dots = i === TYPING ? [0, 1, 2].map(() => flatDot(grp, C, 1.5, "dot")) : [];
    return { m, c, out, inn, lower, upper, inLow, drop, el, txt, dots, tw: tween(i === TYPING ? REST : 0), drawn: NaN };
  });

  function draw(b, z) {
    if (z === b.drawn) return;
    b.drawn = z;
    const z1 = z + TH, at = (ring, idx, h) => idx.map((j) => P(ring[j][0], ring[j][1], h));
    put(b.el, { sil: poly(at(b.out, b.lower, z).concat(at(b.out, b.upper, z1))), crease: open(at(b.inn, b.inLow, z1)) });
    const [a, x1, w] = b.m, len = x1 - a, y0 = b.c + 5;
    if (b.dots.length) b.dots.forEach((el, k) => place(el, P(a + len / 2, b.c + w / 2 + (k - 1) * 5.5, z1)));
    else {
      const rows = len >= 18 ? [[0.36, w - 10], [0.68, (w - 10) * 0.55]] : [[0.52, (w - 10) * 0.8]];
      b.txt.setAttribute("d", rows.map(([f, l]) => seg(P(a + f * len, y0, z1), P(a + f * len, y0 + l, z1))).join(""));
    }
    // dashed drops from the bubble's two screen extremes, once it leaves the slab
    const ends = [b.out[b.lower[0]], b.out[b.lower[b.lower.length - 1]]];
    b.drop.setAttribute("d", z > 0.4 ? ends.map((p) => seg(P(p[0], p[1], 0), P(p[0], p[1], z))).join("") : "");
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const b of bs) { draw(b, tval(b.tw, now)); if (!tdone(b.tw, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  /** The bubble whose resting top, the pointer laid on it, puts the pointer nearest its middle; -1 off the slab. */
  function hit(p) {
    const g0 = unproj(C, p[0], p[1], 0);
    if (g0[0] < -6 || g0[0] > L + 6 || g0[1] < -6 || g0[1] > D + 6) return -1;
    let best = -1, bd = Infinity;
    MSGS.forEach((m, i) => {
      const w = unproj(C, p[0], p[1], (i === TYPING ? REST : 0) + TH), dd = Math.abs(w[0] - (m[0] + m[1]) / 2);
      if (dd < bd) { bd = dd; best = i; }
    });
    return best;
  }

  let act = -1;
  /** Lifts bubble a (-1 lays them back), its neighbours less, staggered out from it or from the one let go. */
  function setActive(a, force) {
    if (a === act && !force) return;
    const now = performance.now(), from = a >= 0 ? a : act;
    act = a;
    bs.forEach((b, i) => {
      const t = a < 0 ? (i === TYPING ? REST : 0) : lift * FALL[Math.abs(i - a)];
      tset(b.tw, t, now, from < 0 ? 0 : Math.abs(i - from) * STEP);
      b.el.sil.classList.toggle("hi", i === a);
      b.dots.forEach((el) => el.classList.toggle("m", a >= 0 && a !== TYPING));
    });
    read.textContent = a < 0 ? "rest" : "msg " + (a + 1);
    B.wake();
  }

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { lift = v; if (act >= 0) setActive(act, true); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "chat",
  means: "A conversation laid flat: the bubble under the pointer lifts, its neighbours less, while the bot is still typing.",
  rules: [1, 2, 5, 10],
  range: [8, 14, 20],
  tour: [[148, 162], [217, 198], [146, 129], null],
  mount,
});
