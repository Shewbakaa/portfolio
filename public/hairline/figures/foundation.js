/**
 * Foundation: a base plate studded where each block of a page belongs, and
 * the six blocks of that page: a wide hero, two halves, three thirds. At rest
 * only the hero is set; the others hover crooked around the plate, each one
 * off its slot, turned and lifted, so its studs show. The pointer is put back
 * on the plate, and every block within reach of it slides, turns and drops
 * into its slot, the nearest first; leaving lets them drift back, staggered
 * out from where the pointer left. The slider is the reach, in world units.
 *
 * The pattern: discrete items. One tween per block, a stagger by rank of
 * distance, and a hit test on the slots, which never move.
 */
const {
  Cam, disposer, facing, fit, flatDot, mk, place, pointer, prism, proj, put, rad,
  register, rings, seg, solid, tset, tval, tdone, tween, unproj,
} = HL;

const PW = 114, PD = 102, PB = 7, STEP = 55;
/** Each block: its slot [x0, y0, x1, y1, height], and where it waits unset [dx, dy, turn°, lift]. The hero is always set. */
const BLOCKS = [
  [[6, 6, 108, 36, 8], [0, 0, 0, 0]],
  [[6, 42, 54, 66, 6], [-14, 10, -10, 5]],
  [[60, 42, 108, 66, 6], [18, -2, 9, 4]],
  [[6, 72, 36, 96, 6], [-10, 18, 14, 4]],
  [[42, 72, 72, 96, 6], [0, 20, -8, 7]],
  [[78, 72, 108, 96, 6], [14, 14, -12, 6]],
];

/** The camera, fitted to the plate and to every block where it waits. */
function camera() {
  const C = Cam(45, 0.5, 1.7), pts = [[0, 0, -PB], [PW, PD, -PB], [PW, 0, -PB], [0, PD, -PB]];
  for (const [[x0, y0, x1, y1, h], [dx, dy, , lift]] of BLOCKS)
    for (const [x, y] of [[x0 - 4, y0 - 4], [x1 + 4, y1 + 4], [x1 + 4, y0 - 4], [x0 - 4, y1 + 4]]) pts.push([x + dx, y + dy, lift + h], [x + dx, y + dy, lift]);
  fit(C, pts, 200, 166);
  return C;
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = camera(), P = proj(C), front = facing(C);
  let reach = value, over = null, last = [PW / 2, PD / 2], orderKey = "";

  const g = mk("g", {}, svg);
  const [pr, pi] = rings(0, 0, PW, PD, 10, 2);
  put(solid(g), prism(P, front, pr, pi, -PB, 0));

  // Studs on each empty slot, 12 apart and centred in it: they show where a block belongs until it covers them.
  BLOCKS.slice(1).forEach(([[x0, y0, x1, y1]]) => {
    const nx = Math.floor((x1 - x0) / 12), ny = Math.floor((y1 - y0) / 12);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++)
      place(flatDot(g, C, 1.6, "dot m"), P((x0 + x1) / 2 + (i - (nx - 1) / 2) * 12, (y0 + y1) / 2 + (j - (ny - 1) / 2) * 12, 0));
  });

  const blocks = BLOCKS.map(([slot, wait], i) => {
    const w = slot[2] - slot[0], d = slot[3] - slot[1];
    const [ring, inner] = rings(-w / 2, -d / 2, w / 2, d / 2, 4, 1.2);
    const el = solid(g), lines = mk("path", { class: "nf lo" }, el.g);
    // two lines of copy on its face, a long one and a short one
    const text = [[-w / 2 + 5, -w / 2 + 5 + w * 0.56, -d / 2 + d * 0.38], [-w / 2 + 5, -w / 2 + 5 + w * 0.34, -d / 2 + d * 0.62]];
    return { i, slot, wait, w, d, ring, inner, el, lines, text, tw: tween(i === 0 ? 1 : 0), k: NaN, box: null, sum: 0 };
  });
  blocks[0].el.sil.classList.add("hi");

  /** Block b at k of the way from where it waits (0) to its slot (1): slid, turned and lifted by 1 − k. */
  function pose(b, k) {
    const [x0, y0, x1, y1, h] = b.slot, [dx, dy, turn, lift] = b.wait, s = 1 - k;
    const cx = (x0 + x1) / 2 + dx * s, cy = (y0 + y1) / 2 + dy * s, a = rad(turn * s), z = lift * s;
    const c = Math.cos(a), sn = Math.sin(a);
    const tf = (q) => ({ u: cx + q.u * c - q.v * sn, v: cy + q.u * sn + q.v * c, nu: q.nu * c - q.nv * sn, nv: q.nu * sn + q.nv * c });
    put(b.el, prism(P, front, b.ring.map(tf), b.inner.map(tf), z, z + h));
    const W = (u, v) => P(cx + u * c - v * sn, cy + u * sn + v * c, z + h);
    b.lines.setAttribute("d", b.text.map(([u0, u1, v]) => seg(W(u0, v), W(u1, v))).join(""));
    const ex = (Math.abs(c) * b.w + Math.abs(sn) * b.d) / 2, ey = (Math.abs(sn) * b.w + Math.abs(c) * b.d) / 2;
    b.box = [cx - ex, cy - ey, cx + ex, cy + ey];
    b.sum = cx + cy;
  }

  /** Paint order: a block wholly behind another along x or y goes first; blocks whose boxes overlap go by depth. Moved, never redrawn. */
  function order() {
    const left = blocks.slice(), out = [];
    const before = (a, b) => a.box[2] <= b.box[0] || a.box[3] <= b.box[1];
    while (left.length) {
      const pick = left.find((b) => !left.some((o) => o !== b && (before(o, b) || (!before(b, o) && o.sum < b.sum))))
        || left.reduce((a, b) => (a.sum <= b.sum ? a : b));
      out.push(pick);
      left.splice(left.indexOf(pick), 1);
    }
    const key = out.map((b) => b.i).join();
    if (key !== orderKey) { orderKey = key; out.forEach((b) => g.append(b.el.g)); }
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const b of blocks) {
      const k = tval(b.tw, now);
      if (k !== b.k) { b.k = k; pose(b, k); }
      if (!tdone(b.tw, now)) moving = true;
    }
    order();
    return moving;
  });
  bag.add(B.unregister);

  /** The distance from a ground point to block b's slot: 0 inside it. */
  const gap = (b, p) => { const [x0, y0, x1, y1] = b.slot; return Math.hypot(Math.max(x0 - p[0], 0, p[0] - x1), Math.max(y0 - p[1], 0, p[1] - y1)); };

  function retarget() {
    const now = performance.now(), from = over || last;
    const set = blocks.map((b) => b.i === 0 || (!!over && gap(b, over) < reach));
    // nearest first, or, on leaving, nearest to where the pointer left first
    const rank = blocks.map((b) => gap(b, from)).map((v, i, all) => all.filter((o, j) => o < v || (o === v && j < i)).length);
    blocks.forEach((b, i) => tset(b.tw, set[i] ? 1 : 0, now, rank[i] * STEP));
    // the bright goes to the set block nearest the pointer; at rest, the hero
    const near = over ? blocks.filter((b, i) => set[i]).reduce((a, b) => (gap(b, over) < gap(a, over) ? b : a)) : blocks[0];
    blocks.forEach((b) => b.el.sil.classList.toggle("hi", b === near));
    read.textContent = over ? `${set.filter(Boolean).length}/6` : "rest";
    B.wake();
  }

  bag.add(pointer(stage, {
    move: (p) => { over = last = unproj(C, p[0], p[1], 0); retarget(); },
    leave: () => { over = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { reach = v; if (over) retarget(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "foundation",
  means: "A studded base plate and the blocks of a page: near the pointer they slide, turn and drop into their slots, nearest first.",
  rules: [1, 2, 5, 6],
  range: [24, 44, 70],
  tour: [[116, 139], [214, 166], null],
  mount,
});
