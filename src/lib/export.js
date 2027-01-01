// Turns a tool's work into files and text for other programs.

const BOM = '\uFEFF'; // Tells Excel the file is UTF-8, so accents survive.

// The start of a reference that Excel turns into a formula, a number or a date,
// such as DEC-1, or into TRUE. Only for English words. import.js uses it too.
const MONTH =
  'jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?';
export const RISKY_REFERENCE = `\\s*([=+\\-@\\d($.]|(${MONTH})[\\s/,-]*\\d|(true|false)\\s*$)`;
const riskyReference = new RegExp(`^'*${RISKY_REFERENCE}`, 'i');

// A spreadsheet may run text that starts like this as a formula. Plain numbers
// such as -5 are safe. Text that already has an apostrophe there gets one more,
// so import.js can take off the right number. A reference gets one too when Excel
// would change it, such as 1.10 to 1.1.
function guard(text, isReference) {
  const isRisky = isReference
    ? riskyReference.test(text)
    : /^'*[=+\-@\t]/.test(text) && !/^[+-]?\d+(\.\d+)?$/.test(text);
  return isRisky ? `'${text}` : text;
}

const inQuotes = (text) => `"${text.replaceAll('"', '""')}"`;

function csvCell(value, isReference) {
  const typed = String(value ?? '').replace(/\r\n?/g, '\n');
  const text = guard(
    typed,
    typeof isReference === 'function' ? isReference(typed) : isReference,
  );
  return /[",\n]/.test(text) ? inQuotes(text) : text;
}

// columns: [{ key, label, isReference }], in the order they should appear.
// isReference: keep text that a spreadsheet would change as it is typed. true, or
// a function that gets the text and says so.
// rows: objects that hold a value for each key.
export function toCsv(columns, rows) {
  const lines = [
    columns.map(({ label }) => csvCell(label)),
    ...rows.map((row) =>
      columns.map(({ key, isReference }) => csvCell(row[key], isReference)),
    ),
  ];
  return BOM + lines.map((line) => `${line.join(',')}\r\n`).join('');
}

// rows: lists of cells, to paste into a spreadsheet. Text that it would
// change stays as it is. { asIs: text } is a cell for it to read, such as a
// number.
export function toCells(rows) {
  const cell = (value) => {
    if (value.asIs !== undefined) return value.asIs;
    const text = guard(value.trim().replace(/\s+/g, ' '), true);
    // At the start of a cell, a quote would be taken for the edge of it.
    return text.startsWith('"') ? inQuotes(text) : text;
  };
  return rows.map((row) => row.map(cell).join('\t')).join('\n');
}

// One line of typed text, with symbols shown as typed.
export function toMarkdownText(text) {
  return (
    text
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/[\\`*_[\]<>]/g, '\\$&')
      // Two of them strike words out, and "&amp;" would show as "&".
      .replace(/~~|&(?=#?\w+;)/g, '\\$&')
      .replace(/^[#+-]/, '\\$&')
      .replace(/^(\d+)([.)])(?= |$)/, '$1\\$2')
  );
}

// Returns { status }: ok or failed. ok means the browser accepted the file. A
// page is never told if the visitor then cancels the download.
export function downloadFile(name, content, type) {
  try {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    // Give the browser time to start reading the file.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return { status: 'ok' };
  } catch {
    return { status: 'failed' };
  }
}

// Resolves to { status }: ok or failed, for example when copying is blocked. html: the
// same as a table, for programs that can read that.
export async function copyText(text, html) {
  try {
    if (html && typeof ClipboardItem !== 'undefined') {
      const blob = (content, type) => new Blob([content], { type });
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': blob(text, 'text/plain'),
          'text/html': blob(html, 'text/html'),
        }),
      ]);
      return { status: 'ok' };
    }
    await navigator.clipboard.writeText(text);
    return { status: 'ok' };
  } catch {
    return { status: 'failed' };
  }
}
