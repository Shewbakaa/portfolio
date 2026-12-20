/**
 * Kennels: three dog kennels of different sizes on a lawn, each with a pitched
 * roof, an arched doorway and a food bowl out front. The pointer picks a
 * kennel; its door flap, hinged at the top of the arch, swings out and up on
 * the 700ms tween, and the other flaps fall shut, staggered out from it. At
 * rest one flap is ajar. The slider is how far the flap swings, in degrees.
 *
 * The pattern: discrete items, a hit test on the kennels' rest centres along
 * the row, one bright edge on the flap that answers.
 */
const {
  Cam, circ, facing, fillet, fit, hull, open, poly, proj, rad, rings, ringAt, rrect, run,
  prism, put, solid, tdone, tset, tval, tween, disposer, mk, pointer, register,
} = HL;

const SC = [0.8, 1, 0.68], W = 28, DP = 30, WH = 15, RISE = 16, OV = 3, OVF = 1.5, GAPX = 11, F = 32;
const DW = 13.5, DH = 12.4, AJAR = 30, REST = 1;

/** An arched doorway in the front face, as [x, z] points from its bottom-left round to its bottom-right. */
function arch(cx, w, h) {
  const r = w / 2, zs = h - r, pts = [[cx - r, 0]];
  for (let k = 0; k <= 10; k++) { const a = Math.PI * (1 - k / 10); pts.push([cx + r * Math.cos(a), zs + r * Math.sin(a)]); }
  pts.push([cx + r, 0]);
  return pts;
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let open1 = value;

  // The row along x, fronts on one line at y = F, each kennel sized by SC.
  let x = 0;
  const ks = SC.map((s) => { const k = { s, x0: x, x1: x + W * s, cx: x + (W * s) / 2 }; x += W * s + GAPX; return k; });
  const X1 = x - GAPX;

  const C = Cam(45, 0.5, 2.62);
  fit(C, [[-7, F - DP - 7, -5], [X1 + 7, F + 22, -5], [X1 + 7, F - DP - 7, -5], [-7, F + 22, -5], [ks[1].cx, F, WH + RISE]], 200, 168);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);
  const path = (d, cls, parent = g) => mk("path", { d, class: cls }, parent);

  // The lawn.
  const [lr, li] = rings(-7, F - DP - 7, X1 + 7, F + 22, 12, 2.2);
  put(solid(g), prism(P, front, lr, li, -5, 0));

  ks.forEach((k, i) => {
    const s = k.s, y0 = F - DP * s, wh = WH * s, top = wh + RISE * s;
    // the body
    const [br, bi] = rings(k.x0, y0, k.x1, F, 2.2 * s, 1);
    put(solid(g), prism(P, front, br, bi, 0, wh));
    // the arched doorway on its front face
    path(open(arch(k.cx, DW * s, DH * s).map(([u, z]) => P(u, F, z))), "nf");
    // the bowl, squat and round, wider at its rim, with the inner rim showing
    const by = F + 15 * s + 3, at = (ring, z) => ringAt(P, ring.map((q) => ({ ...q, u: q.u + k.cx, v: q.v + by })), z);
    const foot = circ(3.8 * s + 0.8, 16), rim = circ(5.4 * s + 1, 16), lip = circ(4.4 * s + 0.6, 16);
    path(poly(hull(at(foot, 0).concat(at(rim, 3.4 * s + 0.6)))), "sil");
    path(poly(at(lip, 3.4 * s + 0.6)), "nf");
    // the flap, a thin arched plate hinged at the top of the arch
    const shape = fillet(arch(k.cx, DW * s - 1.8, DH * s - 0.9), [1.2, ...Array(11).fill(0.3), 1.2]);
    k.zh = DH * s - 0.9; k.shape = shape;
    k.back = path("", "lo"); k.face = path("", "sil");
    k.a = tween(i === REST ? AJAR : 0); k.drawn = NaN;
    // the roof: a fascia round the eaves, rising to a ridge that runs front to back (rule 09: top narrower than foot)
    const ov = OV * s, fy = F + OVF * s, eave = rrect(k.x0 - ov, y0 - ov, k.x1 + ov, fy, 1.6, 4), ridge = rrect(k.cx - 1, y0 - ov, k.cx + 1, fy, 0.9, 4);
    path(poly(hull(ringAt(P, eave, wh - 1.6 * s).concat(ringAt(P, eave, wh), ringAt(P, ridge, top)))), "sil");
    path(open(ringAt(P, run(eave, front), wh)), "nf lo");
    path(open([P(k.x0 - ov + 0.6, fy, wh), P(k.cx, fy, top - 0.4), P(k.x1 + ov - 0.6, fy, wh)]), "nf");
    k.mid = P(k.cx, F - (DP * s) / 2, wh)[0];
  });

  function drawFlap(k, th) {
    if (th === k.drawn) return;
    k.drawn = th;
    const sn = Math.sin(rad(th)), cs = Math.cos(rad(th));
    const at = (t) => k.shape.map(([u, z]) => { const d = k.zh - z; return P(u, F + 0.9 + d * sn - t * cs, k.zh - d * cs - t * sn); });
    k.back.setAttribute("d", poly(at(1)));
    k.face.setAttribute("d", poly(at(0)));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const k of ks) { drawFlap(k, tval(k.a, now)); if (!tdone(k.a, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  let act = null;
  /** Opens kennel a's flap (-1 for rest: one flap ajar); the others shut, staggered out from it. */
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : REST;
    act = a;
    ks.forEach((k, i) => {
      const th = a < 0 ? (i === REST ? AJAR : 0) : i === a ? open1 : 0;
      tset(k.a, th, now, Math.abs(i - from) * 45);
      k.face.classList.toggle("hi", i === (a < 0 ? REST : a));
    });
    read.textContent = a < 0 ? "rest" : `pup ${a + 1}`;
    B.wake();
  }
  setActive(-1);

  // The kennel whose rest centre is nearest the pointer along the screen's x: the row never moves.
  const pick = (p) => ks.reduce((b, k, i) => (Math.abs(k.mid - p[0]) < Math.abs(ks[b].mid - p[0]) ? i : b), 0);
  bag.add(pointer(stage, { move: (p) => setActive(pick(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { open1 = v; if (act >= 0) { tset(ks[act].a, v, performance.now(), 0); B.wake(); } },
    destroy: bag.dispose,
  };
}

hairline({
  name: "kennels",
  means: "Three kennels on a lawn: the pointer picks one and its door flap swings open, while the others fall shut.",
  rules: [1, 2, 5, 9],
  range: [40, 70, 95],
  tour: [[150, 125], [206, 140], [266, 168], null],
  mount,
});
