// Cuts a prompt into instructions, material, places for material and examples. Rule R8 in
// specs/prompt-checker.md. It goes through the prompt once for tags and once for lines.
import {
  asksWithMaterial,
  LANGUAGE,
  namesText,
  OTHER_TASK,
  startsWithVerb,
} from './words.js';

const INSTRUCTIONS =
  /^(?:instructions?|tasks?|goals?|roles?|rules?|requirements?|constraints?|steps?|note|format|output|tone|style|audience|readers?|context|background)$/;
const TEXTS =
  /^(?:reports?|e-?mails?|mails?|messages?|texts?|articles?|notes|transcripts?|documents?|data|reviews?|tickets?|contracts?|code|sources?|letters?|complaints?|conversation|thread|feedback|updates?|interviews?|memo|minutes|stories|essay|draft|inputs?)$/;
const BAD = /\b(?:bad|wrong|before|not|don't|avoid|incorrect)\b/;
const GOOD = /\b(?:examples?|like this)\b|^(?:after|sample)$/;
// Tags that only change how a word looks.
const LOOKS =
  /^(?:a|b|i|u|em|strong|br|hr|span|p|div|ul|ol|li|h[1-6]|table|tr|td|th)$/i;

const wordsOf = (name) =>
  name
    .toLowerCase()
    .replace(/[_:*`-]+/g, ' ')
    .replace(/\s+\d+$/, '')
    .trim();

// What a name says about the words after it: instructions, material, example, bad, or ''.
function kindOfName(name) {
  const words = wordsOf(name);
  if (words === '') return '';
  if (GOOD.test(words) && !/ of | for /.test(words))
    return BAD.test(words) ? 'bad' : 'example';
  if (/^(?:bad|wrong|before)$/.test(words)) return 'bad';
  const all = words.split(/\s+/);
  const last = all.at(-1);
  if (INSTRUCTIONS.test(last)) return 'instructions';
  const isAbout = /\b(?:of|for|in|about|with|to|from|on)\b/.test(words);
  if (TEXTS.test(last) && all.length <= 4 && !isAbout) return 'material';
  return '';
}

const LABEL =
  /^[ \t]*(?:\*\*|__)?([A-Za-z][A-Za-z0-9_' -]{0,40})(?:\*\*|__)?:(?:\*\*|__)?(?=[ \t]|$)/;
const LEAD = /^(?:here(?:'s| is| are)|this is|below is|these are) +/i;
const ARTICLE = /^(?:the|my|our|your|a|an|this) +/i;
// { to, name, kind } of a label that means something, or null. to: where the label ends.
function labelOf(line) {
  const match = LABEL.exec(line);
  if (!match) return null;
  const full = match[1].trim();
  // "Summarize this text:" asks for something, and names what comes next.
  if (
    / (?:the|this|these|following|below|my|an?|our|your)\b/i.test(full) &&
    startsWithVerb(full)
  )
    return null;
  const name = full.replace(LEAD, '').replace(ARTICLE, '');
  const words = wordsOf(name);
  if (/^(?:input|question|q)$/.test(words))
    return {
      to: match[0].length,
      name: 'input',
      kind: 'input',
      isAsked: words !== 'input',
    };
  if (/^(?:output|answer|a)$/.test(words))
    return { to: match[0].length, name: 'output', kind: 'output' };
  const kind = kindOfName(name);
  return kind ? { to: match[0].length, name: words, kind } : null;
}

const PLACES = [
  /\{\{(?=[ .:-]{0,80}\w)([\w .:-]{1,80})\}\}/,
  /\$\{ *([\w.]+) *\}/,
  /<<{1,2}(?=[ -]{0,80}\w)([\w -]{1,80})>>{1,2}/,
  /\{([A-Za-z][\w -]*)\}/,
  /\[((?:paste|insert|add|your|put)\b[^\]\n]*)\]/i,
  /<((?:paste|insert|add|your|put)\b[^<>\n]*)>/i,
  /<([^<>\n/]{1,60}) here>/i,
  /\[([A-Z][A-Z0-9_ -]*[A-Z0-9])\]/,
  /\$([A-Z_][A-Z0-9_]+)\b/,
];
// All of them at once. Only the signs that say "any letter case" in one differ, so those
// are written out.
const anyCase = ({ source, flags }) =>
  flags.includes('i')
    ? source.replace(
        /\b(paste|insert|add|your|put|here)\b/g,
        (word) => `[${word[0].toUpperCase()}${word[0]}]${word.slice(1)}`,
      )
    : source;
const PLACE = new RegExp(PLACES.map(anyCase).join('|'), 'g');
const placeName = (groups) =>
  wordsOf(groups.find((one) => one !== undefined) ?? '')
    .replace(/^(?:(?:paste|insert|add|put|your|the|my|a|an) +)+/, '')
    .replace(/ +(?:here|in here|below)$/, '');

const TAG = /<(\/?)([A-Za-z][\w:-]{0,60})((?:\s[^<>]{0,200})?)>/g;
// The blocks between a tag and its end, the outer ones only.
function tagBlocks(text) {
  const tags = [...text.matchAll(TAG)].filter(
    ([, , name]) => !LOOKS.test(name),
  );
  const ends = new Map();
  for (const tag of tags)
    if (tag[1]) {
      const name = tag[2].toLowerCase();
      if (!ends.has(name)) ends.set(name, { list: [], next: 0 });
      ends.get(name).list.push(tag);
    }
  // "With the text in <manual>" only names a tag when the block itself comes later.
  const seen = new Map();
  const onlyNamed = new Set();
  for (const tag of [...tags].reverse()) {
    const name = tag[2].toLowerCase();
    const line = text.slice(text.lastIndexOf('\n', tag.index) + 1, tag.index);
    if (!tag[1] && seen.get(name) === 'open' && line.trim() !== '')
      onlyNamed.add(tag);
    seen.set(name, tag[1] ? 'end' : 'open');
  }
  const blocks = [];
  let from = 0;
  for (const tag of tags) {
    if (tag[1] || tag.index < from || onlyNamed.has(tag)) continue;
    const own = ends.get(tag[2].toLowerCase());
    if (!own) continue;
    const start = tag.index + tag[0].length;
    while (own.list[own.next]?.index < start) own.next += 1;
    const end = own.list[own.next];
    if (!end) continue;
    const inside = text.slice(start, end.index);
    // "between <report> and </report>" names the tags and has nothing in them.
    if (
      !inside.includes('\n') &&
      /^\s*(?:and|to|,|\/|\.\.\.|…)?\s*$/.test(inside)
    )
      if (inside.trim() !== '' || blocks.length === 0) continue;
    from = end.index + end[0].length;
    blocks.push({
      from: tag.index,
      start,
      end: end.index,
      to: from,
      name: tag[2],
    });
  }
  return blocks;
}

// The lines of a piece of the prompt: [{ from, to, text }], to is after the line break.
function linesOf(text, from, to) {
  const lines = [];
  for (let at = from; at < to;) {
    const next = text.indexOf('\n', at);
    const end = next === -1 || next >= to ? to : next + 1;
    lines.push({
      from: at,
      to: end,
      text: text.slice(at, end).replace(/[\r\n]+$/, ''),
    });
    at = end;
  }
  return lines;
}

const RULE = /^\s*(?:-{3,}|={3,}|#{3,}|\*{3,}|_{3,})\s*$/;
const HEADING = /^ {0,3}#{1,6} +(.+?)[ #:]*$/;
const FENCE = /^\s*(```+|~~~+)/;
const TRIPLE = /^\s*("""|''')/;
const QUOTED = /^\s*(?:"[^"]*"|\u201c[^\u201d]*\u201d)[.,]?\s*$/;
const LIST = /^\s*(?:[-*+\u2022]|\d{1,2}[.)])\s/;
// A heading such as "Translate to Dutch", and not "Review" or "Output format".
const isOrder = (words) =>
  startsWithVerb(words) &&
  (kindOfName(words) === ''
    ? /\S\s+\S/.test(words)
    : / (?:the|this|these|my|an?|our|your)\b/i.test(words));
const isEmpty = (line) => line.text.trim() === '';
const START_LONG = 100;

// Whether these lines start with the lines that an email has on top.
const isEmailTop = (lines, at) =>
  /^\s*From:\s*\S/.test(lines[at].text) &&
  lines
    .slice(at + 1, at + 5)
    .some(({ text }) => /^\s*(?:Subject|To|Sent|Date|Cc):/.test(text));

const plain = (kind, name = '', isMarked = false) => ({ kind, name, isMarked });
const INSTRUCTION = plain('instructions');
const MARK = plain('mark');

class Cutter {
  constructor(prompt) {
    this.prompt = prompt;
    this.parts = [];
  }

  add(from, to, { kind, name, isMarked }) {
    if (from >= to) return;
    const last = this.parts.at(-1);
    if (last && last.kind === kind && last.name === name && kind !== 'mark')
      last.to = to;
    else this.parts.push({ kind, from, to, name, isMarked });
  }

  // A piece with what it is, with the places in it apart.
  addWithPlaces(from, to, what) {
    const text = this.prompt.slice(from, to);
    let at = from;
    if (what.kind !== 'example' && /[[{<$]/.test(text))
      for (const match of text.matchAll(PLACE)) {
        const [whole, ...groups] = match;
        const start = from + match.index;
        if (/^\[(?:add|your|put) *\]$/i.test(whole)) continue;
        this.add(at, start, what);
        this.add(
          start,
          start + whole.length,
          plain('place', placeName(groups)),
        );
        at = start + whole.length;
      }
    this.add(at, to, what);
  }

  whole() {
    let at = 0;
    for (const block of tagBlocks(this.prompt)) {
      this.lines(at, block.from);
      this.add(block.from, block.start, MARK);
      const kind = kindOfName(block.name);
      const name = wordsOf(block.name);
      if (kind === 'instructions') this.lines(block.start, block.end);
      else if (kind === 'example') this.example(block.start, block.end);
      else
        this.addWithPlaces(
          block.start,
          block.end,
          plain('material', name, true),
        );
      this.add(block.end, block.to, MARK);
      at = block.to;
    }
    this.lines(at, this.prompt.length);
    return this.parts;
  }

  // Between two marks of an example. With an input, only the output is the example.
  example(from, to) {
    const lines = linesOf(this.prompt, from, to);
    // "Email:" is the input when an "Answer:" comes after it.
    const labels = lines.map(({ text }) => {
      const kind = labelOf(text)?.kind;
      return kind === 'material' ? 'input' : kind;
    });
    if (!labels.includes('input') || !labels.includes('output')) {
      this.fenced(from, to, plain('example'));
      return;
    }
    let what = plain('example');
    lines.forEach((line, index) => {
      const label = labels[index];
      let start = line.from;
      if (label === 'input' || label === 'output') {
        what =
          label === 'input'
            ? plain('material', 'input', true)
            : plain('example');
        start += labelOf(line.text).to;
        this.add(line.from, start, MARK);
      }
      this.addWithPlaces(start, line.to, what);
    });
  }

  // The marks of a code block are no part of what is in it.
  fenced(from, to, what) {
    for (const line of linesOf(this.prompt, from, to))
      if (FENCE.test(line.text)) this.add(line.from, line.to, MARK);
      else this.addWithPlaces(line.from, line.to, what);
  }

  lines(from, to) {
    const { prompt } = this;
    const lines = linesOf(prompt, from, to);
    // Where the next code mark, rule or triple quote is, from the end up.
    const nextOf = (pattern) => {
      const next = new Array(lines.length).fill(-1);
      for (let at = lines.length - 1, found = -1; at >= 0; at -= 1) {
        next[at] = found;
        if (pattern.test(lines[at].text)) found = at;
      }
      return next;
    };
    const nextFence = nextOf(FENCE);
    const nextTriple = nextOf(TRIPLE);
    const nextTripleEnd = nextOf(/("""|''')\s*$/);
    const nextRule = nextOf(RULE);
    const hasPair = (at) => hasOutputAfter(lines, at, prompt);

    // what: what the lines are now. by: what said so, as a label stops at other signs than
    // a heading. isNew: nothing of it came yet.
    let what = INSTRUCTION;
    let by = '';
    let isNew = false;
    let named = '';
    let isNamed = false;
    let isAfterPair = false;
    let usedRule = false;
    const start = (next, sign) => {
      what = next;
      by = sign;
      isNew = true;
    };
    const stop = () => {
      what = INSTRUCTION;
      by = '';
      isNew = false;
    };
    // An instruction can name the text that comes after it.
    const isTold = () => isNamed || (what.kind === 'material' && isNew);

    for (let at = 0; at < lines.length; at += 1) {
      const line = lines[at];
      const { text } = line;

      if (FENCE.test(text) && nextFence[at] !== -1) {
        const end = nextFence[at];
        const isInside = what.kind !== 'instructions' && !isNew;
        let inside = INSTRUCTION;
        if (what.kind === 'example') inside = plain('example');
        else if (what.kind === 'material' || isNamed)
          inside = plain('material', what.name || named, true);
        this.add(line.from, line.to, MARK);
        const first = lines[at + 1].from;
        const last = lines[end].from;
        if (inside.kind === 'instructions') this.lines(first, last);
        else this.addWithPlaces(first, last, inside);
        this.add(last, lines[end].to, MARK);
        at = end;
        if (!isInside) stop();
        isNamed = false;
        continue;
      }

      const triple = TRIPLE.exec(text);
      if (triple) {
        const mark = line.from + triple[0].length;
        const closes = text.trimEnd().endsWith(triple[1]);
        const isOneLine = closes && text.trim().length >= 6;
        const end = isOneLine ? at : firstOf(nextTriple[at], nextTripleEnd[at]);
        if (end !== -1) {
          const until = prompt.lastIndexOf(triple[1], lines[end].to - 3);
          const inside =
            what.kind === 'example'
              ? what
              : plain('material', what.name || named, true);
          this.add(line.from, mark, MARK);
          this.addWithPlaces(mark, Math.max(mark, until), inside);
          this.add(Math.max(mark, until), lines[end].to, MARK);
          at = end;
          stop();
          isNamed = false;
          continue;
        }
      }

      if (RULE.test(text)) {
        this.add(line.from, line.to, MARK);
        if (by === 'rule' && what.kind !== 'instructions') {
          stop();
          usedRule = true;
        } else if (what.kind === 'example' && isNew) by = 'rule';
        else if (isTold() && !usedRule && !asksAfter(lines, at)) {
          const isClosed = nextRule[at] !== -1;
          start(plain('material', what.name || named, true), 'rule');
          if (!isClosed) usedRule = true;
          isNamed = false;
        } else stop();
        continue;
      }

      const heading = HEADING.exec(text);
      if (heading) {
        if (isOrder(heading[1])) {
          stop();
          this.addWithPlaces(line.from, line.to, what);
          named = namesText(heading[1]) ?? '';
          isNamed = namesText(heading[1]) !== null;
          continue;
        }
        this.add(line.from, line.to, MARK);
        const kind = kindOfName(heading[1]);
        if (kind === 'material')
          start(plain('material', wordsOf(heading[1]), true), 'heading');
        else if (kind === 'example') start(plain('example'), 'heading');
        else if (kind === 'bad') start(plain('material', 'example'), 'heading');
        else stop();
        isNamed = false;
        continue;
      }

      const isOwnPart = by === 'rule' && what.kind === 'material';
      let label = isOwnPart ? null : labelOf(text);
      // "Email:" and "Answer:" under "Example:".
      if (label?.kind === 'material' && what.kind === 'example' && hasPair(at))
        label = { ...label, kind: 'input' };
      if (label?.kind === 'input' && !(isAfterPair || hasPair(at)))
        // A question by itself is what somebody wants to know.
        label = {
          ...label,
          kind: label.isAsked ? 'instructions' : 'material',
        };
      if (label?.kind === 'output' && !isAfterPair)
        label = { ...label, kind: 'instructions' };
      if (label) {
        const after = line.from + label.to;
        this.add(line.from, after, MARK);
        if (label.kind === 'input') {
          start(plain('material', 'input', true), 'label');
          isAfterPair = true;
        } else if (label.kind === 'output' || label.kind === 'example')
          start(plain('example'), 'label');
        else if (label.kind === 'material')
          start(plain('material', label.name), 'label');
        else if (label.kind === 'bad')
          start(plain('material', 'example', true), 'label');
        else stop();
        isNamed = false;
        this.addWithPlaces(after, line.to, what);
        if (prompt.slice(after, line.to).trim() !== '') isNew = false;
        continue;
      }

      const isStart = at === 0 || isEmpty(lines[at - 1]);
      const isParagraph = isStart && !isEmpty(line);
      if (isParagraph && by !== 'rule') {
        const paragraph = paragraphAt(lines, at, prompt);
        const isOver =
          (by === 'label' || by === 'told') &&
          !isNew &&
          (what.kind === 'example'
            ? startsWithVerb(paragraph) || hasOnlyPlace(paragraph)
            : asksWithMaterial(paragraph));
        if (isOver) stop();
        if (what.kind === 'instructions') {
          if (isEmailTop(lines, at)) start(plain('material', 'email'), 'told');
          else if (
            QUOTED.test(paragraph) &&
            paragraph.trim().split(/\s+/).length > 2
          )
            start(plain('material', named, true), 'quotes');
          else if (isNamed && isLikeText(paragraph, lines, at, prompt))
            start(plain('material', named), 'told');
          const name = namesText(paragraph);
          if (what.kind === 'instructions') {
            // It stays until the text comes, also with one more instruction in between.
            isNamed ||= name !== null;
            named = name || named;
          } else isNamed = false;
        }
      } else if (isEmpty(line) && by === 'quotes' && !isNew) stop();
      else if (what.kind === 'instructions' && isEmailTop(lines, at))
        start(plain('material', 'email'), 'told');

      this.addWithPlaces(line.from, line.to, what);
      if (!isEmpty(line)) isNew = false;
    }
  }
}

const firstOf = (one, other) => {
  if (one === -1) return other;
  return other === -1 ? one : Math.min(one, other);
};
function paragraphAt(lines, at, prompt) {
  let end = at;
  while (end < lines.length && !isEmpty(lines[end])) end += 1;
  return prompt.slice(lines[at].from, lines[end - 1].to);
}
// Whether the first words after this line ask for something.
function asksAfter(lines, at) {
  const next = lines.slice(at + 1, at + 6).find((line) => !isEmpty(line));
  return Boolean(next) && startsWithVerb(next.text);
}
const hasOnlyPlace = (paragraph) =>
  /^[^\n:]{0,40}:[ \t]*(?:\{|\$|<|\[)[^\n]*$/m.test(paragraph.split('\n')[0]);
// The text that an instruction named: not one more instruction, and not a list of them.
function isLikeText(paragraph, lines, at, prompt) {
  if (startsWithVerb(paragraph) || LIST.test(paragraph)) return false;
  if (OTHER_TASK.test(paragraph)) return false;
  if (paragraph.length >= START_LONG) return true;
  let before = at - 1;
  while (before >= 0 && isEmpty(lines[before])) before -= 1;
  if (before >= 0 && /:\s*$/.test(lines[before].text)) return true;
  return (
    lines.at(-1).to - lines[at].from >= 3 * START_LONG &&
    !asksWithMaterial(prompt.slice(lines[at].from, lines[at].to))
  );
}

// Whether an input has a text of its own, and an output with a text comes after it.
function hasOutputAfter(lines, at) {
  const own = lines[at].text.slice(labelOf(lines[at].text).to);
  const hasText = (words) =>
    /[\p{L}\p{N}]/u.test(words.replace(PLACE, '').replace(FENCE, ''));
  let hasInput = hasText(own);
  for (let next = at + 1; next < lines.length && next < at + 60; next += 1) {
    const { text } = lines[next];
    const label = labelOf(text);
    if (label?.kind === 'input' || HEADING.test(text)) return false;
    if (label?.kind === 'output') {
      if (!hasInput) return false;
      const rest = [
        text.slice(label.to),
        ...lines.slice(next + 1, next + 4).map((one) => one.text),
      ];
      return hasText(rest.join(' '));
    }
    hasInput ||= hasText(text);
  }
  return false;
}

// The parts in order. Together they are the whole prompt: [{ kind, from, to, name,
// isMarked }].
export function cut(prompt) {
  const parts = new Cutter(prompt).whole();
  const isLeft = parts.some(
    ({ kind, from, to }) =>
      kind === 'instructions' && /[\p{L}\p{N}]/u.test(prompt.slice(from, to)),
  );
  if (isLeft || prompt === '') return parts;
  return [{ from: 0, to: prompt.length, ...INSTRUCTION }];
}

// The words of some parts, with a line between two that don't touch. Places become a word.
export const textIn = (prompt, parts, kinds) =>
  parts
    .filter(({ kind }) => kinds.includes(kind))
    .map(({ from, to }) => prompt.slice(from, to))
    .join('\n');

const ENGLISH = new Set(
  'the of and to for with this that it is are be use write give what how you your my our we i on by from about list make summarize explain me please if not at as an or do does help have has was were who which when why can should will only each between into tell find answer'.split(
    ' ',
  ),
);
const OTHER = new Set(
  'der das und ist ein eine einen den dem des mit für auf nicht bitte zusammen wie von zu sie ich wir es im fasse schreib schreibe nenne het een van voor niet en dat met zijn deze dit vat schrijf naar ook maar als je wij le les des et une pour dans est sont sur avec ce cette donne résume écris du au aux qui el los las y una para con por es este esta del que más resume explica escribe il di che per gli una con scrivi riassumi o os um uma não é com escreva och att som ett är inte til af ikke jeg w na że się nie jest proszę'.split(
    ' ',
  ),
);
// Whether the instructions are in English, or too short to tell.
export function isEnglish(prompt) {
  // "Translate to English: ..." can have its text on the same line.
  const [head] = prompt.trim().split(':');
  if (head.length <= 80 && startsWithVerb(head) && LANGUAGE.test(head))
    return true;
  const words =
    textIn(prompt, cut(prompt), ['instructions'])
      .toLowerCase()
      .match(/[\p{L}'’]+/gu) ?? [];
  if (words.length < 5) return true;
  const count = (set) => words.filter((word) => set.has(word)).length;
  const english = count(ENGLISH);
  const other = count(OTHER);
  const letters = words.join('');
  const notLatin = letters.replace(/[\p{Script=Latin}'’]/gu, '').length;
  if (notLatin * 2 > letters.length) return false;
  return !(other >= 2 && other > english);
}
