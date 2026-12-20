/**
 * Gifts: three wrapped boxes on a plinth, a tall one, a wide flat one and a
 * cube. Each has a lid with a slight overhang, a ribbon crossing over it and
 * down the sides, and a bow of two loops. The pointer picks a gift: its lid
 * hops up and tilts open on the 700ms curve, and a tent-folded slip rises
 * inside, the secret. At rest the cube's lid sits ajar and bright. The slider
 * is how high the lid lifts.
 *
 * Hit test: each gift's closed silhouette first, front to back, then its lid
 * at full lift, all fixed at mount, so an opening lid never moves its target.
 */
const {
  Cam, clamp, facing, fillet, fit, hull, open, poly, prism, proj, rad, ringAt, rings, rrect, run, seg,
  tdone, tset, tval, tween, disposer, mk, pointer, put, register, solid,
} = HL;

// [x0, y0, x1, y1, height], back to front: tall, wide and flat, cube
const BOX = [[18, 10, 40, 32, 34], [8, 42, 50, 70, 13], [56, 38, 80, 62, 24]];
const OV = 1.4, LH = 5, BAND = 1.6, LMAX = 20, REST = 4, TPU = 1.1, HOP = 0.75, CH = 11, STEP = 50, CUBE = 2;
const LOOP = fillet([[0.8, 0.4], [6.5, 6.6], [8.2, 2.4]], [0.4, 2.8, 2]);
const HOLE = fillet([[2.6, 1.5], [6, 4.9], [6.8, 2.7]], [0.3, 1.1, 0.9]);

/** Ray-cast point in polygon, screen points. */
function inside([x, y], pg) {
  let c = false;
  for (let i = 0, j = pg.length - 1; i < pg.length; j = i++) {
    const [xi, yi] = pg[i], [xj, yj] = pg[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function gift(P, front, g, [x0, y0, x1, y1, h]) {
  const xc = (x0 + x1) / 2, yc = (y0 + y1) / 2, bs = clamp(Math.min(x1 - x0, y1 - y0) / 24, 0.8, 1.1);
  const [ring] = rings(x0, y0, x1, y1, 1.6, 1), hole = rrect(x0 + 1.2, y0 + 1.2, x1 - 1.2, y1 - 1.2, 0.8, 3);
  const [lr, li] = rings(x0 - OV, y0 - OV, x1 + OV, y1 + OV, 2, 1);
  const L0 = h - LH + 1, py = y0 - OV;
  // the open box, painted back to front: body, opening, the slip, the near walls over the slip's foot, ribbons
  const oT = ringAt(P, run(ring, front), h), oB = ringAt(P, run(ring, front), 0);
  mk("path", { d: poly(hull(ringAt(P, ring, 0).concat(ringAt(P, ring, h)))), class: "sil" }, g);
  mk("path", { d: poly(ringAt(P, hole, h)), class: "nf lo" }, g);
  // tissue fills the box to just under the rim: its far edge shows inside the opening
  const tissue = mk("path", { d: open(ringAt(P, run(hole, (q) => !front(q)), h - 2)), class: "nf lo" }, g);
  const card = mk("path", { class: "sil" }, g), fold = mk("path", { class: "nf lo" }, g);
  mk("path", { d: poly(oT.concat(oB.slice().reverse())), class: "fo" }, g);
  mk("path", { d: open(oT) , class: "nf" }, g);
  mk("path", { d: open([oT[0], ...oB, oT[oT.length - 1]]), class: "nf sil" }, g);
  const bandY = [-1, 1].map((s) => seg(P(xc + s * BAND, y1, 0), P(xc + s * BAND, y1, h))).join("");
  const bandX = [-1, 1].map((s) => seg(P(x1, yc + s * BAND, 0), P(x1, yc + s * BAND, h))).join("");
  mk("path", { d: bandY + bandX, class: "nf" }, g);
  // the lid, with its ribbon and bow, drawn through T: lifted by L, hopped back and tilted about its back edge.
  // Closed it is painted last; once clear of the rim it moves to just after the tissue, so the slip covers it.
  const lg = mk("g", {}, g), lid = solid(lg), ribbon = mk("path", { class: "nf" }, lg), bow = mk("g", {}, lg);
  let up = false;
  const loops = [-1, 1].map(() => [mk("path", {}, bow), mk("path", { class: "nf lo" }, bow)]);
  const cl = Math.min(16, x1 - x0 - 7);

  const T = (L) => {
    const th = rad(L * TPU), s = Math.sin(th), c = Math.cos(th);
    return (x, y, z) => { const dy = y - py, dz = z - L0; return P(x, py + dy * c - dz * s - L * HOP, L0 + dz * c + dy * s + L); };
  };
  const lidPts = (L) => { const t = T(L); return lr.map((q) => t(q.u, q.v, L0)).concat(lr.map((q) => t(q.u, q.v, h + 1))); };
  const draw = (L) => {
    if (L > LH - 0.5 !== up) { up = !up; if (up) tissue.after(lg); else g.append(lg); }
    const t = T(L), top = h + 1, X0 = x0 - OV, X1 = x1 + OV, Y0 = y0 - OV, Y1 = y1 + OV;
    put(lid, {
      sil: poly(hull(lidPts(L))),
      crease: open(run(li, front).map((q) => t(q.u, q.v, top))),
    });
    let d = "";
    for (const s of [-1, 1]) {
      d += seg(t(X0 + 1, yc + s * BAND, top), t(X1 - 1, yc + s * BAND, top)) + seg(t(xc + s * BAND, Y0 + 1, top), t(xc + s * BAND, Y1 - 1, top));
      d += seg(t(xc + s * BAND, Y1, top), t(xc + s * BAND, Y1, L0)) + seg(t(X1, yc + s * BAND, top), t(X1, yc + s * BAND, L0));
    }
    ribbon.setAttribute("d", d);
    // the bow: two loops standing broadside to the viewer, meeting over the ribbon's crossing
    const k = Math.SQRT1_2 * bs;
    loops.forEach(([o, i], n) => {
      const sg = n ? 1 : -1, m = (pts) => pts.map(([u, v]) => t(xc + sg * u * k, yc - sg * u * k, top + v * bs));
      o.setAttribute("d", poly(m(LOOP))); i.setAttribute("d", poly(m(HOLE)));
    });
    // the slip, folded into a tent, rising out of the tissue once the lid clears the rim; drawn from the tissue up
    const zt = h - 2, zr = Math.min(zt + Math.max(0, L - 6) * 1.25, zt + CH), sp = (3.6 * (zr - zt)) / CH;
    if (zr - zt < 0.4) { card.setAttribute("d", ""); fold.setAttribute("d", ""); return; }
    const pts = [[-1, -1, zt], [1, -1, zt], [1, 1, zt], [-1, 1, zt], [-1, 0, zr], [1, 0, zr]].map(([u, v, z]) => P(xc + (u * cl) / 2, yc + v * sp, z));
    card.setAttribute("d", poly(hull(pts)));
    fold.setAttribute("d", seg(pts[5], pts[2]));
  };
  const rest = hull(ringAt(P, ring, 0).concat(lidPts(0))), lifted = hull(lidPts(LMAX).concat(ringAt(P, ring, h)));
  return { draw, rest, lifted, lit: [lid.sil, card] };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value, act = -1;
  const C = Cam(45, 0.5, 2.05);
  fit(C, [[-4, -4, -5], [88, 80, -5], [88, -4, 0], [-4, 80, -5], [10, 10, 34 + LMAX + 14], [50, 30, 34 + LMAX + 14]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [pr, pi] = rings(-4, -4, 88, 80, 10, 2.2);
  put(solid(g), prism(P, front, pr, pi, -5, 0));
  const gifts = BOX.map((b, i) => ({ ...gift(P, front, mk("g", {}, g), b), tw: tween(i === CUBE ? REST : 0), drawn: NaN }));

  function hit(p) {
    for (let i = gifts.length - 1; i >= 0; i--) if (inside(p, gifts[i].rest)) return i;
    for (let i = gifts.length - 1; i >= 0; i--) if (inside(p, gifts[i].lifted)) return i;
    return -1;
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const gf of gifts) {
      const L = tval(gf.tw, now);
      if (L !== gf.drawn) { gf.drawn = L; gf.draw(L); }
      if (!tdone(gf.tw, now)) moving = true;
    }
    return moving;
  });
  bag.add(B.unregister);

  function setActive(a, force) {
    if (a === act && !force) return;
    const now = performance.now(), from = a >= 0 ? a : act >= 0 ? act : CUBE;
    act = a;
    gifts.forEach((gf, i) => {
      tset(gf.tw, a < 0 ? (i === CUBE ? REST : 0) : i === a ? clamp(lift, 0, LMAX) : 0, now, Math.abs(i - from) * STEP);
      const on = a < 0 ? i === CUBE : i === a;
      gf.lit.forEach((el) => el.classList.toggle("hi", on));
    });
    read.textContent = a < 0 ? "rest" : "gift " + (a + 1);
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
  name: "gifts",
  means: "Three wrapped gifts: the lid under the pointer hops open, and a folded slip, the secret, rises inside.",
  rules: [1, 4, 5, 6],
  range: [8, 14, 20],
  tour: [[155, 191], [206, 130], [222, 195], null],
  mount,
});
