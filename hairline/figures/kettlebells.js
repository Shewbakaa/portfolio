/**
 * Kettlebells: five bells graded 8 to 24 kg on a low rubber mat. Each is a
 * lathe of rings with a flat base, and an arched handle with an open window,
 * standing broadside to the viewer. The pointer picks a bell; it is hoisted
 * on the 700ms curve, and its neighbours rock away from it, staggered by
 * distance. At rest the 16 kg sits a little raised and bright. The slider is
 * the lift.
 *
 * Hit test: the bell whose rest centre is nearest the pointer's screen x,
 * inside a zone fixed at mount, so a rising or rocking bell never moves it.
 */
const {
  Cam, circ, clamp, fillet, fit, hull, open, poly, proj, rad, rings, prism, facing, seg,
  tdone, tset, tval, tween, disposer, mk, pointer, put, register, solid,
} = HL;

const KG = [8, 12, 16, 20, 24], GAP = 6, LMAX = 24, REST = 5, ROCK = 7, STEP = 50, MID = 2;
// The bell's profile, [height, radius] in units of its R: a flat base, a full belly, a shoulder.
const PRO = [[0, 0.6], [0.1, 0.78], [0.35, 0.96], [0.62, 1], [0.9, 0.95], [1.15, 0.82], [1.36, 0.6], [1.5, 0.3], [1.54, 0]];
const RINGS = PRO.map(([, r]) => circ(Math.max(r, 0.01), 36));

/** Ray-cast point in polygon, screen points. */
function inside([x, y], pg) {
  let c = false;
  for (let i = 0, j = pg.length - 1; i < pg.length; j = i++) {
    const [xi, yi] = pg[i], [xj, yj] = pg[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** The handle's outline in its own plane (u across, w up), in units of R: an arch with a window. */
function handle() {
  const ao = 0.62, ai = 0.42, w0 = 1.15, wf = 1.62, top = 2.42, t = 0.22;
  const pts = fillet(
    [[-ao - 0.14, w0], [-ao, wf], [-ao, top], [ao, top], [ao, wf], [ao + 0.14, w0],
      [ai, w0], [ai, top - t], [-ai, top - t], [-ai, w0]],
    [0.02, 0.3, 0.42, 0.42, 0.3, 0.02, 0.02, 0.2, 0.2, 0.02],
  );
  return { pts, outer: pts.slice(0, 30), inner: pts.slice(30) };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value, act = -1;
  const R = KG.map((k) => 5.8 * Math.sqrt(k / 8)), X = [];
  R.forEach((r, i) => X.push(i ? X[i - 1] + R[i - 1] + GAP + r : 0));
  const MX0 = -R[0] - 7, MX1 = X[4] + R[4] + 7, MY = 14, PB = 4;

  const C = Cam(45, 0.5, 2.6);
  const box = [[MX0, -MY, -PB], [MX1, MY, -PB], [MX1, -MY, 0], [MX0, MY, -PB]];
  R.forEach((r, i) => box.push([X[i], 0, 2.42 * r + LMAX]));
  fit(C, box, 200, 166);
  const P = proj(C), front = facing(C), H = handle(), S2 = Math.SQRT1_2;

  const g = mk("g", {}, svg);
  const [mr, mi] = rings(MX0, -MY, MX1, MY, 7, 1.8);
  put(solid(g), prism(P, front, mr, mi, -PB, 0));

  /** Bell i's world point (u, v, h) after its lift z and its rock th degrees, about the base edge it leans toward. */
  const at = (i, z, th) => {
    const s = Math.sin(rad(th)), c = Math.cos(rad(th)), px = X[i] + (th < 0 ? -0.6 : 0.6) * R[i];
    return (u, v, h) => { const dx = X[i] + u - px; return P(px + dx * c + h * s, v, z + h * c - dx * s); };
  };

  const bells = R.map((r, i) => {
    const grp = mk("g", {}, g);
    // a dashed footprint on the mat while it is off it, then the handle: the dome covers its horns' feet
    const guide = mk("path", { class: "dash nf" }, grp);
    const fill = mk("path", { class: "fo" }, grp), line = mk("path", { class: "nf sil" }, grp);
    const body = mk("path", { class: "sil" }, grp);
    return { r, guide, body, fill, line, z: tween(i === MID ? REST : 0), a: tween(0), drawn: "" };
  });

  function draw(i, z, th) {
    const b = bells[i], key = z.toFixed(2) + "," + th.toFixed(2);
    if (key === b.drawn) return;
    b.drawn = key;
    const w = at(i, z, th), r = b.r, pts = [];
    PRO.forEach(([h], k) => RINGS[k].forEach((q) => pts.push(w(q.u * r, q.v * r, h * r))));
    b.body.setAttribute("d", poly(hull(pts)));
    let gd = "";
    if (z > 0.6) {
      const w0 = at(i, 0, 0), lo = RINGS[0].map((q) => w0(q.u * r, q.v * r, 0));
      const up = RINGS[0].map((q) => w(q.u * r, q.v * r, 0));
      const L = lo.reduce((a, p, k) => (p[0] < lo[a][0] ? k : a), 0), Rt = lo.reduce((a, p, k) => (p[0] > lo[a][0] ? k : a), 0);
      gd = poly(lo) + seg(up[L], lo[L]) + seg(up[Rt], lo[Rt]);
    }
    b.guide.setAttribute("d", gd);
    const hp = (list) => list.map(([u, ww]) => w(u * r * S2, -u * r * S2, ww * r));
    b.fill.setAttribute("d", poly(hp(H.pts)));
    b.line.setAttribute("d", open(hp(H.outer)) + open(hp(H.inner)));
  }

  // hit: nearest rest centre by screen x, inside a zone fixed at mount
  const cx = R.map((r, i) => P(X[i], 0, r)[0]);
  const zone = hull(R.flatMap((r, i) => [P(X[i] - r, 0, 0), P(X[i] + r, 0, 0), P(X[i], -r, 2.5 * r + LMAX), P(X[i], r, 0)])
    .concat([P(MX0, -MY, 0), P(MX1, -MY, 0), P(MX1, MY, -PB), P(MX0, MY, -PB)]));
  function hit(p) {
    if (!inside(p, zone)) return -1;
    let best = 0;
    cx.forEach((x, i) => { if (Math.abs(x - p[0]) < Math.abs(cx[best] - p[0])) best = i; });
    return best;
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    bells.forEach((b, i) => {
      draw(i, tval(b.z, now), tval(b.a, now));
      if (!tdone(b.z, now) || !tdone(b.a, now)) moving = true;
    });
    return moving;
  });
  bag.add(B.unregister);

  function setActive(a, force) {
    if (a === act && !force) return;
    const now = performance.now(), from = a >= 0 ? a : act >= 0 ? act : MID;
    act = a;
    bells.forEach((b, i) => {
      const d = Math.abs(i - from), delay = d * STEP;
      const rock = a < 0 || i === a ? 0 : Math.sign(i - a) * ROCK * Math.pow(0.55, Math.abs(i - a) - 1);
      tset(b.z, a < 0 ? (i === MID ? REST : 0) : i === a ? clamp(lift, 0, LMAX) : 0, now, delay);
      tset(b.a, rock, now, delay);
      const on = a < 0 ? i === MID : i === a;
      b.body.classList.toggle("hi", on); b.line.classList.toggle("hi", on);
    });
    read.textContent = a < 0 ? "rest" : KG[a] + " kg";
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
  name: "kettlebells",
  means: "Five kettlebells on a mat, light to heavy: the one under the pointer is hoisted, and its neighbours rock away.",
  rules: [1, 2, 3, 5],
  range: [8, 16, 24],
  tour: [[114, 134], [278, 206], [149, 150], null],
  mount,
});
