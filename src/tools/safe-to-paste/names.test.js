// Which words are taken for a name, and where a name ends: R9 in specs/safe-to-paste.md.
// Every name is invented. Most are in no list of first names, so only their place counts.
import { describe, expect, test } from 'vitest';
import { namesIn } from './names.js';

// Each name once, in the order that it was found.
const names = (text) => [
  ...new Set(namesIn(text).map(({ from, to }) => text.slice(from, to))),
];
const finds = (rows) =>
  test.each(rows)('%j', (text, ...words) => {
    expect(names(text)).toEqual(words);
  });

describe('after a greeting', () => {
  finds([
    ['Dear Zorin and Quell,', 'Zorin', 'Quell'],
    ['Dear Zorin & Quell,', 'Zorin', 'Quell'],
    ['Dear Zorin, Quell and Vexa,', 'Zorin', 'Quell', 'Vexa'],
    ['Dear Zorin, Quell, and Vexa,', 'Zorin', 'Quell', 'Vexa'],
    ['Hi Zorin, Quell\nThe order came', 'Zorin', 'Quell'],
    [
      'Hi Zorin, Quell, Vexa, Ombra, Tarrin and Ulvic,',
      'Zorin',
      'Quell',
      'Vexa',
      'Ombra',
      'Tarrin',
      'Ulvic',
    ],
    // The sentence goes on.
    ['Dear Zorin, Nothing came today', 'Zorin'],
    ['Dear Zorin and nobody', 'Zorin'],
    ['Dear Zorin. Quell, come in', 'Zorin'],
    ['Dear Zorin and Team,', 'Zorin'],
  ]);
});

describe('one to four words', () => {
  finds([
    ['Dear Zorin Quell Vexa Ombra Tarrin,', 'Zorin Quell Vexa Ombra'],
    ['Dear Zorin Dr Quell,', 'Quell', 'Zorin'],
    ['We saw Mrs. Quell today', 'Quell'],
    ['We saw Dr. van der Quell today', 'van der Quell', 'Quell'],
  ]);
});

describe('at the end of a letter', () => {
  finds([
    ['Regards,\nZorin', 'Zorin'],
    ['Regards,\nZorin.\nSent today', 'Zorin'],
    ['Regards, Zorin Quell  \r\nHarbor', 'Zorin Quell'],
    ['Thanks - Zorin,\n', 'Zorin'],
    // Not by itself on its line
    ['Regards,\nZorin wrote this\n'],
    ['Thanks, Nothing came'],
  ]);
});

describe('in the head of a mail', () => {
  finds([
    ['From: Zorin', 'Zorin'],
    ['To: "Zorin" <z@example.com>', 'Zorin'],
    ['To: z@example.com "Zorin"', 'Zorin'],
    ['From: "Quell, Zorin" <z@example.com>', 'Quell, Zorin', 'Quell', 'Zorin'],
    [
      'To: "Ombra Quell, Zorin-Ann" <z@example.com>',
      'Ombra Quell, Zorin-Ann',
      'Ombra Quell',
      'Zorin-Ann',
    ],
    ['Cc: x, Zorin Quell Vexa', 'Zorin Quell Vexa'],
    ['To: Zorin Quell, Vexa Ombra', 'Zorin Quell', 'Vexa Ombra'],
    // One word in the middle can be anything.
    ['Cc: x, Zorin'],
    // The lines around it are no part of it.
    ['Harbor Lights\nFrom: Zorin\nQuay Seven', 'Zorin'],
    ['From: x\nQuay Seven'],
  ]);
});

describe('in a path', () => {
  finds([
    ['See /home/zorin/notes', 'zorin'],
    ['See /home/runner/notes'],
    ['See C:\\Users\\Public\\notes'],
  ]);
});

describe('the words of a name or an address that is in the text', () => {
  finds([
    [
      'Dear Zorin Quell,\nQuell called, and Zorin did not',
      'Zorin Quell',
      'Quell',
      'Zorin',
    ],
    // Three letters are enough, and two are not.
    ['Dear Zor Quell,\nZor called', 'Zor Quell', 'Zor'],
    ['Dear Zo Quell,\nZo called', 'Zo Quell', 'Quell'],
    // "van" is no name by itself.
    ['Dear Zorin van Quell,\nVan called', 'Zorin van Quell'],
    ['zorin_quell9@example.com: Zorin and Quell', 'Zorin', 'Quell'],
    ['zor.quell@example.com: Zor came', 'Zor'],
    ['zo.quell@example.com: Zo came'],
    // The address of a desk
    ['info.zorin@example.com: Zorin came'],
    ['zorin@example.com: nobody came'],
  ]);
});

describe('a first name from the list', () => {
  finds([
    ['We told Maria about it', 'Maria'],
    ["It is Maria's book", 'Maria'],
    ['It is Maria\u2019s book', 'Maria'],
    ['We told Jos\u00e9 about it', 'Jos\u00e9'],
    ['We told Anna-Zelda about it', 'Anna-Zelda'],
    ['We told Zelda-Anna about it'],
    ['We told Maria Lopez Garcia about it', 'Maria Lopez Garcia'],
    ['Maria saw Peter', 'Maria', 'Peter'],
    // Also a word, so it needs more.
    ['Grace is a word'],
    ['Grace Quell called', 'Grace Quell'],
  ]);
  test('each place is found once', () => {
    expect(namesIn('We told Maria Lopez Garcia')).toEqual([
      { from: 8, to: 26 },
    ]);
  });
});
