// A folder can have the name of somebody in it, and an address can have a password or a
// key. Of both only the name of the file is kept. R13 in specs/workbook-checker.md.
const FILE = 'another file';

const SLASH = /[\\/]|%(?:25)*(?:2f|5c)/i;
const HAS_ENDING = /\.\w{1,5}(?!\w)/;
const isWeb = (address) => /^(?!file:)[a-z][\w+.-]+:\/\//i.test(address);
// What comes behind the name in an address: ?key=... or #cell.
const withoutEnd = (address) =>
  isWeb(address)
    ? address.replace(/[?#;].*$/s, '')
    : address.replace(/(\.\w{2,5})[?#].*$/s, '$1');
// "100%.xlsx" has a % that is a part of the name.
const decoded = (text) =>
  text.replace(/(?:%[\da-f]{2})+/gi, (signs) => {
    try {
      return decodeURIComponent(signs);
    } catch {
      return signs;
    }
  });

// The name of the file in an address, or of the site when there is none.
export function nameOfFile(address) {
  const parts = withoutEnd(address).split(SLASH);
  if (isWeb(address)) {
    const name = parts.length > 3 ? withoutEnd(decoded(parts.at(-1))) : '';
    return HAS_ENDING.test(name)
      ? name
      : parts[2].replace(/^.*@/, '').replace(/:\d+$/, '') || FILE;
  }
  // An old Mac has ":" between its folders.
  const name = withoutEnd(decoded(parts.at(-1).split(/:|%3a/i).at(-1)));
  return parts.length === 1 && !address.includes(':')
    ? name || FILE
    : HAS_ENDING.test(name)
      ? name
      : FILE;
}
// For a name that somebody typed or imported, which is often no address at all.
const IS_MAC = /^[^:]*[^:\s](?::[^:\s][^:]*)+\.xl\w{1,2}\s*$/i;
// An old Mac wrote HD:Users:Dana:Rates.xls.
export const onlyName = (text) =>
  SLASH.test(text) || IS_MAC.test(text) ? nameOfFile(text) : text;

const PATH =
  /(?:(?<![a-z])[a-z]:[\\/]|\\\\|[a-z][\w+.-]+:\/\/|(?<![\w.])\.{1,2}[\\/]|~[\\/]|(?<![\w/])\/(?:users|home|volumes|mnt|sites|personal)\/).*$/is;
// Dana\Rates.xlsx has a folder too.
const BEFORE_FILE = /^[^:]*[\\/](?=[^\\/]*\.xl\w{1,2}\b)/is;
// A text with an address in it, such as the one in INDIRECT. "…" is where a folder was.
export const withoutPath = (text) =>
  text.replace(BEFORE_FILE, '…').replace(PATH, (address) => {
    const last = withoutEnd(address)
      .split(SLASH)
      .at(-1)
      .replace(/^[^@[]*@/, '');
    return `…${HAS_ENDING.test(last) ? last : ''}`;
  });

const IN_SIGNS = /"((?:[^"]|"")*)("|$)|'((?:[^']|'')*)('|$)/g;
// A name in ' ': 'C:\Users\Dana\[Rates.xlsx]March'. The name of a sheet has no slash.
const withoutFolder = (name) =>
  name.replace(/^.*[\\/]/s, '').replace(/^[^[\]]*:(?=\[)/, '');
// A formula, or a part of one.
export function withoutFolders(formula) {
  let hasAddress = false;
  return formula.replace(IN_SIGNS, (...found) => {
    const [, text, end, name, close] = found;
    if (text === undefined) return `'${withoutFolder(name)}${close}`;
    const kept = withoutPath(text);
    // The rest of an address that & puts together: "https://..."&A2&"&key=9f3c".
    const isRest = hasAddress && /&\s*$/.test(formula.slice(0, found[5]));
    hasAddress ||= kept !== text || text.startsWith('…');
    if (!isRest || kept !== text) return `"${kept}${end}`;
    return `"${/\.xl\w{1,2}\b/i.test(text) || text === '' ? text : '…'}${end}`;
  });
}
