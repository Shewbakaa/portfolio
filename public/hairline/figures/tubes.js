/**
 * Tubes: a test-tube rack, a plinth with two end posts and a raised rail with
 * a hole for each of six tubes. Each tube has a rounded bottom, a lip at its
 * mouth and its own liquid level. The tube under the pointer lifts out of its
 * hole on the 700ms curve; its neighbours rise a little less, staggered by
 * distance. At rest one tube stands half raised. The slider is the lift.
 *
 * Each tube is drawn in two parts: below the rail's top, painted before the
 * rail so the rail covers it, and above it, painted after, so it rises out of
 * the hole honestly. The hit test reads the tubes' resting screen x.
 */
const {
  Cam, circ, facing, fit, hull, poly, prism, proj, ringAt, rings,
  tdone, tset, tval, tween, disposer, mk, pointer, put, register, solid,
} = HL;

const N = 6, G = 20, RT = 5.2, RL = 6.3, L = 62, LH = 2.4, HOLE = RT + 1.6;
const RB = 27, RTOP = 32, X0 = -15, X1 = (N - 1) * G + 15, YR = 11;
const LEVEL = [0.72, 0.4, 0.84, 0.56, 0.3, 0.66], FALL = [1, 0.34, 0.1], REST_A = 2, STEP = 45, MAXL = 40;

/** A circle of radius R round the tube at x = cx, as a ring. */
const ringC = (cx, R, n = 20) => circ(R, n).map((q) => ({ ...q, u: q.u + cx }));
/** The tube's radius at height z when its bottom is at zb: a half-round bottom, then straight. */
const radAt = (z, zb) => { const d = z - zb; return d >= RT ? RT : Math.sqrt(Math.max(0, RT * RT - (RT - d) ** 2)); };

/** The tube's body between z0 and z1, its bottom at zb: the hull of its rings, the round bottom included. */
function body(P, cx, zb, z0, z1) {
  const zs = [z0, z1];
  for (let k = 1; k < 6; k++) {
    const z = zb + RT * (1 - Math.cos((k / 6) * (Math.PI / 2)));
    if (z > z0 && z < z1) zs.push(z);
  }
  const pts = [];
  for (const z of zs) {
    const r = radAt(z, zb);
    if (r < 0.3) pts.push(P(cx, 0, z)); else pts.push(...ringAt(P, ringC(cx, r), z));
  }
  return poly(hull(pts));
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value, act = -1;

  // Fitted with a tube at full lift at either end, so nothing leaves the frame.
  const C = Cam(45, 0.5, 1.86);
  fit(C, [[X0 - 3, -15, -5], [X1 + 3, 15, -5], [X1 + 3, -15, -5], [X0 - 3, 15, -5],
    [-RL, -RL, L + MAXL], [(N - 1) * G + RL, -RL, L + MAXL]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const block = (x0, y0, x1, y1, r, b, z0, z1) => {
    const [ring, inner] = rings(x0, y0, x1, y1, r, b);
    put(solid(g), prism(P, front, ring, inner, z0, z1));
  };

  const target = (i, a) => {
    if (a < 0) return i === REST_A ? lift * 0.5 : 0;
    const d = Math.abs(i - a);
    return d < FALL.length ? lift * FALL[d] : 0;
  };

  // Back to front: plinth, far post, the tubes below the rail, near post, rail, holes, the tubes above it.
  block(X0 - 3, -15, X1 + 3, 15, 6, 1.8, -5, 0);
  block(X0, -8, X0 + 7, 8, 2.5, 1, 0, RB);
  const tubes = [];
  for (let i = 0; i < N; i++) {
    const lg = mk("g", {}, g);
    tubes.push({
      cx: i * G, f: LEVEL[i], z: tween(target(i, -1)), drawn: NaN,
      lo: mk("path", { class: "sil" }, lg), lvLo: mk("path", { class: "nf lo" }, lg),
    });
  }
  block(X1 - 7, -8, X1, 8, 2.5, 1, 0, RB);
  block(X0, -YR, X1, YR, 4, 1.5, RB, RTOP);
  for (const t of tubes) mk("path", { d: poly(ringAt(P, ringC(t.cx, HOLE), RTOP)), class: "nf lo" }, g);
  for (const t of tubes) {
    const ug = mk("g", {}, g);
    t.up = mk("path", { class: "sil" }, ug);
    t.lvUp = mk("path", { class: "nf lo" }, ug);
    t.lip = solid(ug);
    t.mouth = mk("path", { class: "nf" }, ug);
  }

  function draw(t, z) {
    if (z === t.drawn) return;
    t.drawn = z;
    const zl = z + L - LH, zt = z + L, lv = z + t.f * (L - LH);
    t.lo.setAttribute("d", z < RTOP ? body(P, t.cx, z, z, RTOP) : "");
    t.up.setAttribute("d", body(P, t.cx, z, Math.max(z, RTOP), zl));
    const ld = poly(ringAt(P, ringC(t.cx, radAt(lv, z) - 0.8), lv));
    t.lvLo.setAttribute("d", lv < RTOP ? ld : "");
    t.lvUp.setAttribute("d", lv >= RTOP ? ld : "");
    put(t.lip, prism(P, front, ringC(t.cx, RL), ringC(t.cx, RL - 0.7), zl, zt));
    t.mouth.setAttribute("d", poly(ringAt(P, ringC(t.cx, RT - 0.9), zt)));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const t of tubes) { draw(t, tval(t.z, now)); if (!tdone(t.z, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  /** Lifts tube a (-1 sets the rest); the stagger spreads out from the tube chosen, or the one let go. */
  function setActive(a, force) {
    if (a === act && !force) return;
    const now = performance.now(), from = a >= 0 ? a : act >= 0 ? act : REST_A;
    act = a;
    tubes.forEach((t, i) => {
      tset(t.z, target(i, a), now, Math.abs(i - from) * STEP);
      const on = i === (a < 0 ? REST_A : a);
      for (const el of [t.lo, t.up, t.lip.sil]) el.classList.toggle("hi", on);
    });
    read.textContent = a < 0 ? "rest" : `tube ${a + 1}`;
    B.wake();
  }
  setActive(-1, true);

  // The hit test: the tube whose resting centre is nearest the pointer's screen x. Nothing it reads ever moves.
  const xs = tubes.map((t) => P(t.cx, 0, 0)[0]), sp = xs[1] - xs[0];
  const hit = ([x]) => {
    let best = -1, d = sp * 0.8;
    xs.forEach((c, i) => { if (Math.abs(x - c) < d) { d = Math.abs(x - c); best = i; } });
    return best;
  };

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { lift = v; setActive(act, true); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "tubes",
  means: "A rack of test tubes: the one under the pointer lifts out of its hole, and its neighbours rise a little after it.",
  rules: [1, 2, 6, 8],
  range: [16, 28, 40],
  tour: [[239, 157], [161, 118], [213, 144], null],
  mount,
});
