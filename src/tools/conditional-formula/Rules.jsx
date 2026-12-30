import { useMemo, useRef } from 'react';
import Button from '../../components/Button.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import { changeRow, isFilled, isFull, moveRow } from '../../lib/sheet/work.js';
import { PLACE, useRowPlaces } from '../../lib/useRowPlaces.js';
import styles from './ConditionalFormula.module.css';
import {
  conditionProblem,
  isFor,
  OPS,
  shiftDate,
  valuesOf,
} from './conditions.js';
import { never } from './cover.js';
import { columnsIn, newRule, otherwiseProblem, sheet } from './logic.js';
import { inWords } from './notes.js';
import {
  answerProblem,
  conditionAt,
  isTotal,
  kindAfter,
  leavesOutDay,
  readAnswer,
} from './parts.js';

const { limit, parts } = sheet.tables.rules;
const { otherwise: otherwiseField } = sheet.fields;
const FULL = `This is full. The limit is ${limit} rules.`;
const IS = { text: 'a text', number: 'a number', cell: 'a cell' };
const PROMPTS = {
  number: 'such as 100',
  date: 'such as 2027-03-04',
  text: 'such as: North',
};
const startKind = ({ answer }) =>
  readAnswer(answer) === 'number' ? 'number' : 'text';

// The conditions of a kind, and one that is left from another kind, out of sight.
const optionsFor = (kind, part) => {
  const own = Object.entries(OPS)
    .filter(([op]) => isFor(kind, op))
    .map(([op, words]) => [op, words[kind]]);
  return (rule) =>
    isFor(kind, rule[part])
      ? own
      : [[rule[part], OPS[rule[part]].number, true], ...own];
};
const conditionColumn = ({ name, kind }, at) => ({
  part: `op${at + 1}`,
  label: name.trim() || `Column ${at + 1}`,
  size: 'condition',
  limit: parts.a1.limit,
  condition: {
    op: `op${at + 1}`,
    a: `a${at + 1}`,
    b: `b${at + 1}`,
    options: optionsFor(kind, `op${at + 1}`),
    count: valuesOf,
    prompt: PROMPTS[kind],
    isDate: kind === 'date',
  },
});
const ANSWER = [
  {
    part: 'answer',
    label: 'Answer',
    prompt: 'such as: Small',
    limit: parts.answer.limit,
  },
  {
    part: 'answerKind',
    label: 'The answer is',
    waits: true,
    start: startKind,
    options: IS,
    applies: ({ answer }) => isFilled(answer),
  },
];

const short = (text) => {
  const own = text.trim();
  return own.length > 40 ? `${own.slice(0, 40)}...` : own;
};
// What is wrong with a rule, under it: [{ part, ask, isWrong }].
function wrongIn(rule, columns, isSum) {
  const all = columns.flatMap((column, at) => {
    const { op, a, b } = conditionAt(rule, at);
    if (!isFor(column.kind, op))
      return [
        {
          part: `op${at + 1}`,
          ask: `"${OPS[op].number}" doesn't go with a text. Choose another condition.`,
        },
      ];
    // An empty one only has its short line.
    return ['a', 'b'].slice(0, valuesOf(op)).flatMap((part) => {
      const value = part === 'a' ? a : b;
      const ask =
        isFilled(value) &&
        conditionProblem(
          column,
          column.kind === 'text' ? 'is' : 'least',
          value,
          '',
        );
      return ask ? [{ part: `${part}${at + 1}`, ask }] : [];
    });
  });
  if (!isSum && isFilled(rule.answer)) {
    const ask = answerProblem(rule.answer, rule.answerKind);
    if (ask) all.push({ part: 'answer', ask });
  }
  return all.map((one) => ({ ...one, isWrong: true }));
}

// The line of a rule that is never reached, without its number.
const neverWords = ({ words, number }) =>
  words
    .replace(
      `Rule ${number} is never reached. Nothing can fit it.`,
      'Never fits.',
    )
    .replace(`Rule ${number} is never`, 'Never');
// Between 10 and 5 can't be.
function crossed(rule, columns) {
  for (const [at, column] of columns.entries()) {
    const { op, a, b } = conditionAt(rule, at);
    if (op !== 'between' || conditionProblem(column, op, a, b)) continue;
    const isDay = column.kind === 'date';
    if (isDay ? shiftDate(a, 0) > shiftDate(b, 0) : Number(a) > Number(b))
      return `Never fits, because ${a.trim()} is ${isDay ? 'after' : 'more than'} ${b.trim()}.`;
  }
  return null;
}

function Otherwise(item, change) {
  const { otherwise, otherwiseKind, id } = item;
  const read = readAnswer(otherwise);
  const to = (kind) => ({
    answer: `Make it ${IS[kind]}`,
    onAnswer: () => change((own) => ({ ...own, otherwiseKind: kind })),
  });
  const wrong = otherwiseProblem(item);
  const question = !isFilled(otherwise)
    ? undefined
    : wrong
      ? { ask: wrong, isWrong: true, ...to('text') }
      : otherwiseKind === 'cell'
        ? { ask: 'The answer is: a cell', ...to('text') }
        : otherwiseKind === 'text' && read !== 'text'
          ? { ask: 'The answer is: a text', ...to(read) }
          : undefined;
  return {
    words: 'Otherwise',
    label: 'Otherwise',
    fieldId: `${id}-otherwise`,
    value: otherwise,
    prompt: 'such as: Check',
    limit: otherwiseField.limit,
    question,
    onChange: (text) =>
      change((own) => ({
        ...own,
        otherwise: text,
        otherwiseKind: isFilled(text)
          ? kindAfter(own.otherwise, own.otherwiseKind, text)
          : 'empty',
      })),
  };
}

// R7 to R10: the rules as a table that reads as words.
export default function Rules({ item, done, change, rows }) {
  const boxRef = useRef(null);
  const isSum = isTotal(item);
  const { id } = item;
  const columns = columnsIn(item);
  const places = useRowPlaces(item.rules, boxRef, (row, place) =>
    change((own) => moveRow(own, 'rules', row, place)),
  );
  const shape = JSON.stringify(
    columns.map(({ name, kind }) => ({ name, kind })),
  );
  const looks = useMemo(() => {
    const own = JSON.parse(shape).map(conditionColumn);
    return isSum ? own : [...own, ...ANSWER];
  }, [shape, isSum]);
  const count = item.rules.length;
  const all = useMemo(
    () => [
      {
        part: PLACE,
        label: 'Place',
        size: 'number',
        options: Array.from({ length: count }, (_, index) => [
          `${index + 1}`,
          `${index + 1}`,
        ]),
      },
      ...looks,
    ],
    [count, looks],
  );
  const lost = useMemo(
    () =>
      new Map(
        never(done).map((one) => [
          done.rules.find(({ number }) => number === one.number).id,
          one,
        ]),
      ),
    [done],
  );

  function handleChange(rowId, part, value) {
    if (part === PLACE) return places.choose(rowId, value);
    change((own) => {
      const { answer, answerKind } = own.rules.find(
        (rule) => rule.id === rowId,
      );
      const next = changeRow(sheet, own, 'rules', rowId, part, value);
      return part === 'answer'
        ? changeRow(
            sheet,
            next,
            'rules',
            rowId,
            'answerKind',
            kindAfter(answer, answerKind, value),
          )
        : next;
    });
  }
  const question = (rule) => {
    const wrong = wrongIn(rule, columns, isSum);
    if (wrong.length > 0) return wrong;
    if (isSum)
      return item.total === 'average' && leavesOutDay(item)
        ? [
            {
              part: 'average',
              ask: `An average can't leave out one day. Use "before" or "after", or make a sum and a count.`,
              isWrong: true,
            },
          ]
        : [];
    const found = lost.get(rule.id);
    const isCell =
      rule.answerKind === 'cell' || rule.answerKind !== readAnswer(rule.answer);
    return [
      ...(isFilled(rule.answer) && isCell
        ? [{ part: 'kind', ask: `The answer is: ${IS[rule.answerKind]}` }]
        : []),
      ...(found
        ? [
            {
              part: 'never',
              ask: crossed(rule, columns) ?? neverWords(found),
              isWrong: true,
            },
          ]
        : []),
    ];
  };
  const brief = (rule) => {
    const own = columns
      .map((column, at) => ({ column, ...conditionAt(rule, at) }))
      .filter(({ op }) => op !== 'any')
      .map((one) =>
        columns.length > 1
          ? `${short(one.column.name)} ${inWords(one)}`
          : inWords(one),
      );
    return {
      main: own.length > 0 ? own.join(', ') : 'anything',
      before: 'gets',
      strong: rule.answer.trim() || '...',
    };
  };

  const more = count - 1;
  return (
    <section
      ref={boxRef}
      className={styles.rules}
      aria-label={isSum ? 'The rule' : 'The rules'}
      onKeyDown={places.onKeyDown}
      onPointerDown={places.onPointerDown}
      onBlur={places.onBlur}
    >
      <h2 className={styles.heading}>{isSum ? 'The rule' : 'The rules'}</h2>
      {count > 0 && (
        <p className={styles.small}>
          {isSum
            ? columns.length > 1
              ? 'A row counts when all of it fits.'
              : 'A row counts when it fits.'
            : 'The first rule that fits wins.'}
          {isSum &&
            more > 0 &&
            ` The other ${more === 1 ? 'rule doesn’t' : `${more} rules don’t`} count here. ${more === 1 ? 'It is' : 'They are'} back when you choose a label or a number.`.replaceAll(
              '’',
              "'",
            )}
        </p>
      )}
      {isSum && count === 0 ? (
        <div className={styles.press}>
          <Button
            variant="quiet"
            onClick={() => rows.add('rules', newRule(item))}
          >
            Add a rule
          </Button>
        </div>
      ) : (
        <ChecksTable
          key={`${id} ${isSum}`}
          name={isSum ? 'The rule' : 'The rules'}
          item="rule"
          checks={isSum ? item.rules.slice(0, 1) : places.placed}
          columns={isSum ? looks : all}
          isSingle={isSum}
          newId={rows.newId}
          focusPart={rows.newPart ?? 'a1'}
          full={isFull(sheet, item, 'rules') && FULL}
          question={question}
          short={brief}
          last={isSum ? undefined : Otherwise(item, change)}
          onAdd={() => rows.add('rules', newRule(item))}
          onChange={handleChange}
          onDelete={isSum ? undefined : (row) => rows.remove('rules', row)}
        />
      )}
    </section>
  );
}
