// Turns a tool's work into files and text for other programs.

const BOM = '\uFEFF'; // Tells Excel the file is UTF-8, so accents survive.

function csvCell(value) {
  let text = String(value ?? '').replace(/\r\n?/g, '\n');
  // A spreadsheet may run text that starts like this as a formula. Plain
  // numbers such as -5 are safe. Text that already has an apostrophe there
  // gets one more, so import.js can take off the right number.
  const looksLikeFormula = /^'*[=+\-@\t]/.test(text);
  if (looksLikeFormula && !/^[+-]?\d+(\.\d+)?$/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// columns: [{ key, label }], in the order they should appear.
// rows: objects that hold a value for each key.
export function toCsv(columns, rows) {
  const lines = [
    columns.map(({ label }) => label),
    ...rows.map((row) => columns.map(({ key }) => row[key])),
  ];
  return (
    BOM + lines.map((line) => `${line.map(csvCell).join(',')}\r\n`).join('')
  );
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
