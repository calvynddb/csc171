// Warden: drowned gaoler behind a cracked cell door. Faces right, key light top-left.

export const parts = {
  head: `
    ..............
    .....HHHH.....
    ...HHHHHGGG...
    ..HHHHGGGGFF..
    .HHHGGGGGFFFE.
    .HHGGGGGFFFEE.
    .HGGGGFFFFEED.
    .AAAAAAAAAAAA.
    .AAηθθAAηθθAA.
    .AAζηηAAζηηAA.
    .HGGGFFFEEEDD.
    .GGFFFEEEDDDC.
    ..DDDDDDCCCC..
    ....AAAAAA....
    ....AAAAAA....
    ..............
  `,
  torso: `
    .....................
    .HHHHHHHAAAAAAGGGGGG.
    .HHHHHHGGAAAAGGGGGFF.
    .HHGGGGGGGGGGGFFFFFE.
    .GGGGGGGGGGGFFFFGFEE.
    .GGGGGGGGFFFFGEFEEED.
    .FFFFFFFFFGEEEEEEDDD.
    .EEEFFFGEEEEEEDDDDDD.
    .FFFFGEEDDDDDDDDDCCC.
    .FFEEDDDDDDDDDCCCCCC.
    .AAAAAAAAAAAAAAAAAAA.
    .GGGGGGGFFFFEEEEDDDD.
    .DDDDDDDDDDDDCCCCCCC.
    .iiiiiiheeeehhhggggg.
    .hhhhhggddddggggggEE.
    ..HGGFFEA.....GFFED..
    ..GGFFEDA.....FEEDD..
    ..CCCCCCC.....CCCCC..
    .....................
  `,
  pauldron: `
    .............
    ..HHHHHHH....
    .HHHHHHHGGG..
    .HppoHGGGGGG.
    .HpomGGppoGF.
    .HolmGGoomFF.
    .GGGGGGGllFE.
    .AAAAAAAAAAA.
    .HGGGFFFEEDD.
    ..AAAAAAAAA..
    .............
  `,
  arm: `
    ...........
    ..GGFFEEA..
    ..FFEEDDA..
    ..AAAAAAA..
    .HHHHGGGGA.
    .HGGGGGFFA.
    .GGGFFFFEA.
    .AAAAAAAAA.
    .HGAGFAFEA.
    .GFAFEAEDA.
    .EDADDADCA.
    ..CCCCCCA..
    ...........
  `,
  leg: `
    ...........
    ..GGFFEDC..
    ..FFEEDDC..
    .HHHGGGFFE.
    .HGGGFFEED.
    .DDDDDDDDC.
    ..GFFEEDC..
    ..QRRQQPP..
    .HHGGGFFED.
    .GGFFFEEDDD
    .EEDDDDCCCC
  `,
  door: `
    .....................
    .....kkkkkjjjjj......
    ...kkkkkjjAjjiiiii...
    .AHHHHHGGGGGGGFFFEE..
    .ACCCCCCCCCCCCCCCCC..
    .AkkjhkkjhAjihhiihg..
    .AkppokkjhAjihhiihg..
    .AkpomkkjhAAihhiihg..
    .AkolmkkjhhAihhiihg..
    .AkkjhkkjhAjeeeeihgH.
    .AkkjhkkjeAeffeeehgE.
    .AkkjhkkjeAeehheehgC.
    .AkkjhkkjeAeehheehgH.
    .AkkjhkkjdAdeeeedhgE.
    .AkkjhkkjhAjddddihgC.
    .AkkjhkkjhAjihhiihg..
    .AkkjhkkjAjjihhiihg..
    .AHHHHHGGAGGGGFFFEE..
    .ACCCCCCCACCCCCCCCC..
    .AkjjhkjjhAihhhppog..
    .AkjjhkjjhAihhhpomg..
    .AkjjhkjjhhAhhholmg..
    .AjjihjjihhAhhgiggg..
    .ARQihRQihhQRhgRQgg..
    .ARRQhRRQhgRRQgRRQg..
    .....................
  `,
  heap: `
    ..........................
    ........HHHGG.............
    ......HHGGGFFEE...........
    ......GAηθAAηθA...kjj.....
    ..HHG.FEEDDDDDD.kkjjiih...
    .HGGFFFEEDDGGFFFEEAjhhhg..
    .GFFEEEDDDGFFEEDDDHHGGFEd.
    .DDDDCCCCDEEDDDCCCjjAhhgg.
    ..........................
  `,
  rubble: `
    ..............
    ....HHGG......
    ..HHGFFEEdd...
    .GFFEEDDcjjih.
    ..............
  `,
  slab: `
    .........................
    ....kkkjHHjjjjjHHjjii....
    ..kkjjhjHDjjjhjHDiihhg...
    .kjjjhiiGDiiiheeGDhhhgg..
    .iihhhggFCAAAAddFCgggggg.
    .RRQQggqECqqgggqECqRQggq.
    .........................
  `,
  strap: `
    tt............
    sstt..........
    qssstt........
    .qqssstt......
    ...qqssstt....
    .....qqssstt..
    .......qqssstt
    .........qqsss
    ...........qqq
  `,
  smear: `
    .....................
    .......kkkkkkk.......
    ....kkkkkkkkkkkjj....
    ..kkkjj.......jjjii..
    .jj.............iii..
    .....................
  `,
  dust: `
    ................
    ......pp........
    ..pp..oopp......
    .oonn.nnoo..pp..
    .nnmm.mmnn.oonn.
    ................
  `,
};

// Each pose: [x, y] nudges from the rest position, per body group.
const rest = { head: [17, 16], torso: [15, 29], pauldron: [13, 29], arm: [14, 36], legL: [16, 47], legR: [25, 47], strap: [17, 33], door: [29, 28] };
const pose = (hold, move = {}, extra = []) => {
  const { all = [0, 0], top = [0, 0] } = move;
  const layer = (part, name, upper) => ({
    part,
    x: rest[name][0] + all[0] + (upper ? top[0] : 0) + (move[name]?.[0] ?? 0),
    y: rest[name][1] + all[1] + (upper ? top[1] : 0) + (move[name]?.[1] ?? 0),
  });
  return { hold, layers: [
    layer('arm', 'arm', true), layer('leg', 'legL'), layer('leg', 'legR'),
    layer('torso', 'torso', true), layer('pauldron', 'pauldron', true), layer('head', 'head', true),
    layer('strap', 'strap', true), layer('door', 'door'), ...extra,
  ] };
};

// 1 px warning rim: recolour the top and side edge of the finished silhouette.
const rimmed = (name, { hold, layers }) => {
  const grid = Array.from({ length: 64 }, () => Array(64).fill('.'));
  for (const { part, x, y } of layers) parts[part].trim().split('\n').forEach((row, py) => [...row.trim()].forEach((c, px) => {
    if (c !== '.') grid[y + py][x + px] = c;
  }));
  const open = (x, y) => grid[y]?.[x] === '.';
  parts[name] = grid.map((row, y) => row.map((c, x) => c !== '.' && y < 47 && (open(x - 1, y) || open(x + 1, y) || open(x, y - 1)) ? 'ν' : c).join('')).join('\n');
  // The grid is trimmed on parse only at line ends, so full-cell offsets stay 0.
  return { hold, layers: [{ part: name, x: 0, y: 0 }] };
};

export const poses = {
  idle: [
    pose(3),
    pose(3, { top: [0, -1] }),
    pose(3, { top: [0, -1], door: [0, -1] }),
    pose(3, { door: [0, -1] }),
  ],
  walk: [
    pose(2, { legL: [-1, 0], legR: [2, 0], arm: [1, 0] }),
    pose(2, { top: [0, 1], legL: [0, 0], legR: [1, 0] }),
    pose(2, { top: [0, -1], door: [0, -1], legL: [1, -2], legR: [-1, 0] }),
    pose(2, { legL: [2, 0], legR: [-1, 0], arm: [-1, 0] }),
    pose(2, { top: [0, 1], legL: [1, 0] }),
    pose(2, { top: [0, -1], door: [0, -1], legL: [-1, 0], legR: [0, -2] }),
  ],
  telegraph: [
    pose(2, { top: [-1, 2], door: [-1, -1], legL: [-1, 0] }),
    pose(3, { top: [-1, 1], door: [0, -7], arm: [0, -3], legL: [-1, 0], legR: [1, 0] }),
    rimmed('windup', pose(7, { top: [-1, 1], door: [0, -14], arm: [0, -6], legL: [-1, 0], legR: [1, 0] })),
  ],
  active: [
    pose(2, { top: [1, 0], door: [1, -7], legL: [-1, 0], legR: [2, 0] }, [{ part: 'smear', x: 29, y: 17 }]),
    pose(5, { top: [2, 3], door: [1, 2], arm: [0, -1], legL: [-1, 0], legR: [2, 0] }, [{ part: 'dust', x: 43, y: 52 }]),
    pose(5, { top: [1, 2], door: [1, 2], legL: [-1, 0], legR: [2, 0] }),
  ],
  recover: [
    pose(5, { top: [1, 3], head: [1, 2], door: [1, 2], legL: [-1, 0], legR: [1, 0] }),
    pose(4, { top: [0, 2], head: [0, 1], door: [0, 1] }),
    pose(3),
  ],
  death: [
    pose(3, { top: [-1, 2], head: [-1, 0], door: [0, 1] }),
    pose(3, { top: [0, 5], head: [1, 2], door: [1, 2], legL: [-1, 0], legR: [2, 0], arm: [0, -3] }),
    { hold: 1, layers: [{ part: 'arm', x: 13, y: 43 }, { part: 'torso', x: 15, y: 38 }, { part: 'pauldron', x: 13, y: 38 }, { part: 'head', x: 19, y: 30 }, { part: 'slab', x: 26, y: 51 }] },
    { hold: 2, layers: [{ part: 'heap', x: 19, y: 49 }] },
    { hold: 3, layers: [{ part: 'rubble', x: 25, y: 53 }] },
  ],
  hop: [
    pose(2, { top: [0, 3], door: [0, 2], legL: [-1, 0], legR: [1, 0] }),
    pose(3, { all: [0, -7], top: [0, -1], door: [0, 1] }),
    pose(4, { all: [0, -10], legL: [1, -2], legR: [-1, -2], arm: [0, -2] }),
    pose(3, { all: [0, -4], door: [0, -2], arm: [0, -3] }),
  ],
  land: [
    pose(4, { top: [0, 4], door: [0, 2], arm: [0, -1], legL: [-1, 0], legR: [2, 0] }),
    pose(4, { top: [0, 2], door: [0, 1], legL: [-1, 0], legR: [1, 0] }),
    pose(4),
  ],
};

export const shadow = 17;
