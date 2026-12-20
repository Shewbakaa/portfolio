/**
 * Toolbox: a cantilever toolbox. A deep base with a fixed handle arching over
 * it, and two tiers of trays split down the middle, each tray carried on
 * parallel arms pivoted on the base's end wall. The pointer's height sets how
 * far the box is open, on one spring: the arms swing over, the trays rise,
 * step out and settle, the upper tier twice as far. At rest it is slightly
 * open and the top tray's rim is bright. The slider is the widest opening.
 *
 * The arms are straight links, so every tray moves along an arc of its own
 * radius and stays level: tier k rides k lengths out, and the arms stop short
 * of their mirror pose, so the upper tier ends higher than it started. Paint
 * goes from the far trays to the near ones; the arms on the end wall go last.
 */
const {
  Cam, clamp, fillet, fit, hull, poly, proj, ringAt, rings, seg,
  spring, stepS, disposer, mk, place, pointer, register,
} = HL;

const X0 = -26, X1 = 26, HW = 20, HB = 24, T = 9, WT = 1.6, R = 4, ST = 9, RISE = 9, SWING = 10 * Math.PI / 180;
const TC = Math.atan2(ST, RISE), LK = Math.hypot(ST, RISE), HT = HB + 2 * T, XA = X1 + 1;
const REST = 0.4, BOT = 272, TOP = 112;
/** How far tier k (1 or 2) on side s (±1) has moved at opening o: [dy, dz]. */
const disp = (k, s, o) => {
  const th = -TC + (TC + SWING) * o;
  return [s * k * LK * (Math.sin(th) + Math.sin(TC)), k * LK * (Math.cos(th) - Math.cos(TC))];
};

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let most = value, act = false;

  const C = Cam(45, 0.5, 2.6), ext = [];
  for (const x of [X0, X1]) for (const s of [-1, 1]) {
    ext.push([x, s * HW, 0], [x, 0, HT + 12]);
    for (const o of [0.5, 1]) { const [dy, dz] = disp(2, s, o); ext.push([x, s * HW + dy, HT + dz]); }
  }
  fit(C, ext, 200, 166);
  const P = proj(C);
  const g = mk("g", {}, svg);

  /** An open-topped rounded box: its body and the rim's inner edge; its floor is hidden by its own near walls. */
  function bin(parent, y0, y1, z0, z1, dividers) {
    const [ring, inner] = rings(X0, y0, X1, y1, R, WT);
    const el = { body: mk("path", { class: "sil" }, parent), rim: mk("path", { class: "nf" }, parent) };
    if (dividers) el.div = mk("path", { class: "nf" }, parent);
    el.draw = (dy, dz) => {
      const Q = (x, y, z) => P(x, y + dy, z + dz);
      el.body.setAttribute("d", poly(hull(ringAt(Q, ring, z0).concat(ringAt(Q, ring, z1)))));
      el.rim.setAttribute("d", poly(ringAt(Q, inner, z1)));
      if (dividers) el.div.setAttribute("d", [-9, 9].map((x) => seg(Q(x, y0 + WT, z1), Q(x, y1 - WT, z1))).join(""));
      return Q;
    };
    return el;
  }

  // the base
  bin(g, -HW, HW, 0, HB, false).draw(0, 0);

  // the trays, far side first; tier 2 over tier 1
  const trays = [];
  const tray = (s, k) => {
    const grp = mk("g", {}, g);
    const b = bin(grp, s > 0 ? 1.6 : -HW, s > 0 ? HW : -1.6, HB + (k - 1) * T, HB + k * T, true);
    trays.push({ s, k, b, grp });
    return b;
  };
  tray(-1, 1); tray(-1, 2);

  // the handle: a flat arch on the end walls, a plate with a second line for its thickness
  const arch = fillet([[X0 + 1, HB], [X0 + 1, HT + 12], [X1 - 1, HT + 12], [X1 - 1, HB], [X1 - 4.6, HB], [X1 - 4.6, HT + 8], [X0 + 4.6, HT + 8], [X0 + 4.6, HB]],
    [0.5, 4, 4, 0.5, 0.5, 1.5, 1.5, 0.5]);
  mk("path", { d: poly(arch.map((p) => P(p[0], -1.1, p[1]))), class: "lo" }, g);
  const handle = mk("path", { d: poly(arch.map((p) => P(p[0], 1.1, p[1]))), class: "sil" }, g);

  tray(1, 1); const top = tray(1, 2);
  // the arms on the near end wall, two parallel links a side: nothing else reaches past that wall, so they go last
  const arms = () => [0, 1].map(() => mk("path", { class: "sil" }, g));
  const farArms = arms(), nearArms = arms();
  const screws = [0, 1, 2].map(() => mk("circle", { r: 1.4, class: "dot" }, top.div.parentNode));

  function drawArms(els, s, o) {
    const th = -TC + (TC + SWING) * o, d = [s * Math.sin(th), Math.cos(th)], n = [d[1] * 1.4, -d[0] * 1.4];
    [18.5, 14].forEach((py, i) => {
      const p = [s * py, HB + T / 2 - RISE], e = [p[0] + 2 * LK * d[0], p[1] + 2 * LK * d[1]];
      const pts = fillet([[p[0] + n[0], p[1] + n[1]], [e[0] + n[0], e[1] + n[1]], [e[0] - n[0], e[1] - n[1]], [p[0] - n[0], p[1] - n[1]]], [1.4, 1.4, 1.4, 1.4], 3);
      els[i].setAttribute("d", poly(pts.map((q) => P(XA, q[0], q[1]))));
    });
  }

  let drawn = NaN;
  function draw(o) {
    if (o === drawn) return;
    drawn = o;
    for (const t of trays) {
      const Q = t.b.draw(...disp(t.k, t.s, o));
      if (t.b === top) screws.forEach((el, i) => place(el, Q([-21, -18.5, -3][i], 1.6 + WT + [3.5, 2, 3][i], HB + T + 1.4)));
    }
    drawArms(farArms, -1, o); drawArms(nearArms, 1, o);
  }

  const sp = spring(REST);
  const B = register(stage, (dt) => { const m = stepS(sp, dt); draw(clamp(sp.x, 0, 1)); return m; });
  bag.add(B.unregister);

  let last = null;
  function aim(p) {
    last = p; act = !!p;
    sp.t = p ? most * clamp((BOT - p[1]) / (BOT - TOP), 0, 1) : REST;
    const shut = sp.t < 0.04;
    read.textContent = !act ? "rest" : shut ? "shut" : `open ${Math.round(sp.t * 20) * 5}%`;
    top.body.classList.toggle("hi", !shut);
    handle.classList.toggle("hi", shut);
    screws.forEach((el) => el.setAttribute("class", shut ? "dot m" : "dot"));
    B.wake();
  }
  aim(null);

  bag.add(pointer(stage, { move: aim, leave: () => aim(null) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { most = v; if (last) aim(last); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "toolbox",
  means: "A cantilever toolbox: raise the pointer and its trays swing up and out on their arms, the upper tier furthest.",
  rules: [3, 5, 6, 9],
  range: [0.6, 0.85, 1],
  tour: [[196, 100], [200, 288], [205, 159], null],
  mount,
});
