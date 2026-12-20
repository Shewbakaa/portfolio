/**
 * Ballot: two ballot boxes side by side on a plinth, each with a lid that
 * overhangs, a slot in the lid and a lock tab hanging on its front. A folded
 * ballot hovers over each slot. The pointer picks a box: its ballot slides
 * down through the slot and is gone inside, and the other ballot rises back
 * to hover. At rest the left ballot stands half in its slot, bright. The
 * slider is the hover height.
 *
 * Honest clipping: a ballot is only drawn above the lid, so what has gone
 * through the slot is not drawn at all; and it is painted after the slot, so
 * it hides the far lip of the slot and leaves the near one, which is lower on
 * screen than any part of the ballot.
 */
const {
  Cam, facing, fillet, fit, mk, place, poly, prism, proj, put, rings, ringAt, rrect, seg, solid,
  tdone, tset, tval, tween, disposer, pointer, register,
} = HL;

const W = 34, GAP = 18, H = 23, LID = 3.5, TOP = H + LID, OH = 2.2;
const SL = 13, SW = 1.7, CW = 22, CH = 26, TK = 1.4, RC = 2.6, STEP = 60, HOVMAX = 21;
const BOXES = [0, W + GAP].map((x0) => ({ x0, x1: x0 + W, cx: x0 + W / 2 }));
const CY = W / 2, U0 = CY - CW / 2, U1 = CY + CW / 2;
const NAMES = ["salsa", "costume"];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let hov = value;

  const PX0 = -10, PX1 = BOXES[1].x1 + 10, PY0 = -10, PY1 = W + 10;
  const C = Cam(45, 0.5, 2.0);
  const ext = [[PX0, PY0, -6], [PX1, PY1, -6], [PX1, PY0, -6], [PX0, PY1, -6],
    [BOXES[0].cx, U0, TOP + HOVMAX + CH], [BOXES[0].cx, U1, TOP + HOVMAX + CH], [BOXES[1].cx, U0, TOP + HOVMAX + CH]];
  fit(C, ext, 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [pr, pi] = rings(PX0, PY0, PX1, PY1, 9, 2.2);
  put(solid(g), prism(P, front, pr, pi, -6, 0));

  // the far box first: the boxes stand apart along x, so each box and its ballot is painted before the nearer one
  const cards = BOXES.map((b, k) => {
    const grp = mk("g", {}, g);
    const [br, bi] = rings(b.x0, 0, b.x1, W, 4, 1.4);
    put(solid(grp), prism(P, front, br, bi, 0, H));
    // the lock tab hangs from under the lid on the front, with its keyhole
    const tab = rrect(b.cx - 4.5, H - 9, b.cx + 4.5, H + 0.5, 1.6, 4);
    mk("path", { d: poly(tab.map((q) => P(q.u, W + 1, q.v))) }, grp);
    place(mk("circle", { r: 1.1, class: "dot off" }, grp), P(b.cx, W + 1, H - 4.6));
    const [lr, li] = rings(b.x0 - OH, -OH, b.x1 + OH, W + OH, 5, 1.6);
    const lid = solid(grp);
    put(lid, prism(P, front, lr, li, H, TOP));
    mk("path", { d: poly(ringAt(P, rrect(b.cx - SW, CY - SL, b.cx + SW, CY + SL, SW, 4), TOP)), class: "nf lo" }, grp);
    const guide = mk("path", { class: "dash nf" }, grp);
    const back = mk("path", { class: "lo" }, grp), face = mk("path", { class: "sil" }, grp);
    const fold = mk("path", { class: "nf lo" }, grp), mark = mk("circle", { r: 0, class: "dot m" }, grp);
    const z0 = k === 0 ? TOP - CH / 2 : TOP + hov;
    return { cx: b.cx, lid, guide, back, face, fold, mark, tw: tween(z0), drawn: NaN };
  });

  /** Ballot k with its bottom edge at zb, drawn only above the lid. */
  function draw(c, zb) {
    if (zb === c.drawn) return;
    c.drawn = zb;
    const v0 = Math.max(zb, TOP), v1 = zb + CH, fx = c.cx + TK / 2;
    if (v1 - v0 < 0.3) {
      for (const el of [c.back, c.face, c.fold, c.guide]) el.setAttribute("d", "");
      c.mark.setAttribute("r", 0);
      return;
    }
    const rb = zb >= TOP ? RC : 0.2;
    const shape = fillet([[U0, v0], [U1, v0], [U1, v1], [U0, v1]], [rb, rb, RC, RC]);
    const plate = (x) => poly(shape.map(([u, v]) => P(x, u, v)));
    c.back.setAttribute("d", plate(c.cx - TK / 2));
    c.face.setAttribute("d", plate(fx));
    const fv = zb + CH / 2, mv = zb + CH - 5.5;
    c.fold.setAttribute("d", fv > TOP + 0.5 ? seg(P(fx, U0 + 1.6, fv), P(fx, U1 - 1.6, fv)) : "");
    place(c.mark, P(fx, U0 + 5, mv));
    c.mark.setAttribute("r", mv > TOP + 1.6 ? 1.5 : 0);
    // dashed guides from the ballot's corners down to the slot, while it hovers
    c.guide.setAttribute("d", zb > TOP + 0.5 ? [U0 + 2, U1 - 2].map((u) => seg(P(c.cx, u, TOP), P(c.cx, u, zb))).join("") : "");
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const c of cards) { draw(c, tval(c.tw, now)); if (!tdone(c.tw, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  // the hit test: the side of the screen, against the boxes' resting centres, inside the figure's resting box
  const mid = (P(BOXES[0].cx, CY, TOP)[0] + P(BOXES[1].cx, CY, TOP)[0]) / 2;
  const sx = ext.map((p) => P(...p)[0]), sy = ext.map((p) => P(...p)[1]);
  const box = [Math.min(...sx) - 8, Math.min(...sy) - 8, Math.max(...sx) + 8, Math.max(...sy) + 8];
  const hit = ([x, y]) => (x < box[0] || x > box[2] || y < box[1] || y > box[3] ? -1 : x < mid ? 0 : 1);

  let act = -1;
  /** Drops ballot a into its box and lifts the other back to hover; -1 goes back to rest. */
  function setActive(a, force) {
    if (a === act && !force) return;
    const now = performance.now();
    act = a;
    cards.forEach((c, k) => {
      const t = a < 0 ? (k === 0 ? TOP - CH / 2 : TOP + hov) : k === a ? TOP - CH - 1 : TOP + hov;
      tset(c.tw, t, now, a >= 0 && k !== a ? STEP : 0);
      const lit = a < 0 ? k === 0 : k === a;
      c.face.classList.toggle("hi", lit);
      c.mark.classList.toggle("m", !lit);
      c.lid.sil.classList.toggle("hi", k === a);
    });
    read.textContent = a < 0 ? "rest" : NAMES[a];
    B.wake();
  }
  setActive(-1, true);

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { hov = v; setActive(act, true); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "ballot",
  means: "Two ballot boxes, two contests: the box under the pointer takes its ballot through the slot, and the other ballot waits.",
  rules: [1, 4, 6, 8],
  range: [7, 14, 21],
  tour: [[163, 145], [237, 182], [163, 145], null],
  mount,
});
