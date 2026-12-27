// Makes a zip file in the browser. The files go in as they are, without
// compression, because a tool only ever zips a little text, or pictures that can't get
// smaller.

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  }
  return value;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
  return ~crc >>> 0;
}

// fields: [size in bytes, value], written lowest byte first.
function record(...fields) {
  return Uint8Array.from(
    fields.flatMap(([size, value]) =>
      Array.from(
        { length: size },
        (_, i) => Math.floor(value / 256 ** i) % 256,
      ),
    ),
  );
}

const sizeOf = (parts) => parts.reduce((sum, { length }) => sum + length, 0);

function join(parts) {
  const all = new Uint8Array(sizeOf(parts));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

// files: [{ path, text }], or with bytes in place of text. Folders in a path are separated by "/".
// Returns the bytes of the zip.
export function toZip(files, date = new Date()) {
  const encoder = new TextEncoder();
  const time =
    (date.getHours() << 11) |
    (date.getMinutes() << 5) |
    (date.getSeconds() >> 1);
  const day =
    ((date.getFullYear() - 1980) << 9) |
    ((date.getMonth() + 1) << 5) |
    date.getDate();

  const contents = [];
  const directory = [];
  for (const { path, text, bytes = encoder.encode(text) } of files) {
    const name = encoder.encode(path);

    const start = sizeOf(contents);
    // The same in both places: version 2.0, UTF-8 names, no compression.
    const about = [
      [2, 20],
      [2, 0x0800],
      [2, 0],
      [2, time],
      [2, day],
      [4, crc32(bytes)],
      [4, bytes.length],
      [4, bytes.length],
      [2, name.length],
      [2, 0],
    ];
    contents.push(record([4, 0x04034b50], ...about), name, bytes);
    directory.push(
      record(
        [4, 0x02014b50],
        [2, (3 << 8) | 20], // Made as on a Mac or Linux, to set the next line.
        ...about,
        [2, 0],
        [2, 0],
        [2, 0],
        [4, 0o100644 * 65536], // A plain file that its owner can change.
        [4, start],
      ),
      name,
    );
  }
  const end = record(
    [4, 0x06054b50],
    [2, 0],
    [2, 0],
    [2, files.length],
    [2, files.length],
    [4, sizeOf(directory)],
    [4, sizeOf(contents)],
    [2, 0],
  );
  return join([...contents, ...directory, end]);
}
