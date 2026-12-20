/**
 * Tray: a school lunch tray, a rounded slab with three wells moulded into it.
 * A gable-top milk carton stands in the back left well, an apple in the back
 * right, a sandwich wedge in the long front one. The pointer picks a well; its
 * item lifts on the 700ms curve while the others settle, staggered by distance.
 * At rest the milk sits a little raised and bright. The slider is the lift.
 *
 * Hit test: each well's region is the hull of its rim and its item at rest and
 * at full lift, all fixed at mount, so a lifting item never moves its target.
 */
const {
  Cam, circ, clamp, facing, fillet, fit, hull, open, poly, prism, proj, ringAt, rings, rrect, run, seg,
  tdone, tset, tval, tween, disposer, mk, pointer, put, register, solid,
} = HL;

const TX = 120, TY = 88, TH = 6, FL = 3, LMAX = 26, REST = 6, STEP = 45;
const WELLS = [[6, 6, 52, 36], [58, 6, 114, 36], [6, 42, 114, 82]];
const NAMES = ["milk", "apple", "sando"];

/** A closed outline as a ring of samples {u, v, nu, nv}, normals pointing out; `b` insets it. */
function ringOf(pts, b = 0) {
  const n = pts.length; let a = 0;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; }
  const s = a > 0 ? 1 : -1;
  return pts.map((p, i) => {
    const q = pts[(i + 1) % n], o = pts[(i + n - 1) % n], tx = q[0] - o[0], ty = q[1] - o[1], l = Math.hypot(tx, ty) || 1;
    const nu = (s * ty) / l, nv = (-s * tx) / l;
    return { u: p[0] - nu * b, v: p[1] - nv * b, nu, nv };
  });
}

/** Ray-cast point in polygon, screen points. */
function inside([x, y], pg) {
  let c = false;
  for (let i = 0, j = pg.length - 1; i < pg.length; j = i++) {
    const [xi, yi] = pg[i], [xj, yj] = pg[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** The milk carton: a box, a gable roof with its ridge along x, and the sealed fin on the ridge. */
function milk(P, front, g) {
  const x0 = 21, x1 = 37, y0 = 13, y1 = 29, yc = 21, H = 21, R = 7, F = 3.2;
  const [ring, inner] = rings(x0, y0, x1, y1, 1.6, 1);
  const body = solid(g), fin = mk("path", { class: "sil" }, g);
  const pts = (z) => {
    const b = FL + z;
    return ringAt(P, ring, b).concat(ringAt(P, ring, b + H), [P(x0 + 0.8, yc, b + H + R), P(x1 - 0.8, yc, b + H + R)]);
  };
  const draw = (z) => {
    const b = FL + z, t = b + H + R, r0 = P(x0 + 0.8, yc, t), r1 = P(x1 - 0.8, yc, t);
    put(body, { sil: poly(hull(pts(z))), crease: open(ringAt(P, run(inner, front), b + H)) + seg(P(x1 - 0.6, y1 - 0.6, b + H), r1) });
    fin.setAttribute("d", poly([r0, r1, P(x1 - 1.6, yc, t + F), P(x0 + 1.6, yc, t + F)]));
  };
  return { pts, draw, lit: [body.sil, fin] };
}

/** The apple: a lathe of rings, a dimple on top, a stem and one leaf. */
function apple(P, front, g) {
  const cx = 86, cy = 21, PRO = [[0, 4.6], [1, 6.4], [2, 7.6], [4, 9.2], [6, 10.2], [8.5, 10.9], [11, 11.2], [13, 11], [15, 10.4], [16.5, 9.2], [17.4, 7.4], [18, 5]];
  const rs = PRO.map(([h, r]) => [h, circ(r, 40)]), dimple = circ(3.8, 16);
  const shift = (ring) => ring.map((q) => ({ ...q, u: q.u + cx, v: q.v + cy }));
  const body = mk("path", { class: "sil" }, g), dim = mk("path", { class: "nf lo" }, g);
  const stem = mk("path", { class: "nf" }, g), leaf = mk("path", {}, g);
  const leafPts = fillet([[0, 0], [5.5, -2.8], [11, 0], [5.5, 2.8]], [0.4, 3, 0.4, 3]);
  const pts = (z) => rs.flatMap(([h, r]) => ringAt(P, shift(r), FL + z + h));
  const draw = (z) => {
    const b = FL + z;
    body.setAttribute("d", poly(hull(pts(z))));
    dim.setAttribute("d", open(ringAt(P, run(shift(dimple), front), b + 17.2)));
    stem.setAttribute("d", seg(P(cx, cy, b + 16), P(cx - 1, cy - 1.6, b + 23.5)));
    leaf.setAttribute("d", poly(leafPts.map(([u, v]) => P(cx - 0.6 + u * 0.7, cy - 1.2 - u * 0.7, b + 21.5 + u * 0.25 + v * 0.85))));
  };
  return { pts, draw, lit: [body] };
}

/** The sandwich: a filleted right triangle, cut face to the viewer, a ruffle of lettuce along it. */
function sando(P, front, g) {
  const A = [32, 47], B = [86, 47], Cc = [32, 79], T = 13;
  const outline = fillet([A, B, Cc], [5, 4, 4]), ring = ringOf(outline), inner = ringOf(outline, 1.4);
  const body = solid(g), slice = mk("path", { class: "nf lo" }, g), lettuce = mk("path", { class: "nf" }, g);
  const pts = (z) => ringAt(P, ring, FL + z).concat(ringAt(P, ring, FL + z + T));
  const draw = (z) => {
    const b = FL + z, wave = [];
    const at = (t, o) => [B[0] + (Cc[0] - B[0]) * t + o * 0.53, B[1] + (Cc[1] - B[1]) * t + o * 0.85];
    for (let k = 0; k <= 16; k++) { const [x, y] = at(0.07 + (k / 16) * 0.86, 1.3); wave.push(P(x, y, b + 8 + (k % 2 ? 1.1 : -0.6))); }
    put(body, prism(P, front, ring, inner, b, b + T));
    slice.setAttribute("d", seg(P(...at(0.08, 0), b + 5), P(...at(0.92, 0), b + 5)));
    lettuce.setAttribute("d", open(wave));
  };
  return { pts, draw, lit: [body.sil] };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value, act = -1;
  const C = Cam(45, 0.5, 1.9);
  fit(C, [[0, 0, 0], [TX, TY, 0], [TX, 0, 0], [0, TY, 0], [29, 21, FL + 32 + LMAX]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [tr, ti] = rings(0, 0, TX, TY, 9, 2.2);
  put(solid(g), prism(P, front, tr, ti, 0, TH));

  const make = [milk, apple, sando], items = [];
  WELLS.forEach(([x0, y0, x1, y1], i) => {
    const ring = rrect(x0, y0, x1, y1, 5, 5);
    mk("path", { d: poly(ringAt(P, ring, TH)), class: "nf" }, g);
    mk("path", { d: open(ringAt(P, run(ring, (q) => !front(q)), FL)), class: "nf lo" }, g);
    const it = make[i](P, front, mk("g", {}, g));
    // the well's near wall, painted over the item's foot, then its near rim again
    const nearT = ringAt(P, run(ring, front), TH), nearB = ringAt(P, run(ring, front), FL);
    mk("path", { d: poly(nearT.concat(nearB.slice().reverse())), class: "fo" }, g);
    mk("path", { d: open(nearT), class: "nf" }, g);
    const zone = hull(ringAt(P, ring, TH).concat(it.pts(0), it.pts(LMAX)));
    const c = P((x0 + x1) / 2, (y0 + y1) / 2, TH);
    items.push({ ...it, zone, c, rest: i === 0 ? REST : 0, tw: tween(i === 0 ? REST : 0), drawn: NaN });
  });
  const trayZone = hull(ringAt(P, tr, TH).concat(ringAt(P, tr, 0)));

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const it of items) {
      const z = tval(it.tw, now);
      if (z !== it.drawn) { it.drawn = z; it.draw(z); }
      if (!tdone(it.tw, now)) moving = true;
    }
    return moving;
  });
  bag.add(B.unregister);

  const near = (p, list) => list.reduce((a, b) => (Math.hypot(b.c[0] - p[0], b.c[1] - p[1]) < Math.hypot(a.c[0] - p[0], a.c[1] - p[1]) ? b : a));
  function hit(p) {
    const cand = items.filter((it) => inside(p, it.zone));
    if (cand.length) return items.indexOf(near(p, cand));
    return inside(p, trayZone) ? items.indexOf(near(p, items)) : -1;
  }

  function setActive(a, force) {
    if (a === act && !force) return;
    const now = performance.now(), from = a >= 0 ? a : act >= 0 ? act : 0;
    act = a;
    items.forEach((it, i) => {
      tset(it.tw, a < 0 ? it.rest : i === a ? clamp(lift, 0, LMAX) : 0, now, Math.abs(i - from) * STEP);
      const on = a < 0 ? i === 0 : i === a;
      it.lit.forEach((el) => el.classList.toggle("hi", on));
    });
    read.textContent = a < 0 ? "rest" : NAMES[a];
    B.wake();
  }
  setActive(-1, true);

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { lift = v; if (act >= 0) setActive(act, true); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "tray",
  means: "A school lunch tray: the item in the well under the pointer lifts out, and the others settle back.",
  rules: [1, 2, 5, 6],
  range: [10, 18, 26],
  tour: [[168, 178], [266, 167], [189, 105], null],
  mount,
});
