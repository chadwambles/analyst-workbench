// What the three trial looks show of each tool: the real rules and samples, in one
// shape, with nothing about how it looks. In previews only.
import { cutText } from '../../../lib/cutText.js';
import { addSeveral as addSeveralRows } from '../../../lib/sheet/in.js';
import * as sheets from '../../../lib/sheet/work.js';
import { newId } from '../../../lib/ids.js';
import * as map from '../../../tools/process-map/logic.js';
import { END, isQuestion, NEXT } from '../../../tools/process-map/flow.js';
import { END_WORDS, NEXT_WORDS } from '../../../tools/process-map/places.js';
import { addSeveral as addSeveralSteps } from '../../../tools/process-map/paste.js';
import mapSample from '../../../tools/process-map/sample.json';
import { findingOf, lineOf } from '../../../tools/risk-log/findings.js';
import * as risk from '../../../tools/risk-log/logic.js';
import riskSample from '../../../tools/risk-log/sample.json';
import * as vendor from '../../../tools/vendor-scorecard/logic.js';
import {
  NUMBERS,
  resultOf,
  shownProducts,
} from '../../../tools/vendor-scorecard/points.js';
import vendorSample from '../../../tools/vendor-scorecard/sample.json';

const now = () => new Date().toISOString();
const LONG = 'A long one, to try';

// All the rows of the samples in one item, at the end of the list.
function withLongOne({ key }, table, sample) {
  const [first] = sample[key];
  const rows = sample[key].flatMap((item) => item[table]);
  const long = {
    ...first,
    id: 'long',
    title: LONG,
    [table]: rows.map((row) => ({ ...row, id: `long-${row.id}` })),
  };
  return { ...sample, [key]: [...sample[key], long] };
}

// A tool on lib/sheet/ with one table.
function fromSheet({ logic, table, ...own }) {
  const { sheet } = logic;
  const { item, items, limit } = sheet.tables[table];
  return {
    key: sheet.key,
    words: { item: sheet.item, items: sheet.items, row: item, rows: items },
    limit,
    untitled: sheet.untitled,
    titleLimit: sheets.TITLE_LIMIT,
    statusOf: sheet.status,
    isReady: (status) => sheets.isReady(sheet, status),
    rowsOf: (one) => one[table],
    counts: logic.counts,
    // As { message, action, goTo: { title }, { add }, { part } or { row, part } }.
    nextStep(one) {
      const next = logic.nextStep(one);
      if (!next || typeof next.goTo !== 'string') return next;
      return {
        ...next,
        goTo: next.goTo === 'title' ? { title: true } : { add: true },
      };
    },
    create: () => sheets.createItem(sheet, newId(), now()),
    copy: (one) => sheets.copyItem(sheet, one, newId, now()),
    add: (data, one) => sheets.addItem(sheet, data, one),
    select: (data, id) => sheets.selectItem(sheet, data, id),
    update: (data, id, change) =>
      sheets.updateItem(sheet, data, id, change, now()),
    remove: (data, id) => sheets.deleteItem(sheet, data, id),
    restore: (data, before, id) => sheets.restoreItem(sheet, data, before, id),
    rename: (one, title) => sheets.renameItem(sheet, one, title),
    changeField: (one, part, value) =>
      sheets.changeField(sheet, one, part, value),
    addRow: (one, id) =>
      sheets.addRows(one, table, [sheets.newRow(sheet, table, id)]),
    changeRow: (one, id, part, value) =>
      sheets.changeRow(sheet, one, table, id, part, value),
    moveRow: null,
    hold: (one, id) => sheets.holdRow(sheet, one, table, id),
    deleteRow: (one, id) => sheets.deleteRows(sheet, one, table, [id]),
    restoreRow: (one, held) => sheets.restoreRow(sheet, one, held),
    addSeveral(one, text) {
      const {
        problem,
        item: after,
        message,
      } = addSeveralRows(sheet, one, table, text, newId);
      return problem ? { problem } : { after, message };
    },
    limitOf: (part) => sheet.tables[table].parts[part].limit,
    choicesOf: (part) => sheet.tables[table].parts[part].choices,
    fieldLimitOf: (part) => sheet.fields[part].limit,
    fieldChoicesOf: (part) => sheet.fields[part].choices,
    ...own,
  };
}

const { sheet: riskSheet } = risk;
const { sheet: vendorSheet } = vendor;
const isFilled = sheets.isFilled;

const riskLog = fromSheet({
  logic: risk,
  table: 'risks',
  name: 'Risk log',
  sample: withLongOne(riskSheet, 'risks', riskSample),
  titleLabel: 'Name of the log',
  heading: 'Risks',
  hints: [
    'Read each row as one sentence: because of this, that could happen, and then this is what it does to us.',
  ],
  pasteHint:
    'A list of causes, or cells copied from a spreadsheet, with the columns in this order: because, this could happen, and then, chance, impact, sign to watch for, owner, next step, keep it because.',
  skillTask: 'write a risk log',
  fields: () => [],
  // main: false for a detail, which can wait until the row is open.
  columns: () => [
    {
      part: 'cause',
      label: 'Because',
      prompt: 'what is the reason?',
      main: true,
    },
    {
      part: 'event',
      label: 'This could happen',
      prompt: 'what exactly?',
      main: true,
    },
    {
      part: 'effect',
      label: 'And then',
      prompt: 'what would it lead to?',
      main: true,
    },
    { part: 'chance', label: 'Chance', main: true },
    { part: 'impact', label: 'Impact', main: true },
    {
      part: 'trigger',
      label: 'Sign to watch for',
      prompt: 'what would you see first?',
    },
    { part: 'owner', label: 'Owner', prompt: 'who keeps an eye on it?' },
    { part: 'next', label: 'Next step', prompt: 'what will you do, and when?' },
    // Only for a finding, or two risks that say the same. Always when filled in.
    {
      part: 'keep',
      label: 'Keep it because',
      prompt: 'optional',
      isShown: (row, { risks }) =>
        isFilled(row.keep) ||
        findingOf(row.event) !== null ||
        risks
          .slice(0, risks.indexOf(row))
          .some(
            (one) =>
              isFilled(row.event) && sheets.isSameText(one.event, row.event),
          ),
    },
  ],
  findingsOf(row) {
    const finding = findingOf(row.event);
    return finding ? [lineOf(finding)] : [];
  },
});

const vendorScorecard = fromSheet({
  logic: vendor,
  table: 'needs',
  name: 'Vendor scorecard',
  sample: withLongOne(vendorSheet, 'needs', vendorSample),
  titleLabel: 'Name of the scorecard',
  heading: 'What you need',
  hints: [
    'Write all the needs first, and decide how much each one matters. Then score the products.',
  ],
  pasteHint:
    'A list of needs, or cells copied from a spreadsheet, with the columns in this order: need, how much it matters, and then a score and proof for each product in the table. Leave out the line with the headings.',
  skillTask: 'compare products',
  fieldsHeading: 'About this scorecard',
  fields: (card) => [
    ...NUMBERS.map((number) => ({
      part: `product${number}`,
      label: `Product ${number}`,
      prompt:
        ['such as the one you have now', 'such as the cheapest one'][
          number - 1
        ] ?? 'optional',
      isShown:
        number <= 2 || shownProducts(card).some((one) => one.number === number),
      // What the button to open it says, while it is not there.
      offer: `Add product ${number}`,
    })),
    { part: 'order', label: 'When you decided what matters', isShown: true },
    {
      part: 'late',
      label: 'Why that is fine',
      isShown: card.order === 'after' || isFilled(card.late),
    },
    {
      part: 'tie',
      label: 'What decides',
      isShown: Boolean(resultOf(card)?.isClose) || isFilled(card.tie),
    },
  ],
  columns: (card) => [
    {
      part: 'need',
      label: 'Need',
      prompt: 'such as Works without internet for a day',
      main: true,
    },
    { part: 'weight', label: 'How much it matters', main: true },
    ...shownProducts(card).flatMap(({ number, name }) => [
      {
        part: `score${number}`,
        label: `${name}: score`,
        product: name,
        main: true,
      },
      {
        part: `proof${number}`,
        label: `${name}: proof`,
        product: name,
        prompt: 'what did you see, and where?',
      },
    ]),
  ],
  findingsOf: () => [],
});

const shorten = (text) => (text.length > 60 ? `${cutText(text, 60)}...` : text);

const processMap = {
  name: 'Process map',
  key: 'maps',
  sample: mapSample,
  words: { item: 'map', items: 'maps', row: 'step', rows: 'steps' },
  limit: map.STEP_LIMIT,
  untitled: map.UNTITLED,
  titleLimit: map.TITLE_LIMIT,
  titleLabel: 'Map title',
  heading: 'Steps',
  hints: [
    'End a step with a question mark to make it a question. Ask it so the answer is yes or no.',
    'Write a role, not a name.',
  ],
  pasteHint:
    "A plain list is fine. From a spreadsheet, copy up to four columns in this order: step, who does it, next, if no. A number means a line in this box, so 2 is the second step you paste. Empty lines don't count.",
  skillTask: 'map a process',
  statusOf: map.mapStatus,
  isReady: (status) => status === map.STATUS.ready,
  rowsOf: ({ steps }) => steps,
  counts: map.countLabels,
  nextStep(one) {
    const next = map.nextStep(one);
    if (!next) return null;
    const { fieldId, ...words } = next;
    if (!fieldId) return { ...words, goTo: { add: true } };
    const at = fieldId.lastIndexOf('-');
    const [id, part] = [fieldId.slice(0, at), fieldId.slice(at + 1)];
    return { ...words, goTo: id === one.id ? { part } : { row: id, part } };
  },
  create: () => map.createMap(newId(), now()),
  copy: (one) => map.copyMap(one, newId, now()),
  add: map.addMap,
  select: map.selectMap,
  update: (data, id, change) => map.updateMap(data, id, change, now()),
  remove: map.deleteMap,
  restore: map.restoreMap,
  rename: map.renameMap,
  changeField: (one, part, value) => map.changeReason(one, value),
  addRow: map.addStep,
  changeRow: map.updateStep,
  moveRow: map.moveStep,
  hold(one, id) {
    const index = one.steps.findIndex((step) => step.id === id);
    return { step: one.steps[index], index, arrows: map.arrowsTo(one, [id]) };
  },
  deleteRow: (one, id) => map.deleteSteps(one, [id]),
  restoreRow: map.restoreStep,
  addSeveral(one, text) {
    const { problem, map: after, message } = addSeveralSteps(one, text, newId);
    return problem ? { problem } : { after, message };
  },
  limitOf: (part) => map.LIMITS[part],
  choicesOf: () => undefined,
  fieldLimitOf: () => map.REASON_LIMIT,
  fieldChoicesOf: () => undefined,
  fields: (one) =>
    map.asksForReason(one) || isFilled(one.noQuestionReason)
      ? [
          {
            part: 'noQuestionReason',
            label: 'Why nothing can go wrong',
            prompt: 'what makes you sure?',
          },
        ]
      : [],
  columns({ steps }) {
    const places = steps.map(({ id, name }, index) => [
      id,
      `${index + 1}. ${shorten(name.trim())}`.trim(),
    ]);
    const others = (step) => [
      [NEXT, NEXT_WORDS],
      [END, END_WORDS],
      ...places.filter(([id]) => id !== step.id),
    ];
    return [
      { part: 'name', label: 'Step', prompt: 'what happens?', main: true },
      {
        part: 'who',
        label: 'Who does it',
        prompt: 'which role or team?',
        main: true,
      },
      { part: 'next', label: 'Next, or if yes', options: others, main: true },
      {
        part: 'ifNo',
        label: 'If no',
        options: others,
        canEmpty: true,
        main: true,
        isShown: (step) => isQuestion(step) || step.ifNo !== '',
      },
    ];
  },
  findingsOf: () => [],
};

export const lookTools = {
  'risk-log': riskLog,
  'vendor-scorecard': vendorScorecard,
  'process-map': processMap,
};
