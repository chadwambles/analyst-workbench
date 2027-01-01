// The prompt as the rules look at it. Every text here is as long as the prompt, so a place
// in it is a place in the prompt. What a rule may not see is a space or a line break.
import { cut } from './cut.js';

const blank = (text) => text.replace(/[^\n]/g, ' ');
// A gap in the tool's own words. The sentence that it stands in says nothing yet.
const GAP = /\[say\b[^\]\n]*\]/gi;
const PLACE_SIGN = '\u00a4';

function withoutGaps(text) {
  let out = text;
  for (const { index, 0: gap } of text.matchAll(GAP)) {
    const before = text.slice(0, index);
    const from = Math.max(
      before.lastIndexOf('\n') + 1,
      ...[...before.matchAll(/[.!?]\s/g)].slice(-1).map((end) => end.index + 1),
    );
    const rest = text.slice(index + gap.length);
    const end = rest.search(/[.!?](?:\s|$)|\n/);
    const to =
      end === -1
        ? text.length
        : index + gap.length + end + (rest[end] === '\n' ? 0 : 1);
    out = out.slice(0, from) + blank(text.slice(from, to)) + out.slice(to);
  }
  return out;
}

// Words between quotes in a sentence are not an instruction themselves.
const QUOTES =
  /"[^"\n]{1,300}"|\u201c[^\u201d\n]{1,300}\u201d|`[^`\n]{1,300}`/g;
const withoutQuotes = (text) =>
  text.replace(
    QUOTES,
    (all) => all[0] + '\u00b7'.repeat(all.length - 2) + all.at(-1),
  );

const NO_END =
  /(?:\b(?:e\.g|i\.e|etc|vs|no|nr|dr|mr|mrs|max|min|approx|st)|\b[A-Z])\.$/i;
// [{ from, to, text }], without the spaces around each.
function sentencesOf(text) {
  const found = [];
  const add = (from, to) => {
    const piece = text.slice(from, to);
    const words = piece.trim();
    if (words === '') return;
    const start = from + piece.indexOf(words);
    found.push({ from: start, to: start + words.length, text: words });
  };
  let from = 0;
  for (const { index, 0: end } of text.matchAll(/[.!?]+(?=[\s"')]|$)|\n+/g)) {
    const isBreak = end[0] === '\n';
    const to = index + (isBreak ? 0 : end.length);
    if (!isBreak && NO_END.test(text.slice(Math.max(0, to - 8), to))) continue;
    // A line that goes on in small letters is the same sentence.
    if (
      isBreak &&
      end.length === 1 &&
      /^[a-z(]/.test(text.slice(index + 1, index + 2))
    )
      continue;
    add(from, to);
    from = index + end.length;
  }
  add(from, text.length);
  return found;
}

export function viewOf(prompt) {
  const parts = cut(prompt);
  // own: the instructions. whole: everything apart from marked material.
  let own = '';
  let whole = '';
  for (const { kind, from, to, isMarked, name } of parts) {
    const text = prompt.slice(from, to);
    if (kind === 'place') {
      own += PLACE_SIGN.repeat(text.length);
      whole += PLACE_SIGN.repeat(text.length);
    } else {
      own += kind === 'instructions' ? text : text.replace(/[^]/g, '\n');
      const isHidden =
        (kind === 'material' && (isMarked || name === 'example')) ||
        (kind === 'mark' && text.startsWith('<'));
      whole += isHidden ? text.replace(/[^]/g, '\n') : text;
    }
  }
  own = withoutGaps(own);
  const sure = withoutQuotes(own);
  return {
    prompt,
    parts,
    own,
    sure,
    whole: withoutGaps(whole),
    sentences: sentencesOf(sure),
    hasMaterial: parts.some(
      ({ kind }) => kind === 'material' || kind === 'place',
    ),
    hasExample: parts.some(
      ({ kind, from, to }) =>
        kind === 'example' && /[\p{L}\p{N}]/u.test(prompt.slice(from, to)),
    ),
  };
}
