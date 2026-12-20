/**
 * Maze: a small square maze in a rimmed plinth, islands of low rounded walls
 * with pellets down every corridor and a power pellet in each corner. A ghost
 * floats over it. The pointer is put back on the ground, and the ghost glides
 * after it on two springs, clamped to the maze; pellets within reach of it go
 * dark, then refill one by one once it has passed. At rest the ghost waits in
 * the left corner and the far power pellet is bright. The slider is the
 * eating radius, in world units.
 *
 * The pattern: paint and decay. A spring pair follows the ground point (which
 * never moves), and each pellet keeps the time it was last eaten.
 */
const {
  Cam, circ, clamp, disposer, facing, fit, flatDot, hull, mk, open, place, pointer,
  poly, prism, proj, put, rad, register, ringAt, rings, rrect, run, solid, spring, stepS, unproj,
} = HL;

const CELL = 24, EXT = 4 * CELL, HW = 6.5, WALL = 4, PB = 6, RT = 3, M = 7;
const GR = 12, GZ0 = 8, GZC = 12, GZ1 = 25, HOLD = 1600, STAG = 30;
/** Wall islands between the corridors, in slots [i0, j0, i1, j1]: a 4 × 4 of slots, some merged. */
const ISL = [[0, 0, 1, 0], [2, 0, 2, 1], [3, 0, 3, 0], [0, 1, 0, 2], [1, 1, 1, 1], [3, 1, 3, 2], [1, 2, 2, 2], [0, 3, 0, 3], [1, 3, 2, 3], [3, 3, 3, 3]];
const HOME = [0, EXT], STAR = [EXT, 0];

/** The camera, fitted to the plinth and to the ghost at its highest over the far corner. */
function camera() {
  const C = Cam(45, 0.5, 1.75), o0 = -M - RT, o1 = EXT + M + RT;
  fit(C, [[o0, o0, -PB], [o1, o1, -PB], [o1, o0, -PB], [o0, o1, -PB], [0, 0, GZ1 + GR]], 200, 166);
  return C;
}

/** A run of points ordered left to right on screen. */
const LR = (pts) => (pts[0][0] <= pts[pts.length - 1][0] ? pts : pts.slice().reverse());

/** The rimmed plinth, which never moves: `far` is painted before the maze, `near` after it. */
function plinth(P, front) {
  const outer = rrect(-M - RT, -M - RT, EXT + M + RT, EXT + M + RT, 8, 6), inner = rrect(-M, -M, EXT + M, EXT + M, 5, 6);
  const far = [
    [poly(hull(ringAt(P, outer, -PB).concat(ringAt(P, outer, WALL)))), "sil"],
    [poly(ringAt(P, inner, WALL)), "nf"],
    [open(ringAt(P, run(inner, (q) => !front(q)), 0)), "nf lo"],
  ];
  const iF = LR(ringAt(P, run(inner, front), WALL)), oT = LR(ringAt(P, run(outer, front), WALL)), oB = LR(ringAt(P, run(outer, front), -PB));
  const near = [
    [poly([...iF, oT[oT.length - 1], ...oB.slice().reverse(), oT[0]]), "fo"],
    [open(oT), "nf lo"],
    [open(iF), "nf"],
    [open([oT[0], ...oB, oT[oT.length - 1]]), "nf sil"],
  ];
  return { far, near };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = camera(), P = proj(C), front = facing(C);
  let reach = value, over = null;

  const g = mk("g", {}, svg), parts = plinth(P, front);
  for (const [d, cls] of parts.far) mk("path", { d, class: cls }, g);

  // Pellets lie on the floor, so they go first: an island can only ever cover the ones behind it.
  const boxes = ISL.map(([i0, j0, i1, j1]) => [i0 * CELL + HW, j0 * CELL + HW, (i1 + 1) * CELL - HW, (j1 + 1) * CELL - HW]);
  const pel = [];
  for (let p = 0; p <= 8; p++) for (let q = 0; q <= 8; q++) {
    const x = (p * CELL) / 2, y = (q * CELL) / 2;
    if (boxes.some(([x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1)) continue;
    const power = (p === 0 || p === 8) && (q === 0 || q === 8), star = x === STAR[0] && y === STAR[1];
    const el = flatDot(g, C, power ? 2.9 : 1.3, "dot m");
    place(el, P(x, y, 0));
    pel.push({ x, y, el, star, due: 0, c: "" });
  }
  boxes.slice().sort((a, b) => a[0] + a[1] - b[0] - b[1]).forEach(([x0, y0, x1, y1]) => {
    const [ring, inner] = rings(x0, y0, x1, y1, 3.5, 1);
    put(solid(g), prism(P, front, ring, inner, 0, WALL));
  });
  for (const [d, cls] of parts.near) mk("path", { d, class: cls }, g);

  // The ghost floats above the walls, so it is painted last. Its hem is three lobes along the front.
  const ring = circ(GR, 40), hem = run(ring, front);
  if (P(hem[0].u, hem[0].v, 0)[0] > P(hem[hem.length - 1].u, hem[hem.length - 1].v, 0)[0]) hem.reverse();
  const hz = hem.map((q) => GZC - (GZC - GZ0) * Math.abs(Math.sin(3 * (Math.atan2(q.v, q.u) + Math.PI / 4))));
  const DOME = [0, 18, 36, 54, 72, 90].map((a) => [Math.cos(rad(a)), GZ1 + GR * Math.sin(rad(a))]);
  const gg = mk("g", {}, g), body = mk("path", { class: "sil" }, gg);
  const eyes = [0, 1].map(() => mk("circle", { r: 2.8, class: "dot m" }, gg));
  const gx = spring(HOME[0]), gy = spring(HOME[1]);
  let dx = NaN, dy = NaN;

  function drawGhost() {
    const x = gx.x, y = gy.x;
    if (x === dx && y === dy) return;
    dx = x; dy = y;
    const at = (q, s, z) => P(x + q.u * s, y + q.v * s, z), c1 = P(x, y, GZ1)[1] - 0.01;
    const up = hull(DOME.flatMap(([s, z]) => ring.map((q) => at(q, s, z)))).filter((p) => p[1] < c1).sort((a, b) => b[0] - a[0]);
    const a = hem[0], b = hem[hem.length - 1];
    body.setAttribute("d", poly([...hem.map((q, k) => at(q, 1, hz[k])), at(b, 1, GZ1), ...up, at(a, 1, GZ1)]));
    eyes.forEach((el, k) => { const t = Math.PI / 4 + (k ? 0.42 : -0.42); place(el, P(x + GR * Math.cos(t), y + GR * Math.sin(t), GZ1 - 1)); });
  }
  const paint = (p, cls) => { if (p.c !== cls) { p.c = cls; p.el.setAttribute("class", cls); } };

  const B = register(stage, (dt, now) => {
    const m1 = stepS(gx, dt), m2 = stepS(gy, dt);
    drawGhost();
    let pending = false;
    for (const p of pel) {
      const d = Math.hypot(p.x - gx.x, p.y - gy.x);
      if (over && d < reach) p.due = now + HOLD + d * STAG;
      else if (p.due && now >= p.due) p.due = 0;
      else if (p.due) pending = true;
      paint(p, p.due ? "dot off" : p.star && !over ? "dot" : "dot m");
    }
    return m1 || m2 || pending;
  });
  bag.add(B.unregister);

  function retarget() {
    const tx = over ? clamp(over[0], 0, EXT) : HOME[0], ty = over ? clamp(over[1], 0, EXT) : HOME[1];
    gx.t = tx; gy.t = ty;
    body.classList.toggle("hi", !!over);
    eyes.forEach((el) => el.setAttribute("class", over ? "dot" : "dot m"));
    read.textContent = over ? `cell ${Math.round(tx / CELL)}·${Math.round(ty / CELL)}` : "rest";
    B.wake();
  }

  bag.add(pointer(stage, {
    move: (p) => { over = unproj(C, p[0], p[1], 0); retarget(); },
    leave: () => { over = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { reach = v; B.wake(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "maze",
  means: "A ghost glides over a pellet maze after the pointer; the pellets it passes go dark, then refill one by one.",
  rules: [1, 3, 5, 6],
  range: [10, 18, 26],
  tour: [[200, 243], [200, 183], [319, 183], null],
  mount,
});
