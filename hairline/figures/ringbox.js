/**
 * Ringbox: an engagement ring box. A rounded base with a cushion and a slit,
 * a ring standing in the slit with a stone on top, and a lid hinged along the
 * back edge. The pointer's distance to the box sets how far the lid opens, on
 * one spring: near is wide open, far is shut. At rest the lid stands half open
 * and the stone is bright. The slider is the widest opening, in degrees.
 *
 * The lid is a rounded slab turned about its hinge, so its silhouette is the
 * hull of its two faces' rings, and its crease sits on whichever face the
 * camera sees. Past the angle where that face turns, the lid goes behind.
 */
const {
  Cam, circ, clamp, facing, fit, hull, open, poly, prism, proj, rad, ringAt, rings, rrect, run, seg,
  spring, stepS, disposer, mk, pointer, put, register, solid,
} = HL;

const X0 = -26, X1 = 26, Y0 = -20, Y1 = 20, D = Y1 - Y0, H = 22, LT = 13, RB = 7, RIM = 3.5;
const REST = 55, ZC = H - 1, YS = 10, R = 9.5, BW = 2.3, BT = 3, CZ = ZC + R - 3;
const GZ = CZ + R + 2.8, NEAR = 40, FAR = 150;
/** Toward the viewer at Cam(45, 0.5): azimuth 45°, elevation 30°. */
const V = [Math.cos(rad(30)) * Math.SQRT1_2, Math.cos(rad(30)) * Math.SQRT1_2, 0.5];
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let maxA = value, near = false;

  const outerL = rrect(X0, 0, X1, D, RB, 6), innerL = rrect(X0 + 1.6, 1.6, X1 - 1.6, D - 1.6, RB - 1.6, 6);
  const lining = rrect(X0 + 5, 5, X1 - 5, D - 5, RB - 3, 6);
  /** A point of the lid, local (u along the hinge, v away from it, h through it), turned th degrees. */
  const lidPt = (th, u, v, h) => {
    const c = Math.cos(rad(th)), s = Math.sin(rad(th));
    return [u, Y0 + v * c - h * s, H + v * s + h * c];
  };

  // Fitted to the base with the lid shut and with it at the slider's widest.
  const C = Cam(45, 0.5, 2.75), ext = [];
  for (const th of [0, 120]) for (const u of [X0, X1]) for (const v of [0, D]) for (const h of [0, LT]) ext.push(lidPt(th, u, v, h));
  fit(C, ext.concat([[X0, Y1, 0], [X1, Y1, 0], [X1, Y0, 0]]), 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const lidG = mk("g", {}, g), baseG = mk("g", {}, g), ringG = mk("g", {}, g);

  // the base: a rounded cube, its rim, the cushion's seam along the far walls, the slit
  const [br, bi] = rings(X0, Y0, X1, Y1, RB, 1.4);
  put(solid(baseG), prism(P, front, br, bi, 0, H));
  const hole = rrect(X0 + RIM, Y0 + RIM, X1 - RIM, Y1 - RIM, RB - RIM, 6);
  mk("path", { d: poly(ringAt(P, hole, H)), class: "nf" }, baseG);
  mk("path", { d: open(ringAt(P, run(hole, (q) => !front(q)), ZC)), class: "nf lo" }, baseG);
  mk("path", { d: seg(P(X0 + RIM + 1, YS, ZC), P(X1 - RIM - 1, YS, ZC)), class: "nf lo" }, baseG);

  // the ring: a band standing in the slit, cut where it sinks into the cushion
  const arc = (r, yo) => {
    const a0 = Math.asin(clamp((ZC - CZ) / r, -1, 1)), pts = [];
    for (let k = 0; k <= 28; k++) { const a = a0 + ((Math.PI - 2 * a0) * k) / 28; pts.push(P(r * Math.cos(a), YS + yo, CZ + r * Math.sin(a))); }
    return pts;
  };
  mk("path", { d: open(arc(R - BW, -BT / 2)), class: "nf lo" }, ringG);
  const outer = hull(arc(R, BT / 2).concat(arc(R, -BT / 2)));
  let inner = arc(R - BW, BT / 2);
  if (Math.sign(area(inner)) === Math.sign(area(outer))) inner = inner.reverse();
  mk("path", { d: poly(outer) + poly(inner), class: "sil" }, ringG);

  // the stone: a girdle, a faceted table above it, a point below, set on top of the band
  const gird = circ(5.6, 16), table = circ(3.2, 8);
  const gp = (q, z) => P(q.u, YS + q.v, z);
  const stone = solid(ringG);
  put(stone, {
    sil: poly(hull(gird.map((q) => gp(q, GZ)).concat(table.map((q) => gp(q, GZ + 2.8)), [P(0, YS, GZ - 4.8)]))),
    crease: poly(table.map((q) => gp(q, GZ + 2.8))),
  });
  mk("path", { d: open(run(circ(5, 16), front).map((q) => gp(q, GZ))), class: "nf lo" }, stone.g);

  // the lid
  const lid = solid(lidG), lin = mk("path", { class: "nf lo" }, lid.g);
  let onTop = null, drawn = NaN;
  function drawLid(th) {
    const c = Math.cos(rad(th)), s = Math.sin(rad(th));
    const at = (ring, h) => ring.map((q) => P(...lidPt(th, q.u, q.v, h)));
    const topSeen = -V[1] * s + V[2] * c > 0;
    const side = (q) => V[0] * q.nu + V[1] * q.nv * c + V[2] * q.nv * s > 0;
    put(lid, { sil: poly(hull(at(outerL, 0).concat(at(outerL, LT)))), crease: open(at(run(innerL, side), topSeen ? LT : 0)) });
    lin.setAttribute("d", topSeen ? "" : poly(at(lining, 1.2)));
    // the lid covers the box while the camera sees its top, and stands behind it once it sees the inside
    if (topSeen !== onTop) { onTop = topSeen; if (topSeen) ringG.after(lidG); else baseG.before(lidG); }
  }

  const sp = spring(REST);
  const B = register(stage, (dt) => {
    const m = stepS(sp, dt), th = clamp(sp.x, 0, 125);
    if (th !== drawn) { drawn = th; drawLid(th); }
    return m;
  });
  bag.add(B.unregister);

  // nearness is measured to a fixed spine, from the box's top up through where the open lid stands
  const c0 = P(0, 0, H), c1 = P(0, Y0, H + 0.8 * D), cd = [c1[0] - c0[0], c1[1] - c0[1]], cl = cd[0] ** 2 + cd[1] ** 2;
  const dist = (p) => {
    const t = clamp(((p[0] - c0[0]) * cd[0] + (p[1] - c0[1]) * cd[1]) / cl, 0, 1);
    return Math.hypot(p[0] - c0[0] - t * cd[0], p[1] - c0[1] - t * cd[1]);
  };
  let last = null;
  function aim(p) {
    last = p;
    near = !!p;
    if (!p) { sp.t = REST; read.textContent = "rest"; }
    else {
      const f = clamp((FAR - dist(p)) / (FAR - NEAR), 0, 1);
      sp.t = maxA * f;
      read.textContent = sp.t < 4 ? "shut" : `lid ${Math.round(sp.t / 5) * 5}°`;
    }
    lid.sil.classList.toggle("hi", near);
    stone.sil.classList.toggle("hi", !near);
    B.wake();
  }
  aim(null);

  bag.add(pointer(stage, { move: (p) => aim(p), leave: () => aim(null) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { maxA = v; if (last) aim(last); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "ringbox",
  means: "A ring box whose lid opens wider the nearer the pointer comes, showing the ring standing in its cushion.",
  rules: [1, 3, 5, 6],
  range: [75, 100, 120],
  tour: [[55, 235], [185, 175], [360, 50], null],
  mount,
});
