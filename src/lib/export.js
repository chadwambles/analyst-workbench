// Turns a tool's work into files and text for other programs.

const BOM = '\uFEFF'; // Tells Excel the file is UTF-8, so accents survive.

// A spreadsheet may run text that starts like this as a formula. Plain numbers
// such as -5 are safe. Text that already has an apostrophe there gets one more,
// so import.js can take off the right number. A reference such as 1.10 gets one
// too, because Excel turns it into 1.1.
function guard(text, isReference) {
  const isRisky = isReference
    ? /^'*\s*[=+\-@\d]/.test(text)
    : /^'*[=+\-@\t]/.test(text) && !/^[+-]?\d+(\.\d+)?$/.test(text);
  return isRisky ? `'${text}` : text;
}

const inQuotes = (text) => `"${text.replaceAll('"', '""')}"`;

function csvCell(value, isReference) {
  const text = guard(String(value ?? '').replace(/\r\n?/g, '\n'), isReference);
  return /[",\n]/.test(text) ? inQuotes(text) : text;
}

// columns: [{ key, label, isReference }], in the order they should appear.
// isReference: keep text that starts with a number as it is typed.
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

// rows: lists of cells, to paste into a spreadsheet. Text that starts with a
// number stays as it is.
export function toCells(rows) {
  const cell = (value) => {
    const text = guard(value.trim().replace(/\s+/g, ' '), true);
    // At the start of a cell, a quote would be taken for the edge of it.
    return text.startsWith('"') ? inQuotes(text) : text;
  };
  return rows.map((row) => row.map(cell).join('\t')).join('\n');
}

// One line of typed text, with symbols shown as typed.
export function toMarkdownText(text) {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[\\`*_[\]<>]/g, '\\$&')
    .replace(/^[#+-]/, '\\$&')
    .replace(/^(\d+)([.)])(?= |$)/, '$1\\$2');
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

// Resolves to { status }: ok or failed, for example when copying is blocked.
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return { status: 'ok' };
  } catch {
    return { status: 'failed' };
  }
}
