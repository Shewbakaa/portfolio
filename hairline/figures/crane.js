/**
 * Crane: a building site on a rounded plinth. A frame of floor slabs on
 * posts stands beside a tower crane, whose hook always carries the next floor,
 * bright, just above the top. The pointer's height sets how many floors are
 * built: new ones drop off the hook into place, and floors taken away rise
 * back to it, staggered out from the top of the building. The slider is the
 * stagger, in ms.
 *
 * The pattern: discrete items. Tweens, a stagger by distance from the
 * building's top, and a hit test on fixed height bands, so a moving floor can
 * never change the choice.
 */
const {
  Cam, clamp, facing, fit, prism, proj, rings, seg, tdone, tset, tval, tween,
  disposer, mk, pointer, put, register, solid,
} = HL;

const W = 32, H = 12, T = 2.6, NB = 4, REST = 3, PO = 3, D = 25, GAP = 7;
const CX = W / 2, CY = W / 2, MX = CX + D, MY = CY - D, MH = 3.6;
const hookAt = (n) => (n + 1) * H + GAP, JZ = hookAt(NB) + 22, JH = 5, JW = 4.4, CJ = 17, TIP = 38, AP = 12;
const L = D * Math.SQRT2;

// The jib runs at 45° to the site, straight across the screen: s along it (toward the hook), w across.
const A = [-Math.SQRT1_2, Math.SQRT1_2], N = [-Math.SQRT1_2, -Math.SQRT1_2];
const turn = (ring) => ring.map((q) => ({
  u: MX + q.u * A[0] + q.v * N[0], v: MY + q.u * A[1] + q.v * N[1],
  nu: q.nu * A[0] + q.nv * N[0], nv: q.nu * A[1] + q.nv * N[1],
}));
const along = (s, w, z) => [MX + s * A[0] + w * N[0], MY + s * A[1] + w * N[1], z];

/** One floor's parts, slab top at z: eight posts round its edge, back to front, then the slab. */
const E = [2, (W - PO) / 2, W - 2 - PO];
const POSTS = E.flatMap((x) => E.map((y) => [x, y])).filter(([x, y]) => x !== E[1] || y !== E[1]).sort((a, b) => a[0] + a[1] - b[0] - b[1]);
function floorPaths(P, front, z) {
  const out = POSTS.map(([x, y]) => {
    const [r, i] = rings(x, y, x + PO, y + PO, 1.3, 0.7);
    return prism(P, front, r, i, z - H, z - T);
  });
  const [sr, si] = rings(0, 0, W, W, 3, 1.2);
  out.push(prism(P, front, sr, si, z - T, z));
  return out;
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;

  const C = Cam(45, 0.5, 2.0);
  fit(C, [[-7, -22, -5], [MX + 13, W + 7, -5], [-7, W + 7, -5], [MX + 13, -22, -5],
    along(-CJ, 0, JZ), along(0, 0, JZ + JH + AP), along(L + TIP, 0, JZ + JH)], 200, 166);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);
  const block = (ring, inner, z0, z1) => put(solid(g), prism(P, front, ring, inner, z0, z1));
  const line = (d, cls) => mk("path", { d, class: cls }, g);

  // The site: one plinth under the frame and the crane's footing.
  const [pr, pi] = rings(-7, -22, MX + 13, W + 7, 12, 2.2);
  block(pr, pi, -5, 0);

  // The mast, with a few dim braces on its two near faces, on a squat footing.
  block(...rings(MX - 7, MY - 7, MX + 7, MY + 7, 2.4, 1), 0, 3);
  block(...rings(MX - MH, MY - MH, MX + MH, MY + MH, 1.4, 0.8), 3, JZ);
  let br = "";
  for (let k = 0, z = 6; z + 9 < JZ; k++, z += 9) {
    const a = k % 2 ? -1 : 1;
    br += seg(P(MX - a * 2.4, MY + MH, z), P(MX + a * 2.4, MY + MH, z + 9));
    br += seg(P(MX + MH, MY + a * 2.4, z), P(MX + MH, MY - a * 2.4, z + 9));
  }
  line(br, "nf lo");

  // The floors, bottom up. A floor not built waits on the hook, hidden under the one hanging there.
  const mkFloor = () => { const grp = mk("g", {}, g), els = []; for (let k = 0; k <= POSTS.length; k++) els.push(solid(grp)); return els; };
  const floors = [];
  for (let i = 1; i <= NB; i++) floors.push({ i, els: mkFloor(), b: tween(i <= REST ? 1 : 0), drawn: "" });

  // The next floor on the hook, its slings, the hook block and the cable up to the jib.
  const hook = { els: mkFloor(), z: tween(hookAt(REST)), drawn: NaN };
  hook.els[POSTS.length].sil.classList.add("hi");
  const sling = line("", "nf"), hb = solid(g), cable = line("", "nf");
  const [hr, hi] = rings(CX - 2.4, CY - 2.4, CX + 2.4, CY + 2.4, 1.2, 0.6);

  // Counterweight, jib and counter-jib (one bar, with its lattice), tower head and ties.
  const tr = (s0, w0, s1, w1, r, b) => rings(s0, w0, s1, w1, r, b).map(turn);
  block(...tr(-CJ, -4, -CJ + 9, 4, 1.6, 0.8), JZ - 9, JZ);
  block(...tr(-CJ, -JW / 2, L + TIP, JW / 2, 1.4, 0.7), JZ, JZ + JH);
  let lat = "";
  for (let s = -CJ + 2, k = 0; s + 5 < L + TIP - 1; s += 5, k++) {
    const lo = JZ + 1, up = JZ + JH - 1;
    lat += seg(P(...along(s, -JW / 2, k % 2 ? up : lo)), P(...along(s + 5, -JW / 2, k % 2 ? lo : up)));
  }
  line(lat, "nf lo");
  block(...rings(MX - 1.6, MY - 1.6, MX + 1.6, MY + 1.6, 0.8, 0.5), JZ + JH, JZ + JH + AP);
  const top = P(MX, MY, JZ + JH + AP);
  line(seg(top, P(...along(L + TIP - 6, 0, JZ + JH))) + seg(top, P(...along(-CJ + 2, 0, JZ + JH))), "nf");

  function drawHook(hz) {
    if (hz === hook.drawn) return;
    hook.drawn = hz;
    floorPaths(P, front, hz).forEach((p, k) => put(hook.els[k], p));
    const k = hz + 13;
    sling.setAttribute("d", [[3, 3], [W - 3, 3], [3, W - 3], [W - 3, W - 3]].map(([x, y]) => seg(P(CX, CY, k), P(x, y, hz))).join(""));
    put(hb, prism(P, front, hr, hi, k, k + 4.5));
    cable.setAttribute("d", seg(P(CX, CY, k + 4.5), P(CX, CY, JZ)));
  }
  function drawFloor(f, b, hz) {
    const key = b < 0.002 ? "off" : b + "," + hz;
    if (key === f.drawn) return;
    f.drawn = key;
    if (key === "off") { f.els.forEach((el) => put(el, { sil: "", crease: "" })); return; }
    floorPaths(P, front, f.i * H + (1 - b) * (hz - f.i * H)).forEach((p, k) => put(f.els[k], p));
  }

  const B = register(stage, (_dt, now) => {
    const hz = tval(hook.z, now);
    let moving = !tdone(hook.z, now);
    drawHook(hz);
    for (const f of floors) { drawFloor(f, tval(f.b, now), hz); if (!tdone(f.b, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  // Height bands, fixed on screen: the pointer level with floor k's slab builds k floors.
  const y0 = P(CX, CY, 0)[1], zs = y0 - P(CX, CY, 1)[1];
  let built = REST;
  function setBuilt(n, label) {
    read.textContent = label;
    if (n === built) return;
    const now = performance.now(), from = n > built ? built + 1 : built;
    built = n;
    tset(hook.z, hookAt(n), now, 0);
    floors.forEach((f) => tset(f.b, f.i <= n ? 1 : 0, now, Math.abs(f.i - from) * stag));
    B.wake();
  }

  bag.add(pointer(stage, {
    move: (p) => { const n = clamp(Math.round((y0 - p[1]) / zs / H), 1, NB); setBuilt(n, `floor ${n}`); },
    leave: () => setBuilt(REST, "rest"),
  }));
  bag.add(() => svg.replaceChildren());
  read.textContent = "rest";

  return {
    set: (v) => { stag = v; },
    destroy: bag.dispose,
  };
}

hairline({
  name: "crane",
  means: "A building site: the pointer's height sets how many floors are built, and the crane's hook always holds the next.",
  rules: [1, 2, 5, 8],
  range: [0, 60, 140],
  tour: [[184, 228], [184, 84], [184, 192], null],
  mount,
});
