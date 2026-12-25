// A finished text that a tool puts together from the visitor's work, such as a
// request to send. TextResult shows it, and these two copy it.
//
// { title, parts: [{ heading, text }        one line: "By when: June 1"
//                  { heading, items }       a list under a heading
//                  { heading, steps }       the same, numbered
//                  { heading, body }        text of its own under a heading
//                  { text }] }              text without a heading
//
// A part without text or without anything in its list is left out. So is a point
// without text.

import { toMarkdownText } from './export.js';

const isFilled = (words) => Boolean(words?.trim());

export const partsWithText = ({ parts }) =>
  parts
    .map((part) => ({
      ...part,
      ...(part.items && { items: part.items.filter(isFilled) }),
      ...(part.steps && { steps: part.steps.filter(isFilled) }),
    }))
    .filter(({ text, body, items, steps }) =>
      [text, body, ...(items ?? steps ?? [])].some(isFilled),
    );

const isLine = ({ heading, text }) => Boolean(heading && text);

// marks: how each thing is written. after: what stands between a heading and what
// is under it.
function toText(
  { title, ...result },
  { titled, heading, after, line, typed = (words) => words },
) {
  const blocks = [titled(typed(title))];
  // A list right after a list would be one list, unless it has another mark.
  let mark = '-';
  let wasLine = false;
  for (const part of partsWithText(result)) {
    const { items, steps, body, text } = part;
    if (isLine(part)) {
      const words = line(part.heading, typed(text.trim()), mark);
      // Lines next to each other are one block.
      if (wasLine) blocks.push(`${blocks.pop()}\n${words}`);
      else blocks.push(words);
    } else {
      const list = (items ?? steps)?.map(
        (words, index) =>
          `${steps ? `${index + 1}.` : '-'} ${typed(words.trim())}`,
      );
      const words = list?.join('\n') ?? typed((body ?? text).trim());
      blocks.push(
        part.heading
          ? `${heading(typed(part.heading))}${after}${words}`
          : words,
      );
    }
    if (!isLine(part)) mark = items ? '*' : '-';
    wasLine = isLine(part);
  }
  return `${blocks.join('\n\n')}\n`;
}

// For an email or a ticket.
export const toPlainResult = (result) =>
  toText(result, {
    titled: (title) => title,
    heading: (words) => words,
    after: '\n',
    line: (name, text) => `${name}: ${text}`,
  });

// For a document.
export const toMarkdownResult = (result) =>
  toText(result, {
    typed: toMarkdownText,
    titled: (title) => `# ${title}`,
    heading: (words) => `## ${words}`,
    after: '\n\n',
    line: (name, text, mark) => `${mark} **${name}:** ${text}`,
  });
