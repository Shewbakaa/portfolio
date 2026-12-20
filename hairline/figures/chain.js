/**
 * Chain: four small houses, each on its own cube block, the blocks in a gentle
 * diagonal and joined by pairs of interlocked links. The pointer picks a
 * block; it rises, and every block after it in the chain rises in turn, less
 * the further away, staggered by distance. At rest the newest block, the last,
 * sits slightly raised and bright. Dashed drops show how far a block has left
 * the ground. The slider is the stagger, in ms.
 *
 * The pattern: discrete items, tweens, a stagger and a falloff by distance,
 * and a hit test on the blocks' rest centres along the row.
 */
const {
  Cam, extremes, fit, hull, open, poly, prism, proj, facing, rings, ringAt, rrect, run, seg,
  tdone, tset, tval, tween, disposer, mk, place, pointer, put, register, solid,
} = HL;

const N = 4, B = 11, BH = 20, SX = 43, SY = -12, LIFT = 15, RLIFT = 5, FALL = 0.62;
const at = (i) => [i * SX, i * SY];

/** A link: a flat stadium ring from s0 to s1 (half-height h, band th), mapped into the world by w(s, t). */
function link(P, w, s0, s1, h, th) {
  const o = rrect(s0, -h, s1, h, h, 5), n = rrect(s0 + th, -h + th, s1 - th, h - th, h - th, 5);
  const pr = (ring) => ring.map((q) => P(...w(q.u, q.v)));
  return { o, n, pr, full: poly(pr(o)) + poly(pr(n).reverse()),
    half: (keep) => poly(pr(run(o, keep)).concat(pr(run(n, keep)).reverse())) };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;

  const C = Cam(45, 0.5, 2.05);
  const [lx, ly] = at(N - 1);
  fit(C, [[-B, -B, 0], [lx + B, ly + B, 0], [-B, B, 0], [lx + B, ly - B, 0], [0, -B, BH + 19 + LIFT], [lx, ly - B, BH + 19 + LIFT]], 200, 170);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);
  const guides = mk("path", { class: "dash nf" }, g);

  const blocks = [];
  for (let i = 0; i < N; i++) {
    const [bx, by] = at(i), grp = mk("g", {}, g);
    const [ring, inner] = rings(bx - B, by - B, bx + B, by + B, 2.4, 1.1);
    const el = { cube: solid(grp), body: solid(grp), door: mk("path", { class: "nf" }, grp), chim: solid(grp) };
    el.roof = mk("path", { class: "sil" }, grp); el.eave = mk("path", { class: "nf lo" }, grp); el.gable = mk("path", { class: "nf" }, grp);
    el.dots = [];
    for (let k = 0; k <= i; k++) el.dots.push(mk("circle", { r: 1.1, class: "dot off" }, grp));
    blocks.push({ i, bx, by, ring, inner, el, z: tween(i === N - 1 ? RLIFT : 0), drawn: NaN, grp, mid: P(bx, by, 0)[0] });
    if (i < N - 1) blocks[i].links = [mk("path", {}, g), mk("path", {}, g), mk("path", {}, g)];
  }
  // Links sit between their two blocks in the paint order: after block i, before block i + 1.
  blocks.forEach((b) => b.links && b.links.forEach((l) => blocks[b.i + 1].grp.before(l)));

  function drawBlock(b, z) {
    const { bx, by, el } = b, zt = z + BH, zr = zt + 8, top = zr + 7;
    put(el.cube, prism(P, front, b.ring, b.inner, z, zt));
    el.dots.forEach((d, k) => place(d, P(bx - 7 + k * 3.4, by + B, z + 4)));
    put(el.body, prism(P, front, ...rings(bx - 7.5, by - 7, bx + 7.5, by + 7, 1.2, 0.7), zt, zr));
    const door = [[2.3, 0], [2.3, 3.5]];
    for (let k = 1; k < 8; k++) { const a = (Math.PI * k) / 8; door.push([2.3 * Math.cos(a), 3.5 + 2.3 * Math.sin(a)]); }
    door.push([-2.3, 3.5], [-2.3, 0]);
    el.door.setAttribute("d", open(door.map(([v, h]) => P(bx + 7.5, by + v, zt + h))));
    put(el.chim, prism(P, front, ...rings(bx - 5.6, by - 5.2, bx - 2.2, by - 1.8, 0.7, 0.5), zr, top + 4));
    const eave = rrect(bx - 8.8, by - 8.6, bx + 8.8, by + 8.6, 1, 4), ridge = rrect(bx - 8.8, by - 0.8, bx + 8.8, by + 0.8, 0.7, 4);
    el.roof.setAttribute("d", poly(hull(ringAt(P, eave, zr - 1.3).concat(ringAt(P, eave, zr), ringAt(P, ridge, top)))));
    el.eave.setAttribute("d", open(ringAt(P, run(eave, front), zr)));
    el.gable.setAttribute("d", open([P(bx + 8.8, by + 8, zr), P(bx + 8.8, by, top - 0.3), P(bx + 8.8, by - 8, zr)]));
  }

  /** The pair of links in the gap after block i: a standing ring on block i through a lying ring on block i + 1. */
  function drawLinks(b, zc) {
    const g0 = b.bx + B, yl = b.by + SY / 2;
    const A = link(P, (s, t) => [s, yl, zc + t], g0, g0 + 13.5, 4.3, 1.8);
    const L = link(P, (s, t) => [s, yl + t, zc], g0 + 7.5, g0 + SX - 2 * B, 4.3, 1.8);
    b.links[0].setAttribute("d", L.half((q) => q.v <= 0.01));
    b.links[1].setAttribute("d", A.full);
    b.links[2].setAttribute("d", L.half((q) => q.v >= -0.01));
  }

  const R = register(stage, (_dt, now) => {
    let moving = false, gd = "";
    const zs = blocks.map((b) => { if (!tdone(b.z, now)) moving = true; return Math.max(0, tval(b.z, now)); });
    blocks.forEach((b, i) => {
      if (zs[i] > 0.05) for (const q of extremes(P, b.ring)) gd += seg(P(q.u, q.v, 0), P(q.u, q.v, zs[i]));
      if (zs[i] === b.drawn && (!b.links || zs[i + 1] === b.zn)) return;
      if (zs[i] !== b.drawn) drawBlock(b, zs[i]);
      b.drawn = zs[i];
      if (b.links) { b.zn = zs[i + 1]; drawLinks(b, (zs[i] + zs[i + 1]) / 2 + BH / 2); }
    });
    guides.setAttribute("d", gd + blocks.filter((b, i) => zs[i] > 0.05).map((b) => poly(ringAt(P, b.ring, 0))).join(""));
    return moving;
  });
  bag.add(R.unregister);

  let act = null;
  /** Raises block a and every block after it, less the further away (-1: the newest block, slightly). */
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : act >= 0 ? act : N - 1;
    act = a;
    blocks.forEach((b, i) => {
      const lift = a < 0 ? (i === N - 1 ? RLIFT : 0) : i >= a ? LIFT * FALL ** (i - a) : 0;
      tset(b.z, lift, now, Math.abs(i - from) * stag);
      const on = i === (a < 0 ? N - 1 : a);
      b.el.cube.sil.classList.toggle("hi", on); b.el.roof.classList.toggle("hi", on);
    });
    read.textContent = a < 0 ? "rest" : `block ${a + 1}`;
    R.wake();
  }
  setActive(-1);

  // The block whose rest centre is nearest the pointer along the screen's x: rest centres never move.
  const pick = (p) => blocks.reduce((m, b, i) => (Math.abs(b.mid - p[0]) < Math.abs(blocks[m].mid - p[0]) ? i : m), 0);
  bag.add(pointer(stage, { move: (p) => setActive(pick(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { stag = v; },
    destroy: bag.dispose,
  };
}

hairline({
  name: "chain",
  means: "Houses on blocks, linked in a chain: lift one block and every block after it rises in turn.",
  rules: [1, 2, 3, 5],
  range: [0, 60, 120],
  tour: [[80, 130], [240, 160], [320, 190], null],
  mount,
});
