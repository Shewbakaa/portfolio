/**
 * Coins: six stacks of coins on a counting tray, one per budget, each in its
 * own round well and none the same height. A coin is a thin disc with a raised
 * rim, and no two sit quite square on each other. The stack under the pointer
 * counts itself out: its coins part and hang one above the other. Its
 * neighbours loosen less, staggered outwards on the 700ms curve. At rest the
 * tallest stack is a little open, its top coin bright. The slider is the gap
 * between counted coins.
 *
 * Hit test: each stack's resting silhouette first, front to back, then its
 * silhouette fully counted out. Both are fixed at mount, so coins rising out
 * from under the pointer never change the choice.
 */
const {
  Cam, circ, facing, fit, hull, open, poly, prism, proj, ringAt, rings, run,
  tdone, tset, tval, tween, disposer, mk, pointer, put, register, solid,
} = HL;

// [column, row, coins], back to front
const STACKS = [[0, 0, 7], [1, 0, 10], [0, 1, 3], [2, 0, 5], [1, 1, 4], [2, 1, 2]];
const PITCH = 31, R = 12.5, T = 3.3, RIM = 2.4, PAD = 18, STEP = 55, REST = 1, REST_OPEN = 0.3, NEAR = 0.28, GMAX = 4.6;
const X1 = 2 * PITCH + PAD, Y1 = PITCH + PAD;
/** How far coin j of stack i sits off its stack's axis: small, fixed, and never the same twice in a row. */
const slip = (i, j) => (j ? [Math.sin(i * 2.1 + j * 2.4) * 0.9, Math.cos(i * 1.3 + j * 1.9) * 0.9] : [0, 0]);
const at = (ring, x, y) => ring.map((q) => ({ ...q, u: q.u + x, v: q.v + y }));

/** Ray-cast point in polygon, screen points. */
function inside([x, y], pg) {
  let c = false;
  for (let i = 0, j = pg.length - 1; i < pg.length; j = i++) {
    const [xi, yi] = pg[i], [xj, yj] = pg[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let gap = value, act = -1;

  // Fitted to the tray with the tallest stack counted out as far as it goes.
  const C = Cam(45, 0.5, 2.05), top = 10 * T + 9 * GMAX;
  fit(C, [[-PAD, -PAD, -6], [X1, Y1, -6], [X1, -PAD, 0], [-PAD, Y1, 0], [PITCH - R, -R, top], [PITCH + R, R, top]], 200, 166);
  const P = proj(C), front = facing(C);
  const edge = circ(R, 40), rim = circ(R - RIM, 40), well = circ(R + 2.2, 40);

  const g = mk("g", {}, svg);
  const [pr, pi] = rings(-PAD, -PAD, X1, Y1, 11, 2.2);
  put(solid(g), prism(P, front, pr, pi, -6, 0));

  const stacks = STACKS.map(([cx, cy, n], i) => {
    const x = cx * PITCH, y = cy * PITCH, grp = mk("g", {}, g);
    mk("path", { d: poly(ringAt(P, at(well, x, y), 0)), class: "nf lo" }, grp);
    const coins = Array.from({ length: n }, (_, j) => {
      const [dx, dy] = slip(i, j), e = at(edge, x + dx, y + dy), r = at(rim, x + dx, y + dy);
      return { e, r, near: run(e, front), sil: mk("path", { class: "sil" }, grp), lip: mk("path", { class: "nf lo" }, grp), face: mk("path", { class: "nf lo" }, grp) };
    });
    const span = (o) => hull(ringAt(P, at(edge, x, y), 0).concat(ringAt(P, at(edge, x, y), n * T + (n - 1) * o)));
    return { cx, cy, n, coins, rest: span(0), full: span(GMAX), tw: tween(i === REST ? REST_OPEN * gap : 0), drawn: NaN };
  });

  function draw(st, o) {
    st.coins.forEach((c, j) => {
      const z = j * (T + o);
      c.sil.setAttribute("d", poly(hull(ringAt(P, c.e, z).concat(ringAt(P, c.e, z + T)))));
      c.lip.setAttribute("d", open(ringAt(P, c.near, z + T)));
      c.face.setAttribute("d", poly(ringAt(P, c.r, z + T)));
    });
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const st of stacks) {
      const o = tval(st.tw, now);
      if (o !== st.drawn) { st.drawn = o; draw(st, o); }
      if (!tdone(st.tw, now)) moving = true;
    }
    return moving;
  });
  bag.add(B.unregister);

  function hit(p) {
    for (const key of ["rest", "full"]) for (let i = stacks.length - 1; i >= 0; i--) if (inside(p, stacks[i][key])) return i;
    return -1;
  }

  /** Counts out stack a (-1 is the rest); the stagger spreads from the stack picked, or the one let go. */
  function setActive(a, force) {
    if (a === act && !force) return;
    const now = performance.now(), from = stacks[a >= 0 ? a : act >= 0 ? act : REST];
    act = a;
    stacks.forEach((st, i) => {
      const d = Math.hypot(st.cx - from.cx, st.cy - from.cy);
      const o = a < 0 ? (i === REST ? REST_OPEN : 0) : i === a ? 1 : d < 1.2 ? NEAR : 0;
      tset(st.tw, o * gap, now, d * STEP);
      const on = i === (a < 0 ? REST : a), last = st.coins[st.n - 1];
      last.sil.classList.toggle("hi", on);
      last.face.classList.toggle("hi", on);
    });
    read.textContent = a < 0 ? "rest" : stacks[a].n + " coins";
    B.wake();
  }
  setActive(-1, true);

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { gap = v; setActive(act, true); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "coins",
  means: "Six stacks of coins, one per budget: the stack under the pointer counts itself out, coin by coin, and its neighbours loosen.",
  rules: [1, 2, 5, 9],
  range: [2.2, 3.4, 4.6],
  tour: [[132, 184], [220, 130], [266, 196], null],
  mount,
});
