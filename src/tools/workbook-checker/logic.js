// The rules from specs/workbook-checker.md. book.js reads a file, find.js looks in it and
// versions.js puts what was found in a workbook. src/lib/sheet/ holds, saves, exports and
// imports the workbooks. The file itself is never in the work.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { KINDS } from './find.js';
import { onlyName, withoutFolders, withoutPath } from './folders.js';
import { askWhy, isToFix, plural, sayWhole } from './say.js';

export const STATUS = {
  open: 'Open a workbook',
  look: 'Look at what was found',
  why: "Say why it's fine",
  fix: 'Ask for a fix',
  ready: 'Checked',
};

const onlySaved = (limit) => ({ name: '', limit, isOnlySaved: true });
const YES_OR_EMPTY = { name: '', choices: { yes: 'Yes' }, isOnlySaved: true };
const shape = {
  key: 'workbooks',
  item: 'workbook',
  items: 'workbooks',
  untitled: 'Untitled workbook',
  ready: STATUS.ready,
  column: 'name',
  required: 'finding',
  hasNoRow: true,
  example: 'Budget 2027',
  nothing: {
    words: 'Nothing found by these rules.',
    when: ({ findings }) => findings.length === 0,
  },
  fields: {
    file: { name: 'file', limit: 100 },
    checked: { name: 'checked', limit: 10 },
    sheetCount: { name: 'sheets', limit: 10, isNumber: true },
    formulaCount: { name: 'formulas', limit: 10, isNumber: true },
    macros: { name: 'macros', choices: { no: 'No', yes: 'Yes' } },
    size: onlySaved(10),
    partly: YES_OR_EMPTY,
    values: YES_OR_EMPTY,
    // The names of the sheets, each on a line. By them a newer version is known.
    sheets: onlySaved(7000),
    // The last row and column of each of them, to see if something moved.
    ends: onlySaved(4000),
    // How many of a kind were left out: "text 214, fixed 3".
    more: onlySaved(200),
    // What wasn't read, in words, and how many formulas have no answer in the file.
    unread: onlySaved(200),
    unsaved: onlySaved(10),
  },
  tables: {
    findings: {
      item: 'finding',
      items: 'findings',
      limit: 300,
      parts: {
        kind: {
          name: 'finding',
          choices: Object.fromEntries(
            Object.entries(KINDS).map(([kind, { name }]) => [kind, name]),
          ),
          isNeeded: true,
        },
        sheet: { name: 'sheet', limit: 31 },
        place: { name: 'cell', limit: 60 },
        count: { name: 'cells', limit: 10, isNumber: true },
        detail: { name: 'detail', limit: 200 },
        // Of a formula that was cut, what tells it from another one.
        print: { name: '', limit: 20, isOnlySaved: true },
        value: {
          name: 'value',
          limit: 80,
          isIn: ({ findings }) => findings.some(({ value }) => value !== ''),
        },
        answer: {
          name: 'answer',
          choices: { fine: 'Fine', fix: 'Has to be fixed' },
        },
        why: { name: "why it's fine", limit: 200 },
        gone: {
          name: 'gone',
          choices: { new: 'New', lost: 'Not found again', gone: 'Gone' },
          isIn: ({ findings }) => findings.some(({ gone }) => gone !== ''),
        },
      },
    },
  },
};

// ---- R1, R3 and R4 ----

const isGone = ({ gone }) => gone === 'gone';
export const isOpen = (one) => one.answer === '' && !isGone(one);
const needsWhy = (one) =>
  one.answer === 'fine' && !isFilled(one.why) && !isGone(one);
const toFix = ({ findings }) => findings.filter(isToFix);

const GO = 'Go to that finding';
const rules = fromGaps(
  [
    {
      status: STATUS.open,
      when: ({ file, findings }) => !isFilled(file) && findings.length === 0,
      ask: 'Open an .xlsx or .xlsm file. It is read on this device, and nothing in it is run.',
      action: 'Open an Excel file',
      goTo: { press: 'Open an Excel file' },
    },
    {
      status: STATUS.look,
      table: 'findings',
      when: isOpen,
      ask: sayWhole,
      action: GO,
      goTo: ({ id }) => ({ show: id, part: 'answer' }),
    },
    {
      status: STATUS.why,
      table: 'findings',
      when: needsWhy,
      ask: askWhy,
      action: GO,
      goTo: ({ id }) => ({ show: id, part: 'why' }),
    },
    {
      status: STATUS.fix,
      when: (item) => toFix(item).length > 0,
      ask(item) {
        const { length } = toFix(item);
        return `${plural(length, 'thing')} ${length === 1 ? 'has' : 'have'} to be fixed. Copy the list for the owner, and open the new version when it is there.`;
      },
      action: 'Copy the list',
      goTo: { press: 'Copy the list for the owner' },
    },
  ],
  { rowNames: { findings: 'finding' }, ready: STATUS.ready },
);
export const { nextStep } = rules;

export const counts = (item) => [
  countOf(
    'found',
    item.findings.filter((one) => !isGone(one)).length,
    'found',
    'found',
  ),
  countOf(
    'open',
    item.findings.filter(isOpen).length,
    'to look at',
    'to look at',
  ),
  countOf('fix', toFix(item).length, 'to fix', 'to fix'),
];

// What comes from a file. A folder never stays, and with values in it they are kept.
function settle(item) {
  const findings = item.findings.map((one) => {
    const [file, name] = one.detail.split(' in the name ');
    const detail =
      one.kind === 'link'
        ? [onlyName(file), name].filter(Boolean).join(' in the name ')
        : withoutFolders(one.detail);
    return { ...one, detail, value: withoutPath(one.value) };
  });
  return {
    ...item,
    file: onlyName(item.file),
    values: findings.some(({ value }) => value !== '') ? 'yes' : item.values,
    findings,
  };
}
export const sheet = { ...shape, status: rules.status, settle };

// ---- R11 and R13 ----

export const othersLike = ({ findings }, { id, kind, sheet: name }) =>
  findings.filter(
    (one) =>
      one.id !== id && one.kind === kind && one.sheet === name && isOpen(one),
  );
export function answerAll(item, finding) {
  const others = new Set(othersLike(item, finding));
  const { answer, why } = finding;
  return {
    ...item,
    findings: item.findings.map((one) =>
      others.has(one) ? { ...one, answer, why } : one,
    ),
  };
}

// found is what findIn gave for the file that is open, or undefined after a refresh.
export function keepValues(item, isOn, found) {
  const idOf = ({ kind, sheet: name, place, detail }) =>
    JSON.stringify([kind, name, place, detail]);
  const values = new Map(
    (isOn && found ? found.findings : []).map((one) => [idOf(one), one.value]),
  );
  return {
    ...item,
    values: isOn ? 'yes' : '',
    findings: item.findings.map((one) => ({
      ...one,
      value: isOn ? (values.get(idOf(one)) ?? one.value) : '',
    })),
  };
}
