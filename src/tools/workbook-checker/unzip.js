// Unpacks the parts of an .xlsx file, which is a zip. R7, R8 and R9 in
// specs/workbook-checker.md. The browser does the unpacking itself, and never more than it
// is asked for.

const END = 0x06054b50;
const ENTRY = 0x02014b50;
const LOCAL = 0x04034b50;
const IN_EXTRA = 0xffffffff;
// The end of the list, and a remark of up to 65,535 bytes after it.
const MOST_END = 22 + 65535;
// Goes in at once. Packed as tightly as it can be, it unpacks to about 4 MB.
const PIECE = 4096;

export class FileProblem extends Error {
  constructor(problem) {
    super(problem);
    this.problem = problem;
  }
}

// Numbers over 4 GB are in a part of their own, in this order.
function largeNumbers(view, from, size, numbers) {
  let at = from;
  while (at + 4 <= from + size) {
    const id = view.getUint16(at, true);
    const length = view.getUint16(at + 2, true);
    if (id === 1) {
      let place = at + 4;
      return numbers.map((number) => {
        if (number !== IN_EXTRA) return number;
        place += 8;
        return Number(view.getBigUint64(place - 8, true));
      });
    }
    at += 4 + length;
  }
  return numbers;
}

function listOf(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== END) {
    if (end === 0 || end < bytes.length - MOST_END) return null;
    end -= 1;
  }
  if (end < 0) return null;
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const parts = new Map();
  const names = new TextDecoder();
  for (let nr = 0; nr < count; nr += 1) {
    if (view.getUint32(at, true) !== ENTRY) return null;
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const start = at + 46;
    const name = names
      .decode(bytes.subarray(start, start + nameLength))
      .replaceAll('\\', '/')
      .replace(/^\/+/, '');
    const [size, packed, offset] = largeNumbers(
      view,
      start + nameLength,
      extraLength,
      [at + 24, at + 20, at + 42].map((place) => view.getUint32(place, true)),
    );
    const isLocked = (view.getUint16(at + 8, true) & 1) === 1;
    const method = view.getUint16(at + 10, true);
    // A name with ".." in it goes nowhere.
    if (!name.split('/').includes('..') && !parts.has(name))
      parts.set(name, { name, size, packed, offset, method, isLocked });
    at = start + nameLength + extraLength + view.getUint16(at + 32, true);
  }
  return parts;
}
// { parts }: a Map from the name of a part to where it is. Or { problem }.
export function partsIn(bytes) {
  let parts = null;
  try {
    parts = listOf(bytes);
  } catch {
    // A place that is outside the file.
  }
  return parts ? { parts } : { problem: 'damaged' };
}

function packedBytes(bytes, { offset, packed }) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  if (view.getUint32(offset, true) !== LOCAL) throw new FileProblem('damaged');
  const start =
    offset +
    30 +
    view.getUint16(offset + 26, true) +
    view.getUint16(offset + 28, true);
  if (start + packed > bytes.length) throw new FileProblem('damaged');
  return bytes.subarray(start, start + packed);
}
const inPieces = (bytes) => {
  let at = 0;
  return new ReadableStream(
    {
      pull(controller) {
        if (at >= bytes.length) return controller.close();
        controller.enqueue(bytes.slice(at, at + PIECE));
        at += PIECE;
        return undefined;
      },
    },
    { highWaterMark: 0 },
  );
};

// read(part) gives the bytes of a part. Together they may be no more than most.
export function unpacker(bytes, { most }) {
  let total = 0;
  async function unpack(part) {
    if (part.isLocked || ![0, 8].includes(part.method))
      throw new FileProblem('damaged');
    if (total + part.size > most) throw new FileProblem('large');
    const packed = packedBytes(bytes, part);
    if (part.method === 0) {
      total += packed.length;
      if (total > most) throw new FileProblem('large');
      return packed;
    }
    let open;
    try {
      open = new DecompressionStream('deflate-raw');
    } catch {
      throw new FileProblem('browser');
    }
    // The list can say anything, so what comes out is counted too.
    const reader = inPieces(packed).pipeThrough(open).getReader();
    const pieces = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (total + size > most) {
        reader.cancel().catch(() => {});
        throw new FileProblem('large');
      }
      pieces.push(value);
    }
    total += size;
    const whole = new Uint8Array(size);
    let at = 0;
    for (const piece of pieces) {
      whole.set(piece, at);
      at += piece.length;
    }
    return whole;
  }
  return {
    async read(part) {
      try {
        return await unpack(part);
      } catch (error) {
        throw error instanceof FileProblem ? error : new FileProblem('damaged');
      }
    },
  };
}
