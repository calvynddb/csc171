// Bell Keeper (boss, 96x96, feet 48,88, hit radius 25). Painted on an integer
// grid: every part is rasterised at its own angle with one top-left key light,
// then hand-placed details (cracks, verdigris, crown) are stamped as letter maps.
const W = 96, H = 96, CX = 48;
const RAMPS = ['AB', 'CDEFGH', 'IJKLMN', 'OPQRSTU', 'VWXYZ', 'abcdef', 'ghijk', 'lmnop', 'qrst', 'uvwxy', 'zαβγδ', 'εζηθ', 'ικλμν'];
const rampOf = new Map();
for (const r of RAMPS) [...r].forEach((c, i) => rampOf.set(c, [r, i]));
const step = (c, d) => { const [r, i] = rampOf.get(c); return [...r][Math.max(0, Math.min(r.length - 1, i + d))]; };
const LIGHT = (() => { const v = [-0.55, -0.7, 0.6], m = Math.hypot(...v); return v.map(x => x / m); })();
const lambert = n => n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
const band = (ramp, d, cuts) => { let i = 0; while (i < cuts.length && d > cuts[i]) i++; return [...ramp][i]; };

class Canvas {
  constructor() { this.p = Array.from({ length: H }, () => Array(W).fill('.')); }
  get(x, y) { return x < 0 || y < 0 || x >= W || y >= H ? '.' : this.p[y][x]; }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 1 && y >= 1 && x < W - 1 && y < H - 1 && c) this.p[y][x] = c; }
  /** Paint a part from a mask and a tone function, with a dark seam where it overlaps earlier parts. */
  part(mask, toneAt, seam) {
    const under = this.p.map(r => r.slice());
    for (const [x, y] of mask) this.set(x, y, toneAt(x, y));
    if (!seam) return;
    const on = new Set(mask.map(([x, y]) => x + ',' + y));
    for (const [x, y] of mask) for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const k = (x + dx) + ',' + (y + dy);
      if (!on.has(k) && under[y + dy]?.[x + dx] && under[y + dy][x + dx] !== '.') { this.set(x, y, seam(x, y, dx, dy)); break; }
    }
  }
  /** Cast shadow: darken earlier pixels covered by the mask shifted by (dx,dy). */
  shadow(mask, dx, dy, d = -1) {
    const on = new Set(mask.map(([x, y]) => x + ',' + y));
    for (const [x, y] of mask) { const tx = x + dx, ty = y + dy, c = this.get(tx, ty); if (c !== '.' && !on.has(tx + ',' + ty)) this.set(tx, ty, step(c, d)); }
  }
  stamp(map, ox, oy) { map.trim().split('\n').forEach((row, y) => [...row.trim()].forEach((c, x) => { if (c !== '.') this.set(ox + x, oy + y, c); })); }
  toString() { return this.p.map(r => r.join('')).join('\n'); }
}

// ---- shapes -------------------------------------------------------------
function capsule(ax, ay, bx, by, r0, r1 = r0) {
  const out = [], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
  for (let y = Math.floor(Math.min(ay, by) - 8); y <= Math.ceil(Math.max(ay, by) + 8); y++)
    for (let x = Math.floor(Math.min(ax, bx) - 8); x <= Math.ceil(Math.max(ax, bx) + 8); x++) {
      const t = Math.max(0, Math.min(1, ((x + .5 - ax) * dx + (y + .5 - ay) * dy) / L2));
      const px = ax + dx * t, py = ay + dy * t, r = r0 + (r1 - r0) * t;
      const ex = x + .5 - px, ey = y + .5 - py, d = Math.hypot(ex, ey);
      if (d <= r) out.push([x, y, ex / r, ey / r]);
    }
  return out;
}
const sphereN = (nx, ny) => [nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))];
function paintCapsule(cv, cap, ramp, cuts, seamTone = 0) {
  const n = new Map(cap.map(([x, y, nx, ny]) => [x + ',' + y, [nx, ny]]));
  cv.part(cap.map(([x, y]) => [x, y]), (x, y) => band(ramp, lambert(sphereN(...n.get(x + ',' + y))), cuts),
    seamTone === null ? null : () => [...ramp][seamTone]);
  return cap.map(([x, y]) => [x, y]);
}

// Bell profile: half-width by t (0 = dome top, 1 = hem line).
const PROFILE = [[0, 6], [.03, 10], [.08, 13], [.15, 14.6], [.3, 15], [.45, 15.6], [.6, 16.8], [.72, 18.6], [.82, 21], [.9, 23.6], [.96, 25.4], [1, 26]];
const hwAt = t => { for (let i = 1; i < PROFILE.length; i++) if (t <= PROFILE[i][0]) { const [t0, a] = PROFILE[i - 1], [t1, b] = PROFILE[i]; return a + (b - a) * (t - t0) / (t1 - t0); } return 26; };

/** The bell torso. Returns its mask. `tilt` shifts the hem sideways (lean). */
function bell(cv, { y0, y1, cx = CX, tilt = 0, crackGlow = 0, crackLen = 1, crackWide = false }) {
  const mask = [], tone = new Map(), span = y1 - y0;
  const rows = [];
  for (let y = y0; y <= y1 + 4; y++) {
    const t = Math.min(1, (y - y0) / span), hw = hwAt(t), c = cx + tilt * t;
    const slope = (hwAt(Math.min(1, t + .02)) - hwAt(Math.max(0, t - .02))) / (.04 * span);
    for (let x = Math.floor(c - hw); x < Math.ceil(c + hw); x++) {
      const u = (x + .5 - c) / hw; if (Math.abs(u) > 1) continue;
      const eHem = 3 * Math.sqrt(1 - u * u); // perspective ellipse of the hem
      if (y > y1 + eHem) continue;
      const nz = Math.sqrt(1 - u * u);
      // Polished metal bands across the form: spec stripe left of centre,
      // terminator right of centre, reflected rim on the far right.
      let k = band('cdefedcbab', u, [-.88, -.74, -.6, -.46, -.26, .02, .3, .6, .86]);
      if (t < .1 && u < .5) k = step(k, 1);              // dome faces the light
      if (t > .8 && u > -.5 && u < .3) k = step(k, slope > .3 ? 1 : 0); // flare turns up
      // hem lip: rolled rim, 3 rows above the bottom edge
      const fromHem = y1 + eHem - y;
      if (fromHem < 1) k = u < -.2 ? 'c' : 'b';
      else if (fromHem < 2) k = step(k, -1);
      else if (fromHem < 3.2) k = u < .45 ? step(k, u < -.3 ? 2 : 1) : k;
      else if (fromHem < 4.2) k = step(k, -1);
      // moulding rings follow the ellipse
      for (const [rt, w] of [[.2, 1], [.72, 2]]) {
        const ry = y0 + rt * span + 2.2 * (hw / 26) * nz;
        if (y >= ry - .5 && y < ry + .5) k = step(k, 1);
        if (w > 1 && y >= ry + .5 && y < ry + 1.5) k = step(k, -2);
        if (y >= ry + w - .5 && y < ry + w + .5 && w === 1) k = step(k, -2);
      }
      // engraved inscription band under the shoulder ring
      const iy = y0 + .2 * span + 2.2 * (hw / 26) * nz + 3, col = ((x - Math.round(c)) % 6 + 6) % 6;
      if (Math.abs(u) < .72 && y >= iy - .5 && y < iy + 1.5 && (col === 0 || (col === 1 && y < iy + .5) || (col === 3 && y >= iy + .5) || (col === 4 && y >= iy + .5))) k = step(k, -2);
      mask.push([x, y]); tone.set(x + ',' + y, k);
    }
    rows.push(y);
  }
  cv.part(mask, (x, y) => tone.get(x + ',' + y));
  // the hem casts a 2 px shadow on the clapper legs
  const onBell = new Set(mask.map(([x, y]) => x + ',' + y));
  for (const [x, y] of mask) if (!onBell.has(x + ',' + (y + 1))) for (const dy of [1, 2]) { const c = cv.get(x, y + dy); if (c !== '.' && !onBell.has(x + ',' + (y + dy))) cv.set(x, y + dy, step(c, -1)); }
  // Crack: dark split with a lit lip on its right, verdigris blooming low.
  const bx = cx - 4 + Math.round(tilt * .9), by = y1 + 2, n = Math.round(CRACK.length * crackLen);
  CRACK.slice(0, n).forEach(([x, y]) => {
    cv.set(bx + x, by + y, crackGlow ? 'θ' : 'a');
    if (crackWide) { cv.set(bx + x - 1, by + y, 'a'); cv.set(bx + x + 1, by + y, 'A'); }
    if (cv.get(bx + x + 1, by + y) !== '.' && !CRACK.some(([qx, qy]) => qx === x + 1 && qy === y)) cv.set(bx + x + 1, by + y, crackGlow ? 'η' : step(cv.get(bx + x + 1, by + y), 1));
  });
  const tx = Math.round(tilt * .8);
  for (const [x, y, c] of VERDIGRIS) if (cv.get(cx + x + tx, y + y1) !== '.') cv.set(cx + x + tx, y + y1, c);
  return mask;
}

const CRACK = [[0, 0], [0, -1], [1, -2], [1, -3], [0, -4], [0, -5], [1, -6], [2, -7], [2, -8], [1, -9], [1, -10], [2, -11], [3, -12], [3, -13], [2, -14], [3, -15], [4, -16], [4, -17], [3, -18], [3, -19], [4, -20], [5, -21], [5, -22], [4, -23],
  [-1, -8], [-2, -9], [-3, -9], [-4, -10], [-5, -11]];
// Verdigris pooled in the lower moulding groove and weeping from the crack (offsets from hem centre).
const VERDIGRIS = [[-2, -5, 'S'], [-1, -5, 'S'], [-2, -4, 'R'], [-1, -4, 'R'], [-1, -3, 'Q'], [0, -3, 'Q'],
  [13, -8, 'R'], [14, -8, 'R'], [13, -7, 'Q'], [14, -7, 'Q'], [15, -7, 'Q'], [14, -6, 'Q'], [15, -6, 'P'],
  [-14, -9, 'S'], [-13, -9, 'S'], [-14, -8, 'R'], [-13, -8, 'R'], [-12, -8, 'R'], [-13, -7, 'Q'],
  [-3, -9, 'S'], [-2, -9, 'S'], [-3, -8, 'R'], [-2, -8, 'R'],
  [10, -28, 'R'], [11, -28, 'R'], [10, -27, 'Q'], [11, -27, 'Q'], [11, -26, 'Q']];

// Iron mitt, knuckles down, lit from the top-left. Used for both hands (never mirrored).
const FIST = `
...EFFFE....
..EGGGGFE...
.EGGHHGFFE..
EFGGGGGFFED.
EFGGFFFFEEDC
EFFFEEEEEDDC
DEFEDEEDEDDC
DEEDCEDCEDCC
DEDCDDCDDCCC
.DDCDDCDDCC.
..CCCCCCCC..
`;

// Hooded keeper head, 14x14, deep hood shadow, facing right. Hand-authored.
const HOOD = `
......hhh.....
...hhiiiihhh..
.hiijjjjjiiih.
.hijjkkjjjiih.
hijjkjjjjiiihh
hijjjjAAAAAihh
hiijjAAAAAAAih
hiijAABBBBBAAh
hiijABθBBθBAAh
hiijABζBBζBAAh
hhiijABBBBBAhh
.hhiijABBBAAh.
..hhhiiAAAhh..
...gghhhhgg...
`;
const BW = 13; // belfry half-width: 27 px crown, two pillars, peaked roof

/** Belfry crown with the hooded head; (x, y) = top centre. Returns the eye origin. */
function crown(cv, x, y) {
  const set = (dx, dy, c) => cv.set(x + dx, y + dy, c);
  // finial
  for (const [dx, dy, c] of [[0, 0, 'e'], [-1, 1, 'e'], [0, 1, 'd'], [1, 1, 'c'], [-1, 2, 'd'], [0, 2, 'c'], [1, 2, 'b']]) set(dx, dy, c);
  // peaked slate roof: lit left face, shaded right face, shingle courses every 3 rows
  for (let r = 0; r < 10; r++) {
    const hw = Math.round(1 + r * 1.35), course = r % 3 === 2;
    for (let dx = -hw; dx <= hw; dx++) {
      let c = dx < 0 ? (course ? 'F' : 'G') : dx === 0 ? 'F' : (course ? 'D' : 'E');
      if (dx === -hw && !course) c = 'H';
      if (dx >= hw - 1 && dx > 0) c = 'D';
      set(dx, 3 + r, c);
    }
  }
  for (let dx = -BW; dx <= BW; dx++) set(dx, 13, dx < -4 ? 'D' : 'C'); // eave underside
  // lintel and pillars around a dark opening
  for (let dy = 14; dy < 30; dy++) for (let dx = -BW + 1; dx <= BW - 1; dx++) {
    const pillarL = dx <= -BW + 3, pillarR = dx >= BW - 3;
    let c;
    if (pillarL) c = 'edc'[dx + BW - 1];
    else if (pillarR) c = 'dcb'[dx - (BW - 3)];
    else if (dy === 14) c = dx < 0 ? 'd' : 'c';
    else if (dy === 15 && Math.abs(dx) > 6) c = 'b';
    else if (dy === 16 && Math.abs(dx) > 8) c = 'b';
    else c = dy < 18 || dx > 6 ? 'A' : 'B';
    set(dx, dy, c);
  }
  cv.stamp(HOOD, x - 7, y + 16);
  // collar ring sitting on the dome
  for (let dx = -BW - 1; dx <= BW + 1; dx++) {
    const u = dx / (BW + 1);
    set(dx, 30, u < -.4 ? 'e' : u < .3 ? 'd' : 'c');
    set(dx, 31, u < -.2 ? 'c' : u < .5 ? 'b' : 'a');
  }
  return [x - 7, y + 16];
}

// Hammer: 10x8 iron head with brass end bands and a lit top-left edge, on a wooden haft.
function hammer(cv, gx, gy, hx, hy, { headLen = 5, headHalf = 4, rim = false } = {}) {
  const hl = Math.hypot(hx - gx, hy - gy), haft = capsule(gx - (hx - gx) / hl * 5, gy - (hy - gy) / hl * 5, hx, hy, 1.6);
  paintCapsule(cv, haft, 'IJKLMN', [-.2, .25, .6], null);
  const ux = (hx - gx) / hl, uy = (hy - gy) / hl;
  const mask = [], tone = new Map();
  for (let y = Math.floor(hy - 9); y <= hy + 9; y++) for (let x = Math.floor(hx - 9); x <= hx + 9; x++) {
    const dx = x + .5 - hx, dy = y + .5 - hy, s = dx * -uy + dy * ux, t = dx * ux + dy * uy;
    if (Math.abs(s) > headLen || Math.abs(t) > headHalf) continue;
    const edge = Math.abs(s) > headLen - 1 || Math.abs(t) > headHalf - 1;
    const ns = edge && Math.abs(s) > headLen - 1 ? Math.sign(s) : 0, nt = edge && Math.abs(t) > headHalf - 1 ? Math.sign(t) : 0;
    const n2x = ns * -uy + nt * ux, n2y = ns * ux + nt * uy;
    const d = edge ? lambert([n2x * .8, n2y * .8, .6]) : lambert([0, 0, 1]);
    const isBand = Math.abs(s) > headLen - 2.5;
    let k = isBand ? band('bcdef', d, [-.2, .2, .5, .7]) : band('DEFGH', d, [-.2, .2, .5, .7]);
    if (!edge) k = isBand ? 'd' : 'E';
    if (rim && edge) k = 'ν';
    mask.push([x, y]); tone.set(x + ',' + y, k);
  }
  cv.part(mask, (x, y) => tone.get(x + ',' + y), () => 'C');
  return mask;
}

/** Heavy arm: slim iron upper arm, thick forearm wrapped in bone cloth bands, iron mitt. */
function arm(cv, sx, sy, ex, ey, wx, wy) {
  const up = capsule(sx, sy, ex, ey, 3.2, 3), fore = capsule(ex, ey, wx, wy, 4.4, 5.8);
  const m1 = paintCapsule(cv, up, 'CDEFGH', [-.1, .3, .62, .86], 0);
  cv.shadow(m1, 1, 1);
  const fx = wx - ex, fy = wy - ey, fl = Math.hypot(fx, fy) || 1;
  const n = new Map(fore.map(([x, y, nx, ny]) => [x + ',' + y, [nx, ny]]));
  cv.part(fore.map(([x, y]) => [x, y]), (x, y) => {
    const d = lambert(sphereN(...n.get(x + ',' + y)));
    const along = ((x + .5 - ex) * fx + (y + .5 - ey) * fy) / fl, across = ((x + .5 - ex) * -fy + (y + .5 - ey) * fx) / fl;
    const wrap = along > 2 && along < fl - 2 && Math.floor((along + across * .5) / 2) % 2 === 0;
    return wrap ? band('lmno', d, [-.05, .35, .7]) : band('CDEFG', d, [-.05, .35, .65, .86]);
  }, () => 'C');
  cv.stamp(FIST, Math.round(wx) - 6, Math.round(wy) - 3);
  paintCapsule(cv, capsule(sx, sy - 1, sx, sy, 4.6), 'CDEFGH', [-.1, .3, .6, .84], 0);
  return [...m1];
}
// Fingers wrap in front of the haft: the lower rows of the mitt restamped over it.
const FINGERS = FIST.trim().split('\n').slice(6).join('\n');

// Broad iron boot, toe forward (right), lit from the top-left.
const BOOT = `
...DEFFED....
..DEGGFEDD...
.DEGGFFEEDDD.
DEFGFFEEEDDDD
DEEEEEDDDDDCC
CDDDDDDDDDDDC
`;
function legs(cv, y1, lx, rx, ly = 0, ry = 0) {
  for (const [fx, fy, hipX] of [[lx, 82 + ly, CX - 9], [rx, 82 + ry, CX + 9]]) {
    paintCapsule(cv, capsule(hipX, y1 - 3, fx, fy, 3, 2.8), 'CDEFGH', [-.1, .35, .7], 0);
    cv.stamp(BOOT, Math.round(fx) - 6, fy);
  }
}

/** Compose one full-cell pose. Arm and hammer coordinates are absolute cell pixels. */
function pose({ bob = 0, crownLag = 0, tilt = 0, lx = CX - 10, rx = CX + 10, ly = 0, ry = 0,
  lArm, rArm, ham, hamOpts = {}, hamFront = false, crackGlow = 0, crackLen = 1, crackWide = false, eyes = null, fx = [], sink = 99, legsOn = true }) {
  const cv = new Canvas(), y0 = 34 + bob, y1 = 72 + bob;
  if (legsOn) legs(cv, y1, lx, rx, ly, ry);
  if (lArm) arm(cv, ...lArm);
  const grip = a => ham && a && Math.hypot(a[4] - ham[0], a[5] - ham[1]) < 7;
  if (!hamFront && ham) { hammer(cv, ...ham, hamOpts); if (grip(lArm)) cv.stamp(FINGERS, Math.round(lArm[4]) - 6, Math.round(lArm[5]) + 3); }
  bell(cv, { y0, y1, tilt, crackGlow, crackLen, crackWide });
  const [ex, ey] = crown(cv, CX + Math.round(tilt * .4), 4 + bob + crownLag);
  if (eyes) for (const [x, y, c] of eyes) cv.set(ex + x, ey + y, c);
  if (rArm) arm(cv, ...rArm);
  if (hamFront && ham) { hammer(cv, ...ham, hamOpts); if (grip(rArm)) cv.stamp(FINGERS, Math.round(rArm[4]) - 6, Math.round(rArm[5]) + 3); }
  for (const [x, y, c] of fx) cv.set(x, y, c);
  for (let y = sink; y < H; y++) for (let x = 0; x < W; x++) cv.p[y][x] = '.';
  return cv.toString();
}

// ---- poses ----------------------------------------------------------------
const down = (a, b) => a.map((v, i) => i % 2 ? v + b : v);
const L_IDLE = [34, 41, 24, 54, 19, 65];
const R_IDLE = [62, 41, 73, 57, 74, 72];
const idle = (b, lag) => pose({ bob: b, crownLag: lag, lArm: down(L_IDLE, b), rArm: down(R_IDLE, b), ham: [19, 67 + b, 9, 81] });
// Eye flare and dim, in hood-map coordinates.
const FLARE = [[5, 8, 'η'], [6, 8, 'θ'], [7, 8, 'θ'], [8, 8, 'θ'], [9, 8, 'θ'], [10, 8, 'η'], [6, 9, 'ζ'], [9, 9, 'ζ']];
const DIM = [[6, 8, 'ζ'], [9, 8, 'ζ'], [6, 9, 'B'], [9, 9, 'B']];
const puff = (x, y, r) => { const o = []; for (let dy = -r; dy <= 0; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) if ((dx / (r + 1.5)) ** 2 + (dy / (r + .5)) ** 2 <= 1) o.push([x + dx, y + dy, dy < -r / 2 && dx < 0 ? 'p' : dy < -r / 3 ? 'o' : 'n']); return o; };
const arc = (cx, cy, r, a0, a1, w, tones) => { const o = []; for (let a = a0; a <= a1; a += .02) for (let k = 0; k < w; k++) o.push([Math.round(cx + Math.cos(a) * (r - k)), Math.round(cy + Math.sin(a) * (r - k)), tones[Math.min(tones.length - 1, Math.floor((a - a0) / (a1 - a0) * tones.length))]]); return o; };

// Walk: 3 px stride either side of the stance, 2 px bell sway, hammer scraping.
const walk = [
  { bob: 0, lx: CX - 13, rx: CX + 13, tilt: 2, r: 3, lag: 1 },
  { bob: 1, lx: CX - 12, rx: CX + 12, tilt: 1, r: 2, lag: 0 },
  { bob: 0, lx: CX - 10, ly: -2, rx: CX + 10, tilt: 0, r: 0, lag: -1 },
  { bob: 0, lx: CX - 7, rx: CX + 7, tilt: -2, r: -3, lag: 1 },
  { bob: 1, lx: CX - 8, rx: CX + 8, tilt: -1, r: -2, lag: 0 },
  { bob: 0, lx: CX - 10, rx: CX + 10, ry: -2, tilt: 0, r: 0, lag: -1 },
].map(({ bob, r, lag, ...rest }) => pose({ bob, crownLag: lag, ...rest, lArm: [34, 41 + bob, 24 - r, 54 + bob, 19 - r, 65 + bob],
  rArm: [62, 41 + bob, 73 + r, 57 + bob, 74 + r, 72 + bob], ham: [19 - r, 67 + bob, 9 - Math.abs(r) / 3, 81] }));

// Telegraph: drag, heave, wind-up (held 3), hammer high with a danger rim (held).
const telegraph = [
  pose({ bob: 2, lArm: [34, 43, 24, 58, 22, 70], rArm: [62, 43, 72, 58, 76, 70], ham: [22, 70, 10, 81] }),
  pose({ bob: 1, crownLag: 1, lArm: [34, 42, 22, 50, 22, 56], rArm: [62, 42, 74, 54, 78, 64], ham: [22, 56, 8, 52], eyes: FLARE }),
  pose({ bob: 0, crownLag: 1, lArm: [34, 41, 21, 44, 26, 36], rArm: [62, 41, 75, 48, 80, 54], ham: [26, 36, 12, 24], eyes: FLARE }),
  pose({ bob: -1, crownLag: 1, lArm: [34, 40, 20, 38, 24, 28], rArm: [62, 40, 76, 44, 82, 50], ham: [24, 28, 14, 12], hamOpts: { rim: true }, eyes: FLARE }),
];
const active = [
  pose({ bob: 0, tilt: 2, lArm: [34, 41, 25, 52, 24, 63], rArm: [62, 41, 76, 42, 76, 31], ham: [76, 31, 84, 17], hamFront: true, eyes: FLARE,
    fx: [...arc(50, 46, 42, -2.6, -1.2, 3, ['m', 'n', 'o', 'p'])] }),
  pose({ bob: 2, tilt: 3, lArm: [34, 43, 28, 56, 26, 68], rArm: [62, 43, 72, 50, 70, 64], ham: [70, 64, 82, 80], hamFront: true, eyes: FLARE,
    fx: [...puff(71, 87, 3), ...puff(92, 86, 2)] }),
  pose({ bob: 2, tilt: 3, lArm: [34, 43, 28, 56, 26, 68], rArm: [62, 43, 72, 50, 70, 64], ham: [70, 64, 82, 80], hamFront: true,
    fx: [...puff(69, 87, 4), ...puff(91, 85, 3)] }),
];
const recover = [
  pose({ bob: 2, tilt: 2, lArm: [34, 43, 26, 57, 23, 70], rArm: [62, 43, 72, 56, 70, 66], ham: [70, 66, 82, 81], hamFront: true, eyes: DIM }),
  pose({ bob: 1, lArm: [34, 42, 25, 56, 21, 68], rArm: [62, 42, 73, 58, 74, 73], ham: [21, 68, 11, 81] }),
  idle(0, 0),
];
// Death: crack splits, bell tilts, cracks blaze, hammer falls, bell drops and sinks.
const death = [
  pose({ crackGlow: 1, crackWide: true, eyes: FLARE, lArm: L_IDLE, rArm: R_IDLE, ham: [19, 67, 9, 81] }),
  pose({ bob: 1, tilt: -3, crownLag: 1, crackGlow: 1, crackWide: true, eyes: FLARE, lArm: [34, 42, 24, 56, 20, 68], rArm: [62, 42, 72, 58, 72, 72], ham: [20, 68, 9, 81] }),
  pose({ crackGlow: 1, eyes: FLARE, lArm: L_IDLE, rArm: R_IDLE, ham: [19, 67, 9, 81] }),
  pose({ bob: 2, crackGlow: 1, eyes: FLARE, lArm: [34, 43, 26, 58, 24, 72], rArm: [62, 43, 72, 59, 73, 74], ham: [24, 80, 10, 82] }),
  pose({ bob: 5, tilt: -2, crownLag: 1, crackGlow: 1, lx: CX - 14, rx: CX + 14, lArm: [34, 46, 27, 62, 25, 76], rArm: [62, 46, 72, 62, 74, 77], ham: [24, 82, 10, 83] }),
  pose({ bob: 12, tilt: -3, crownLag: 2, crackGlow: 1, eyes: DIM, legsOn: false, lArm: [34, 53, 24, 66, 18, 78], rArm: [62, 53, 74, 66, 79, 78] }),
  pose({ bob: 22, crownLag: 1, crackGlow: 1, eyes: DIM, legsOn: false, sink: 88 }),
  pose({ bob: 66, eyes: DIM, legsOn: false, sink: 88 }),
  pose({ bob: 77, legsOn: false, sink: 88 }),
  pose({ bob: 81, legsOn: false, sink: 88 }),
];

export const parts = {
  idle0: idle(0, 0), idle1: idle(1, -1), idle2: idle(1, 0), idle3: idle(0, 1),
  ...Object.fromEntries(walk.map((m, i) => ['walk' + i, m])),
  ...Object.fromEntries(telegraph.map((m, i) => ['tele' + i, m])),
  ...Object.fromEntries(active.map((m, i) => ['act' + i, m])),
  ...Object.fromEntries(recover.map((m, i) => ['rec' + i, m])),
  ...Object.fromEntries(death.map((m, i) => ['die' + i, m])),
};

const seq = (prefix, holds) => holds.map((hold, i) => ({ hold, layers: [{ part: prefix + i, x: 0, y: 0 }] }));
export const poses = {
  idle: seq('idle', [3, 3, 3, 3]),
  walk: seq('walk', [2, 2, 2, 2, 2, 2]),
  telegraph: seq('tele', [2, 2, 3, 5]),
  active: seq('act', [3, 5, 4]),
  recover: seq('rec', [4, 4, 4]),
  death: seq('die', [1, 1, 1, 1, 1, 1, 2, 1, 1, 2]),
};
export const shadow = 25;
