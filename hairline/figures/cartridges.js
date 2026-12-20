/**
 * Cartridges: a rental bin holding six game cartridges upright in a row. Each
 * is a chunky slab with a ridged grip along its top, a recessed label, and a
 * narrower contact edge at its foot, hidden in the bin until it is pulled.
 * The cartridge under the pointer slides straight up out of the bin; the
 * ones behind lean back and the ones in front lean forward, staggered
 * outwards on the 700ms curve. Its number is a dot code on the label. At rest
 * one cartridge stands half pulled. The slider is the stagger, in ms.
 *
 * Each cartridge is a slab in its own leaning frame: the hull of its back and
 * front faces, and one crease on the front face where the top and side turn.
 * The hit test reads static bands along the resting top edges.
 */
const {
  Cam, clamp, fit, hull, open, poly, proj, rad, ringAt, rrect, run, seg,
  tdone, tset, tval, tween, disposer, mk, place, pointer, register,
} = HL;

const N = 6, W = 44, H = 52, T = 9, G = 18, CE = 7, REST_A = 5;
const REST = -10, BACK = -22, FWD = 16, LIFT = 32;
const X0 = -5, X1 = W + 5, Y0 = -6, Y1 = (N - 1) * G + T + 6, WH = 16, WR = 5, WT = 2.4;
const V = [0.612, 0.612, 0.5]; // toward the viewer, at Cam(45, 0.5)
const BODY = rrect(0, CE, W, H, 4, 4), BODYI = rrect(1, CE + 1, W - 1, H - 1, 3, 4);
const TAB = rrect(6, 0, W - 6, CE + 3, 1.2, 3), TABI = rrect(6.8, 0.8, W - 6.8, CE + 2.2, 0.6, 3);
const LABEL = rrect(6, CE + 5, W - 6, H - 15, 2.5, 3);

/** Cartridge i's frame, leaning th degrees (negative leans back) and lifted: u across, v up it, d through it (0 back, T front). */
function frame(i, th, lift) {
  const s = Math.sin(rad(th)), c = Math.cos(rad(th)), yc = i * G + T / 2;
  return {
    w: (u, v, d) => [u, yc + v * s + (d - T / 2) * c, lift + v * c - (d - T / 2) * s],
    faces: (q) => q.nu * V[0] + q.nv * (s * V[1] + c * V[2]) > 0,
  };
}

/** A slab of the outline `ring` from d0 to d1 in frame f: the hull of both faces, and the front face's crease where its edges turn toward us. */
function slab(P, f, ring, inner, d0, d1) {
  const at = (r, d) => r.map((q) => P(...f.w(q.u, q.v, d)));
  return { sil: poly(hull(at(ring, d0).concat(at(ring, d1)))), cr: open(at(run(inner, f.faces), d1)) };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value, act = -1;

  // Fitted to the bin with the back cartridge leaning back, the front one forward, and either end pulled.
  const C = Cam(45, 0.5, 1.95);
  fit(C, [[X0, Y0, 0], [X1, Y1, 0], [X1, Y0, 0], [X0, Y1, 0], [0, -19, 48], [W, Y1 + 9, 48], [0, 0, H + LIFT], [W, Y1 - 6, H + LIFT]], 200, 166);
  const P = proj(C);
  const g = mk("g", {}, svg);
  const path = (cls, parent, d = "") => mk("path", { d, class: cls }, parent);

  // The bin, far half: its body, the rim's inner edge, and the floor seam along the far walls.
  const outer = rrect(X0, Y0, X1, Y1, WR, 6), inner = rrect(X0 + WT, Y0 + WT, X1 - WT, Y1 - WT, WR - WT, 6);
  const nearOf = (q) => q.nu * V[0] + q.nv * V[1] > 0;
  path("sil", g, poly(hull(ringAt(P, outer, 0).concat(ringAt(P, outer, WH)))));
  path("nf", g, poly(ringAt(P, inner, WH)));
  path("nf lo", g, open(ringAt(P, run(inner, (q) => !nearOf(q)), 2)));

  const carts = [];
  for (let i = 0; i < N; i++) {
    const n = N - i, grp = mk("g", {}, g);
    const tab = { sil: path("sil", grp), cr: path("nf lo", grp) }, pins = path("nf lo", grp);
    const body = { sil: path("sil", grp), cr: path("nf lo", grp) };
    const grip = path("nf lo", grp), label = path("nf", grp), dots = [];
    for (let k = 0; k < 6; k++) dots.push(mk("circle", { r: 1.1, class: "dot " + (k === n - 1 ? "m" : "off") }, grp));
    carts.push({ n, tab, pins, body, grip, label, dots, a: tween(REST), z: tween(i === REST_A ? LIFT * 0.75 : 0) });
  }

  // The bin, near half: one opaque front from the rim's inner edge down to the floor, then its lines.
  const LR = (pts) => (pts[0][0] <= pts[pts.length - 1][0] ? pts : pts.slice().reverse());
  const iF = LR(ringAt(P, run(inner, nearOf), WH)), oT = LR(ringAt(P, run(outer, nearOf), WH)), oB = LR(ringAt(P, run(outer, nearOf), 0));
  path("fo", g, poly([...iF, oT[oT.length - 1], ...oB.slice().reverse(), oT[0]]));
  path("nf lo", g, open(oT));
  path("nf", g, open(iF));
  path("nf sil", g, open([oT[0], ...oB, oT[oT.length - 1]]));

  function draw(i, th, lift) {
    const cd = carts[i], f = frame(i, th, lift), p = (u, v, d = T) => P(...f.w(u, v, d));
    const tb = slab(P, f, TAB, TABI, 2, T - 2), bd = slab(P, f, BODY, BODYI, 0, T);
    cd.tab.sil.setAttribute("d", tb.sil); cd.tab.cr.setAttribute("d", tb.cr);
    cd.pins.setAttribute("d", [15, W / 2, W - 15].map((u) => seg(p(u, 0.4, T - 2), p(u, CE - 0.5, T - 2))).join(""));
    cd.body.sil.setAttribute("d", bd.sil); cd.body.cr.setAttribute("d", bd.cr);
    cd.grip.setAttribute("d", [H - 4, H - 7.2, H - 10.4].map((v) => seg(p(8, v), p(W - 8, v))).join(""));
    cd.label.setAttribute("d", poly(LABEL.map((q) => p(q.u, q.v))));
    cd.dots.forEach((el, k) => place(el, p(W - 20 + (k % 3) * 4, CE + 9 - Math.floor(k / 3) * 3.4 + 3.4)));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    carts.forEach((cd, i) => { draw(i, tval(cd.a, now), tval(cd.z, now)); if (!tdone(cd.a, now) || !tdone(cd.z, now)) moving = true; });
    return moving;
  });
  bag.add(B.unregister);

  /** Pulls cartridge a (-1 is the rest); the stagger spreads out from the one pulled, or the one let go. */
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : act;
    act = a;
    carts.forEach((cd, i) => {
      const delay = Math.abs(i - from) * stag, on = i === (a < 0 ? REST_A : a);
      tset(cd.a, a < 0 ? REST : i < a ? BACK : i > a ? FWD : 0, now, delay);
      tset(cd.z, a < 0 ? (i === REST_A ? LIFT * 0.75 : 0) : i === a ? LIFT : 0, now, delay);
      cd.body.sil.classList.toggle("hi", on); cd.tab.sil.classList.toggle("hi", on);
      cd.dots[cd.n - 1].classList.toggle("m", !on);
    });
    read.textContent = a < 0 ? "rest" : "cart " + String(N - a).padStart(2, "0");
    B.wake();
  }
  carts[REST_A].body.sil.classList.add("hi"); carts[REST_A].tab.sil.classList.add("hi");
  carts[REST_A].dots[carts[REST_A].n - 1].classList.remove("m");
  read.textContent = "rest";

  // Hit bands: oblique strips along the RESTING top edges. They never move, and nothing draws them.
  const top = (i) => P(W / 2, i * G + T / 2 + H * Math.sin(rad(REST)), H * Math.cos(rad(REST)));
  const c0 = top(0), c1 = top(1), d = [c1[0] - c0[0], c1[1] - c0[1]];
  const px0 = P(0, 0, 0), px1 = P(1, 0, 0), ex = [px1[0] - px0[0], px1[1] - px0[1]];
  const HALF = W / 2 + 6, det = d[0] * ex[1] - d[1] * ex[0];
  function hit([x, y]) {
    const qx = x - c0[0], qy = y - c0[1];
    const s = (qx * ex[1] - qy * ex[0]) / det, r = (d[0] * qy - d[1] * qx) / det;
    if (Math.abs(r) > HALF || s < -0.5 || s > N + 1) return -1;
    return clamp(Math.round(s), 0, N - 1);
  }

  bag.add(pointer(stage, { move: (pt) => setActive(hit(pt)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { stag = v; },
    destroy: bag.dispose,
  };
}

hairline({
  name: "cartridges",
  means: "A rental bin of game cartridges: the one under the pointer slides up out of the bin, and its neighbours lean away in turn.",
  rules: [1, 2, 9, 10],
  range: [0, 45, 90],
  tour: [[200, 149], [274, 111], [175, 161], null],
  mount,
});
