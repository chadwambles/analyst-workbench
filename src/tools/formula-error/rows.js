// The table of R9 in specs/formula-error.md: when a cause can be it for one formula, what to
// check, and what to do then.
import { known, likelyMeant } from '../../lib/formula/functions.js';
import { sayProblem } from '../../lib/formula/read.js';
import { bare, typedValue } from '../../lib/formula/tree.js';
import { cellOf, factsOf, holds, isWhole } from './facts.js';
import {
  DATES,
  LISTS,
  LOOKUPS,
  MOST,
  and,
  FOR_EACH,
  isCells,
  isRange,
  inner,
  cut3,
  SAME_SIZE,
  differ,
  dontFit,
  sizesOf,
  sizeWords,
  typedShare,
  ONE_CELL,
  count,
  typedPlaces,
  nearIn,
  withFixed,
  MISSED_COLON,
  sheetsWithoutQuotes,
  placesIn,
  whyNotThere,
} from './parts.js';

const IN_A_COLUMN = ' The date and number fixer can help with a column.';

// Where a formula that can't be read stops.
export function whereItStops(problem) {
  if (problem.kind === 'empty') return 'There is nothing after the "=".';
  return sayProblem(problem).replace(', so nothing is explained yet.', '.');
}

const always = (check, fix, ask) => () => ({ about: [], check, fix, ask });
// SUM and such give one answer, so there is always room for it.
const manyAnswers =
  (...words) =>
  (facts) =>
    !facts.givesOne && always(...words)();

// Behind a question where "no" points at the cause. Without it, yes looks like "This is it".
const NOT = ' If not, this is it.';
const SIGN_IN_FRONT = 'There is a sign in front of =';
// Every row of R9, in its order. find: what the cause is about in this formula, or
// null when it can't be the cause. It gets the facts, and say(), which writes a part.
export const ROWS = [
  {
    id: 'not-in-list',
    error: 'na',
    name: "The value isn't in the list",
    // LOOKUP always looks for a near match, so its value doesn't have to be there.
    find: ({ lookups, value, list, hasConditions, say }) =>
      hasConditions
        ? {
            about: [list.node],
            ask: 'Is there one row where every condition is true?',
            check: `Find the row that you expect. Is every condition in ${say(list.node)} true in that row?${NOT}`,
            fix: 'Correct the value that differs in that row. It can be a space too many, or a number that is text.',
          }
        : lookups.some(({ name }) => name !== 'LOOKUP') && {
            about: [value.node, list.node],
            check: `Is ${value.words} really in ${list.place}?${NOT} ${value.isDate ? 'A date with a time in the list is another value.' : 'Search there with Ctrl+F. Turn on "Match entire cell contents", or 12 is found in 1234 too. Not found, but you do see it there? Then look at "There is a space too many" first.'}`,
            fix: 'Add it to the list, or correct the value.',
          },
  },
  {
    id: 'near-left-out',
    as: 'near',
    error: 'na',
    name: 'It looks for a near match',
    // LOOKUP can't look for anything else.
    find: (facts) =>
      nearCause(facts, [...nearIn(facts).leftOut, ...facts.calls('LOOKUP')]),
  },
  {
    id: 'number-or-text',
    error: 'na',
    name: 'One is a number and the other is text',
    find: ({ lookups, value, hasConditions }) =>
      lookups.length > 0 &&
      !hasConditions && {
        about: [value.node],
        ask: `Does ${value.formula('ISNUMBER')} say the same as for that value in the list?`,
        check: `Put ${value.formula('ISNUMBER')} next to the value, and the same for that value in the list. Are both the same?${NOT}`,
        fix: `Make them the same kind.${IN_A_COLUMN}`,
      },
  },
  {
    id: 'space',
    error: 'na',
    name: 'There is a space too many',
    find: ({ lookups, value, hasConditions }) =>
      lookups.length > 0 &&
      !hasConditions &&
      !value.isDate && {
        about: [value.node],
        check: `Does ${value.formula('LEN')} give the number of letters that you see? Do the same for that value in the list. For a date it gives 5. Is one of them too high? Then this is it.`,
        fix: 'Take the spaces out with TRIM, on the side where LEN is too high. In the list, that is a new column with TRIM, whose values you paste over the old ones. A hidden space from a website needs SUBSTITUTE with CHAR(160) too.',
      },
  },
  {
    id: 'list-moved',
    error: 'na',
    name: 'The list moved when the formula was copied',
    find({ lookups, say }) {
      const moves = lookups.flatMap(({ name, parts }) =>
        parts
          .slice(1, ['XLOOKUP', 'LOOKUP'].includes(name) ? 3 : 2)
          .map(bare)
          .filter(
            (node) =>
              node.type === 'ref' &&
              isRange(node) &&
              node.kind !== 'columns' &&
              !(node.start.rowFixed && node.end.rowFixed),
          ),
      );
      return (
        moves.length > 0 && {
          about: moves,
          ask: `Does ${say(moves[0])} still start at the first row of the list, in the last row with this formula?`,
          check: `Look at ${and(cut3(moves).map(say))} in the last row where the formula is. Does it still start at the first row of the list?${NOT}`,
          fix: `In the first row with this formula, put $ in ${moves.length > 1 ? 'each range' : 'the range'}: ${and(cut3(moves).map((node) => `\`${withFixed(say(node))}\``))}. Then copy it down again.`,
        }
      );
    },
  },
  {
    id: 'first-column',
    error: 'na',
    name: "The value isn't in the first column or row of the range",
    find({ calls, say }) {
      const all = calls('VLOOKUP', 'HLOOKUP');
      if (all.length === 0) return null;
      const [{ name, parts }] = all;
      const side = name === 'HLOOKUP' ? 'row' : 'column';
      return {
        about: all.map(({ parts: [, range] }) => range),
        check: `Is the ${side} you search the first one of ${parts[1] ? say(parts[1]) : 'the range'}?${NOT}`,
        fix: `Start the range at that ${side}, or use XLOOKUP or INDEX with MATCH.`,
      };
    },
  },
  {
    id: 'near',
    error: 'na',
    name: 'It looks for a near match',
    find: (facts) =>
      nearIn(facts).leftOut.length + facts.calls('LOOKUP').length === 0 &&
      nearCause(facts, nearIn(facts).asked),
  },
  {
    id: 'no-rule',
    error: 'na',
    name: 'No rule fits',
    find({ calls }) {
      const all = calls('IFS', 'SWITCH').filter(({ name, parts }) =>
        name === 'IFS'
          ? !parts.some(
              (part, place) => place % 2 === 0 && typedValue(part) === true,
            )
          : parts.length % 2 === 1 || parts.length === 0,
      );
      if (all.length === 0) return null;
      const hasIfs = all.some(({ name }) => name === 'IFS');
      const hasSwitch = all.some(({ name }) => name === 'SWITCH');
      return {
        about: all,
        check: `Which answer should this row get? Is there a rule for it?${NOT}`,
        fix: [
          hasIfs && 'Add a last rule to IFS: TRUE and its answer.',
          hasSwitch && 'Add one more value at the end of SWITCH.',
        ]
          .filter(Boolean)
          .join(' '),
      };
    },
  },
  {
    id: 'sign',
    error: 'na',
    name: 'The value has a sign with a meaning',
    find(facts, program) {
      const { calls, say, value: looked } = facts;
      // The signs only have a meaning in an exact match. In Google Sheets, HLOOKUP doesn't
      // know them.
      const names = ['VLOOKUP', 'MATCH'];
      if (program === 'excel') names.push('HLOOKUP');
      const { leftOut, asked } = nearIn(facts);
      const all = calls(...names).filter((call) => {
        if ([...leftOut, ...asked].includes(call) || looked.isDate)
          return false;
        const [value] = call.parts;
        const typed = value && typedValue(value);
        return typed === undefined || /[~?*]/.test(String(typed));
      });
      if (all.length === 0) return null;
      const [value] = all[0].parts;
      return {
        about: all.map(({ parts: [one] }) => one),
        check: `Does ${value ? say(value) : 'the value'} have ~, ? or * in it?`,
        fix: 'Put ~ in front of that sign.',
      };
    },
  },
  {
    id: 'sizes',
    error: 'na',
    name: "The ranges don't have the same size",
    find({ calculations, calls, say }, program) {
      // Tried in Google Sheets on 31 December 2026. In Excel it is #VALUE!.
      const filters = program === 'sheets' ? calls('FILTER') : [];
      const lookups = program === 'sheets' ? calls('XLOOKUP') : [];
      const pairs = [
        ...calculations
          .map(({ left, right }) => [bare(left), bare(right)])
          .filter((pair) => pair.every(isRange) && dontFit(pair))
          .map((pair) => ['', pair]),
        ...filters
          .flatMap(({ parts: [range, ...conditions] }) =>
            conditions.map((one) => [range, one].map(rangeIn).filter(Boolean)),
          )
          .filter((pair) => differ('FILTER', pair))
          .map((pair) => ['FILTER', pair]),
        ...lookups
          .filter(({ isLoose }) => !isLoose)
          .map(({ parts }) => parts.slice(1, 3).map(rangeIn).filter(Boolean))
          .filter((pair) => differ('XLOOKUP', pair))
          .map((pair) => ['XLOOKUP', pair]),
      ];
      if (pairs.length === 0) return null;
      const [[name, first]] = pairs;
      const words = sizeWords(name, first);
      return {
        about: pairs.flatMap(([, pair]) => pair),
        ask: `Do ${and(first.map(say))} have ${words.same}?`,
        check: `${words.count}${sizesOf(first, say, words.isColumns)}`,
        fix: words.fix,
      };
    },
  },
  {
    id: 'filter-empty',
    error: 'na',
    name: 'FILTER found nothing',
    program: 'sheets',
    find: ({ calls }) =>
      calls('FILTER').length > 0 && {
        about: calls('FILTER'),
        check: `Is there a row that fits all conditions?${NOT}`,
        fix: 'Change the condition.',
      },
  },
  {
    id: 'query-empty',
    error: 'na',
    name: 'QUERY found nothing',
    program: 'sheets',
    find: ({ calls }) =>
      calls('QUERY').length > 0 && {
        about: calls('QUERY'),
        check: `Is there a row that fits the "where" of the question?${NOT}`,
        fix: 'Change the question.',
      },
  },
  {
    id: 'not-used',
    error: 'na',
    name: "The LAMBDA isn't used",
    program: 'sheets',
    find({ calls, isUsed }) {
      const all = calls('LAMBDA').filter((node) => !isUsed(node));
      return (
        all.length > 0 && {
          about: all,
          check: `Does the LAMBDA have its values behind it, as in \`=LAMBDA(x,x+1)(5)\`?${NOT}`,
          fix: 'Put the values behind it.',
        }
      );
    },
  },
  {
    id: 'no-repeat',
    error: 'na',
    name: 'No number is there twice',
    find({ calls, say }, program) {
      const all = calls('MODE', 'MODE.SNGL', 'MODE.MULT');
      if (all.length === 0) return null;
      const [range] = all[0].parts;
      // Entered over several cells, with Ctrl+Shift+Enter.
      const isSpread = all[0].name === 'MODE.MULT' && program === 'excel';
      return {
        about: all,
        check: `Is there a number that is in ${range ? say(range) : 'the range'} more than once?${NOT} ${all[0].name === 'MODE.MULT' ? 'MODE.MULT gives those that are' : 'MODE gives the one that is'} there most often. Numbers that are text don't count.${isSpread ? ' Was it entered over several cells with Ctrl+Shift+Enter, and do only some of them show it? Then there are more cells than answers.' : ''}`,
        fix: `Correct the range, or use another function, such as MEDIAN.${isSpread ? ' Or empty the cells that are too many.' : ''}`,
      };
    },
  },
  {
    id: 'deleted',
    error: 'ref',
    name: 'A cell, row, column or sheet was deleted',
    find: ({ formula }) =>
      hasRef(formula) && {
        about: refErrors(formula),
        check: 'Which cell was there? An older copy of the file shows it.',
        fix: 'Type the right cell in place of #REF!.',
      },
  },
  {
    id: 'too-large',
    error: 'ref',
    name: 'The number of the column or row is larger than the range',
    find(facts) {
      const all = typedPlaces(facts);
      if (all.length === 0) return null;
      const told = cut3(all).map(({ node, asked, size, side }) => {
        const one = side.slice(0, -1);
        const what = all.length > 1 ? facts.say(node) : 'The range';
        return size === undefined
          ? `Count the ${side} of ${facts.say(node)}. The formula asks for ${one} ${asked}.`
          : `${what} has ${count(size, one)}, and the formula asks for ${one} ${asked}.`;
      });
      return {
        about: all.map(({ node }) => node),
        check: told.join(' '),
        fix: 'Make the range larger, or the number smaller.',
      };
    },
  },
  {
    id: 'offset',
    error: 'ref',
    name: 'OFFSET goes past the edge of the sheet',
    find({ calls, say }) {
      const all = calls('OFFSET');
      if (all.length === 0) return null;
      const [from, rows, columns] = all[0].parts;
      const isThere = (part) => part && bare(part).type !== 'empty';
      const steps = [
        isThere(rows) && `${say(rows)} rows down`,
        isThere(columns) && `${say(columns)} columns to the right`,
      ].filter(Boolean);
      return {
        about: all,
        ask: 'Does OFFSET go above row 1 or to the left of column A?',
        check: `Count from ${from ? say(from) : 'the first cell'}${steps.length > 0 ? `: ${steps.join(' and ')}. Below zero is up, or to the left` : ''}. Is there still a cell?${NOT}`,
        fix: 'Make the number smaller, or start at a cell further away from the edge.',
      };
    },
  },
  {
    id: 'past-edge',
    error: 'ref',
    name: 'It was copied past the edge of the sheet',
    find: ({ formula }) =>
      hasRef(formula) && {
        about: refErrors(formula),
        check: 'Was the formula copied up or to the left?',
        fix: 'Copy it from a cell further away, or put $ in it.',
      },
  },
  {
    id: 'indirect',
    error: 'ref',
    name: "INDIRECT makes an address that isn't there",
    find({ calls, say }, program) {
      const all = calls('INDIRECT');
      if (all.length === 0) return null;
      const [text] = all[0].parts;
      const isExcel = program === 'excel';
      return {
        about: all,
        ask: 'Is the text inside INDIRECT a real cell or sheet?',
        check: `Calculate the text inside INDIRECT on its own${text ? `: ${say(text)}` : ''}. Is it a real cell or sheet?${NOT}${isExcel ? ' If it is in another file, that file has to be open.' : ''}`,
        fix: isExcel
          ? 'Correct the text, or open the file.'
          : 'Correct the text.',
      };
    },
  },
  {
    id: 'own-cell',
    error: 'ref',
    name: 'The formula uses its own cell',
    program: 'sheets',
    // Without a cell or a name in it, it can't.
    find: ({ refs, names, tables, calls }) =>
      refs.length + names.length + tables.length + calls('INDIRECT').length >
        0 && {
        about: [],
        ask: 'Does the message at the cell say "Circular dependency detected"?',
        check:
          'Point at the cell. Does the message say "Circular dependency detected"?',
        fix: 'Take the cell out of the range.',
      },
  },
  {
    id: 'not-allowed',
    error: 'ref',
    name: "The other file isn't allowed yet",
    program: 'sheets',
    find: ({ calls }) =>
      calls('IMPORTRANGE').length > 0 && {
        about: calls('IMPORTRANGE'),
        check:
          'Point at the cell. Is there a button "Allow access"? Or does it say that you have no permission for that file?',
        fix: 'Press the button, or ask the owner of the file to share it with you.',
      },
  },
  {
    id: 'no-room',
    error: 'ref',
    name: 'There is no room for the answers',
    program: 'sheets',
    find: ({ givesOne }) =>
      !givesOne && {
        about: [],
        ask: 'Does the message at the cell say that the result was not expanded?',
        check:
          'Point at the cell. Does the message say that the result was not expanded?',
        fix: 'Empty the cells next to it.',
      },
  },
  {
    id: 'text-as-number',
    error: 'value',
    name: 'A text is used as a number',
    find({ inCalculations, plusZero }) {
      if (inCalculations.length === 0) return null;
      return {
        about: inCalculations,
        ask: `Does ${plusZero(inCalculations[0])} show #VALUE! too?`,
        check: `Put ${plusZero(inCalculations[0])} next to ${inCalculations.length > 1 ? 'it, and do the same for each cell. Which one' : 'it. Does it'} show${inCalculations.length > 1 ? 's' : ''} #VALUE! too? A text such as "5" doesn't, because it is read as a number.`,
        fix: 'Make it a number. SUM would skip it, so the total would be too low without an error.',
      };
    },
  },
  {
    id: 'one-cell',
    error: 'value',
    name: 'The function takes one cell, and gets a range',
    program: 'excel',
    // Tried in Excel on 30 December 2026. YEAR and WEEKDAY do take a range.
    find({ calls, say, called }) {
      const all = calls(...ONE_CELL).flatMap((call) =>
        call.parts
          .slice(0, 2)
          .filter((part) => part.type === 'ref' && isRange(part))
          .map((range) => ({ call, range })),
      );
      if (all.length === 0) return null;
      const [{ call, range }] = all;
      return {
        about: all.map((one) => one.range),
        check: `${called(call)} takes one cell in that place. Is ${say(range)} meant to be one cell?${NOT}`,
        fix: `Write one cell and copy the formula down. In Excel 2021 or newer, +${say(range)} works too.`,
      };
    },
  },
  {
    id: 'real-date',
    error: 'value',
    name: 'It is a real date already',
    // Google Sheets takes a real date here. Tried on 31 December 2026.
    program: 'excel',
    find({ calls, oneCell }) {
      const all = calls('DATEVALUE').filter(
        ({ parts }) => parts[0] && isCells(inner(parts[0])),
      );
      return (
        all.length > 0 && {
          about: all,
          check: `Does ${oneCell(all[0].parts[0], 'ISNUMBER')} give TRUE? DATEVALUE only takes a text.`,
          fix: 'Leave DATEVALUE out, and use the cell itself.',
        }
      );
    },
  },
  {
    id: 'date-text',
    error: 'value',
    name: 'A date is text',
    find({ calls, inCalculations, plusZero }, program) {
      const isTextOnly = program === 'excel' && calls('DATEVALUE').length > 0;
      const dates = calls(...DATES).flatMap(({ name, parts }) =>
        parts
          .slice(0, name === 'EDATE' || name === 'EOMONTH' ? 1 : 2)
          .map(inner)
          .filter(isCells),
      );
      const all = [...dates, ...inCalculations];
      return (
        all.length > 0 && {
          about: all,
          ask: `Does ${plusZero(all[0])} show #VALUE! too?`,
          check: `Put ${plusZero(all[0])} next to it. Does it show #VALUE!? Then the date is written in a way that this sheet can't read.`,
          fix: `Make it a real date${isTextOnly ? ', and leave DATEVALUE out' : ''}.${IN_A_COLUMN}`,
        }
      );
    },
  },
  {
    id: 'not-in-text',
    error: 'value',
    name: "The text to find isn't there",
    find({ calls, say }) {
      const all = calls('FIND', 'SEARCH');
      if (all.length === 0) return null;
      const [{ parts }] = all;
      // A bracket has no capital letter.
      const hasFind = all.some(({ name, parts: [text] }) => {
        const typed = text && typedValue(text);
        return (
          name === 'FIND' && (typeof typed !== 'string' || /\p{L}/u.test(typed))
        );
      });
      const texts = [
        ...new Set(all.flatMap(({ parts: [text] }) => (text ? say(text) : []))),
      ].slice(0, MOST);
      const what = !parts[1]
        ? 'Is the text in the cell'
        : texts.length > 1
          ? `Are ${and(texts)} in ${say(parts[1])}, and in the right order`
          : `Is ${texts[0]} in ${say(parts[1])}`;
      return {
        about: all,
        check: `${what}${hasFind ? ', with the same capital letters' : ''}?${NOT}`,
        fix: hasFind
          ? 'Use SEARCH, which takes any letter case, or check first with ISNUMBER.'
          : 'Check first with ISNUMBER.',
      };
    },
  },
  {
    id: 'sizes',
    error: 'value',
    name: "The ranges don't have the same size",
    find({ calls, say }, program) {
      const names = Object.keys(SAME_SIZE).filter(
        (name) => program === 'excel' || !['FILTER', 'XLOOKUP'].includes(name),
      );
      const all = calls(...names)
        .filter(({ isLoose }) => !isLoose)
        .map(({ name, parts }) => [
          name,
          SAME_SIZE[name](parts.length)
            .map((place) => parts[place])
            .filter(Boolean)
            .map((part) => rangeIn(part))
            .filter(Boolean),
        ])
        .filter(([name, nodes]) => differ(name, nodes));
      if (all.length === 0) return null;
      const words = sizeWords(...all[0]);
      return {
        about: all.flatMap(([, nodes]) => nodes),
        ask: `Do the ranges have ${words.same}?`,
        check: `${words.count}${sizesOf(all[0][1], say, words.isColumns)}`,
        fix: words.fix,
      };
    },
  },
  {
    id: 'looks-empty',
    error: 'value',
    name: 'A cell only looks empty',
    find: ({ inCalculations, oneCell }) =>
      inCalculations.length > 0 && {
        about: inCalculations,
        check: `Does ${oneCell(inCalculations[0], 'LEN')} give more than 0? Then there is a space in it. Or is there a formula in it that gives ""? That is a text too.`,
        fix: 'Empty the cell with Delete, or let the formula give 0.',
      },
  },
  {
    id: 'below-one',
    error: 'value',
    name: 'The number of the column is below 1, or the value is too long',
    find({ calls, oneCell }) {
      const all = calls('VLOOKUP', 'HLOOKUP', 'MATCH');
      if (all.length === 0) return null;
      const [{ parts }] = all;
      const withNumber = all.find(({ name }) => name !== 'MATCH');
      const side = withNumber?.name === 'HLOOKUP' ? 'row' : 'column';
      return {
        about: all.map(({ parts: [value] }) => value),
        check: `${withNumber ? `Is the ${side} number 0 or negative? ` : ''}Does ${oneCell(parts[0], 'LEN')} give more than 255?`,
        fix: withNumber
          ? 'Correct the number, or look for a shorter part.'
          : 'Look for a shorter part.',
      };
    },
  },
  {
    id: 'long-condition',
    error: 'value',
    name: 'The text to look for is too long',
    program: 'excel',
    find({ calls, oneCell }) {
      const all = calls('COUNTIF', 'COUNTIFS', 'SUMIF', 'SUMIFS')
        .map(({ name, parts }) => parts[name === 'SUMIFS' ? 2 : 1])
        .filter((part) => part && isCells(inner(part)));
      return (
        all.length > 0 && {
          about: all,
          check: `Does ${oneCell(all[0], 'LEN')} give more than 255?`,
          fix: 'Look for a shorter part, with * behind it.',
        }
      );
    },
  },
  {
    id: 'closed-file',
    error: 'value',
    name: 'The other file is closed',
    program: 'excel',
    find({ calls, nodes }) {
      const all = calls('SUMIF', 'SUMIFS', 'COUNTIF', 'COUNTIFS').filter(
        ({ from, to }) =>
          nodes.some((node) => node.file && from <= node.from && node.to <= to),
      );
      return (
        all.length > 0 && {
          about: all,
          check: 'Does it work when that file is open?',
          fix: 'Open it, or use SUMPRODUCT.',
        }
      );
    },
  },
  {
    id: 'array',
    error: 'value',
    name: 'It needs to be entered as an array',
    program: 'excel',
    find({ calculations, isIn: isInside }) {
      const all = calculations.filter(
        (node) =>
          [node.left, node.right].some((part) => isRange(inner(part))) &&
          !isInside(node, ['SUMPRODUCT']),
      );
      return (
        all.length > 0 && {
          about: all,
          check:
            'Do you have Excel 2019 or older? Does it work when you press Ctrl+Shift+Enter?',
          fix: 'Enter it that way.',
        }
      );
    },
  },
  {
    id: 'curly',
    error: 'name',
    name: 'The quotes are curly',
    find({ formula }) {
      const all = placesIn(formula, /[\u201c\u201d\u201e]/g);
      return (
        all.length > 0 && {
          about: all,
          ask: 'Is the formula copied from a document or a website, with curly quotes?',
          check: `There is a curly quote at character ${(all[0].from + 1).toLocaleString('en-US')}. Was it copied from a document or a website?`,
          fix: 'Type the quotes again.',
        }
      );
    },
  },
  {
    id: 'colon',
    error: 'name',
    name: 'The colon is missing in a range',
    find({ names }) {
      const all = names.filter(({ name }) => MISSED_COLON.test(name));
      if (all.length === 0) return null;
      const [, one, two] = MISSED_COLON.exec(all[0].name);
      return {
        about: all,
        check: `Should it be ${one}:${two}?`,
        fix: 'Add the colon.',
      };
    },
  },
  {
    id: 'misspelled',
    error: 'name',
    name: "A function is misspelled, or isn't in this program",
    find({ unknown, called, formula }) {
      if (unknown.length === 0) return null;
      const names = [...new Set(unknown.map(called))].slice(0, MOST);
      const meant = likelyMeant(unknown[0].name);
      return {
        about: unknown.map(nameOnly(formula)),
        check: `${names.length > 1 ? `Are ${and(names)} the right names?` : `Is ${names[0]} the right name?`}${NOT}${meant.length > 0 ? ` Did you mean ${meant.join(' or ')}?` : ''}`,
        fix: 'Correct the name.',
      };
    },
  },
  {
    id: 'newer',
    error: 'name',
    name: 'The function is only in newer versions',
    find({ allCalls, formula }, program) {
      const all = allCalls.filter(({ name }) => whyNotThere(name, program));
      if (all.length === 0) return null;
      const names = [...new Set(all.map(({ name }) => name))].slice(0, MOST);
      const told = names.map(
        (name) => `${name} ${whyNotThere(name, program)}.`,
      );
      const isVersion =
        program === 'excel' &&
        names.some((name) => known(name)?.excel !== null);
      const isLookup = names.some((name) => /^X(?:LOOKUP|MATCH)$/.test(name));
      return {
        about: all.map(nameOnly(formula)),
        ask: `Is ${names[0]} in the version that you have?`,
        check: `${told.join(' ')}${isVersion ? ' Which version do you have? Look in File, then Account.' : ''}`,
        fix: `Use another function.${isLookup ? ' INDEX with MATCH does what XLOOKUP does.' : ''}`,
      };
    },
  },
  {
    id: 'no-quotes',
    error: 'name',
    name: 'A text has no quotes',
    find({ looseNames, calculations, say }) {
      // Nobody calculates with a text, so a name there is the name of a range.
      const counted = calculations.flatMap(({ left, right }) =>
        [left, right].map(inner),
      );
      const all = looseNames.filter(
        (one) =>
          !counted.includes(one.node ?? one) && !MISSED_COLON.test(one.name),
      );
      if (all.length === 0) return null;
      const words = [...new Set(all.map(say))].slice(0, MOST);
      return {
        about: all,
        check: `${words.length > 1 ? `Are ${and(words)} texts? Or names` : `Is ${words[0]} a text? Or a name`} that someone made for a range?`,
        fix: `Write ${and(words.map((word) => `"${word}"`))}.`,
      };
    },
  },
  {
    id: 'named-range',
    error: 'name',
    name: 'A named range was deleted or is misspelled',
    find({ names, say }, program) {
      if (names.length === 0) return null;
      const words = [...new Set(names.map(say))].slice(0, MOST);
      const isMany = words.length > 1;
      return {
        about: names,
        check: `${isMany ? 'Are' : 'Is'} ${and(words)} in the list of names? Look in ${program === 'excel' ? 'Formulas, then Name Manager' : 'Data, then Named ranges'}.${NOT}`,
        fix: isMany
          ? 'Correct the names, or make them again.'
          : 'Correct the name, or make it again.',
      };
    },
  },
  {
    id: 'sheet-quotes',
    error: 'name',
    name: 'The name of a sheet has no quotes',
    find({ formula }) {
      const all = sheetsWithoutQuotes(formula);
      if (all.length === 0) return null;
      const [{ name, behind }] = all;
      return {
        about: all,
        check: `Is ${name} the name of a sheet? With a space, or a number in front, it needs quotes.`,
        fix: `Write '${name}'!${behind}.`,
      };
    },
  },
  {
    id: 'add-in',
    error: 'name',
    name: 'An add-in is off',
    program: 'excel',
    find({ unknown, called, formula }) {
      return (
        unknown.length > 0 && {
          about: unknown.map(nameOnly(formula)),
          check: `Did ${called(unknown[0])} come with an add-in or a macro?`,
          fix: 'Turn it on in File, Options, Add-ins.',
        }
      );
    },
  },
  {
    id: 'divide',
    error: 'div0',
    name: 'The number you divide by is 0 or empty',
    find(facts) {
      const all = divisions(facts);
      if (all.length === 0) return null;
      const { say, wrote, between } = facts;
      const zeros = all.filter((one) => typedValue(one.by) === 0);
      if (zeros.length > 0)
        return {
          about: zeros.map((one) => one.by),
          ask: 'Should it really divide by 0?',
          check: `The formula divides by a typed 0, in ${say(zeros[0].whole)}. That always gives this error.`,
          fix: 'Put the right number or cell there.',
        };
      const [{ by, whole }] = all;
      const example = exampleOf(`${wrote(by)}=0`, whole, { wrote, between });
      const words = [...new Set(all.map((one) => say(one.by)))].slice(0, MOST);
      return {
        about: all.map((one) => one.by),
        ask: `Is ${words.join(' or ')} 0 or empty?`,
        check: `Look at ${and(words)}. Is ${words.length > 1 ? 'one of them' : 'it'} 0 or empty?`,
        fix: `${bare(by).type === 'call' ? 'Find out why it is 0.' : 'Fill it in.'} If it may be ${bare(by).type === 'call' ? '0' : 'empty'}, say what should show then${example ? `: \`${example}\`. That "" is a text` : ', with IF. A "" there is a text'}, so a calculation with + that uses this cell gives #VALUE!.`,
      };
    },
  },
  {
    id: 'average',
    error: 'div0',
    name: 'There is nothing to average',
    find({ calls, say }) {
      const all = calls('AVERAGE', 'AVERAGEIF', 'AVERAGEIFS');
      if (all.length === 0) return null;
      const [{ name, parts }] = all;
      const range = name === 'AVERAGEIF' ? (parts[2] ?? parts[0]) : parts[0];
      const hasCondition = all.some((call) => call.name !== 'AVERAGE');
      return {
        about: all,
        check: `Does ${range ? say(range) : 'the range'} have a number?${hasCondition ? ' Does a row fit the condition?' : ''}${NOT} Numbers that are text don't count.`,
        fix: `Correct the range${hasCondition ? ', the condition' : ''} or the numbers.`,
      };
    },
  },
  {
    id: 'dates-turned',
    error: 'num',
    name: 'The first date is after the last one',
    find({ calls, say }) {
      const all = calls('DATEDIF');
      if (all.length === 0) return null;
      const [one, two] = all[0].parts;
      return {
        about: all,
        check: two
          ? `Which date is later, ${say(one)} or ${say(two)}?`
          : 'Which date is later?',
        fix: 'Put the earlier date first.',
      };
    },
  },
  {
    id: 'root',
    error: 'num',
    name: "The root or the power isn't possible",
    find({ calls, signs, say }, program) {
      // POWER(-8,1/3) is -2 in both. Excel takes every odd root, tried up to 1/101. In
      // Google Sheets only 1/3 was tried.
      const isOddRoot = (node) => {
        const { type, sign, left, right } = inner(node);
        const root = type === 'sign' ? typedValue(right) : undefined;
        return (
          type === 'sign' &&
          sign === '/' &&
          typedValue(left) === 1 &&
          (program === 'sheets' ? root === 3 : root > 0 && root % 2 === 1)
        );
      };
      const isWholePower = (node) => {
        if (!node) return false;
        const power = typedValue(node);
        return (Number.isInteger(power) && power !== 0) || isOddRoot(node);
      };
      const all = [
        ...calls('SQRT', 'LN', 'LOG', 'LOG10').map(({ parts }) => parts[0]),
        ...calls('POWER')
          .filter(({ parts }) => !isWholePower(parts[1]))
          .map(({ parts }) => parts[0]),
        ...signs('^')
          .filter(({ right }) => !isWholePower(right))
          .map(({ left }) => left),
      ].filter(Boolean);
      const isThere =
        all.length > 0 ||
        calls('SQRT', 'LN', 'LOG', 'LOG10', 'POWER').some(
          ({ isLoose }) => isLoose,
        );
      if (!isThere) return null;
      const zeros = [
        ...calls('POWER').map(({ parts }) => parts),
        ...signs('^').map(({ left, right }) => [left, right]),
      ].flatMap(([of, power]) =>
        of && power && typedValue(power) === 0 ? [of] : [],
      );
      if (all.length > 0 && all.every((one) => zeros.includes(one)))
        return {
          about: zeros,
          check: `Is ${say(zeros[0])} 0 or empty? 0 to the power 0 isn't possible.`,
          fix: 'Leave the power out, or fill in the number.',
        };
      const words = [...new Set(all.map(say))].slice(0, MOST);
      const hasLog = calls('LN', 'LOG', 'LOG10').length > 0;
      return {
        about: all,
        check: `Is ${words.length > 0 ? words.join(' or ') : 'the number'} below zero?${hasLog ? " For LN and LOG, 0 isn't possible either." : ''}`,
        fix: 'Check why it is negative.',
      };
    },
  },
  {
    id: 'more-than-there-is',
    error: 'num',
    name: 'It asks for more than there is',
    find({ calls, say }) {
      const all = calls('LARGE', 'SMALL');
      if (all.length === 0) return null;
      const [range, place] = all[0].parts;
      const asked = place && typedValue(place);
      return {
        about: all,
        check: `How many numbers are in ${range ? say(range) : 'the range'}?${typeof asked === 'number' ? ` The formula asks for number ${asked}.` : ''}`,
        fix: 'Ask for a place that exists.',
      };
    },
  },
  {
    id: 'percentile',
    error: 'num',
    name: "The part of a percentile isn't between 0 and 1",
    find({ calls, say }) {
      const isFine = (name, share) =>
        name === 'PERCENTILE.EXC'
          ? share > 0 && share < 1
          : share >= 0 && share <= 1;
      const all = calls(
        'PERCENTILE',
        'PERCENTILE.INC',
        'PERCENTILE.EXC',
      ).filter(
        ({ name, parts }) => !(parts[1] && isFine(name, typedShare(parts[1]))),
      );
      if (all.length === 0) return null;
      const [{ name, parts }] = all;
      const share = parts[1];
      const between =
        name === 'PERCENTILE.EXC'
          ? 'larger than 0 and smaller than 1'
          : 'between 0 and 1';
      return {
        about: all,
        check: `Is ${share ? say(share) : 'the second part'} ${between}?${NOT}`,
        fix: 'For 90 percent, write 0.9 or 90%.',
      };
    },
  },
  {
    id: 'too-few',
    error: 'num',
    name: 'There are too few numbers for that percentile',
    find({ calls, say }) {
      const all = calls('PERCENTILE.EXC').filter(({ parts }) => {
        const share = parts[1] && typedShare(parts[1]);
        return share === undefined || (share > 0 && share < 1);
      });
      if (all.length === 0) return null;
      const [range, part] = all[0].parts;
      const share = part && typedShare(part);
      // It works from 1/(n+1) up to n/(n+1). Tried in Excel.
      const least =
        typeof share === 'number' &&
        Math.ceil(Number((1 / Math.min(share, 1 - share) - 1).toFixed(6)));
      return {
        about: all,
        check: `How many numbers are in ${range ? say(range) : 'the range'}? ${least ? `For ${say(part)} it needs at least ${least.toLocaleString('en-US')}.` : 'The closer the part is to 0 or 1, the more it needs: 19 for 0.05 or 0.95.'}`,
        fix: 'Take more numbers, or use PERCENTILE.INC.',
      };
    },
  },
  {
    id: 'no-answer',
    error: 'num',
    name: "It can't find an answer",
    find: ({ calls }) =>
      calls('IRR', 'XIRR', 'RATE').length > 0 && {
        about: calls('IRR', 'XIRR', 'RATE'),
        check: `Is there at least one amount in and one out?${calls('XIRR').length > 0 ? ' Are there as many dates as amounts, and is none before the first one?' : ''}${NOT}`,
        fix: 'Correct the amounts, or give it a first guess.',
      },
  },
  {
    id: 'too-big',
    error: 'num',
    name: "The number is too large, or the date isn't possible",
    find: (_, program) => ({
      about: [],
      ask: 'Is an inner part very large, or a date before the year 0 or after 9999?',
      check:
        'Calculate the inner parts one at a time. Which one is very large, or has a year below 0 or over 9999?',
      fix: `Correct that part.${program === 'excel' ? ' A year such as 1850 gives no error in Excel: it becomes 3750.' : ''}`,
    }),
  },
  {
    id: 'crossing',
    error: 'null',
    name: 'There is a space in place of a comma or a colon',
    find: crossingCause,
  },
  {
    id: 'whole-column',
    error: 'spill',
    name: 'It uses a whole column',
    program: 'excel',
    find({ calls, calculations, isIn: isInside, say }) {
      const asked = [
        ...calls(...LOOKUPS).map(({ parts }) => parts[0]),
        ...calls('SUMIF', 'COUNTIF', 'AVERAGEIF').map(({ parts }) => parts[1]),
        ...calculations
          .filter((node) => !isInside(node))
          .flatMap(({ left, right }) => [left, right]),
      ];
      const all = asked
        .filter(Boolean)
        .map(inner)
        .filter((node) => node.type === 'ref' && isWhole(node));
      return (
        all.length > 0 && {
          about: all,
          check: `Did you mean only the cell of ${say(all[0])} ${bare(all[0]).kind === 'rows' ? 'in the same column' : 'on the same row'}?`,
          fix: `Write that one cell, or @${say(all[0])}.`,
        }
      );
    },
  },
  {
    id: 'in-the-way',
    error: 'spill',
    name: 'Something is in the way',
    program: 'excel',
    find: manyAnswers(
      'Select the cell. The dashed line shows where the answers go. Is a cell in it filled?',
      'Empty those cells.',
      'Is a cell inside the dashed line filled?',
    ),
  },
  {
    id: 'in-table',
    error: 'spill',
    name: 'The cell is in a table',
    program: 'excel',
    find: manyAnswers(
      'Is the formula inside an Excel table?',
      'Move it out of the table, or turn the table into a range.',
    ),
  },
  {
    id: 'merged',
    error: 'spill',
    name: 'There are merged cells',
    program: 'excel',
    find: manyAnswers(
      'Is there a merged cell inside the dashed line?',
      'Unmerge it.',
    ),
  },
  {
    id: 'no-space',
    error: 'spill',
    name: "It doesn't fit on the sheet, or its size keeps changing",
    program: 'excel',
    find: ({ calls }) =>
      calls(...LISTS).length > 0 && {
        about: calls(...LISTS),
        check: `Is the formula near the last row or column?${calls('SEQUENCE').length > 0 ? ' Does it have RANDARRAY or RANDBETWEEN inside SEQUENCE?' : ''}`,
        fix: 'Move it up or to the left, or fix the size.',
      },
  },
  {
    id: 'filter-empty',
    error: 'calc',
    name: 'FILTER found nothing',
    program: 'excel',
    find({ calls, isIn: isInside }) {
      const all = calls('FILTER').filter(({ parts }) => parts.length < 3);
      // SORT by column 3 can't do anything with one text.
      const isInner = all.some((node) => isInside(node));
      return (
        all.length > 0 && {
          about: all,
          check: `Is there a row that fits the condition?${NOT}`,
          fix: isInner
            ? 'Change the condition.'
            : 'Change the condition, or say what should show in the third part.',
        }
      );
    },
  },
  {
    id: 'list-in-list',
    error: 'calc',
    name: "A list inside a list, or a LAMBDA that isn't used",
    program: 'excel',
    find({ calls, isIn: isInside, isUsed }) {
      const lambdas = calls('LAMBDA').filter((node) => !isUsed(node));
      // =SORT(UNIQUE(A2:A9)) is fine. Tried in Excel on 30 December 2026.
      const nested = calls(...LISTS).filter((node) => isInside(node, FOR_EACH));
      const all = [...lambdas, ...nested];
      return (
        all.length > 0 && {
          about: all,
          check: `Does each part give one value?${lambdas.length > 0 ? ' Does the LAMBDA have its values behind it, as in `=LAMBDA(x,x+1)(5)`?' : ''}${NOT}`,
          fix: [
            lambdas.length > 0 && 'Put the values behind the LAMBDA.',
            nested.length > 0 && 'Work it out in two cells.',
          ]
            .filter(Boolean)
            .join(' '),
        }
      );
    },
  },
  {
    id: 'unclosed',
    error: 'error',
    name: "Something isn't closed, or a sign is missing",
    find: ({ problem, formula }) =>
      unclosed(problem, formula) ?? {
        about: [],
        check:
          'The tool can read the formula as it is here. Is the one in the cell exactly the same?',
        fix: 'Correct what differs.',
      },
  },
  {
    id: 'wrong-sign',
    error: 'error',
    name: 'The sign between the parts is the wrong one',
    find: always(
      'Does another formula in this file use ; or ,?',
      'Use the same one. It follows the country in File, then Settings.',
    ),
  },
  // Google doesn't say which of the two it shows for this.
  {
    id: 'crossing',
    error: 'error',
    name: 'There is a space in place of a comma or a colon',
    find: crossingCause,
  },
  {
    id: 'narrow',
    error: 'hashes',
    name: 'The column is too narrow',
    find: always(
      'Make the column wider: double-click the line on the right of its letter. Do the numbers show now?',
      'Nothing else is needed.',
      'Do the numbers show when the column is wider?',
    ),
  },
  {
    id: 'negative',
    error: 'hashes',
    name: 'A date or time is negative',
    find: always(
      'Set the cell to Number. Is it below zero?',
      'Put the earlier date first.',
      'Is the cell below zero when you set it to Number?',
    ),
  },
  {
    id: 'own-cell',
    error: 'circular',
    name: 'The formula uses its own cell',
    find: ownCell,
  },
  {
    id: 'each-other',
    error: 'circular',
    name: 'Two formulas use each other',
    find: (_, program) => ({
      about: [],
      ask: 'Does another cell of the formula use this one?',
      check:
        program === 'excel'
          ? 'Formulas, then Error Checking, then Circular References names a cell. Does its formula use this one?'
          : 'Point at the cell, and look at each cell of the formula. Does one of them use this one?',
      fix: 'Decide which of the two is worked out first.',
    }),
  },
  {
    id: 'sign-seen',
    as: 'sign-in-front',
    error: 'text',
    name: SIGN_IN_FRONT,
    find: ({ formula }) =>
      /^[\s'\u2019]+=/.test(formula) && {
        about: [],
        check: `There is ${/^\s/.test(formula) ? 'a space' : 'an apostrophe'} before the = here. Is it in the cell too?`,
        fix: 'Take it away.',
      },
  },
  {
    id: 'set-to-text',
    error: 'text',
    name: 'The cell is set to Text',
    find: (_, program) => ({
      about: [],
      check:
        program === 'excel'
          ? 'Does the box with the kind of cell say Text?'
          : 'Does Format, then Number say Plain text?',
      fix:
        program === 'excel'
          ? 'Set it to General. Then press F2 and Enter.'
          : 'Set it to Automatic, and type the formula again.',
    }),
  },
  {
    id: 'sign-in-front',
    error: 'text',
    name: SIGN_IN_FRONT,
    find: ({ formula }) =>
      !/^[\s'\u2019]+=/.test(formula) && {
        about: [],
        check:
          "Is there a space or an apostrophe before the =? The formula bar shows it, and the cell doesn't.",
        fix: 'Take it away.',
      },
  },
  {
    id: 'shows-formulas',
    error: 'text',
    name: 'The sheet shows formulas',
    find: (_, program) => ({
      about: [],
      check: 'Do all cells show their formulas?',
      fix:
        program === 'excel'
          ? 'Press Ctrl+` once, or choose Show Formulas in the menu Formulas.'
          : 'Press Ctrl+` once, or choose View, Show, Formulas.',
    }),
  },
];

const REF_ERROR = /#REF!/gi;
const refErrors = (formula) => placesIn(formula, REF_ERROR);
const hasRef = (formula) => refErrors(formula).length > 0;
// The name of a function, with _xlfn. in front when that is there.
const nameOnly = (formula) => (node) => ({
  from: node.from,
  to: node.from + /^[^\s(]*/.exec(formula.slice(node.from))[0].length,
});

const LONGEST_EXAMPLE = 120;
// =IF(B2=0,"",A2/B2), or null when that would be too long to read.
function exampleOf(condition, node, { wrote, between }) {
  const words = `=IF(${condition}${between}""${between}${wrote(node)})`;
  return words.length > LONGEST_EXAMPLE || /\n/.test(words) ? null : words;
}
export function examplesOf({ program, formula }) {
  const facts = factsOf(formula, { program });
  const divide = divisions(facts).find(({ by }) => typedValue(by) !== 0);
  const average = facts.calls('AVERAGE').find(({ parts }) => parts.length > 0);
  const range = average?.parts.map(facts.wrote).join(facts.between);
  return {
    divide:
      divide && exampleOf(`${facts.wrote(divide.by)}=0`, divide.whole, facts),
    average: average && exampleOf(`COUNT(${range})=0`, average, facts),
  };
}

// Whether an IF around it already asks for 0: IF(B2=0,"",A2/B2) or IF(B2>0,A2/B2).
function isGuarded({ by, whole }, { around, wrote }) {
  const plain = (node) => wrote(node).replace(/[\s$]/g, '').toUpperCase();
  const divisor = plain(bare(by));
  return around(whole).some(({ type, name, parts }) => {
    if (type !== 'call' || name !== 'IF' || parts.length < 2) return false;
    const asked = plain(bare(parts[0]));
    const isPart = (part) =>
      part && part.from <= whole.from && whole.to <= part.to;
    if ([`${divisor}=0`, `0=${divisor}`].includes(asked))
      return isPart(parts[2]);
    return (
      [divisor, `${divisor}<>0`, `${divisor}>0`].includes(asked) &&
      isPart(parts[1])
    );
  });
}

// What is divided by, unless it is a typed number other than 0, or an IF already asks for
// 0: [{ by, whole }].
const divisions = (facts) => {
  const { signs, calls } = facts;
  return [
    ...signs('/').map((whole) => ({ by: whole.right, whole })),
    ...calls('MOD', 'QUOTIENT').map((whole) => ({ by: whole.parts[1], whole })),
  ]
    .filter(
      ({ by }) => by && !(typeof typedValue(by) === 'number' && typedValue(by)),
    )
    .filter((one) => !isGuarded(one, facts))
    .toSorted((one, two) => one.by.from - two.by.from);
};

// The range in a part, such as B2:B11 in B2:B11="x".
function rangeIn(part) {
  const one = bare(part);
  if (one.type === 'sign' && !isCells(one))
    return [one.left, one.right].map(bare).find(isRange);
  return isCells(one) ? one : null;
}

function nearCause({ say }, all) {
  if (all.length === 0) return null;
  const hasLookup = all.some(({ name }) => name === 'LOOKUP');
  const hasOther = all.some(({ name }) => name !== 'LOOKUP');
  const [value] = all[0].parts;
  // The words are about the first one.
  const [{ name: own, parts }] = all;
  const down = own === 'MATCH' && typedValue(parts[2] ?? {}) < 0;
  return {
    about: all,
    check: `Is ${value ? say(value) : 'the value'} ${down ? 'larger' : 'smaller'} than all of the list, or is the list out of order? It has to go ${down ? 'down for MATCH with -1' : 'up'}.`,
    fix: [
      hasOther && 'Ask for an exact match.',
      hasLookup &&
        "LOOKUP can't ask for an exact match, so use INDEX with MATCH.",
    ]
      .filter(Boolean)
      .join(' '),
  };
}

function crossingCause({ signs, say }) {
  const all = signs(' ');
  if (all.length === 0) return null;
  const [{ left, right }] = all;
  return {
    about: all,
    ask: `Was the space between ${say(left)} and ${say(right)} meant to be a comma?`,
    check: `Look at the space between ${say(left)} and ${say(right)}. Was a comma meant?`,
    fix: 'Type the comma, or the colon.',
  };
}

export function unclosed(problem, formula) {
  if (!problem) return null;
  const { at } = problem;
  return {
    about: at < formula.length ? [{ from: at, to: at + 1 }] : [],
    check: whereItStops(problem),
    fix: 'Correct it there.',
  };
}

const asksWhere = ({ parent }) =>
  parent?.type === 'call' &&
  ['ROW', 'ROWS', 'COLUMN', 'COLUMNS'].includes(parent.name);

function ownCell(facts, _, cell) {
  const { refs, say, calls, tables, names } = facts;
  const [root] = facts.nodes;
  const fix = 'Take the cell out of the range.';
  if (!cell.trim())
    return {
      about: refs,
      check:
        'In which cell is the formula? Fill it in at "In cell", and the tool looks whether it is in one of the ranges.',
      fix,
    };
  const place = cellOf(cell);
  if (!place)
    return {
      about: refs,
      check: 'Write one cell at "In cell", such as D10.',
      fix,
    };
  const called = cell.trim().toUpperCase();
  // ROW(D10) only asks where D10 is.
  const within = refs.filter(
    (ref) => !ref.file && holds(ref, place) && !asksWhere(ref),
  );
  // Which cells these stand for can't be seen in the formula.
  const unseen = [
    ...tables,
    ...names,
    ...refs.filter(({ kind }) => kind === 'spill'),
    ...calls('INDIRECT', 'OFFSET'),
  ];
  if (within.length === 0 && unseen.length > 0) {
    const words = cut3([...new Set(unseen.map(say))]);
    return {
      about: cut3(unseen),
      check: `The tool can't see which cells ${and(words)} ${words.length > 1 ? 'stand' : 'stands'} for. Is ${called} one of them?`,
      fix,
    };
  }
  if (within.length === 0)
    return {
      about: [],
      check: `${called} isn't in a range of this formula. Look at the next cause.`,
      fix: '',
    };
  const here = within.filter(({ sheet }) => !sheet);
  const isSum = root?.type === 'call' && root.name === 'SUM';
  return {
    about: here.length > 0 ? here : within,
    check:
      here.length > 0
        ? `${called} is in \`${say(here[0])}\`, so the formula ${isSum ? 'adds up' : 'uses'} its own answer.`
        : `${called} is in ${say(within[0])}. Is the formula on that sheet? Then it uses its own answer.`,
    fix,
  };
}

function comesFrom({ refs, tables, say, passesOn }) {
  const cells = [...refs, ...tables]
    .filter(passesOn)
    .toSorted((one, two) => one.from - two.from);
  if (cells.length === 0) return null;
  const words = [...new Set(cells.map(say))];
  return {
    about: cells,
    ask:
      words.length > MOST
        ? undefined
        : `Does ${words.length === 1 ? words[0] : `${words.slice(0, -1).join(', ')} or ${words.at(-1)}`} show the same error?`,
    check: `Does one of these cells show the same error? Look at ${words.length > MOST ? `${words.slice(0, MOST).join(', ')} and the others` : and(words)}.`,
    fix: 'Solve that cell first. This one follows.',
  };
}
export const COMES_FROM = {
  id: 'other-cell',
  name: 'It comes from a cell it uses',
  find: comesFrom,
};
