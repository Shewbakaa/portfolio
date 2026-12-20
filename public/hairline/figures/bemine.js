/**
 * Be mine: a plinth holding two buttons, a big heart-shaped one on a heart
 * collar and a small round one. Near the heart, the heart presses down and
 * keeps the bright stroke. Near the small button, it scoots away from the
 * pointer on a spring, pushed harder the nearer the pointer comes and clamped
 * to its end of the plinth; reach for it and it dodges to the other side. At
 * rest the heart stands raised and bright, and the small button sits a little
 * off-centre. The slider is how far the small button runs, in world units.
 *
 * The pattern: a field and a choice. The push is a function of the pointer's
 * distance from the button's home, which never moves; the press is a tween.
 */
const {
  Cam, clamp, disposer, facing, fillet, fit, mk, open, pointer, poly, prism, proj, put,
  rad, register, ringAt, rings, run, solid, spring, stepS, tset, tval, tdone, tween, unproj,
} = HL;

const PX = 140, PY = 74, PB = 7, CZ = 3, UP = 13, DOWN = 4.5, H = 19;
const HC = [42, 44], HOME = [106, 30], SR = 11, CR = 7.5, SZ = 9, REACH = 30;

/** A heart lying flat, as a ring of samples {u, v, nu, nv}: a diamond of half-diagonal h with a half-round on each upper side, its point toward the viewer. */
function heart(cx, cy, h, grow = 0) {
  const a = h / 2, R = h / Math.SQRT2, pts = [[0, -h]];
  for (let k = 0; k <= 12; k++) { const t = rad(225 - 15 * k); pts.push([-a + R * Math.cos(t), a + R * Math.sin(t)]); }
  for (let k = 1; k <= 12; k++) { const t = rad(135 - 15 * k); pts.push([a + R * Math.cos(t), a + R * Math.sin(t)]); }
  const radii = pts.map((_, i) => (i === 0 ? 4 : i === 13 ? 2 : 0));
  const p = fillet(pts, radii, 4).filter((q, i, all) => i === 0 || Math.hypot(q[0] - all[i - 1][0], q[1] - all[i - 1][1]) > 1e-6);
  const n = p.length, s = Math.SQRT1_2;
  return p.map((q, i) => {
    const [x0, y0] = p[(i + n - 1) % n], [x1, y1] = p[(i + 1) % n], tx = x1 - x0, ty = y1 - y0, l = Math.hypot(tx, ty);
    const NX = -ty / l, NY = tx / l, X = q[0] + NX * grow, Y = q[1] + NY * grow;
    // local X runs to screen right, local Y away from the viewer
    return { u: cx + (X - Y) * s, v: cy - (X + Y) * s, nu: (NX - NY) * s, nv: -(NX + NY) * s };
  });
}

/** The camera, fitted to the plinth and to the heart at its highest. */
function camera() {
  const C = Cam(45, 0.5, 1.95);
  const top = heart(HC[0], HC[1], H + 4).map((q) => [q.u, q.v, CZ + UP]);
  fit(C, [[0, 0, -PB], [PX, PY, -PB], [PX, 0, -PB], [0, PY, -PB], ...top], 200, 166);
  return C;
}

const LR = (pts) => (pts[0][0] <= pts[pts.length - 1][0] ? pts : pts.slice().reverse());

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = camera(), P = proj(C), front = facing(C);
  let runFar = value, over = null;

  /** A heart standing from z0 to z1. It is not convex, so its silhouette is the front run at the foot and the back run at the top, not a hull. */
  const heartPaths = (ring, inner, z0, z1) => ({
    sil: poly([...LR(run(ring, front).map((q) => P(q.u, q.v, z0))), ...LR(run(ring, (q) => !front(q)).map((q) => P(q.u, q.v, z1))).reverse()]),
    crease: open(ringAt(P, run(inner, front), z1)),
  });

  const g = mk("g", {}, svg);
  const [pr, pi] = rings(0, 0, PX, PY, 12, 2);
  put(solid(g), prism(P, front, pr, pi, -PB, 0));

  // The heart: a low collar, then the cap that presses into it.
  const collar = heart(HC[0], HC[1], H + 4), collarIn = heart(HC[0], HC[1], H + 4, -1.4);
  const cap = heart(HC[0], HC[1], H), capIn = heart(HC[0], HC[1], H, -1.2);
  put(solid(g), heartPaths(collar, collarIn, 0, CZ));
  const capEl = solid(g), press = tween(UP);
  capEl.sil.classList.add("hi");
  let capDrawn = NaN;

  // The small button sits wholly at larger x than the heart's collar, so it is always nearer: painted after.
  const xMin = Math.max(...collar.map((q) => q.u)) + SR + 6;
  const box = [xMin, SR + 3, PX - SR - 3, PY - SR - 3];
  const [br, bi] = rings(-SR, -SR, SR, SR, SR, 1), [cr, ci] = rings(-CR, -CR, CR, CR, CR, 1);
  const baseEl = solid(g), knobEl = solid(g);
  const sx = spring(HOME[0]), sy = spring(HOME[1]);
  let sDrawn = "";

  function draw(now) {
    const h = tval(press, now);
    if (h !== capDrawn) { capDrawn = h; put(capEl, heartPaths(cap, capIn, CZ, CZ + h)); }
    const key = sx.x + "," + sy.x;
    if (key !== sDrawn) {
      sDrawn = key;
      const Ps = (x, y, z) => P(x + sx.x, y + sy.x, z);
      put(baseEl, prism(Ps, front, br, bi, 0, 3));
      put(knobEl, prism(Ps, front, cr, ci, 3, SZ));
    }
  }

  const B = register(stage, (dt, now) => {
    const m1 = stepS(sx, dt), m2 = stepS(sy, dt);
    draw(now);
    return m1 || m2 || !tdone(press, now);
  });
  bag.add(B.unregister);

  /** What the pointer is near, tested on each part's resting top: the heart's raised cap, the small button's home. */
  function retarget() {
    const now = performance.now();
    let pick = "rest", tx = HOME[0], ty = HOME[1];
    if (over) {
      const hp = unproj(C, over[0], over[1], CZ + UP), sp = unproj(C, over[0], over[1], SZ);
      const dx = HOME[0] - sp[0], dy = HOME[1] - sp[1], r = Math.hypot(dx, dy);
      if (Math.hypot(hp[0] - HC[0], hp[1] - HC[1]) < H + 6) pick = "yes";
      else if (r < REACH) {
        pick = "no?";
        // the nearer the pointer, the further it runs: all the way inside 40% of the reach, nothing at its edge
        const m = runFar * clamp((1 - r / REACH) / 0.6, 0, 1), ux = r > 1e-6 ? dx / r : 0, uy = r > 1e-6 ? dy / r : 1;
        tx = clamp(HOME[0] + ux * m, box[0], box[2]); ty = clamp(HOME[1] + uy * m, box[1], box[3]);
      }
    }
    sx.t = tx; sy.t = ty;
    tset(press, pick === "yes" ? DOWN : UP, now, 0);
    capEl.sil.classList.toggle("hi", pick !== "no?");
    knobEl.sil.classList.toggle("hi", pick === "no?");
    read.textContent = pick;
    B.wake();
  }

  bag.add(pointer(stage, {
    move: (p) => { over = p; retarget(); },
    leave: () => { over = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { runFar = v; if (over) retarget(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "bemine",
  means: "Two buttons on a plinth: the heart presses down when you come near; the small round one runs from the pointer.",
  rules: [1, 3, 4, 5],
  range: [14, 26, 38],
  tour: [[237, 151], [281, 173], [152, 105], null],
  mount,
});
