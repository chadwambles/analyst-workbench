// A folder can have the name of somebody in it, and an address can have a password or a
// key. Of both only the name of the file is kept. R13 in specs/workbook-checker.md.
const FILE = 'another file';

const SLASH = /[\\/]|%(?:25)*(?:2f|5c)/i;
// Only endings that files have: in C:\Users\dana.smith the end is the name of somebody.
const HAS_ENDING =
  /\.(?:xl\w{1,2}|csv|tsv|tab|txt|dat|log|pdf|docx?|docm|rtf|pptx?|pptm|ppsx|accdb|mdb|dbf|db|sql|xml|json|html?|ods|odt|odc|iqy|parquet|zip|msg|eml|png|jpe?g|gif|svg)(?!\w)/i;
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
  /(?:(?<![a-z])[a-z]:[\\/]|\\\\|[a-z][\w+.-]{1,30}:\/\/|(?<![\w.])\.{1,2}[\\/]|~[\\/]|(?<![\w/])\/(?:users|home|volumes|mnt|sites|personal)\/).*$/is;
// Dana\Rates.xlsx has a folder too.
const BEFORE_FILE = /^[^:]*[\\/](?=[^\\/]*\.xl\w{1,2}\b)/is;
// "dd\.mm\.yyyy" and "3/4/2027" have signs of a folder too, and are none.
// [Red] and [$-F800] are a part of a format too, and so is the T in yyyy-mm-dd\Thh:mm.
const IN_FORMAT =
  /\[(?:\$[^\]\\/]{0,12}|red|blue|green|black|white|yellow|magenta|cyan|color ?\d{1,2}|[<>=\d.]{1,20}|h{1,2}|m{1,2}|s{1,2})\]|\\T(?=h)/gi;
const FORMAT =
  /^(?=.*[dmyhs\d#])(?:(?:d{1,4}|m{1,5}|y{1,4}|h{1,2}|s{1,2}|am\/pm|general)(?![a-z])|\\(?=[^a-z\d]|$)|[\d#?.,:;/\-+\s%€$£()@_*])*$/i;
const isFormat = (text) => FORMAT.test(text.replace(IN_FORMAT, ' '));
// What a folder looks like without a drive in front: Staff\Dana, /srv/dana/x, Staff/Dana/,
// Dana/Salary.pdf or a.com/dana. One "/" between words, such as and/or, is none.
const FOLDERS = [
  /\\|%(?:25)*(?:2f|5c)/i,
  /\/[^/]*\//,
  /\p{L}[\p{L}\d]{0,60}\/$/u,
  /^[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\//i,
];
// ?key=9f3c, &sig=, ;Pwd= or token=
const KEY =
  /[?&;][\w.-]{1,40}=|(?<![\p{L}\d])\w{0,30}(?:key|token|pwd|password|secret|sig|signature)\s?=/iu;
const DATE = /(?<!\d)\d{1,4}\/\d{1,2}\/\d{1,4}(?!\d)/g;
// A file can lose the spaces around a text, and that may not change the answer.
const hasFolder = (given) => {
  const text = given.trim();
  const own = text.replace(DATE, '');
  return (
    !isFormat(text) &&
    (FOLDERS.some((sign) => sign.test(own)) ||
      (own.includes('/') && HAS_ENDING.test(own.slice(own.lastIndexOf('/')))))
  );
};

const lastOf = (address) => {
  const parts = withoutEnd(address).split(SLASH);
  const last = parts
    .at(-1)
    .replace(/^[^@[]*@/, '')
    .trimStart();
  // https://example.com has no folder. What is after it is the name of the site.
  const isSite = isWeb(address) && parts.length === 3 && /\.\w/.test(last);
  const isKept = (isSite || HAS_ENDING.test(last)) && !KEY.test(last);
  return `…${isKept ? last : ''}`;
};
// A text with an address in it, such as the one in INDIRECT. "…" is where a folder was.
// Too much is taken out sooner than too little.
const withoutOne = (text) => {
  const own = text.replace(BEFORE_FILE, '…').replace(PATH, lastOf);
  return hasFolder(own) || KEY.test(own) ? lastOf(own) : own;
};
// What is left can still have a folder in it: 3/4/2027.../x.xlsx.
export const withoutPath = (text) => withoutOne(withoutOne(text));

const IN_SIGNS = /"((?:[^"]|"")*)("|$)|'((?:[^']|'')*)('|$)/g;
// A name in ' ': 'C:\Users\Dana\[Rates.xlsx]March'. The name of a sheet has no slash.
const withoutFolder = (name) => {
  const own = name.replace(/^.*[\\/]/s, '').replace(/^[^[\]]*:(?=\[)/, '');
  return own === name || own.includes('[') || HAS_ENDING.test(own) ? own : '…';
};
// The next text starts with a slash, so this one is a folder: "Dana"&"\Salary.pdf", also
// between the parts of CONCATENATE.
const IS_BEFORE = /^\s{0,9}&\s{0,9}"[\\/]/;
const IS_BEFORE_PART = /^\s{0,9}[&,;]\s{0,9}"[\\/]/;
const JOINS = /\b(?:CONCAT|CONCATENATE|TEXTJOIN)\s*\(/i;
// A formula, or a part of one.
export function withoutFolders(formula) {
  let hasAddress = false;
  const joins = JOINS.test(formula);
  const isBefore = joins ? IS_BEFORE_PART : IS_BEFORE;
  const isJoined = (before) =>
    before.endsWith('&') || (joins && /[,;]$/.test(before));
  return formula.replace(IN_SIGNS, (...found) => {
    const [, text, end, name, close] = found;
    if (text === undefined) return `'${withoutFolder(name)}${close}`;
    const at = found[5] + found[0].length;
    // SUBSTITUTE(A1,"\","/") is about the sign itself.
    if (
      text === '\\' &&
      !isJoined(formula.slice(0, found[5]).trimEnd()) &&
      !/^\s*&/.test(formula.slice(at, at + 20))
    )
      return found[0];
    const kept =
      text !== '' && isBefore.test(formula.slice(at, at + 400))
        ? '…'
        : withoutPath(text);
    // The rest of an address that & puts together: "https://..."&A2&"&key=9f3c".
    const isRest = hasAddress && isJoined(formula.slice(0, found[5]).trimEnd());
    hasAddress ||= kept !== text || text.startsWith('…');
    if (!isRest || kept !== text) return `"${kept}${end}`;
    const isFile =
      /\.xl\w{1,2}\b/i.test(text) ||
      (text.startsWith('…') && HAS_ENDING.test(text));
    return `"${isFile || text === '' ? text : '…'}${end}`;
  });
}
