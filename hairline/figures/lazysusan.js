/**
 * Lazysusan: a turntable on a square board, holding four dishes: a cloche, a
 * bowl with chopsticks, a mug and a stack of plates. A wedge on the board's
 * front corner marks the pick. The pointer pushes the disc round by its own
 * angular speed about the hub; friction bleeds the spin, then a spring catches
 * it on a detent with a dish at the wedge. That dish, known from the moment the
 * push ends (spin × coast is where friction stops it), takes the bright stroke
 * and goes to the read-out. Arriving on the disc nudges it on by about one dish.
 * At rest the cloche faces the wedge. The slider is the coast, in seconds.
 *
 * The pattern: push the camera's cousin, Turntable. Friction, then a spring;
 * the hit test is the pointer's angle on the disc's top plane, which never moves.
 */
const {
  Cam, circ, clamp, facing, fillet, fit, hull, open, poly, proj, prism, put, rings, seg, solid,
  spring, stepS, unproj, reducedMotion, mk, pointer, register, disposer,
} = HL;

const R = 52, BH = 58, TOP = 7, REACH = R + 14, TAU = Math.PI * 2, FRONT = Math.PI / 4; // at azimuth 45 the viewer looks along +x +y
const K = 1.12, KICK = 1.5, WMAX = 5, CATCH = 0.3; // nudge, in radians of travel; top spin, rad/s; travel left when the detent catches
const wrap = (a) => a - TAU * Math.round(a / TAU);
const DOME = [0, 15, 30, 45, 60, 75, 90].map((d) => [12 * Math.cos((d * Math.PI) / 180), 1.8 + 12 * Math.sin((d * Math.PI) / 180)]);
const KNOB = [-90, -60, -30, 0, 30, 60, 90].map((d) => [2.8 * Math.cos((d * Math.PI) / 180), 15.6 + 2.8 * Math.sin((d * Math.PI) / 180)]);

/** A ring of samples {u, v, nu, nv} from a convex outline, normals outward, and its crease inset by b. */
function outline(pts, b) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const ring = pts.map((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], c = pts[(i + 1) % pts.length];
    let nu = c[1] - a[1], nv = a[0] - c[0];
    const l = Math.hypot(nu, nv) || 1, s = nu * (p[0] - cx) + nv * (p[1] - cy) < 0 ? -1 : 1;
    nu *= s / l; nv *= s / l;
    return { u: p[0], v: p[1], nu, nv };
  });
  return [ring, ring.map((q) => ({ ...q, u: q.u - q.nu * b, v: q.v - q.nv * b }))];
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let tau = value;

  const C = Cam(45, 0.5, 1.9);
  fit(C, [[-BH, -BH, -6], [BH, BH, -6], [BH, -BH, -6], [-BH, BH, -6], [-22, -22, TOP + 21]], 200, 166);
  const P = proj(C), front = facing(C), N = 28;
  /** Points of a circle round (x, y) at height TOP + z, from angle a0 to a1. */
  const pts = (x, y, r, z, a0 = 0, a1 = TAU, n = N) =>
    Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return P(x + r * Math.cos(a), y + r * Math.sin(a), TOP + z); });
  // the dishes' own helpers, drawn K times their numbers
  const lathe = (x, y, prof) => poly(hull(prof.flatMap(([r, z]) => pts(x, y, r * K, z * K))));
  const ell = (x, y, r, z) => poly(pts(x, y, r * K, z * K).slice(0, N));
  const arc = (x, y, r, z) => open(pts(x, y, r * K, z * K, FRONT - Math.PI / 2, FRONT + Math.PI / 2, N / 2));
  const at = (x, y, h, r, z) => P(x + r * K * Math.cos(h), y + r * K * Math.sin(h), TOP + z * K);
  /** A chopstick lying across the bowl's rim, off the centre line by o. */
  const stick = (x, y, h, o) => { const n = h + Math.PI / 2, p = (s, q) => at(x, y, 0, 0, 11.8).map((c, i) => c + (P(s * Math.cos(h) + q * Math.cos(n), s * Math.sin(h) + q * Math.sin(n), 0)[i] - P(0, 0, 0)[i]) * K); return seg(p(-13, o), p(18, o * 0.55)); };
  /** The mug's handle: a band in the upright plane through the mug's axis, heading h. */
  const handle = (x, y, h) => {
    const o = [], i = [];
    for (let d = -90; d <= 90; d += 15) { const t = (d * Math.PI) / 180; o.push(at(x, y, h, 8 + 7 * Math.cos(t), 7.5 + 5 * Math.sin(t))); i.unshift(at(x, y, h, 8 + 4 * Math.cos(t), 7.5 + 2.6 * Math.sin(t))); }
    return poly(o.concat(i));
  };

  // Each dish: its name, where it sits on the disc (angle a, radius rho), and its paths, back to front, as [d, class].
  const DISHES = [
    { name: "cloche", a: 0, rho: 30, parts: (x, y) => [
      [lathe(x, y, [[13, 0], [16, 1], [16, 1.8]]), "sil"], [arc(x, y, 14.6, 1.8), "nf lo"],
      [lathe(x, y, DOME), "sil"], [arc(x, y, 12.4, 3.2), "nf lo"], [lathe(x, y, KNOB), "sil"]] },
    { name: "bowl", a: 1.85, rho: 32, parts: (x, y, h) => [
      [lathe(x, y, [[6.5, 0], [7, 2], [10.5, 5], [13.2, 8.5], [14, 11]]), "sil"], [ell(x, y, 12.6, 11), "nf lo"],
      [stick(x, y, h + 2.95, -2.4) + stick(x, y, h + 2.95, 2.4), "nf"]] },
    { name: "mug", a: 3.3, rho: 29, parts: (x, y, h) => [
      [handle(x, y, h - 1.9), "sil"], [lathe(x, y, [[9, 0], [9, 15]]), "sil"], [ell(x, y, 7.8, 15), "nf lo"]] },
    { name: "plate", a: 4.85, rho: 32, parts: (x, y) => [
      [lathe(x, y, [[10.5, 0], [15, 2.2], [15, 7.4]]), "sil"], [arc(x, y, 15, 2.4) + arc(x, y, 15, 5), "nf lo"],
      [ell(x, y, 13.6, 7.4), "nf lo"], [ell(x, y, 9, 7.4), "nf lo"]] },
  ];
  const det = (k, x) => { const d = FRONT - DISHES[k].a; return d + TAU * Math.round((x - d) / TAU); };
  const pick = (x) => DISHES.reduce((b, _, k) => (Math.abs(x - det(k, x)) < Math.abs(x - det(b, x)) ? k : b), 0);

  const g = mk("g", {}, svg);
  const [br, bi] = rings(-BH, -BH, BH, BH, 16, 2.2);
  put(solid(g), prism(P, front, br, bi, -6, 0));
  put(solid(g), prism(P, front, circ(R, 72), circ(R - 1.6, 72), 3, TOP));
  mk("path", { d: poly(pts(0, 0, 44, 0).slice(0, N)), class: "nf lo" }, g);
  const dg = mk("g", {}, g);
  const [wr, wi] = outline(fillet([[54, 0], [71, -7], [71, 7]], [1.4, 2.6, 2.6]).map(([u, v]) =>
    [u * Math.cos(FRONT) - v * Math.sin(FRONT), u * Math.sin(FRONT) + v * Math.cos(FRONT)]), 1);
  put(solid(g), prism(P, front, wr, wi, 0, 4.5));

  for (const d of DISHES) {
    d.g = mk("g", {}, dg);
    d.els = d.parts(0, 0, 0).map(([, cls]) => mk("path", { class: cls }, d.g));
  }

  const REST = FRONT - DISHES[0].a, sp = spring(REST, { eps: 0.002 });
  let th = REST, w = 0, coast = false, drawn = NaN, order = "", lit = -1, over = false, last = null;

  function draw(t) {
    if (t === drawn) return;
    drawn = t;
    const at = DISHES.map((d) => { const h = d.a + t; return { d, h, x: d.rho * Math.cos(h), y: d.rho * Math.sin(h) }; });
    for (const { d, h, x, y } of at) {
      d.parts(x, y, h).forEach(([p], i) => d.els[i].setAttribute("d", p));
      if (d.name === "mug") { if (Math.cos(h - 1.9 - FRONT) > 0) d.els[2].after(d.els[0]); else d.els[1].before(d.els[0]); }
    }
    // dishes back to front: move the groups only when the order changes
    const sorted = at.sort((p, q) => p.x + p.y - (q.x + q.y)), key = sorted.map((s) => s.d.name).join();
    if (key !== order) { order = key; sorted.forEach((s) => dg.appendChild(s.d.g)); }
  }

  /** Where the disc will stop: spin × coast is where friction leaves it; the dish nearest that detent, or the cloche when nobody is near. */
  function aim() {
    const k = over ? pick(coast ? th + w * tau : sp.t) : 0;
    if (!coast && !over) sp.t = det(0, sp.t);
    if (k !== lit) { lit = k; DISHES.forEach((d, j) => d.els.forEach((el) => el.classList.contains("sil") && el.classList.toggle("hi", j === k))); }
    read.textContent = over ? DISHES[k].name : "rest";
  }

  const B = register(stage, (dt) => {
    let moving = true;
    if (coast) {
      if (reducedMotion()) { th += w * tau; w = 0; } else { th += w * dt; w *= Math.exp(-dt / tau); }
      if (Math.abs(w) * tau <= CATCH) {
        coast = false; sp.x = th; sp.v = w;
        sp.t = det(over ? pick(th + w * tau) : 0, th + w * tau);
      }
    } else { moving = stepS(sp, dt); th = sp.x; }
    draw(th);
    return moving;
  });
  bag.add(B.unregister);

  /** Adds dw to the spin; enough of it lets the disc go from its detent. */
  function push(dw) {
    const cur = coast ? w : sp.v, nw = clamp(cur + dw, -WMAX, WMAX);
    if (!coast && Math.abs(nw) * tau <= CATCH) return;
    if (!coast) { th = sp.x; coast = true; }
    w = nw;
  }

  bag.add(pointer(stage, {
    move: (p) => {
      const now = performance.now(), q = unproj(C, p[0], p[1], TOP), r = Math.hypot(q[0], q[1]), phi = Math.atan2(q[1], q[0]);
      const was = over, dphi = last ? wrap(phi - last.phi) : 0;
      over = r < REACH;
      // arriving on the disc nudges it a dish's worth, the way the hand came in
      if (over && !was) push((dphi > 0 ? 1 : -1) * KICK / tau);
      else if (last && over && r > 8) {
        const dt = Math.max(0.008, (now - last.t) / 1000), wp = clamp(dphi / dt, -WMAX, WMAX), cur = coast ? w : sp.v;
        // a push: only a hand faster than the disc, or against it, changes the spin
        if (wp * cur < 0 || Math.abs(wp) > Math.abs(cur)) push((wp - cur) * Math.min(1, dt * 12));
      }
      last = { t: now, phi };
      aim(); B.wake();
    },
    leave: () => { over = false; last = null; aim(); B.wake(); },
  }));
  bag.add(() => svg.replaceChildren());
  draw(th); aim();
  read.textContent = "rest";

  return {
    set: (v) => { tau = v; },
    destroy: bag.dispose,
  };
}

hairline({
  name: "lazysusan",
  means: "A lazy Susan of dishes: push it round, friction slows it, and a detent stops a dish at the wedge.",
  rules: [1, 3, 5, 8],
  range: [0.35, 0.6, 1],
  tour: [[110, 172], [292, 190], [140, 130], null],
  mount,
});
