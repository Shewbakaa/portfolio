/**
 * Envelope: an invitation envelope standing reclined in a low stand. Its back
 * faces us: two side flaps meeting in a V, a bottom flap, and the pointed top
 * flap on its hinge. The pointer's height scrubs one number on a spring: low,
 * the flap is shut over a round seal; rising, the flap swings up and over,
 * then the card slides up out of the pocket. Fully out, the top reply box on
 * the card fills with a dot. The slider is how far the card rises.
 *
 * Every layer is a plate in the envelope's own plane, offset along its normal:
 * front panel, card, back panel. The flap is painted over them while it is
 * on our side of the hinge, and behind the card once it has swung over.
 */
const {
  Cam, circ, clamp, facing, fillet, fit, open, poly, prism, proj, rad, rings, rrect, seg, spring, stepS,
  tset, tval, tween, tdone, disposer, mk, place, pointer, put, register, solid,
} = HL;

const W = 88, EH = 52, NOTCH = 0.58 * EH, FH = 32, CW = 74, CH = 46, C0 = 2, TILT = 18;
const YE = 2, ZB = 7, OPEN = 185, PHASE = 0.4, REST = 0.62, BOT = 280, TOP = 128;
const sn = Math.sin(rad(TILT)), cs = Math.cos(rad(TILT));
/** Toward the viewer at Cam(45, 0.5), dotted with the envelope's up (w) and out (d) directions. */
const VW = -Math.cos(rad(30)) * Math.SQRT1_2 * sn + 0.5 * cs, VD = Math.cos(rad(30)) * Math.SQRT1_2 * cs + 0.5 * sn;
/** A world point of the envelope's plane: u across, w up it, d out of it toward us. */
const env = (u, w, d) => [u, YE - w * sn + d * cs, ZB + w * cs + d * sn];
/** The flap's (w, d) for a point f from its hinge, swung a degrees (0 shut, 180 flat up). */
const swing = (f, a) => [EH - f * Math.cos(rad(a)) + 1.8 * Math.sin(rad(a)), 1.8 + f * Math.sin(rad(a)) + 1.8 * Math.cos(rad(a))];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let rise = value, act = false;

  const C = Cam(45, 0.5, 2.05), ext = [];
  for (const u of [-W / 2, W / 2]) {
    ext.push(env(u, 0, 0), env(u, EH, 3), env(u, C0 + CH + 40, 1.4), [u * 1.15, 12, 0], [u * 1.15, -12, 7]);
    for (const a of [90, OPEN]) ext.push(env(0, ...swing(FH, a)), env(u, ...swing(0, a)));
  }
  fit(C, ext, 200, 166);
  const P = proj(C), E = (u, w, d) => P(...env(u, w, d));

  const g = mk("g", {}, svg);
  // the stand: a low rounded block with a groove the envelope stands in
  const [sr, si] = rings(-W / 2 - 7, -12, W / 2 + 7, 12, 6, 1.6);
  put(solid(g), prism(P, facing(C), sr, si, 0, ZB));
  mk("path", { d: seg(P(-W / 2 - 1, YE + 3.4, ZB), P(W / 2 + 1, YE + 3.4, ZB)), class: "nf lo" }, g);

  // the front panel, at the back
  const panel = rrect(-W / 2, 0, W / 2, EH, 2, 3);
  mk("path", { d: poly(panel.map((q) => E(q.u, q.v, 0))), class: "sil" }, g);

  // the flap: drawn here once it has swung over, after the back panel while it is on our side
  const flapShape = fillet([[-W / 2, 0], [W / 2, 0], [0, FH]], [1.5, 1.5, 7]);
  const flap = mk("g", {}, g), flapEl = mk("path", { class: "sil" }, flap);
  const seal = mk("path", { class: "nf" }, flap), seal2 = mk("path", { class: "nf lo" }, flap);

  // the card: an outline, its top edge, a heading rule, and two reply rows
  const card = mk("g", {}, g), cardEl = mk("path", { class: "sil" }, card), cardTop = mk("path", { class: "nf sil" }, card);
  const rules = mk("path", { class: "nf lo" }, card), boxes = mk("path", { class: "nf" }, card);
  const dot = mk("circle", { r: 0, class: "dot" }, card), pop = tween(0);
  const cardRing = rrect(-CW / 2, 0, CW / 2, CH, 2.4, 3);
  const box = (w) => rrect(-CW / 2 + 9, w - 3.6, -CW / 2 + 16.2, w + 3.6, 1.8, 3);

  // the back panel: two side flaps meeting in a V under the opening, and the bottom flap's seams
  const back = fillet([[-W / 2, 0], [W / 2, 0], [W / 2, EH], [0, NOTCH], [-W / 2, EH]], [2, 2, 1.5, 4, 1.5]);
  mk("path", { d: poly(back.map((p) => E(p[0], p[1], 2.8))), class: "sil" }, g);
  mk("path", { d: open([E(-W / 2 + 2, 1.5, 2.8), E(0, NOTCH - 9, 2.8), E(W / 2 - 2, 1.5, 2.8)]), class: "nf lo" }, g);
  g.append(flap);

  let drawn = "", over = false;
  function draw(s, now) {
    const a = OPEN * clamp(s / PHASE, 0, 1), up = rise * clamp((s - PHASE) / (1 - PHASE), 0, 1);
    const key = a.toFixed(2) + "," + up.toFixed(2) + "," + tval(pop, now).toFixed(3);
    if (key === drawn) return;
    drawn = key;
    const F = (u, f) => { const [w, d] = swing(f, a); return E(u, w, d); };
    flapEl.setAttribute("d", poly(flapShape.map((p) => F(p[0], p[1]))));
    const outside = VW * Math.sin(rad(a)) + VD * Math.cos(rad(a)) > 0;
    seal.setAttribute("d", outside ? poly(circ(5.5, 28).map((q) => F(q.u, FH - 9 + q.v))) : "");
    seal2.setAttribute("d", outside ? poly(circ(3.4, 24).map((q) => F(q.u, FH - 9 + q.v))) : "");
    // which side of the card the flap is painted on
    const over2 = a >= 175;
    if (over2 !== over) { over = over2; if (over) card.before(flap); else g.append(flap); }
    const b = C0 + up, at = (u, w) => E(u, b + w, 1.4);
    cardEl.setAttribute("d", poly(cardRing.map((q) => at(q.u, q.v))));
    cardTop.setAttribute("d", open([at(-CW / 2 + 2.4, CH), at(CW / 2 - 2.4, CH)]));
    rules.setAttribute("d", seg(at(-16, CH - 8), at(16, CH - 8)) + seg(at(-CW / 2 + 21, CH - 19), at(4, CH - 19)) + seg(at(-CW / 2 + 21, CH - 30), at(-2, CH - 30)));
    boxes.setAttribute("d", poly(box(CH - 19).map((q) => at(q.u, q.v))) + poly(box(CH - 30).map((q) => at(q.u, q.v))));
    place(dot, at(-CW / 2 + 12.6, CH - 19));
    dot.setAttribute("r", (1.9 * tval(pop, now)).toFixed(2));
  }

  const sp = spring(REST);
  const B = register(stage, (dt, now) => {
    const m = stepS(sp, dt);
    draw(clamp(sp.x, 0, 1), now);
    return m || !tdone(pop, now);
  });
  bag.add(B.unregister);

  function aim(p) {
    act = !!p;
    sp.t = p ? clamp((BOT - p[1]) / (BOT - TOP), 0, 1) : REST;
    const yes = act && sp.t > 0.97;
    read.textContent = !act ? "rest" : sp.t < 0.05 ? "sealed" : yes ? "yes" : "open";
    tset(pop, yes ? 1 : 0, performance.now(), yes ? 250 : 0);
    flapEl.classList.toggle("hi", act && sp.t < PHASE);
    cardTop.classList.toggle("hi", !act || sp.t >= PHASE);
    B.wake();
  }
  aim(null);

  bag.add(pointer(stage, { move: aim, leave: () => aim(null) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { rise = v; drawn = ""; B.wake(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "envelope",
  means: "An invitation envelope: raise the pointer and its flap swings open, then the card rises out with its reply ticked.",
  rules: [3, 5, 6, 8],
  range: [24, 32, 40],
  tour: [[235, 292], [215, 213], [190, 110], null],
  mount,
});
