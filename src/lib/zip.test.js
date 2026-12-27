import { Buffer } from 'node:buffer';
import { crc32 } from 'node:zlib';
import { expect, test } from 'vitest';
import { toZip } from './zip.js';

test('a zip lists each file with its folder, size and checksum', () => {
  const files = [
    { path: 'a-folder/ONE.md', text: 'José\nand "more"\n' },
    { path: 'a-folder/two.txt', text: '' },
  ];
  const zip = Buffer.from(toZip(files, new Date(2026, 11, 22, 13, 30, 10)));
  const end = zip.length - 22;
  expect(zip.readUInt32LE(end)).toBe(0x06054b50);
  expect(zip.readUInt16LE(end + 10)).toBe(2);

  let at = zip.readUInt32LE(end + 16);
  for (const { path, text } of files) {
    const bytes = Buffer.from(text);
    expect(zip.readUInt32LE(at)).toBe(0x02014b50);
    expect(zip.readUInt16LE(at + 12)).toBe((13 << 11) | (30 << 5) | 5);
    expect(zip.readUInt16LE(at + 14)).toBe((46 << 9) | (12 << 5) | 22);
    expect(zip.readUInt32LE(at + 16)).toBe(crc32(bytes));
    expect(zip.readUInt32LE(at + 24)).toBe(bytes.length);
    const nameEnd = at + 46 + zip.readUInt16LE(at + 28);
    expect(zip.toString('utf8', at + 46, nameEnd)).toBe(path);

    const start = zip.readUInt32LE(at + 42);
    expect(zip.readUInt32LE(start)).toBe(0x04034b50);
    const content = start + 30 + zip.readUInt16LE(start + 26);
    expect(zip.toString('utf8', content, content + bytes.length)).toBe(text);
    at = nameEnd;
  }
  expect(at).toBe(end);
});

test('bytes go in as they are', () => {
  const bytes = new Uint8Array([0, 255, 137, 80]);
  const zip = toZip([{ path: 'a.png', bytes }]);
  expect([...zip.slice(30 + 5, 30 + 5 + 4)]).toEqual([...bytes]);
});
