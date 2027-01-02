// The words that the prompt checker knows: verbs that ask for something, names of texts,
// lengths, forms and readers. Rules R8 and R9 in specs/prompt-checker.md.

const list = (words) => words.trim().split(/\s+/);

// Verbs that ask for a result.
const TASKS = list(`
  write draft rewrite summarize summarise translate explain list find extract compare check
  review proofread analyze analyse classify create make generate give tell show describe
  answer reply respond plan design suggest recommend identify pick choose calculate count
  convert turn sort rank rate score help fix correct improve edit shorten simplify expand
  outline brainstorm propose prepare build code debug test evaluate assess critique research
  search solve prove predict estimate fill complete continue organize organise merge combine
  split rephrase paraphrase transcribe transform update highlight quiz teach determine
  verify validate judge group define discuss compose reformat pull categorize categorise
  label tag interpret condense polish adapt reword invent imagine rework match map schedule
  troubleshoot optimize optimise refactor implement develop name analyse detect spot change`);
// Verbs that say how.
const HOW = list(`
  use keep add remove delete replace put go begin start end note format act pretend play think
  say ask mention cover include avoid always never only return provide produce output print
  leave state let let's don't do read look mark assign decide treat follow stay limit
  skip ignore focus quote cite copy take be sound open close send wait base refer consider`);
const TASK = new Set(TASKS);
const VERB = new Set([...TASKS, ...HOW]);

const FIRST =
  /^[\s"'(*#>-]*(?:\d{1,2}[.)]\s*)?(?:(?:please|then|now|next|also|first|finally|and|after that|can you|could you|would you|will you|i want you to|you must|you should|hi|hello)\b[,:]?\s*)*([\p{L}'’]+)/iu;
export const firstWord = (text) =>
  (FIRST.exec(text)?.[1] ?? '').toLowerCase().replace('’', "'");
export const startsWithVerb = (text) =>
  VERB.has(firstWord(text)) || /^\s*(?:do not|i need|i want)\b/i.test(text);

// How many letters differ, where two that changed places count as one. Stops at 3.
function distance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const rows = [Array.from({ length: b.length + 1 }, (_, at) => at)];
  for (let i = 1; i <= a.length; i += 1) {
    rows[i] = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const isSame = a[i - 1] === b[j - 1];
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + (isSame ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  }
  return rows[a.length][b.length];
}
const LONG_TASKS = TASKS.filter((verb) => verb.length >= 6);
// One wrong letter, or two in a long verb.
const isAlmostTask = (word) =>
  word.length >= 6 &&
  word.length <= 14 &&
  LONG_TASKS.some(
    (verb) =>
      distance(word, verb) <= (Math.min(word.length, verb.length) >= 8 ? 2 : 1),
  );
export function hasTaskVerb(text) {
  const words = new Set(text.toLowerCase().match(/\p{L}+/gu) ?? []);
  if ([...words].some((word) => TASK.has(word))) return true;
  return [...words].slice(0, 400).some(isAlmostTask);
}

// Words that forbid what comes after them, for a pattern.
export const NO =
  "(?:no|without|don't use|don\u2019t use|do not use|never use|avoid)";

export const wordCount = (text) =>
  text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

// Words for a text that somebody can read.
export const TEXT =
  '(?:reports?|e-?mails?|mails?|messages?|texts?|articles?|notes|transcripts?|documents?|data|reviews?|tickets?|contracts?|code|sources?|letters?|complaints?|conversation|thread|feedback|updates?|interviews?|memos?|minutes|essays?|drafts?|descriptions?|surveys?|polic(?:y|ies)|brief|proposal|paper|chapter|log|changelog|chats?)';
const MORE = `(?:${TEXT}|questions?|names?|lists?|tables?|numbers?|items?|points?|sentences?|words|paragraphs?|files?|pdfs?|spreadsheets?|sheets?|images?|screenshots?|pictures?|attachments?|examples?|answers?|cases?|form|stories|requirements|facts|steps)`;

// What starts a second request.
export const OTHER_TASK =
  /^(?:(?:and|also|oh|ps|p\.s\.)[,:]? )*(?:(?:this|that|the next) is )?(another thing|(?:completely |totally )?unrelated|(?:a|one) different question|while you(?:'re|\u2019re| are) at it|on another note|something else)\b(?=\s*[,:.]|\s*$)/i;

// The name of the text that an instruction says comes after it: a word, '' when it has no
// name, or null.
export function namesText(text) {
  // "Translate this line: ..." with the line behind it.
  if (/:\s*["\u201c](?:[^"\u201d\s]+\s+){2,}[^"\u201d]+["\u201d]/.test(text))
    return null;
  const named =
    new RegExp(
      `\\b(?:this|these|the\\s+following|following)\\s+(?:[\\w'-]+\\s+){0,2}?(${TEXT})\\b`,
      'i',
    ).exec(text) ??
    new RegExp(
      `\\b(${TEXT})\\s+(?:[\\w'-]+\\s+){0,3}?(?:below|between|under)\\b`,
      'i',
    ).exec(text);
  if (named) return named[1].toLowerCase();
  return /\bbelow\b(?! (?:\d|a hundred))|^\s*\p{L}+ this\b/iu.test(text)
    ? ''
    : null;
}
const WITH_MATERIAL = new RegExp(
  `\\b(?:the|this|that) (?:\\w+ )?${TEXT}\\b|\\bwhat you (?:already )?know\\b|\\babove\\b|\\banswers?\\b|\\breply with\\b|\\bin (?:english|dutch|french|german|spanish)\\b`,
  'i',
);
export const asksWithMaterial = (text) =>
  startsWithVerb(text) && WITH_MATERIAL.test(text);

const NUMBER =
  '(?:\\d[\\d,.]*|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|fifty|a hundred|half a|a few)';
const UNIT =
  '(?:words?|sentences?|bullets?(?: points?)?|lines?|paragraphs?|pages?|characters?|points|steps|items|slides?|rows|columns|headings|titles|names|ideas|examples)';
// "at most 80 words", "one page", "a one-page summary".
export const LENGTH = new RegExp(
  `\\b${NUMBER}(?:\\s+(?:to|or|and)\\s+${NUMBER})?[\\s-]+(?:\\w+\\s+)?${UNIT}\\b|\\b(?:at most|at least|up to|no more than|maximum|max\\.?|under|below|fewer than|less than) \\d`,
  'i',
);
export const FORM =
  /\b(?:tables?|lists?|listed|bullets?|bulleted|numbered|json|csv|xml|yaml|html|markdown|columns?|paragraphs?|sentences?|headings?|slides?|template|plain text|prose|one (?:line|word))\b/i;
export const LANGUAGE =
  /\b(?:in|into|to) (?:(?:plain|simple|american|british) )?(?:english|dutch|french|german|spanish|italian|portuguese|polish|swedish|danish|norwegian|finnish|turkish|arabic|chinese|japanese|korean|hindi|russian|ukrainian|greek|latin|python|javascript|sql|excel)\b/i;

const PEOPLE =
  'board|teams?|customers?|clients?|users?|readers|nurses?|people|staff|colleagues?|managers?|directors?|students?|children|kids|parents?|beginners?|employees?|investors?|developers?|leads?|owners?|visitors?|patients?|audience|boss|committee|group|management|executives?|members?|teachers?|analysts?|engineers?|everyone|everybody|anyone|somebody|someone|citizens?|residents?|neighbou?rs?|family|friends?|public|sponsor|stakeholders?|buyers?|shoppers?|travell?ers?|drivers?|volunteers?|press|journalists?|department|council|ceo|cfo|cto|mother|father|grandmother|grandfather|aunt|uncle|daughter|son|wife|husband|partner|class|newcomers|experts?|specialists?|doctors?|lawyers?|leaders?|workers?|guests?|tenants?|landlord|players?|fans|subscribers?|recruiters?|newsletter readers|women|men|adults|teenagers|seniors|pupils';
const FOR_PEOPLE = new RegExp(
  `\\b(?:for|to|at|by)\\s+(?:me|us|myself|(?:(?!(?:the reader)\\b)[\\w'’-]+\\s+){0,5}?(?:${PEOPLE}))\\b(?!\\s+(?:stor(?:y|ies)|test)\\b)`,
  'i',
);
const IS_READER =
  /\bfor (?:\w+ ){0,2}\w+s who\b|\bfor passengers\b|\b(?:my team|our team|aimed at|written for|audience|readers?\s+(?:is|are|has|have|will|who|knows?|don't|doesn't)|for a reader|who reads? it|screen readers?|(?:reading )?level [ABC][12]|that (?:i|we) can|\d{1,2}[- ]years?[- ]olds?)\b|\b(?:so|that)\b[^.!?\n]{0,60}\b(?:can|could|will)\s+(?:follow|understand|read)\b|\b(?:write|writing) for (?!our (?:web)?site|the (?:web)?site)/i;
export const hasReader = (text) =>
  [FOR_PEOPLE, IS_READER, BY_NAME, OWN_PEOPLE].some((one) => one.test(text));

// Somebody by name, and a group of somebody's own, such as "our suppliers".
const BY_NAME =
  /\bfor (?!(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Mon|Tue|Wed|Thu|Fri|Sat|Sun|The|Our|My|Each|All)[a-z]*\b)[A-Z][a-z]+\b/;
const OWN_PEOPLE =
  /\bfor (?:our|my|his|her|their)(?: new| largest| biggest)? (?!sales|products|services|records|files|notes|news|websites|socials|needs|goals|purposes|plans|events|projects)[a-z]+s\b/i;

// A word for a text in the prompt, as it goes in the words to add.
export const MATERIAL_WORD = new RegExp(`\\b${TEXT}\\b`, 'i');

// A text that is mentioned as something to read.
export const MENTIONS = [
  // the report below, the interview notes above
  new RegExp(
    `\\b(?:(?:the|this|that|my|our|these|those)\\s+)?(?:(?!(?:the|this|that|my|our|these|those|and|or|in|of|from|with|to|for|as|on|by|at|is|are)\\b)[\\w'-]+\\s+){0,2}?${MORE}\\s+(below|above)\\b(?!\\s+(?:\\d|all\\b|a hundred|average))`,
    'gi',
  ),
  // the attached report
  new RegExp(
    `\\b(?:(?:the|this|my|our|an?)\\s+)?(attached)\\s+(?:[\\w'-]+\\s+){0,2}?${MORE}\\b`,
    'gi',
  ),
  // "following text"
  new RegExp(
    `\\b(?:the\\s+)?(following)\\s+(?:[\\w'-]+\\s+){0,2}?${MORE}\\b`,
    'gi',
  ),
  // this article
  new RegExp(`\\b(this)\\s+(?:[\\w'-]+\\s+)?${TEXT}\\b`, 'gi'),
];
