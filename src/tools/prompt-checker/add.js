// Puts words in a prompt: on a line of their own after the last instruction, or marks
// around the material. Rule R11 in specs/prompt-checker.md.
import { cut } from './cut.js';
import { startsWithVerb } from './words.js';

const isCode = (text) => /^\s*(?:```|~~~)/.test(text);
const isList = (line) => /^\s*(?:[-*+\u2022]|\d{1,2}[.)])\s/.test(line);
const breakOf = (prompt) => (prompt.includes('\r\n') ? '\r\n' : '\n');

// Where a code block or a tag starts that is never closed, or Infinity. Nobody can tell where
// it ends, so nothing goes after it.
function neverClosed(prompt) {
  const fences = [...prompt.matchAll(/^[ \t]*(?:`{3,}|~{3,})/gm)];
  const tags = [...prompt.matchAll(/^[ \t]*<([a-z][\w-]*)>[ \t]*$/gim)].filter(
    ({ 1: name, index }) =>
      !prompt.toLowerCase().includes(`</${name.toLowerCase()}>`, index),
  );
  const open = fences.length % 2 === 1 ? [fences.at(-1), ...tags] : tags;
  return Math.min(Infinity, ...open.map(({ index }) => index));
}

// The end of the last line with an instruction, or -1 when nobody can tell. Words such as
// "Time:" in front of a place are no instruction.
function lastInstruction(prompt) {
  const parts = cut(prompt);
  const isOnly = parts.length === 1;
  let isInCode = false;
  let found = -1;
  for (const [at, { kind, from, to }] of parts.entries()) {
    const text = prompt.slice(from, to);
    if (kind === 'mark' && isCode(text)) isInCode = !isInCode;
    if (kind !== 'instructions') continue;
    const isBeforePlace = parts[at + 1]?.kind === 'place';
    const lines = [...text.matchAll(/[^\r\n]+/g)];
    for (const [nr, { 0: line, index }] of lines.entries()) {
      if (!/[\p{L}\p{N}]/u.test(line)) continue;
      const isLast = nr === lines.length - 1;
      if (
        isLast &&
        isBeforePlace &&
        /^\s*[\p{L}\p{N} _-]{1,40}:\s*$/u.test(line)
      )
        continue;
      found = isInCode ? -1 : from + index + line.length;
    }
  }
  // All of it was read as instructions, because nothing else was one.
  const isBlock = /^\s*(?:["\u201c<`]|(?:-{3}|={3}))/.test(prompt);
  return (isOnly && isBlock) || found > neverClosed(prompt) ? -1 : found;
}

export function addTo(prompt, words) {
  const end = lastInstruction(prompt);
  if (end === -1) return null;
  const line = breakOf(prompt);
  // To the end of the line, also when a place stands in it.
  const next = prompt.slice(end).search(/\r?\n/);
  const to = next === -1 ? prompt.length : end + next;
  const from = prompt.lastIndexOf('\n', end - 1) + 1;
  const own = prompt.slice(from, to);
  const added = words.replace(/\r?\n/g, line);
  // A line that names the text right after it stays in front of that text.
  if (/:\s*$/.test(own) && !isList(own))
    return `${prompt.slice(0, from)}${added}${line}${prompt.slice(from)}`;
  const space = isList(own) || added.includes(line) ? line + line : line;
  return `${prompt.slice(0, to)}${space}${added}${prompt.slice(to)}`;
}

export function putMarks(prompt, { from, to: end, material }) {
  const line = breakOf(prompt);
  // A request on the very last line of it stays outside.
  const at = prompt.lastIndexOf('\n', end - 1);
  const last = prompt.slice(at + 1, end);
  const isRequest = at > from && last.length <= 200 && startsWithVerb(last);
  const to = isRequest ? at - (prompt[at - 1] === '\r' ? 1 : 0) : end;
  const word = (material ?? '').replace(/[^a-z]+/g, '_').replace(/^_|_$/g, '');
  let tag = word || 'text';
  while (prompt.includes(`<${tag}>`) || prompt.includes(`</${tag}>`))
    tag += '_';
  return `${prompt.slice(0, from)}<${tag}>${line}${prompt.slice(from, to)}${line}</${tag}>${prompt.slice(to)}`;
}

// The gap to fill in of words that were added and still stand in the prompt, or null.
export function gapIn(prompt, words) {
  const added = words.replace(/\r?\n/g, breakOf(prompt));
  const at = prompt.indexOf(added);
  const gap = /\[(?:say|paste)\b[^\]]*\]/i.exec(added);
  if (at === -1 || !gap) return null;
  return { from: at + gap.index, to: at + gap.index + gap[0].length };
}
