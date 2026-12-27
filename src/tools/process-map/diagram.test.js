import { describe, expect, test } from 'vitest';
import { layOut, toShapes } from './diagram.js';
import { newStep } from './logic.js';
import { stepsOf } from './testSteps.js';

const measure = (text) => text.length * 7;
const draw = (...lines) => layOut(stepsOf(...lines), measure);
const goes = ({ arrows }) =>
  arrows.map(({ from, to, answer }) => `${from}>${to}${answer}`);

// The pieces of an arrow, from left to right or from top to bottom.
const piecesOf = ({ points }) =>
  points.slice(1).map(([x, y], index) => {
    const [a, b] = points[index];
    return {
      left: Math.min(a, x),
      right: Math.max(a, x),
      top: Math.min(b, y),
      bottom: Math.max(b, y),
    };
  });

// Everything that R5 says must never happen, in words.
function findFaults({ width, height, boxes, arrows }) {
  const faults = [];
  boxes.forEach((a, i) =>
    boxes.slice(i + 1).forEach((b) => {
      if (
        a.x < b.x + b.width &&
        b.x < a.x + a.width &&
        a.y < b.y + b.height &&
        b.y < a.y + a.height
      ) {
        faults.push('two boxes overlap');
      }
    }),
  );
  const pieces = arrows.flatMap((arrow) =>
    piecesOf(arrow).map((piece) => ({ ...piece, arrow })),
  );
  for (const piece of pieces) {
    const { left, right, top, bottom, arrow } = piece;
    if (left !== right && top !== bottom) faults.push('a line is not straight');
    if (left < 0 || right > width || top < 0 || bottom > height) {
      faults.push('a line is outside the diagram');
    }
    for (const box of boxes) {
      if (
        left < box.x + box.width &&
        right > box.x &&
        top < box.y + box.height &&
        bottom > box.y
      ) {
        faults.push(`${arrow.from}>${arrow.to} runs behind a box`);
      }
    }
  }
  const isOutside = (left, top, right, bottom) =>
    left < 0 || top < 0 || right > width || bottom > height;
  if (
    boxes.some((box) =>
      isOutside(box.x, box.y, box.x + box.width, box.y + box.height),
    )
  ) {
    faults.push('a box is outside the diagram');
  }
  // Lines with another goal may cross, and not run along each other.
  pieces.forEach((a, i) =>
    pieces.slice(i + 1).forEach((b) => {
      if (a.arrow.to === b.arrow.to) return;
      const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (across >= 0 && down >= 0 && (across > 0 || down > 0)) {
        const goals = [a, b].map(({ arrow }) => `${arrow.from}>${arrow.to}`);
        faults.push(`${goals.join(' and ')} share a line`);
      }
    }),
  );
  // An answer is not on a box or on a line of another arrow.
  for (const { label } of arrows) {
    if (!label) continue;
    const wide = measure(label.text);
    const left = label.align === 'end' ? label.x - wide : label.x;
    if (isOutside(left, label.y - 11, left + wide, label.y)) {
      faults.push('an answer is outside the diagram');
    }
    const isOver = (one) =>
      left < one.right &&
      left + wide > one.left &&
      label.y - 11 < one.bottom &&
      label.y > one.top;
    if (
      pieces.some(isOver) ||
      boxes.some((box) =>
        isOver({
          left: box.x,
          right: box.x + box.width,
          top: box.y,
          bottom: box.y + box.height,
        }),
      )
    ) {
      faults.push(`"${label.text}" is over something`);
    }
  }
  return faults;
}

test('the faults are found when they are there', () => {
  const box = { x: 0, y: 0, width: 10, height: 10 };
  const line = (to, ...points) => ({ from: 0, to, points });
  const faults = (boxes, arrows) =>
    findFaults({ width: 100, height: 100, boxes, arrows });
  expect(faults([box], [line(1, [20, 0], [20, 50])])).toEqual([]);
  expect(faults([box, { ...box, x: 5 }], [])).toHaveLength(1);
  expect(faults([{ ...box, y: 95 }], [])).toHaveLength(1);
  expect(faults([box], [line(1, [5, 0], [5, 50])])).toHaveLength(1);
  const shared = [line(1, [20, 0], [20, 50]), line(2, [20, 40], [20, 60])];
  expect(faults([], shared)).toHaveLength(1);
  const label = { text: 'No', x: 95, y: 50, align: 'start' };
  expect(faults([], [{ ...line(1, [20, 0], [20, 50]), label }])).toHaveLength(
    1,
  );
  expect(
    faults(
      [box],
      [{ ...line(1, [20, 0], [20, 50]), label: { ...label, x: 5, y: 12 } }],
    ),
  ).toHaveLength(1);
});

test('AC-42: each step is in its lane, under the one before', () => {
  const { lanes, boxes } = draw('A|Sales', 'B|Stock', 'C|Sales|end');
  expect(lanes.map(({ lines }) => lines)).toEqual([['Sales'], ['Stock']]);
  expect(boxes.map(({ kind }) => kind)).toEqual([
    'start',
    'step',
    'step',
    'step',
    'end',
  ]);
  for (const [index, box] of boxes.entries()) {
    const { x, width } = lanes[[0, 0, 1, 0, 0][index]];
    expect(box.x).toBeGreaterThan(x);
    expect(box.x + box.width).toBeLessThan(x + width);
    if (index > 0) {
      const above = boxes[index - 1];
      expect(box.y).toBeGreaterThan(above.y + above.height);
    }
  }
});

test('AC-43, AC-44: arrows go where the steps say', () => {
  const drawing = draw('A|x', 'B?|x|4|1', 'C|x|end', 'D|y|3');
  expect(goes(drawing)).toEqual([
    '-1>0',
    '0>1',
    '1>3Yes',
    '1>0No',
    '2>4',
    '3>2',
  ]);
  expect(drawing.boxes[2].kind).toBe('question');
  for (const { from, to, points } of drawing.arrows) {
    const box = drawing.boxes[to + 1];
    expect(points.at(-1)).toEqual([box.x + box.width / 2, box.y]);
    const start = drawing.boxes[from + 1];
    const [x, y] = points[0];
    expect(x).toBeGreaterThanOrEqual(start.x);
    expect(x).toBeLessThanOrEqual(start.x + start.width);
    expect(y).toBeGreaterThan(start.y);
    expect(y).toBeLessThanOrEqual(start.y + start.height);
  }
});

test('AC-43: a question has another shape than a step', () => {
  const kinds = (line) =>
    toShapes(draw(line)).filter(({ fill }) => fill === 'panel');
  const [, step] = kinds('A|x');
  const [, question] = kinds('A?|x');
  expect(step.type).toBe('box');
  expect(question.type).toBe('shape');
  expect(question.points).toHaveLength(6);
});

test('AC-45: there is one end, in the lane of the last step that goes there', () => {
  const { boxes, lanes } = draw('A?|x|next|end', 'B|y|end', 'C|z|1');
  const ends = boxes.filter(({ kind }) => kind === 'end');
  expect(ends).toHaveLength(1);
  expect(ends[0].lane).toBe(1);
  expect(lanes).toHaveLength(3);
  const without = draw('A|x', 'B|x|1');
  expect(without.boxes.some(({ kind }) => kind === 'end')).toBe(false);
  expect(findFaults(without)).toEqual([]);
});

test('AC-46, AC-50: what is missing has no arrow, and is named', () => {
  const { boxes, lanes, arrows } = draw('A|x', '||-', 'C|x|end|1');
  expect(boxes[2].lines).toEqual(['Step 2']);
  expect(lanes.at(-1)).toMatchObject({ lines: ['Nobody yet'], isNobody: true });
  expect(goes({ arrows })).toEqual(['-1>0', '0>1', '2>3']);
});

test('AC-49: a long word stays inside its box', () => {
  for (const name of ['x'.repeat(120), `${'x'.repeat(119)}?`]) {
    const { boxes } = layOut([newStep('a', { name, who: 'y' })], measure);
    const [, box] = boxes;
    expect(box.lines.join('').replace('1.', '')).toBe(name);
    for (const line of box.lines) {
      expect(measure(line)).toBeLessThanOrEqual(box.width - 24);
    }
    expect(box.height).toBeGreaterThanOrEqual(19 * box.lines.length + 24);
  }
});

test('AC-49: a lane name in bold wraps, and is above "Start"', () => {
  // Bold letters are wider.
  const wide = (text, isBold) => text.length * (isBold ? 10 : 7);
  const drawing = layOut(
    stepsOf(`A|${'team '.repeat(8)}`, 'B|Stock', `C?${'x'.repeat(60)}?|Stock`),
    wide,
  );
  const [long, short] = drawing.lanes;
  expect(long.lines.length).toBeGreaterThan(short.lines.length);
  for (const line of long.lines) {
    expect(wide(line, true)).toBeLessThanOrEqual(192);
  }
  const heads = toShapes(drawing).filter(({ text }) =>
    long.lines.includes(text),
  );
  for (const { y } of heads) {
    expect(y).toBeGreaterThan(14);
    expect(y).toBeLessThan(drawing.boxes[0].y - 5);
  }
  // The text of a question stays out of its pointed ends.
  for (const line of drawing.boxes[3].lines) {
    expect(wide(line)).toBeLessThanOrEqual(192 - 24 - 32);
  }
});

describe('What is drawn', () => {
  const look = () => {
    const drawing = draw(
      'Take the order|Sales',
      `${'Is it in stock '.repeat(4)}?|Stock|next|1`,
      'Send it|Van|end',
    );
    const shapes = toShapes(drawing);
    const texts = shapes.filter(({ type }) => type === 'text');
    return { ...drawing, shapes, texts };
  };

  test('lanes are side by side, in turn in two colors', () => {
    const { width, height, lanes, boxes, shapes, texts } = look();
    const drawn = shapes.filter(({ type, line }) => type === 'box' && !line);
    expect(drawn.map(({ fill }) => fill)).toEqual([
      'ground',
      'panel',
      'ground',
    ]);
    let left = 0;
    for (const [index, lane] of drawn.entries()) {
      expect(lane).toMatchObject({ type: 'box', x: left, y: 0, height });
      left += lane.width;
      expect(lanes[index].isNobody).toBe(false);
      expect(texts).toContainEqual({
        type: 'text',
        text: ['Sales', 'Stock', 'Van'][index],
        x: boxes[index + 1].x + 96,
        y: 26,
        isBold: true,
        align: 'middle',
      });
    }
    expect(left).toBe(width);
  });

  test('only the lane without anyone is "Nobody yet"', () => {
    const flags = (...lines) => draw(...lines).lanes.map((one) => one.isNobody);
    expect(flags('A', 'B|x', 'C|y')).toEqual([false, false, true]);
  });

  test('text is in the middle of its box', () => {
    const { boxes, texts } = look();
    expect(boxes.map(({ lines }) => lines[0])).toEqual([
      'Start',
      '1. Take the order',
      expect.stringContaining('2. Is it'),
      '3. Send it',
      'End',
    ]);
    expect(boxes[2].lines.length).toBeGreaterThan(2);
    for (const box of boxes) {
      const ys = box.lines.map((text) => {
        const found = texts.find(
          (one) =>
            one.text === text && one.y > box.y && one.y < box.y + box.height,
        );
        expect(found).toMatchObject({
          x: box.x + box.width / 2,
          align: 'middle',
          isBold: ['start', 'end'].includes(box.kind),
        });
        return found.y;
      });
      // A line is 14 above where it stands and 5 below.
      const [above, below] = [
        ys[0] - 14 - box.y,
        box.y + box.height - ys.at(-1) - 5,
      ];
      expect(above).toBeCloseTo(below);
      expect(above).toBeGreaterThan(0);
      ys.slice(1).forEach((y, index) => expect(y - ys[index]).toBe(19));
    }
  });

  test('"Start" and "End" are round, a step is not, and a question is pointed', () => {
    const { boxes, shapes } = look();
    const drawn = shapes.filter(({ fill, line }) => fill === 'panel' && line);
    expect(drawn.every(({ line }) => line === 'line')).toBe(true);
    expect(drawn.map(({ radius }) => radius)).toEqual([
      15,
      8,
      undefined,
      8,
      15,
    ]);
    expect(boxes.map((box) => box.width)).toEqual([72, 192, 192, 192, 72]);
    const { x, y, height: tall } = boxes[2];
    const [middle, right, bottom] = [y + tall / 2, x + 192, y + tall];
    expect(drawn[2].points).toEqual([
      [x, middle],
      [x + 16, y],
      [right - 16, y],
      [right, middle],
      [right - 16, bottom],
      [x + 16, bottom],
    ]);
  });

  test('an arrow has its head on the box it goes to', () => {
    const { arrows, shapes } = look();
    const lines = shapes.filter(({ type }) => type === 'line');
    const heads = shapes.filter(({ fill }) => fill === 'ink');
    expect(lines).toHaveLength(arrows.length);
    expect(heads).toHaveLength(arrows.length);
    arrows.forEach(({ points }, index) => {
      const [x, y] = points.at(-1);
      const { type, points: corners } = heads[index];
      expect(type).toBe('shape');
      const [tip, left, right] = corners;
      expect(tip).toEqual([x, y]);
      expect(left[0]).toBeLessThan(x);
      expect(right[0] - x).toBeCloseTo(x - left[0]);
      // Not as wide as the space between two lines.
      expect(right[0] - left[0]).toBeLessThan(12);
      expect(right[1]).toBe(left[1]);
      // The line stops inside the head, so its end does not stick out.
      const end = lines[index].points.at(-1);
      expect(lines[index].points.slice(0, -1)).toEqual(points.slice(0, -1));
      expect(end[0]).toBe(x);
      expect(end[1]).toBeLessThan(y);
      expect(end[1]).toBeGreaterThan(left[1]);
    });
  });

  test('only a question has answers, in bold', () => {
    const { arrows, texts } = look();
    const words = arrows.map(({ label }) => (label ? label.text : ''));
    expect(words).toEqual(['', '', 'Yes', 'No', '']);
    const drawn = texts.filter(({ text }) => ['Yes', 'No'].includes(text));
    expect(drawn).toMatchObject([
      { text: 'Yes', isBold: true, align: 'start' },
      { text: 'No', isBold: true, align: 'end' },
    ]);
    expect(texts.every(({ text }) => text)).toBe(true);
  });
});

describe('Which way an arrow goes', () => {
  // "start": to the right of the question. "end": to the left.
  test.each([
    ['a lane to the right', 'start', ['A|x', 'B?|y|next|4', 'C|y', 'D|z']],
    ['a lane to the left', 'end', ['A|x', 'B?|y|next|4', 'C|y', 'D|x']],
    [
      'further down its own lane',
      'start',
      ['A|x', 'B?|y|next|4', 'C|x', 'D|y'],
    ],
    ['back up its own lane', 'end', ['A|y', 'B?|y|next|1', 'C|z']],
    ['back up to the right', 'start', ['A|y', 'B|z', 'C?|y|next|2', 'D|y']],
    ['"End" to the right', 'start', ['A?|x|next|end', 'B|y']],
    ['"End" to the left', 'end', ['A|x', 'B?|y|next|end', 'C|x']],
    ['"End" in its own lane', 'start', ['A|x', 'B?|y|next|end', 'C|y']],
  ])('to %s: %s', (_, align, lines) => {
    const { arrows } = draw(...lines);
    const { label, points } = arrows.find(({ answer }) => answer === 'No');
    expect(label).toMatchObject({ text: 'No', align });
    expect(points[1][0] > points[0][0]).toBe(align === 'start');
  });
});

describe('No more space than the lines need', () => {
  const gaps = ({ boxes }) =>
    boxes
      .slice(1)
      .map(({ y }, index) => y - boxes[index].y - boxes[index].height);
  const lineOf = ({ arrows }, from, to) =>
    arrows
      .find((arrow) => arrow.from === from && arrow.to === to)
      .points.at(-3)[0];

  test('between two steps', () => {
    // An arrow that turns needs a line of its own under the step it leaves.
    expect(gaps(draw('A|x', 'B?|x|next|1', 'C|x'))).toEqual([44, 44, 44, 44]);
    expect(gaps(draw('A|x', 'B|x|4', 'C|x', 'D|x'))).toEqual([
      44, 44, 56, 44, 44,
    ]);
  });

  test('under the last one', () => {
    const under = (...lines) => {
      const { height, boxes } = draw(...lines);
      return height - boxes.at(-1).y - boxes.at(-1).height;
    };
    expect(under('A|x', 'B|x')).toBe(16);
    expect(under('A|x', 'B|x|1', 'C|x|-')).toBe(16);
    expect(under('A|x', 'B|x|1')).toBe(40);
  });

  test.each([
    [328, 'a plain list', ['A|x', 'B|x']],
    [328, 'a loop', ['A|x', 'B?|x|next|1', 'C|x']],
    [
      328,
      'a short loop above a long one',
      ['A|x', 'B?|x|next|1', 'C|x', 'D|x', 'E?|x|next|3', 'F|x'],
    ],
    [
      328,
      'a long loop above a short one',
      ['A|x', 'B|x', 'C?|x|next|1', 'D|x', 'E?|x|next|4', 'F|x'],
    ],
    [340, 'a loop in a loop', ['A|x', 'B|x', 'C?|x|1|2']],
    [588, 'two lanes', ['A|x', 'B|y']],
  ])('%i wide: %s', (width, _, lines) => {
    expect(draw(...lines).width).toBe(width);
  });

  test('two arrows to the same place share a line', () => {
    const drawing = draw('A|x', 'B?|x|next|1', 'C|x|1');
    expect(lineOf(drawing, 1, 0)).toBe(lineOf(drawing, 2, 0));
    expect(drawing.width).toBe(328);
  });

  test('the shorter of two lines is the one next to the steps', () => {
    const back = draw('A|x', 'B|x', 'C?|x|1|2');
    expect(lineOf(back, 2, 1)).toBeGreaterThan(lineOf(back, 2, 0));
    const ahead = draw('A?|x|4|3', 'B|x', 'C|x', 'D|x');
    expect(lineOf(ahead, 0, 2)).toBeLessThan(lineOf(ahead, 0, 3));
    const first = draw('A?|x|3|4', 'B|x', 'C|x', 'D|x');
    expect(lineOf(first, 0, 2)).toBeLessThan(lineOf(first, 0, 3));
  });
});

// The same maps each time.
function makeRandom(seed) {
  let state = seed;
  return (count) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return Math.floor((state / 2147483648) * count);
  };
}

describe('AC-48: nothing is drawn over something else', () => {
  test.each([
    ['one step', ['A|x']],
    ['a loop of two', ['A|x', 'B|x|1']],
    ['an answer back and one ahead', ['A|x', 'B?|x|4|1', 'C|y', 'D|z']],
    ['both answers next door', ['A?|x|next|3', 'B|y|end', 'C|w']],
    ['"No" to the next step', ['A?|x|3|2', 'B|x|end', 'C|x']],
  ])('%s', (_, lines) => {
    expect(findFaults(draw(...lines))).toEqual([]);
  });

  test('in 600 maps of 2 to 60 steps', () => {
    const random = makeRandom(9);
    for (let turn = 0; turn < 600; turn += 1) {
      const count = 2 + (turn % 59);
      const lanes = 1 + random(10);
      const place = (from) => {
        const to = random(count + 2);
        if (to === count) return 'end';
        return to > count || to === from ? 'next' : `s${to}`;
      };
      const steps = Array.from({ length: count }, (_, i) =>
        newStep(`s${i}`, {
          name: `${'word '.repeat(1 + random(20))}${random(3) ? '' : '?'}`,
          who: random(12) ? `Team ${random(lanes)}` : '',
          next: random(3) ? 'next' : place(i),
          ifNo: random(9) ? place(i) : '',
        }),
      );
      expect(findFaults(layOut(steps, measure))).toEqual([]);
    }
  });
});
