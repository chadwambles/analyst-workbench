// Has a real program calculate a workbook, and reads what is in each cell. LibreOffice
// at GitHub, or Excel on a computer that has it, with OFFICE=excel. Excel works in a
// hidden window of its own, on a copy in a folder of its own.
import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { ASIDE, asideOf, numberOf } from './workbook.js';

const { OFFICE } = process.env;
export const isExcel = OFFICE === 'excel';

// The files in a zip, by the list at its end.
export function unzip(bytes) {
  const all = Buffer.from(bytes);
  const end = all.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  const files = {};
  let at = all.readUInt32LE(end + 16);
  for (let left = all.readUInt16LE(end + 10); left > 0; left -= 1) {
    const [how, size] = [all.readUInt16LE(at + 10), all.readUInt32LE(at + 20)];
    const [name, extra, note] = [28, 30, 32].map((one) =>
      all.readUInt16LE(at + one),
    );
    const start = all.readUInt32LE(at + 42);
    const from =
      start + 30 + all.readUInt16LE(start + 26) + all.readUInt16LE(start + 28);
    const packed = all.subarray(from, from + size);
    files[all.toString('utf8', at + 46, at + 46 + name)] = (
      how === 0 ? packed : inflateRawSync(packed)
    ).toString('utf8');
    at += 46 + name + extra + note;
  }
  return files;
}

const SIGNS = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
// A line break of a file on Windows is one sign, as every reader of XML has it.
const unescape = (text) =>
  text
    .replaceAll('\r\n', '\n')
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (_, hex, number, name) =>
      name
        ? SIGNS[name]
        : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(number)),
    );
const textsIn = (xml) =>
  [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)]
    .map(([, text]) => unescape(text))
    .join('');
const partOf = (tag, name) => tag.match(`\\s${name}="([^"]*)"`)?.[1];

// Excel saves its newer errors as #VALUE!, with a number for the real one elsewhere.
const NEWER = { 8: '#SPILL!', 13: '#CALC!' };
function newerError(files, number) {
  const all = [
    ...(files['xl/richData/rdrichvalue.xml'] ?? '').matchAll(
      /<rv\s[^>]*>([\s\S]*?)<\/rv>/g,
    ),
  ].map(([, inside]) =>
    [...inside.matchAll(/<v>(\d+)<\/v>/g)].map(([, value]) => NEWER[value]),
  );
  const found = all[number - 1]?.find(Boolean);
  return found ?? 'an error that only newer versions have';
}

// { Sheet1: { A1: 5, B1: 'text', C1: true, D1: { error: '#N/A' } } }. An empty text is
// ''. A cell without anything is left out.
export function valuesIn(bytes) {
  const files = unzip(bytes);
  const shared = [
    ...(files['xl/sharedStrings.xml'] ?? '').matchAll(
      /<si>([\s\S]*?)<\/si>|<si\/>/g,
    ),
  ].map(([, inside = '']) => textsIn(inside));
  const targets = Object.fromEntries(
    [
      ...files['xl/_rels/workbook.xml.rels'].matchAll(/<Relationship\s[^>]*>/g),
    ].map(([tag]) => [partOf(tag, 'Id'), partOf(tag, 'Target')]),
  );
  const readCell = (tag, inside) => {
    const type = partOf(tag, 't');
    if (type === 'inlineStr') return textsIn(inside);
    const text = inside.match(/<v(?:\s[^>]*)?>([^<]*)<\/v>/)?.[1];
    if (text === undefined || (text === '' && type !== 'str'))
      return type === 'str' ? '' : undefined;
    if (type === 's') return shared[Number(text)];
    if (type === 'str') return unescape(text);
    if (type === 'b') return text === '1';
    if (type === 'e') {
      const number = partOf(tag, 'vm');
      return {
        error: number ? newerError(files, Number(number)) : unescape(text),
      };
    }
    return Number(text);
  };
  return Object.fromEntries(
    [...files['xl/workbook.xml'].matchAll(/<sheet\s[^>]*>/g)].map(([tag]) => {
      const target = targets[partOf(tag, 'r:id')].replace(/^\/?(xl\/)?/, 'xl/');
      const cells = {};
      for (const [, own, inside = ''] of files[target].matchAll(
        /<c(\s[^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g,
      )) {
        const value = readCell(own, inside);
        if (value !== undefined) cells[partOf(own, 'r')] = value;
      }
      return [unescape(partOf(tag, 'name')), cells];
    }),
  );
}

// A formula that fills more or fewer cells than it was given is no answer, whatever is in
// the first one. sizes: what workbook.js put aside. rangeOf: the cells it was given.
function withoutSizes(cells, given) {
  const own = Object.entries(cells).filter(
    ([place]) => numberOf(place.replace(/\d+/, '')) <= ASIDE,
  );
  return Object.fromEntries(
    own.map(([place, value]) => {
      const size = cells[asideOf(place)];
      // LibreOffice can't count the cells of an error.
      const isOne = size?.error && value?.error;
      return size === undefined || isOne || size === (given[place] ?? 1)
        ? [place, value]
        : [place, { fills: size, first: value }];
    }),
  );
}

// How many cells each array formula in a file was given.
function givenIn(bytes) {
  const files = unzip(bytes);
  return Object.fromEntries(
    Object.entries(files)
      .filter(([path]) => path.startsWith('xl/worksheets/'))
      .map(([path, xml]) => [
        path.match(/\d+/)[0],
        Object.fromEntries(
          [...xml.matchAll(/ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/g)].map(
            ([, left, top, right, bottom]) => [
              left + top,
              (numberOf(right) - numberOf(left) + 1) * (bottom - top + 1),
            ],
          ),
        ),
      ]),
  );
}

// A program that waits for an answer to a question nobody can see is stopped.
const LONGEST = 90_000;
function runExcel(folder) {
  const script = join(import.meta.dirname, 'excel.ps1');
  try {
    execFileSync(
      'powershell',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, folder],
      { timeout: LONGEST },
    );
  } catch (error) {
    // Only the Excel that this script started.
    if (error.code === 'ETIMEDOUT') {
      const own = Number(readFileSync(join(folder, 'process.txt'), 'utf8'));
      if (own > 0) process.kill(own);
    }
    throw error;
  }
}

// Opens these files, calculates them and saves them again. Gives the new ones.
export function calculateAll(files) {
  if (!OFFICE) {
    throw new Error(
      'Say which program: OFFICE=soffice, or OFFICE=excel on a computer that has it.',
    );
  }
  const folder = mkdtempSync(join(tmpdir(), 'aw-office-'));
  const out = join(folder, 'out');
  mkdirSync(out);
  try {
    const names = files.map((bytes, index) => {
      writeFileSync(join(folder, `${index}.xlsx`), bytes);
      return `${index}.xlsx`;
    });
    if (isExcel) {
      runExcel(folder);
    } else {
      execFileSync(
        OFFICE,
        [
          `-env:UserInstallation=file://${folder}/user`,
          '--headless',
          '--convert-to',
          'xlsx:Calc MS Excel 2007 XML',
          '--outdir',
          out,
          ...names.map((name) => join(folder, name)),
        ],
        { timeout: LONGEST },
      );
    }
    return names.map((name, index) => {
      const given = Object.values(givenIn(files[index]));
      const sheets = Object.entries(valuesIn(readFileSync(join(out, name))));
      return Object.fromEntries(
        sheets.map(([sheet, cells], nr) => [
          sheet,
          withoutSizes(cells, given[nr]),
        ]),
      );
    });
  } finally {
    rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  }
}

export const calculate = (bytes) => calculateAll([bytes])[0];

// Every cell that isn't what was expected. null is a cell with nothing in it. Whole
// numbers have to be the same. Others may differ by the last of 12 digits. LibreOffice
// can save TRUE as 1.
export function differences(expected, found) {
  if (!found) throw new Error('There is no such sheet.');
  const all = Object.entries(expected);
  if (all.length === 0) throw new Error('Nothing was expected.');
  const same = (one, two) => {
    if (one === undefined || Number.isNaN(one) || Math.abs(one) === Infinity)
      throw new Error('An expected value is missing, or is no number.');
    if (!isExcel && typeof one === 'boolean' && typeof two === 'number')
      return Number(one) === two;
    if (typeof one !== 'number' || typeof two !== 'number')
      return JSON.stringify(one) === JSON.stringify(two ?? null);
    return Number.isInteger(one) && Number.isInteger(two)
      ? one === two
      : Math.abs(one - two) <= Math.abs(one) * 1e-12;
  };
  return all
    .filter(([place, value]) => !same(value, found[place]))
    .map(
      ([place, value]) =>
        `${place}: expected ${JSON.stringify(value)}, found ${JSON.stringify(found[place] ?? null)}`,
    );
}
