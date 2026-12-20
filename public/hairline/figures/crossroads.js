/**
 * Crossroads: a plate where two roads cross between four raised kerb blocks,
 * with dashed centre lines, a stop line on each inbound lane, a signal on the
 * far corner, and a car waiting on each arm: a rounded body on two wheels
 * under a narrower cabin whose windscreen slopes. The pointer gives the green
 * to the arm under it (its waiting car, or its quadrant of the ground): that
 * arm's car rolls through the junction, once any other car has backed out of
 * it; the others wait at their stop lines. At rest the north car is
 * mid-junction, bright, on amber. The slider is how far the car rolls.
 *
 * Which arm goes is a choice, so cars ride tweens, not springs (rule 08). The
 * signal's lit lamp is a medium dot: the one bright place is the car (rule 04).
 * Cars move, so the paint order is kept by sorting the cars and the kerb
 * blocks by x + y each frame and moving groups, never redrawing them.
 */
const {
  Cam, circ, facing, fit, hull, mk, open, poly, prism, proj, put, rings, ringAt, rrect, run, seg, solid, place,
  tdone, tset, tval, tween, unproj, disposer, pointer, register,
} = HL;

const L = 44, RW = 15, LANE = 7.5, KB = 3, CL = 22, CW = 10.5, STEP = 45, CLEAR = 320;
const S0 = RW + 1.5 + CL / 2 + 0.5, GAPQ = CL + 3, HX = -RW - 5, HY = -RW - 5;
// d: the way the arm's cars drive, towards the junction; n: how many queue on it
const ARMS = [["N", [0, 1], 1], ["E", [-1, 0], 1], ["S", [0, -1], 1], ["W", [1, 0], 1]]
  .map(([name, d, n]) => ({ name, d, p: [d[1], -d[0]], n }));
const REST_ARM = 0;

/** The world box of a car's local box: a along its way, b across it. */
function box(c, { d, p }, a0, a1, b0, b1) {
  const xs = [], ys = [];
  for (const a of [a0, a1]) for (const b of [b0, b1]) { xs.push(c[0] + a * d[0] + b * p[0]); ys.push(c[1] + a * d[1] + b * p[1]); }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let roll = value;

  const C = Cam(45, 0.5, 2.2);
  fit(C, [[-L, -L, -6], [L, L, -6], [L, -L, -6], [-L, L, -6], [HX - 3, HY - 2.75, 35], [HX + 3, HY + 2.75, 35]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [pr, pi] = rings(-L, -L, L, L, 10, 2.2);
  put(solid(g), prism(P, front, pr, pi, -6, 0));
  // the markings lie on the road: dashed centre lines out from the junction, and a stop line across each inbound lane
  const lines = [], stops = [];
  for (const { d, p } of ARMS) {
    lines.push(seg(P(-d[0] * (RW + 1.5), -d[1] * (RW + 1.5), 0), P(-d[0] * (L - 3), -d[1] * (L - 3), 0)));
    const at = (b) => P(-d[0] * (RW + 1) + p[0] * b, -d[1] * (RW + 1) + p[1] * b, 0);
    stops.push(seg(at(1), at(2 * LANE - 1)));
  }
  mk("path", { d: lines.join(""), class: "dash nf" }, g);
  mk("path", { d: stops.join(""), class: "nf" }, g);

  const gs = mk("g", {}, g), items = [];
  // the four kerb blocks; the far one carries the signal, so its pole and head are painted with it
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const grp = mk("g", {}, gs);
    const x0 = sx > 0 ? RW : -L + 6, x1 = sx > 0 ? L - 6 : -RW, y0 = sy > 0 ? RW : -L + 6, y1 = sy > 0 ? L - 6 : -RW;
    const [r, ri] = rings(x0, y0, x1, y1, 6, 1.4);
    put(solid(grp), prism(P, front, r, ri, 0, KB));
    items.push({ g: grp, key: (sx + sy) * (RW + L - 6) / 2 });
  }
  const far = items[0].g, at = (ring) => ring.map((q) => ({ ...q, u: q.u + HX, v: q.v + HY }));
  put(solid(far), prism(P, front, at(circ(1.2, 12)), at(circ(0.6, 12)), KB, 19));
  const [hr, hi] = rings(HX - 3, HY - 2.75, HX + 3, HY + 2.75, 1.8, 0.8);
  put(solid(far), prism(P, front, hr, hi, 19, 35));
  const lamps = [31.5, 27, 22.5].map((z) => { const el = mk("circle", { r: 2 }, far); place(el, P(HX, HY + 2.95, z)); return el; });

  const cars = [];
  ARMS.forEach((arm, ai) => {
    for (let q = 0; q < arm.n; q++) {
      const grp = mk("g", {}, gs), body = solid(grp), wheels = mk("path", {}, grp), cab = solid(grp);
      const t0 = ai === REST_ARM ? (q === 0 ? S0 : GAPQ) : 0;
      const car = { g: grp, arm, ai, q, body, wheels, cab, tw: tween(t0), target: t0, key: 0, drawn: NaN };
      cars.push(car); items.push(car);
    }
  });

  function drawCar(car, t) {
    if (t === car.drawn) return;
    car.drawn = t;
    const { d, p } = car.arm, s = -(S0 + car.q * GAPQ) + t, c = [p[0] * LANE + d[0] * s, p[1] * LANE + d[1] * s];
    car.key = c[0] + c[1];
    const [br, bi] = rings(...box(c, car.arm, -CL / 2, CL / 2, -CW / 2, CW / 2), 3.2, 1.1);
    put(car.body, prism(P, front, br, bi, 1.4, 5.8));
    // two wheels on the side that faces the camera, standing on the road; the far ones are behind the body
    const sd = d[0] ? [0, 1] : [1, 0], off = CW / 2 + 0.3;
    car.wheels.setAttribute("d", [-1, 1].map((k) => {
      const u = k * (CL / 2 - 4.8), wx = c[0] + d[0] * u + sd[0] * off, wy = c[1] + d[1] * u + sd[1] * off, pts = [];
      for (let i = 0; i < 16; i++) { const t = (i / 16) * 2 * Math.PI; pts.push(P(wx + d[0] * 2.6 * Math.cos(t), wy + d[1] * 2.6 * Math.cos(t), 2.4 + 2.6 * Math.sin(t))); }
      return poly(pts);
    }).join(""));
    // the cabin is narrower than the body and its top is set back at the front: the windscreen slopes
    const foot = rrect(...box(c, car.arm, -CL / 2 + 3.5, CL / 2 - 6.5, -CW / 2 + 1.7, CW / 2 - 1.7), 2.4, 4);
    const tb = box(c, car.arm, -CL / 2 + 4.5, CL / 2 - 11, -CW / 2 + 2.5, CW / 2 - 2.5);
    const top = rrect(...tb, 1.6, 4), inner = rrect(tb[0] + 0.7, tb[1] + 0.7, tb[2] - 0.7, tb[3] - 0.7, 0.9, 4);
    put(car.cab, { sil: poly(hull(ringAt(P, foot, 5.8).concat(ringAt(P, top, 10.6)))), crease: open(ringAt(P, run(inner, front), 10.6)) });
  }

  let order = [];
  function resort() {
    const next = items.slice().sort((a, b) => a.key - b.key);
    if (next.every((it, i) => it === order[i])) return;
    order = next;
    next.forEach((it, i) => (i ? next[i - 1].g.after(it.g) : gs.prepend(it.g)));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const c of cars) { drawCar(c, tval(c.tw, now)); if (!tdone(c.tw, now)) moving = true; }
    resort();
    return moving;
  });
  bag.add(B.unregister);

  // each car's home at its stop line, which never moves, nearest first: a car stands up from the ground, so it is tested at its own height
  const homes = cars.map((c) => {
    const { d, p } = c.arm, s = -(S0 + c.q * GAPQ), at = [p[0] * LANE + d[0] * s, p[1] * LANE + d[1] * s];
    return { ai: c.ai, k: at[0] + at[1], b: box(at, c.arm, -CL / 2 - 3, CL / 2 + 3, -CW / 2 - 3, CW / 2 + 3) };
  }).sort((a, b) => b.k - a.k);

  /** The arm whose waiting car is under the pointer; else the quadrant of the ground, which never moves, that its larger coordinate names. */
  function hit(p) {
    const [cx, cy] = unproj(C, p[0], p[1], 5), home = homes.find(({ b }) => cx >= b[0] && cx <= b[2] && cy >= b[1] && cy <= b[3]);
    if (home) return home.ai;
    const [x, y] = unproj(C, p[0], p[1], 0);
    if (Math.abs(x) > L + 4 || Math.abs(y) > L + 4) return -1;
    return Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0);
  }

  let act = -1;
  /** Gives arm a the green (-1 is rest). Cars that must clear the junction go first; a queue moves front first, and backs up rear first. */
  function setActive(a, force) {
    if (a === act && !force) return;
    const now = performance.now(), ga = a < 0 ? REST_ARM : a;
    const clearing = cars.some((c) => c.ai !== ga && c.target > 4);
    act = a;
    cars.forEach((c) => {
      const go = c.ai === ga, t = !go ? 0 : a >= 0 ? roll : c.q === 0 ? S0 : GAPQ;
      const lag = (t >= tval(c.tw, now) ? c.q : c.arm.n - 1 - c.q) * STEP;
      tset(c.tw, t, now, lag + (go && clearing ? CLEAR : 0));
      c.target = t;
      c.body.sil.classList.toggle("hi", go && c.q === 0);
      c.cab.sil.classList.toggle("hi", go && c.q === 0);
    });
    // the signal: amber at rest, green once an arm has it; a lit lamp is a medium dot, the bright stays on the car
    lamps.forEach((el, k) => el.setAttribute("class", k === (a < 0 ? 1 : 2) ? "dot m" : "dot off"));
    read.textContent = a < 0 ? "rest" : ARMS[a].name + " go";
    B.wake();
  }
  setActive(-1, true);

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { roll = v; setActive(act, true); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "crossroads",
  means: "A junction of four arms: the arm under the pointer gets the green and its car rolls through, while the others wait at the line.",
  rules: [1, 2, 6, 8],
  range: [28, 44, 60],
  tour: [[232, 185], [145, 173], [168, 129], null],
  mount,
});
