// R14 in specs/bug-report.md: the report to send.
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { sheet } from './logic.js';

const { choices } = sheet.fields.often;

// See TextResult. Null while there is nothing to show.
export function reportOf({ title, steps, ...report }) {
  const { happened, expected, place, version, often, extra } = report;
  if (!isFilled(happened) && !steps.some(({ text }) => isFilled(text))) {
    return null;
  }
  return {
    title,
    parts: [
      { heading: 'Steps', steps: steps.map(({ text }) => text) },
      { heading: 'What I expected', body: expected },
      { heading: 'What happened', body: happened },
      { heading: 'Where', text: place },
      { heading: 'Version and device', text: version },
      { heading: 'How often', text: choices[often] },
      { heading: 'Anything else', text: extra },
    ],
  };
}

const copied = (toText) => (report) => {
  const result = reportOf(report);
  return result ? toText(result) : '';
};
export const reportMarkdown = copied(toMarkdownResult);
export const reportPlain = copied(toPlainResult);
