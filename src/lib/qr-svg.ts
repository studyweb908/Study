// Minimal offline QR Code encoder (Byte mode, Level L, Versions 1-8, max ~192 UTF-8 bytes)
// Supports standard UPI deep links (`upi://pay?...`) cleanly without external network requests.

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data: number[], ecCount: number): number[] {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Array(data.length + ecCount).fill(0);
  for (let i = 0; i < data.length; i++) res[i] = data[i];
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Level L capacities & RS blocks for versions 1..10
type VersionSpec = {
  version: number;
  size: number;
  totalDataBytes: number;
  ecPerBlock: number;
  blocksGroup1: [number, number]; // [count, dataBytes]
  blocksGroup2?: [number, number];
  alignCenters: number[];
};

const VERSION_SPECS: VersionSpec[] = [
  { version: 1, size: 21, totalDataBytes: 19, ecPerBlock: 7, blocksGroup1: [1, 19], alignCenters: [] },
  { version: 2, size: 25, totalDataBytes: 34, ecPerBlock: 10, blocksGroup1: [1, 34], alignCenters: [6, 18] },
  { version: 3, size: 29, totalDataBytes: 55, ecPerBlock: 15, blocksGroup1: [1, 55], alignCenters: [6, 22] },
  { version: 4, size: 33, totalDataBytes: 80, ecPerBlock: 20, blocksGroup1: [1, 80], alignCenters: [6, 26] },
  { version: 5, size: 37, totalDataBytes: 108, ecPerBlock: 26, blocksGroup1: [1, 108], alignCenters: [6, 30] },
  { version: 6, size: 41, totalDataBytes: 136, ecPerBlock: 18, blocksGroup1: [2, 68], alignCenters: [6, 34] },
  { version: 7, size: 45, totalDataBytes: 156, ecPerBlock: 20, blocksGroup1: [2, 78], alignCenters: [6, 22, 38] },
  { version: 8, size: 49, totalDataBytes: 194, ecPerBlock: 24, blocksGroup1: [2, 97], alignCenters: [6, 24, 42] },
  { version: 9, size: 53, totalDataBytes: 232, ecPerBlock: 30, blocksGroup1: [2, 116], alignCenters: [6, 26, 46] },
  { version: 10, size: 57, totalDataBytes: 274, ecPerBlock: 18, blocksGroup1: [2, 68], blocksGroup2: [2, 69], alignCenters: [6, 28, 50] },
];

// BCH(15,5) format bits for Level L (01) and masks 0..7
const FORMAT_INFO_L = [
  0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976,
];

// Version information 18-bit BCH for versions 7..10
const VERSION_INFO_BITS: Record<number, number> = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
  10: 0x0a4d3,
};

function encodeBytesToCodewords(bytes: Uint8Array, spec: VersionSpec): number[] {
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  // Mode: Byte (0100)
  pushBits(0b0100, 4);
  const countBits = spec.version <= 9 ? 8 : 16;
  pushBits(bytes.length, countBits);
  for (const b of bytes) pushBits(b, 8);

  const totalDataBits = spec.totalDataBytes * 8;
  const term = Math.min(4, totalDataBits - bits.length);
  pushBits(0, term);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    codewords.push(val);
  }

  let padToggle = 0;
  while (codewords.length < spec.totalDataBytes) {
    codewords.push(padToggle % 2 === 0 ? 0xec : 0x11);
    padToggle++;
  }

  // Split into RS blocks & interleave
  const blocks: { data: number[]; ec: number[] }[] = [];
  let offset = 0;
  const addGroup = (count: number, dataLen: number) => {
    for (let i = 0; i < count; i++) {
      const slice = codewords.slice(offset, offset + dataLen);
      offset += dataLen;
      blocks.push({ data: slice, ec: rsComputeEc(slice, spec.ecPerBlock) });
    }
  };
  addGroup(spec.blocksGroup1[0], spec.blocksGroup1[1]);
  if (spec.blocksGroup2) addGroup(spec.blocksGroup2[0], spec.blocksGroup2[1]);

  const out: number[] = [];
  const maxDataLen = Math.max(...blocks.map((b) => b.data.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const b of blocks) if (i < b.data.length) out.push(b.data[i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const b of blocks) out.push(b.ec[i]);
  }
  return out;
}

function buildMatrix(spec: VersionSpec, stream: number[]): boolean[][] {
  const n = spec.size;
  const modules: number[][] = Array.from({ length: n }, () => new Array(n).fill(-1));
  const reserved: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));

  const setFixed = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    modules[r][c] = dark ? 1 : 0;
    reserved[r][c] = true;
  };

  const placeFinder = (row: number, col: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isDark =
          inOuter &&
          (dr === 0 ||
            dr === 6 ||
            dc === 0 ||
            dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFixed(r, c, isDark);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    const dark = i % 2 === 0;
    if (!reserved[6][i]) setFixed(6, i, dark);
    if (!reserved[i][6]) setFixed(i, 6, dark);
  }

  // Alignment patterns
  const centers = spec.alignCenters;
  for (const rCenter of centers) {
    for (const cCenter of centers) {
      if (reserved[rCenter][cCenter]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isDark =
            Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0);
          setFixed(rCenter + dr, cCenter + dc, isDark);
        }
      }
    }
  }

  // Reserve format info strips + dark module
  setFixed(n - 8, 8, true);
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      if (!reserved[8][i]) setFixed(8, i, false);
      if (!reserved[i][8]) setFixed(i, 8, false);
    }
  }
  for (let i = n - 8; i < n; i++) {
    if (!reserved[8][i]) setFixed(8, i, false);
    if (i > n - 8 && !reserved[i][8]) setFixed(i, 8, false);
  }

  // Reserve version info for version >= 7
  const vBits = VERSION_INFO_BITS[spec.version];
  if (vBits !== undefined) {
    for (let i = 0; i < 18; i++) {
      const dark = ((vBits >> i) & 1) === 1;
      const r = Math.floor(i / 3);
      const c = n - 11 + (i % 3);
      setFixed(r, c, dark);
      setFixed(c, r, dark);
    }
  }

  // Place data bits zig-zag
  const bitStream: number[] = [];
  for (const byte of stream) {
    for (let b = 7; b >= 0; b--) bitStream.push((byte >> b) & 1);
  }
  let bitIdx = 0;
  let upward = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < n; step++) {
      const r = upward ? n - 1 - step : step;
      for (const dc of [0, -1]) {
        const c = right + dc;
        if (!reserved[r][c]) {
          modules[r][c] = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
        }
      }
    }
    upward = !upward;
  }

  // Try mask 0..7 and pick lowest penalty
  const maskFns: ((r: number, c: number) => boolean)[] = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  let bestMatrix: number[][] = modules;
  let bestScore = Infinity;

  for (let m = 0; m < 8; m++) {
    const candidate = modules.map((row, r) =>
      row.map((val, c) => (reserved[r][c] ? val : maskFns[m](r, c) ? val ^ 1 : val))
    );
    // Write format info
    const fmt = FORMAT_INFO_L[m];
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> i) & 1;
      if (i < 6) candidate[8][i] = bit;
      else if (i < 8) candidate[8][i + 1] = bit;
      else candidate[n - 15 + i][8] = bit;

      if (i < 8) candidate[8][n - 1 - i] = bit;
      else if (i === 8) candidate[7][8] = bit;
      else candidate[14 - i][8] = bit;
    }

    // Simplified penalty (run-lengths + 2x2 blocks + balance)
    let penalty = 0;
    for (let r = 0; r < n; r++) {
      let run = 1;
      for (let c = 1; c < n; c++) {
        if (candidate[r][c] === candidate[r][c - 1]) {
          run++;
          if (run === 5) penalty += 3;
          else if (run > 5) penalty += 1;
        } else {
          run = 1;
        }
      }
    }
    for (let c = 0; c < n; c++) {
      let run = 1;
      for (let r = 1; r < n; r++) {
        if (candidate[r][c] === candidate[r - 1][c]) {
          run++;
          if (run === 5) penalty += 3;
          else if (run > 5) penalty += 1;
        } else {
          run = 1;
        }
      }
    }
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const v = candidate[r][c];
        if (
          v === candidate[r + 1][c] &&
          v === candidate[r][c + 1] &&
          v === candidate[r + 1][c + 1]
        ) {
          penalty += 3;
        }
      }
    }
    if (penalty < bestScore) {
      bestScore = penalty;
      bestMatrix = candidate;
    }
  }

  return bestMatrix.map((row) => row.map((v) => v === 1));
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec = VERSION_SPECS.find((v) => {
    const headerBits = 4 + (v.version <= 9 ? 8 : 16);
    return Math.ceil((headerBits + bytes.length * 8) / 8) <= v.totalDataBytes;
  });
  if (!spec) {
    throw new Error("Input too long for compact QR encoder.");
  }
  const stream = encodeBytesToCodewords(bytes, spec);
  return buildMatrix(spec, stream);
}
