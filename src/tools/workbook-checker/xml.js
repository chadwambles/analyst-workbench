// Reads XML piece by piece, so that a large sheet never stops the page. R8 and R9 in
// specs/workbook-checker.md. DOMParser would read all of it at once.
import { FileProblem } from './unzip.js';

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const signOf = (code) =>
  code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
export const decode = (text) =>
  text.includes('&')
    ? text.replace(
        /&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi,
        (all, number, hex, name) => {
          if (number) return signOf(Number(number));
          if (hex) return signOf(parseInt(hex, 16));
          return NAMED[name] ?? all;
        },
      )
    : text;
// A sign that XML can't have is _x000D_ in a sheet.
export const plainText = (text) =>
  text.includes('_x')
    ? text.replace(/_x([\da-f]{4})_/gi, (_, hex) =>
        String.fromCharCode(parseInt(hex, 16)),
      )
    : text;

export function textOf(bytes) {
  const [first, second] = bytes;
  const kind =
    first === 0xff && second === 0xfe
      ? 'utf-16le'
      : first === 0xfe && second === 0xff
        ? 'utf-16be'
        : 'utf-8';
  return new TextDecoder(kind).decode(bytes);
}

const LESS = 60;
const MORE = 62;
const DOUBLE = 34;
const SINGLE = 39;
const SLASH = 47;
const isSpace = (code) =>
  code === 32 || code === 10 || code === 13 || code === 9;

// next() goes to the next piece and says whether there is one. Then type is "open",
// "close" or "text". A tag that closes itself is an "open" and then a "close".
export class Xml {
  #text;
  #at = 0;
  #open = [];
  #isEmpty = false;
  #tag = '';
  constructor(text) {
    this.#text = text;
  }
  next() {
    if (this.#isEmpty) {
      this.#isEmpty = false;
      this.type = 'close';
      this.#open.pop();
      return true;
    }
    const text = this.#text;
    for (;;) {
      const start = this.#at;
      if (start >= text.length) {
        // The rest of the file isn't there.
        if (this.#open.length > 0) throw new FileProblem('damaged');
        return false;
      }
      if (text.charCodeAt(start) !== LESS) {
        const end = text.indexOf('<', start);
        this.#at = end === -1 ? text.length : end;
        this.type = 'text';
        this.#tag = '';
        this.value = decode(text.slice(start, this.#at));
        return true;
      }
      if (text.startsWith('<!--', start)) this.#skip('-->');
      else if (text.startsWith('<?', start)) this.#skip('?>');
      else if (text.startsWith('<![CDATA[', start)) {
        this.#skip(']]>');
        this.type = 'text';
        this.value = text.slice(start + 9, this.#at - 3);
        return true;
      }
      // A DOCTYPE can make a small file very large, or ask for another one.
      else if (text.startsWith('<!', start)) throw new FileProblem('damaged');
      else return this.#readTag(start);
    }
  }
  #skip(end) {
    const at = this.#text.indexOf(end, this.#at);
    if (at === -1) throw new FileProblem('damaged');
    this.#at = at + end.length;
  }
  #readTag(start) {
    const text = this.#text;
    let end = start + 1;
    let quote = 0;
    for (; ; end += 1) {
      const code = text.charCodeAt(end);
      if (Number.isNaN(code)) throw new FileProblem('damaged');
      if (quote) {
        if (code === quote) quote = 0;
      } else if (code === MORE) break;
      else if (code === DOUBLE || code === SINGLE) quote = code;
    }
    this.#at = end + 1;
    const isClose = text.charCodeAt(start + 1) === SLASH;
    const from = start + (isClose ? 2 : 1);
    let to = from;
    while (
      to < end &&
      !isSpace(text.charCodeAt(to)) &&
      text.charCodeAt(to) !== SLASH
    )
      to += 1;
    const name = text.slice(from, to);
    // <x:row> is a row too.
    this.name = name.slice(name.indexOf(':') + 1);
    if (isClose) {
      if (this.#open.pop() !== name) throw new FileProblem('damaged');
      this.type = 'close';
      return true;
    }
    this.type = 'open';
    this.#open.push(name);
    this.#isEmpty = text.charCodeAt(end - 1) === SLASH;
    this.#tag = text.slice(to, end);
    return true;
  }
  // The value of an attribute of the tag that was just opened, or undefined.
  attribute(name) {
    const found = finderOf(name).exec(this.#tag);
    return found ? decode(found[1].slice(1, -1)) : undefined;
  }
  isOn(name) {
    const value = this.attribute(name);
    return value === '1' || value === 'true';
  }
  // The text in the tag that was just opened, with that of the tags in it.
  inside(leaveOut = '') {
    const depth = this.#open.length;
    let words = '';
    let skipped = 0;
    while (this.#open.length >= depth && this.next()) {
      if (this.type === 'text') words += skipped ? '' : this.value;
      else if (this.name === leaveOut && this.type === 'open')
        skipped = this.#open.length;
      else if (skipped && this.#open.length < skipped) skipped = 0;
    }
    return words;
  }
}
const finders = new Map();
function finderOf(name) {
  let finder = finders.get(name);
  if (!finder) {
    finder = new RegExp(
      String.raw`(?:^|\s)(?:[\w.-]+:)?${name}\s*=\s*("[^"]*"|'[^']*')`,
    );
    finders.set(name, finder);
  }
  return finder;
}
