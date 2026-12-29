// Reads a tool's guide.md. It knows headings, paragraphs, lists, **bold** and
// [links](address), which is all a guide needs.

export const headingId = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// Returns the parts of a line: [{ text, bold, href }].
export function readInline(line) {
  const parts = [];
  let at = 0;
  for (const match of line.matchAll(/\*\*(.+?)\*\*|\[(.+?)\]\((\S+?)\)/g)) {
    if (match.index > at) parts.push({ text: line.slice(at, match.index) });
    const [all, bold, label, href] = match;
    parts.push(bold ? { text: bold, bold: true } : { text: label, href });
    at = match.index + all.length;
  }
  if (at < line.length) parts.push({ text: line.slice(at) });
  return parts;
}

const LISTS = [
  ['list', /^- /m],
  ['steps', /^\d+\. /m],
];

// Returns the blocks in order: { type: 'title' | 'heading' | 'text', text } or
// { type: 'list' | 'steps', items }, where steps have numbers.
export function readGuide(file) {
  const blocks = file
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}|\n(?=#)|(?<=^#.*)\n/m)
    .map((block) => block.trim())
    .filter(Boolean);
  return blocks.map((block) => {
    const [, marks, heading] = block.match(/^(##?) (.*)$/) ?? [];
    if (heading) {
      return { type: marks === '#' ? 'title' : 'heading', text: heading };
    }
    for (const [type, mark] of LISTS) {
      if (block.search(mark) !== 0) continue;
      const items = block
        .split(mark)
        .slice(1)
        .map((item) => item.trim().replace(/\s*\n\s*/g, ' '));
      return { type, items };
    }
    return { type: 'text', text: block.replace(/\s*\n\s*/g, ' ') };
  });
}
