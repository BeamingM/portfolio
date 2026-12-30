/**
 * ISO/IEC 18004 QR Code SVG Matrix Generator (Versions 1-10, Byte Mode, ECC-M)
 * Self-contained encoder for URLs up to 213 bytes (supports long preview URLs + 64-hex booth codes).
 */

interface VersionSpec {
  version: number;
  size: number;
  ecPerBlock: number;
  group1Blocks: number;
  group1Data: number;
  group2Blocks: number;
  group2Data: number;
  alignmentCenters: number[];
}

// ECC Level M parameters for Versions 1-10 (ISO/IEC 18004 Table 9 & Annex E)
const VERSION_SPECS: VersionSpec[] = [
  { version: 1, size: 21, ecPerBlock: 10, group1Blocks: 1, group1Data: 16, group2Blocks: 0, group2Data: 0, alignmentCenters: [] },
  { version: 2, size: 25, ecPerBlock: 16, group1Blocks: 1, group1Data: 28, group2Blocks: 0, group2Data: 0, alignmentCenters: [6, 18] },
  { version: 3, size: 29, ecPerBlock: 26, group1Blocks: 1, group1Data: 44, group2Blocks: 0, group2Data: 0, alignmentCenters: [6, 22] },
  { version: 4, size: 33, ecPerBlock: 18, group1Blocks: 2, group1Data: 32, group2Blocks: 0, group2Data: 0, alignmentCenters: [6, 26] },
  { version: 5, size: 37, ecPerBlock: 24, group1Blocks: 2, group1Data: 43, group2Blocks: 0, group2Data: 0, alignmentCenters: [6, 30] },
  { version: 6, size: 41, ecPerBlock: 16, group1Blocks: 4, group1Data: 27, group2Blocks: 0, group2Data: 0, alignmentCenters: [6, 34] },
  { version: 7, size: 45, ecPerBlock: 18, group1Blocks: 4, group1Data: 31, group2Blocks: 0, group2Data: 0, alignmentCenters: [6, 22, 38] },
  { version: 8, size: 49, ecPerBlock: 22, group1Blocks: 2, group1Data: 38, group2Blocks: 2, group2Data: 39, alignmentCenters: [6, 24, 42] },
  { version: 9, size: 53, ecPerBlock: 22, group1Blocks: 3, group1Data: 36, group2Blocks: 2, group2Data: 37, alignmentCenters: [6, 26, 46] },
  { version: 10, size: 57, ecPerBlock: 26, group1Blocks: 4, group1Data: 43, group2Blocks: 1, group2Data: 44, alignmentCenters: [6, 28, 50] },
];

// GF(256) lookup tables with primitive polynomial 0x11D (285)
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

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    for (let j = 0; j < ecCount - 1; j++) {
      res[j] = res[j + 1];
    }
    res[ecCount - 1] = 0;
    for (let j = 0; j < ecCount; j++) {
      res[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return res;
}

function totalDataCodewords(spec: VersionSpec): number {
  return spec.group1Blocks * spec.group1Data + spec.group2Blocks * spec.group2Data;
}

function encodeBytes(text: string): { spec: VersionSpec; codewords: number[] } {
  const bytes = new TextEncoder().encode(text);
  // Byte mode: 4-bit mode + count bits (8 for V1-9, 16 for V10+) + bytes + up to 4 terminator bits
  const spec = VERSION_SPECS.find((v) => {
    const countBits = v.version >= 10 ? 16 : 8;
    const maxDataBits = totalDataCodewords(v) * 8;
    return 4 + countBits + bytes.length * 8 <= maxDataBits;
  });
  if (!spec) {
    throw new Error(`QR payload too long (${bytes.length} bytes)`);
  }

  const totalData = totalDataCodewords(spec);
  const countBits = spec.version >= 10 ? 16 : 8;
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, countBits);
  for (const b of bytes) {
    pushBits(b, 8);
  }

  // Terminator up to 4 zero bits
  const maxBits = totalData * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);

  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const dataBytes: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) {
      byte = (byte << 1) | bits[i + j];
    }
    dataBytes.push(byte);
  }

  const padPatterns = [0xec, 0x11];
  let padIdx = 0;
  while (dataBytes.length < totalData) {
    dataBytes.push(padPatterns[padIdx % 2]);
    padIdx++;
  }

  // Split into Group 1 & Group 2 blocks and compute EC per block
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let b = 0; b < spec.group1Blocks; b++) {
    const block = Uint8Array.from(dataBytes.slice(offset, offset + spec.group1Data));
    offset += spec.group1Data;
    dataBlocks.push(block);
    ecBlocks.push(rsRemainder(block, spec.ecPerBlock));
  }
  for (let b = 0; b < spec.group2Blocks; b++) {
    const block = Uint8Array.from(dataBytes.slice(offset, offset + spec.group2Data));
    offset += spec.group2Data;
    dataBlocks.push(block);
    ecBlocks.push(rsRemainder(block, spec.ecPerBlock));
  }

  // Interleave data codewords, then EC codewords
  const codewords: number[] = [];
  const maxBlockData = Math.max(spec.group1Data, spec.group2Data);
  for (let i = 0; i < maxBlockData; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) {
        codewords.push(block[i]);
      }
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const ec of ecBlocks) {
      codewords.push(ec[i]);
    }
  }

  return { spec, codewords };
}

function computeFormatBits(maskPattern: number): number {
  // ECC M = 00
  const data = (0b00 << 3) | (maskPattern & 0b111);
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= poly << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function computeVersionBits(version: number): number {
  // BCH(18, 6) with generator polynomial x^12 + x^11 + x^10 + x^9 + x^8 + x^5 + x^2 + 1
  const poly = 0b1111100100101;
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) {
      rem ^= poly << (i - 12);
    }
  }
  return (version << 12) | rem;
}

function buildBaseMatrix(spec: VersionSpec): {
  modules: boolean[][];
  isFunction: boolean[][];
} {
  const { size, version, alignmentCenters } = spec;
  const modules = Array.from({ length: size }, () => Array(size).fill(false));
  const isFunction = Array.from({ length: size }, () => Array(size).fill(false));

  const setFn = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    modules[r][c] = dark;
    isFunction[r][c] = true;
  };

  // Finder patterns (7x7) + 1px white separator
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const onInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFn(r, c, inBox && (onOuter || onInner));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns for V2-V10 (skipping corners overlapping finder patterns)
  for (const centerR of alignmentCenters) {
    for (const centerC of alignmentCenters) {
      const overlapsTopLeft = centerR < 9 && centerC < 9;
      const overlapsTopRight = centerR < 9 && centerC > size - 10;
      const overlapsBottomLeft = centerR > size - 10 && centerC < 9;
      if (overlapsTopLeft || overlapsTopRight || overlapsBottomLeft) continue;

      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFn(centerR + dr, centerC + dc, dist !== 1);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0;
    if (!isFunction[6][i]) setFn(6, i, dark);
    if (!isFunction[i][6]) setFn(i, 6, dark);
  }

  // Dark module
  setFn(size - 8, 8, true);

  // Reserve format info strips
  for (let i = 0; i <= 8; i++) {
    if (!isFunction[8][i]) setFn(8, i, false);
    if (!isFunction[i][8]) setFn(i, 8, false);
  }
  for (let i = size - 8; i < size; i++) {
    if (!isFunction[8][i]) setFn(8, i, false);
  }
  for (let i = size - 7; i < size; i++) {
    if (!isFunction[i][8]) setFn(i, 8, false);
  }

  // Version information blocks (mandatory for V7+)
  if (version >= 7) {
    const bits = computeVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFn(a, b, dark); // Bottom-left 3x6 block
      setFn(b, a, dark); // Top-right 6x3 block
    }
  }

  return { modules, isFunction };
}

function drawFormatInfo(modules: boolean[][], maskPattern: number): void {
  const size = modules.length;
  const bits = computeFormatBits(maskPattern);

  for (let i = 0; i < 6; i++) {
    const bit = ((bits >>> i) & 1) === 1;
    modules[i][8] = bit;
    modules[8][size - 1 - i] = bit;
  }
  modules[7][8] = ((bits >>> 6) & 1) === 1;
  modules[8][size - 7] = ((bits >>> 6) & 1) === 1;
  modules[8][8] = ((bits >>> 7) & 1) === 1;
  modules[8][size - 8] = ((bits >>> 7) & 1) === 1;
  modules[8][7] = ((bits >>> 8) & 1) === 1;
  modules[size - 7][8] = ((bits >>> 8) & 1) === 1;

  for (let i = 9; i < 15; i++) {
    const bit = ((bits >>> i) & 1) === 1;
    modules[8][14 - i] = bit;
    modules[size - 15 + i][8] = bit;
  }
}

function maskCondition(pattern: number, r: number, c: number): boolean {
  switch (pattern) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function penaltyScore(modules: boolean[][]): number {
  const size = modules.length;
  let score = 0;

  // Rule 1: 5+ consecutive same-color modules in rows/cols
  for (let r = 0; r < size; r++) {
    let runColor = modules[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (modules[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  }

  for (let c = 0; c < size; c++) {
    let runColor = modules[0][c];
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (modules[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const b = modules[r][c];
      if (
        b === modules[r][c + 1] &&
        b === modules[r + 1][c] &&
        b === modules[r + 1][c + 1]
      ) {
        score += 3;
      }
    }
  }

  // Rule 4: Balance of dark modules
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) darkCount++;
    }
  }
  const percent = (darkCount * 100) / (size * size);
  const prevMult5 = Math.floor(percent / 5) * 5;
  const nextMult5 = prevMult5 + 5;
  score += Math.min(Math.abs(prevMult5 - 50) / 5, Math.abs(nextMult5 - 50) / 5) * 10;

  return score;
}

export function generateQrMatrix(text: string): boolean[][] {
  const { spec, codewords } = encodeBytes(text);
  const { modules, isFunction } = buildBaseMatrix(spec);

  // Place data bits in zig-zag order
  const allBits: number[] = [];
  for (const cw of codewords) {
    for (let b = 7; b >= 0; b--) {
      allBits.push((cw >>> b) & 1);
    }
  }

  let bitIdx = 0;
  let upward = true;
  for (let right = spec.size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // Skip vertical timing column
    for (let vert = 0; vert < spec.size; vert++) {
      const r = upward ? spec.size - 1 - vert : vert;
      for (let lr = 0; lr < 2; lr++) {
        const c = right - lr;
        if (!isFunction[r][c]) {
          modules[r][c] = bitIdx < allBits.length ? allBits[bitIdx] === 1 : false;
          bitIdx++;
        }
      }
    }
    upward = !upward;
  }

  // Try all 8 masks and choose the lowest penalty
  let bestScore = Infinity;
  let bestMatrix: boolean[][] = modules;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = modules.map((row, r) =>
      row.map((val, c) =>
        isFunction[r][c] ? val : val !== maskCondition(mask, r, c)
      )
    );
    drawFormatInfo(candidate, mask);
    const score = penaltyScore(candidate);
    if (score < bestScore) {
      bestScore = score;
      bestMatrix = candidate;
    }
  }

  return bestMatrix;
}
