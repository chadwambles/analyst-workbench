// Passwords, by rule R8 in specs/safe-to-paste.md: what comes after a word such as
// "password:". Each gives [{ kind, from, to, isSure }].

const match = (from, value, isSure) => ({
  kind: 'password',
  from,
  to: from + value.length,
  isSure,
});

// What is written there in code, in a form or in an example, and is no password.
const TYPES =
  /^(?:string|str|text|varchar|char|bool|boolean|int|integer|number|none|null|nil|undefined|true|false|optional|required|yes|no|the|an?|your|my|our|his|her|their|its|this|that|not|must|should|is|was|too|very|at|in|on|for|of|to|and|or|with|by|from|has|will|can|as|if|when|wrong|incorrect|invalid|correct|expired|empty|missing|same|strong|weak|protected|needed|used|sent|reset|changed|valid)[.,;:!?)\]}"']*$/i;
const PLACE =
  /^(?:<[^>\n]*>|\$?\{\{?|\$\(|\[[^\]\n]*\]|%\(|%[sd]\b|process\.|env\.|os\.|config\.|getenv|input\(|\*{3,}|\u2022{3,}|x{4,}$|your[ _-])/i;
// A name of something in code, such as $DB_PASSWORD, or a call, such as hash(password).
const IN_CODE =
  /^(?:\$(?:[A-Z_][A-Z\d_]*|[A-Za-z_]+)(?:->\w*|\[.*)?|[\w.]+\((?![^()]*\d[^()]*\)))(?=[;,.)"'\s]|$|[^\d!@#%^&*?]*$)/;
// "$ummer2026!" and "Summer(2026)" look like code, and can be a password.
const LIKE_CODE = /^(?:\$[A-Za-z_]|\[|[\w.]+\(|secret\b|private\b)/i;
export const isNoSecret = (value) =>
  TYPES.test(value) || PLACE.test(value) || IN_CODE.test(value);
// A digit or a sign beside letters, or only digits.
const isOdd = (value) =>
  /^\d{4,}$/.test(value) ||
  (value.length >= 5 &&
    /[^\d\s]/.test(value) &&
    /[\d!@#$%^&*+=?~]/.test(value.replace(/[!?]+$/, '')));

const LABEL =
  '(?:(?<![A-Za-z])(?:pass ?words?|passwd|pwd|pw|pass ?phrase|pass ?code|pass|pin(?: ?code)?)|(?<=[a-z])(?:Password|Passphrase|Passcode))';
// Marks that close the word in front: quotes, bold, a tag, a bracket.
const CLOSES = `(?:["'\`*_\\]]|</?[a-z]{1,10}>){0,4}`;
// "password for the portal:", "Password (temporary):"
const MORE = '(?: ?\\([^()\\n]{1,30}\\)| (?:for|of|to|on) [^:=\\n]{1,40}?)?';
const SIGNS = new RegExp(
  `${LABEL}(${MORE})${CLOSES}[ \\t]*(:=|={1,3}>?|:|->)(?:(?:["'\`*_]{0,4}|</[a-z]{1,10}>)(?=[ \\t]))?[ \\t]*`,
  'gi',
);
const SAID = new RegExp(
  `${LABEL}(${MORE})${CLOSES}[ \\t]+(?:is|was):?[ \\t]+`,
  'gi',
);
// No word between them: "passcode 883120", "password | x", "--password x", "Password - x".
const BESIDE = new RegExp(
  `${LABEL}${CLOSES}[ \\t]*(?:[|,\\t]|[ \\t]-|(?:(?<=--(?:password|passwd|pass|pwd))|(?<=code)|(?=[ \\t]+["'\`\u201c]))(?=[ \\t]))[ \\t]*`,
  'gi',
);
// What can stand in front of the value: a cell, a list, a quoted line, bold or a tag.
const OPENS = /^(?:[ \t|>*_]|- |<[a-z]{1,10}>)+/i;
const QUOTES = {
  '"': '"',
  "'": "'",
  '`': '`',
  '\u201c': '\u201d',
  '\u2018': '\u2019',
};
const LONGEST = 200;

const lineAt = (text, from) => {
  const end = text.indexOf('\n', from);
  return text
    .slice(from, Math.min(end === -1 ? text.length : end, from + LONGEST))
    .trimEnd();
};
// What closes a value that isn't between quotes.
const cutEnd = (value) =>
  value.replace(/(?:<\/[a-z]{1,10}>.*|["'`|,;)\]}]+|\*\*|__)$/i, '');

// Two backslashes are one sign of the value.
function isEscaped(line, at) {
  let from = at;
  while (line[from - 1] === '\\') from -= 1;
  return (at - from) % 2 === 1;
}

// { from, value, isQuoted }, or null.
function quotedAt(line) {
  const close = QUOTES[line[0]];
  let end = close ? line.indexOf(close, 1) : -1;
  // One with a backslash in front is a part of it, when another one follows.
  while (end > 0 && isEscaped(line, end)) {
    const next = line.indexOf(close, end + 1);
    if (next === -1) break;
    end = next;
  }
  return end > 1 ? { at: 1, value: line.slice(1, end) } : null;
}

function findAfterSigns(text, found) {
  for (const { 0: words, 1: more, index } of text.matchAll(SIGNS)) {
    let from = index + words.length;
    // On the line under it, when that has nothing else.
    const under = /^(?:[ \t]*\r?\n){1,2}[ \t]*(?=\S{6,}[ \t]*(?:\r?\n|$))/.exec(
      text.slice(from, from + LONGEST),
    );
    if (under) from += under[0].length;
    let line = lineAt(text, from);
    const opens = OPENS.exec(line)?.[0].length ?? 0;
    if (opens < line.length) {
      from += opens;
      line = line.slice(opens);
    }
    const quoted = quotedAt(line);
    if (quoted) {
      if (!isNoSecret(quoted.value))
        found.push(
          match(
            from + 1,
            quoted.value,
            !under && !LIKE_CODE.test(quoted.value),
          ),
        );
      continue;
    }
    const isPhrase = /^pass ?phrase/i.test(words);
    // A phrase can start with any word.
    const start = isPhrase ? line : line.split(/\s/)[0];
    if (line === '' || isNoSecret(start) || PLACE.test(line)) continue;
    const isLikeCode = LIKE_CODE.test(start);
    // "Username / password: ines / Plum-Kite-77"
    const both = /^\S{1,64} ?\/ ?(?=\S)/.exec(line);
    if (both && /\/ ?$/.test(text.slice(Math.max(0, index - 3), index))) {
      const value = cutEnd(line.slice(both[0].length).split(/\s/)[0]);
      if (value) found.push(match(from + both[0].length, value, true));
      continue;
    }
    // "password == confirm" in code.
    const isCode = / (?::=|={1,3}) $/.test(words);
    const isRow =
      /[:=][^;=]*;[^;]*=/.test(line) ||
      /;[^;\s]+=/.test(line) ||
      line.endsWith(';');
    let value;
    if (isPhrase) value = line;
    else if (isRow) [value] = line.split(';');
    else [value] = line.split(/\s/);
    const first = cutEnd(value);
    // A sign by itself, such as the ":" of "PASS: :", is no password.
    if (!/[\p{L}\p{N}]/u.test(first)) {
      if (/[^\s]{4}/.test(first)) found.push(match(from, first, !under));
      continue;
    }
    // "PASS: 41 tests"
    const isCount =
      /^pass$/i.test(words.slice(0, 4)) && /^\d{1,3}$/.test(first);
    if (isCount && !/^pass(?:word|code|phrase)/i.test(words)) continue;
    // "Plum Kite 77": more of it can stand after the space.
    const whole = line.replace(/[.,;]+$/, '');
    const rest = whole.slice(value.length);
    const isMore =
      !isPhrase &&
      !isRow &&
      /^[\p{L}-]+$/u.test(first) &&
      rest.length <= 40 &&
      rest.split(/\s+/).length <= 5 &&
      /\d/.test(rest) &&
      !/[.,:;!?]\s/.test(whole);
    if (isMore) found.push(match(from, whole, false));
    else if (!/^\r?\n[ \t]*\r?\n/.test(under?.[0] ?? '') || isOdd(first))
      found.push(
        match(
          from,
          first,
          !under &&
            !more &&
            !isLikeCode &&
            !(isCode && /^[a-z._]+$/i.test(first)),
        ),
      );
  }
}

// A column of a table, or of lines with a comma, under the word "password".
const IS_LABEL = new RegExp(`^[*_"'\`]*${LABEL}[*_"'\`]*$`, 'i');
// What nobody would call a list of tests.
const IS_CERTAIN = /pass ?(?:word|phrase|code)|passwd|pwd/i;
// The cells of a line, as [{ text, at }]. A comma between quotes ends no cell.
function cellsIn(words, sign) {
  const cells = [];
  let from = 0;
  let isOpen = false;
  const add = (to) => cells.push({ text: words.slice(from, to), at: from });
  for (let at = 0; at < words.length; at += 1) {
    const isStart = words.slice(from, at).trim() === '';
    if (words[at] === '"' && (isOpen || isStart)) isOpen = !isOpen;
    else if (words[at] === sign && !isOpen) {
      add(at);
      from = at + 1;
    }
  }
  // A quote that is never closed is an ordinary sign.
  if (!isOpen) {
    add(words.length);
    return cells;
  }
  let place = 0;
  return words.split(sign).map((text) => {
    const at = place;
    place += text.length + 1;
    return { text, at };
  });
}
function findInColumns(text, found) {
  let at = 0;
  const lines = text.split('\n').map((words) => {
    const from = at;
    at += words.length + 1;
    return { words, from };
  });
  for (let head = 0; head < lines.length - 1; head += 1) {
    const { words } = lines[head];
    if (words.length > 500 || !/pass|pwd|pw|pin/i.test(words)) continue;
    const sign = ['|', '\t', ';', ','].find((one) => words.includes(one));
    if (!sign) continue;
    const columnOf = (cells) =>
      cells.findIndex(({ text: cell }) => IS_LABEL.test(cell.trim()));
    const heads = cellsIn(words, sign);
    const column = columnOf(heads);
    if (column === -1) continue;
    const isCertain = IS_CERTAIN.test(heads[column].text);
    // What is under it is no heading, so every line is looked at once.
    while (head + 1 < lines.length) {
      const line = lines[head + 1];
      const cells = cellsIn(line.words.slice(0, 2000), sign);
      // An empty line or the heading of another table ends it, and an odd row doesn't.
      if (line.words.trim() === '' || columnOf(cells) !== -1) break;
      head += 1;
      if (cells.length !== heads.length) continue;
      const { text: cell, at: before } = cells[column];
      const value = cell.trim().replace(/^["'`*]+|["'`*]+$/g, '');
      // "pass" can also be the heading of a list of tests.
      const isWord = isCertain && /^\p{L}{5,}$/u.test(value);
      if (!(isOdd(value) || isWord) || isNoSecret(value)) continue;
      found.push(match(line.from + before + cell.indexOf(value), value, false));
    }
  }
}

const LOGIN =
  /(?<![A-Za-z])(?:log ?in|user(?:name)?|credentials?)[ \t]*:[ \t]*\S{2,64} ?\/ ?(?=(\S{5,}))/gi;
const TAGGED = new RegExp(`<${LABEL}>([^<\\n]{1,200})</`, 'gi');
const IN_COMMAND = /\bmysql[^\n]{0,80}? -p(?=([^\s-]\S{2,}))/gi;
// "my password Plum-Kite-77"
const NEXT_WORD = new RegExp(
  `${LABEL}[ \\t]+(?=((?=\\S*\\d)(?=\\S*[A-Za-z])\\S{6,}))`,
  'gi',
);
const ALONE = new RegExp(
  `(?<=^|\\n)[ \\t>*_#-]{0,8}${LABEL}[*_]{0,3}[ \\t]*\\r?\\n[ \\t]*(?=(\\S{5,200})[ \\t]*(?:\\r?\\n|$))`,
  'gi',
);

export function findPasswords(text) {
  const found = [];
  findAfterSigns(text, found);
  const suggest = (from, words, hasToBeOdd = true) => {
    const quoted = quotedAt(words);
    const value = quoted ? quoted.value : cutEnd(words).replace(/[.,!?]+$/, '');
    if (value === '' || isNoSecret(value)) return;
    if (hasToBeOdd && !isOdd(value)) return;
    found.push(match(from + (quoted ? 1 : 0), value, false));
  };
  const wordAt = (from) => {
    const line = lineAt(text, from);
    return quotedAt(line) ? line : (line.split(/\s/)[0] ?? '');
  };
  for (const { 0: words, index } of text.matchAll(SAID))
    suggest(index + words.length, wordAt(index + words.length), false);
  for (const { 0: words, index } of text.matchAll(BESIDE))
    suggest(index + words.length, wordAt(index + words.length));
  for (const pattern of [LOGIN, IN_COMMAND, ALONE, NEXT_WORD])
    for (const { 0: words, 1: value, index } of text.matchAll(pattern))
      suggest(index + words.length, value);
  for (const { 0: words, 1: value, index } of text.matchAll(TAGGED))
    if (!isNoSecret(value.trim()))
      found.push(match(index + words.length - 2 - value.length, value, true));
  findInColumns(text, found);
  return found;
}
