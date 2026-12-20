/**
 * Train: a straight track, rails over ties, on a long plinth, and a little
 * steam engine (boiler, dome, chimney, cab under a roof, coupled drivers)
 * pulling two carriages with arched roofs and windows. The pointer's place
 * along the track pulls the train there on a spring, as far as the slider
 * lets it travel; the wheels roll with it and the coupling rod turns. The
 * vehicle nearest the pointer, read from where the train is going, takes the
 * bright stroke and its name goes to the read-out. At rest the train stands
 * mid-track and the chimney is bright. The slider is the travel, in units.
 *
 * The pattern: a continuous position (a spring) and a choice read from its
 * target, with the pointer solved onto the train's upright middle plane, which
 * never moves.
 */
const {
  Cam, clamp, facing, fillet, fit, hull, open, poly, proj, prism, put, rings, seg, solid,
  spring, stepS, mk, place, pointer, register, disposer,
} = HL;

const L = 200, LEN = 114, X0 = L / 2 - LEN / 2, TOP = 40, RAIL = 3.2, YW = 8.6;
const TAU = Math.PI * 2, ARC = [-50, 129]; // the side of a ring round the x axis that faces the camera, in degrees
// Each vehicle: its name, where it sits in the train (rear to front), and its wheels [x, radius].
const VEH = [
  { name: "car 2", x0: 0, len: 32, wheels: [[7, 3.8], [25, 3.8]] },
  { name: "car 1", x0: 35, len: 32, wheels: [[7, 3.8], [25, 3.8]] },
  { name: "engine", x0: 70, len: 44, wheels: [[8, 3.5], [22, 5], [34, 5]] },
];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let travel = value;

  const C = Cam(45, 0.5, 1.86);
  fit(C, [[-6, -16, -5], [L + 6, 16, -5], [L + 6, -16, -5], [-6, 16, -5], [X0 - TOP, -10, 32], [X0 + TOP + 107, 0, 39]], 200, 166);
  const P = proj(C), front = facing(C);
  const box = (x0, y0, x1, y1, z0, z1, r, b) => { const [o, i] = rings(x0, y0, x1, y1, r, b); return prism(P, front, o, i, z0, z1); };
  const deg = (d) => (d * Math.PI) / 180;
  /** n points of a circle: in the side plane at y (a wheel), round the x axis at x (a boiler), or level at z (a chimney). */
  const side = (cx, y, cz, r, n = 20) => Array.from({ length: n }, (_, k) => P(cx + r * Math.cos((k / n) * TAU), y, cz + r * Math.sin((k / n) * TAU)));
  const round = (x, cz, r, a0 = 0, a1 = 360, n = 20) => Array.from({ length: n + 1 }, (_, k) => { const a = deg(a0 + ((a1 - a0) * k) / n); return P(x, r * Math.cos(a), cz + r * Math.sin(a)); });
  const level = (cx, r, z, n = 20) => Array.from({ length: n }, (_, k) => P(cx + r * Math.cos((k / n) * TAU), r * Math.sin((k / n) * TAU), z));
  // The pointer, solved onto the train's upright middle plane y = 0, which never moves: its x along the track.
  const o = P(0, 0, 0), ex = P(1, 0, 0), ez = P(0, 0, 1);
  const ax = ex[0] - o[0], ay = ex[1] - o[1], bx = ez[0] - o[0], by = ez[1] - o[1];
  const along = ([sx, sy]) => ((sx - o[0]) * by - (sy - o[1]) * bx) / (ax * by - ay * bx);
  const sideRect = (x0, x1, z0, z1, y) => poly(fillet([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], [1.4, 1.4, 1.4, 1.4]).map(([x, z]) => P(x, y, z)));

  // Each vehicle's parts, back to front: [kind, class, draw(x) with x the vehicle's rear in the world]. A solid draws {sil, crease}.
  const ENGINE = [
    ["solid", "", (x) => box(x + 3, -6, x + 41, 6, RAIL, 12, 2, 1)],
    ...VEH[2].wheels.map(([wx, r]) => ["path", "sil", (x) => poly(side(x + wx, YW, RAIL + r, r))]),
    ["rod", "nf", null],
    ["solid", "", (x) => box(x, -9.5, x + 44, 9.5, 12, 15, 2, 1)],
    ["solid", "hl", (x) => box(x + 1, -9, x + 15, 9, 15, 32, 1.5, 0.9)],
    ["path", "nf lo", (x) => sideRect(x + 4, x + 12, 22, 29, 9)],
    ["solid", "hl", (x) => box(x - 1, -10.5, x + 17, 10.5, 32, 34.5, 2, 1)],
    ["solid", "hl", (x) => ({ sil: poly(hull(round(x + 15, 22, 7).concat(round(x + 43, 22, 7)))), crease: poly(round(x + 43, 22, 7).slice(1)) + open(round(x + 35, 22, 7, ...ARC, 12)) })],
    ["solid", "hl", (x) => ({ sil: poly(hull([0, 30, 60, 90].flatMap((d) => level(x + 25, 3.6 * Math.cos(deg(d)), 28 + 3.6 * Math.sin(deg(d)))))), crease: "" })],
    ["solid", "chimney", (x) => ({ sil: poly(hull([[3, 27], [3, 33], [4.6, 37.5], [4.6, 39]].flatMap(([r, z]) => level(x + 37, r, z)))), crease: poly(level(x + 37, 3.6, 39)) })],
  ];
  const CAR = (len) => [
    ["solid", "", (x) => box(x + 3, -6, x + len - 3, 6, RAIL, 10, 2, 1)],
    ...VEH[0].wheels.map(([wx, r]) => ["path", "sil", (x) => poly(side(x + wx, YW, RAIL + r, r))]),
    ["solid", "hl", (x) => {
      const arch = (ax) => Array.from({ length: 11 }, (_, k) => { const t = deg(18 * k); return P(ax, 10.8 * Math.cos(t), 24 + 4.5 * Math.sin(t)); });
      const [b] = rings(x, -9.5, x + len, 9.5, 2, 1);
      const foot = b.map((q) => P(q.u, q.v, 10)), back = arch(x - 0.8), fore = arch(x + len + 0.8);
      return { sil: poly(hull(foot.concat(back, fore))), crease: open(fore) + seg(P(x - 0.8, 10.8, 24), P(x + len + 0.8, 10.8, 24)) };
    }],
    ["path", "nf lo", (x) => [3.5, 12.8, 22].map((wx) => sideRect(x + wx, x + wx + 6.5, 14.5, 20.5, 9.5)).join("")],
  ];

  const g = mk("g", {}, svg);
  put(solid(g), box(-6, -16, L + 6, 16, -5, 0, 8, 2));
  for (let k = 0; k < 22; k++) { const tx = 6 + (k * (L - 12)) / 21; put(solid(g), box(tx - 2, -12.5, tx + 2, 12.5, 0, 1.3, 1, 0.5)); }
  for (const y of [-6.5, 6.5]) put(solid(g), box(2, y - 1, L - 2, y + 1, 1.3, RAIL, 0.8, 0.35));

  const veh = VEH.map((v, i) => {
    const vg = mk("g", {}, g), parts = (i === 2 ? ENGINE : CAR(v.len)).map(([kind, cls, draw]) => {
      const el = kind === "solid" ? solid(vg) : mk("path", { class: cls }, vg);
      return { kind, cls, draw, el };
    });
    const hubs = v.wheels.map(() => mk("circle", { r: 0.9, class: "dot off" }, vg));
    return { ...v, parts, hubs, mid: v.x0 + v.len / 2 };
  });

  const sp = spring(0, { eps: 0.03 });
  let drawn = NaN, lit = -2;
  function draw() {
    const off = sp.x;
    if (off === drawn) return;
    drawn = off;
    for (const v of veh) {
      const x = X0 + off + v.x0;
      for (const p of v.parts) {
        if (p.kind === "solid") put(p.el, p.draw(x));
        else if (p.kind === "path") p.el.setAttribute("d", p.draw(x));
        else {
          // the coupling rod joins the drivers' crank pins, which turn as the wheels roll
          const pin = ([wx, r]) => { const a = Math.PI / 2 - off / r; return P(x + wx + 0.55 * r * Math.cos(a), YW + 0.6, RAIL + r + 0.55 * r * Math.sin(a)); };
          p.el.setAttribute("d", seg(pin(v.wheels[1]), pin(v.wheels[2])));
        }
      }
      v.hubs.forEach((h, k) => place(h, P(x + v.wheels[k][0], YW + 0.6, RAIL + v.wheels[k][1])));
    }
  }

  /** Lights vehicle k (-1: the chimney, the rest mark). */
  function light(k) {
    if (k === lit) return;
    lit = k;
    veh.forEach((v, i) => v.parts.forEach((p) => {
      if (p.kind !== "solid") return;
      p.el.sil.classList.toggle("hi", (i === k && (p.cls === "hl" || p.cls === "chimney")) || (k < 0 && p.cls === "chimney"));
    }));
  }

  const B = register(stage, (dt) => { const m = stepS(sp, dt); draw(); return m; });
  bag.add(B.unregister);

  let over = null;
  function retarget() {
    if (over === null) { sp.t = 0; light(-1); read.textContent = "rest"; B.wake(); return; }
    sp.t = clamp(over - L / 2, -travel, travel);
    // the nearest vehicle to the pointer where the train is going, never where it is now
    const k = veh.reduce((b, v, i) => (Math.abs(X0 + sp.t + v.mid - over) < Math.abs(X0 + sp.t + veh[b].mid - over) ? i : b), 0);
    light(k);
    read.textContent = veh[k].name;
    B.wake();
  }

  bag.add(pointer(stage, {
    move: (p) => { over = clamp(along(p), 0, L); retarget(); },
    leave: () => { over = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());
  draw(); light(-1);
  read.textContent = "rest";

  return {
    set: (v) => { travel = v; if (over !== null) retarget(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "train",
  means: "A little steam train on a straight track: the pointer pulls it along, and the car nearest the pointer lights up.",
  rules: [1, 3, 5, 9],
  range: [16, 28, 40],
  tour: [[318, 216], [80, 98], [200, 157], null],
  mount,
});
